import { auth, googleProvider, authReady } from "./firebase.js";
import {
  onAuthStateChanged,
  linkWithPopup,
  signInWithPopup,
  signInWithRedirect,
  signOut
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";
import {
  exportGuestConversations,
  importGuestConversations
} from "./magik-database.js";

const trigger = document.getElementById("accountTrigger");
const menu = document.getElementById("accountMenu");
const avatar = document.getElementById("siteAvatar");
const label = document.getElementById("siteAccountLabel");
const name = document.getElementById("siteAccountName");
const detail = document.getElementById("siteAccountDetail");
const signIn = document.getElementById("siteSignIn");
const signOutButton = document.getElementById("siteSignOut");
const feedback = document.getElementById("siteAuthFeedback");

if (trigger && menu) {
  const setMenuOpen = open => {
    menu.hidden = !open;
    trigger.setAttribute("aria-expanded", String(open));
  };

  trigger.addEventListener("click", () => setMenuOpen(menu.hidden));
  document.addEventListener("click", event => {
    if (!menu.hidden && !event.target.closest("#siteAccount")) setMenuOpen(false);
  });
  document.addEventListener("keydown", event => {
    if (event.key === "Escape") {
      setMenuOpen(false);
      trigger.focus();
    }
  });

  function renderUser(user) {
    if (!user || user.isAnonymous) {
      avatar.replaceChildren(document.createTextNode("G"));
      label.textContent = "Guest";
      name.textContent = "Guest session";
      detail.textContent = "Sign in to keep your account available across devices.";
      signIn.hidden = false;
      signOutButton.hidden = true;
      trigger.setAttribute("aria-label", "Guest account menu");
      return;
    }

    const displayName = user.displayName || user.email?.split("@")[0] || "Member";
    const firstName = displayName.trim().split(/\s+/)[0] || "Member";
    label.textContent = firstName;
    name.textContent = displayName;
    detail.textContent = user.email || "Google account connected";

    if (user.photoURL) {
      const image = document.createElement("img");
      image.src = user.photoURL;
      image.alt = "";
      image.referrerPolicy = "no-referrer";
      avatar.replaceChildren(image);
    } else {
      avatar.textContent = firstName.charAt(0).toUpperCase();
    }

    signIn.hidden = true;
    signOutButton.hidden = false;
    trigger.setAttribute("aria-label", `Account menu for ${displayName}`);
  }

  signIn.addEventListener("click", async () => {
    const guest = auth.currentUser;
    if (!guest) {
      feedback.textContent = "Account is still initializing. Please try again in a moment.";
      return;
    }

    signIn.disabled = true;
    feedback.textContent = "Opening Google sign-in…";

    // Start the auth operation directly in the click gesture. Awaiting authReady
    // or Firestore exports first can make browsers block Firebase's popup.
    try {
      const operation = guest.isAnonymous
        ? linkWithPopup(guest, googleProvider)
        : signInWithPopup(auth, googleProvider);

      await operation;
      feedback.textContent = "Google account connected.";
      setMenuOpen(false);
    } catch (error) {
      if (guest.isAnonymous && error.code === "auth/credential-already-in-use") {
        // The Google account belongs to another Firebase user; use redirect
        // because the popup gesture may already have been consumed.
        await signInWithRedirect(auth, googleProvider);
        return;
      }
      console.error("AutoMagika account sign-in failed:", error);
      feedback.textContent = error.code === "auth/popup-blocked"
        ? "The browser blocked the sign-in popup. Allow pop-ups and try again."
        : `Sign-in failed (${error.code || "unknown"}). Your guest session is still available.`;
    } finally {
      signIn.disabled = false;
    }
  });

  signOutButton.addEventListener("click", async () => {
    signOutButton.disabled = true;
    feedback.textContent = "Signing out…";
    try {
      await signOut(auth);
      feedback.textContent = "Signed out. A fresh guest session will start.";
      setMenuOpen(false);
    } catch (error) {
      console.error("AutoMagika account sign-out failed:", error);
      feedback.textContent = "Sign-out failed. Please try again.";
    } finally {
      signOutButton.disabled = false;
    }
  });

  onAuthStateChanged(auth, renderUser);
  authReady.then(renderUser).catch(error => {
    console.error("Account session could not initialize:", error);
    label.textContent = "ACCOUNT";
    name.textContent = "Account unavailable";
    detail.textContent = "Refresh the page or try again later.";
  });
}
