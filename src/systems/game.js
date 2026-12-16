// Logique de jeu : état, XP, inventaire, récolte, forge, combat, quêtes. Aucun dessin ici.
const xpFor = lvl => Math.round(55 * Math.pow(lvl - 1, 1.75));
const Game = {
  state: null, player: null, mobs: [], action: null, keys: {},
  fresh() {
    return { x: 31 * TILE, y: 26.5 * TILE, hp: 100, gold: 25, gems: 600,
      xp: { wood: 0, mining: 0, combat: 0, smith: 0 }, inv: { potion: 3 },
      gear: { weapon: null, body: null, head: null }, owned: [], cosmetics: {}, quest: 0, qn: 0, lastDaily: null };
  },
  // Une sauvegarde corrompue ou trafiquée ne doit jamais casser le jeu :
  // chaque champ est validé, le reste reprend la valeur par défaut.
  sanitize(saved) {
    const f = this.fresh(), s = saved && typeof saved === 'object' ? saved : {};
    const num = (v, d, min = 0) => Number.isFinite(v) ? Math.max(min, Math.floor(v)) : d;
    const out = { ...f };
    out.gold = num(s.gold, f.gold);
    out.gems = num(s.gems, f.gems);
    out.x = Number.isFinite(s.x) ? Math.min(Math.max(s.x, TILE), (WorldMap.W - 1) * TILE) : f.x;
    out.y = Number.isFinite(s.y) ? Math.min(Math.max(s.y, TILE), (WorldMap.H - 1) * TILE) : f.y;
    out.hp = Number.isFinite(s.hp) ? s.hp : f.hp;
    out.xp = {};
    for (const k of Object.keys(SKILLS)) out.xp[k] = num(s.xp && s.xp[k], 0);
    out.inv = {};
    if (s.inv && typeof s.inv === 'object') for (const [k, v] of Object.entries(s.inv))
      if (ITEMS[k] && Number.isFinite(v) && v > 0) out.inv[k] = Math.floor(v);
    out.gear = { weapon: null, body: null, head: null };
    if (s.gear && typeof s.gear === 'object') for (const slot of ['weapon', 'body', 'head']) {
      const id = s.gear[slot];
      if (id && ITEMS[id] && ITEMS[id].type === 'equip' && ITEMS[id].slot === slot) out.gear[slot] = id;
    }
    out.owned = Array.isArray(s.owned) ? s.owned.filter(id => COSMETICS[id]) : [];
    out.cosmetics = {};
    if (s.cosmetics && typeof s.cosmetics === 'object') for (const [slot, id] of Object.entries(s.cosmetics))
      if (COSMETICS[id] && COSMETICS[id].slot === slot) out.cosmetics[slot] = id;
    out.quest = Number.isInteger(s.quest) ? Math.min(Math.max(s.quest, 0), QUESTS.length) : 0;
    const q = QUESTS[out.quest];
    out.qn = q && Number.isInteger(s.qn) ? Math.min(Math.max(s.qn, 0), q.n - 1) : 0;
    out.lastDaily = typeof s.lastDaily === 'string' ? s.lastDaily : null;
    return out;
  },
  async init() {
    const saved = await SaveService.load();
    this.hadSave = !!(saved && typeof saved === 'object');
    this.state = this.sanitize(saved);
    this.state.hp = Math.min(Math.max(this.state.hp, 1), this.maxHp());
    WorldMap.build();
    this.mobs = WorldMap.mobSpawns.map(s => new Mob(s));
    this.player = Object.assign(new Actor(this.state.x, this.state.y, 175), { kind: 'player', isPlayer: true });
    Object.defineProperty(this.player, 'hp', { get: () => this.state.hp });
    WorldMap.setGate(this.level('combat') >= 10);
    BotManager.init();
  },
  persist() {
    if (this.resetting) return;
    this.state.x = this.player.x; this.state.y = this.player.y;
    SaveService.save(this.state);
  },
  // Bonus de connexion quotidien : +150 gemmes, une fois par jour calendaire.
  dailyBonus() {
    const today = new Date().toISOString().slice(0, 10);
    if (this.state.lastDaily === today) return false;
    this.state.lastDaily = today;
    this.state.gems += 150;
    Bus.emit('toast', 'Bonus du jour : +150 gemmes');
    this.persist(); Bus.emit('change');
    return true;
  },
  level(sk) { let l = 1; while (l < 99 && this.state.xp[sk] >= xpFor(l + 1)) l++; return l; },
  maxHp() { return 100 + (this.level('combat') - 1) * 16; },
  atk() { return 5 + this.level('combat') * 2 + (ITEMS[this.state.gear.weapon]?.atk || 0); },
  def() { return (ITEMS[this.state.gear.body]?.def || 0) + (ITEMS[this.state.gear.head]?.def || 0); },
  addXp(sk, n) {
    const before = this.level(sk);
    this.state.xp[sk] += n;
    const p = this.player;
    FX.text(p.x, p.y - 78, `+${n} XP ${SKILLS[sk].short}`, SKILLS[sk].color);
    const after = this.level(sk);
    if (after > before) {
      FX.levelUp(p, this.state.cosmetics.levelfx);
      if (sk === 'combat') this.state.hp = this.maxHp();
      const unlocked = [
        ...Object.values(NODES).filter(d => d.skill === sk && d.lvl > before && d.lvl <= after).map(d => d.name),
        ...RECIPES.filter(r => sk === 'smith' && r.lvl > before && r.lvl <= after).map(r => ITEMS[r.out].name),
      ];
      Bus.emit('levelup', { sk, lvl: after, unlocked });
      if (sk === 'combat' && after >= 10 && !WorldMap.gate.open) { WorldMap.setGate(true); Bus.emit('toast', 'La porte de la Crypte s\'est ouverte !'); }
      this.quest('level:' + sk, after, true);
    }
    Bus.emit('change');
  },
  give(id, n = 1) {
    this.state.inv[id] = (this.state.inv[id] || 0) + n;
    this.quest('get:' + id, n);
    Bus.emit('change');
  },
  take(id, n = 1) {
    const i = this.state.inv; i[id] -= n; if (i[id] <= 0) delete i[id];
    Bus.emit('change');
  },
  quest(ev, n = 1, absolute = false) {
    const s = this.state, q = QUESTS[s.quest];
    if (!q || q.ev !== ev) return;
    s.qn = absolute ? n : s.qn + n;
    if (s.qn >= q.n) {
      s.gold += q.gold; s.quest++; s.qn = 0;
      Bus.emit('toast', `Quête accomplie : +${q.gold} or`);
      if (s.quest >= QUESTS.length) {
        Bus.emit('toast', 'Légende de Valombre ! Toutes les quêtes sont terminées.');
        FX.levelUp(this.player, 'lvl_fireworks');
      }
      this.syncQuest();
    }
    this.persist(); Bus.emit('change');
  },
  syncQuest() {
    const q = QUESTS[this.state.quest]; if (!q) return;
    if (q.ev === 'level:combat') this.quest(q.ev, this.level('combat'), true);
    if (q.ev === 'equip:weapon' && this.state.gear.weapon) this.quest(q.ev);
    if (q.ev.startsWith('craft:')) {
      const id = q.ev.slice(6);
      if (this.state.inv[id] || Object.values(this.state.gear).includes(id)) this.quest(q.ev);
    }
  },
  equip(id) {
    const it = ITEMS[id];
    if (!it || it.type !== 'equip' || !this.state.inv[id]) return;
    const slot = it.slot, g = this.state.gear;
    this.take(id);
    if (g[slot]) this.give(g[slot]);
    g[slot] = id;
    this.quest('equip:' + slot);
    this.persist(); Bus.emit('change');
  },
  unequip(slot) {
    const g = this.state.gear; if (!g[slot]) return;
    this.give(g[slot]); g[slot] = null; this.persist(); Bus.emit('change');
  },
  use(id) {
    if (!this.state.inv[id]) return Bus.emit('toast', 'Tu n\'en as plus');
    if (this.state.hp >= this.maxHp()) return Bus.emit('toast', 'Tes PV sont déjà au maximum');
    this.take(id);
    this.state.hp = Math.min(this.maxHp(), this.state.hp + ITEMS[id].heal);
    FX.heal(this.player.x, this.player.y - 30);
    FX.text(this.player.x, this.player.y - 60, `+${ITEMS[id].heal} PV`, '#6dff8b');
  },
  craft(r) {
    if (!r) return;
    if (this.level('smith') < r.lvl) return;
    if (!Object.entries(r.in).every(([k, n]) => (this.state.inv[k] || 0) >= n)) return;
    Object.entries(r.in).forEach(([k, n]) => this.take(k, n));
    this.give(r.out);
    this.addXp('smith', r.xp);
    this.quest('craft:' + r.out);
    FX.burst(this.player.x, this.player.y - 30, ['#ffd257', '#ff7a1a'], 24);
    Bus.emit('toast', `Fabriqué : ${ITEMS[r.out].name}`);
    this.persist();
  },
  sell(id) {
    if (!this.state.inv[id]) return;
    this.take(id); this.state.gold += ITEMS[id].sell; this.persist(); Bus.emit('change');
  },
  buyPotion() {
    if (this.state.gold < 30) return Bus.emit('toast', 'Il te faut 30 or');
    this.state.gold -= 30; this.give('potion'); this.persist();
  },
  // Clic / tap dans le monde (coordonnées bornées à la carte).
  interactAt(wx, wy) {
    wx = Math.min(Math.max(wx, TILE), (WorldMap.W - 1) * TILE);
    wy = Math.min(Math.max(wy, TILE), (WorldMap.H - 1) * TILE);
    const hit = (o, rx, up, down) => Math.abs(wx - o.x) < rx && wy > o.y - up && wy < o.y + down;
    let t = this.mobs.find(m => m.alive && hit(m, 28 * m.def.size, 65 * m.def.size, 22));
    if (!t) t = WorldMap.npcs.find(n => hit(n, 26, 75, 22));
    if (!t) t = WorldMap.props.find(p => p.type === 'anvil' && hit(p, 30, 55, 24));
    if (!t) t = WorldMap.nodes.filter(n => n.alive && hit(n, 25, n.def.kind === 'tree' ? 95 : 45, 20)).sort((a, b) => b.y - a.y)[0];
    this.action = t ? { t, time: 0, repath: 0 } : null;
    this.player.goTo(t ? t.x : wx, t ? t.y : wy);
    if (!t) FX.ping(wx, wy);
  },
  update(dt) {
    const p = this.player, k = this.keys;
    this.hurtFlash = Math.max(0, (this.hurtFlash || 0) - dt);
    p.animate(dt);
    let dx = (k.KeyD || k.ArrowRight ? 1 : 0) - (k.KeyA || k.ArrowLeft ? 1 : 0);
    let dy = (k.KeyS || k.ArrowDown ? 1 : 0) - (k.KeyW || k.ArrowUp ? 1 : 0);
    if (dx || dy) {
      const l = Math.hypot(dx, dy); p.path = []; this.action = null;
      p.moveBy(dx / l * p.speed * dt, dy / l * p.speed * dt); p.moving = true;
    } else p.moving = p.followPath(dt);
    this.runAction(dt);
    for (const m of this.mobs) m.update(dt);
    for (const n of WorldMap.nodes) if (!n.alive) { n.t -= dt; if (n.t <= 0) n.alive = true; }
    BotManager.update(dt);
    if (this.state.hp > this.maxHp() * .5) this._lowHp = false;
    if (!this.mobs.some(m => m.alive && m.target === p)) this.state.hp = Math.min(this.maxHp(), this.state.hp + dt * 2.5);
  },
  runAction(dt) {
    const a = this.action, p = this.player; if (!a) return;
    const t = a.t, d = dist(p, t);
    if (t.kind === 'mob') {
      if (!t.alive) { this.action = null; return; }
      if (d > 48 + 16 * t.def.size) {
        a.repath -= dt;
        if (a.repath <= 0) { a.repath = .4; p.goTo(t.x, t.y); if (!p.path.length) p.path = [{ x: t.x, y: t.y }]; }
        return;
      }
      p.path = []; p.moving = false; p.dir = t.x > p.x ? 1 : -1;
      if (p.cd <= 0) this.attack(t);
      return;
    }
    if (p.path.length) return;
    if (d > TILE * 1.9) { this.action = null; return; }
    p.dir = t.x > p.x ? 1 : -1;
    if (t.id === 'elder' || t.id === 'merchant' || t.id === 'ranger' || t.id === 'guide' || t.type === 'anvil') { this.action = null; Bus.emit('open', t.id || 'forge'); return; }
    if (!t.alive) { this.action = null; return; }
    const def = t.def, lv = this.level(def.skill);
    if (lv < def.lvl) { this.action = null; return Bus.emit('toast', `${def.name} : ${SKILLS[def.skill].name} niveau ${def.lvl} requis (tu es ${lv})`); }
    a.time += dt * (1 + (lv - 1) * .025);
    if (p.swing <= 0) { p.swing = 1; FX.burst(t.x, t.y - 30, [def.color], 5); }
    a.chip = (a.chip || 0) + dt; // copeaux / éclats continus pendant la récolte
    if (a.chip > .35) { a.chip = 0; FX.burst(t.x, t.y - 30, [def.color], 4, 60); }
    if (a.time >= def.time) {
      a.time = 0; this.give(def.item); this.addXp(def.skill, def.xp);
      FX.text(p.x, p.y - 100, `+1 ${ITEMS[def.item].name}`, '#fff');
      if (Math.random() < .4) { t.alive = false; t.t = def.respawn; this.action = null; }
      this.persist();
    }
  },
  attack(m) {
    const p = this.player; p.cd = .85; p.swing = 1;
    const crit = Math.random() < .15;
    const dmg = Math.round(this.atk() * rand(.85, 1.15) * (crit ? 2 : 1));
    m.hp -= dmg; m.flash = .15; m.target = p;
    const top = m.y - 55 * m.def.size;
    FX.text(m.x, top, crit ? `${dmg} !` : `${dmg}`, crit ? '#ffe14d' : '#fff', crit ? 26 : 19);
    if (crit) FX.crit(m.x, m.y - 30, this.state.cosmetics.critfx);
    if (m.hp <= 0) {
      m.alive = false; m.t = m.def.respawn; m.target = null; this.action = null;
      const g = randi(...m.def.gold); this.state.gold += g;
      FX.text(m.x, top - 24, `+${g} or`, '#ffd257');
      m.def.drops.forEach(([id, ch], i) => { if (Math.random() < ch) { this.give(id); FX.text(m.x, top - 48 - i * 22, `+1 ${ITEMS[id].name}`, ITEMS[id].color); } });
      FX.burst(m.x, m.y - 25, ['#fff', '#ffd257'], 28);
      this.quest('kill:' + m.type); this.addXp('combat', m.def.xp);
      // enchaîne sur le prochain monstre du même type à proximité
      const next = this.mobs.filter(o => o.alive && o.type === m.type && dist(o, p) < 190).sort((x, y) => dist(x, p) - dist(y, p))[0];
      if (next && !m.def.boss) this.action = { t: next, time: 0, repath: 0 };
      this.persist();
    }
  },
  hurtPlayer(m) {
    const dmg = Math.max(1, Math.round(m.def.atk * rand(.8, 1.2) - this.def()));
    const s = this.state, p = this.player; s.hp -= dmg;
    this.hurtFlash = .4; // vignette rouge + visage rougi (Renderer)
    FX.text(p.x, p.y - 65, `-${dmg}`, '#ff5d5d');
    if (s.hp < this.maxHp() * .3 && !this._lowHp) {
      this._lowHp = true;
      Bus.emit('toast', (s.inv.potion || s.inv.elixir) ? 'PV faibles ! Utilise une potion (bouton Soin).' : 'PV faibles ! Achète des potions chez Mira, la marchande.');
    }
    if (!this.action && !p.path.length && !p.moving) this.action = { t: m, time: 0, repath: 0 };
    if (s.hp <= 0) {
      s.hp = this.maxHp(); p.x = 31 * TILE; p.y = 26.5 * TILE; p.path = []; this.action = null;
      this.mobs.forEach(o => { if (o.target === p) { o.target = null; o.hp = o.def.hp; } });
      Bus.emit('toast', 'K.O. ! Tu te réveilles au village, sans rien perdre.');
    }
  },
};
