// Persistance hybride (Valombre v4).
// - Mode invite (pas de serveur configure, ou pas de session) : localStorage,
//   exactement comme en v3, cle 'valombre_save_v1'.
// - Mode connecte (VALOMBRE_API_URL defini + session valide) : API serveur.
//   Au premier contact avec une sauvegarde locale et un serveur vide, la
//   sauvegarde locale est migree vers le serveur (apres nettoyage) et une
//   copie de secours est gardee sous 'valombre_save_v1_backup'. Si le serveur
//   a deja une sauvegarde, c'est elle qui gagne et la locale est archivee.
const SaveService = {
  KEY: 'valombre_save_v1',
  BACKUP_KEY: 'valombre_save_v1_backup',
  _online: null,
  _checkedAt: 0,
  apiUrl() { return (window.VALOMBRE_API_URL || '').replace(/\/+$/, ''); },
  async _isOnline() {
    const url = this.apiUrl();
    if (!url) return false;
    if (this._online !== null && Date.now() - this._checkedAt < 60000) return this._online;
    try {
      const r = await fetch(url + '/api/auth/me', { credentials: 'include' });
      this._online = r.ok;
    } catch { this._online = false; }
    this._checkedAt = Date.now();
    return this._online;
  },
  _localLoad() {
    try { return JSON.parse(localStorage.getItem(this.KEY)); } catch { return null; }
  },
  _localSave(data) {
    try { localStorage.setItem(this.KEY, JSON.stringify(data)); } catch {}
  },
  _backupLocal() {
    const local = this._localLoad();
    if (local) { try { localStorage.setItem(this.BACKUP_KEY, JSON.stringify(local)); } catch {} }
  },
  _clean(data) {
    return (typeof Game !== 'undefined' && Game.sanitize) ? Game.sanitize(data) : data;
  },
  // Renvoie la sauvegarde serveur, null si le serveur est vide,
  // undefined en cas d'erreur reseau ou de session expiree.
  async _serverSave() {
    const r = await fetch(this.apiUrl() + '/api/save', { credentials: 'include' });
    if (!r.ok) { if (r.status === 401) this._online = false; return undefined; }
    return (await r.json()).save || null;
  },
  async _migrateLocal() {
    const local = this._localLoad();
    if (!local) return null;
    const clean = this._clean(local);
    const r = await fetch(this.apiUrl() + '/api/save', {
      method: 'PUT', credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(clean),
    });
    if (!r.ok) return null;
    this._backupLocal();
    return clean;
  },
  async load() {
    if (await this._isOnline()) {
      try {
        const server = await this._serverSave();
        if (server) { this._backupLocal(); return server; }
        if (server === null) {
          const migrated = await this._migrateLocal();
          if (migrated) return migrated;
          return null;
        }
      } catch {}
    }
    return this._localLoad();
  },
  async save(data) {
    if (await this._isOnline()) {
      try {
        const r = await fetch(this.apiUrl() + '/api/save', {
          method: 'PUT', credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(data),
        });
        if (r.ok) { this._localSave(data); return; }
        if (r.status === 401) this._online = false;
      } catch {}
    }
    this._localSave(data);
  },
  async clear() {
    try { localStorage.removeItem(this.KEY); } catch {}
    if (await this._isOnline()) {
      try { await fetch(this.apiUrl() + '/api/save', { method: 'DELETE', credentials: 'include' }); } catch {}
    }
  },
  // Recharge la sauvegarde serveur sans toucher au local (retour de Checkout).
  async reloadFromServer() {
    if (!this.apiUrl()) return null;
    try {
      const r = await fetch(this.apiUrl() + '/api/save', { credentials: 'include' });
      if (!r.ok) return null;
      return (await r.json()).save || null;
    } catch { return null; }
  },
  // Apres une connexion : la sauvegarde serveur gagne si elle existe,
  // sinon la sauvegarde locale est envoyee au serveur.
  async syncAfterLogin() {
    if (!this.apiUrl()) return null;
    this._online = true;
    this._checkedAt = Date.now();
    try {
      const server = await this._serverSave();
      if (server === undefined) return null;
      if (server) { this._backupLocal(); return { serverSave: server, migrated: false }; }
      const migrated = await this._migrateLocal();
      return { serverSave: migrated, migrated: !!migrated };
    } catch { return null; }
  },
};
