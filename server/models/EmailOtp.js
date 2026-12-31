import { createRepo } from '../db/repo.js';

/**
 * A one-time signup code emailed to someone. Only a hash of the code is
 * stored. Expired codes are rejected by the signup route (expiresAt), and
 * the route deletes the code once it's used or too many guesses were made.
 */
export default createRepo('EmailOtp', {
  collection: 'emailOtps',
  fields: ['email', 'purpose', 'codeHash', 'attempts', 'expiresAt', 'lastSentAt'],
  required: ['email', 'codeHash', 'expiresAt', 'lastSentAt'],
  defaults: { purpose: 'signup', attempts: 0 },
  casts: { attempts: 'number', expiresAt: 'date', lastSentAt: 'date' },
  enums: { purpose: ['signup'] },
  timestamps: false,
});
