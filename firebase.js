import { initializeApp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js";
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInAnonymously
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

let resolveAuthReady;
let rejectAuthReady;
let authReadySettled = false;
let anonymousSignInInProgress = false;

const authReady = new Promise((resolve, reject) => {
  resolveAuthReady = resolve;
  rejectAuthReady = reject;
});

// Restore an existing account, or silently create a guest session.
// This listener also creates a fresh guest session after sign-out.
onAuthStateChanged(auth, async user => {
  if (user) {
    if (!authReadySettled) {
      authReadySettled = true;
      resolveAuthReady(user);
    }
    return;
  }

  if (anonymousSignInInProgress) return;
  anonymousSignInInProgress = true;

  try {
    const credential = await signInAnonymously(auth);
    if (!authReadySettled) {
      authReadySettled = true;
      resolveAuthReady(credential.user);
    }
  } catch (error) {
    console.error("MAGIK: Anonymous session could not start:", error);
    if (!authReadySettled) {
      authReadySettled = true;
      rejectAuthReady(error);
    }
  } finally {
    anonymousSignInInProgress = false;
  }
});

export { app, auth, db, googleProvider, authReady };

console.log("AutoMagika 2.0 — Firebase initialized");
