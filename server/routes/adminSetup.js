import { Router } from '../middleware/asyncRouter.js';
import { sendError } from '../middleware/errors.js';
import User from '../models/User.js';
import { firebaseAuth } from '../firebaseAdmin.js';

const router = Router();

/** Public: lets the frontend know whether the one-time setup is still available. */
router.get('/status', async (_req, res) => {
  const adminExists = (await User.countDocuments({ role: 'admin' })) > 0;
  res.json({ adminExists });
});

/**
 * Public, but self-limiting: creates the very first admin account. Once any
 * admin exists in the database, this always rejects — there's no way to
 * create a second admin through this route, by design. Every admin after
 * the first has to be promoted manually in the database by an existing
 * admin, the same as before this route existed.
 */
router.post('/', async (req, res) => {
  // Off in production unless ADMIN_SETUP_ENABLED=true is set for the first deploy.
  // Set it back to false (or remove it) once the first admin exists.
  const setupEnabled = process.env.ADMIN_SETUP_ENABLED
    ? process.env.ADMIN_SETUP_ENABLED === 'true'
    : process.env.NODE_ENV !== 'production';
  if (!setupEnabled) return res.status(404).json({ error: 'Not found.' });

  try {
    const adminExists = (await User.countDocuments({ role: 'admin' })) > 0;
    if (adminExists) {
      return res.status(403).json({ error: 'An admin account already exists. This one-time setup is no longer available.' });
    }

    const { name, email, password } = req.body;
    if (!name || !email || !password || password.length < 6) {
      return res.status(400).json({ error: 'Name, email and a password of at least 6 characters are required.' });
    }

    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(409).json({ error: 'An account with that email already exists. Log in and ask an existing admin to promote it instead.' });
    }

    const firebaseUser = await firebaseAuth.createUser({ email, password, displayName: name });

    let user;
    try {
      user = await User.create({ uid: firebaseUser.uid, name, email, role: 'admin' });
    } catch (dbErr) {
      // Roll back the Firebase account if we couldn't save the profile, so we
      // don't leave a half-created login behind.
      await firebaseAuth.deleteUser(firebaseUser.uid).catch(() => {});
      throw dbErr;
    }

    // A custom token lets the frontend sign this brand-new account straight
    // into the browser session, without needing a second password prompt.
    const customToken = await firebaseAuth.createCustomToken(firebaseUser.uid);

    res.status(201).json({ customToken, user });
  } catch (err) {
    sendError(res, err);
  }
});

export default router;
