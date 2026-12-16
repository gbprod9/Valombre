// Particules et textes flottants (coordonnées monde + hauteur z).
const FX = {
  parts: [], texts: [],
  text(x, y, s, color, size = 16) { this.texts.push({ x: x + rand(-8, 8), y, s, color, size, life: 1.4 }); },
  add(p) { if (this.parts.length < 900) this.parts.push({ z: 0, vx: 0, vy: 0, vz: 0, g: 0, size: 3, max: p.life, ...p }); },
  burst(x, y, colors, n, power = 110) {
    for (let i = 0; i < n; i++) { const a = rand(0, 6.28), v = rand(20, power);
      this.add({ x, y, z: 20, vx: Math.cos(a) * v, vy: Math.sin(a) * v * .6, vz: rand(40, 190), g: 420, life: rand(.4, .9), color: pick(colors), size: rand(2, 4.5) }); }
  },
  ping(x, y) { this.add({ x, y, life: .5, ring: true, color: '#ffe9a6' }); },
  dust(x, y) { this.add({ x: x + rand(-6, 6), y: y + rand(-2, 4), life: rand(.3, .6), color: '#cbb98f', size: rand(2, 3.5), vz: rand(8, 25), g: 60 }); },
  heal(x, y) { for (let i = 0; i < 16; i++) this.add({ x: x + rand(-16, 16), y: y + rand(-8, 8), life: rand(.6, 1.1), color: pick(['#6dff8b', '#b9ffb0']), size: rand(2, 4), vz: rand(30, 70), g: -20 }); },
  trail(x, y, id) {
    const c = COSMETICS[id]; if (!c) return;
    this.add({ x: x + rand(-10, 10), y: y + rand(-6, 6), vz: rand(10, 45), life: rand(.7, 1.3), color: pick(c.colors), size: rand(2.5, 5.5) });
  },
  levelUp(a, id) {
    const colors = id && COSMETICS[id] ? COSMETICS[id].colors : ['#ffe9a6', '#ffffff'];
    if (id === 'lvl_fireworks') for (let k = 0; k < 6; k++) setTimeout(() => {
      const x = a.x + rand(-140, 140), y = a.y + rand(-110, 50), c = pick(colors);
      for (let i = 0; i < 55; i++) { const an = rand(0, 6.28), v = rand(60, 170);
        this.add({ x, y, z: 180, vx: Math.cos(an) * v, vz: Math.sin(an) * v + 40, g: 190, life: rand(.7, 1.4), color: c, size: 3.2 }); }
    }, k * 260);
    else if (id === 'lvl_dragon') for (let i = 0; i < 260; i++)
      this.add({ x: a.x + rand(-28, 28), y: a.y + rand(-12, 12), z: rand(0, 40), vz: rand(120, 420), life: rand(.6, 1.6), color: pick(colors), size: rand(3, 8) });
    else this.burst(a.x, a.y, colors, 70, 160);
    this.add({ x: a.x, y: a.y, life: 1, ring: true, color: colors[0], big: true });
  },
  crit(x, y, id) {
    if (!id) return this.burst(x, y, ['#ffe14d'], 18);
    const c = COSMETICS[id] ? COSMETICS[id].colors : ['#ffe14d'];
    if (id === 'crit_bolt') for (let z = 0; z < 300; z += 9) this.add({ x: x + Math.sin(z * .12) * 16 + rand(-4, 4), y, z, life: rand(.25, .55), color: pick(c), size: 6 });
    this.burst(x, y, c, 60, 210);
    this.add({ x, y, life: .6, ring: true, color: c[0], big: true });
  },
  update(dt) {
    for (const p of this.parts) { p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.vz -= p.g * dt; }
    this.parts = this.parts.filter(p => p.life > 0);
    for (const t of this.texts) { t.life -= dt; t.y -= 32 * dt; }
    this.texts = this.texts.filter(t => t.life > 0);
  },
  // Particules pixelisées : carrés nets, coordonnées arrondies, aucun flou.
  draw(c, toS, zoom) {
    for (const p of this.parts) {
      const [sx, sy] = toS(p.x, p.y); c.globalAlpha = Math.min(1, p.life / p.max * 1.6);
      if (p.ring) { const r = (1 - p.life / p.max) * (p.big ? 130 : 34) * zoom; c.strokeStyle = p.color; c.lineWidth = 3; c.beginPath(); c.ellipse(Math.round(sx), Math.round(sy), r, r * .5, 0, 0, 7); c.stroke(); }
      else {
        const s = Math.max(2, Math.round(p.size * zoom));
        c.fillStyle = p.color;
        c.fillRect(Math.round(sx - s / 2), Math.round(sy - p.z * zoom - s / 2), s, s);
      }
    }
    c.textAlign = 'center';
    for (const t of this.texts) {
      const [sx, sy] = toS(t.x, t.y); c.globalAlpha = Math.min(1, t.life * 2);
      c.font = `800 ${t.size}px "Alegreya Sans", system-ui`; c.lineWidth = 3.5; c.strokeStyle = 'rgba(0,0,0,.75)';
      c.strokeText(t.s, Math.round(sx), Math.round(sy)); c.fillStyle = t.color; c.fillText(t.s, Math.round(sx), Math.round(sy));
    }
    c.globalAlpha = 1;
  },
};
