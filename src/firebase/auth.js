import {
  signInWithCustomToken,
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
  signOut,
  updateProfile,
  EmailAuthProvider,
  reauthenticateWithCredential,
  updatePassword,
} from 'firebase/auth';
import { auth } from './config';
import { api } from '../api/client';

/**
 * Sign-up, step 1: email a 6-digit verification code to the address.
 * Resolves to { email, expiresInSec, resendInSec, delivered }; `delivered`
 * is false when the server has no email set up and printed the code in its
 * terminal instead.
 */
export async function requestSignupCode({ email, name }) {
  return api.post('/auth/signup/send-otp', { email, name });
}

/**
 * Sign-up, step 2 (REQ-1 / REQ-2): send the code with the account details.
 * The server checks the code, then creates the Firebase login and the
 * app profile (role "customer" or "vendor" — never "admin") together,
 * and hands back a token we sign in with. Any number of customers and
 * vendors can sign up this way; each needs their own email.
 */
export async function registerUser({ name, email, phone, password, role, code }) {
  if (!password || password.length < 6) {
    throw new Error('Password must be at least 6 characters long.');
  }
  const { customToken } = await api.post('/auth/signup/verify', { name, email, phone, password, role, code });
  const credential = await signInWithCustomToken(auth, customToken);
  return credential.user;
}

/** REQ-3: authenticate with email + password via Firebase Authentication. */
export async function loginUser(email, password) {
  const credential = await signInWithEmailAndPassword(auth, email, password);
  return credential.user;
}

/** REQ-5: "Forgot Password" — sends a password reset email. */
export async function resetPassword(email) {
  await sendPasswordResetEmail(auth, email);
}

/** REQ-6: log out the current user. */
export async function logoutUser() {
  await signOut(auth);
}

/** Fetch the app user profile (contains the `role` field used for admin gating). */
export async function getUserProfile() {
  try {
    return await api.get('/users/me');
  } catch (err) {
    // A login with no RMS profile = an unfinished sign-up; the caller handles it.
    if (err.code === 'profile-missing') throw err;
    return null;
  }
}

/** REQ-4: view and edit profile (name, phone only — email is not editable). */
export async function updateUserProfile(uid, { name, phone }) {
  await api.patch('/users/me', { name, phone });
  if (auth.currentUser) {
    await updateProfile(auth.currentUser, { displayName: name });
  }
}

/**
 * Change password while logged in (Profile page). Firebase only allows a
 * password change shortly after signing in, so we first re-check the
 * current password (reauthenticate), which also stops someone using a
 * session left open on a shared computer from locking the owner out.
 */
export async function changePassword(currentPassword, newPassword) {
  if (!newPassword || newPassword.length < 6) {
    throw new Error('Your new password must be at least 6 characters long.');
  }
  const user = auth.currentUser;
  if (!user?.email) throw new Error('Please log in again and retry.');
  try {
    const credential = EmailAuthProvider.credential(user.email, currentPassword);
    await reauthenticateWithCredential(user, credential);
  } catch (err) {
    if (['auth/wrong-password', 'auth/invalid-credential', 'auth/invalid-login-credentials'].includes(err.code)) {
      throw new Error('Your current password is incorrect.');
    }
    throw err;
  }
  await updatePassword(user, newPassword);
}
