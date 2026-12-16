// Authentification joueur (comptes Valombre v4).
// Sans serveur configure (window.VALOMBRE_API_URL vide), toutes les methodes
// renvoient null : le jeu reste en mode invite, sans aucune erreur.
const AuthService = {
  user: null,
  apiUrl() { return (window.VALOMBRE_API_URL || '').replace(/\/+$/, ''); },
  get enabled() { return !!this.apiUrl(); },
  async me() {
    if (!this.enabled) return null;
    try {
      const r = await fetch(this.apiUrl() + '/api/auth/me', { credentials: 'include' });
      if (!r.ok) { this.user = null; return null; }
      this.user = (await r.json()).user;
      return this.user;
    } catch { return null; }
  },
  async _auth(path, username, password) {
    const r = await fetch(this.apiUrl() + path, {
      method: 'POST', credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password }),
    });
    const body = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(body.error || 'Erreur de connexion.');
    this.user = body.user;
    SaveService._online = true;
    SaveService._checkedAt = Date.now();
    return body.user;
  },
  register(username, password) { return this._auth('/api/auth/register', username, password); },
  login(username, password) { return this._auth('/api/auth/login', username, password); },
  async logout() {
    if (this.enabled) {
      try { await fetch(this.apiUrl() + '/api/auth/logout', { method: 'POST', credentials: 'include' }); } catch {}
    }
    this.user = null;
    SaveService._online = false;
    SaveService._checkedAt = Date.now();
  },
};
