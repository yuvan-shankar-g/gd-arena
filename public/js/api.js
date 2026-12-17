/* Shared API client, auth store and small UI helpers */
const API = {
  token: localStorage.getItem('gd_token'),
  user: (() => {
    try { return JSON.parse(localStorage.getItem('gd_user') || 'null'); } catch { return null; }
  })(),

  setAuth(token, user) {
    this.token = token;
    this.user = user;
    localStorage.setItem('gd_token', token);
    localStorage.setItem('gd_user', JSON.stringify(user));
  },

  clearAuth() {
    this.token = null;
    this.user = null;
    localStorage.removeItem('gd_token');
    localStorage.removeItem('gd_user');
  },

  async request(path, { method = 'GET', body } = {}) {
    const res = await fetch(`/api${path}`, {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(this.token ? { Authorization: `Bearer ${this.token}` } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });

    let data = null;
    try { data = await res.json(); } catch { /* empty body */ }

    if (res.status === 401 && !path.startsWith('/auth/login') && !path.startsWith('/auth/register')) {
      this.clearAuth();
      if (!location.pathname.endsWith('index.html') && location.pathname !== '/') {
        location.href = '/';
      }
    }
    if (!res.ok) {
      const err = new Error((data && data.error) || `Request failed (${res.status})`);
      err.status = res.status;
      throw err;
    }
    return data;
  },

  get(path) { return this.request(path); },
  post(path, body) { return this.request(path, { method: 'POST', body }); },
  put(path, body) { return this.request(path, { method: 'PUT', body }); },
};

function requireAuthOrRedirect() {
  if (!API.token) {
    location.href = '/';
    return false;
  }
  return true;
}

function escapeHtml(text) {
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function initialsOf(name) {
  return String(name || '?')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join('');
}

function formatDate(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  return d.toLocaleString(undefined, { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

function scoreClass(score) {
  if (score === null || score === undefined) return '';
  if (score >= 70) return 'good';
  if (score >= 50) return 'mid';
  return 'low';
}

function toast(message, type = '') {
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.textContent = message;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 3200);
}

function mountUserChip() {
  const chip = document.querySelector('[data-user-chip]');
  if (!chip || !API.user) return;
  chip.innerHTML = `
    <span>${escapeHtml(API.user.name.split(' ')[0])}</span>
    <span class="avatar">${escapeHtml(initialsOf(API.user.name))}</span>
  `;
}

function wireLogout() {
  document.querySelectorAll('[data-logout]').forEach((btn) => {
    btn.addEventListener('click', () => {
      API.clearAuth();
      location.href = '/';
    });
  });
}
