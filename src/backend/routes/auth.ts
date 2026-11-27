import crypto from 'crypto';
import { Router, type Response } from 'express';
import {
  createSession,
  db,
  deleteSession,
  hashPassword,
  toSafeUser,
  verifyPassword,
  type DbUser,
} from '../db.ts';
import { requireAuth, type AuthenticatedRequest } from '../middleware/auth.ts';

const router = Router();

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function timingSafeCompareText(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf-8');
  const bufB = Buffer.from(b, 'utf-8');
  if (bufA.length !== bufB.length) {
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
}

router.post('/register', (req, res: Response) => {
  const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  const phone = typeof req.body?.phone === 'string' ? req.body.phone.trim() : '';
  const address = typeof req.body?.address === 'string' ? req.body.address.trim() : '';

  if (name.length < 2 || name.length > 80) {
    res.status(400).json({ error: 'Full name must be between 2 and 80 characters.' });
    return;
  }
  if (!isValidEmail(email)) {
    res.status(400).json({ error: 'Please enter a valid email address.' });
    return;
  }
  if (password.length < 6 || password.length > 128) {
    res.status(400).json({ error: 'Password must be at least 6 characters.' });
    return;
  }

  const existing = db.prepare(`SELECT id FROM users WHERE email = ?`).get(email);
  if (existing) {
    res.status(409).json({ error: 'An account with this email already exists.' });
    return;
  }

  const { hash, salt } = hashPassword(password);
  const result = db
    .prepare(
      `INSERT INTO users (name, email, password_hash, salt, role, phone, address, status)
       VALUES (?, ?, ?, ?, 'user', ?, ?, 'active')`
    )
    .run(name, email, hash, salt, phone, address);

  const createdUser = db
    .prepare(`SELECT * FROM users WHERE id = ?`)
    .get(result.lastInsertRowid) as DbUser;

  const token = createSession(createdUser.id);
  res.status(201).json({
    token,
    user: toSafeUser(createdUser),
  });
});

router.post('/login', (req, res: Response) => {
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';

  if (!isValidEmail(email) || !password) {
    res.status(400).json({ error: 'Email and password are required.' });
    return;
  }

  const user = db.prepare(`SELECT * FROM users WHERE email = ?`).get(email) as DbUser | undefined;
  if (!user || !verifyPassword(password, user.password_hash, user.salt)) {
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }

  if (user.status !== 'active') {
    res.status(403).json({ error: 'Your account has been suspended. Contact an administrator.' });
    return;
  }

  const token = createSession(user.id);
  res.json({
    token,
    user: toSafeUser(user),
  });
});

router.get('/admin-status', (_req, res: Response) => {
  const adminCountRow = db
    .prepare(`SELECT COUNT(*) AS count FROM users WHERE role = 'admin'`)
    .get() as { count: number };
  const envPasscode = (process.env.ADMIN_PASSCODE || '').trim();

  res.json({
    hasAdmin: adminCountRow.count > 0,
    hasEnvPasscode: envPasscode.length > 0,
    needsSetup: adminCountRow.count === 0 && envPasscode.length === 0,
  });
});

router.post('/admin-setup', (req, res: Response) => {
  const envPasscode = (process.env.ADMIN_PASSCODE || '').trim();
  if (envPasscode.length > 0) {
    res.status(403).json({
      error: 'Admin passcode is configured in environment settings. Use Admin Login directly.',
    });
    return;
  }

  const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';

  if (name.length < 2 || name.length > 80) {
    res.status(400).json({ error: 'Administrator name must be between 2 and 80 characters.' });
    return;
  }
  if (!isValidEmail(email)) {
    res.status(400).json({ error: 'Please enter a valid administrator email.' });
    return;
  }
  if (password.length < 8 || password.length > 128) {
    res.status(400).json({ error: 'Administrator password must be at least 8 characters.' });
    return;
  }

  const setupTx = db.transaction(() => {
    const adminCountRow = db
      .prepare(`SELECT COUNT(*) AS count FROM users WHERE role = 'admin'`)
      .get() as { count: number };
    if (adminCountRow.count > 0) {
      return null;
    }

    const existingEmail = db.prepare(`SELECT id FROM users WHERE email = ?`).get(email);
    if (existingEmail) {
      throw new Error('EMAIL_EXISTS');
    }

    const { hash, salt } = hashPassword(password);
    const result = db
      .prepare(
        `INSERT INTO users (name, email, password_hash, salt, role, status)
         VALUES (?, ?, ?, ?, 'admin', 'active')`
      )
      .run(name, email, hash, salt);

    return db
      .prepare(`SELECT * FROM users WHERE id = ?`)
      .get(result.lastInsertRowid) as DbUser;
  });

  try {
    const createdAdmin = setupTx();
    if (!createdAdmin) {
      res.status(403).json({ error: 'An administrator account has already been claimed.' });
      return;
    }
    const token = createSession(createdAdmin.id);
    res.status(201).json({
      token,
      user: toSafeUser(createdAdmin),
    });
  } catch (err) {
    if (err instanceof Error && err.message === 'EMAIL_EXISTS') {
      res.status(409).json({ error: 'This email is already registered as a regular user.' });
      return;
    }
    res.status(500).json({ error: 'Failed to complete administrator setup.' });
  }
});

router.post('/admin-login', (req, res: Response) => {
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  const envPasscode = (process.env.ADMIN_PASSCODE || '').trim();

  if (!password) {
    res.status(400).json({ error: 'Credentials are required.' });
    return;
  }

  if (envPasscode.length > 0 && timingSafeCompareText(password, envPasscode)) {
    const targetEmail = isValidEmail(email) ? email : 'admin@ecosort.local';
    let adminUser = db
      .prepare(`SELECT * FROM users WHERE role = 'admin' LIMIT 1`)
      .get() as DbUser | undefined;

    if (!adminUser) {
      const { hash, salt } = hashPassword(crypto.randomBytes(24).toString('hex'));
      const resInsert = db
        .prepare(
          `INSERT INTO users (name, email, password_hash, salt, role, status)
           VALUES (?, ?, ?, ?, 'admin', 'active')`
        )
        .run('Municipal Administrator', targetEmail, hash, salt);
      adminUser = db
        .prepare(`SELECT * FROM users WHERE id = ?`)
        .get(resInsert.lastInsertRowid) as DbUser;
    }

    const token = createSession(adminUser.id);
    res.json({
      token,
      user: toSafeUser(adminUser),
    });
    return;
  }

  if (!isValidEmail(email)) {
    res.status(400).json({ error: 'Please enter your administrator email address.' });
    return;
  }

  const adminUser = db
    .prepare(`SELECT * FROM users WHERE email = ? AND role = 'admin'`)
    .get(email) as DbUser | undefined;

  if (!adminUser || !verifyPassword(password, adminUser.password_hash, adminUser.salt)) {
    res.status(401).json({ error: 'Invalid administrator credentials.' });
    return;
  }

  if (adminUser.status !== 'active') {
    res.status(403).json({ error: 'Administrator account is suspended.' });
    return;
  }

  const token = createSession(adminUser.id);
  res.json({
    token,
    user: toSafeUser(adminUser),
  });
});

router.get('/me', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  res.json({ user: req.user });
});

router.post('/logout', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  if (req.authToken) {
    deleteSession(req.authToken);
  }
  res.json({ success: true });
});

export default router;
