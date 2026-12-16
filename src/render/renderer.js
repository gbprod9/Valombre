// Rendu du monde : sol en perspective légère + entités triées par profondeur.
const Renderer = {
  cv: null, c: null, w: 0, h: 0, zoom: 1, cam: null, t: 0, pets: new Map(), mini: null,
  init(cv) {
    this.cv = cv; this.c = cv.getContext('2d');
    const rs = () => {
      const d = Math.min(devicePixelRatio || 1, 2);
      this.w = cv.clientWidth; this.h = cv.clientHeight;
      cv.width = this.w * d; cv.height = this.h * d; this.c.setTransform(d, 0, 0, d, 0, 0);
      this.zoom = this.w < 600 ? .85 : 1.1;
    };
    new ResizeObserver(rs).observe(cv); rs();
    this.cam = { x: Game.player.x, y: Game.player.y };
    this.mini = document.createElement('canvas');
    this.mini.width = WorldMap.W * 2; this.mini.height = WorldMap.H * 2;
    const m = this.mini.getContext('2d');
    for (let y = 0; y < WorldMap.H; y++) for (let x = 0; x < WorldMap.W; x++) { m.fillStyle = GROUND_COLORS[WorldMap.tiles[y * WorldMap.W + x]]; m.fillRect(x * 2, y * 2, 2, 2); }
  },
  toS(x, y) { return [(x - this.cam.x) * this.zoom + this.w / 2, (y - this.cam.y) * ISO_Y * this.zoom + this.h / 2]; },
  toW(sx, sy) { return [(sx - this.w / 2) / this.zoom + this.cam.x, (sy - this.h / 2) / (ISO_Y * this.zoom) + this.cam.y]; },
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
    const k = 1 - Math.exp(-6 * dt);
    this.cam.x += (P.x - this.cam.x) * k; this.cam.y += (P.y - this.cam.y) * k;
    // Caméra bornée à la carte : jamais de vide hors-carte à l'écran.
    const hw = this.w / 2 / z, hh = this.h / 2 / (ISO_Y * z), mw = WorldMap.W * TILE, mh = WorldMap.H * TILE;
    this.cam.x = mw > hw * 2 ? Math.min(Math.max(this.cam.x, hw), mw - hw) : mw / 2;
    this.cam.y = mh > hh * 2 ? Math.min(Math.max(this.cam.y, hh), mh - hh) : mh / 2;
    c.fillStyle = '#1b2a1c'; c.fillRect(0, 0, w, h);
    const [x0, y0] = this.toW(0, 0), [x1, y1] = this.toW(w, h), th = TILE * ISO_Y * z, tw = TILE * z;
    for (let ty = Math.max(0, Math.floor(y0 / TILE)); ty <= Math.min(WorldMap.H - 1, Math.floor(y1 / TILE)); ty++)
      for (let tx = Math.max(0, Math.floor(x0 / TILE)); tx <= Math.min(WorldMap.W - 1, Math.floor(x1 / TILE)); tx++) {
        const g = WorldMap.tiles[ty * WorldMap.W + tx], [sx, sy] = this.toS(tx * TILE, ty * TILE);
        c.fillStyle = GROUND_COLORS[g]; c.fillRect(sx, sy, tw + 1, th + 1);
        const n = (tx * 7919 + ty * 104729) % 11;
        if (n < 4) { c.fillStyle = `rgba(${n % 2 ? '255,255,255' : '0,0,0'},.055)`; c.fillRect(sx, sy, tw + 1, th + 1); }
        // Détail de sol déterministe (même graine que ci-dessus) : casse l'aspect plat.
        if (n === 5 || n === 6) {
          if (g === G.GRASS || g === G.FOREST) {
            c.strokeStyle = 'rgba(20,60,20,.4)'; c.lineWidth = 1.5 * z; c.beginPath();
            const bx = sx + (n === 5 ? 8 : tw - 12) * z, by = sy + th * .62;
            c.moveTo(bx, by); c.lineTo(bx - 2 * z, by - 7 * z); c.moveTo(bx + 3 * z, by); c.lineTo(bx + 5 * z, by - 6 * z); c.stroke();
          } else if (g === G.PATH) { c.fillStyle = 'rgba(90,70,40,.5)'; c.beginPath(); c.arc(sx + tw * .7, sy + th * .4, 2.5 * z, 0, 7); c.fill(); }
          else if (g === G.STONE || g === G.CRYPT) {
            c.strokeStyle = 'rgba(0,0,0,.3)'; c.lineWidth = 1.5 * z; c.beginPath();
            c.moveTo(sx + 6 * z, sy + 6 * z); c.lineTo(sx + 16 * z, sy + 12 * z); c.lineTo(sx + 12 * z, sy + 20 * z); c.stroke();
          } else if (g === G.DARKFOREST) { c.fillStyle = 'rgba(179,107,255,.5)'; c.beginPath(); c.arc(sx + tw * .3, sy + th * .7, 2 * z, 0, 7); c.fill(); }
          else if (g === G.DEEPSTONE) { c.fillStyle = `rgba(255,255,255,${.35 + .25 * Math.sin(this.t * 2 + tx * 3 + ty)})`; c.beginPath(); c.arc(sx + tw * .6, sy + th * .5, 2 * z, 0, 7); c.fill(); }
          else if (g === G.DIRT) { c.fillStyle = 'rgba(60,45,20,.4)'; c.beginPath(); c.ellipse(sx + tw * .5, sy + th * .6, 5 * z, 3 * z, 0, 0, 7); c.fill(); }
        }
        if (g === G.WATER) { c.fillStyle = 'rgba(200,240,255,.22)'; c.fillRect(sx + (8 + Math.sin(this.t * 1.5 + tx + ty) * 6) * z, sy + 12 * z, 16 * z, 2.5 * z); }
      }
    const list = [], vis = o => o.x > x0 - 180 && o.x < x1 + 180 && o.y > y0 - 80 && o.y < y1 + 260;
    for (const p of WorldMap.props) if (vis(p)) list.push({ y: p.y, f: () => this.prop(p) });
    for (const n of WorldMap.nodes) if (vis(n)) list.push({ y: n.y, f: () => this.node(n) });
    for (const n of WorldMap.npcs) if (vis(n)) list.push({ y: n.y, f: () => this.npc(n) });
    for (const m of Game.mobs) if (m.alive && vis(m)) list.push({ y: m.y, f: () => this.mob(m) });
    const chars = [{ ref: P, cos: Game.state.cosmetics, gear: Game.state.gear, name: 'Toi', me: true },
      ...BotManager.actors.map(b => ({ ref: b, cos: b.cosmetics, gear: b.gear, name: b.name }))];
    for (const ch of chars) {
      const a = ch.ref, pet = this.updatePet(ch, dt);
      if (ch.cos.trail && a.moving && Math.random() < dt * 28) FX.trail(a.x, a.y, ch.cos.trail);
      if (ch.me && a.moving && Math.random() < dt * 5) FX.dust(a.x, a.y + 4);
      if (pet) list.push({ y: pet.y, f: () => this.at(pet.x, pet.y, () => drawPet(c, ch.cos.pet, this.t, pet.dir, pet.moving)) });
      if (vis(a)) list.push({ y: a.y, f: () => this.character(ch) });
    }
    if (!WorldMap.gate.open) list.push({ y: WorldMap.gate.y + 30, f: () => this.gateDraw() });
    list.sort((a, b) => a.y - b.y).forEach(o => o.f());
    FX.draw(c, (x, y) => this.toS(x, y), z);
    // Vignette rouge : coup reçu (flash) ou PV faibles (pulsation).
    const hpPct = Game.state.hp / Game.maxHp();
    const hurtA = Math.max(Game.hurtFlash > 0 ? Game.hurtFlash / .4 * .5 : 0, hpPct < .3 ? .13 + .07 * Math.sin(this.t * 6) : 0);
    if (hurtA > 0) { c.strokeStyle = `rgba(255,40,25,${hurtA})`; c.lineWidth = 22; c.strokeRect(11, 11, w - 22, h - 22); }
    this.target();
    this.minimap();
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
  character(ch) {
    const a = ch.ref, c = this.c;
    this.at(a.x, a.y, () => {
      drawCharacter(c, { gear: ch.gear, cosmetics: ch.cos, t: this.t + a.speed, walk: a.walk, moving: a.moving, swing: a.swing, dir: a.dir, hurt: ch.me ? Game.hurtFlash : 0 });
      this.label(ch.name, -88, ch.me ? '#ffe9a6' : '#d5e4ff');
      if (ch.me && Game.state.hp < Game.maxHp()) this.bar(-84, Game.state.hp / Game.maxHp(), 40, '#55d66b');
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
      this.label(n.name, -76, '#ffd257');
      this.label(n.id === 'elder' ? '!' : n.id === 'merchant' ? '$' : '?', -96 + Math.sin(this.t * 3) * 4, '#ffd257', 26);
    });
  },
  node(n) {
    const c = this.c, d = n.def, act = Game.action;
    this.at(n.x, n.y, () => {
      c.fillStyle = 'rgba(0,0,0,.25)'; c.beginPath(); c.ellipse(0, 4, 24, 9, 0, 0, 7); c.fill();
      const circ = (x, y, r, f) => { c.fillStyle = f; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
      if (d.kind === 'tree') {
        c.fillStyle = '#5d3d20';
        if (!n.alive) { c.fillRect(-8, -12, 16, 16); c.fillStyle = '#c99a62'; c.beginPath(); c.ellipse(0, -12, 8, 4, 0, 0, 7); c.fill(); return; }
        c.fillRect(-6, -34, 12, 38);
        const sw = Math.sin(this.t * 1.3 + n.seed * 9) * 2;
        circ(sw - 18, -48, 24, d.color); circ(sw + 19, -51, 24, d.color); circ(sw, -74, 29, d.color);
        circ(sw - 9, -83, 13, 'rgba(255,255,255,.14)');
        if (n.type === 'magic') for (let i = 0; i < 4; i++) circ(sw + Math.sin(this.t + i * 2) * 30, -60 + Math.cos(this.t * 1.3 + i * 3) * 28, 2.6, '#e9ddff');
      } else {
        c.fillStyle = n.alive ? '#5e6066' : '#4a4b4f';
        c.beginPath(); [[-25, 6], [-21, -18], [-5, -34], [15, -29], [26, -8], [23, 7]].forEach(p => c.lineTo(...p)); c.fill();
        if (!n.alive) return;
        [[-10, -12, 6], [7, -20, 7], [13, -1, 5], [-3, 0, 4]].forEach(p => circ(p[0], p[1], p[2], d.color));
        circ(9, -23, 2.2, `rgba(255,255,255,${.5 + .5 * Math.sin(this.t * 3 + n.seed * 9)})`);
      }
      const top = d.kind === 'tree' ? -112 : -46;
      if (Game.level(d.skill) < d.lvl) this.label(`Niv. ${d.lvl}`, top, '#ff9a8d', 12);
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
      } else {
        c.fillStyle = '#8a7a5a'; c.beginPath(); c.ellipse(0, -18, 20, 16, 0, 0, 7); c.fill();
        circ(8, -22, 3, '#1a1a26');
      }
      c.restore();
      const top = ({ slime: -48, wolf: -68, shadow: -68, skeleton: -88, treant: -100, bat: -58, golem: -92, wraith: -110, dragon: -122 }[m.type] || -70) * s;
      this.label(`${m.def.name} · niv. ${m.def.lvl}`, top - 8, m.def.lvl > Game.level('combat') + 2 ? '#ff7b6e' : '#fff');
      if (m.hp < m.def.hp || m.def.boss) this.bar(top, m.hp / m.def.hp, 46 * s, '#e5483d');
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
          this.label('Forge', -60, '#ffb02e', 14); break;
        case 'fountain':
          c.fillStyle = '#9b968c'; c.beginPath(); c.ellipse(0, -5, 36, 21, 0, 0, 7); c.fill();
          c.fillStyle = '#4fa3c7'; c.beginPath(); c.ellipse(0, -9, 28, 15, 0, 0, 7); c.fill();
          for (let i = 0; i < 7; i++) { const k = (this.t * .8 + i / 7) % 1; circ(Math.sin(i * 2.4) * 20 * k, -12 - Math.sin(k * 3.14) * 46, 3, 'rgba(215,245,255,.9)'); }
          break;
        case 'wall':
          c.fillStyle = '#4b4552'; c.fillRect(-20, -52, 40, 66); c.fillStyle = '#655d6e'; c.fillRect(-20, -64, 40, 18);
          c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(-20, -22, 40, 3); break;
        case 'flower': c.fillStyle = '#3c6b2c'; c.fillRect(-1, -9, 2, 10); circ(0, -11, 5, ['#ff8fb8', '#fff27a', '#c9a6ff'][p.seed * 3 | 0]); circ(0, -11, 2, '#7a4d05'); break;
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
      this.label('Crypte · Combat 10', -108, '#e4c6ff', 13);
    });
  },
  target() {
    const a = Game.action; if (!a || !a.t.kind || a.t.kind !== 'mob') return;
    const c = this.c, [sx, sy] = this.toS(a.t.x, a.t.y), r = 30 * a.t.def.size * this.zoom;
    c.strokeStyle = 'rgba(255,90,70,.9)'; c.lineWidth = 2; c.setLineDash([8, 6]); c.lineDashOffset = -this.t * 25;
    c.beginPath(); c.ellipse(sx, sy + 2, r, r * .45, 0, 0, 7); c.stroke(); c.setLineDash([]);
  },
  minimap() {
    const mc = UI.mm, m = mc.getContext('2d');
    m.imageSmoothingEnabled = false; m.drawImage(this.mini, 0, 0);
    const dot = (o, col, r) => { m.fillStyle = col; m.fillRect(o.x / TILE * 2 - r, o.y / TILE * 2 - r, r * 2, r * 2); };
    BotManager.actors.forEach(b => dot(b, '#9ec1ff', 1.5));
    WorldMap.npcs.forEach(n => dot(n, '#ffd257', 2));
    Game.mobs.forEach(n => n.def.boss && n.alive && dot(n, '#ff3b1a', 3));
    dot(Game.player, '#fff', 3);
  },
};
