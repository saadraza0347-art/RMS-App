import { Router } from '../middleware/asyncRouter.js';
import { sendError } from '../middleware/errors.js';
import crypto from 'crypto';
import User from '../models/User.js';
import EmailOtp from '../models/EmailOtp.js';
import { firebaseAuth } from '../firebaseAdmin.js';
import { rateLimit } from '../middleware/rateLimit.js';
import { sendSignupOtp } from '../utils/mailer.js';

/**
 * Sign-up with email verification.
 *
 *   1. POST /api/auth/signup/send-otp  { email, name }
 *        -> emails a 6-digit code (valid 10 minutes)
 *   2. POST /api/auth/signup/verify    { email, code, name, phone, password, role }
 *        -> checks the code, creates the Firebase login + the app profile
 *           together, and returns a Firebase custom token the app signs in with.
 *
 * Because the account is only created after the code is checked, every
 * customer and vendor account has a verified email, and the profile (with the
 * right role) already exists the moment the app signs in.
 */
const router = Router();

const OTP_MINUTES = 10;
const RESEND_SECONDS = 60;
const MAX_ATTEMPTS = 5;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const sendLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 8, message: 'Too many codes requested from this device. Please wait a few minutes and try again.' });
const verifyLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 30 });

const normEmail = (v) => String(v || '').trim().toLowerCase();
const hashCode = (email, code) =>
  crypto.createHash('sha256').update(`${email}:${code}:${process.env.OTP_SECRET || 'rms-otp'}`).digest('hex');

function sameHash(a, b) {
  const x = Buffer.from(a, 'hex');
  const y = Buffer.from(b, 'hex');
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

/** The app profile for this email (emails are stored lowercased). */
function findProfileByEmail(email) {
  return User.findOne({ email });
}

async function findFirebaseUser(email) {
  try {
    return await firebaseAuth.getUserByEmail(email);
  } catch (err) {
    if (err.code === 'auth/user-not-found') return null;
    throw err;
  }
}

/* ------------------------------ 1. send the code ------------------------------ */
router.post('/signup/send-otp', sendLimiter, async (req, res) => {
  try {
    const email = normEmail(req.body?.email);
    const name = String(req.body?.name || '').trim().slice(0, 80);
    if (!EMAIL_RE.test(email)) return res.status(400).json({ error: 'Please enter a valid email address.' });

    if (await findProfileByEmail(email)) {
      return res.status(409).json({ error: 'An account with this email already exists. Please log in instead.' });
    }

    const existing = await EmailOtp.findOne({ email, purpose: 'signup' });
    if (existing) {
      const wait = RESEND_SECONDS - Math.floor((Date.now() - existing.lastSentAt.getTime()) / 1000);
      if (wait > 0) {
        res.set('Retry-After', String(wait));
        return res.status(429).json({ error: `Please wait ${wait}s before asking for a new code.`, resendInSec: wait });
      }
    }

    const code = String(crypto.randomInt(0, 1_000_000)).padStart(6, '0');
    const now = new Date();
    await EmailOtp.findOneAndUpdate(
      { email, purpose: 'signup' },
      { $set: { codeHash: hashCode(email, code), attempts: 0, lastSentAt: now, expiresAt: new Date(now.getTime() + OTP_MINUTES * 60 * 1000) } },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );

    let delivered;
    try {
      ({ delivered } = await sendSignupOtp({ to: email, name, code, minutes: OTP_MINUTES }));
    } catch (mailErr) {
      console.error('Could not send signup email:', mailErr.message);
      await EmailOtp.deleteOne({ email, purpose: 'signup' });
      return res.status(502).json({ error: "We couldn't send the verification email. Please check the address and try again." });
    }

    res.json({ email, expiresInSec: OTP_MINUTES * 60, resendInSec: RESEND_SECONDS, delivered });
  } catch (err) {
    sendError(res, err);
  }
});

/* -------------------------- 2. check code + create account -------------------------- */
router.post('/signup/verify', verifyLimiter, async (req, res) => {
  try {
    const email = normEmail(req.body?.email);
    const code = String(req.body?.code || '').replace(/\D/g, '');
    const name = String(req.body?.name || '').trim().slice(0, 80);
    const phone = String(req.body?.phone || '').trim().slice(0, 30);
    const password = String(req.body?.password || '');
    // Customers and vendors can sign themselves up; "admin" never comes from here.
    const role = req.body?.role === 'vendor' ? 'vendor' : 'customer';

    if (!EMAIL_RE.test(email)) return res.status(400).json({ error: 'Please enter a valid email address.' });
    if (!name || !phone) return res.status(400).json({ error: 'Please fill in your name and phone number.' });
    if (password.length < 6) return res.status(400).json({ error: 'Password must be at least 6 characters long.' });
    if (code.length !== 6) return res.status(400).json({ error: 'Enter the 6-digit code from the email.' });

    const otp = await EmailOtp.findOne({ email, purpose: 'signup' });
    if (!otp || otp.expiresAt.getTime() < Date.now()) {
      return res.status(410).json({ error: 'This code has expired. Tap "Resend code" to get a new one.', expired: true });
    }
    if (otp.attempts >= MAX_ATTEMPTS) {
      await EmailOtp.deleteOne({ _id: otp._id });
      return res.status(429).json({ error: 'Too many wrong codes. Tap "Resend code" to get a new one.', expired: true });
    }
    if (!sameHash(otp.codeHash, hashCode(email, code))) {
      otp.attempts += 1;
      await EmailOtp.updateOne({ _id: otp._id }, { $set: { attempts: otp.attempts } });
      const left = MAX_ATTEMPTS - otp.attempts;
      return res.status(400).json({
        error: left > 0 ? `That code isn't right. ${left} attempt${left === 1 ? '' : 's'} left.` : 'Too many wrong codes. Tap "Resend code" to get a new one.',
        expired: left <= 0,
      });
    }

    // Use the code up atomically, so two quick taps can't create two accounts.
    const consumed = await EmailOtp.findOneAndDelete({ _id: otp._id, codeHash: otp.codeHash });
    if (!consumed) return res.status(409).json({ error: 'This code was already used. Please log in.' });

    if (await findProfileByEmail(email)) {
      return res.status(409).json({ error: 'An account with this email already exists. Please log in instead.' });
    }

    // A Firebase login without a profile is left over from an unfinished
    // sign-up. The code just proved this person owns the email, so reuse it.
    const leftover = await findFirebaseUser(email);
    const firebaseUser = leftover
      ? await firebaseAuth.updateUser(leftover.uid, { password, displayName: name, emailVerified: true, disabled: false })
      : await firebaseAuth.createUser({ email, password, displayName: name, emailVerified: true });

    let user;
    try {
      user = await User.create({ uid: firebaseUser.uid, name, email, phone, role, emailVerified: true });
    } catch (dbErr) {
      if (!leftover) await firebaseAuth.deleteUser(firebaseUser.uid).catch(() => {});
      throw dbErr;
    }

    const customToken = await firebaseAuth.createCustomToken(firebaseUser.uid);
    console.log(`New ${role} account: ${email}`);
    res.status(201).json({ customToken, user });
  } catch (err) {
    const friendly = {
      'auth/email-already-exists': 'An account with this email already exists. Please log in instead.',
      'auth/invalid-password': 'Password must be at least 6 characters long.',
      'auth/invalid-email': 'Please enter a valid email address.',
    }[err.code];
    if (friendly) return res.status(400).json({ error: friendly });
    return sendError(res, err);
  }
});

export default router;
