
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";

import {
  auth,
  googleProvider
} from "./firebase.js";

const signInButton = document.getElementById("googleSignIn");
const signOutButton = document.getElementById("googleSignOut");

const accountName = document.getElementById("accountName");
const accountPlan = document.getElementById("accountPlan");
const accountAvatar = document.getElementById("accountAvatar");
const accountStatus = document.getElementById("accountStatus");

function updateAccount(user) {
  if (user) {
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
  } else {
    accountName.textContent = "Guest";
    accountPlan.textContent = "Not signed in";
    accountAvatar.textContent = "A";

    accountStatus.setAttribute("aria-label", "Signed out");
    signInButton.hidden = false;
    signOutButton.hidden = true;
  }
}

signInButton.addEventListener("click", async () => {
  signInButton.disabled = true;

  try {
    await signInWithPopup(auth, googleProvider);
  } catch (error) {
    console.error("Google sign-in failed:", error);
    alert("Sign-in failed. Please try again.");
  } finally {
    signInButton.disabled = false;
  }
});

signOutButton.addEventListener("click", async () => {
  try {
    await signOut(auth);
  } catch (error) {
    console.error("Sign-out failed:", error);
    alert("Sign-out failed. Please try again.");
  }
});

onAuthStateChanged(auth, updateAccount);

console.info("MAGIK AUTH — INITIALIZED");
