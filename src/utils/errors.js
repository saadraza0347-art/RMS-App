const FRIENDLY_MESSAGES = {
  'auth/email-already-in-use': 'An account with this email already exists.',
  'auth/invalid-email': 'Please enter a valid email address.',
  'auth/weak-password': 'Password must be at least 6 characters.',
  'auth/user-not-found': 'Invalid email or password.',
  'auth/wrong-password': 'Invalid email or password.',
  'auth/invalid-credential': 'Invalid email or password.',
  'auth/too-many-requests': 'Too many attempts. Please wait a moment and try again.',
  'auth/requires-recent-login': 'For your security, please log out, log back in, and try again.',
  'auth/network-request-failed': 'Cannot connect. Please check your internet connection.',
  'unavailable': 'Cannot connect. Please try again later.',
};

export function toFriendlyMessage(error) {
  if (!error) return '';
  const code = error.code || '';
  return FRIENDLY_MESSAGES[code] || error.message || 'Something went wrong. Please try again.';
}

