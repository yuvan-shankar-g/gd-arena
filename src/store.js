const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, '..', 'data');
const DB_FILE = path.join(DATA_DIR, 'db.json');

function blank() {
  return { users: [], sessions: [] };
}

function load() {
  try {
    const raw = JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
    return { ...blank(), ...raw };
  } catch {
    return blank();
  }
}

const db = load();

function persist() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmp = `${DB_FILE}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(db, null, 2));
  fs.renameSync(tmp, DB_FILE);
}

function newId(prefix = '') {
  return prefix + crypto.randomUUID();
}

function findUserByEmail(email) {
  return db.users.find((u) => u.email === String(email || '').toLowerCase());
}

function findUserById(id) {
  return db.users.find((u) => u.id === id);
}

function findSession(id) {
  return db.sessions.find((s) => s.id === id);
}

function sessionsForUser(userId) {
  return db.sessions.filter((s) => s.userId === userId);
}

module.exports = {
  db,
  persist,
  newId,
  findUserByEmail,
  findUserById,
  findSession,
  sessionsForUser,
};
