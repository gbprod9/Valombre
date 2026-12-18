// Carte en tuiles + collisions + pathfinding A*.
const G = { GRASS: 0, PATH: 1, WATER: 2, FOREST: 3, STONE: 4, DIRT: 5, CRYPT: 6, DARKFOREST: 7, DEEPSTONE: 8, SNOW: 9, MARSH: 10, BURNT: 11 };
const GROUND_COLORS = ['#4d7c3a', '#b89a63', '#2f6f8f', '#365f2b', '#7d776d', '#6f7a3b', '#4a3b4f', '#22391e', '#5c5346', '#d3e5ef', '#54684f', '#5a3226'];
const WorldMap = {
  W: 112, H: 80, tiles: [], solid: [], props: [], nodes: [], mobSpawns: [], npcs: [], gate: null,
  zones: [
    { key: 'village', name: 'Village de Valombre', x: 20, y: 17, w: 20, h: 14 },
    // v4.7 : Forêt des Murmures rognée à l'est (x3-50) pour laisser la
    // bande nord aux Cimes Gelées (x52-79). La quête 1 reste vraie : des
    // arbres récoltables au nord du village, dans x3-50, y2-15.
    { key: 'forest', name: 'Forêt des Murmures', x: 3, y: 2, w: 48, h: 14 },
    { key: 'mine', name: 'Mine de Roc-Gris', x: 61, y: 16, w: 19, h: 17 },
    { key: 'moors', name: 'Landes sauvages', x: 3, y: 45, w: 39, h: 24 },
    { key: 'crypt', name: 'Crypte du Dragon', x: 63, y: 48, w: 17, h: 12 },
    { key: 'darkforest', name: 'Forêt Sombre', x: 82, y: 1, w: 22, h: 25 },
    { key: 'deepmines', name: 'Mines Profondes', x: 2, y: 70, w: 108, h: 8, danger: 15 },
    // v4.7 : Cimes Gelées déplacées au NORD (y1-15), entre la Forêt des
    // Murmures et la Forêt Sombre ; le Roi des Glaces suit au nord.
    { key: 'peaks', name: 'Cimes Gelées', x: 52, y: 1, w: 28, h: 15, danger: 25 },
    // Antre de Némésis (v4.5) : deux rectangles d'approche (nord et ouest)
    // autour du boss, sans couvrir sa tuile (100, 59) — celle-ci reste
    // dans le Marais des Brumes. Même clé : entrer dans l'un ou l'autre
    // ne déclenche l'avertissement qu'une fois.
    { key: 'nemesis', name: 'Antre de Némésis', x: 96, y: 55, w: 8, h: 3, danger: 50 },
    { key: 'nemesis', name: 'Antre de Némésis', x: 96, y: 58, w: 4, h: 4, danger: 50 },
    { key: 'marsh', name: 'Marais des Brumes', x: 80, y: 50, w: 24, h: 12 },
    // v4.7 : Terres Brûlées, volcaniques, au sud-est (x112-139, y70-99).
    // Ne recouvre ni les Mines Profondes (x2-109) ni aucun chemin.
    { key: 'burnt', name: 'Terres Brûlées', x: 112, y: 70, w: 28, h: 30, danger: 40 },
  ],
  zoneAt(tx, ty) { return this.zones.find(z => tx >= z.x && tx < z.x + z.w && ty >= z.y && ty < z.y + z.h); },
  build() {
    let seed = 7;
    const R = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    const { W, H } = this;
    this.tiles = new Uint8Array(W * H); this.solid = new Uint8Array(W * H);
    const fill = (x0, y0, w, h, t) => { for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) this.tiles[y * W + x] = t; };
    fill(0, 0, W, H, G.GRASS);
    fill(2, 1, 50, 15, G.FOREST); // v4.7 : forêt rognée (x2-51), les Cimes prennent le nord-est
    fill(61, 16, 19, 17, G.STONE);
    fill(2, 45, 41, 24, G.DIRT);
    fill(63, 48, 17, 12, G.CRYPT);
    fill(82, 1, 22, 25, G.DARKFOREST);
    fill(2, 70, 108, 8, G.DEEPSTONE);
    fill(30, 6, 2, 74, G.PATH); fill(20, 24, 78, 2, G.PATH); fill(30, 41, 16, 2, G.PATH);
    fill(89, 25, 2, 37, G.PATH); fill(30, 53, 34, 2, G.PATH); fill(30, 69, 66, 2, G.PATH);
    fill(80, 49, 24, 1, G.PATH);
    fill(26, 21, 10, 8, G.PATH);
    // v4.7 : Grand Lac (remplace l'étang v4.4) : ellipse x1-19, y12-45 sur
    // le bord ouest. Ne recouvre ni le village (x20+), ni le chemin
    // vertical x30, ni aucun PNJ/prop ; le sentier y24-25 commence
    // désormais à x20, à l'est du lac. Les tuiles PATH sont préservées.
    for (let y = 12; y < 46; y++) for (let x = 1; x < 20; x++)
      if (((x - 10) / 9.5) ** 2 + ((y - 28.5) / 17) ** 2 < 1 && this.tiles[y * W + x] !== G.PATH) { this.tiles[y * W + x] = G.WATER; this.solid[y * W + x] = 1; }
    for (let x = 0; x < W; x++) this.solid[x] = this.solid[(H - 1) * W + x] = 1;
    for (let y = 0; y < H; y++) this.solid[y * W] = this.solid[y * W + W - 1] = 1;
    const used = (x, y) => this.solid[y * W + x] || this.tiles[y * W + x] === G.PATH;
    const prop = (type, tx, ty, o = {}) => { this.props.push({ type, tx, ty, x: (tx + .5) * TILE, y: (ty + .5) * TILE, ...o }); this.solid[ty * W + tx] = 1; };
    // maisons
    [[21, 18, '#a8433a'], [36, 18, '#3f6e9e'], [21, 28, '#8a6a2f'], [37, 28, '#6a4b8a']].forEach(([x, y, c]) => {
      this.props.push({ type: 'house', x: (x + 1.5) * TILE, y: (y + 2) * TILE, color: c });
      for (let j = 0; j < 2; j++) for (let i = 0; i < 3; i++) this.solid[(y + j) * W + x + i] = 1;
    });
    prop('anvil', 34, 23); prop('fountain', 28, 22); prop('campfire', 31, 23);
    this.npcs.push({ id: 'elder', name: 'Aldric l\'Ancien', tx: 28, ty: 27, color: '#d8d0c0' });
    this.npcs.push({ id: 'merchant', name: 'Mira la Marchande', tx: 35, ty: 27, color: '#3f9e7a' });
    this.npcs.push({ id: 'ranger', name: 'Sylvain le Rôdeur', tx: 70, ty: 23, color: '#4a6b44' });
    this.npcs.forEach(n => { n.x = (n.tx + .5) * TILE; n.y = (n.ty + .5) * TILE; this.solid[n.ty * W + n.tx] = 1; });
    // mur de la crypte + porte (emprise v4.3 : x62-79, y47-59)
    for (let y = 47; y < 60; y++) { this.tiles[y * W + 62] = G.STONE; if (y < 53 || y > 54) prop('wall', 62, y); }
    for (let x = 62; x < 80; x++) prop('wall', x, 47);
    this.gate = { x: 62 * TILE + 20, y: 54 * TILE, open: false };
    this.setGate(false);
    const scatterNodes = (type, n, x0, y0, w, h) => {
      for (let k = 0, tries = 0; k < n && tries < 900; tries++) {
        const tx = x0 + Math.floor(R() * w), ty = y0 + Math.floor(R() * h);
        if (used(tx, ty) || used(tx - 1, ty) || used(tx + 1, ty)) continue;
        this.nodes.push({ type, def: NODES[type], tx, ty, x: (tx + .5) * TILE, y: (ty + .5) * TILE, alive: true, t: 0, seed: R() });
        this.solid[ty * W + tx] = 1; k++;
      }
    };
    scatterNodes('tree', 44, 8, 4, 40, 10);
    scatterNodes('oak', 26, 3, 2, 44, 10);
    scatterNodes('magic', 16, 8, 4, 40, 10); // v4.7 : repliés dans la forêt rognée (ex x50-75, devenus Cimes)
    scatterNodes('copper', 20, 62, 17, 17, 15);
    scatterNodes('iron', 16, 66, 17, 12, 15);
    scatterNodes('mithril', 12, 70, 17, 9, 15);
    const spawns = (type, n, x0, y0, w, h) => {
      for (let k = 0; k < n;) { const tx = x0 + Math.floor(R() * w), ty = y0 + Math.floor(R() * h);
        if (this.solid[ty * W + tx]) continue; this.mobSpawns.push({ type, tx, ty }); k++; }
    };
    spawns('slime', 16, 20, 46, 22, 8);
    spawns('wolf', 14, 4, 48, 30, 12);
    spawns('skeleton', 10, 64, 49, 10, 10);
    spawns('dragon', 1, 76, 55, 2, 2);
    for (let k = 0; k < 380; k++) {
      const tx = 1 + Math.floor(R() * (W - 2)), ty = 1 + Math.floor(R() * (H - 2)), t = this.tiles[ty * W + tx];
      if (this.solid[ty * W + tx] || t === G.PATH) continue;
      this.props.push({ type: t === G.STONE || t === G.CRYPT ? 'pebble' : R() < .3 ? 'flower' : 'tuft', x: (tx + R()) * TILE, y: (ty + R()) * TILE, seed: R() });
    }
    // Nouvelles zones : ajoutées APRÈS le décor existant pour ne pas déplacer
    // les placements déterministes (même graine) du monde d'origine.
    scatterNodes('darkwood', 18, 83, 2, 18, 22);
    scatterNodes('obsidian', 16, 4, 71, 104, 6);
    spawns('shadow', 10, 83, 3, 18, 20);
    spawns('treant', 8, 83, 3, 18, 20);
    spawns('bat', 10, 5, 71, 100, 6);
    spawns('golem', 9, 5, 71, 100, 6);
    spawns('wraith', 1, 92, 73, 3, 3);
    // ---- Nouvelles zones v4 : Marais des Brumes (x80-103, y50-61) et,
    // depuis v4.7, Cimes Gelées au NORD (x52-79, y1-15). Région intérieure
    // vide du monde d'origine : aucune coordonnée du village n'est décalée.
    // Sols neufs, puis chemins d'accès : le sentier vertical x89-90 descend
    // de la Forêt Sombre jusqu'au Marais, le sentier y49 relie les deux
    // zones d'est en ouest, et le sentier x65-66 monte du sentier y24-25
    // jusqu'aux Cimes Gelées.
    fill(52, 1, 28, 15, G.SNOW);
    fill(65, 16, 2, 9, G.PATH);
    fill(80, 50, 24, 12, G.MARSH);
    // PNJ guide des nouvelles zones, au croisement du sentier vertical
    // x89-90 et du sentier y49 (angle nord-ouest du croisement).
    this.npcs.push({ id: 'guide', name: 'Nils le Guide', tx: 88, ty: 48, color: '#7ab8d9' });
    const guide = this.npcs[this.npcs.length - 1];
    guide.x = (guide.tx + .5) * TILE; guide.y = (guide.ty + .5) * TILE;
    this.solid[guide.ty * W + guide.tx] = 1;
    // v4.7 : bois givrés / glace / loups / yétis / Roi des Glaces au nord.
    scatterNodes('frostwood', 14, 53, 2, 26, 12);
    scatterNodes('ice', 12, 53, 2, 26, 12);
    scatterNodes('mistwood', 14, 81, 51, 20, 9);
    scatterNodes('crystal', 12, 81, 51, 20, 9);
    spawns('frostwolf', 10, 53, 2, 26, 12);
    spawns('yeti', 8, 53, 2, 26, 12);
    spawns('wisp', 9, 81, 51, 20, 9);
    spawns('hydra', 8, 81, 51, 20, 9);
    spawns('frostking', 1, 66, 8, 2, 2); // v4.7 : Roi des Glaces au nord (ex 93,28)
    // Décor des nouvelles zones (types déjà connus du moteur : tuft, flower, pebble).
    // v4.7 : le Marais seul ici ; les Cimes ont leur propre boucle ci-dessous.
    for (let k = 0; k < 40; k++) {
      const tx = 80 + Math.floor(R() * 24), ty = 50 + Math.floor(R() * 12);
      if (this.solid[ty * W + tx] || this.tiles[ty * W + tx] === G.PATH) continue;
      this.props.push({ type: R() < .5 ? 'flower' : 'tuft', x: (tx + R()) * TILE, y: (ty + R()) * TILE, seed: R() });
    }
    for (let k = 0; k < 40; k++) {
      const tx = 52 + Math.floor(R() * 28), ty = 1 + Math.floor(R() * 15);
      if (this.solid[ty * W + tx] || this.tiles[ty * W + tx] === G.PATH) continue;
      this.props.push({ type: R() < .5 ? 'tuft' : 'pebble', x: (tx + R()) * TILE, y: (ty + R()) * TILE, seed: R() });
    }
    // ---- Terres nouvelles v4.3 (carte 112x80) : bande sauvage du sud
    // (entre les Landes et les Mines Profondes) et frange est, pour que la
    // carte agrandie ne soit pas que des bordures vides.
    scatterNodes('tree', 10, 8, 63, 40, 6);
    scatterNodes('oak', 6, 104, 4, 7, 10);
    spawns('wolf', 6, 10, 63, 36, 6);
    spawns('wolf', 4, 104, 28, 7, 14);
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
    // ---- Points de pêche (v4.4, Grand Lac v4.7) : sur des tuiles d'eau en
    // bordure du lac (tuile WATER avec une tuile voisine marchable), pour
    // que le joueur puisse s'en approcher depuis la rive. Placés en fin de
    // build() pour ne pas déplacer les placements déterministes existants.
    // La tuile d'eau est déjà solide : le noeud l'est donc aussi, comme
    // les autres.
    const fishSpots = (type, n) => {
      for (let k = 0, tries = 0; k < n && tries < 900; tries++) {
        const tx = 2 + Math.floor(R() * 18), ty = 12 + Math.floor(R() * 34);
        if (this.tiles[ty * W + tx] !== G.WATER) continue;
        const shore = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => {
          const nx = tx + dx, ny = ty + dy;
          return nx >= 0 && ny >= 0 && nx < W && ny < H && !this.solid[ny * W + nx] && this.tiles[ny * W + nx] !== G.WATER;
        });
        if (!shore) continue;
        if (this.nodes.some(o => o.tx === tx && o.ty === ty)) continue;
        this.nodes.push({ type, def: NODES[type], tx, ty, x: (tx + .5) * TILE, y: (ty + .5) * TILE, alive: true, t: 0, seed: R() });
        k++;
      }
    };
    fishSpots('fish', 16);
    fishSpots('salmon', 8);
    fishSpots('trout', 6); // v4.7 : truites du Grand Lac
    // Pommiers (v4.4) : dans la forêt, même région que les arbres.
    scatterNodes('appletree', 14, 8, 4, 40, 10);
    // Extension v4.4 : 140x100, mine agrandie (voir expand()).
    this.expand();
  },
  // ---- Extension v4.4 : carte 112x80 -> 140x100, mine plus vaste. La
  // génération d'origine est gelée à 112x80 (placements inchangés) : on
  // élargit les tableaux, on efface les anciennes bordures est/sud (qui
  // ne sont que la boucle de bordure, aucun contenu dessus), et le contenu
  // neuf est placé avec une graine séparée (11) dans les marges neuves.
  expand() {
    const W0 = 112, H0 = 80, W2 = 140, H2 = 100;
    const tiles2 = new Uint8Array(W2 * H2), solid2 = new Uint8Array(W2 * H2);
    for (let y = 0; y < H0; y++) for (let x = 0; x < W0; x++) {
      tiles2[y * W2 + x] = this.tiles[y * W0 + x];
      solid2[y * W2 + x] = this.solid[y * W0 + x];
    }
    this.tiles = tiles2; this.solid = solid2; this.W = W2; this.H = H2;
    // Anciennes bordures est (x111) et sud (y79) : effacées (bordure seule).
    for (let y = 0; y < H0; y++) this.solid[y * W2 + (W0 - 1)] = 0;
    for (let x = 0; x < W0; x++) this.solid[(H0 - 1) * W2 + x] = 0;
    // Nouvelles bordures.
    for (let x = 0; x < W2; x++) this.solid[x] = this.solid[(H2 - 1) * W2 + x] = 1;
    for (let y = 0; y < H2; y++) this.solid[y * W2] = this.solid[y * W2 + W2 - 1] = 1;
    const fill = (x0, y0, w, h, t) => { for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) this.tiles[y * W2 + x] = t; };
    // Est : forêt prolongée (x112-139, y1-25). Sud : Mines Profondes
    // prolongées (x2-110, y80-98, DEEPSTONE). Sentiers prolongés.
    fill(112, 1, 28, 25, G.FOREST);
    fill(2, 80, 108, 18, G.DEEPSTONE);
    // v4.7 : Terres Brûlées au sud-est (x112-139, y70-99, BURNT).
    fill(112, 70, 28, 30, G.BURNT);
    fill(30, 80, 2, 19, G.PATH);
    fill(98, 24, 42, 2, G.PATH);
    const dm = this.zones.find(z => z.key === 'deepmines'); if (dm) dm.h = 28;
    this.zones.push({ key: 'eastwood', name: "Bois de l'Est", x: 112, y: 1, w: 28, h: 25 });
    let seed = 11;
    const R = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    const used = (x, y) => this.solid[y * W2 + x] || this.tiles[y * W2 + x] === G.PATH;
    const scatterNodes = (type, n, x0, y0, w, h) => {
      for (let k = 0, tries = 0; k < n && tries < 900; tries++) {
        const tx = x0 + Math.floor(R() * w), ty = y0 + Math.floor(R() * h);
        if (used(tx, ty) || used(tx - 1, ty) || used(tx + 1, ty)) continue;
        this.nodes.push({ type, def: NODES[type], tx, ty, x: (tx + .5) * TILE, y: (ty + .5) * TILE, alive: true, t: 0, seed: R() });
        this.solid[ty * W2 + tx] = 1; k++;
      }
    };
    const spawns = (type, n, x0, y0, w, h) => {
      for (let k = 0; k < n;) { const tx = x0 + Math.floor(R() * w), ty = y0 + Math.floor(R() * h);
        if (this.solid[ty * W2 + tx]) continue; this.mobSpawns.push({ type, tx, ty }); k++; }
    };
    scatterNodes('tree', 20, 114, 3, 24, 12);
    scatterNodes('oak', 10, 114, 3, 24, 12);
    scatterNodes('magic', 6, 114, 3, 24, 12);
    scatterNodes('appletree', 8, 114, 3, 24, 12);
    scatterNodes('obsidian', 14, 4, 81, 104, 16);
    spawns('bat', 8, 4, 81, 104, 16);
    spawns('golem', 6, 4, 81, 104, 16);
    // ---- Boss de haut niveau v4.5 (travailleur 2) : placements fixes,
    // ajoutés APRÈS les spawns ci-dessus pour ne pas déplacer leurs
    // placements déterministes (même graine 11). Aucun spawn existant
    // n'est déplacé. Le boss 99 (Némésis) est au bord est du Marais des
    // Brumes — le travailleur 3 y placera sa zone dangereuse.
    // v4.7 : Brasier déménage dans les Terres Brûlées (ex 55,92, Mines
    // Profondes), avec des élémentaires de feu (mob 'ember', lvl 35).
    spawns('brasier', 1, 124, 84, 2, 2);  // Terres Brûlées (BURNT)
    spawns('ember', 8, 114, 72, 24, 26);  // Terres Brûlées
    spawns('goliath', 1, 125, 14, 2, 2); // Bois de l'Est
    spawns('nemesis', 1, 100, 58, 2, 2);  // bord est du Marais des Brumes
    for (let k = 0; k < 60; k++) {
      const tx = 112 + Math.floor(R() * 27), ty = 1 + Math.floor(R() * 97);
      if (this.solid[ty * W2 + tx] || this.tiles[ty * W2 + tx] === G.PATH) continue;
      const t = this.tiles[ty * W2 + tx];
      // v4.7 : cailloux aussi sur les Terres Brûlées (fissures de lave).
      this.props.push({ type: t === G.DEEPSTONE || t === G.BURNT ? 'pebble' : R() < .3 ? 'flower' : 'tuft', x: (tx + R()) * TILE, y: (ty + R()) * TILE, seed: R() });
    }
  },
  setGate(open) {
    this.gate.open = open;
    for (const y of [53, 54]) this.solid[y * this.W + 62] = open ? 0 : 1;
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
