
/* =========================================================
   AUTOMAGIKA — MAGIK 2.0
   FIRESTORE DATABASE LAYER
   ========================================================= */

import {
  collection,
  addDoc,
  getDocs,
  doc,
  query,
  orderBy,
  serverTimestamp,
  setDoc,
  writeBatch
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";

import { auth, db } from "./firebase.js";


/* =========================================================
   01. CONFIGURATION
   ========================================================= */

const MAX_MESSAGE_LENGTH = 12000;


/* =========================================================
   02. VALIDATION
   ========================================================= */

function requireUser() {

  const user = auth.currentUser;

  if (!user) {
    throw new Error(
      "You must be signed in to use conversation storage."
    );
  }

  return user;

}


function validateConversationId(conversationId) {

  if (
    typeof conversationId !== "string" ||
    !conversationId.trim()
  ) {
    throw new Error("Invalid conversation ID.");
  }

}


function validateMessage(role, content) {

  if (!["user", "assistant"].includes(role)) {
    throw new Error("Invalid message role.");
  }

  if (
    typeof content !== "string" ||
    !content.trim()
  ) {
    throw new Error("Message content cannot be empty.");
  }

  if (content.length > MAX_MESSAGE_LENGTH) {
    throw new Error("Message exceeds the storage limit.");
  }

}


/* =========================================================
   03. USER DOCUMENT
   ========================================================= */

async function ensureUserDocument(user) {

  const userRef = doc(
    db,
    "users",
    user.uid
  );

  await setDoc(
    userRef,
    {
      uid: user.uid,
      displayName: user.displayName || "Magik User",
      email: user.email || null,
      photoURL: user.photoURL || null,
      updatedAt: serverTimestamp()
    },
    {
      merge: true
    }
  );

  return userRef;

}


/* =========================================================
   04. CREATE CONVERSATION
   ========================================================= */

export async function createConversation(
  title = "New Chat"
) {

  const user = requireUser();

  if (
    typeof title !== "string" ||
    !title.trim()
  ) {
    title = "New Chat";
  }

  title = title.trim().slice(0, 100);

  try {

    // Ensure users/{uid} exists.
    const userRef = await ensureUserDocument(user);

    // Create users/{uid}/conversations/{conversationId}.
    const conversationsRef = collection(
      userRef,
      "conversations"
    );

    const conversation = await addDoc(
      conversationsRef,
      {
        title,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      }
    );

    console.info(
      "MAGIK: Conversation created:",
      conversation.id
    );

    return conversation.id;

  } catch (error) {

    console.error(
      "MAGIK: Conversation creation failed:",
      error
    );

    throw error;

  }

}


/* =========================================================
   05. SAVE MESSAGE
   ========================================================= */

export async function saveMessage(
  conversationId,
  role,
  content
) {

  const user = requireUser();

  validateConversationId(conversationId);
  validateMessage(role, content);

  try {

    const conversationRef = doc(
      db,
      "users",
      user.uid,
      "conversations",
      conversationId
    );

    const messagesRef = collection(
      conversationRef,
      "messages"
    );

    // Use one atomic batch so the message and
    // conversation timestamp are updated together.

    const batch = writeBatch(db);

    const messageRef = doc(messagesRef);

    batch.set(
      messageRef,
      {
        role,
        content: content.trim(),
        createdAt: serverTimestamp()
      }
    );

    batch.update(
      conversationRef,
      {
        updatedAt: serverTimestamp()
      }
    );

    await batch.commit();

    console.info(
      `MAGIK: ${role} message saved:`,
      messageRef.id
    );

    return messageRef.id;

  } catch (error) {

    console.error(
      "MAGIK: Message save failed:",
      error
    );

    throw error;

  }

}


/* =========================================================
   06. LOAD CONVERSATIONS
   ========================================================= */

export async function loadConversations() {

  const user = requireUser();

  try {

    const conversationsRef = collection(
      db,
      "users",
      user.uid,
      "conversations"
    );

    const conversationsQuery = query(
      conversationsRef,
      orderBy("updatedAt", "desc")
    );

    const snapshot = await getDocs(
      conversationsQuery
    );

    const conversations = snapshot.docs.map(
      item => ({
        id: item.id,
        ...item.data()
      })
    );

    console.info(
      `MAGIK: Loaded ${conversations.length} conversations.`
    );

    return conversations;

  } catch (error) {

    console.error(
      "MAGIK: Conversation loading failed:",
      error
    );

    throw error;

  }

}


/* =========================================================
   07. LOAD MESSAGES
   ========================================================= */

export async function loadMessages(conversationId) {

  const user = requireUser();

  validateConversationId(conversationId);

  try {

    const messagesRef = collection(
      db,
      "users",
      user.uid,
      "conversations",
      conversationId,
      "messages"
    );

    const messagesQuery = query(
      messagesRef,
      orderBy("createdAt", "asc")
    );

    const snapshot = await getDocs(
      messagesQuery
    );

    const messages = snapshot.docs.map(
      item => ({
        id: item.id,
        ...item.data()
      })
    );

    console.info(
      `MAGIK: Loaded ${messages.length} messages.`
    );

    return messages;

  } catch (error) {

    console.error(
      "MAGIK: Message loading failed:",
      error
    );

    throw error;

  }

}



/* =========================================================
   09. GUEST CONVERSATION TRANSFER
   ========================================================= */

export async function exportGuestConversations() {
  const user = requireUser();
  if (!user.isAnonymous) return [];

  const conversationsRef = collection(db, "users", user.uid, "conversations");
  const snapshot = await getDocs(conversationsRef);
  const exported = [];

  for (const conversationDoc of snapshot.docs) {
    const messagesRef = collection(
      db, "users", user.uid, "conversations", conversationDoc.id, "messages"
    );
    const messagesSnapshot = await getDocs(
      query(messagesRef, orderBy("createdAt", "asc"))
    );

    exported.push({
      conversation: conversationDoc.data(),
      messages: messagesSnapshot.docs.map(item => item.data())
    });
  }

  return exported;
}

export async function importGuestConversations(exported) {
  const user = requireUser();
  if (user.isAnonymous || !Array.isArray(exported) || !exported.length) return 0;

  const userRef = await ensureUserDocument(user);
  const conversationsRef = collection(userRef, "conversations");
  let importedCount = 0;

  for (const item of exported) {
    const source = item?.conversation || {};
    const conversationRef = await addDoc(conversationsRef, {
      title: typeof source.title === "string" ? source.title : "Guest chat",
      createdAt: source.createdAt || serverTimestamp(),
      updatedAt: source.updatedAt || serverTimestamp()
    });

    const messages = Array.isArray(item.messages) ? item.messages : [];

    for (let offset = 0; offset < messages.length; offset += 450) {
      const batch = writeBatch(db);

      for (const message of messages.slice(offset, offset + 450)) {
        if (
          !message ||
          !["user", "assistant"].includes(message.role) ||
          typeof message.content !== "string" ||
          !message.content.trim()
        ) continue;

        const messageRef = doc(collection(conversationRef, "messages"));
        batch.set(messageRef, {
          role: message.role,
          content: message.content.slice(0, MAX_MESSAGE_LENGTH),
          createdAt: message.createdAt || serverTimestamp()
        });
      }

      await batch.commit();
    }

    importedCount += 1;
  }

  return importedCount;
}

/* =========================================================
   10. INITIALIZATION
   ========================================================= */

console.info(
  "MAGIK DATABASE — INITIALIZED"
);
