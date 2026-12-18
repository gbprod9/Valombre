// Dessin d'un personnage avec équipement + cosmétiques. Partagé par la carte ET les aperçus.
// Origine (0,0) = pieds du personnage. Style pixel art : aplats, contours
// francs et touches carrées, aucun lissage.
// Mini-système de sprites en grille de pixels : chaque ligne est une rangée
// de pixels, chaque caractère une couleur de la palette ('.' = transparent).
function drawPixels(c, rows, pal, px) {
  for (let y = 0; y < rows.length; y++) {
    const row = rows[y];
    for (let x = 0; x < row.length; x++) {
      const col = pal[row[x]];
      if (!col) continue;
      c.fillStyle = col; c.fillRect(x * px, y * px, px, px);
    }
  }
}
function drawAura(c, id, t, front) {
  const cos = COSMETICS[id]; if (!cos) return;
  const col = cos.color;
  if (!front) {
    const g = c.createRadialGradient(0, -8, 2, 0, -8, 46);
    g.addColorStop(0, col + 'aa'); g.addColorStop(1, col + '00');
    c.fillStyle = g; c.beginPath(); c.ellipse(0, -10, 46, 52, 0, 0, 7); c.fill();
    c.strokeStyle = col; c.lineWidth = 2; c.globalAlpha = .7;
    c.beginPath(); c.ellipse(0, 2, 28 + Math.sin(t * 3) * 3, 11, 0, 0, 7); c.stroke(); c.globalAlpha = 1;
  }
  for (let i = 0; i < 10; i++) {
    const a = t * 1.5 + i * .628, isFront = Math.sin(a) > 0;
    if (isFront !== front) continue;
    const rise = (t * .5 + i * .37) % 1;
    c.globalAlpha = 1 - rise; c.fillStyle = i % 3 ? col : '#fff';
    c.fillRect(Math.cos(a) * 26 - 2, Math.sin(a) * 9 - rise * 62 - 2, 4, 4);
  }
  c.globalAlpha = 1;
}
function drawCharacter(c, o) {
  const { gear = {}, cosmetics = {}, t = 0, walk = 0, moving = false, swing = 0, dir = 1, hurt = 0, npc = null, tool = 'sword' } = o;
  const skin = COSMETICS[cosmetics.skin]?.look;
  const L = skin || {
    body: ITEMS[gear.body]?.color || o.shirt || '#4a6fa5', trim: '#3b2f25',
    head: ITEMS[gear.head]?.color, hat: gear.head ? 'helm' : null, weapon: ITEMS[gear.weapon]?.color,
  };
  c.fillStyle = 'rgba(0,0,0,.28)'; c.beginPath(); c.ellipse(0, 2, 16, 6, 0, 0, 7); c.fill();
  if (cosmetics.aura) drawAura(c, cosmetics.aura, t, false);
  c.save(); c.scale(dir, 1);
  const s = moving ? Math.sin(walk) : 0, bob = moving ? Math.abs(s) * 2.5 : Math.sin(t * 2.2);
  c.translate(0, -bob);
  if (L.cape) {
    c.fillStyle = L.cape; c.beginPath(); c.moveTo(-6, -36); c.lineTo(6, -36);
    c.quadraticCurveTo(2, -10, -8 - (moving ? 12 : 3), -2 + Math.sin(t * 5) * 2);
    c.lineTo(-22 - (moving ? 8 : 0), -6); c.closePath(); c.fill();
    c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(-6, -36, 12, 3);
  }
  // Jambes + bottes en pixel art.
  c.fillStyle = L.trim;
  c.fillRect(-8 + s * 3, -13, 6, 14); c.fillRect(2 - s * 3, -13, 6, 14);
  c.fillStyle = '#2b2118';
  c.fillRect(-8 + s * 3, -4, 6, 4); c.fillRect(2 - s * 3, -4, 6, 4);
  // Torse : tunique, col, ceinture à boucle, manches.
  c.fillStyle = L.body; c.beginPath(); c.roundRect(-12, -38, 24, 28, 7); c.fill();
  c.fillStyle = 'rgba(255,255,255,.14)'; c.beginPath(); c.roundRect(-9, -35, 7, 20, 4); c.fill();
  c.fillStyle = 'rgba(0,0,0,.28)'; c.fillRect(-12, -38, 24, 3);
  c.fillStyle = L.trim; c.fillRect(-12, -18, 24, 4);
  c.fillStyle = '#ffd257'; c.fillRect(-2, -19, 4, 6);
  c.fillStyle = L.body; c.fillRect(-14, -36, 4, 10); c.fillRect(10, -36, 4, 10);
  // Épaulières quand une armure est portée.
  if (gear.body) { c.fillStyle = L.trim; c.fillRect(-14, -40, 7, 4); c.fillRect(7, -40, 7, 4); }
  // Tête : peau, cheveux en pixels, yeux qui regardent la direction de marche.
  c.fillStyle = '#f1c39b'; c.beginPath(); c.arc(0, -49, 13, 0, 7); c.fill();
  c.fillStyle = 'rgba(255,255,255,.18)'; c.fillRect(-8, -58, 5, 5);
  if (L.hat === 'helm' || L.hat === 'horns') {
    c.fillStyle = L.head; c.beginPath(); c.arc(0, -51, 15, Math.PI, 0); c.lineTo(15, -45); c.lineTo(-15, -45); c.fill();
    c.fillStyle = L.trim; c.fillRect(-15, -48, 30, 3);
    c.fillStyle = 'rgba(255,255,255,.25)'; c.fillRect(-11, -60, 4, 4);
    if (L.hat === 'horns') { c.fillStyle = '#f4e6c1'; for (const k of [-1, 1]) { c.beginPath(); c.moveTo(k * 8, -61); c.quadraticCurveTo(k * 26, -70, k * 20, -86); c.quadraticCurveTo(k * 13, -71, k * 3, -65); c.fill(); } }
  } else if (L.hat === 'crown') {
    c.fillStyle = '#5a3418'; c.beginPath(); c.arc(0, -53, 13, Math.PI, 0); c.fill();
    c.fillStyle = L.head; c.beginPath(); c.moveTo(-13, -56); [[-13, -74], [-6, -64], [0, -77], [6, -64], [13, -74], [13, -56]].forEach(p => c.lineTo(...p)); c.fill();
    c.fillStyle = '#fff'; c.fillRect(-2, -70, 3, 3);
  } else if (L.hat === 'lamp') {
    c.fillStyle = L.head; c.beginPath(); c.arc(0, -53, 15, Math.PI, 0); c.fill(); c.fillRect(-18, -55, 36, 4);
    const g = c.createRadialGradient(10, -61, 1, 10, -61, 24); g.addColorStop(0, '#fffbe0ee'); g.addColorStop(1, '#fffbe000');
    c.fillStyle = g; c.beginPath(); c.arc(10, -61, 24, 0, 7); c.fill();
  } else {
    // Cheveux en pixels : frange en escalier.
    c.fillStyle = '#5a3418'; c.beginPath(); c.arc(0, -53, 13.5, Math.PI * .95, Math.PI * 2.05); c.fill();
    c.fillStyle = '#4a2c14'; c.fillRect(-11, -62, 4, 4); c.fillRect(-5, -64, 4, 4); c.fillRect(3, -63, 4, 4); c.fillRect(9, -60, 3, 3);
  }
  if (npc === 'elder') { // barbe blanche + bâton à orbe
    c.fillStyle = '#e8e8e8'; c.beginPath(); c.roundRect(-9, -43, 18, 17, 6); c.fill();
    c.fillStyle = '#cfcfcf'; c.fillRect(-9, -43, 18, 3);
    c.strokeStyle = '#6b4a2b'; c.lineWidth = 3; c.beginPath(); c.moveTo(-16, -8); c.lineTo(-16, -52); c.stroke();
    c.fillStyle = '#b36bff'; c.beginPath(); c.arc(-16, -56, 4, 0, 7); c.fill();
    c.fillStyle = '#e4c6ff'; c.fillRect(-18, -58, 3, 3);
  } else if (npc === 'merchant') { // tablier + bourse
    c.fillStyle = '#2f7a4f'; c.beginPath(); c.roundRect(-10, -30, 20, 18, 4); c.fill();
    c.fillStyle = '#ffd257'; c.beginPath(); c.arc(0, -20, 4, 0, 7); c.fill();
    c.fillStyle = '#fff'; c.fillRect(-2, -22, 2, 2);
  } else if (npc === 'ranger') { // capuche + arc
    c.fillStyle = '#3d5a3a'; c.beginPath(); c.arc(0, -52, 14.5, Math.PI, 0); c.fill();
    c.fillStyle = '#3d5a3a'; c.beginPath(); c.moveTo(-14, -52); c.lineTo(-19, -37); c.lineTo(-9, -44); c.fill();
    c.strokeStyle = '#7a5c33'; c.lineWidth = 2.5; c.beginPath(); c.arc(14, -30, 16, -1.2, 1.2); c.stroke();
  } else if (npc === 'guide') {
    // Nils le Guide : parka bleue à fourrure, lanterne au bâton, bottes de neige.
    c.fillStyle = '#7ab8d9'; c.beginPath(); c.arc(0, -52, 14.5, Math.PI, 0); c.fill();
    c.fillStyle = '#eaf6ff'; c.beginPath(); c.arc(0, -52, 14.5, Math.PI * 1.05, Math.PI * 1.95); c.fill();
    c.fillStyle = '#7ab8d9'; c.beginPath(); c.arc(0, -50, 12, Math.PI, 0); c.fill();
    c.fillStyle = '#eaf6ff'; c.fillRect(-13, -38, 26, 3);
    c.fillStyle = '#5a8aa8'; c.fillRect(-12, -18, 24, 4);
    c.strokeStyle = '#5d3d20'; c.lineWidth = 3; c.beginPath(); c.moveTo(-17, -6); c.lineTo(-17, -50); c.stroke();
    c.fillStyle = '#ffd98a'; c.fillRect(-20, -58, 6, 8);
    c.fillStyle = '#fffbe0'; c.fillRect(-19, -56, 4, 4);
    c.fillStyle = '#eaf6ff'; c.fillRect(-8 + s * 3, -4, 6, 4); c.fillRect(2 - s * 3, -4, 6, 4);
  }
  // Yeux : blancs + pupilles qui regardent dans la direction de marche.
  const px = dir * 1.6;
  c.fillStyle = '#fff';
  c.beginPath(); c.arc(2, -44, 3.1, 0, 7); c.arc(9, -44, 3.1, 0, 7); c.fill();
  c.fillStyle = L.eyes || '#221a14';
  c.beginPath(); c.arc(2 + px, -44, 1.7, 0, 7); c.arc(9 + px, -44, 1.7, 0, 7); c.fill();
  if (npc === 'guide') { c.fillStyle = '#7ab8d9'; c.fillRect(-1, -48, 8, 2); c.fillRect(6, -48, 8, 2); }
  if (hurt > 0) { // coup reçu : flash rouge sur le visage + yeux en X
    c.fillStyle = `rgba(255,42,26,${hurt * .5})`;
    c.beginPath(); c.arc(0, -49, 14, 0, 7); c.fill();
    c.strokeStyle = '#3d0500'; c.lineWidth = 2;
    for (const ex of [2, 9]) {
      c.beginPath(); c.moveTo(ex - 2.5, -46.5); c.lineTo(ex + 2.5, -41.5); c.moveTo(ex + 2.5, -46.5); c.lineTo(ex - 2.5, -41.5); c.stroke();
    }
  }
  // Outil visible : épée, hache, pioche ou canne à pêche, dans la couleur
  // de l'objet équipé du slot. Sans outil dans le slot demandé, repli sur
  // l'épée si équipée.
  let toolKind = tool, toolColor = null;
  if (toolKind === 'axe') toolColor = ITEMS[gear.axe]?.color || null;
  else if (toolKind === 'pick') toolColor = ITEMS[gear.pick]?.color || null;
  else if (toolKind === 'rod') toolColor = ITEMS[gear.rod]?.color || null;
  else toolColor = L.weapon || null;
  if (!toolColor && toolKind !== 'sword') { toolKind = 'sword'; toolColor = L.weapon || null; }
  c.save(); c.translate(13, -27); c.rotate(swing ? -1.6 + (1 - swing) * 2.9 : .35 + s * .25);
  if (toolColor) {
    // Poignée commune aux trois outils.
    c.fillStyle = '#4a3222'; c.fillRect(-2, -10, 4, 14);
    c.strokeStyle = 'rgba(0,0,0,.45)'; c.lineWidth = 1;
    if (toolKind === 'axe') {
      // Manche + tête en éventail d'un côté.
      c.fillStyle = '#4a3222'; c.fillRect(-2, -36, 4, 26);
      c.fillStyle = '#ffd257'; c.fillRect(-2, -13, 4, 4);
      c.fillStyle = toolColor;
      c.beginPath(); c.moveTo(2, -38); c.lineTo(20, -34); c.lineTo(22, -18); c.lineTo(2, -20); c.closePath(); c.fill(); c.stroke();
      c.fillStyle = 'rgba(255,255,255,.55)'; c.fillRect(4, -34, 3, 12);
    } else if (toolKind === 'pick') {
      // Manche + tête en croissant à deux pointes.
      c.fillStyle = '#4a3222'; c.fillRect(-2, -36, 4, 26);
      c.fillStyle = '#ffd257'; c.fillRect(-2, -13, 4, 4);
      c.fillStyle = toolColor;
      c.beginPath(); c.moveTo(-18, -24); c.quadraticCurveTo(0, -48, 18, -24); c.lineTo(13, -19); c.quadraticCurveTo(0, -38, -13, -19); c.closePath(); c.fill(); c.stroke();
    } else if (toolKind === 'rod') {
      // Canne à pêche : long manche fin + ligne courbe + bouchon.
      c.fillStyle = '#4a3222'; c.fillRect(-2, -52, 4, 42);
      c.fillStyle = '#ffd257'; c.fillRect(-2, -13, 4, 4);
      c.strokeStyle = toolColor; c.lineWidth = 2;
      c.beginPath(); c.moveTo(0, -52); c.quadraticCurveTo(14, -46, 12, -28); c.stroke();
      c.fillStyle = '#ff5d5d'; c.beginPath(); c.arc(12, -25, 3, 0, 7); c.fill();
    } else {
      // Épée : lame actuelle, inchangée.
      c.fillStyle = L.trim; c.fillRect(-8, -13, 16, 4);
      c.fillStyle = '#ffd257'; c.fillRect(-2, -13, 4, 4);
      c.fillStyle = toolColor;
      c.beginPath(); c.moveTo(-4, -13); c.lineTo(-4, -42); c.lineTo(0, -50); c.lineTo(4, -42); c.lineTo(4, -13); c.closePath(); c.fill(); c.stroke();
      c.fillStyle = 'rgba(255,255,255,.55)'; c.fillRect(-2, -40, 2, 24);
    }
  }
  c.fillStyle = '#f1c39b'; c.beginPath(); c.arc(0, 0, 5.5, 0, 7); c.fill();
  c.restore(); c.restore();
  if (cosmetics.aura) drawAura(c, cosmetics.aura, t, true);
}
function drawPet(c, id, t, dir, moving) {
  const cos = COSMETICS[id]; if (!cos) return;
  const { kind, color } = cos;
  const hop = kind === 'wisp' || kind === 'dragon' ? 26 + Math.sin(t * 3) * 5 : moving ? Math.abs(Math.sin(t * 10)) * 7 : 0;
  c.fillStyle = 'rgba(0,0,0,.22)'; c.beginPath(); c.ellipse(0, 2, 12, 4.5, 0, 0, 7); c.fill();
  c.save(); c.scale(dir, 1); c.translate(0, -hop);
  const circ = (x, y, r, f) => { c.fillStyle = f; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
  const poly = (f, pts) => { c.fillStyle = f; c.beginPath(); pts.forEach(p => c.lineTo(...p)); c.fill(); };
  if (kind === 'wisp') {
    const g = c.createRadialGradient(0, -12, 1, 0, -12, 30); g.addColorStop(0, '#fff'); g.addColorStop(.3, color + 'cc'); g.addColorStop(1, color + '00');
    circ(0, -12, 30, g); circ(3, -14, 2.2, '#2a1540'); circ(-4, -14, 2.2, '#2a1540');
  } else if (kind === 'golem') {
    c.fillStyle = '#b98a12'; c.fillRect(-11, -6, 8, 7); c.fillRect(3, -6, 8, 7);
    c.fillStyle = color; c.beginPath(); c.roundRect(-15, -31, 30, 27, 8); c.fill();
    circ(-4, -20, 3, '#3a2a00'); circ(7, -20, 3, '#3a2a00'); poly('#fff8cf', [[-8, -31], [-2, -42], [3, -31]]);
  } else if (kind === 'cat') {
    c.strokeStyle = color; c.lineWidth = 5; c.lineCap = 'round'; c.beginPath(); c.moveTo(-12, -10); c.quadraticCurveTo(-30, -14, -22, -32 + Math.sin(t * 4) * 4); c.stroke();
    c.fillStyle = color; c.beginPath(); c.ellipse(-3, -9, 15, 10, 0, 0, 7); c.fill();
    circ(10, -22, 11, color); poly(color, [[1, -28], [3, -41], [10, -31]]); poly(color, [[11, -31], [19, -41], [20, -27]]);
    circ(8, -23, 2, '#1d2b12'); circ(16, -23, 2, '#1d2b12'); circ(13, -17, 1.8, '#e4677a');
  } else {
    const f = Math.sin(t * 9) * 10;
    poly('#8f1c15', [[-5, -16], [-34, -38 + f], [-24, -10]]);
    c.fillStyle = color; c.beginPath(); c.ellipse(0, -11, 17, 11, 0, 0, 7); c.fill();
    poly(color, [[-14, -10], [-33, 0], [-12, -2]]);
    circ(16, -25, 12, color); poly('#f4e6c1', [[10, -34], [8, -47], [17, -36]]); poly('#f4e6c1', [[19, -36], [25, -47], [26, -33]]);
    circ(20, -28, 2.6, '#ffe14d'); poly('#c0392f', [[3, -15], [30, -43 - f], [12, -7]]);
    c.fillStyle = '#ffc98a'; c.beginPath(); c.ellipse(2, -7, 10, 5, 0, 0, 7); c.fill();
  }
  c.restore();
}
