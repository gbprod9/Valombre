// HUD Stardew : portrait du joueur, PV, faim, XP, or/gemmes et hotbar d'outils.
// Autonome : injecte ses propres éléments DOM dans #app, sans toucher à
// ui.js ni à main.js. Il écoute Bus ('change') et lit Game.state ; un
// rafraîchissement périodique couvre aussi la régénération des PV et la
// baisse de la faim, qui n'émettent pas d'événement. La hotbar ne montre
// que l'équipement réel et les consommables possédés, et cliquer une
// potion appelle Game.use().
// Icônes en pixel art dessinées sur canvas (grilles 12x12, aucune image).
const HUD = {
  root: null, hotbar: null, els: {}, portraitKey: '',
  // Icônes de la hotbar : 'b' = lame, 'h' = poignée, 'g' = garde, 'a' = armure,
  // 'r' = liquide (couleur de l'item), '.' = transparent.
  ICONS: {
    sword: [
      '..........bb',
      '.........bb.',
      '........bb..',
      '.......bb...',
      '......bb....',
      '.....bb.....',
      '....bb......',
      '...bb.......',
      '..gggg......',
      '....hh......',
      '....hh......',
      '...hhh......',
    ],
    body: [
      '..aaaaaaaa..',
      '.aaaaaaaaaa.',
      '.aa......aa.',
      '.aaaaaaaaaa.',
      '.aaaaaaaaaa.',
      '..aaaaaaaa..',
      '..aaaaaaaa..',
      '...aaaaaa...',
      '...aaaaaa...',
      '....aaaa....',
      '....aaaa....',
      '............',
    ],
    head: [
      '....hhhh....',
      '...hhhhhh...',
      '..hhhhhhhh..',
      '..hh....hh..',
      '..hhhhhhhh..',
      '..hhhhhhhh..',
      '...hhhhhh...',
      '....hhhh....',
      '............',
      '............',
      '............',
      '............',
    ],
    flask: [
      '.....rr.....',
      '.....rr.....',
      '....rrrr....',
      '...rrrrrr...',
      '..rrrrrrrr..',
      '..rrrrrrrr..',
      '..rrrrrrrr..',
      '...rrrrrr...',
      '....rrrr....',
      '.....rr.....',
      '............',
      '............',
    ],
  },
  init() {
    const app = document.getElementById('app');
    if (!app || this.root) return;
    this.root = document.createElement('div');
    this.root.id = 'hud-star';
    this.root.innerHTML =
      `<canvas id="hud-portrait" width="64" height="64" aria-label="${t('hud_portrait_aria')}"></canvas>` +
      '<div class="hud-col">' +
        `<div class="hud-name"><b id="hud-name">${t('hud_name')}</b><span id="hud-lvl"></span></div>` +
        '<div class="hud-bar hud-hp"><i id="hud-hp-fill"></i><span id="hud-hp-txt"></span></div>' +
        '<div class="hud-bar hud-hunger"><i id="hud-hunger-fill"></i><span id="hud-hunger-txt"></span></div>' +
        '<div id="hud-statuses" class="hud-statuses"></div>' +
        '<div class="hud-bar hud-xp"><i id="hud-xp-fill"></i><span id="hud-xp-txt"></span></div>' +
        '<div class="hud-money"><span><i class="coin"></i><b id="hud-gold"></b></span><span><i class="gem"></i><b id="hud-gems"></b></span></div>' +
      '</div>' +
      `<button id="hud-mute" type="button" aria-label="${t('sound_on')}">${t('sound_on')}</button>`;
    app.appendChild(this.root);
    this.hotbar = document.createElement('div');
    this.hotbar.id = 'hotbar';
    app.appendChild(this.hotbar);
    this.els = {
      portrait: document.getElementById('hud-portrait'),
      name: document.getElementById('hud-name'),
      lvl: document.getElementById('hud-lvl'),
      hpFill: document.getElementById('hud-hp-fill'), hpTxt: document.getElementById('hud-hp-txt'),
      hungerFill: document.getElementById('hud-hunger-fill'), hungerTxt: document.getElementById('hud-hunger-txt'),
      statuses: document.getElementById('hud-statuses'),
      xpFill: document.getElementById('hud-xp-fill'), xpTxt: document.getElementById('hud-xp-txt'),
      gold: document.getElementById('hud-gold'), gems: document.getElementById('hud-gems'),
      mute: document.getElementById('hud-mute'),
    };
    // Bouton Muet / Son : bascule la preference, la persiste dans la
    // sauvegarde (Game.state.muted) et l'applique a AudioSys.
    // #hud-star a pointer-events:none : le bouton se re-active en CSS.
    if (this.els.mute) this.els.mute.addEventListener('click', e => {
      e.stopPropagation();
      if (typeof Game === 'undefined' || !Game.state) return;
      Game.state.muted = !Game.state.muted;
      try { if (typeof AudioSys !== 'undefined' && AudioSys.setMuted) AudioSys.setMuted(Game.state.muted); } catch (err) {}
      Game.persist();
      this.refresh();
    });
    this.buildHotbar();
    this._lang = I18N.lang; // langue des libellés de la hotbar ; refresh() reconstruit si elle change
    if (typeof Bus !== 'undefined') Bus.on('change', () => this.refresh());
    setInterval(() => this.refresh(), 250);
    this.refresh();
  },
  // Grille de pixels 12x12 -> canvas 36x36.
  drawIcon(cv, rows, pal) {
    const c = cv.getContext('2d');
    c.clearRect(0, 0, cv.width, cv.height);
    c.imageSmoothingEnabled = false;
    const px = cv.width / 12;
    for (let y = 0; y < rows.length; y++) for (let x = 0; x < rows[y].length; x++) {
      const col = pal[rows[y][x]];
      if (!col) continue;
      c.fillStyle = col; c.fillRect(Math.floor(x * px), Math.floor(y * px), Math.ceil(px), Math.ceil(px));
    }
  },
  // Cases de la hotbar : équipement réel + consommables possédés.
  // Tolère un Game non initialisé (hud.js s'auto-initialise au chargement,
  // avant Game.init() dans main.js) : cases vides en attendant.
  slotDefs() {
    const s = (typeof Game !== 'undefined' && Game.state) || { gear: {}, inv: {} };
    const hp = t('hp_short');
    const flask = id => `${itemName(id)} (+${ITEMS[id].heal} ${hp})`;
    return [
      { key: 'weapon', kind: 'sword', id: s.gear.weapon, label: t('hud_slot_weapon'), act: () => Bus.emit('open', 'profile') },
      { key: 'body', kind: 'body', id: s.gear.body, label: t('hud_slot_body'), act: () => Bus.emit('open', 'profile') },
      { key: 'head', kind: 'head', id: s.gear.head, label: t('hud_slot_head'), act: () => Bus.emit('open', 'profile') },
      { key: 'potion', kind: 'flask', id: 'potion', n: s.inv.potion || 0, label: flask('potion'), act: () => Game.use('potion') },
      { key: 'elixir', kind: 'flask', id: 'elixir', n: s.inv.elixir || 0, label: flask('elixir'), act: () => Game.use('elixir') },
      { key: 'darkelixir', kind: 'flask', id: 'darkelixir', n: s.inv.darkelixir || 0, label: flask('darkelixir'), act: () => Game.use('darkelixir') },
      { key: 'royalelixir', kind: 'flask', id: 'royalelixir', n: s.inv.royalelixir || 0, label: flask('royalelixir'), act: () => Game.use('royalelixir') },
    ];
  },
  buildHotbar() {
    this.hotbar.innerHTML = '';
    for (const def of this.slotDefs()) {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'hslot'; b.dataset.slot = def.key;
      b.title = def.label;
      const cv = document.createElement('canvas');
      cv.width = 36; cv.height = 36;
      b.appendChild(cv);
      const cnt = document.createElement('span');
      cnt.className = 'cnt';
      b.appendChild(cnt);
      b.addEventListener('click', e => { e.stopPropagation(); def.act(); });
      this.hotbar.appendChild(b);
    }
  },
  refreshHotbar() {
    const defs = this.slotDefs();
    const btns = this.hotbar.querySelectorAll('.hslot');
    defs.forEach((def, i) => {
      const b = btns[i]; if (!b) return;
      const cv = b.querySelector('canvas'), cnt = b.querySelector('.cnt');
      const it = def.id && ITEMS[def.id];
      const col = it ? it.color : '#8a7a5a';
      const pal = { b: col, h: '#4a3222', g: '#ffd257', a: col, r: col };
      this.drawIcon(cv, this.ICONS[def.kind], pal);
      const owned = def.id ? true : false;
      const n = def.n !== undefined ? def.n : (owned ? 1 : 0);
      b.classList.toggle('empty', !owned || n === 0);
      b.classList.toggle('equipped', !!def.id && def.n === undefined);
      cv.style.opacity = (!owned || n === 0) ? '.35' : '1';
      cnt.textContent = def.n !== undefined && n > 0 ? 'x' + n : '';
      b.title = def.label + (def.n !== undefined ? ` (${n})` : it ? ` : ${itemName(def.id)}` : t('hud_empty_suffix'));
    });
  },
  refreshPortrait() {
    const s = Game.state;
    const key = JSON.stringify([s.gear, s.cosmetics, Game.lastTool]);
    if (key === this.portraitKey) return;
    this.portraitKey = key;
    const cv = this.els.portrait;
    if (!cv || typeof drawCharacter !== 'function') return;
    const c = cv.getContext('2d');
    c.clearRect(0, 0, cv.width, cv.height);
    c.imageSmoothingEnabled = false;
    c.save();
    c.translate(32, 58); c.scale(.62, .62);
    drawCharacter(c, { gear: s.gear, cosmetics: s.cosmetics, t: 0, dir: 1, tool: Game.lastTool });
    c.restore();
  },
  refresh() {
    if (typeof Game === 'undefined' || !Game.state) return;
    const s = Game.state;
    // Bascule de langue : reconstruire la hotbar (ses libellés sont figés à la création).
    if (this._lang !== I18N.lang) { this._lang = I18N.lang; this.buildHotbar(); }
    this.refreshPortrait();
    const mh = Game.maxHp(), hp = Math.max(0, s.hp);
    this.els.hpFill.style.width = Math.max(0, hp / mh * 100) + '%';
    this.els.hpTxt.textContent = `${Math.ceil(hp)} / ${mh}`;
    const hg = Math.max(0, Math.min(100, s.hunger ?? 100));
    this.els.hungerFill.style.width = hg + '%';
    this.els.hungerTxt.textContent = `${t('hunger_label')} ${Math.ceil(hg)} / 100`;
    // Statuts actifs : pastille de couleur + nom + secondes restantes.
    const st = (typeof Game !== 'undefined' && Game.statuses) || [];
    if (this.els.statuses) this.els.statuses.innerHTML = st.map(x => `<span class="hud-status"><i style="background:${x.color}"></i>${t('status_' + x.type)} ${Math.ceil(Math.max(0, x.left))}s</span>`).join('');
    this.els.name.textContent = t('hud_name');
    this.els.lvl.textContent = t('hud_combat_lvl', { n: Game.level('combat') });
    // Barre XP : la compétence la plus proche de son prochain niveau.
    let best = null;
    for (const sk of Object.keys(SKILLS)) {
      const lvl = Game.level(sk);
      if (lvl >= 99) continue;
      const a = xpFor(lvl), b = xpFor(lvl + 1), p = (s.xp[sk] - a) / (b - a);
      if (!best || p > best.p) best = { sk, lvl, p };
    }
    if (best) {
      this.els.xpFill.style.width = Math.max(0, Math.min(100, best.p * 100)) + '%';
      this.els.xpFill.style.background = SKILLS[best.sk].color;
      this.els.xpTxt.textContent = `${skillName(best.sk)} · ${t('level_short', { n: best.lvl })} · ${Math.floor(best.p * 100)} %`;
    } else {
      this.els.xpFill.style.width = '100%';
      this.els.xpTxt.textContent = t('hud_all_max');
    }
    this.els.gold.textContent = fmtNum(s.gold);
    this.els.gems.textContent = fmtNum(s.gems);
    // Libellé Muet / Son : suit la sauvegarde et la langue courante.
    if (this.els.mute) {
      const label = t(s.muted ? 'sound_off' : 'sound_on');
      this.els.mute.textContent = label;
      this.els.mute.title = label;
      this.els.mute.classList.toggle('off', !!s.muted);
    }
    this.refreshHotbar();
  },
};
HUD.init();
