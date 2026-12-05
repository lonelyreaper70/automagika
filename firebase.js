
import { initializeApp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js";
import {
  getAuth,
  GoogleAuthProvider
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";
import {
  getFirestore
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";

// AutoMagika Industries — Firebase configuration
const firebaseConfig = {
  apiKey: "AIzaSyDxuPt0uQagTAba5HJYXlODr1Pa8fbCSSY",
  authDomain: "automagika-industries.firebaseapp.com",
  projectId: "automagika-industries",
  storageBucket: "automagika-industries.firebasestorage.app",
  messagingSenderId: "409031111941",
  appId: "1:409031111941:web:41f28e04d3de3c9beef36c"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Initialize services
const auth = getAuth(app);
const db = getFirestore(app);

// Google authentication provider
const googleProvider = new GoogleAuthProvider();

export {
  app,
  auth,
  db,
  googleProvider
};

console.log("AutoMagika 2.0 — Firebase initialized");
