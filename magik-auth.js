import {
  onAuthStateChanged,
  linkWithPopup,
  signInWithPopup,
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
  signInButton.disabled = true;

  try {
    await authReady;
    const guestUser = auth.currentUser;
    const guestConversations = guestUser?.isAnonymous
      ? await exportGuestConversations()
      : [];

    try {
      if (guestUser?.isAnonymous) {
        await linkWithPopup(guestUser, googleProvider);
      } else {
        await signInWithPopup(auth, googleProvider);
      }
    } catch (error) {
      if (
        guestUser?.isAnonymous &&
        error.code === "auth/credential-already-in-use"
      ) {
        await signInWithPopup(auth, googleProvider);
        if (guestConversations.length) {
          const count = await importGuestConversations(guestConversations);
          alert(`Signed in. Imported ${count} guest conversation(s).`);
        }
      } else {
        throw error;
      }
    }
  } catch (error) {
    console.error("Google sign-in failed:", error);
    alert("Sign-in failed. Your guest session is still available. Please try again.");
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
