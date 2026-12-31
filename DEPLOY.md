# Deploying RMS for free

Two free services:
- **API** (`server/`) on **Render** free plan.
- **Web app** (Expo web build) on **Firebase Hosting** (Spark plan, free, no card).

Data stays in **Cloud Firestore** and login in **Firebase Auth** (both free within limits).
Vendor/event photos go to **Cloudinary** (free plan), because Firebase Storage needs billing.
Email codes use a **Gmail App Password** (free).

Note: Render's free API sleeps after about 15 minutes without traffic. The first request
after that takes around 30–60 seconds. This is normal on the free plan.

## 0. Accounts and keys
1. **Gmail App Password**: turn on 2-Step Verification on your Google account, then create
   one at https://myaccount.google.com/apppasswords. Use it as `SMTP_PASS`.
2. **Cloudinary**: sign up at https://cloudinary.com. From the dashboard copy the
   *Cloud name*, *API Key* and *API Secret*.
3. **Firebase service account key** (for the API on Render): Firebase console → Project
   settings → Service accounts → **Generate new private key**. Open the JSON and note
   `project_id`, `client_email` and `private_key`. Never commit this file or paste it in chat.
4. **OTP secret**: run `openssl rand -hex 32` (or any long random text).

## 1. Deploy the API on Render
1. Push the project to GitHub (keep `.env` and `serviceAccountKey.json` out of it;
   `.gitignore` already covers `.env`).
2. https://dashboard.render.com → **New → Blueprint** → choose the repo. Render reads
   `render.yaml`.
3. Fill the variables it asks for:
   - `CORS_ORIGIN`: `https://rms-fyp.web.app` (update it after step 2 if your domain differs)
   - `OTP_SECRET`, `SMTP_USER`, `SMTP_PASS`
   - `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`
   - `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY` (paste the private
     key exactly as in the JSON, including the `\n` characters)
4. Deploy. When it is live, open `https://YOUR-API.onrender.com/api/health`. It should
   show `{"ok":true}`. The logs should show `Connected to Firestore`.

## 2. Build and host the web app on Firebase Hosting
1. In `rms-mobile/.env` set the API URL first, because it is baked into the build:
   ```
   EXPO_PUBLIC_API_URL=https://YOUR-API.onrender.com/api
   ```
2. Build the web app from the `rms-mobile` folder:
   ```
   npx expo export --platform web
   ```
   This creates a `dist` folder.
3. Install and log in to the Firebase CLI once:
   ```
   npm install -g firebase-tools
   firebase login
   ```
4. Deploy hosting:
   ```
   firebase deploy --only hosting
   ```
   It prints the site URL, usually `https://rms-fyp.web.app`.
5. Make sure that URL matches `CORS_ORIGIN` on Render. If you used a different domain,
   change `CORS_ORIGIN` there and let Render redeploy.
6. Firebase console → **Authentication → Settings → Authorized domains**. Confirm
   `rms-fyp.web.app` (and `rms-fyp.firebaseapp.com`) is listed. Add it if it is missing.

## 3. Create the first admin, then turn it off
1. Open the web app and use the first-run admin setup once.
2. In Render → rms-api → **Environment**, set `ADMIN_SETUP_ENABLED` to `false`, then save.

## 4. Redeploying after changes
- API: push to GitHub. Render redeploys automatically.
- Web: change `.env` if needed, run `npx expo export --platform web`, then
  `firebase deploy --only hosting`.

## 5. Check
- `https://YOUR-API.onrender.com/api/health` → `{"ok":true}`
- Sign up with a real email. The 6-digit code should arrive in your inbox.
- Upload a vendor photo. The saved URL should start with `https://res.cloudinary.com/`.
- Create a reservation as a customer, then check it appears for the admin.
- Firestore console → data should show `users`, `events`, `reservations`, etc.