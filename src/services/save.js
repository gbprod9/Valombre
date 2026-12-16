// Persistance. Interface async : à remplacer par des appels API (comptes + BDD) sans toucher au reste.
const SaveService = {
  KEY: 'valombre_save_v1',
  async load() {
    try { return JSON.parse(localStorage.getItem(this.KEY)); } catch { return null; }
  },
  async save(data) {
    try { localStorage.setItem(this.KEY, JSON.stringify(data)); } catch {}
  },
  async clear() { try { localStorage.removeItem(this.KEY); } catch {} },
};
