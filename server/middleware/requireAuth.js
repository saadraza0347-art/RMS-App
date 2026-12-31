import { firebaseAuth } from '../firebaseAdmin.js';
import User from '../models/User.js';

/**
 * Every protected route sends `Authorization: Bearer <Firebase ID token>`.
 * We verify that token with the Firebase Admin SDK (a pure cryptographic
 * check against Firebase Auth), then load the matching app user profile
 * (role, name, phone, ...) and attach both to `req` for downstream routes.
 */
async function verifyRequest(req, res) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) {
    res.status(401).json({ error: 'Missing Authorization bearer token.' });
    return false;
  }
  try {
    const decoded = await firebaseAuth.verifyIdToken(token);
    req.firebaseUser = decoded; // { uid, email, email_verified, ... }
    // Same object under a provider-neutral name, used by some route modules.
    req.authUser = decoded;
    req.userProfile = (await User.findOne({ uid: decoded.uid })) || null;
    return true;
  } catch (err) {
    console.error('Auth verification failed:', err.message);
    res.status(401).json({ error: 'Invalid or expired token.' });
    return false;
  }
}

/**
 * Logged in AND has an RMS profile. Accounts are only created after the
 * email code is checked (routes/auth.js), so a Firebase login without a
 * profile is an unfinished/unverified sign-up and gets no access to app data.
 */
export async function requireAuth(req, res, next) {
  if (!(await verifyRequest(req, res))) return;
  if (!req.userProfile) {
    return res.status(403).json({
      error: 'Your account setup isn\'t finished. Please create your account again and verify your email.',
      code: 'profile-missing',
    });
  }
  next();
}

/** Logged in; the profile may not exist yet. Only for the /users/me endpoints. */
export async function requireLogin(req, res, next) {
  if (!(await verifyRequest(req, res))) return;
  next();
}

/** Use after requireAuth. Rejects with 403 unless the caller's role is "admin". */
export function requireAdmin(req, res, next) {
  if (req.userProfile?.role !== 'admin') {
    return res.status(403).json({ error: 'Admin access required.' });
  }
  next();
}

/** Use after requireAuth. Rejects with 403 unless the caller's role is "vendor". */
export function requireVendor(req, res, next) {
  if (req.userProfile?.role !== 'vendor') {
    return res.status(403).json({ error: 'A vendor account is required for this action.' });
  }
  next();
}
