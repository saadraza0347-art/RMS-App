/**
 * Sends an error response without leaking internal details.
 *  - Errors we raised on purpose (validation, not found, etc.) carry a 4xx `status` and their message is shown.
 *  - Known Firebase Auth errors get a friendly message.
 *  - Anything else (Firestore outages, bugs) is logged on the server and the client only sees a generic 500.
 */
const AUTH_MESSAGES = {
  'auth/email-already-exists': 'An account with that email already exists.',
  'auth/invalid-email': 'Please enter a valid email address.',
  'auth/weak-password': 'Password is too weak. Use at least 6 characters.',
  'auth/invalid-password': 'Password must be at least 6 characters.',
};

export function sendError(res, err) {
  if (err && err.status >= 400 && err.status < 500) {
    return res.status(err.status).json({ error: err.message });
  }
  if (err && typeof err.code === 'string' && AUTH_MESSAGES[err.code]) {
    return res.status(400).json({ error: AUTH_MESSAGES[err.code] });
  }
  console.error(err);
  return res.status(500).json({ error: 'Something went wrong on our side. Please try again.' });
}
