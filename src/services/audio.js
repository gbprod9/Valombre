// Son et musique 100 % proceduraux (Web Audio API, aucun fichier audio).
// - Aucun autoplay : AudioContext cree seulement apres une premiere
//   interaction du joueur (pointerdown / keydown), politique navigateurs.
// - Tout est protege : si AudioContext est absent ou refuse, le jeu
//   continue en silence, sans jamais planter.
// - sfxSafe(n) est l'aide globale utilisee par game.js / ui.js /
//   actor.js : appelable meme si ce fichier n'est pas charge.
const AudioSys = {
  ctx: null, master: null, musicGain: null, muted: false,
  initialized: false, _listening: false, _musicTimer: null, _step: 0,

  // Presets SFX : [type, freq debut, freq fin, duree (s), gain, delai (s)].
  // Plusieurs lignes = notes enchainees (arpège, double blip).
  SFX: {
    swing:   [['sawtooth', 320, 90, 0.12, 0.10, 0]],
    coin:    [['sine', 988, 988, 0.07, 0.12, 0], ['sine', 1319, 1319, 0.12, 0.12, 0.07]],
    levelup: [['sine', 523, 523, 0.09, 0.12, 0], ['sine', 659, 659, 0.09, 0.12, 0.09], ['sine', 784, 784, 0.09, 0.12, 0.18], ['sine', 1047, 1047, 0.18, 0.12, 0.27]],
    splash:  [['sine', 600, 150, 0.25, 0.12, 0], ['sine', 300, 90, 0.18, 0.07, 0.05]],
    eat:     [['triangle', 300, 200, 0.08, 0.12, 0], ['triangle', 260, 170, 0.08, 0.12, 0.10]],
    forge:   [['square', 1200, 300, 0.08, 0.08, 0], ['square', 1800, 1800, 0.05, 0.06, 0.02], ['square', 900, 250, 0.08, 0.08, 0.12]],
    roar:    [['sawtooth', 90, 42, 0.7, 0.18, 0], ['sawtooth', 70, 38, 0.7, 0.14, 0.03]],
    click:   [['square', 800, 800, 0.04, 0.05, 0]],
  },
  SFX_NAMES: ['swing', 'coin', 'levelup', 'splash', 'eat', 'forge', 'roar', 'click'],

  // Mélodie chiptune discrète (la mineur), boucle de 16 pas (croches).
  // Basse : une note par temps (4 pas). Volumes bas par design.
  MELODY: [440, 523.25, 659.25, 523.25, 440, 523.25, 659.25, 880, 659.25, 523.25, 440, 329.63, 392, 440, 0, 0],
  BASS: [110, 110, 130.81, 164.81],
  STEP_MS: 227, // ~132 BPM en croches

  _audioCtor() {
    try {
      const w = typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : null);
      return (w && (w.AudioContext || w.webkitAudioContext)) || null;
    } catch (e) { return null; }
  },

  // Ecoute la premiere interaction, une seule fois. Jamais d'autoplay.
  arm() {
    if (this._listening) return;
    this._listening = true;
    try {
      const h = () => this.init();
      if (typeof document !== 'undefined' && document.addEventListener) {
        document.addEventListener('pointerdown', h, { once: true });
        document.addEventListener('keydown', h, { once: true });
      } else if (typeof window !== 'undefined' && window.addEventListener) {
        window.addEventListener('pointerdown', h, { once: true });
        window.addEventListener('keydown', h, { once: true });
      }
    } catch (e) { /* audio indisponible : jeu silencieux */ }
  },

  init() {
    if (this.initialized) return true;
    try {
      const Ctor = this._audioCtor();
      if (!Ctor) return false;
      this.ctx = new Ctor();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 1;
      this.master.connect(this.ctx.destination);
      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = 0.5;
      this.musicGain.connect(this.master);
      // Preference sauvegardee (Game.state.muted) si le jeu est deja charge.
      if (typeof Game !== 'undefined' && Game.state && Game.state.muted === true) this.muted = true;
      if (this.muted) this.master.gain.value = 0;
      if (this.ctx.resume) { const r = this.ctx.resume(); if (r && r.catch) r.catch(() => {}); }
      this.initialized = true;
      this.startMusic();
      return true;
    } catch (e) {
      this.ctx = null;
      return false;
    }
  },

  setMuted(m) {
    this.muted = !!m;
    try {
      if (this.ctx && this.master) this.master.gain.value = this.muted ? 0 : 1;
      if (this.muted) this.stopMusic(); else if (this.initialized) this.startMusic();
    } catch (e) {}
    return this.muted;
  },
  toggleMute() { return this.setMuted(!this.muted); },

  _blip(type, f0, f1, dur, gain, delay, dest) {
    const t0 = this.ctx.currentTime + (delay || 0);
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t0);
    if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t0 + dur);
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    o.connect(g); g.connect(dest || this.master);
    o.start(t0); o.stop(t0 + dur + 0.02);
  },

  sfx(name) {
    try {
      if (!this.initialized || !this.ctx || this.muted) return false;
      const seq = this.SFX[name];
      if (!seq) return false;
      for (const [type, f0, f1, dur, gain, delay] of seq) this._blip(type, f0, f1, dur, gain, delay);
      return true;
    } catch (e) { return false; }
  },

  _musicStep() {
    try {
      if (!this.initialized || !this.ctx || this.muted) return;
      const i = this._step % 16;
      const m = this.MELODY[i];
      if (m) this._blip('square', m, m, 0.20, 0.035, 0, this.musicGain);
      if (i % 4 === 0) {
        const b = this.BASS[(i / 4) % 4];
        if (b) this._blip('triangle', b, b, 0.42, 0.06, 0, this.musicGain);
      }
      this._step++;
    } catch (e) {}
  },

  startMusic() {
    try {
      if (!this.initialized || this.muted || this._musicTimer !== null) return false;
      if (typeof setInterval === 'undefined') return false;
      this._musicTimer = setInterval(() => this._musicStep(), this.STEP_MS);
      return true;
    } catch (e) { return false; }
  },
  stopMusic() {
    try {
      if (this._musicTimer !== null) { clearInterval(this._musicTimer); this._musicTimer = null; }
    } catch (e) {}
    return true;
  },
};
// Armer l'ecoute des la premiere interaction, au chargement du script.
AudioSys.arm();

// Aide globale, sure meme si AudioSys est absent (vieux dist, harnais
// sans audio.js) : chaque appel est protege, le jeu ne plante jamais.
function sfxSafe(n) {
  try { if (typeof AudioSys !== 'undefined' && AudioSys.sfx) AudioSys.sfx(n); } catch (e) {}
}
