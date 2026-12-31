# RMS — Reservation Management System (Expo app + API)

One folder, one command. The Expo app (phone, web and desktop browser) and the
Express API in `server/` start together in a single terminal.
Firebase handles logins; all app data lives in Cloud Firestore.

## What you need
- Node.js 20 or newer
- A Firebase project with **Cloud Firestore** created (Native mode, production rules). The free tier is enough for a small app.
- `server/serviceAccountKey.json` for the same Firebase project (Firebase Console → Project settings → Service accounts → Generate new private key)

## Run it
```bash
npm install        # first time only: installs the app AND the server
npm start          # API + Expo in one terminal
```
- Press **w** to open the web app, or scan the QR code with **Expo Go** on your phone (same Wi-Fi as the PC).
- `npm run web` does the same and opens the browser straight away.
- Server log lines are marked `[api]`. **Ctrl+C** stops both.
- If Firestore can't be reached, the API stops with a clear message and the app stops with it.

First time only: `npm run seed` adds sample events, services and demo vendors.
Create the admin from the app's **First-time admin setup** link (or `npm run seed:admin -- you@example.com`).

You don't need to edit `.env` for a phone any more: the app swaps `localhost`
for your PC's Wi-Fi address automatically when it runs in Expo Go.

Other scripts: `npm run server` (API only), `npm run app` (Expo only), `npm run android` / `npm run ios`.

## Accounts and email verification
Anyone can sign up as a **customer** or a **vendor** — as many accounts as you like, one per email.
Sign-up is two steps:
1. Fill in name, email, phone, password and choose Customer or Vendor.
2. Enter the 6-digit code sent to that email (valid 10 minutes, 5 tries, resend after 60 s).

The account is only created after the code is correct, so every account has a verified email,
and vendors land straight on their vendor dashboard.

**Sending real emails:** add your SMTP details to `server/.env`. For Gmail:
```
SMTP_USER=yourname@gmail.com
SMTP_PASS=your 16-character App Password   # https://myaccount.google.com/apppasswords
```
Until that's set, nothing is emailed: the code is printed in the `npm start` terminal
and the app tells you to look there — handy for testing.

## Bills
- **Vendor bookings:** customers tick one or more of a vendor's services, set guests / hours / vehicles /
  packages where the price is per unit, and see an itemised bill with the total before sending. The bill
  is saved with the request and shown to the customer (Requests), the vendor (Booking requests), the admin
  (Marketplace) and in the chat header.
- **Event reservations:** the confirm screen shows the event base price, each service line and the total.
- The server always recalculates every bill from the prices stored in the database.

## Configuration files
- `.env` — app settings (`EXPO_PUBLIC_*`, Firebase web config). Template: `.env.example`.
- `server/.env` — port, CORS, SMTP. Template: `server/.env.example`.
- Never share `server/serviceAccountKey.json` or the `.env` files publicly.

## Build installable apps
- Web: `npx expo export --platform web` creates `dist/`. Set `SERVE_CLIENT=true` in `server/.env`
  and the API serves the web app too (one URL).
- Android/iOS: `npx eas-cli@latest build -p android --profile preview` (APK) or `-p ios`.

## Database (Cloud Firestore)
- The app reads and writes Firestore only through the API (`server/db/repo.js`). The
  app itself never touches Firestore directly, so keep the Firestore security rules in
  production mode (deny all). The API uses the service account, which bypasses the rules.
- Data is not carried over from the older MongoDB version. Start fresh, then run `npm run seed`.
