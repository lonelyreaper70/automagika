
import { auth } from "./firebase.js";

import { onAuthStateChanged } from
  "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";

import {
  createConversation,
  saveMessage,
  loadConversations,
  loadMessages
} from "./magik-database.js";


/* =========================================================
   01. CONFIGURATION
   ========================================================= */

const MAX_LENGTH = 2000;
const API_URL = "https://square-bush-663f.simply-apandey.workers.dev/";

const API_TIMEOUT = 60000;
const MAX_CONTEXT_MESSAGES = 12;

const GREETINGS = [
  {
    title: "How can I help you today?",
    subtitle: "Ideas, questions, problems. Let's get to work."
  },
  {
    title: "Ready to dive in?",
    subtitle: "Bring a question. Bring a challenge."
  },
  {
    title: "What's new?",
    subtitle: "Let's figure something out."
  },
  {
    title: "What are we working on?",
    subtitle: "Think it through. Build it. Improve it."
  }
];


/* =========================================================
   02. DOM ELEMENTS
   ========================================================= */

const chatForm = document.getElementById("chatForm");
const chatInput = document.getElementById("chatInput");
const sendButton = document.getElementById("sendButton");
const characterCount = document.getElementById("characterCount");

const chatMessages = document.getElementById("chatMessages");
const welcomeScreen = document.getElementById("welcomeScreen");

const welcomeGreeting = document.getElementById("welcomeGreeting");
const welcomeSubtitle = document.getElementById("welcomeSubtitle");

const newChatButton = document.getElementById("newChatButton");
const chatHistory = document.getElementById("chatHistory");

const appSidebar = document.getElementById("appSidebar");
const menuToggle = document.getElementById("menuToggle");
const sidebarClose = document.getElementById("sidebarClose");
const sidebarBackdrop = document.getElementById("sidebarBackdrop");

const composerArea = document.querySelector(".composer-area");


/* =========================================================
   03. STATE
   ========================================================= */

let currentConversationId = null;
let currentConversationTitle = "New Chat";

let isSending = false;
let conversations = [];

const messageHistory = [];


/* =========================================================
   04. AUTHENTICATION
   ========================================================= */

let resolveAuthReady;

const authReady = new Promise(resolve => {
  resolveAuthReady = resolve;
});

let authInitialized = false;

onAuthStateChanged(auth, user => {

  if (!authInitialized) {
    authInitialized = true;
    resolveAuthReady();
  }

  updateStorageStatus(user);

  if (user) {

    refreshConversationHistory();

  } else {

    conversations = [];
    renderConversationHistory();

    currentConversationId = null;
    currentConversationTitle = "New Chat";

    clearMessages();

    if (welcomeScreen) {
      welcomeScreen.hidden = false;
    }

  }

});


/* =========================================================
   05. STORAGE STATUS
   ========================================================= */

let storageStatus = document.getElementById("storageStatus");

if (!storageStatus && composerArea) {

  storageStatus = document.createElement("p");

  storageStatus.id = "storageStatus";
  storageStatus.className = "storage-status";
  storageStatus.setAttribute("aria-live", "polite");

  storageStatus.textContent = "Connecting to your account...";

  const disclaimer = composerArea.querySelector(
    ".composer-disclaimer"
  );

  if (disclaimer) {
    composerArea.insertBefore(storageStatus, disclaimer);
  } else {
    composerArea.appendChild(storageStatus);
  }

}


function setStorageMessage(message, type = "") {

  if (!storageStatus) return;

  storageStatus.textContent = message;
  storageStatus.className = "storage-status";

  if (type) {
    storageStatus.classList.add(type);
  }

}


function updateStorageStatus(user) {

  if (!user) {

    setStorageMessage(
      "Sign in to use Magik and save conversations."
    );

    return;

  }

  setStorageMessage(
    "Connected — Magik is ready.",
    "success"
  );

}


/* =========================================================
   06. GREETING
   ========================================================= */

function updateGreeting() {

  if (!welcomeGreeting || !welcomeSubtitle) return;

  const greeting =
    GREETINGS[Math.floor(Math.random() * GREETINGS.length)];

  welcomeGreeting.textContent = greeting.title;
  welcomeSubtitle.textContent = greeting.subtitle;

}

updateGreeting();


/* =========================================================
   07. MESSAGE RENDERING
   ========================================================= */

function renderMessage(role, content) {

  const message = document.createElement("div");

  message.className = `chat-message ${role}`;

  const avatar = document.createElement("div");

  avatar.className = "message-avatar";
  avatar.textContent = role === "user" ? "Y" : "M";

  const bubble = document.createElement("div");

  bubble.className = "message-bubble";
  bubble.textContent = content;

  message.appendChild(avatar);
  message.appendChild(bubble);

  chatMessages.appendChild(message);

  chatMessages.scrollTop = chatMessages.scrollHeight;

  return { message, bubble };

}


