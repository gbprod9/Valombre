// Logique de jeu : état, XP, inventaire, récolte, forge, combat, quêtes. Aucun dessin ici.
const xpFor = lvl => Math.round(55 * Math.pow(lvl - 1, 1.75));
const Game = {
  state: null, player: null, mobs: [], action: null, keys: {}, botTarget: null, lastTool: 'sword', statuses: [],
  fresh() {
    return { x: 31 * TILE, y: 26.5 * TILE, hp: 100, hunger: 100, gold: 25, gems: 600, map: 'surface',
      xp: { wood: 0, mining: 0, combat: 0, smith: 0, fishing: 0, cooking: 0 }, inv: { potion: 3 },
      gear: { weapon: null, body: null, head: null, axe: null, pick: null, rod: null }, owned: [], cosmetics: {}, rareDrops: [], quest: 0, qn: 0, lastDaily: null, muted: false, achievements: [], harvests: 0 };
  },
  // Une sauvegarde corrompue ou trafiquée ne doit jamais casser le jeu :
  // chaque champ est validé, le reste reprend la valeur par défaut.
  sanitize(saved) {
    const f = this.fresh(), s = saved && typeof saved === 'object' ? saved : {};
    const num = (v, d, min = 0) => Number.isFinite(v) ? Math.max(min, Math.floor(v)) : d;
    const out = { ...f };
    out.gold = num(s.gold, f.gold);
    out.gems = num(s.gems, f.gems);
    // Carte courante (v4.7, mine) : id inconnu ou absent -> surface. Une
    // vieille sauvegarde (sans `map`) charge au village, en surface.
    out.map = MINE_IDS.includes(s.map) ? s.map : 'surface';
    const M = mapFor(out.map);
    out.x = Number.isFinite(s.x) ? Math.min(Math.max(s.x, TILE), (M.W - 1) * TILE) : f.x;
    out.y = Number.isFinite(s.y) ? Math.min(Math.max(s.y, TILE), (M.H - 1) * TILE) : f.y;
    if (out.map !== 'surface' && (!Number.isFinite(s.x) || !Number.isFinite(s.y))) { out.x = f.x; out.y = f.y; out.map = 'surface'; }
    out.hp = Number.isFinite(s.hp) ? s.hp : f.hp;
    out.hunger = Number.isFinite(s.hunger) ? Math.min(100, Math.max(0, s.hunger)) : 100;
    out.xp = {};
    for (const k of Object.keys(SKILLS)) out.xp[k] = num(s.xp && s.xp[k], 0);
    out.inv = {};
    if (s.inv && typeof s.inv === 'object') for (const [k, v] of Object.entries(s.inv))
      if (ITEMS[k] && Number.isFinite(v) && v > 0) out.inv[k] = Math.floor(v);
    out.gear = { weapon: null, body: null, head: null, axe: null, pick: null, rod: null };
    if (s.gear && typeof s.gear === 'object') for (const slot of ['weapon', 'body', 'head', 'axe', 'pick', 'rod']) {
      const id = s.gear[slot];
      if (id && ITEMS[id] && ITEMS[id].type === 'equip' && ITEMS[id].slot === slot) out.gear[slot] = id;
    }
    out.owned = Array.isArray(s.owned) ? s.owned.filter(id => COSMETICS[id]) : [];
    // Drops rares déjà obtenus (v4.6) : liste dédiée, jamais déduite de
    // l'inventaire — vendre l'arme ensuite n'efface pas la Collection.
    // Une vieille sauvegarde (sans le champ) démarre avec une liste vide.
    out.rareDrops = Array.isArray(s.rareDrops) ? s.rareDrops.filter(id => isRareDrop(id)) : [];
    out.cosmetics = {};
    if (s.cosmetics && typeof s.cosmetics === 'object') for (const [slot, id] of Object.entries(s.cosmetics))
      if (COSMETICS[id] && COSMETICS[id].slot === slot) out.cosmetics[slot] = id;
    out.quest = Number.isInteger(s.quest) ? Math.min(Math.max(s.quest, 0), QUESTS.length) : 0;
    const q = QUESTS[out.quest];
    out.qn = q && Number.isInteger(s.qn) ? Math.min(Math.max(s.qn, 0), q.n - 1) : 0;
    out.lastDaily = typeof s.lastDaily === 'string' ? s.lastDaily : null;
    // Succès (v4.6) : ids inconnus jetés (vieille sauvegarde ou id retiré),
    // compteur de récoltes validé comme les autres nombres.
    out.achievements = Array.isArray(s.achievements) ? s.achievements.filter(id => ACHIEVEMENTS.some(a => a.id === id)) : [];
    out.harvests = num(s.harvests, 0);
    // Son : muet = true seulement si la sauvegarde le dit explicitement ;
    // defaut = son active (une sauvegarde corrompue ne coupe pas le son).
    out.muted = s.muted === true;
    return out;
  },
  async init() {
    const saved = await SaveService.load();
    this.hadSave = !!(saved && typeof saved === 'object');
    this.state = this.sanitize(saved);
    this.state.hp = Math.min(Math.max(this.state.hp, 1), this.maxHp());
    WorldMap.build();
    MineMaps.buildAll();
    MineMaps.installSurface();
    // Monstres par carte : chaque carte garde SA liste, pour qu'un monstre
    // tue en surface ne ressuscite pas juste parce qu'on est alle dans la
    // mine et revenu (seule la carte courante tourne, via Game.mobs).
    this.mobsByMap = { surface: WorldMap.mobSpawns.map(s => new Mob(s)) };
    this.mobs = this.mobsByMap.surface;
    this.player = Object.assign(new Actor(this.state.x, this.state.y, 175), { kind: 'player', isPlayer: true });
    this.player.baseSpeed = this.player.speed;
    // Reprise d'une sauvegarde en mine : on rouvre sa carte, a sa position.
    if (this.state.map !== 'surface') this.switchMap(this.state.map, this.state.x, this.state.y, { silent: true });
    else this.player.map = 'surface';
    this.statuses = [];
    Object.defineProperty(this.player, 'hp', { get: () => this.state.hp });
    WorldMap.setGate(this.level('combat') >= 10);
    BotManager.init();
  },
  persist() {
    if (this.resetting) return;
    this.state.x = this.player.x; this.state.y = this.player.y;
    SaveService.save(this.state);
  },
  // ---- Statuts de combat (v4.5, runtime seulement, jamais persistés) ----
  // Même type = rafraîchit la durée, ne s'empile pas.
  applyStatus(type, opts = {}) {
    const def = STATUS_DEFS[type];
    if (!def) return;
    const dps = opts.dps !== undefined ? opts.dps : def.dps;
    const dur = opts.dur !== undefined ? opts.dur : def.dur;
    const cur = this.statuses.find(s => s.type === type);
    if (cur) { cur.dps = dps; cur.left = dur; cur.dur = dur; return; }
    this.statuses.push({ type, dps, left: dur, dur, color: opts.color || def.color });
  },
  hasStatus(type) { return this.statuses.some(s => s.type === type); },
  tickStatuses(dt) {
    if (!this.statuses.length) return;
    for (const s of this.statuses) {
      if (s.dps > 0) this.state.hp -= s.dps * dt;
      s.left -= dt;
    }
    this.statuses = this.statuses.filter(s => s.left > 0);
    if (this.state.hp <= 0) this.knockOut();
  },
  // ---- Mine souterraine (v4.7) : changement de carte ----
  // switchMap() : change la carte, repositionne le joueur, reconstruit
  // Game.mobs depuis la liste de CETTE carte (conservee entre les visites),
  // rebatit la minimap et persiste. `silent` = reprise de sauvegarde.
  switchMap(id, x, y, opts = {}) {
    const M = mapFor(id);
    const mapId = M === WorldMap ? 'surface' : id;
    if (!this.mobsByMap) this.mobsByMap = { surface: [] };
    if (!this.mobsByMap[mapId]) this.mobsByMap[mapId] = M.mobSpawns.map(s => new Mob(s));
    this.mobs = this.mobsByMap[mapId];
    this.state.map = mapId;
    this.player.x = x; this.player.y = y; this.player.map = mapId; this.player.path = [];
    this.action = null; this._lastZone = null;
    if (typeof Renderer !== 'undefined' && Renderer.buildMinimap) Renderer.buildMinimap(M);
    if (!opts.silent) this.persist();
    Bus.emit('change');
  },
  // Descente dans la mine : barriere Minage (10 / 30 / 50), comme la porte
  // de la Crypte (Combat 10). Arrivee juste sous l'echelle du haut.
  enterMine(level) {
    const req = MINE_LEVEL_REQ[level];
    if (req === undefined) return false;
    if (this.level('mining') < req) { Bus.emit('toast', t('mine_need', { n: req })); return false; }
    const M = mapFor(level);
    this.switchMap(level, M.arriveDown.x, M.arriveDown.y);
    return true;
  },
  // Remontee : `to` = carte de destination ('surface', 'mine1', 'mine2').
  // Arrivee juste au-dessus de l'echelle du bas, ou a cote du puits en surface.
  goUp(to) {
    if (to === 'surface') {
      const a = MineMaps.surfaceArrival();
      this.switchMap('surface', a.x, a.y);
      return true;
    }
    const M = mapFor(to);
    if (!M.arriveUp) return false;
    this.switchMap(to, M.arriveUp.x, M.arriveUp.y);
    return true;
  },
  // K.O. : réveil au village, PV pleins, statuts purgés, monstres et duels
  // réinitialisés. Un seul endroit, utilisé par le combat, la faim et les statuts.
  knockOut() {
    const s = this.state, p = this.player;
    s.hp = this.maxHp(); s.map = 'surface'; p.map = 'surface'; p.x = 31 * TILE; p.y = 26.5 * TILE; p.path = []; this.action = null;
    this.statuses = [];
    // Retour en surface : on reprend la liste des monstres de surface.
    if (this.mobsByMap && this.mobsByMap.surface) this.mobs = this.mobsByMap.surface;
    if (typeof Renderer !== 'undefined' && Renderer.buildMinimap) Renderer.buildMinimap(WorldMap);
    this._lastZone = null;
    this.mobs.forEach(o => { if (o.target === p) { o.target = null; o.hp = o.def.hp; } });
    [...BotManager.actors, ...BotManager.hostiles].forEach(b => { if (b.duel) { b.duel = false; b.duelHp = null; } });
    Bus.emit('toast', t('ko'));
  },
  // Enrage du Roi des Glaces : à 50 % de vie, dégâts x1,5 et attaques
  // plus rapides (géré dans Mob.update). Une seule fois par vie.
  maybeEnrage(m) {
    if (!m || m.type !== 'frostking' || m.enraged || !m.alive || m.hp <= 0) return;
    if (m.hp > m.def.hp * 0.5) return;
    m.enraged = true;
    Bus.emit('toast', t('frostking_enrage'));
  },
  groundAt(x, y) {
    const M = curMap();
    const tx = Math.floor(x / TILE), ty = Math.floor(y / TILE);
    if (tx < 0 || ty < 0 || tx >= M.W || ty >= M.H) return -1;
    return M.tiles[ty * M.W + tx];
  },
  // Bonus de connexion quotidien : +150 gemmes, une fois par jour calendaire.
  dailyBonus() {
    const today = new Date().toISOString().slice(0, 10);
    if (this.state.lastDaily === today) return false;
    this.state.lastDaily = today;
    this.state.gems += 150;
    Bus.emit('toast', t('daily_bonus'));
    this.persist(); Bus.emit('change');
    return true;
  },
  level(sk) { let l = 1; while (l < 99 && this.state.xp[sk] >= xpFor(l + 1)) l++; return l; },
  maxHp() { return 100 + (this.level('combat') - 1) * 16; },
  // Bonus de dégâts du meilleur pack possédé (tous les items du pack) :
  // pas de cumul, seul le plus gros s'applique.
  packDmg() {
    let best = { pct: 0, packId: null };
    for (const p of THEME_PACKS) {
      if (!p.dmgPct) continue;
      if (p.items.every(id => Shop.owns(id)) && p.dmgPct > best.pct) best = { pct: p.dmgPct, packId: p.id };
    }
    return best;
  },
  atk() { return Math.round((5 + this.level('combat') * 2 + (ITEMS[this.state.gear.weapon]?.atk || 0)) * (1 + this.packDmg().pct / 100)); },
  def() { return (ITEMS[this.state.gear.body]?.def || 0) + (ITEMS[this.state.gear.head]?.def || 0); },
  // Bonus de vitesse de récolte de l'outil équipé : la hache sert au
  // bûcheronnage, la pioche au minage, la canne à pêche à la pêche.
  // Mains nues = aucun bonus (taux actuel).
  toolBonus(skill) {
    const slot = skill === 'wood' ? 'axe' : skill === 'mining' ? 'pick' : skill === 'fishing' ? 'rod' : null;
    if (!slot) return 0;
    const id = this.state.gear[slot];
    return (id && ITEMS[id] && ITEMS[id].speed) || 0;
  },
  // Outil à montrer selon la cible de l'action : hache pour le bois,
  // pioche pour le minage, canne à pêche pour la pêche, épée pour le combat.
  // Sans outil équipé -> épée.
  toolFor(t) {
    if (!t || !t.def || !t.def.skill) return 'sword';
    if (t.def.skill === 'wood') return this.state.gear.axe ? 'axe' : 'sword';
    if (t.def.skill === 'mining') return this.state.gear.pick ? 'pick' : 'sword';
    if (t.def.skill === 'fishing') return this.state.gear.rod ? 'rod' : 'sword';
    return 'sword';
  },
  addXp(sk, n) {
    const before = this.level(sk);
    this.state.xp[sk] += n;
    const p = this.player;
    FX.text(p.x, p.y - 78, `+${n} XP ${skillShort(sk)}`, SKILLS[sk].color);
    const after = this.level(sk);
    if (after > before) {
      if (typeof sfxSafe === 'function') sfxSafe('levelup');
      FX.levelUp(p, this.state.cosmetics.levelfx);
      if (sk === 'combat') this.state.hp = this.maxHp();
      const unlocked = [
        ...Object.entries(NODES).filter(([, d]) => d.skill === sk && d.lvl > before && d.lvl <= after).map(([type]) => nodeName(type)),
        ...RECIPES.filter(r => sk === 'smith' && r.lvl > before && r.lvl <= after).map(r => itemName(r.out)),
      ];
      Bus.emit('levelup', { sk, lvl: after, unlocked });
      if (after >= 99) this.unlock('level_99');
      if (sk === 'combat' && after >= 10 && !WorldMap.gate.open) { WorldMap.setGate(true); Bus.emit('toast', t('gate_open')); }
      this.quest('level:' + sk, after, true);
    }
    Bus.emit('change');
  },
  give(id, n = 1) {
    this.state.inv[id] = (this.state.inv[id] || 0) + n;
    this.quest('get:' + id, n);
    Bus.emit('change');
  },
  // ---- Succès (v4.6) ----
  // unlock() est le seul endroit qui accorde des gemmes de succès : il
  // vérifie que l'id existe et n'est pas déjà débloqué, donc un
  // déclenchement répété ne paie jamais deux fois.
  unlock(id) {
    const a = ACHIEVEMENTS.find(x => x.id === id);
    if (!a) return false;
    const s = this.state;
    if (!Array.isArray(s.achievements)) s.achievements = [];
    if (s.achievements.includes(id)) return false;
    s.achievements.push(id);
    s.gems += a.gems;
    Bus.emit('toast', t('achievement_toast', { name: achievementName(id), n: a.gems }));
    this.persist(); Bus.emit('change');
    return true;
  },
  // Or possédé : vérifié après chaque gain d'or (quête, combat, vente).
  checkGold() { if (this.state.gold >= 1000000) this.unlock('millionaire'); },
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
      if (s.quest >= 10) this.unlock('quests_10');
      if (s.quest >= QUESTS.length) this.unlock('quests_20');
      this.checkGold();
      if (typeof sfxSafe === 'function') sfxSafe('coin');
      Bus.emit('toast', t('quest_done_toast', { n: q.gold }));
      if (s.quest >= QUESTS.length) {
        Bus.emit('toast', t('legend_toast'));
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
  // Drops rares des boss (v4.6) : un tirage indépendant par entrée de
  // `m.def.rare` (~10 % chacune). Une arme va à l'inventaire, un cosmétique
  // à la Garde-robe (possédé + équipé, comme un achat en boutique). Chaque
  // drop obtenu est noté une fois pour toutes dans `state.rareDrops`
  // (Collection du profil) : vendre l'arme ensuite ne l'efface pas.
  // Renvoie la liste des ids obtenus (vide si rien ne tombe).
  rollRareDrops(m) {
    const granted = [];
    const rare = (m.def && m.def.rare) || [];
    for (const r of rare) {
      if (Math.random() >= (r.chance || 0)) continue;
      const id = r.item;
      // Un id présent dans les deux espaces de noms (ex. 'frostcrown' :
      // item ressource garanti + skin rare) est ici le cosmétique.
      if (COSMETICS[id]) {
        if (!Shop.owns(id)) this.state.owned.push(id);
        Shop.equip(id);
      } else if (ITEMS[id]) {
        this.give(id);
      } else continue;
      if (!this.state.rareDrops.includes(id)) this.state.rareDrops.push(id);
      // Un drop rare de boss débloque aussi le succès « Premier drop rare ».
      if (typeof this.unlock === 'function') this.unlock('first_rare');
      FX.text(m.x, m.y - 55 * m.def.size - 72 - granted.length * 22, `DROP RARE : ${rareDropName(id)}`, '#ffb02e', 20);
      Bus.emit('toast', t('rare_drop_toast', { name: rareDropName(id) }));
      granted.push(id);
    }
    return granted;
  },
  equip(id) {
    const it = ITEMS[id];
    if (!it || it.type !== 'equip' || !this.state.inv[id]) return;
    const slot = it.slot, g = this.state.gear;
    this.take(id);
    if (g[slot]) this.give(g[slot]);
    g[slot] = id;
    if (slot === 'axe') this.lastTool = 'axe';
    else if (slot === 'pick') this.lastTool = 'pick';
    else if (slot === 'rod') this.lastTool = 'rod';
    else if (slot === 'weapon') this.lastTool = 'sword';
    this.quest('equip:' + slot);
    this.persist(); Bus.emit('change');
  },
  unequip(slot) {
    const g = this.state.gear; if (!g[slot]) return;
    this.give(g[slot]); g[slot] = null; this.persist(); Bus.emit('change');
  },
  use(id) {
    const it = ITEMS[id];
    if (!this.state.inv[id]) return Bus.emit('toast', t('no_more'));
    // Objet non consommable (jamais de bouton « utiliser » dessus, mais
    // on ne laisse pas un appel direct produire des PV NaN).
    if (!it || (it.heal === undefined && it.hunger === undefined)) return;
    const hpFull = this.state.hp >= this.maxHp();
    const hungerFull = (this.state.hunger ?? 100) >= 100;
    // Aliment (hunger, avec ou sans heal) : utilisable si la faim n'est pas
    // pleine ou si les PV ne sont pas au max. Une potion pure (heal sans
    // hunger) garde l'ancien comportement : refusée à PV pleins.
    if (it.hunger !== undefined) {
      if (hungerFull && hpFull) return Bus.emit('toast', t('hunger_full'));
      this.take(id);
      this.unlock('first_meal');
      if (typeof sfxSafe === 'function') sfxSafe('eat');
      this.state.hunger = Math.min(100, (this.state.hunger ?? 100) + it.hunger);
      if (it.heal) this.state.hp = Math.min(this.maxHp(), this.state.hp + it.heal);
      FX.heal(this.player.x, this.player.y - 30);
      FX.text(this.player.x, this.player.y - 60, `+${it.hunger} ${t('hunger_label')}`, '#f5a83d');
      if (it.heal) FX.text(this.player.x, this.player.y - 84, `+${it.heal} ${t('hp_short')}`, '#6dff8b');
      return;
    }
    if (hpFull) return Bus.emit('toast', t('hp_full'));
    this.take(id);
    if (typeof sfxSafe === 'function') sfxSafe('eat');
    this.state.hp = Math.min(this.maxHp(), this.state.hp + it.heal);
    FX.heal(this.player.x, this.player.y - 30);
    FX.text(this.player.x, this.player.y - 60, `+${it.heal} ${t('hp_short')}`, '#6dff8b');
  },
  craft(r) {
    if (!r) return;
    if (this.level('smith') < r.lvl) return;
    if (!Object.entries(r.in).every(([k, n]) => (this.state.inv[k] || 0) >= n)) return;
    Object.entries(r.in).forEach(([k, n]) => this.take(k, n));
    this.give(r.out);
    if (typeof sfxSafe === 'function') sfxSafe('forge');
    this.addXp('smith', r.xp);
    this.quest('craft:' + r.out);
    FX.burst(this.player.x, this.player.y - 30, ['#ffd257', '#ff7a1a'], 24);
    Bus.emit('toast', t('crafted', { name: itemName(r.out) }));
    this.persist();
  },
  // ---- Cuisine (v4.6) : cuisson au feu de camp du village. ----
  // Risque de rater : 10 % au niveau 1, 0 % dès le niveau 15, linéaire
  // entre les deux. Un raté consume le cru sans rien donner.
  cookFailChance() {
    const l = this.level('cooking');
    return l >= 15 ? 0 : 0.10 * (15 - l) / 14;
  },
  cook(id) {
    const r = COOK_RECIPES.find(r => r.out === id);
    if (!r) return;
    if (!this.state.inv[r.in]) return Bus.emit('toast', t('no_more'));
    this.take(r.in);
    if (Math.random() < this.cookFailChance()) {
      Bus.emit('toast', t('cook_burnt'));
      this.persist();
      return;
    }
    this.give(r.out);
    this.unlock('first_cook');
    this.addXp('cooking', r.xp);
    Bus.emit('toast', t('cooked', { name: itemName(r.out) }));
    this.persist();
  },
  sell(id) {
    if (!this.state.inv[id]) return;
    this.take(id); this.state.gold += ITEMS[id].sell; this.checkGold(); this.persist(); Bus.emit('change');
    if (typeof sfxSafe === 'function') sfxSafe('coin');
  },
  buyPotion() {
    if (this.state.gold < 30) return Bus.emit('toast', t('need_gold'));
    this.state.gold -= 30; this.give('potion'); this.persist();
  },
  // Niveau requis pour acheter (ou forger) un équipement : celui de sa
  // recette à la forge (1 si l'objet n'a pas de recette).
  reqLvl(id) { const r = RECIPES.find(r => r.out === id); return r ? r.lvl : 1; },
  // Achat d'un équipement chez Mira : 2x le prix de revente (comme chez un
  // marchand). Le niveau de Forge requis est celui de la recette : un
  // joueur ne peut pas acheter un équipement des niveaux supérieurs.
  // Si l'emplacement est vide, l'objet est équipé aussitôt (jamais de
  // remplacement d'un meilleur équipement).
  buyEquip(id) {
    const it = ITEMS[id];
    if (!it || it.type !== 'equip' || !['axe', 'pick', 'weapon', 'head', 'body'].includes(it.slot)) return;
    const req = this.reqLvl(id);
    if (this.level('smith') < req) return Bus.emit('toast', t('forge_level_req', { n: req }));
    const price = it.sell * 2;
    if (this.state.gold < price) return Bus.emit('toast', t('bot_no_gold', { n: price }));
    this.state.gold -= price; this.give(id);
    if (!this.state.gear[it.slot]) { this.equip(id); Bus.emit('toast', t('toast_equipped', { name: itemName(id) })); }
    this.persist();
  },
  buyTool(id) { return this.buyEquip(id); },
  // ---- Interaction avec les bots (autres joueurs) ----
  // Ce qu'un bot vend, selon son métier. Prix d'achat = 2x le prix de
  // revente (comme chez un marchand), minimum 5 or. Stock illimité.
  botStock(b) {
    const byJob = { wood: ['wood', 'oak'], mining: ['copper', 'iron'], combat: ['gel', 'fur'], wander: ['potion', 'gel'], deep: ['obsidian', 'essence'] };
    return byJob[b.job] || ['wood', 'copper'];
  },
  botBuyPrice(id) { return Math.max(5, (ITEMS[id] ? ITEMS[id].sell : 0) * 2); },
  startDuel(b) {
    if (!b) return;
    // Un seul duel à la fois : un duel en cours contre un autre bot est interrompu.
    if (this.action && this.action.t && this.action.t.kind === 'bot' && this.action.t !== b) this.endDuel(this.action.t);
    // Bot hostile : stats calibrées sur SON niveau, pas celui du joueur —
    // sinon un niveau 1 ne se ferait jamais battre dans une zone dangereuse.
    const lvl = b.job === 'hostile' ? b.lvl : this.level('combat');
    b.duel = true;
    b.duelMax = Math.round(120 + lvl * 18);
    b.duelHp = b.duelMax;
    b.duelAtk = Math.round(8 + lvl * 2.2);
    b.cd = 0; b.path = [];
    this.action = { t: b, time: 0, repath: 0, duel: true };
    this.lastTool = 'sword';
    Bus.emit('toast', t('bot_duel_start', { name: b.name }));
    this.persist(); Bus.emit('change');
  },
  endDuel(b) {
    if (!b) return;
    b.duel = false; b.duelHp = null;
    if (this.action && this.action.t === b) { this.action = null; this.player.path = []; }
  },
  attackBot(b) {
    const p = this.player; p.cd = .85; p.swing = 1;
    if (typeof sfxSafe === 'function') sfxSafe('swing');
    const crit = Math.random() < .1;
    if (crit) this.unlock('first_crit');
    const dmg = Math.round(this.atk() * rand(.85, 1.15) * (crit ? 2 : 1));
    b.duelHp -= dmg;
    FX.text(b.x, b.y - 100, crit ? `${dmg} !` : `${dmg}`, crit ? '#ffe14d' : '#fff', crit ? 26 : 19);
    if (crit) FX.crit(b.x, b.y - 30, this.state.cosmetics.critfx);
    if (b.duelHp <= 0) {
      b.duel = false; b.duelHp = null;
      // Récompense calibrée sur le niveau du bot hostile, sinon du joueur.
      const lv = b.job === 'hostile' ? b.lvl : this.level('combat');
      const g = randi(40, 90) + lv * 5;
      this.state.gold += g;
      this.checkGold();
      if (typeof sfxSafe === 'function') sfxSafe('coin');
      FX.text(b.x, b.y - 124, t('gain_gold', { n: g }), '#ffd257');
      FX.burst(b.x, b.y - 25, ['#fff', '#ffd257'], 28);
      this.addXp('combat', 120);
      this.action = null;
      Bus.emit('toast', t('bot_duel_win', { name: b.name, n: g }));
      b.say = pick(I18N.lang === 'en' ? BotManager.lines_en : BotManager.lines); b.sayT = 4;
      b.goTo(b.origin.x, b.origin.y);
      this.persist();
    }
  },
  // Clic / tap dans le monde (coordonnées bornées à la carte courante).
  interactAt(wx, wy) {
    const M = curMap();
    wx = Math.min(Math.max(wx, TILE), (M.W - 1) * TILE);
    wy = Math.min(Math.max(wy, TILE), (M.H - 1) * TILE);
    const hit = (o, rx, up, down) => Math.abs(wx - o.x) < rx && wy > o.y - up && wy < o.y + down;
    // Un tap sur le tronc (bas du sprite, 30 px au-dessus de la base) vise
    // le noeud même si un monstre est collé à côté : sans ça, le monstre
    // voisin vole le tap et le joueur reste bloqué en combat sans jamais
    // récolter (quêtes 15-16 dans les Cimes / le Marais, très denses en
    // monstres). Les monstres ne peuvent pas être dans cette zone : la
    // tuile du noeud est solide, leur centre reste à ~29 px ou plus.
    let t = M.nodes.filter(n => n.alive && hit(n, 25, 30, 20)).sort((a, b) => b.y - a.y)[0];
    if (!t) t = this.mobs.find(m => m.alive && hit(m, 28 * m.def.size, 65 * m.def.size, 22));
    if (!t) t = M.npcs.find(n => hit(n, 26, 75, 22));
    if (!t) t = M.props.find(p => (p.type === 'anvil' || p.type === 'campfire' || p.type === 'minehole' || p.type === 'ladderUp' || p.type === 'ladderDown') && hit(p, 30, 55, 24));
    if (!t) t = M.nodes.filter(n => n.alive && hit(n, 25, n.def.kind === 'tree' ? 95 : 45, 20)).sort((a, b) => b.y - a.y)[0];
    // Bots en dernier : un clic sur un arbre ou un monstre ne doit jamais
    // être volé par un bot qui passe à côté (quêtes, anti-vol). En mine,
    // les bots (surface uniquement) ne sont pas cliquables.
    if (!t && this.state.map === 'surface') t = BotManager.actors.find(b => hit(b, 24, 70, 22));
    if (!t && this.state.map === 'surface') t = BotManager.hostiles.find(b => hit(b, 24, 70, 22));
    const prev = this.action && this.action.t;
    // Un tap sur le bot qu'on duel déjà ne coupe pas le duel.
    if (t && t.kind === 'bot' && t.duel && prev === t) return;
    if (prev && prev.kind === 'bot' && prev !== t) this.endDuel(prev);
    // Bot hostile : un clic engage le duel directement (pas de menu
    // Parler / Échanger : il attaque à vue, on ne commerce pas avec lui).
    if (t && t.kind === 'bot' && t.job === 'hostile' && !t.duel) { this.startDuel(t); return; }
    this.action = t ? { t, time: 0, repath: 0 } : null;
    if (t) this.lastTool = this.toolFor(t);
    this.player.goTo(t ? t.x : wx, t ? t.y : wy);
    if (!t) FX.ping(wx, wy);
  },
  update(dt) {
    const p = this.player, k = this.keys;
    this.hurtFlash = Math.max(0, (this.hurtFlash || 0) - dt);
    p.animate(dt);
    this.tickStatuses(dt);
    // Vitesse : gel x0,5, neige x1,3 (multiplicateurs cumulés).
    const frozen = this.hasStatus('freeze');
    const ground = this.groundAt(p.x, p.y);
    const onSnow = ground === G.SNOW;
    p.speed = (p.baseSpeed || 175) * (frozen ? 0.5 : 1) * (onSnow ? 1.3 : 1);
    // Marais : rester dessus empoisonne (rafraîchi tant qu'on y est ;
    // le statut expire de lui-même après avoir quitté le marais).
    if (ground === G.MARSH) this.applyStatus('poison');
    let dx = (k.KeyD || k.ArrowRight ? 1 : 0) - (k.KeyA || k.ArrowLeft ? 1 : 0);
    let dy = (k.KeyS || k.ArrowDown ? 1 : 0) - (k.KeyW || k.ArrowUp ? 1 : 0);
    if (dx || dy) {
      const l = Math.hypot(dx, dy); p.path = [];
      if (this.action && this.action.t && this.action.t.kind === 'bot') this.endDuel(this.action.t);
      this.action = null;
      p.moveBy(dx / l * p.speed * dt, dy / l * p.speed * dt); p.moving = true;
      // Glissade : sur la neige, la direction est mémorisée pour glisser
      // encore ~0,35 s après avoir relâché les touches.
      if (onSnow) { this._slideDir = { x: dx / l, y: dy / l }; this._slideT = 0.35; }
    } else {
      p.moving = p.followPath(dt);
      if (!p.moving && onSnow && this._slideT > 0 && !this.action && this._slideDir) {
        p.moveBy(this._slideDir.x * p.speed * 0.55 * dt, this._slideDir.y * p.speed * 0.55 * dt);
        p.moving = true; this._slideT -= dt;
      } else if (!p.moving) this._slideT = 0;
    }
    this.runAction(dt);
    for (const m of this.mobs) m.update(dt);
    for (const n of curMap().nodes) if (!n.alive) { n.t -= dt; if (n.t <= 0) n.alive = true; }
    BotManager.update(dt);
    if (this.state.hp > this.maxHp() * .5) this._lowHp = false;
    // Faim : -0.09 / seconde (jauge pleine = environ 18 min de jeu actif).
    // Le drapeau d'avertissement se réarme dès que la faim remonte au-dessus de 10.
    this.state.hunger = Math.max(0, (this.state.hunger ?? 100) - dt * 0.09);
    if (this.state.hunger > 10) this._hungerWarn = false;
    if (this.state.hunger <= 0) {
      // Affamé : pas de régénération, les PV baissent de 0.5 / seconde.
      this.state.hp -= dt * 0.5;
      if (!this._hungerWarn) { this._hungerWarn = true; Bus.emit('toast', t('hunger_empty')); }
      if (this.state.hp <= 0) {
        // K.O. de faim : même réveil au village qu'un K.O. en combat.
        this.knockOut();
      }
    } else if (!this.mobs.some(m => m.alive && m.target === p)) this.state.hp = Math.min(this.maxHp(), this.state.hp + dt * 2.5);
    // Avertissement de zone dangereuse (v4.5) : toast + panneau, une fois
    // par entrée dans la zone (pas à chaque frame). Les deux rectangles
    // de l'Antre de Némésis partagent la même clé : passer de l'un à
    // l'autre ne redéclenche pas l'avertissement.
    const z = curMap().zoneAt(Math.floor(p.x / TILE), Math.floor(p.y / TILE));
    if (z && z.danger && this._lastZone !== z.key) {
      this.dangerZone = z;
      Bus.emit('toast', t('danger_zone_toast', { zone: zoneName(z), n: z.danger }));
      Bus.emit('open', 'danger');
    }
    this._lastZone = z ? z.key : null;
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
    if (t.kind === 'bot') {
      // Duel : combat comme contre un monstre, le bot riposte.
      if (a.duel) {
        if (!t.duel || t.duelHp <= 0) { this.action = null; return; }
        if (d > 64) {
          a.repath -= dt;
          if (a.repath <= 0) { a.repath = .4; p.goTo(t.x, t.y); if (!p.path.length) p.path = [{ x: t.x, y: t.y }]; }
          return;
        }
        p.path = []; p.moving = false; p.dir = t.x > p.x ? 1 : -1;
        if (p.cd <= 0) this.attackBot(t);
        if (t.cd <= 0 && t.duelHp > 0) { t.cd = 1.2; t.swing = 1; this.hurtPlayer({ def: { atk: t.duelAtk } }); }
        return;
      }
      // Marche jusqu'au bot (il bouge : on le suit comme un monstre),
      // puis on ouvre son menu Parler / Échanger / Duel.
      if (d > 64) {
        a.repath -= dt;
        if (a.repath <= 0) { a.repath = .4; p.goTo(t.x, t.y); if (!p.path.length) p.path = [{ x: t.x, y: t.y }]; }
        return;
      }
      p.path = []; p.moving = false; p.dir = t.x > p.x ? 1 : -1;
      this.action = null; this.botTarget = t;
      Bus.emit('open', 'bot');
      return;
    }
    if (p.path.length) return;
    if (d > TILE * 1.9) { this.action = null; return; }
    p.dir = t.x > p.x ? 1 : -1;
    if (t.id === 'elder' || t.id === 'merchant' || t.id === 'ranger' || t.id === 'guide' || t.type === 'anvil' || t.type === 'campfire') { this.action = null; Bus.emit('open', t.type === 'campfire' ? 'cooking' : (t.id || 'forge')); return; }
    // Mine souterraine (v4.7) : puits et echelles, comme l'enclume et le
    // feu de camp ci-dessus (marche jusqu'a la prop, puis action).
    if (t.type === 'minehole') { this.action = null; this.enterMine('mine1'); return; }
    if (t.type === 'ladderDown') { this.action = null; this.enterMine(t.to); return; }
    if (t.type === 'ladderUp') { this.action = null; this.goUp(t.to); return; }
    if (!t.alive) { this.action = null; return; }
    const def = t.def, lv = this.level(def.skill);
    if (lv < def.lvl) { this.action = null; return Bus.emit('toast', I18N.t('node_req', { node: nodeName(t.type), skill: skillName(def.skill), lvl: def.lvl, cur: lv })); }
    a.time += dt * (1 + (lv - 1) * .025) * (1 + this.toolBonus(def.skill));
    if (p.swing <= 0) { p.swing = 1; FX.burst(t.x, t.y - 30, [def.color], 5); }
    a.chip = (a.chip || 0) + dt; // copeaux / éclats continus pendant la récolte
    if (a.chip > .35) { a.chip = 0; FX.burst(t.x, t.y - 30, [def.color], 4, 60); }
    if (a.time >= def.time) {
      a.time = 0; this.give(def.item); this.addXp(def.skill, def.xp);
      this.state.harvests = (this.state.harvests || 0) + 1;
      if (def.skill === 'fishing') this.unlock('first_fish');
      if (this.state.harvests >= 100) this.unlock('harvest_100');
      // Peche : plouf a chaque prise (poisson ou saumon).
      if (def.skill === 'fishing' && typeof sfxSafe === 'function') sfxSafe('splash');
      FX.text(p.x, p.y - 100, `+1 ${itemName(def.item)}`, '#fff');
      if (Math.random() < .4) { t.alive = false; t.t = def.respawn; this.action = null; }
      this.persist();
    }
  },
  attack(m) {
    const p = this.player; p.cd = .85; p.swing = 1;
    if (typeof sfxSafe === 'function') sfxSafe('swing');
    const crit = Math.random() < .1;
    if (crit) this.unlock('first_crit');
    const dmg = Math.round(this.atk() * rand(.85, 1.15) * (crit ? 2 : 1));
    m.hp -= dmg; m.flash = .15; m.target = p;
    this.maybeEnrage(m);
    const top = m.y - 55 * m.def.size;
    FX.text(m.x, top, crit ? `${dmg} !` : `${dmg}`, crit ? '#ffe14d' : '#fff', crit ? 26 : 19);
    if (crit) FX.crit(m.x, m.y - 30, this.state.cosmetics.critfx);
    if (m.hp <= 0) {
      m.alive = false; m.t = m.def.respawn; m.target = null; this.action = null;
      const g = randi(...m.def.gold); this.state.gold += g;
      this.checkGold();
      if (typeof sfxSafe === 'function') sfxSafe('coin');
      FX.text(m.x, top - 24, t('gain_gold', { n: g }), '#ffd257');
      // Gemmes de boss (v4.5) : seul Némésis (lvl 99) en donne (champ
      // `gems` dans MOBS, comme le bonus quotidien `state.gems += 150`).
      if (m.def.gems) { this.state.gems += m.def.gems; FX.text(m.x, top - 48 - m.def.drops.length * 22, `+${m.def.gems} ${t('gems_word')}`, '#b36bff'); }
      m.def.drops.forEach(([id, ch], i) => { if (Math.random() < ch) { if (ch <= 0.25) this.unlock('first_rare'); this.give(id); FX.text(m.x, top - 48 - i * 22, `+1 ${itemName(id)}`, ITEMS[id].color); } });
      // Drops rares du boss (v4.6) : tirage ~10 % par entrée de `rare`.
      if (m.def.rare) this.rollRareDrops(m);
      FX.burst(m.x, m.y - 25, ['#fff', '#ffd257'], 28);
      if (m.def.boss) this.unlock('first_boss');
      if (m.type === 'nemesis') this.unlock('nemesis_slayer');
      this.quest('kill:' + m.type); this.addXp('combat', m.def.xp);
      // enchaîne sur le prochain monstre du même type à proximité
      const next = this.mobs.filter(o => o.alive && o.type === m.type && dist(o, p) < 190).sort((x, y) => dist(x, p) - dist(y, p))[0];
      if (next && !m.def.boss) { this.action = { t: next, time: 0, repath: 0 }; this.lastTool = 'sword'; }
      this.persist();
    }
  },
  hurtPlayer(m) {
    // Boss enragé : dégâts x1,5.
    const atk = (m.def.atk || 0) * (m.enraged ? 1.5 : 1);
    const dmg = Math.max(1, Math.round(atk * rand(.8, 1.2) - this.def()));
    const s = this.state, p = this.player; s.hp -= dmg;
    this.hurtFlash = .4; // vignette rouge + visage rougi (Renderer)
    FX.text(p.x, p.y - 65, `-${dmg}`, '#ff5d5d');
    // Statut du monstre (chance) : hydre -> poison, loup d'ombre /
    // tréant -> saignement, Roi des Glaces -> gel.
    const st = m.def.status;
    if (st && Math.random() < (st.chance || 0)) this.applyStatus(st.type, { dps: st.dps, dur: st.dur });
    if (s.hp < this.maxHp() * .3 && !this._lowHp) {
      this._lowHp = true;
      Bus.emit('toast', (s.inv.potion || s.inv.elixir) ? t('low_hp_potion') : t('low_hp_shop'));
    }
    if (!this.action && !p.path.length && !p.moving) { this.action = { t: m, time: 0, repath: 0 }; this.lastTool = 'sword'; }
    if (s.hp <= 0) this.knockOut();
  },
};
