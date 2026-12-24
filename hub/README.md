# MAGIKAL HUB

Standalone community frontend for AutoMagika. The app lives in this folder so it can be deployed as its own Vercel project with **Root Directory = `hub`**.

## Current beta features

- Google sign-in only; the signed-in Google identity must use a verified `@gmail.com` address.
- Unique public usernames and profiles.
- Public text posts.
- Exact username lookup.
- Friend requests and accepted-friend list.
- One-to-one text DMs between accepted friends.
- Reporting and blocking controls.

The Hub does not create anonymous Firebase sessions. It uses the same Firebase project as MAGIK. A user who already has a MAGIK account linked to the same Google provider will resolve to the same Firebase UID. A MAGIK guest account must first be linked to Google in MAGIK if its existing UID and data are to carry over.

## Firebase setup

1. In Firebase Console, confirm Google is enabled under Authentication → Sign-in method.
2. Add the Hub's Vercel domain under Authentication → Settings → Authorized domains.
3. In Firestore → Rules, merge/apply the complete rules from `firestore.rules`. This file intentionally preserves the existing `users/{userId}` MAGIK rules as well as adding Hub collections. Do not replace the production rules with an older Hub-only copy.
4. In Firestore → Indexes, create the composite indexes from `firestore.indexes.json` if Firebase does not create them automatically.
5. Test with two separate Gmail accounts before inviting anyone.

## Vercel setup

Create a new Vercel project linked to `lonelyreaper70/automagika` and set Root Directory to `hub`. It is a static site and needs no build command. After deployment, add the new `*.vercel.app` domain to Firebase Authentication's authorized domains.

Then add the resulting Hub URL to the main AutoMagika website as the **TRY OUT THE NEW HUB** destination.

## Important beta limitations

This is a functional first vertical slice, not a production-ready public social network. Reporting and blocking are included, but they do not replace active moderation. Client-side controls cannot reliably detect or prevent all explicit, abusive, spam or otherwise harmful posts/messages. Before a broad public launch, add trusted server-side content moderation, rate limits, App Check, moderator tooling, account-age/abuse controls, and a clear privacy/reporting process. Keep DMs restricted to accepted friends and do not enable attachments until moderation and abuse handling are ready.

Never put service-account keys or other private credentials in this frontend.
