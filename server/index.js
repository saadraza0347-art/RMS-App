import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';

import './firebaseAdmin.js'; // must init before routes use it
import usersRouter from './routes/users.js';
import eventsRouter from './routes/events.js';
import servicesRouter from './routes/services.js';
import reservationsRouter from './routes/reservations.js';
import vendorsRouter from './routes/vendors.js';
import serviceBookingsRouter from './routes/serviceBookings.js';
import reviewsRouter from './routes/reviews.js';
import uploadsRouter from './routes/uploads.js';
import adminSetupRouter from './routes/adminSetup.js';
import notificationsRouter from './routes/notifications.js';
import messagesRouter from './routes/messages.js';
import contactRouter from './routes/contact.js';
import authRouter from './routes/auth.js';
import { verifyMailer } from './utils/mailer.js';
import { db } from './db/repo.js';
import fs from 'fs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Refuse to start in production with missing settings, instead of running insecurely.
if (process.env.NODE_ENV === 'production') {
  const required = ['OTP_SECRET', 'CORS_ORIGIN', 'SMTP_USER', 'SMTP_PASS', 'CLOUDINARY_CLOUD_NAME', 'CLOUDINARY_API_KEY', 'CLOUDINARY_API_SECRET'];
  const missing = required.filter((k) => !process.env[k]);
  if (missing.length) {
    console.error(`Refusing to start in production. Set these in the host's environment: ${missing.join(', ')}`);
    process.exit(1);
  }
}

const app = express();

// Needed so the rate limiter sees the visitor's real IP when this runs
// behind a host's proxy (Render, Railway, Nginx, ...).
app.set('trust proxy', 1);

// Allowed browser origins: whatever CORS_ORIGIN lists, plus (outside
// production) any localhost / home-Wi-Fi address, so opening the web app from
// your PC's IP or a phone browser works without editing .env.
const allowedOrigins = (process.env.CORS_ORIGIN || '').split(',').map((s) => s.trim()).filter(Boolean);
const PRIVATE_ORIGIN = /^https?:\/\/(localhost|127\.0\.0\.1|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+)(:\d+)?$/;
app.use(cors({
  origin(origin, done) {
    if (!origin) return done(null, true); // native apps, curl, same-origin
    if (allowedOrigins.includes('*') || allowedOrigins.length === 0) return done(null, true);
    if (allowedOrigins.includes(origin)) return done(null, true);
    if (process.env.NODE_ENV !== 'production' && PRIVATE_ORIGIN.test(origin)) return done(null, true);
    return done(null, false);
  },
}));
app.use(express.json({ limit: '1mb' }));

// A few basic security headers on every response.
app.use((_req, res, next) => {
  res.set('X-Content-Type-Options', 'nosniff');
  res.set('X-Frame-Options', 'SAMEORIGIN');
  res.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

app.get('/api/health', (_req, res) => res.json({ ok: true }));

app.use('/api/auth', authRouter);
app.use('/api/users', usersRouter);
app.use('/api/events', eventsRouter);
app.use('/api/services', servicesRouter);
app.use('/api/reservations', reservationsRouter);
app.use('/api/vendors', vendorsRouter);
app.use('/api/service-bookings', serviceBookingsRouter);
app.use('/api/reviews', reviewsRouter);
app.use('/api/uploads', uploadsRouter);
app.use('/api/admin-setup', adminSetupRouter);
app.use('/api/notifications', notificationsRouter);
app.use('/api/messages', messagesRouter);
app.use('/api/contact', contactRouter);

// Unknown /api/... paths get a JSON 404 instead of an HTML page.
app.use('/api', (_req, res) => res.status(404).json({ error: 'Not found.' }));

/*
 * Optional single-server deployment: run `npm run build` in the project
 * root, set SERVE_CLIENT=true, and this same Node process also serves the
 * React app — one URL, one host, no separate static hosting needed.
 */
const clientDist = path.join(__dirname, '..', 'dist');
if (process.env.SERVE_CLIENT === 'true' && fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get('*', (_req, res) => res.sendFile(path.join(clientDist, 'index.html')));
  console.log('Serving the built frontend from', clientDist);
}

// Fallback error handler for anything that slipped past a route's own try/catch.
app.use((err, _req, res, _next) => {
  const status = err.status || 500;
  if (status >= 500) console.error(err);
  // Don't expose internal error text for server-side failures.
  res.status(status).json({ error: status < 500 ? err.message : 'Something went wrong on our side. Please try again.' });
});

const PORT = process.env.PORT || 5000;

// Check the Firestore connection before accepting traffic, so a bad key or a
// missing database shows up straight away in the logs.
(async () => {
  try {
    await db().listCollections();
    console.log('Connected to Firestore');
  } catch (err) {
    console.error(`Failed to connect to Firestore: ${err.message}`);
    console.error('Check server/serviceAccountKey.json (or FIREBASE_* in server/.env) and that Firestore is created in the Firebase project.');
    process.exit(1);
  }
  app.listen(PORT, () => {
    console.log(`RMS API listening on port ${PORT}`);
    verifyMailer();
  });
})();