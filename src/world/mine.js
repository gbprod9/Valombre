// Vraie mine souterraine (v4.7) : 3 niveaux sous les Mines Profondes.
// Chaque niveau est une « carte » comme WorldMap (W, H, tiles, solid,
// props, nodes, mobSpawns, npcs, zones, zoneAt, findPath, isSolidPx,
// build), avec sa propre graine deterministe. La carte de surface n'est
// jamais touchee : l'entree ('minehole') est posee par installSurface(),
// appelee depuis Game.init() apres WorldMap.build().
// 0 emoji, comme tout le projet.
const MINE_LEVEL_REQ = { mine1: 10, mine2: 30, mine3: 50 };
const MINE_IDS = ['surface', 'mine1', 'mine2', 'mine3'];
const MINE_W = 50, MINE_H = 30;

// Mêmes algorithmes que WorldMap, en fonctions partagees : chaque niveau
// reste autonome, sans dependre de l'objet WorldMap.
function mineZoneAt(tx, ty) { return this.zones.find(z => tx >= z.x && tx < z.x + z.w && ty >= z.y && ty < z.y + z.h); }
function mineIsSolidPx(x, y) {
  const tx = Math.floor(x / TILE), ty = Math.floor(y / TILE);
  return tx < 0 || ty < 0 || tx >= this.W || ty >= this.H || this.solid[ty * this.W + tx];
}
// A* 8 directions ; si la cible est solide, s'arrete sur une case voisine.
function mineFindPath(sx, sy, gx, gy) {
  const { W, H } = this, s = Math.floor(sy / TILE) * W + Math.floor(sx / TILE);
  const tx = Math.floor(gx / TILE), ty = Math.floor(gy / TILE), goal = ty * W + tx;
  const blocked = this.solid[goal];
  const done = i => blocked ? Math.max(Math.abs(i % W - tx), Math.abs((i / W | 0) - ty)) <= 1 : i === goal;
  const came = new Int32Array(W * H).fill(-1), cost = new Float32Array(W * H).fill(1e9);
  const heap = [[0, s]]; cost[s] = 0; came[s] = s;
  const push = e => { heap.push(e); let i = heap.length - 1; while (i) { const p = i - 1 >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
  const pop = () => { const top = heap[0], l = heap.pop(); if (heap.length) { heap[0] = l; let i = 0; for (;;) { let m = i, a = 2 * i + 1, b = a + 1;
    if (a < heap.length && heap[a][0] < heap[m][0]) m = a; if (b < heap.length && heap[b][0] < heap[m][0]) m = b;
    if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top; };
  while (heap.length) {
    const [, c] = pop();
    if (done(c)) {
      const path = []; for (let i = c; i !== s; i = came[i]) path.push({ x: (i % W + .5) * TILE, y: ((i / W | 0) + .5) * TILE });
      return path.reverse();
    }
    const cx = c % W, cy = c / W | 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue;
      const nx = cx + dx, ny = cy + dy, n = ny * W + nx;
      if (nx < 0 || ny < 0 || nx >= W || ny >= H || this.solid[n]) continue;
      if (dx && dy && (this.solid[cy * W + nx] || this.solid[ny * W + cx])) continue;
      const nc = cost[c] + (dx && dy ? 1.414 : 1);
      if (nc < cost[n]) { cost[n] = nc; came[n] = c; push([nc + Math.hypot(nx - tx, ny - ty), n]); }
    }
  }
  return null;
}

function makeMineLevel(cfg) {
  const m = {
    id: cfg.id, W: MINE_W, H: MINE_H, tiles: [], solid: [], props: [], nodes: [], mobSpawns: [], npcs: [],
    zones: [{ key: cfg.id, name: cfg.name, x: 0, y: 0, w: MINE_W, h: MINE_H, danger: cfg.danger }],
    zoneAt: mineZoneAt, findPath: mineFindPath, isSolidPx: mineIsSolidPx,
    // Echelles a tuiles fixes : ladderUp en haut (25,2), ladderDown en bas
    // (25,27). `to` = carte de destination quand on clique dessus.
    ladderUp: { tx: 25, ty: 2, to: cfg.upTo },
    ladderDown: cfg.downTo ? { tx: 25, ty: 27, to: cfg.downTo } : null,
    // Arrivee quand on descend dans ce niveau : juste sous l'echelle du haut.
    arriveDown: { x: 25.5 * TILE, y: 3.5 * TILE },
    // Arrivee quand on remonte dans ce niveau : juste au-dessus de
    // l'echelle du bas (absent au niveau 3, qui n'a pas d'echelle du bas).
    arriveUp: cfg.downTo ? { x: 25.5 * TILE, y: 26.5 * TILE } : null,
    build() {
      let seed = cfg.seed;
      const R = () => (seed = seed * 16807 % 2147483647) / 2147483647;
      const { W, H } = this;
      this.tiles = new Uint8Array(W * H); this.solid = new Uint8Array(W * H);
      const fill = (x0, y0, w, h, t) => { for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) this.tiles[y * W + x] = t; };
      fill(0, 0, W, H, G.DEEPSTONE);
      // Poches de pierre claire, pour varier le sol.
      for (let k = 0; k < 5; k++) fill(2 + Math.floor(R() * 40), 2 + Math.floor(R() * 22), 3 + Math.floor(R() * 5), 2 + Math.floor(R() * 3), G.STONE);
      for (let x = 0; x < W; x++) this.solid[x] = this.solid[(H - 1) * W + x] = 1;
      for (let y = 0; y < H; y++) this.solid[y * W] = this.solid[y * W + W - 1] = 1;
      const prop = (type, tx, ty, o = {}) => { this.props.push({ type, tx, ty, x: (tx + .5) * TILE, y: (ty + .5) * TILE, ...o }); this.solid[ty * W + tx] = 1; };
      prop('ladderUp', this.ladderUp.tx, this.ladderUp.ty, { to: this.ladderUp.to });
      if (this.ladderDown) prop('ladderDown', this.ladderDown.tx, this.ladderDown.ty, { to: this.ladderDown.to });
      const used = (x, y) => this.solid[y * W + x];
      const scatterNodes = (type, n) => {
        for (let k = 0, tries = 0; k < n && tries < 900; tries++) {
          const tx = 2 + Math.floor(R() * (W - 4)), ty = 2 + Math.floor(R() * (H - 4));
          if (used(tx, ty) || used(tx - 1, ty) || used(tx + 1, ty)) continue;
          this.nodes.push({ type, def: NODES[type], tx, ty, x: (tx + .5) * TILE, y: (ty + .5) * TILE, alive: true, t: 0, seed: R() });
          this.solid[ty * W + tx] = 1; k++;
        }
      };
      const spawns = (type, n) => {
        for (let k = 0; k < n;) { const tx = 1 + Math.floor(R() * (W - 2)), ty = 1 + Math.floor(R() * (H - 2));
          if (this.solid[ty * W + tx]) continue; this.mobSpawns.push({ type, tx, ty, map: this.id }); k++; }
      };
      for (const nd of cfg.nodes) scatterNodes(nd.type, nd.n);
      for (const mb of cfg.mobs) spawns(mb.type, mb.n);
      // Petit decor : cailloux, comme en surface.
      for (let k = 0; k < 30; k++) {
        const tx = 1 + Math.floor(R() * (W - 2)), ty = 1 + Math.floor(R() * (H - 2));
        if (this.solid[ty * W + tx]) continue;
        this.props.push({ type: 'pebble', x: (tx + R()) * TILE, y: (ty + R()) * TILE, seed: R() });
      }
    },
  };
  return m;
}

const MineMaps = {
  mine1: makeMineLevel({ id: 'mine1', name: 'Mine — Niveau 1', seed: 101, danger: 20, upTo: 'surface', downTo: 'mine2',
    nodes: [{ type: 'silver', n: 8 }], mobs: [{ type: 'bat', n: 6 }, { type: 'golem', n: 5 }] }),
  mine2: makeMineLevel({ id: 'mine2', name: 'Mine — Niveau 2', seed: 202, danger: 35, upTo: 'mine1', downTo: 'mine3',
    nodes: [{ type: 'gold', n: 6 }, { type: 'emerald', n: 6 }], mobs: [{ type: 'bat', n: 6 }, { type: 'golem', n: 5 }] }),
  mine3: makeMineLevel({ id: 'mine3', name: 'Mine — Niveau 3', seed: 303, danger: 50, upTo: 'mine2', downTo: null,
    nodes: [{ type: 'ruby', n: 5 }, { type: 'diamond', n: 5 }], mobs: [{ type: 'diamondgolem', n: 3 }] }),
  hole: null, // {tx, ty} du puits d'entree en surface, pose par installSurface()
  buildAll() { this.mine1.build(); this.mine2.build(); this.mine3.build(); },
  // Entree de la mine : un puits ('minehole') dans les Mines Profondes, en
  // surface. Tuile libre deterministe (ni solide, ni noeud, ni chemin),
  // cherchee dans un carre fixe : la carte de surface n'est pas modifiee
  // autrement (aucun noeud ni spawn ajoute, les comptes du harnais ne
  // bougent pas).
  installSurface() {
    if (this.hole) return;
    for (let ty = 73; ty <= 76; ty++) for (let tx = 50; tx <= 60; tx++) {
      if (WorldMap.solid[ty * WorldMap.W + tx]) continue;
      if (WorldMap.tiles[ty * WorldMap.W + tx] === G.PATH) continue;
      if (WorldMap.nodes.some(n => n.tx === tx && n.ty === ty)) continue;
      this.hole = { tx, ty };
      WorldMap.props.push({ type: 'minehole', tx, ty, x: (tx + .5) * TILE, y: (ty + .5) * TILE, to: 'mine1' });
      WorldMap.solid[ty * WorldMap.W + tx] = 1;
      return;
    }
  },
  // Arrivee en surface quand on remonte du niveau 1 : premiere tuile libre
  // voisine du puits (sud, nord, est, ouest), sinon le centre du puits.
  surfaceArrival() {
    const h = this.hole;
    if (!h) return { x: 31 * TILE, y: 26.5 * TILE };
    for (const [dx, dy] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
      const tx = h.tx + dx, ty = h.ty + dy;
      if (tx > 0 && ty > 0 && tx < WorldMap.W && ty < WorldMap.H && !WorldMap.solid[ty * WorldMap.W + tx])
        return { x: (tx + .5) * TILE, y: (ty + .5) * TILE };
    }
    return { x: (h.tx + .5) * TILE, y: (h.ty + .5) * TILE };
  },
};

// Carte par id : 'surface' -> WorldMap, sinon le niveau de mine.
function mapFor(id) { return id === 'surface' ? WorldMap : (MineMaps[id] || WorldMap); }
// Carte ou se trouve le joueur en ce moment.
function curMap() { return mapFor(Game.state ? (Game.state.map || 'surface') : 'surface'); }
