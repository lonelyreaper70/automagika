
import { auth, authReady } from "./firebase.js";

// Enable the seasonal avatar decorations on the MAGIK interface.
document.documentElement.dataset.season = "christmas";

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
const imageModeToggle = document.getElementById("imageModeToggle");
const composerModeLabel = document.getElementById("composerModeLabel");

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
let isImageMode = false;
let conversations = [];

const messageHistory = [];


/* =========================================================
   04. AUTHENTICATION
   ========================================================= */

onAuthStateChanged(auth, user => {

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
    setStorageMessage("Starting your guest session...");
    return;
  }

  if (user.isAnonymous) {
    setStorageMessage(
      "Guest session active — your conversations are being saved.",
      "success"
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

  if (role === "user") {
    const user = auth.currentUser;
    const photoURL = user && !user.isAnonymous ? user.photoURL : null;

    if (photoURL) {
      const image = document.createElement("img");
      image.src = photoURL;
      image.alt = "";
      image.referrerPolicy = "no-referrer";
      avatar.appendChild(image);
      avatar.setAttribute("aria-label", "Your profile picture");
    } else {
      const fallback = user?.isAnonymous
        ? "G"
        : (user?.displayName || user?.email || "Y").charAt(0).toUpperCase();
      avatar.textContent = fallback;
      avatar.setAttribute("aria-label", "Your profile");
    }
  } else {
    avatar.classList.add("magik-avatar");
    avatar.setAttribute("aria-label", "Magik");
    avatar.innerHTML = `<svg viewBox="0 0 40 40" aria-hidden="true" focusable="false">
      <path d="M9 29V11l11 11 11-11v18" />
      <path class="magik-avatar-orbit" d="M5 25c7 7 23 7 30-8" />
      <path class="magik-avatar-star" d="M31 6v5m-2.5-2.5h5" />
    </svg>`;
  }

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
   09A. IMAGE GENERATION
   ========================================================= */

async function sendImagePrompt(content) {

  if (isSending) return;

  const cleanedContent = content.trim();

  if (!cleanedContent || cleanedContent.length > MAX_LENGTH) return;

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

  const thinkingMessage = renderMessage(
    "assistant",
    "Magik is creating your image..."
  );

  try {

    await authReady;

    const user = auth.currentUser;

    if (!user || user.isAnonymous) {
      throw new Error(
        "Sign in with Google to use image generation. Your regular chats still work as a guest."
      );
    }

    await persistMessage("user", cleanedContent);

    const idToken = await user.getIdToken();
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 90000);

    let response;

    try {
      response = await fetch("/api/generate-image", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${idToken}`
        },
        body: JSON.stringify({
          prompt: cleanedContent,
          size: "1024x1024"
        }),
        signal: controller.signal
      });
    } finally {
      clearTimeout(timeout);
    }

    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        data.error || `Image API returned error ${response.status}.`
      );
    }

    if (typeof data.image !== "string" || !data.image) {
      throw new Error("The image service returned an empty result.");
    }

    const imageUrl = `data:${data.mimeType || "image/png"};base64,${data.image}`;
    const image = document.createElement("img");
    image.className = "generated-image";
    image.src = imageUrl;
    image.alt = cleanedContent;
    image.loading = "lazy";

    const download = document.createElement("a");
    download.className = "image-download-link";
    download.href = imageUrl;
    download.download = `magik-image-${Date.now()}.png`;
    download.textContent = "Download image";

    thinkingMessage.bubble.replaceChildren(image, download);

    await persistMessage(
      "assistant",
      "Image generated. Download the image to keep a copy; image previews are not yet restored when reopening this chat."
    );

    setStorageMessage(
      "Image generated. Download it to keep a copy.",
      "success"
    );

    chatMessages.scrollTop = chatMessages.scrollHeight;

  } catch (error) {

    console.error("MAGIK IMAGE GENERATION ERROR:", error);

    thinkingMessage.bubble.textContent =
      `Magik couldn't generate the image: ${error.name === "AbortError" ? "The request took too long. Please try again." : (error.message || "Unknown error")}`;

    setStorageMessage(
      "Image generation failed. Your normal chat mode is still available.",
      "error"
    );

  } finally {

    isSending = false;
    chatInput.disabled = false;
    updateCharacterCount();
    chatInput.focus();

  }

}

function updateComposerMode() {

  if (!imageModeToggle) return;

  imageModeToggle.classList.toggle("active", isImageMode);
  imageModeToggle.setAttribute("aria-pressed", String(isImageMode));
  imageModeToggle.title = isImageMode
    ? "Switch back to chat"
    : "Switch to image generation";

  if (composerModeLabel) {
    composerModeLabel.textContent = isImageMode
      ? "IMAGE STUDIO"
      : "MAGIK AI";
  }

  chatInput.placeholder = isImageMode
    ? "Describe the image you want Magik to create..."
    : "Message Magik...";

  sendButton.setAttribute(
    "aria-label",
    isImageMode ? "Generate image" : "Send message"
  );

}

imageModeToggle?.addEventListener("click", () => {

  if (isSending) return;

  isImageMode = !isImageMode;
  updateComposerMode();
  chatInput.focus();

});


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

  // Wait for Firebase to restore or create the visitor's session.
  try {
    await authReady;
  } catch (error) {
    renderMessage(
      "assistant",
      "Magik couldn't start a guest session. Please refresh and try again."
    );
    isSending = false;
    chatInput.disabled = false;
    updateCharacterCount();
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

  if (isImageMode) {
    sendImagePrompt(chatInput.value);
  } else {
    sendMessage(chatInput.value);
  }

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

  if (user?.isAnonymous) {
    setStorageMessage(
      "Guest session ready — start a new conversation.",
      "success"
    );
  } else if (user) {
    setStorageMessage(
      "Ready — start a new conversation.",
      "success"
    );
  } else {
    setStorageMessage("Starting your guest session...");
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
