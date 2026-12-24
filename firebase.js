import { initializeApp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js";
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInAnonymously,
  getRedirectResult
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";

// AutoMagika Industries — Firebase configuration
const firebaseConfig = {
  apiKey: "AIzaSyDxuPt0uQagTAba5HJYXlODr1Pa8fbCSSY",
  authDomain: "automagika-industries.firebaseapp.com",
  projectId: "automagika-industries",
  storageBucket: "automagika-industries.firebasestorage.app",
  messagingSenderId: "409031111941",
  appId: "1:409031111941:web:41f28e04d3de3c9beef36c"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: "select_account" });

let resolveAuthReady;
let rejectAuthReady;
let authReadySettled = false;
let startupInProgress = false;
let guestSignInInProgress = false;

const authReady = new Promise((resolve, reject) => {
  resolveAuthReady = resolve;
  rejectAuthReady = reject;
});

// Complete any pending Google redirect before creating an anonymous session.
// This prevents guest initialization from racing Google sign-in/linking.
const redirectResultReady = getRedirectResult(auth).catch(error => {
  console.error("MAGIK: Google redirect could not be completed:", error);
  return null;
});

async function startInitialSession() {
  if (authReadySettled || startupInProgress) return;
  startupInProgress = true;

  try {
    await redirectResultReady;
    let user = auth.currentUser;

    if (!user) {
      const credential = await signInAnonymously(auth);
      user = credential.user;
    }

    authReadySettled = true;
    resolveAuthReady(user);
  } catch (error) {
    console.error("MAGIK: Account session could not start:", error);
    if (!authReadySettled) {
      authReadySettled = true;
      rejectAuthReady(error);
    }
  } finally {
    startupInProgress = false;
  }
}

// Restore an existing account, or create a guest session. After sign-out,
// create a fresh guest session as before.
onAuthStateChanged(auth, user => {
  if (!authReadySettled) {
    startInitialSession();
    return;
  }

  if (!user && !guestSignInInProgress) {
    guestSignInInProgress = true;
    signInAnonymously(auth)
      .catch(error => console.error("MAGIK: Fresh guest session failed:", error))
      .finally(() => { guestSignInInProgress = false; });
  }
});

export { app, auth, db, googleProvider, authReady };

console.log("AutoMagika 2.0 — Firebase initialized");