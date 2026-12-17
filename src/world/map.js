// Carte en tuiles + collisions + pathfinding A*.
const G = { GRASS: 0, PATH: 1, WATER: 2, FOREST: 3, STONE: 4, DIRT: 5, CRYPT: 6, DARKFOREST: 7, DEEPSTONE: 8, SNOW: 9, MARSH: 10 };
const GROUND_COLORS = ['#4d7c3a', '#b89a63', '#2f6f8f', '#365f2b', '#7d776d', '#6f7a3b', '#4a3b4f', '#22391e', '#5c5346', '#d3e5ef', '#54684f'];
const WorldMap = {
  W: 80, H: 58, tiles: [], solid: [], props: [], nodes: [], mobSpawns: [], npcs: [], gate: null,
  zones: [
    { key: 'village', name: 'Village de Valombre', x: 20, y: 17, w: 20, h: 14 },
    { key: 'forest', name: 'Forêt des Murmures', x: 3, y: 2, w: 58, h: 14 },
    { key: 'mine', name: 'Mine de Roc-Gris', x: 43, y: 16, w: 19, h: 17 },
    { key: 'moors', name: 'Landes sauvages', x: 3, y: 33, w: 39, h: 15 },
    { key: 'crypt', name: 'Crypte du Dragon', x: 45, y: 36, w: 17, h: 12 },
    { key: 'darkforest', name: 'Forêt Sombre', x: 64, y: 1, w: 16, h: 25 },
    { key: 'deepmines', name: 'Mines Profondes', x: 2, y: 50, w: 78, h: 8 },
    { key: 'peaks', name: 'Cimes Gelées', x: 62, y: 26, w: 18, h: 11 },
    { key: 'marsh', name: 'Marais des Brumes', x: 62, y: 38, w: 18, h: 12 },
  ],
  zoneAt(tx, ty) { return this.zones.find(z => tx >= z.x && tx < z.x + z.w && ty >= z.y && ty < z.y + z.h); },
  build() {
    let seed = 7;
    const R = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    const { W, H } = this;
    this.tiles = new Uint8Array(W * H); this.solid = new Uint8Array(W * H);
    const fill = (x0, y0, w, h, t) => { for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) this.tiles[y * W + x] = t; };
    fill(0, 0, W, H, G.GRASS);
    fill(2, 1, 60, 15, G.FOREST);
    fill(43, 16, 19, 17, G.STONE);
    fill(2, 33, 41, 16, G.DIRT);
    fill(45, 36, 17, 12, G.CRYPT);
    fill(64, 1, 16, 25, G.DARKFOREST);
    fill(2, 50, 78, 8, G.DEEPSTONE);
    fill(30, 6, 2, 52, G.PATH); fill(12, 24, 68, 2, G.PATH); fill(30, 41, 16, 2, G.PATH);
    fill(71, 6, 2, 19, G.PATH); fill(30, 53, 48, 2, G.PATH);
    fill(26, 21, 10, 8, G.PATH);
    for (let y = 19; y < 32; y++) for (let x = 3; x < 17; x++)
      if (((x - 10) / 6) ** 2 + ((y - 25) / 4.5) ** 2 < 1 && this.tiles[y * W + x] !== G.PATH) { this.tiles[y * W + x] = G.WATER; this.solid[y * W + x] = 1; }
    for (let x = 0; x < W; x++) this.solid[x] = this.solid[(H - 1) * W + x] = 1;
    for (let y = 0; y < H; y++) this.solid[y * W] = this.solid[y * W + W - 1] = 1;
    const used = (x, y) => this.solid[y * W + x] || this.tiles[y * W + x] === G.PATH;
    const prop = (type, tx, ty, o = {}) => { this.props.push({ type, tx, ty, x: (tx + .5) * TILE, y: (ty + .5) * TILE, ...o }); this.solid[ty * W + tx] = 1; };
    // maisons
    [[21, 18, '#a8433a'], [36, 18, '#3f6e9e'], [21, 28, '#8a6a2f'], [37, 28, '#6a4b8a']].forEach(([x, y, c]) => {
      this.props.push({ type: 'house', x: (x + 1.5) * TILE, y: (y + 2) * TILE, color: c });
      for (let j = 0; j < 2; j++) for (let i = 0; i < 3; i++) this.solid[(y + j) * W + x + i] = 1;
    });
    prop('anvil', 34, 23); prop('fountain', 28, 22);
    this.npcs.push({ id: 'elder', name: 'Aldric l\'Ancien', tx: 28, ty: 27, color: '#d8d0c0' });
    this.npcs.push({ id: 'merchant', name: 'Mira la Marchande', tx: 35, ty: 27, color: '#3f9e7a' });
    this.npcs.push({ id: 'ranger', name: 'Sylvain le Rôdeur', tx: 52, ty: 23, color: '#4a6b44' });
    this.npcs.forEach(n => { n.x = (n.tx + .5) * TILE; n.y = (n.ty + .5) * TILE; this.solid[n.ty * W + n.tx] = 1; });
    // mur de la crypte + porte (emprise d'origine : x44-61, y35-47)
    for (let y = 35; y < 48; y++) { this.tiles[y * W + 44] = G.STONE; if (y < 41 || y > 42) prop('wall', 44, y); }
    for (let x = 44; x < 62; x++) prop('wall', x, 35);
    this.gate = { x: 44 * TILE + 20, y: 42 * TILE, open: false };
    this.setGate(false);
    const scatterNodes = (type, n, x0, y0, w, h) => {
      for (let k = 0, tries = 0; k < n && tries < 900; tries++) {
        const tx = x0 + Math.floor(R() * w), ty = y0 + Math.floor(R() * h);
        if (used(tx, ty) || used(tx - 1, ty) || used(tx + 1, ty)) continue;
        this.nodes.push({ type, def: NODES[type], tx, ty, x: (tx + .5) * TILE, y: (ty + .5) * TILE, alive: true, t: 0, seed: R() });
        this.solid[ty * W + tx] = 1; k++;
      }
    };
    scatterNodes('tree', 34, 15, 8, 34, 8);
    scatterNodes('oak', 20, 3, 2, 26, 8);
    scatterNodes('magic', 12, 42, 2, 19, 9);
    scatterNodes('copper', 16, 44, 17, 9, 15);
    scatterNodes('iron', 13, 52, 17, 6, 15);
    scatterNodes('mithril', 9, 57, 17, 5, 15);
    const spawns = (type, n, x0, y0, w, h) => {
      for (let k = 0; k < n;) { const tx = x0 + Math.floor(R() * w), ty = y0 + Math.floor(R() * h);
        if (this.solid[ty * W + tx]) continue; this.mobSpawns.push({ type, tx, ty }); k++; }
    };
    spawns('slime', 12, 22, 34, 19, 7);
    spawns('wolf', 10, 4, 37, 22, 10);
    spawns('skeleton', 8, 46, 37, 10, 10);
    spawns('dragon', 1, 58, 43, 2, 2);
    for (let k = 0; k < 260; k++) {
      const tx = 1 + Math.floor(R() * (W - 2)), ty = 1 + Math.floor(R() * (H - 2)), t = this.tiles[ty * W + tx];
      if (this.solid[ty * W + tx] || t === G.PATH) continue;
      this.props.push({ type: t === G.STONE || t === G.CRYPT ? 'pebble' : R() < .3 ? 'flower' : 'tuft', x: (tx + R()) * TILE, y: (ty + R()) * TILE, seed: R() });
    }
    // Nouvelles zones : ajoutées APRÈS le décor existant pour ne pas déplacer
    // les placements déterministes (même graine) du monde d'origine.
    scatterNodes('darkwood', 14, 65, 2, 14, 22);
    scatterNodes('obsidian', 12, 4, 51, 74, 6);
    spawns('shadow', 8, 65, 3, 14, 20);
    spawns('treant', 6, 65, 3, 14, 20);
    spawns('bat', 8, 5, 51, 70, 6);
    spawns('golem', 7, 5, 51, 70, 6);
    spawns('wraith', 1, 74, 53, 3, 3);
    // ---- Nouvelles zones v4 : Cimes Gelées (x62-79, y26-36) et Marais des
    // Brumes (x62-79, y38-49). Région intérieure vide du monde d'origine :
    // aucune coordonnée existante n'est décalée, W/H inchangés (80x58), et
    // tout est ajouté APRÈS les placements déterministes d'origine, donc
    // la graine 7 donne les mêmes NPC, spawns et nodes qu'en v3.
    // Sols neufs, puis chemins d'accès : le sentier vertical x71-72 descend
    // de la Forêt Sombre jusqu'au Marais, et le sentier y37 relie les deux
    // nouvelles zones d'est en ouest (il rejoint le chemin y24-25 par le
    // sentier vertical).
    fill(62, 26, 18, 11, G.SNOW);
    fill(62, 38, 18, 12, G.MARSH);
    fill(71, 25, 2, 25, G.PATH);
    fill(62, 37, 18, 1, G.PATH);
    // PNJ guide des nouvelles zones. Id 'guide' : game.js runAction ne
    // connaît que elder/merchant/ranger, donc le clic est inerte en v4
    // (aucun plantage : le PNJ n'a pas de champ alive, l'action est
    // simplement annulée) ; l'agent UI doit ajouter 'guide' à la liste
    // blanche de runAction et un v_guide() dans ui.js pour activer son
    // dialogue, comme Sylvain le Rôdeur pour les zones v3.
    this.npcs.push({ id: 'guide', name: 'Nils le Guide', tx: 69, ty: 36, color: '#7ab8d9' });
    const guide = this.npcs[this.npcs.length - 1];
    guide.x = (guide.tx + .5) * TILE; guide.y = (guide.ty + .5) * TILE;
    this.solid[guide.ty * W + guide.tx] = 1;
    scatterNodes('frostwood', 12, 63, 27, 16, 9);
    scatterNodes('ice', 10, 63, 27, 16, 9);
    scatterNodes('mistwood', 12, 63, 39, 16, 9);
    scatterNodes('crystal', 10, 63, 39, 16, 9);
    spawns('frostwolf', 8, 63, 27, 16, 9);
    spawns('yeti', 6, 63, 27, 16, 9);
    spawns('wisp', 7, 63, 39, 16, 9);
    spawns('hydra', 6, 63, 39, 16, 9);
    spawns('frostking', 1, 75, 28, 2, 2);
    // Décor des nouvelles zones (types déjà connus du moteur : tuft, flower, pebble).
    for (let k = 0; k < 50; k++) {
      const tx = 62 + Math.floor(R() * 18), ty = 26 + Math.floor(R() * 24);
      if (this.solid[ty * W + tx] || this.tiles[ty * W + tx] === G.PATH) continue;
      const t = this.tiles[ty * W + tx];
      this.props.push({ type: t === G.SNOW ? (R() < .5 ? 'tuft' : 'pebble') : (R() < .5 ? 'flower' : 'tuft'), x: (tx + R()) * TILE, y: (ty + R()) * TILE, seed: R() });
    }
    // ---- Enclos du village (v4, décoratif) : clôtures en bois + animaux.
    // Cases d'herbe libres du village, hors chemins, maisons, PNJ et nodes.
    // Les clôtures sont solides sur leur propre emprise uniquement ; les
    // animaux ne sont pas solides et n'ont aucune mécanique (pas
    // d'interaction, pas de récolte, pas de combat). Aucune coordonnée
    // existante n'est déplacée : tout est ajouté en fin de build().
    const fenceAt = (tx, ty, o) => {
      if (this.solid[ty * W + tx] || this.tiles[ty * W + tx] === G.PATH) return;
      this.props.push({ type: 'fence', tx, ty, o, x: (tx + .5) * TILE, y: (ty + .5) * TILE, seed: R() });
      this.solid[ty * W + tx] = 1;
    };
    const pen = (x0, y0, x1, y1, gapX) => {
      for (let x = x0; x <= x1; x++) {
        if (x !== gapX) fenceAt(x, y0, x === x0 || x === x1 ? 'c' : 'h');
        fenceAt(x, y1, x === x0 || x === x1 ? 'c' : 'h');
      }
      for (let y = y0 + 1; y < y1; y++) { fenceAt(x0, y, 'v'); fenceAt(x1, y, 'v'); }
    };
    pen(24, 30, 27, 32, 25); // enclos 1 : vache + mouton
    pen(33, 29, 36, 31, 34); // enclos 2 : cochon + poule
    const animal = (kind, tx, ty) => {
      this.props.push({ type: 'animal', kind, x: (tx + .5) * TILE, y: (ty + .5) * TILE, seed: R() });
    };
    animal('cow', 25, 31); animal('sheep', 26, 31);
    animal('pig', 34, 30); animal('chicken', 35, 30);
    // Nettoie le petit décor (touffes, fleurs, cailloux) tombé sous une
    // clôture ou un animal, pour un rendu propre.
    const occupied = new Set();
    for (const p of this.props) if (p.type === 'fence' || p.type === 'animal') occupied.add(Math.floor(p.y / TILE) * W + Math.floor(p.x / TILE));
    this.props = this.props.filter(p => !(p.type === 'tuft' || p.type === 'flower' || p.type === 'pebble') || !occupied.has(Math.floor(p.y / TILE) * W + Math.floor(p.x / TILE)));
  },
  setGate(open) {
    this.gate.open = open;
    for (const y of [41, 42]) this.solid[y * this.W + 44] = open ? 0 : 1;
  },
  isSolidPx(x, y) {
    const tx = Math.floor(x / TILE), ty = Math.floor(y / TILE);
    return tx < 0 || ty < 0 || tx >= this.W || ty >= this.H || this.solid[ty * this.W + tx];
  },
  // A* 8 directions ; si la cible est solide, s'arrête sur une case voisine.
  findPath(sx, sy, gx, gy) {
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
  },
};
