// Acteur mobile générique (joueur, bot, monstre).
class Actor {
  constructor(x, y, speed) {
    Object.assign(this, { x, y, speed, path: [], dir: 1, moving: false, walk: 0, swing: 0, cd: 0, map: 'surface' });
  }
  // La carte de l'acteur (surface par defaut) : collisions et chemins se
  // lisent sur SA carte, jamais sur celle du joueur.
  curMap() { return mapFor(this.map || 'surface'); }
  moveBy(dx, dy) {
    const r = 9, M = this.curMap();
    const free = (x, y) => !M.isSolidPx(x - r, y - 4) && !M.isSolidPx(x + r, y - 4) && !M.isSolidPx(x - r, y + 8) && !M.isSolidPx(x + r, y + 8);
    const stuck = !free(this.x, this.y);
    if (stuck || free(this.x + dx, this.y)) this.x += dx;
    if (stuck || free(this.x, this.y + dy)) this.y += dy;
    if (Math.abs(dx) > .05) this.dir = dx > 0 ? 1 : -1;
  }
  followPath(dt) {
    if (!this.path.length) return false;
    const p = this.path[0], d = Math.hypot(p.x - this.x, p.y - this.y), step = this.speed * dt;
    if (Math.abs(p.x - this.x) > 2) this.dir = p.x > this.x ? 1 : -1;
    if (d <= step) { this.x = p.x; this.y = p.y; this.path.shift(); }
    else { this.x += (p.x - this.x) / d * step; this.y += (p.y - this.y) / d * step; }
    return true;
  }
  goTo(x, y) { this.path = this.curMap().findPath(this.x, this.y, x, y) || []; }
  animate(dt) {
    if (this.moving) this.walk += dt * 10;
    this.swing = Math.max(0, this.swing - dt * 3);
    this.cd = Math.max(0, this.cd - dt);
  }
}
class Mob extends Actor {
  constructor(sp) {
    const d = MOBS[sp.type];
    super((sp.tx + .5) * TILE, (sp.ty + .5) * TILE, d.boss ? 70 : 85);
    Object.assign(this, { kind: 'mob', type: sp.type, def: d, map: sp.map || 'surface', home: { x: this.x, y: this.y }, hp: d.hp, alive: true, t: rand(0, 3), target: null, flash: 0, enraged: false });
  }
  update(dt) {
    this.animate(dt); this.flash = Math.max(0, this.flash - dt);
    // Enrage : particules rouges périodiques autour du boss.
    if (this.enraged && this.alive) {
      this._enrageFx = (this._enrageFx || 0) - dt;
      if (this._enrageFx <= 0) { this._enrageFx = 0.5; if (typeof FX !== 'undefined') FX.burst(this.x, this.y - 40 * this.def.size, ['#ff3b1a', '#ff7a1a'], 4, 50); }
    }
    if (!this.alive) { this.t -= dt; if (this.t <= 0) { Object.assign(this, { alive: true, hp: this.def.hp, x: this.home.x, y: this.home.y, target: null, enraged: false }); if (this.def.boss && typeof sfxSafe === 'function') sfxSafe('roar'); } return; }
    this.moving = false;
    const tg = this.target;
    if (tg) {
      if (dist(this, this.home) > 330 || (tg.isPlayer && tg.hp <= 0)) { this.target = null; this.hp = this.def.hp; this.enraged = false; return; }
      const reach = 34 + 14 * this.def.size, d = dist(this, tg);
      if (d > reach) { this.moveBy((tg.x - this.x) / d * this.speed * dt, (tg.y - this.y) / d * this.speed * dt); this.moving = true; }
      else if (this.cd <= 0) { this.cd = this.enraged ? 1.0 : 1.5; this.swing = 1; if (tg.isPlayer) Game.hurtPlayer(this); }
      return;
    }
    this.t -= dt;
    if (this.t <= 0) { this.t = rand(2, 5); this.wander = { x: this.home.x + rand(-70, 70), y: this.home.y + rand(-70, 70) }; }
    if (this.wander && dist(this, this.wander) > 4) {
      const d = dist(this, this.wander);
      this.moveBy((this.wander.x - this.x) / d * 35 * dt, (this.wander.y - this.y) / d * 35 * dt); this.moving = true;
    }
  }
}
