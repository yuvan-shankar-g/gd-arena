const express = require('express');
const bcrypt = require('bcryptjs');
const store = require('../store');
const { signToken, publicUser, requireAuth, asyncHandler } = require('../auth');

const router = express.Router();
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

router.post('/register', asyncHandler(async (req, res) => {
  const { name, email, password } = req.body || {};
  if (!name || String(name).trim().length < 2) {
    return res.status(400).json({ error: 'Please enter your full name.' });
  }
  if (!EMAIL_RE.test(String(email || ''))) {
    return res.status(400).json({ error: 'Please enter a valid email address.' });
  }
  if (!password || String(password).length < 6) {
    return res.status(400).json({ error: 'Password must be at least 6 characters.' });
  }
  if (store.findUserByEmail(email)) {
    return res.status(409).json({ error: 'An account with this email already exists.' });
  }

  const user = {
    id: store.newId('u_'),
    name: String(name).trim(),
    email: String(email).toLowerCase(),
    passwordHash: await bcrypt.hash(String(password), 10),
    geminiKey: null,
    createdAt: new Date().toISOString(),
  };
  store.db.users.push(user);
  store.persist();

  res.status(201).json({ token: signToken(user), user: publicUser(user) });
}));

router.post('/login', asyncHandler(async (req, res) => {
  const { email, password } = req.body || {};
  const user = store.findUserByEmail(email);
  if (!user || !(await bcrypt.compare(String(password || ''), user.passwordHash))) {
    return res.status(401).json({ error: 'Invalid email or password.' });
  }
  res.json({ token: signToken(user), user: publicUser(user) });
}));

router.get('/me', requireAuth, (req, res) => {
  res.json({ user: publicUser(req.user) });
});

router.put('/settings', requireAuth, (req, res) => {
  const { geminiKey } = req.body || {};
  if (geminiKey !== undefined && geminiKey !== null) {
    const key = String(geminiKey).trim();
    if (key && key.length < 20) {
      return res.status(400).json({ error: 'That does not look like a Gemini API key.' });
    }
    req.user.geminiKey = key || null;
    store.persist();
  }
  res.json({ user: publicUser(req.user) });
});

module.exports = router;