function addMessage(role, content) {

  const rendered = renderMessage(role, content);

  messageHistory.push({
    role,
    content
  });

  return rendered;

}


function clearMessages() {

  chatMessages.replaceChildren();
  messageHistory.length = 0;

}


/* =========================================================
   08. FIRESTORE PERSISTENCE
   ========================================================= */

async function persistMessage(role, content) {

  await authReady;

  // Always check the CURRENT authentication state.
  const user = auth.currentUser;

  if (!user) {

    setStorageMessage(
      "Sign in to save your conversations."
    );

    return false;

  }

  try {

    if (!currentConversationId) {

      currentConversationId = await createConversation(
        currentConversationTitle
      );

    }

    await saveMessage(
      currentConversationId,
      role,
      content
    );

    setStorageMessage(
      "Conversation saved.",
      "success"
    );

    return true;

  } catch (error) {

    console.error(
      "MAGIK FIRESTORE ERROR:",
      error
    );

    setStorageMessage(
      `Save failed: ${error.message || "Firestore error"}`,
      "error"
    );

    return false;

  }

}


/* =========================================================
   09. CLOUDFLARE WORKERS AI
   ========================================================= */

async function generateAIResponse() {

  await authReady;

  const user = auth.currentUser;

  if (!user) {
    throw new Error("Please sign in to use Magik.");
  }

  // Obtain a fresh Firebase authentication token.
  const idToken = await user.getIdToken();

  const controller = new AbortController();

  const timeout = setTimeout(
    () => controller.abort(),
    API_TIMEOUT
  );

  try {

    const response = await fetch(API_URL, {

      method: "POST",

      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${idToken}`
      },

      body: JSON.stringify({

        messages: messageHistory.slice(
          -MAX_CONTEXT_MESSAGES
        )

      }),

      signal: controller.signal

    });

    const data = await response.json();

    if (!response.ok) {

      throw new Error(
        data.error ||
        `Magik API returned error ${response.status}.`
      );

    }

    if (
      typeof data.reply !== "string" ||
      !data.reply.trim()
    ) {

      throw new Error(
        "The AI returned an empty response."
      );

    }

    return data.reply.trim();

  } catch (error) {

    if (error.name === "AbortError") {
      throw new Error(
        "Magik took too long to respond. Please try again."
      );
    }

    throw error;

  } finally {

    clearTimeout(timeout);

  }

}


/* =========================================================
   10. SEND MESSAGE
   ========================================================= */

async function sendMessage(content) {

  if (isSending) return;

  const cleanedContent = content.trim();

  if (!cleanedContent) return;

  if (cleanedContent.length > MAX_LENGTH) return;

  isSending = true;

  updateCharacterCount();

  chatInput.disabled = true;

  welcomeScreen.hidden = true;

  addMessage("user", cleanedContent);

  chatInput.value = "";
  chatInput.style.height = "auto";

  updateCharacterCount();

  if (!currentConversationId) {

    currentConversationTitle =
      cleanedContent.slice(0, 45) +
      (cleanedContent.length > 45 ? "..." : "");

  }

  // Require authentication before calling the AI.
  await authReady;

  if (!auth.currentUser) {

    renderMessage(
      "assistant",
      "Please sign in with Google before using Magik."
    );

    isSending = false;
    chatInput.disabled = false;
    updateCharacterCount();

    chatInput.focus();

    return;

  }

  // Save the user's message first.
  await persistMessage("user", cleanedContent);

  const thinkingMessage = renderMessage(
    "assistant",
    "Magik is thinking..."
  );

  try {

    const response = await generateAIResponse();

    thinkingMessage.bubble.textContent = response;

    chatMessages.scrollTop = chatMessages.scrollHeight;

    messageHistory.push({
      role: "assistant",
      content: response
    });

    // Save the AI response.
    await persistMessage("assistant", response);

    await refreshConversationHistory();

  } catch (error) {

    console.error(
      "MAGIK AI ERROR:",
      error
    );

    thinkingMessage.bubble.textContent =
      `Magik couldn't respond: ${error.message || "Unknown error"}`;

    setStorageMessage(
      "AI request failed. Check your connection and try again.",
      "error"
    );

  } finally {

    isSending = false;

    chatInput.disabled = false;

    updateCharacterCount();

    chatInput.focus();

  }

}


/* =========================================================
   11. INPUT CONTROLS
   ========================================================= */

function updateCharacterCount() {

  const length = chatInput.value.length;

  characterCount.textContent =
    `${length} / ${MAX_LENGTH}`;

  sendButton.disabled =
    !chatInput.value.trim() ||
    length > MAX_LENGTH ||
    isSending;

}


chatInput.addEventListener("input", () => {

  chatInput.style.height = "auto";

  chatInput.style.height =
    `${Math.min(chatInput.scrollHeight, 180)}px`;

  updateCharacterCount();

});


chatInput.addEventListener("keydown", event => {

  if (
    event.key === "Enter" &&
    !event.shiftKey &&
    !event.isComposing
  ) {

    event.preventDefault();

    if (!sendButton.disabled) {
      chatForm.requestSubmit();
    }

  }

});


chatForm.addEventListener("submit", event => {

  event.preventDefault();

  if (isSending) return;

  sendMessage(chatInput.value);

});


/* =========================================================
   12. SUGGESTION CARDS
   ========================================================= */

document.addEventListener("click", event => {

  const card = event.target.closest(
    ".suggestion-card[data-prompt]"
  );

  if (!card) return;

  const prompt = card.dataset.prompt;

  if (!prompt || isSending) return;

  chatInput.value = prompt;

  updateCharacterCount();

  sendMessage(prompt);

});


/* =========================================================
   13. NEW CHAT
   ========================================================= */

function startNewChat() {

  if (isSending) return;

  currentConversationId = null;
  currentConversationTitle = "New Chat";

  clearMessages();

  welcomeScreen.hidden = false;

  chatInput.value = "";
  chatInput.style.height = "auto";

  updateGreeting();
  updateCharacterCount();

  const user = auth.currentUser;

  if (user) {

    setStorageMessage(
      "Ready — start a new conversation.",
      "success"
    );

  } else {

    setStorageMessage(
      "Sign in to use Magik and save conversations."
    );

  }

  renderConversationHistory();

  closeSidebar();

  chatInput.focus();

}


newChatButton.addEventListener(
  "click",
  startNewChat
);


/* =========================================================
   14. CONVERSATION HISTORY
   ========================================================= */

async function refreshConversationHistory() {

  const user = auth.currentUser;

  if (!user || !chatHistory) return;

  try {

    conversations = await loadConversations();

    renderConversationHistory();

  } catch (error) {

    console.error(
      "MAGIK HISTORY ERROR:",
      error
    );

    setStorageMessage(
      "Could not load conversation history.",
      "error"
    );

  }

}


function renderConversationHistory() {

  if (!chatHistory) return;

  chatHistory.replaceChildren();

  if (!conversations.length) {

    const empty = document.createElement("div");

    empty.className = "history-empty";
    empty.textContent = "Your conversations will appear here.";

    chatHistory.appendChild(empty);

    return;

  }

  conversations.forEach(conversation => {

    const button = document.createElement("button");

    button.type = "button";
    button.className = "history-item";

    button.textContent =
      conversation.title || "New Chat";

    button.dataset.conversationId = conversation.id;

    if (
      conversation.id === currentConversationId
    ) {
      button.classList.add("active");
    }

    chatHistory.appendChild(button);

  });

}


async function openConversation(conversationId) {

  if (isSending) return;

  try {

    const messages = await loadMessages(conversationId);

    const selectedConversation = conversations.find(
      item => item.id === conversationId
    );

    currentConversationId = conversationId;

    currentConversationTitle =
      selectedConversation?.title || "New Chat";

    clearMessages();

    welcomeScreen.hidden = true;

    messages.forEach(message => {

      if (
        ["user", "assistant"].includes(message.role) &&
        typeof message.content === "string"
      ) {

        addMessage(
          message.role,
          message.content
        );

      }

    });

    renderConversationHistory();

    setStorageMessage(
      "Conversation loaded.",
      "success"
    );

    closeSidebar();

  } catch (error) {

    console.error(
      "MAGIK CONVERSATION LOAD ERROR:",
      error
    );

    setStorageMessage(
      `Could not load conversation: ${error.message}`,
      "error"
    );

  }

}


chatHistory.addEventListener("click", event => {

  const button = event.target.closest(
    "[data-conversation-id]"
  );

  if (!button) return;

  openConversation(
    button.dataset.conversationId
  );

});


/* =========================================================
   15. MOBILE SIDEBAR
   ========================================================= */

function openSidebar() {

  appSidebar.classList.add("open");
  sidebarBackdrop.classList.add("active");

}


function closeSidebar() {

  appSidebar.classList.remove("open");
  sidebarBackdrop.classList.remove("active");

}


menuToggle?.addEventListener(
  "click",
  openSidebar
);

sidebarClose?.addEventListener(
  "click",
  closeSidebar
);

sidebarBackdrop?.addEventListener(
  "click",
  closeSidebar
);


/* =========================================================
   16. INITIALIZATION
   ========================================================= */

updateCharacterCount();

chatInput.focus();

console.info(
  "MAGIK 2.0 — CLOUDFLARE AI CONNECTED"
);
