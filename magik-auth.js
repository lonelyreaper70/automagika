import {
  onAuthStateChanged,
  linkWithPopup,
  signInWithPopup,
  signInWithRedirect,
  signOut
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";

import { auth, googleProvider, authReady } from "./firebase.js";
import {
  exportGuestConversations,
  importGuestConversations
} from "./magik-database.js";

const signInButton = document.getElementById("googleSignIn");
const signOutButton = document.getElementById("googleSignOut");
const accountName = document.getElementById("accountName");
const accountPlan = document.getElementById("accountPlan");
const accountAvatar = document.getElementById("accountAvatar");
const accountStatus = document.getElementById("accountStatus");

function updateAccount(user) {
  if (!user) return;

  if (user.isAnonymous) {
    accountName.textContent = "Guest";
    accountPlan.textContent = "Guest session";
    accountAvatar.textContent = "G";
    accountStatus.setAttribute("aria-label", "Guest session active");
    signInButton.hidden = false;
    signOutButton.hidden = true;
    return;
  }

  accountName.textContent = user.displayName || "Magik User";
  accountPlan.textContent = user.email || "Signed in";

  if (user.photoURL) {
    accountAvatar.replaceChildren();
    const image = document.createElement("img");
    image.src = user.photoURL;
    image.alt = "";
    image.referrerPolicy = "no-referrer";
    accountAvatar.appendChild(image);
  } else {
    accountAvatar.textContent =
      (user.displayName || "M").charAt(0).toUpperCase();
  }

  accountStatus.setAttribute("aria-label", "Signed in");
  signInButton.hidden = true;
  signOutButton.hidden = false;
}

signInButton.addEventListener("click", async () => {
  const guestUser = auth.currentUser;
  if (!guestUser) {
    alert("Your account is still initializing. Please try again in a moment.");
    return;
  }

  signInButton.disabled = true;
  try {
    // Launch immediately from the click event; do not await authReady or
    // Firestore work before opening the Google popup.
    const operation = guestUser.isAnonymous
      ? linkWithPopup(guestUser, googleProvider)
      : signInWithPopup(auth, googleProvider);

    await operation;
  } catch (error) {
    if (guestUser.isAnonymous && error.code === "auth/credential-already-in-use") {
      await signInWithRedirect(auth, googleProvider);
      return;
    }
    console.error("Google sign-in failed:", error);
    alert(`Google sign-in failed (${error.code || "unknown"}). Your guest session is still available.`);
  } finally {
    signInButton.disabled = false;
  }
});

signOutButton.addEventListener("click", async () => {
  try {
    await signOut(auth);
    // firebase.js automatically creates a fresh anonymous session.
  } catch (error) {
    console.error("Sign-out failed:", error);
    alert("Sign-out failed. Please try again.");
  }
});

onAuthStateChanged(auth, updateAccount);
console.info("MAGIK AUTH — INITIALIZED");
