import { createRepo } from '../db/repo.js';

/**
 * Firebase Authentication is the source of truth for login/password. This
 * collection holds app-level profile data (name, phone, role), keyed by the
 * Firebase `uid`.
 * Role "admin" is never set from a public route (Security REQ-5).
 */
export default createRepo('User', {
  collection: 'users',
  fields: ['uid', 'name', 'email', 'phone', 'emailVerified', 'role'],
  required: ['uid', 'name', 'email'],
  defaults: { phone: '', emailVerified: false, role: 'customer' },
  enums: { role: ['customer', 'vendor', 'admin'] },
  timestamps: { updatedAt: false },
});
