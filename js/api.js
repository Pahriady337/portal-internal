/**
 * api.js
 * Layer komunikasi Frontend (GitHub Pages) -> Backend (Google Apps Script Web App).
 */
(function (global) {
  var API_URL = 'https://script.google.com/macros/s/AKfycbyHODPyKvek84rXUy5sopIXz3tUD4e7RJnWEc1tIfMGcTvkiLoGYd5Ui3jYP31Uoyg3gQ/exec';
  var SESSION_KEY = 'portal_internal_session';

  async function apiGet(action, params) {
    var url = new URL(API_URL);
    url.searchParams.set('action', action);
    var session = getSession();
    if (session && session.token) {
      url.searchParams.set('token', session.token);
    }
    if (params) {
      Object.keys(params).forEach(function (k) {
        if (params[k] !== undefined && params[k] !== null && params[k] !== '') {
          url.searchParams.set(k, params[k]);
        }
      });
    }
    var res = await fetch(url.toString(), { method: 'GET' });
    var data = await res.json();
    if (!data.ok) throw new Error(data.error || 'Permintaan GET gagal');
    return data;
  }

  async function apiPost(action, body) {
    var session = getSession();
    var payload = Object.assign(
      { action: action },
      session && session.token ? { token: session.token } : {},
      body || {}
    );
    // Menggunakan text/plain agar bebas CORS preflight OPTIONS di Google Apps Script
    var res = await fetch(API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload)
    });
    var data = await res.json();
    if (!data.ok) throw new Error(data.error || 'Permintaan POST gagal');
    return data;
  }

  function saveSession(sessionData) {
    try {
      localStorage.setItem(SESSION_KEY, JSON.stringify(sessionData));
    } catch (_) {}
  }

  function getSession() {
    try {
      var raw = localStorage.getItem(SESSION_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (_) {
      return null;
    }
  }

  function clearSession() {
    try {
      localStorage.removeItem(SESSION_KEY);
    } catch (_) {}
  }

  global.PortalAPI = {
    API_URL: API_URL,
    apiGet: apiGet,
    apiPost: apiPost,
    saveSession: saveSession,
    getSession: getSession,
    clearSession: clearSession
  };
})(window);
