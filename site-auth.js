import { auth, googleProvider, authReady } from "./firebase.js";
import {
  onAuthStateChanged,
  linkWithPopup,
  signInWithPopup,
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
    signIn.disabled = true;
    feedback.textContent = "Connecting Google account…";
    try {
      await authReady;
      const guest = auth.currentUser;
      const guestConversations = guest?.isAnonymous ? await exportGuestConversations() : [];
      try {
        if (guest?.isAnonymous) await linkWithPopup(guest, googleProvider);
        else await signInWithPopup(auth, googleProvider);
      } catch (error) {
        if (guest?.isAnonymous && error.code === "auth/credential-already-in-use") {
          await signInWithPopup(auth, googleProvider);
          if (guestConversations.length) {
            const count = await importGuestConversations(guestConversations);
            feedback.textContent = `Imported ${count} guest conversation(s).`;
          }
        } else throw error;
      }
      feedback.textContent = "Google account connected.";
      setMenuOpen(false);
    } catch (error) {
      console.error("AutoMagika account sign-in failed:", error);
      feedback.textContent = error.code === "auth/popup-blocked"
        ? "Allow pop-ups for this site, then try again."
        : "Sign-in failed. Your guest session is still available.";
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
