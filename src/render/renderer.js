// Rendu du monde : sol pixel art texturé + entités triées par profondeur.
// Aucun asset externe : tout est dessiné en canvas, en carrés et aplats.
const Renderer = {
  cv: null, c: null, w: 0, h: 0, zoom: 1, cam: null, t: 0, pets: new Map(), mini: null,
  // Bande visible du jeu : entre le HUD (haut) et la hotbar / le dock (bas).
  // La caméra y centre le joueur, pour qu'aux bords de la carte il reste
  // visible au lieu d'être caché derrière les panneaux.
  viewTop: 0, viewBottom: 0, vc: 0, _measureT: 0,
  init(cv) {
    this.cv = cv; this.c = cv.getContext('2d');
    this.c.imageSmoothingEnabled = false;
    const rs = () => {
      const d = Math.min(devicePixelRatio || 1, 2);
      this.w = cv.clientWidth; this.h = cv.clientHeight;
      cv.width = this.w * d; cv.height = this.h * d; this.c.setTransform(d, 0, 0, d, 0, 0);
      this.zoom = this.w < 600 ? .85 : 1.1;
      this.vc = this.h / 2; this.viewTop = 0; this.viewBottom = this.h;
    };
    new ResizeObserver(rs).observe(cv); rs();
    this.cam = { x: Game.player.x, y: Game.player.y };
    this.measureView();
    this.buildMinimap(curMap());
  },
  // (Re)construit la minimap pre-rendue pour une carte donnee : appelee a
  // l'init et a chaque changement de carte (surface <-> mine).
  buildMinimap(map) {
    this.mini = document.createElement('canvas');
    this.mini.width = map.W * 2; this.mini.height = map.H * 2;
    const m = this.mini.getContext('2d');
    for (let y = 0; y < map.H; y++) for (let x = 0; x < map.W; x++) { m.fillStyle = GROUND_COLORS[map.tiles[y * map.W + x]]; m.fillRect(x * 2, y * 2, 2, 2); }
  },
  _rect(sel) {
    try {
      if (typeof document === 'undefined' || !document.querySelector) return null;
      const el = document.querySelector(sel);
      if (!el || !el.getBoundingClientRect) return null;
      const b = el.getBoundingClientRect();
      if (!b) return null;
      const top = b.top || 0;
      const bottom = (b.bottom !== undefined && b.bottom !== null) ? b.bottom : top + (b.height || 0);
      return { top, bottom };
    } catch (e) { return null; }
  },
  // Mesure la bande visible depuis le DOM réel (HUD, quête, minimap en haut ;
  // hotbar, dock en bas). Si la mesure est incohérente (harnais, DOM absent),
  // on retombe sur tout l'écran : la caméra se comporte alors comme avant.
  measureView() {
    let top = 0, bottom = this.h, ok = true;
    for (const s of ['#hud-star', '#quest', '#map']) { const b = this._rect(s); if (!b) { ok = false; break; } top = Math.max(top, b.bottom); }
    if (ok) for (const s of ['#hotbar', '#dock']) { const b = this._rect(s); if (!b) { ok = false; break; } bottom = Math.min(bottom, b.top); }
    // Bande trop petite ou mesure incohérente (harnais, DOM absent) : tout
    // l'écran, la caméra se comporte alors exactement comme avant.
    if (!ok || bottom - top < 136) { this.viewTop = 0; this.viewBottom = this.h; this.vc = this.h / 2; return; }
    this.viewTop = top + 8; this.viewBottom = bottom - 8;
    this.vc = (this.viewTop + this.viewBottom) / 2;
  },
  toS(x, y) { return [(x - this.cam.x) * this.zoom + this.w / 2, (y - this.cam.y) * ISO_Y * this.zoom + this.vc]; },
  toW(sx, sy) { return [(sx - this.w / 2) / this.zoom + this.cam.x, (sy - this.vc) / (ISO_Y * this.zoom) + this.cam.y]; },
  updatePet(owner, dt) {
    if (!owner.cos.pet) return null;
    let p = this.pets.get(owner.ref);
    if (!p) this.pets.set(owner.ref, p = { x: owner.ref.x - 40, y: owner.ref.y, dir: 1, moving: false });
    const tx = owner.ref.x - owner.ref.dir * 46, ty = owner.ref.y + 6, d = Math.hypot(tx - p.x, ty - p.y);
    if (d > 500) { p.x = tx; p.y = ty; }
    const k = 1 - Math.exp(-4 * dt);
    p.x += (tx - p.x) * k; p.y += (ty - p.y) * k; p.moving = d > 14;
    if (Math.abs(tx - p.x) > 8) p.dir = tx > p.x ? 1 : -1; else p.dir = owner.ref.dir;
    return p;
  },
  frame(dt) {
    const { c, w, h } = this, P = Game.player, z = this.zoom;
    this.t += dt;
    // La bande visible bouge (minimap agrandie, quête plus longue...) : on
    // la remesure deux fois par seconde, pas à chaque frame.
    this._measureT -= dt;
    if (this._measureT <= 0) { this._measureT = .5; this.measureView(); }
    const k = 1 - Math.exp(-6 * dt);
    this.cam.x += (P.x - this.cam.x) * k; this.cam.y += (P.y - this.cam.y) * k;
    // Caméra bornée à la carte : jamais de vide hors-carte dans la bande
    // visible. En vertical, les limites suivent la bande (HUD en haut,
    // hotbar / dock en bas) : aux bords de la carte, le joueur apparaît au
    // bord de la bande, visible, au lieu d'être caché derrière les panneaux.
    const hw = this.w / 2 / z, hh = this.h / 2 / (ISO_Y * z), mw = curMap().W * TILE, mh = curMap().H * TILE;
    this.cam.x = mw > hw * 2 ? Math.min(Math.max(this.cam.x, hw), mw - hw) : mw / 2;
    const topLim = (this.vc - this.viewTop) / (ISO_Y * z), botLim = mh - (this.viewBottom - this.vc) / (ISO_Y * z);
    this.cam.y = botLim > topLim ? Math.min(Math.max(this.cam.y, topLim), botLim) : mh / 2;
    c.fillStyle = '#1b2a1c'; c.fillRect(0, 0, w, h);
    const M = curMap();
    const [x0, y0] = this.toW(0, 0), [x1, y1] = this.toW(w, h), th = TILE * ISO_Y * z, tw = TILE * z;
    for (let ty = Math.max(0, Math.floor(y0 / TILE)); ty <= Math.min(M.H - 1, Math.floor(y1 / TILE)); ty++)
      for (let tx = Math.max(0, Math.floor(x0 / TILE)); tx <= Math.min(M.W - 1, Math.floor(x1 / TILE)); tx++) {
        const g = M.tiles[ty * M.W + tx], [sx, sy] = this.toS(tx * TILE, ty * TILE);
        this.ground(g, sx, sy, tw, th, tx, ty);
      }
    const list = [], vis = o => o.x > x0 - 180 && o.x < x1 + 180 && o.y > y0 - 80 && o.y < y1 + 260;
    for (const p of M.props) if (vis(p)) list.push({ y: p.y, f: () => this.prop(p) });
    for (const n of M.nodes) if (vis(n)) list.push({ y: n.y, f: () => this.node(n) });
    for (const n of M.npcs) if (vis(n)) list.push({ y: n.y, f: () => this.npc(n) });
    for (const m of Game.mobs) if (m.alive && vis(m)) list.push({ y: m.y, f: () => this.mob(m) });
    // Bots : surface uniquement (leurs coordonnees sont celles de la
    // surface ; en mine, on ne les dessine pas).
    const onSurface = Game.state.map === 'surface';
    const chars = [{ ref: P, cos: Game.state.cosmetics, gear: Game.state.gear, name: t('char_name'), me: true },
      ...(onSurface ? BotManager.actors.map(b => ({ ref: b, cos: b.cosmetics, gear: b.gear, name: b.name })) : []),
      ...(onSurface ? BotManager.hostiles.map(b => ({ ref: b, cos: b.cosmetics, gear: b.gear, name: this.botDisplayName(b) })) : [])];
    for (const ch of chars) {
      const a = ch.ref, pet = this.updatePet(ch, dt);
      if (ch.cos.trail && a.moving && Math.random() < dt * 28) FX.trail(a.x, a.y, ch.cos.trail);
      if (ch.me && a.moving && Math.random() < dt * 5) FX.dust(a.x, a.y + 4);
      if (pet) list.push({ y: pet.y, f: () => this.at(pet.x, pet.y, () => drawPet(c, ch.cos.pet, this.t, pet.dir, pet.moving)) });
      if (vis(a)) list.push({ y: a.y, f: () => this.character(ch) });
    }
    if (onSurface && !WorldMap.gate.open) list.push({ y: WorldMap.gate.y + 30, f: () => this.gateDraw() });
    list.sort((a, b) => a.y - b.y).forEach(o => o.f());
    FX.draw(c, (x, y) => this.toS(x, y), z);
    // Eclairage de la mine (v4.7) : sous terre, il fait sombre, sauf un
    // halo de torche autour du joueur (degrade radial, jamais d'erreur :
    // createRadialGradient est supporte par le stub du harnais).
    if (!onSurface) {
      const [psx, psy] = this.toS(P.x, P.y);
      const g = c.createRadialGradient(psx, psy, 40, psx, psy, 340);
      g.addColorStop(0, 'rgba(0,0,0,0)');
      g.addColorStop(.55, 'rgba(0,0,0,.28)');
      g.addColorStop(1, 'rgba(0,0,0,.78)');
      c.fillStyle = g; c.fillRect(0, 0, w, h);
    }
    // Vignette rouge : coup reçu (flash) ou PV faibles (pulsation).
    const hpPct = Game.state.hp / Game.maxHp();
    const hurtA = Math.max(Game.hurtFlash > 0 ? Game.hurtFlash / .4 * .5 : 0, hpPct < .3 ? .13 + .07 * Math.sin(this.t * 6) : 0);
    if (hurtA > 0) { c.strokeStyle = `rgba(255,40,25,${hurtA})`; c.lineWidth = 22; c.strokeRect(11, 11, w - 22, h - 22); }
    this.target();
    this.minimap();
  },
  // ---- Sol texturé en pixel art : chaque tuile est dessinée de façon
  // déterministe (hash de ses coordonnées) : aucun scintillement, aucun
  // recalcul aléatoire par frame.
  ground(g, sx, sy, tw, th, tx, ty) {
    const c = this.c, z = this.zoom;
    const h1 = tileHash(tx, ty), h2 = tileHash(tx, ty, 1), h3 = tileHash(tx, ty, 2), h4 = tileHash(tx, ty, 3);
    c.fillStyle = GROUND_COLORS[g]; c.fillRect(sx, sy, tw + 1, th + 1);
    // Variation de teinte par tuile.
    if (h1 < .3) { c.fillStyle = `rgba(0,0,0,${.05 + h2 * .05})`; c.fillRect(sx, sy, tw + 1, th + 1); }
    else if (h1 > .82) { c.fillStyle = `rgba(255,255,255,${.04 + h2 * .04})`; c.fillRect(sx, sy, tw + 1, th + 1); }
    // Mouchetures : petits carrés fixes par tuile.
    const speck = (col, n, s0) => {
      c.fillStyle = col;
      for (let i = 0; i < n; i++) c.fillRect(sx + tileHash(tx, ty, s0 + i) * tw, sy + tileHash(tx, ty, s0 + 10 + i) * th, 2.5 * z, 2.5 * z);
    };
    // Touffe d'herbe : 3 brins, base et hauteur fixes par tuile.
    const tuft = (bx, by, col, s) => {
      c.strokeStyle = col; c.lineWidth = 1.6 * z; c.beginPath();
      c.moveTo(bx, by); c.lineTo(bx - 2.5 * z, by - s);
      c.moveTo(bx + 2 * z, by); c.lineTo(bx + 2 * z, by - s * .85);
      c.moveTo(bx + 5 * z, by); c.lineTo(bx + 7 * z, by - s * .7); c.stroke();
    };
    // Petite fleur carrée : 4 pétales + coeur.
    const flower = (bx, by, col) => {
      c.fillStyle = col;
      c.fillRect(bx - 4 * z, by - 2 * z, 3 * z, 3 * z); c.fillRect(bx + 1 * z, by - 2 * z, 3 * z, 3 * z);
      c.fillRect(bx - 4 * z, by + 1 * z, 3 * z, 3 * z); c.fillRect(bx + 1 * z, by + 1 * z, 3 * z, 3 * z);
      c.fillStyle = '#7a4d05'; c.fillRect(bx - 1.5 * z, by - 1.5 * z, 3 * z, 3 * z);
    };
    // Fissure : 2 segments sombres.
    const crack = (bx, by, col) => {
      c.strokeStyle = col; c.lineWidth = 1.5 * z; c.beginPath();
      c.moveTo(bx, by); c.lineTo(bx + 10 * z, by + 6 * z); c.lineTo(bx + 6 * z, by + 14 * z); c.stroke();
    };
    if (g === G.GRASS || g === G.FOREST) {
      speck(g === G.GRASS ? 'rgba(20,60,20,.35)' : 'rgba(10,40,15,.4)', 3, 30);
      if (h1 < .55) tuft(sx + h2 * tw * .8, sy + th * (.35 + h3 * .5), g === G.GRASS ? 'rgba(140,200,90,.75)' : 'rgba(110,170,80,.7)', (7 + h4 * 5) * z);
      if (h1 < .3) tuft(sx + (4 + h3 * 20) * z, sy + th * (.6 + h4 * .3), 'rgba(120,180,80,.6)', (6 + h2 * 4) * z);
      if (h4 < .09) flower(sx + tw * (.25 + h2 * .5), sy + th * (.3 + h3 * .4), ['#ff8fb8', '#fff27a', '#c9a6ff'][Math.floor(h2 * 3)]);
    } else if (g === G.PATH) {
      speck('rgba(90,70,40,.55)', 4, 40);
      speck('rgba(210,180,130,.5)', 2, 50);
      c.fillStyle = 'rgba(120,95,55,.6)';
      c.fillRect(sx + h2 * tw * .7, sy + h3 * th * .7, 4 * z, 3 * z);
      c.fillRect(sx + h4 * tw * .6, sy + (4 + h2 * 14) * z, 3 * z, 3 * z);
    } else if (g === G.DIRT) {
      speck('rgba(60,45,20,.45)', 3, 60);
      c.fillStyle = 'rgba(50,38,16,.5)';
      c.beginPath(); c.ellipse(sx + tw * (.3 + h2 * .4), sy + th * (.4 + h3 * .3), 5 * z, 3 * z, 0, 0, 7); c.fill();
      if (h1 < .4) tuft(sx + h2 * tw, sy + th * .7, 'rgba(150,160,80,.55)', 6 * z);
    } else if (g === G.STONE || g === G.CRYPT) {
      speck('rgba(0,0,0,.25)', 2, 70);
      crack(sx + 6 * z, sy + 6 * z, 'rgba(0,0,0,.3)');
      if (h1 < .35) crack(sx + tw * .5, sy + th * .4, 'rgba(0,0,0,.22)');
      if (g === G.CRYPT && h4 < .2) { c.fillStyle = 'rgba(179,107,255,.4)'; c.fillRect(sx + h2 * tw, sy + h3 * th, 3 * z, 3 * z); }
    } else if (g === G.DEEPSTONE) {
      crack(sx + 8 * z, sy + 8 * z, 'rgba(0,0,0,.35)');
      c.fillStyle = `rgba(255,255,255,${.3 + .25 * Math.sin(this.t * 2 + tx * 3 + ty)})`;
      c.fillRect(sx + tw * .6, sy + th * .5, 3 * z, 3 * z);
      speck('rgba(0,0,0,.3)', 2, 80);
    } else if (g === G.DARKFOREST) {
      speck('rgba(0,0,0,.35)', 3, 90);
      if (h1 < .5) tuft(sx + h2 * tw, sy + th * (.4 + h3 * .4), 'rgba(90,140,80,.6)', 7 * z);
      if (h4 < .22) { c.fillStyle = 'rgba(179,107,255,.55)'; c.fillRect(sx + h2 * tw, sy + h3 * th, 3 * z, 3 * z); }
    } else if (g === G.WATER) {
      c.fillStyle = 'rgba(10,50,80,.35)'; c.fillRect(sx, sy + th * .55, tw + 1, th * .45);
      c.fillStyle = 'rgba(200,240,255,.25)';
      c.fillRect(sx + (6 + Math.sin(this.t * 1.5 + tx + ty) * 5) * z, sy + 10 * z, 16 * z, 2.5 * z);
      c.fillRect(sx + (14 - Math.sin(this.t * 1.2 + tx * 2) * 5) * z, sy + 20 * z, 12 * z, 2 * z);
    } else if (g === G.SNOW) {
      speck('rgba(160,190,220,.5)', 3, 100);
      if (h1 < .3) { c.fillStyle = 'rgba(140,170,205,.35)'; c.fillRect(sx + h2 * tw * .6, sy + h3 * th * .6, 10 * z, 6 * z); }
      if (h4 < .18) { c.fillStyle = `rgba(255,255,255,${.5 + .4 * Math.sin(this.t * 2 + tx + ty * 2)})`; c.fillRect(sx + h2 * tw, sy + h3 * th, 3 * z, 3 * z); }
      if (h1 > .7) tuft(sx + h2 * tw, sy + th * .6, 'rgba(120,150,130,.5)', 5 * z);
    } else if (g === G.MARSH) {
      speck('rgba(20,40,20,.4)', 3, 110);
      c.strokeStyle = 'rgba(110,150,90,.8)'; c.lineWidth = 1.6 * z; c.beginPath();
      const rx = sx + h2 * tw * .7;
      c.moveTo(rx, sy + th * .8); c.lineTo(rx, sy + th * .35);
      c.moveTo(rx + 6 * z, sy + th * .85); c.lineTo(rx + 6 * z, sy + th * .45); c.stroke();
      if (h4 < .25) { c.fillStyle = 'rgba(190,220,200,.5)'; c.beginPath(); c.arc(sx + h3 * tw, sy + th * (.3 + h2 * .4), 2.5 * z, 0, 7); c.fill(); }
      if (h1 < .2) flower(sx + tw * .5, sy + th * .6, '#c9a6ff');
    }
  },
  at(x, y, f) { const c = this.c, [sx, sy] = this.toS(x, y); c.save(); c.translate(sx, sy); c.scale(this.zoom, this.zoom); f(); c.restore(); },
  label(txt, y, color, size = 12) {
    const c = this.c; c.font = `700 ${size}px "Alegreya Sans", system-ui`; c.textAlign = 'center';
    c.lineWidth = 3; c.strokeStyle = 'rgba(0,0,0,.7)'; c.strokeText(txt, 0, y); c.fillStyle = color; c.fillText(txt, 0, y);
  },
  bar(y, pct, w, color) {
    const c = this.c; c.fillStyle = 'rgba(0,0,0,.65)'; c.fillRect(-w / 2 - 1, y - 1, w + 2, 8);
    c.fillStyle = color; c.fillRect(-w / 2, y, w * Math.max(0, pct), 6);
  },
  // Nom affiché d'un bot : les bots hostiles montrent leur niveau
  // (« RôdeurSombre · niv. 15 »), les bots neutres juste leur nom.
  botDisplayName(b) { return b.job === 'hostile' ? `${b.name} · ${t('mob_level', { lvl: b.lvl })}` : b.name; },
  character(ch) {
    const a = ch.ref, c = this.c;
    this.at(a.x, a.y, () => {
      drawCharacter(c, { gear: ch.gear, cosmetics: ch.cos, t: this.t + a.speed, walk: a.walk, moving: a.moving, swing: a.swing, dir: a.dir, hurt: ch.me ? Game.hurtFlash : 0, tool: ch.me ? Game.lastTool : undefined });
      this.label(ch.name, -88, ch.me ? '#ffe9a6' : '#d5e4ff');
      if (ch.me && Game.state.hp < Game.maxHp()) this.bar(-84, Game.state.hp / Game.maxHp(), 40, '#55d66b');
      // Duel contre un bot : sa barre de vie s'affiche au-dessus de son nom.
      if (a.duel && a.duelHp != null && a.duelMax > 0) this.bar(-102, a.duelHp / a.duelMax, 44, '#e5483d');
      if (a.say) {
        c.font = '600 12px "Alegreya Sans", system-ui'; const bw = c.measureText(a.say).width + 16;
        c.fillStyle = '#fffdf2'; c.beginPath(); c.roundRect(-bw / 2, -126, bw, 23, 9); c.fill();
        c.fillStyle = '#2b2118'; c.textAlign = 'center'; c.fillText(a.say, 0, -110);
      }
    });
  },
  npc(n) {
    this.at(n.x, n.y, () => {
      drawCharacter(this.c, { shirt: n.color, t: this.t, dir: -1, npc: n.id });
      this.label(npcName(n), -76, '#ffd257');
      this.label(n.id === 'elder' ? '!' : n.id === 'merchant' ? '$' : '?', -96 + Math.sin(this.t * 3) * 4, '#ffd257', 26);
    });
  },
  node(n) {
    const c = this.c, d = n.def, act = Game.action;
    this.at(n.x, n.y, () => {
      c.fillStyle = 'rgba(0,0,0,.25)'; c.beginPath(); c.ellipse(0, 4, 24, 9, 0, 0, 7); c.fill();
      const circ = (x, y, r, f) => { c.fillStyle = f; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
      // Canopée en grappes + touches carrées : silhouette pixel art.
      const blob = (cx, cy, r, col, hi) => {
        circ(cx, cy, r, col);
        c.fillStyle = hi;
        c.fillRect(cx - r * .55, cy - r * .6, 5, 5); c.fillRect(cx + r * .1, cy - r * .75, 4, 4); c.fillRect(cx - r * .2, cy + r * .3, 4, 4);
      };
      if (d.kind === 'tree') {
        c.fillStyle = '#5d3d20';
        if (!n.alive) { c.fillRect(-8, -12, 16, 16); c.fillStyle = '#c99a62'; c.beginPath(); c.ellipse(0, -12, 8, 4, 0, 0, 7); c.fill(); }
        else {
          c.fillRect(-6, -34, 12, 38);
          c.fillStyle = '#7a5230'; c.fillRect(-6, -34, 3, 38);
          const sw = Math.sin(this.t * 1.3 + n.seed * 9) * 2;
          if (n.type === 'frostwood') {
            // Pin givré : 3 étages en escalier, pointes enneigées.
            for (let i = 0; i < 3; i++) {
              const ww = 52 - i * 14, yy = -96 + i * 24;
              c.fillStyle = '#4e6e5e'; c.fillRect(sw - ww / 2, yy, ww, 26);
              c.fillStyle = '#eaf6ff'; c.fillRect(sw - ww / 2, yy, ww, 5);
              c.fillStyle = '#6b8f7a'; c.fillRect(sw - ww / 2, yy + 5, 4, 18);
            }
            c.fillStyle = '#4e6e5e'; c.fillRect(sw - 3, -106, 6, 12);
            c.fillStyle = '#eaf6ff'; c.fillRect(sw - 3, -106, 6, 4);
            circ(sw + 8, -60, 2.5, '#fff');
          } else if (n.type === 'mistwood') {
            // Saule brumeux : tronc haut, branches retombantes.
            c.fillRect(-5, -58, 10, 62);
            blob(sw - 14, -72, 18, '#5d7a4e', '#7a9a6a'); blob(sw + 14, -74, 18, '#5d7a4e', '#7a9a6a'); blob(sw, -88, 20, '#6b8a58', '#8aa87a');
            c.strokeStyle = '#6b8a58'; c.lineWidth = 2.5;
            for (let i = -2; i <= 2; i++) {
              c.beginPath(); c.moveTo(sw + i * 11, -72); c.lineTo(sw + i * 12, -34 - Math.abs(i) * 5); c.stroke();
              circ(sw + i * 12, -40 - Math.abs(i) * 5, 2.5, '#7a9a6a');
            }
            c.fillStyle = 'rgba(200,215,230,.35)'; c.fillRect(sw - 20, -30, 8, 4); c.fillRect(sw + 12, -22, 10, 4);
          } else if (n.type === 'magic') {
            blob(sw - 18, -48, 24, '#6a4fd0', '#9a7fe0'); blob(sw + 19, -51, 24, '#6a4fd0', '#9a7fe0'); blob(sw, -74, 29, '#7b5fe0', '#b39df5');
            for (let i = 0; i < 4; i++) circ(sw + Math.sin(this.t + i * 2) * 30, -60 + Math.cos(this.t * 1.3 + i * 3) * 28, 2.6, '#e9ddff');
            c.fillStyle = '#e9ddff'; c.fillRect(sw - 2, -84, 4, 4);
          } else if (n.type === 'darkwood') {
            blob(sw - 16, -50, 22, '#2e2140', '#5a3d7a'); blob(sw + 17, -52, 22, '#2e2140', '#5a3d7a'); blob(sw, -76, 26, '#3d2b52', '#6a4a8a');
            c.fillStyle = '#b36bff'; c.fillRect(sw - 12, -62, 3, 3); c.fillRect(sw + 9, -70, 3, 3); c.fillRect(sw + 2, -48, 3, 3);
            c.strokeStyle = '#1c1428'; c.lineWidth = 2; c.beginPath(); c.moveTo(sw - 20, -40); c.lineTo(sw - 28, -28); c.stroke();
          } else if (n.type === 'oak') {
            blob(sw - 20, -50, 25, '#6f8f2e', '#a3a832'); blob(sw + 20, -52, 25, '#6f8f2e', '#a3a832'); blob(sw, -76, 30, '#7fae3f', '#b8c44a');
            c.fillStyle = '#8a6a2f'; c.fillRect(sw - 16, -38, 4, 4); c.fillRect(sw + 12, -44, 4, 4); c.fillRect(sw + 2, -60, 4, 4);
          } else if (n.type === 'appletree') {
            // Pommier : canopée verte + pommes rouges.
            blob(sw - 18, -48, 24, '#2f7030', '#5cb85c'); blob(sw + 19, -51, 24, '#2f7030', '#5cb85c'); blob(sw, -74, 29, '#3f8f3a', '#6fbf5a');
            circ(sw - 12, -58, 3.5, '#e0453a'); circ(sw + 10, -66, 3.5, '#e0453a'); circ(sw + 2, -44, 3.5, '#e0453a'); circ(sw - 20, -40, 3, '#e0453a');
          } else {
            blob(sw - 18, -48, 24, '#2f7030', '#5cb85c'); blob(sw + 19, -51, 24, '#2f7030', '#5cb85c'); blob(sw, -74, 29, '#3f8f3a', '#6fbf5a');
          }
        }
      } else if (d.kind === 'spot') {
        // Point de pêche : rides sur l'eau + bouchon qui flotte.
        c.strokeStyle = 'rgba(200,240,255,.55)'; c.lineWidth = 2;
        const rip = (r, a) => { c.beginPath(); c.arc(0, 2, r, a, a + 2.4); c.stroke(); };
        rip(10 + Math.sin(this.t * 2 + n.seed * 9) * 2, this.t * .8);
        rip(18 + Math.cos(this.t * 1.6 + n.seed * 7) * 2, this.t * .8 + 2);
        if (!n.alive) return;
        const bob = Math.sin(this.t * 2.5 + n.seed * 9) * 2;
        c.fillStyle = '#ff5d5d'; c.beginPath(); c.arc(0, -6 - bob, 4, 0, 7); c.fill();
        c.fillStyle = '#fff'; c.fillRect(-1, -12 - bob, 2, 3);
      } else {
        c.fillStyle = n.alive ? '#5e6066' : '#4a4b4f';
        c.beginPath(); [[-25, 6], [-21, -18], [-5, -34], [15, -29], [26, -8], [23, 7]].forEach(p => c.lineTo(...p)); c.fill();
        c.fillStyle = 'rgba(255,255,255,.12)'; c.beginPath(); [[-21, -18], [-5, -34], [2, -30], [-8, -14]].forEach(p => c.lineTo(...p)); c.fill();
        if (!n.alive) return;
        // Filon : éclats et veines visibles, en losanges.
        const vein = (x, y, s, col) => {
          c.save(); c.translate(x, y); c.rotate(.78); c.fillStyle = col; c.fillRect(-s / 2, -s / 2, s, s); c.restore();
        };
        vein(-10, -12, 7, d.color); vein(7, -20, 8, d.color); vein(13, -1, 5, d.color); vein(-3, 0, 4, d.color);
        c.fillStyle = '#fff';
        c.fillRect(9 - 1, -23 - 1, 2, 2);
        if (Math.sin(this.t * 3 + n.seed * 9) > .6) { c.fillStyle = `rgba(255,255,255,.8)`; c.fillRect(-12, -22, 3, 3); }
      }
      const top = d.kind === 'tree' ? -112 : -46;
      if (Game.level(d.skill) < d.lvl) this.label(t('node_level', { n: d.lvl }), top, '#ff9a8d', 12);
      if (act && act.t === n && act.time > 0) this.bar(top + 6, act.time / d.time, 44, SKILLS[d.skill].color);
    });
  },
  mob(m) {
    const c = this.c, s = m.def.size, t = this.t + m.home.x;
    this.at(m.x, m.y, () => {
      c.fillStyle = 'rgba(0,0,0,.28)'; c.beginPath(); c.ellipse(0, 3, 21 * s, 8 * s, 0, 0, 7); c.fill();
      c.save(); c.scale(s * m.dir, s);
      if (m.flash > 0) c.filter = 'brightness(1.8)';
      const circ = (x, y, r, f) => { c.fillStyle = f; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
      const poly = (f, pts) => { c.fillStyle = f; c.beginPath(); pts.forEach(p => c.lineTo(...p)); c.fill(); };
      const lunge = m.swing * 9; c.translate(lunge, 0);
      if (m.type === 'slime') {
        const q = Math.sin(t * 4) * 3;
        c.fillStyle = '#6fd66a'; c.beginPath(); c.ellipse(0, -15 - q / 2, 22 - q, 19 + q, 0, 0, 7); c.fill();
        circ(-9, -26, 5, 'rgba(255,255,255,.4)'); circ(2, -17, 3, '#12300f'); circ(13, -17, 3, '#12300f');
      } else if (m.type === 'wolf' || m.type === 'shadow') {
        const dark = m.type === 'shadow', fur = dark ? '#3a3348' : '#5b5f68', fur2 = dark ? '#4a4260' : '#767c88', eye = dark ? '#b36bff' : '#ffcf33';
        const l = m.moving ? Math.sin(m.walk) * 4 : 0;
        c.fillStyle = fur; [-17, -7, 7, 16].forEach((x, i) => c.fillRect(x + (i % 2 ? l : -l), -13, 6, 16));
        c.fillStyle = fur2; c.beginPath(); c.ellipse(0, -21, 27, 14, 0, 0, 7); c.fill();
        poly(fur, [[-24, -25], [-42, -36], [-24, -15]]);
        circ(25, -33, 15, fur2); poly(fur2, [[33, -35], [50, -26], [32, -21]]);
        poly(fur, [[15, -42], [18, -57], [26, -46]]); poly(fur, [[27, -46], [36, -57], [38, -40]]);
        circ(31, -36, 2.8, eye);
      } else if (m.type === 'frostwolf') {
        // Loup de givre : fourrure blanc-bleu, yeux cyan, étincelles de neige.
        const l = m.moving ? Math.sin(m.walk) * 4 : 0;
        c.fillStyle = '#a8c8d8'; [-17, -7, 7, 16].forEach((x, i) => c.fillRect(x + (i % 2 ? l : -l), -13, 6, 16));
        c.fillStyle = '#d6ecf5'; c.beginPath(); c.ellipse(0, -21, 27, 14, 0, 0, 7); c.fill();
        poly('#a8c8d8', [[-24, -25], [-42, -36], [-24, -15]]);
        circ(25, -33, 15, '#d6ecf5'); poly('#d6ecf5', [[33, -35], [50, -26], [32, -21]]);
        poly('#a8c8d8', [[15, -42], [18, -57], [26, -46]]); poly('#a8c8d8', [[27, -46], [36, -57], [38, -40]]);
        circ(31, -36, 2.8, '#4fd1ff');
        c.fillStyle = '#fff'; c.fillRect(-14, -30, 3, 3); c.fillRect(4, -36, 3, 3); c.fillRect(16, -14, 2, 2);
      } else if (m.type === 'yeti') {
        // Yéti des cimes : grosse fourrure blanche, bras longs, visage bleu.
        const l = m.moving ? Math.sin(m.walk) * 3 : 0;
        c.fillStyle = '#e8f2f6'; c.beginPath(); c.ellipse(0, -26, 26, 28, 0, 0, 7); c.fill();
        c.fillStyle = '#d3e5ec'; c.fillRect(-34, -40 + l, 9, 26); c.fillRect(25, -40 - l, 9, 26);
        c.fillStyle = '#c9dde6'; c.beginPath(); c.ellipse(0, -14, 16, 12, 0, 0, 7); c.fill();
        circ(0, -52, 16, '#e8f2f6');
        c.fillStyle = '#7ab8d9'; c.beginPath(); c.ellipse(0, -50, 11, 9, 0, 0, 7); c.fill();
        circ(-4, -52, 2.4, '#12300f'); circ(5, -52, 2.4, '#12300f');
        poly('#f4e6c1', [[-8, -66], [-5, -76], [-1, -65]]); poly('#f4e6c1', [[2, -65], [6, -76], [9, -66]]);
        c.fillStyle = '#b8d2de'; c.fillRect(-12, -4, 9, 6); c.fillRect(4, -4, 9, 6);
      } else if (m.type === 'wisp') {
        // Feu follet ancien : orbe flottant, visage spectral, flammèches.
        const bob = Math.sin(t * 2.5) * 5;
        c.translate(0, bob);
        circ(0, -30, 22, 'rgba(179,107,255,.25)'); circ(0, -30, 15, 'rgba(140,220,160,.4)');
        circ(0, -30, 11, '#c9f2c9');
        circ(-4, -32, 2.4, '#1a2b1a'); circ(4, -32, 2.4, '#1a2b1a');
        c.strokeStyle = '#1a2b1a'; c.lineWidth = 1.5; c.beginPath(); c.arc(0, -27, 3, .2, Math.PI - .2); c.stroke();
        poly('#8fe3a0', [[-8, -18], [-14, -6], [-4, -12]]); poly('#b36bff', [[6, -18], [12, -4], [2, -12]]);
        circ(Math.sin(t * 3) * 18, -44, 2.5, '#e4c6ff'); circ(Math.cos(t * 2.2) * 16, -20, 2, '#b9ffb0');
      } else if (m.type === 'hydra') {
        // Hydre des brumes : corps écailleux, trois têtes serpentines.
        c.fillStyle = '#3d6b4a'; c.beginPath(); c.ellipse(0, -18, 30, 18, 0, 0, 7); c.fill();
        c.fillStyle = '#5a8a5a'; c.beginPath(); c.ellipse(-6, -24, 18, 10, 0, 0, 7); c.fill();
        const head = (bx, by, hx, hy) => {
          c.strokeStyle = '#3d6b4a'; c.lineWidth = 7; c.beginPath(); c.moveTo(bx, by); c.quadraticCurveTo(bx + 6, by - 22, hx, hy); c.stroke();
          circ(hx, hy, 9, '#4a7a52'); circ(hx + 3, hy - 2, 2.2, '#ffe14d'); circ(hx + 6, hy + 2, 2.2, '#ffe14d');
          poly('#fff', [[hx - 4, hy + 6], [hx - 1, hy + 10], [hx + 2, hy + 6]]);
        };
        const w = Math.sin(t * 2) * 4;
        head(-14, -30, -22 + w, -58); head(0, -32, 2, -64 - w); head(14, -30, 24 - w, -56);
        c.fillStyle = '#2c4a26'; c.fillRect(-24, -12, 6, 12); c.fillRect(-6, -8, 6, 12); c.fillRect(12, -10, 6, 12);
        c.fillStyle = 'rgba(190,220,200,.5)'; c.fillRect(-16, -30, 3, 3); c.fillRect(8, -26, 3, 3);
      } else if (m.type === 'frostking') {
        // Le Roi des Glaces : boss — robe de glace, couronne d'or, sceptre de cristal.
        c.fillStyle = '#7ab8d9'; c.beginPath(); [[-26, 0], [-16, -78], [16, -78], [26, 0]].forEach(p => c.lineTo(...p)); c.fill();
        c.fillStyle = '#bcd9e8'; c.beginPath(); [[-16, -78], [-10, -40], [10, -40], [16, -78]].forEach(p => c.lineTo(...p)); c.fill();
        c.fillStyle = '#d6ecf5'; c.fillRect(-26, -6, 52, 6);
        circ(0, -88, 15, '#d6ecf5');
        circ(-5, -90, 2.6, '#4fd1ff'); circ(5, -90, 2.6, '#4fd1ff');
        c.strokeStyle = '#7ab8d9'; c.lineWidth = 2; c.beginPath(); c.moveTo(-8, -82); c.lineTo(8, -82); c.stroke();
        c.fillStyle = '#ffd257';
        c.beginPath(); c.moveTo(-13, -98); [[-13, -116], [-6, -106], [0, -119], [6, -106], [13, -116], [13, -98]].forEach(p => c.lineTo(...p)); c.fill();
        c.fillStyle = '#8fe3ff'; c.fillRect(-2, -110, 4, 4);
        c.strokeStyle = '#5a7a8a'; c.lineWidth = 3; c.beginPath(); c.moveTo(24, -10); c.lineTo(24, -70); c.stroke();
        poly('#8fe3ff', [[24, -78], [30, -70], [24, -62], [18, -70]]);
        circ(24, -70, 3, '#fff');
        c.fillStyle = `rgba(143,227,255,${.4 + .3 * Math.sin(t * 3)})`; c.fillRect(-30, -50, 4, 4); c.fillRect(28, -40, 3, 3);
      } else if (m.type === 'skeleton') {
        c.fillStyle = '#e8e2cf'; c.fillRect(-8, -18, 5, 21); c.fillRect(3, -18, 5, 21);
        for (let i = 0; i < 3; i++) c.fillRect(-12, -40 + i * 8, 24, 5);
        c.fillRect(-2.5, -42, 5, 26); circ(0, -55, 15, '#e8e2cf');
        circ(0, -56, 3.6, '#e0453a'); circ(9, -56, 3.6, '#e0453a');
        poly('#8d98a3', [[15, -30], [19, -72], [25, -30]]);
      } else if (m.type === 'treant') {
        const sw = Math.sin(t * 1.5) * 2;
        c.fillStyle = '#4a2f1c'; c.fillRect(-7, -46, 14, 50);
        circ(sw - 16, -58, 20, '#2c4a26'); circ(sw + 16, -60, 20, '#2c4a26'); circ(sw, -80, 24, '#35592c');
        circ(sw - 8, -62, 3, '#b36bff'); circ(sw + 8, -62, 3, '#b36bff');
      } else if (m.type === 'bat') {
        const flap = Math.sin(t * 10) * 10;
        poly('#2b2440', [[-8, -30], [-38, -44 - flap], [-20, -14]]);
        poly('#2b2440', [[8, -30], [38, -44 - flap], [20, -14]]);
        c.fillStyle = '#3a3348'; c.beginPath(); c.ellipse(0, -24, 12, 10, 0, 0, 7); c.fill();
        poly('#3a3348', [[-8, -34], [-6, -44], [-2, -34]]); poly('#3a3348', [[2, -34], [6, -44], [8, -34]]);
        circ(-4, -26, 2, '#ff5d5d'); circ(4, -26, 2, '#ff5d5d');
      } else if (m.type === 'golem') {
        c.fillStyle = '#5c5346'; c.fillRect(-26, -20, 10, 22); c.fillRect(16, -20, 10, 22);
        c.fillStyle = '#6d6a63'; c.beginPath(); c.ellipse(0, -26, 24, 26, 0, 0, 7); c.fill();
        circ(-12, -40, 8, '#8a867c'); circ(10, -46, 9, '#8a867c'); circ(14, -14, 6, '#5c5346');
        circ(-6, -34, 3, '#ffb02e'); circ(6, -34, 3, '#ffb02e');
      } else if (m.type === 'diamondgolem') {
        // Golem de diamant (v4.7, niveau 3) : comme le golem de pierre,
        // mais en cristal bleu, avec des eclats de diamant.
        c.fillStyle = '#5a7a8a'; c.fillRect(-26, -20, 10, 22); c.fillRect(16, -20, 10, 22);
        c.fillStyle = '#8fe3ff'; c.beginPath(); c.ellipse(0, -26, 24, 26, 0, 0, 7); c.fill();
        circ(-12, -40, 8, '#d6f2ff'); circ(10, -46, 9, '#d6f2ff'); circ(14, -14, 6, '#5a7a8a');
        circ(-6, -34, 3, '#e0453a'); circ(6, -34, 3, '#e0453a');
        c.fillStyle = `rgba(255,255,255,${.5 + .4 * Math.sin(t * 3)})`; c.fillRect(-16, -48, 3, 3); c.fillRect(12, -30, 3, 3);
      } else if (m.type === 'wraith') {
        c.globalAlpha = .85;
        c.fillStyle = '#cfd4e6'; c.beginPath(); c.ellipse(0, -40, 20, 34, 0, 0, 7); c.fill();
        poly('#cfd4e6', [[-18, -52], [0, -88], [18, -52]]);
        c.fillStyle = '#1a1a26'; c.beginPath(); c.ellipse(0, -62, 11, 12, 0, 0, 7); c.fill();
        circ(-4, -64, 2.6, '#b36bff'); circ(4, -64, 2.6, '#b36bff');
        c.globalAlpha = 1;
      } else if (m.type === 'dragon') {
        const f = Math.sin(t * 3) * 9;
        poly('#721008', [[-10, -55], [-78, -112 + f], [-70, -48], [-42, -50], [-30, -28]]);
        poly('#a3231a', [[-28, -28], [-75, -2], [-20, -8]]);
        c.fillStyle = '#c5352a'; c.beginPath(); c.ellipse(0, -32, 42, 32, 0, 0, 7); c.fill();
        c.fillStyle = '#f2b45f'; c.beginPath(); c.ellipse(12, -22, 25, 19, 0, 0, 7); c.fill();
        c.fillStyle = '#a3231a'; c.fillRect(-22, -12, 17, 17); c.fillRect(14, -12, 17, 17);
        circ(38, -74, 27, '#c5352a'); poly('#c5352a', [[50, -82], [84, -64], [50, -50]]);
        poly('#f4e6c1', [[23, -94], [14, -124], [38, -99]]); poly('#f4e6c1', [[44, -99], [61, -125], [59, -91]]);
        circ(48, -80, 5.5, '#ffe14d');
        poly('#8d1710', [[4, -52], [55, -125 - f], [50, -82], [30, -44]]);
      } else if (m.type === 'brasier') {
        // Brasier, Seigneur des Flammes : boss de feu — boule de feu,
        // cornes de braise, yeux jaunes.
        const f = Math.sin(t * 5) * 6;
        c.fillStyle = '#c22e0e'; c.beginPath(); c.ellipse(0, -32, 40, 34, 0, 0, 7); c.fill();
        c.fillStyle = '#ff6a1a'; c.beginPath(); c.ellipse(0, -36, 30, 26, 0, 0, 7); c.fill();
        c.fillStyle = '#ffb02e'; c.beginPath(); c.ellipse(0, -30, 18, 16, 0, 0, 7); c.fill();
        poly('#ff3b1a', [[-18, -58], [-26, -88 - f], [-8, -64]]);
        poly('#ff3b1a', [[18, -58], [26, -88 - f], [8, -64]]);
        poly('#ffb02e', [[-6, -60], [0, -84 - f], [6, -60]]);
        circ(-10, -40, 4.5, '#ffe14d'); circ(10, -40, 4.5, '#ffe14d');
        c.fillStyle = '#1a1a26'; c.fillRect(-14, -24, 28, 4);
      } else if (m.type === 'goliath') {
        // Goliath de Granit : boss de pierre — bloc massif, fissures,
        // yeux orange.
        c.fillStyle = '#4a4640'; c.fillRect(-30, -22, 12, 24); c.fillRect(18, -22, 12, 24);
        c.fillStyle = '#6d6a63'; c.beginPath(); c.ellipse(0, -34, 34, 38, 0, 0, 7); c.fill();
        circ(-18, -52, 11, '#8a867c'); circ(16, -60, 12, '#8a867c'); circ(20, -18, 8, '#4a4640');
        c.strokeStyle = '#3a3833'; c.lineWidth = 3; c.beginPath(); c.moveTo(-8, -58); c.lineTo(2, -40); c.lineTo(-4, -22); c.stroke();
        circ(-9, -44, 4, '#ffb02e'); circ(9, -44, 4, '#ffb02e');
      } else if (m.type === 'nemesis') {
        // Némésis, Dévoreur d'Âmes : boss des ténèbres — spectre noir
        // et violet, yeux violets, aura d'âmes.
        c.globalAlpha = .9;
        c.fillStyle = '#241a33'; c.beginPath(); c.ellipse(0, -44, 24, 40, 0, 0, 7); c.fill();
        poly('#241a33', [[-22, -56], [0, -100], [22, -56]]);
        c.fillStyle = '#0d0a14'; c.beginPath(); c.ellipse(0, -70, 13, 14, 0, 0, 7); c.fill();
        circ(-5, -72, 3, '#b36bff'); circ(5, -72, 3, '#b36bff');
        c.fillStyle = `rgba(179,107,255,${.35 + .25 * Math.sin(t * 3)})`;
        c.fillRect(-34, -60, 4, 4); c.fillRect(30, -50, 3, 3); c.fillRect(-28, -30, 3, 3);
        c.globalAlpha = 1;
      } else {
        c.fillStyle = '#8a7a5a'; c.beginPath(); c.ellipse(0, -18, 20, 16, 0, 0, 7); c.fill();
        circ(8, -22, 3, '#1a1a26');
      }
      c.restore();
      // Enrage : anneau rouge autour du boss, nom et barre de vie rouges.
      if (m.enraged) { c.strokeStyle = '#ff3b1a'; c.lineWidth = 3; c.beginPath(); c.arc(0, -40 * s, 48 * s, 0, 7); c.stroke(); }
      const top = ({ slime: -48, wolf: -68, shadow: -68, frostwolf: -68, skeleton: -88, treant: -100, bat: -58, golem: -92, diamondgolem: -92, wraith: -110, dragon: -122, yeti: -104, wisp: -72, hydra: -118, frostking: -140, brasier: -120, goliath: -150, nemesis: -140 }[m.type] || -70) * s;
      this.label(`${mobName(m.type)} · ${I18N.t('mob_level', { lvl: m.def.lvl })}`, top - 8, m.enraged ? '#ff3b1a' : (m.def.lvl > Game.level('combat') + 2 ? '#ff7b6e' : '#fff'));
      if (m.hp < m.def.hp || m.def.boss) this.bar(top, m.hp / m.def.hp, 46 * s, m.enraged ? '#ff3b1a' : '#e5483d');
    });
  },
  prop(p) {
    const c = this.c;
    this.at(p.x, p.y, () => {
      const circ = (x, y, r, f) => { c.fillStyle = f; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
      switch (p.type) {
        case 'house':
          c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(-58, -8, 128, 22);
          c.fillStyle = '#e4d5b0'; c.fillRect(-58, -78, 116, 86);
          c.fillStyle = '#6b4a2b'; c.fillRect(-58, -78, 7, 86); c.fillRect(51, -78, 7, 86); c.fillRect(-14, -38, 28, 46);
          c.fillStyle = '#ffd98a'; c.fillRect(-42, -55, 20, 20); c.fillRect(22, -55, 20, 20);
          c.fillStyle = p.color; c.beginPath(); [[-76, -68], [-38, -148], [38, -148], [76, -68]].forEach(q => c.lineTo(...q)); c.fill();
          c.fillStyle = 'rgba(0,0,0,.18)'; c.fillRect(-76, -76, 152, 9); break;
        case 'anvil':
          circ(0, -12, 44, `rgba(255,140,40,${.16 + .06 * Math.sin(this.t * 4)})`);
          c.fillStyle = '#5d3d20'; c.fillRect(-14, -14, 28, 20);
          c.fillStyle = '#3d434a'; c.fillRect(-12, -30, 24, 16); c.fillRect(-27, -42, 54, 15);
          this.label(t('prop_forge'), -60, '#ffb02e', 14); break;
        case 'campfire': {
          // Feu de camp (v4.6) : cercle de pierres, bûches croisées, flammes
          // animées + halo. Même gabarit que l'enclume (label au-dessus).
          circ(0, -12, 40, `rgba(255,140,40,${.14 + .06 * Math.sin(this.t * 5)})`);
          c.fillStyle = 'rgba(0,0,0,.25)'; c.beginPath(); c.ellipse(0, 2, 32, 11, 0, 0, 7); c.fill();
          for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2; circ(Math.cos(a) * 25, -3 + Math.sin(a) * 6, 5, '#8a8a8a'); }
          c.fillStyle = '#5d3d20'; c.fillRect(-16, -12, 32, 5); c.fillRect(-16, -7, 32, 5);
          c.fillStyle = '#7a5230'; c.fillRect(-16, -12, 32, 2); c.fillRect(-16, -7, 32, 2);
          const fl = Math.sin(this.t * 6) * 3;
          c.fillStyle = '#ff7a1a'; c.beginPath(); c.moveTo(-13, -10); c.lineTo(0, -34 - fl); c.lineTo(13, -10); c.fill();
          c.fillStyle = '#ffd257'; c.beginPath(); c.moveTo(-7, -10); c.lineTo(0, -26 - fl); c.lineTo(7, -10); c.fill();
          this.label(t('prop_campfire'), -60, '#ffb02e', 14); break;
        }
        case 'fountain':
          c.fillStyle = '#9b968c'; c.beginPath(); c.ellipse(0, -5, 36, 21, 0, 0, 7); c.fill();
          c.fillStyle = '#4fa3c7'; c.beginPath(); c.ellipse(0, -9, 28, 15, 0, 0, 7); c.fill();
          for (let i = 0; i < 7; i++) { const k = (this.t * .8 + i / 7) % 1; circ(Math.sin(i * 2.4) * 20 * k, -12 - Math.sin(k * 3.14) * 46, 3, 'rgba(215,245,255,.9)'); }
          break;
        case 'wall':
          c.fillStyle = '#4b4552'; c.fillRect(-20, -52, 40, 66); c.fillStyle = '#655d6e'; c.fillRect(-20, -64, 40, 18);
          c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(-20, -22, 40, 3); break;
        case 'fence': {
          // Clôture en bois pixel art : poteau central + traverses.
          // o = 'h' (horizontale), 'v' (verticale), 'c' (coin : les deux).
          const seg = () => {
            c.fillStyle = '#7a5c33'; c.fillRect(-20, -18, 40, 4); c.fillRect(-20, -9, 40, 4);
            c.fillStyle = '#9a7c4f'; c.fillRect(-20, -18, 40, 2); c.fillRect(-20, -9, 40, 2);
            c.fillStyle = '#6b4a2b'; c.fillRect(-3, -26, 6, 26);
            c.fillStyle = '#8a6a3f'; c.fillRect(-3, -26, 6, 4);
          };
          c.fillStyle = 'rgba(0,0,0,.2)'; c.beginPath(); c.ellipse(0, 2, 10, 4, 0, 0, 7); c.fill();
          if (p.o === 'v') { c.save(); c.rotate(Math.PI / 2); seg(); c.restore(); }
          else if (p.o === 'c') { seg(); c.save(); c.rotate(Math.PI / 2); seg(); c.restore(); }
          else seg();
          break;
        }
        case 'animal': {
          // Animaux décoratifs d'enclos : petites silhouettes pixel art,
          // animées sur place (aucune mécanique : pas d'interaction).
          const ph = this.t * 1.6 + p.seed * 12, bob = Math.sin(ph) * 1.5;
          c.fillStyle = 'rgba(0,0,0,.22)'; c.beginPath(); c.ellipse(0, 2, 14, 5, 0, 0, 7); c.fill();
          c.save(); c.translate(0, -bob);
          if (p.kind === 'cow') {
            c.fillStyle = '#f2ead8'; c.fillRect(-16, -16, 32, 14);
            c.fillStyle = '#8a6a4f'; c.fillRect(-12, -16, 9, 6); c.fillRect(4, -12, 8, 6);
            c.fillStyle = '#f2ead8'; c.fillRect(12, -24, 12, 12);
            c.fillStyle = '#e8c9a0'; c.fillRect(20, -16, 6, 7);
            c.fillStyle = '#3a2a1a'; c.fillRect(23, -22, 2, 2);
            c.fillStyle = '#f4e6c1'; c.fillRect(11, -28, 3, 6); c.fillRect(22, -28, 3, 6);
            c.fillStyle = '#8a6a4f'; c.fillRect(-16, -2, 4, 4); c.fillRect(-6, -2, 4, 4); c.fillRect(4, -2, 4, 4); c.fillRect(12, -2, 4, 4);
            c.strokeStyle = '#8a6a4f'; c.lineWidth = 2; c.beginPath(); c.moveTo(-16, -14); c.lineTo(-20, -4 + Math.sin(ph) * 3); c.stroke();
          } else if (p.kind === 'sheep') {
            c.fillStyle = '#f4f0e4';
            circ(-10, -12, 7, '#f4f0e4'); circ(0, -14, 8, '#f4f0e4'); circ(10, -12, 7, '#f4f0e4'); circ(0, -8, 8, '#f4f0e4');
            c.fillStyle = '#fff'; c.fillRect(-12, -19, 4, 4); c.fillRect(2, -21, 4, 4);
            c.fillStyle = '#3a2a1a'; c.fillRect(13, -16, 9, 8);
            c.fillStyle = '#3a2a1a'; c.fillRect(20, -14, 2, 2);
            c.fillStyle = '#3a2a1a'; c.fillRect(-8, -2, 3, 4); c.fillRect(0, -2, 3, 4); c.fillRect(8, -2, 3, 4);
          } else if (p.kind === 'pig') {
            c.fillStyle = '#f2a0a8'; c.beginPath(); c.ellipse(0, -10, 15, 9, 0, 0, 7); c.fill();
            c.fillStyle = '#f2a0a8'; c.fillRect(11, -18, 9, 9);
            c.fillStyle = '#e87a8a'; c.fillRect(17, -15, 5, 6);
            c.fillStyle = '#7a2a3a'; c.fillRect(18, -13, 1.5, 1.5); c.fillRect(20, -13, 1.5, 1.5);
            poly2(c, '#f2a0a8', [[11, -18], [13, -25], [16, -18]]); poly2(c, '#f2a0a8', [[16, -18], [19, -25], [20, -18]]);
            c.fillStyle = '#3a2a1a'; c.fillRect(14, -16, 2, 2);
            c.fillStyle = '#e87a8a'; c.fillRect(-12, -2, 3, 4); c.fillRect(-4, -2, 3, 4); c.fillRect(4, -2, 3, 4); c.fillRect(11, -2, 3, 4);
            c.strokeStyle = '#e87a8a'; c.lineWidth = 2; c.beginPath(); c.arc(-16, -10, 3, 0, 4 + Math.sin(ph) * .8); c.stroke();
          } else if (p.kind === 'chicken') {
            const peck = Math.max(0, Math.sin(ph * .7)) * 6;
            c.fillStyle = '#f8f4ec'; c.beginPath(); c.ellipse(0, -8, 8, 9, 0, 0, 7); c.fill();
            circ(4, -18 - peck * .4, 6, '#f8f4ec');
            c.fillStyle = '#e0453a'; c.fillRect(2, -26 - peck * .4, 3, 4); c.fillRect(5, -25 - peck * .4, 3, 3);
            c.fillStyle = '#ffb02e'; poly2(c, '#ffb02e', [[9, -19 - peck * .4], [14, -17 - peck * .4], [9, -15 - peck * .4]]);
            c.fillStyle = '#3a2a1a'; c.fillRect(5, -20 - peck * .4, 2, 2);
            c.strokeStyle = '#ffb02e'; c.lineWidth = 2; c.beginPath(); c.moveTo(-2, 0); c.lineTo(-2, -4); c.moveTo(3, 0); c.lineTo(3, -4); c.stroke();
            c.fillStyle = '#e0453a'; c.fillRect(-14, -10, 5, 3); c.fillRect(-14, -6, 4, 3);
          }
          c.restore();
          break;
        }
        case 'flower': c.fillStyle = '#3c6b2c'; c.fillRect(-1, -9, 2, 10); circ(0, -11, 5, ['#ff8fb8', '#fff27a', '#c9a6ff'][p.seed * 3 | 0]); circ(0, -11, 2, '#7a4d05'); break;
        case 'minehole': {
          // Puits d'entree de la mine (v4.7) : trou sombre cerclé de
          // pierres, avec une échelle qui descend.
          c.fillStyle = 'rgba(0,0,0,.3)'; c.beginPath(); c.ellipse(0, 2, 30, 11, 0, 0, 7); c.fill();
          c.fillStyle = '#1a1512'; c.beginPath(); c.ellipse(0, -4, 26, 16, 0, 0, 7); c.fill();
          c.fillStyle = '#5c5346'; for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; circ(Math.cos(a) * 26, -4 + Math.sin(a) * 14, 5, '#5c5346'); }
          c.fillStyle = '#7a5c33'; c.fillRect(-8, -26, 4, 30); c.fillRect(4, -26, 4, 30);
          c.fillRect(-8, -22, 16, 3); c.fillRect(-8, -12, 16, 3); c.fillRect(-8, -2, 16, 3);
          this.label(t('prop_minehole'), -52, '#ffb02e', 14); break;
        }
        case 'ladderUp':
        case 'ladderDown': {
          // Echelle de mine (v4.7) : deux montants + barreaux, adossee a
          // la paroi. Remonter = vers le haut, descendre = vers le bas.
          c.fillStyle = 'rgba(0,0,0,.3)'; c.beginPath(); c.ellipse(0, 2, 20, 8, 0, 0, 7); c.fill();
          c.fillStyle = '#3a2f22'; c.fillRect(-14, -72, 28, 74);
          c.fillStyle = '#7a5c33'; c.fillRect(-12, -72, 5, 74); c.fillRect(7, -72, 5, 74);
          c.fillStyle = '#9a7c4f';
          for (let i = 0; i < 6; i++) c.fillRect(-12, -66 + i * 12, 24, 4);
          this.label(t(p.type === 'ladderUp' ? 'prop_ladder_up' : 'prop_ladder_down'), -88, '#ffb02e', 14); break;
        }
        case 'tuft': c.strokeStyle = 'rgba(190,230,130,.5)'; c.lineWidth = 2; c.beginPath(); for (const k of [-6, 0, 6]) { c.moveTo(k / 2, 0); c.lineTo(k, -10 - p.seed * 6); } c.stroke(); break;
        case 'pebble': c.fillStyle = 'rgba(0,0,0,.22)'; c.beginPath(); c.ellipse(0, 0, 7 + p.seed * 7, 4 + p.seed * 3, 0, 0, 7); c.fill();
      }
    });
  },
  gateDraw() {
    const c = this.c;
    this.at(WorldMap.gate.x, WorldMap.gate.y + 30, () => {
      c.fillStyle = 'rgba(179,107,255,.35)'; c.fillRect(-18, -96, 36, 110);
      c.fillStyle = '#2a2230'; for (let i = 0; i < 5; i++) c.fillRect(-18 + i * 8, -96, 4, 110);
      this.label(t('gate_label'), -108, '#e4c6ff', 13);
    });
  },
  target() {
    const a = Game.action; if (!a || !a.t.kind) return;
    const isMob = a.t.kind === 'mob', isDuel = a.t.kind === 'bot' && a.duel;
    if (!isMob && !isDuel) return;
    const c = this.c, [sx, sy] = this.toS(a.t.x, a.t.y), r = isMob ? 30 * a.t.def.size * this.zoom : 34 * this.zoom;
    c.strokeStyle = 'rgba(255,90,70,.9)'; c.lineWidth = 2; c.setLineDash([8, 6]); c.lineDashOffset = -this.t * 25;
    c.beginPath(); c.ellipse(sx, sy + 2, r, r * .45, 0, 0, 7); c.stroke(); c.setLineDash([]);
  },
  minimap() {
    const mc = UI.mm, m = mc.getContext('2d');
    // Canvas 320x232 (2x la carte 160x116) : nette en petit comme en grand.
    m.imageSmoothingEnabled = false; m.drawImage(this.mini, 0, 0, 320, 232);
    const dot = (o, col, r) => { m.fillStyle = col; m.fillRect(o.x / TILE * 4 - r, o.y / TILE * 4 - r, r * 2, r * 2); };
    // Bots : surface uniquement (comme dans frame()).
    if (Game.state.map === 'surface') {
      BotManager.actors.forEach(b => dot(b, '#9ec1ff', 3));
      BotManager.hostiles.forEach(b => dot(b, '#ff5d5d', 3));
    }
    curMap().npcs.forEach(n => dot(n, '#ffd257', 4));
    Game.mobs.forEach(n => n.def.boss && n.alive && dot(n, '#ff3b1a', 6));
    dot(Game.player, '#fff', 6);
  },
};

// Hash déterministe bon marché : même tuile, même décor, à chaque frame.
function tileHash(x, y, s = 0) {
  let h = (x * 374761393 + y * 668265263 + s * 974634211) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}
// Petit polygone utilitaire (les cochons et poules l'utilisent).
function poly2(c, f, pts) { c.fillStyle = f; c.beginPath(); pts.forEach(p => c.lineTo(...p)); c.fill(); }
