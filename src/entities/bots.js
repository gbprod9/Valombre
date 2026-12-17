// Joueurs simulés. Pour le multijoueur : remplacer BotManager par un NetManager (WebSocket)
// qui remplit la même liste `actors` avec { x, y, name, cosmetics, gear, ... }.
const BotManager = {
  actors: [],
  lines: ['gz !', 'qqn vend du fer ?', 'lvl up enfin', 'ce loup m\'a eu', 'joli dragonnet', 'on fait la crypte ?', 'je farm le cuivre', 'salut', 'trop beau ce skin', 'encore 2 niveaux'],
  // Lignes anglaises (même ordre, même ton) : choisies selon la langue courante.
  lines_en: EN_NAMES.botLines,
  init() {
    const defs = [
      ['xX_Kael_Xx', 'wood', { skin: 'skin_royal', pet: 'pet_cat', trail: 'trail_flowers' }],
      ['BucheronMTL', 'wood', {}],
      ['Zoé_la_fée', 'wood', { aura: 'aura_frost', pet: 'pet_wisp' }],
      ['Pioche99', 'mining', { skin: 'skin_miner', pet: 'pet_golem' }],
      ['TiGuy', 'mining', { trail: 'trail_gold' }],
      ['Morgane', 'combat', { skin: 'skin_obsidian', aura: 'aura_void' }],
      ['NoobSlayer', 'combat', {}],
      ['DracoQc', 'wander', { skin: 'skin_dragon', aura: 'aura_flame', pet: 'pet_dragon', trail: 'trail_embers' }],
      ['Léo', 'wander', { pet: 'pet_cat' }],
      ['Farfadet', 'deep', { aura: 'aura_frost', pet: 'pet_wisp' }],
    ];
    this.actors = defs.map(([name, job, cosmetics], i) => {
      let p = { x: (28 + i % 5) * TILE, y: 25 * TILE };
      if (job === 'wood') { const n = pick(WorldMap.nodes.filter(n => n.type === 'tree')); if (n) p = { x: n.x, y: 16.5 * TILE }; }
      if (job === 'mining') p = { x: (41 + i % 2) * TILE, y: 25 * TILE };
      if (job === 'deep') p = { x: 40 * TILE, y: 53 * TILE };
      if (job === 'combat') p = { x: (30 + i % 3) * TILE, y: 35 * TILE };
      const b = new Actor(p.x, p.y, rand(95, 130));
      return Object.assign(b, { kind: 'bot', name, job, cosmetics, t: rand(0, 2), task: null, say: null, sayT: 0, origin: { ...p },
        gear: { weapon: pick(['sword1', 'sword2', 'sword3']), body: pick(['armor1', 'armor2', null]), head: pick(['helm1', null]) } });
    });
  },
  update(dt) {
    for (const b of this.actors) {
      b.animate(dt);
      b.sayT -= dt;
      if (b.sayT <= 0) { b.sayT = rand(7, 22); if (b.say) b.say = null; else if (Math.random() < .55) { b.say = pick(I18N.lang === 'en' ? this.lines_en : this.lines); b.sayT = 3; } }
      b.moving = b.followPath(dt);
      if (b.moving) continue;
      b.t -= dt;
      const tk = b.task;
      if (tk) {
        const ok = tk.alive && dist(b, tk) < 90;
        // Ne vole pas la cible du joueur : s'il combat ce monstre ou récolte ce nœud, le bot passe son chemin.
        if (!ok || b.t <= -9 || (Game.action && Game.action.t === tk)) { b.task = null; b.t = rand(.5, 2); continue; }
        b.dir = tk.x > b.x ? 1 : -1;
        if (b.cd <= 0) { b.cd = 1.2; b.swing = 1;
          if (tk.kind === 'mob') { tk.hp -= tk.def.hp / 5; tk.flash = .15; tk.target = b;
            if (tk.hp <= 0) { tk.alive = false; tk.t = tk.def.respawn; b.task = null; } }
        }
        if (tk.kind !== 'mob' && b.t <= -rand(3, 6)) { tk.alive = false; tk.t = tk.def.respawn; b.task = null; }
        continue;
      }
      if (b.t > 0) continue;
      let pool = [];
      if (b.job === 'wood') pool = WorldMap.nodes.filter(n => n.alive && (n.type === 'tree' || n.type === 'darkwood'));
      if (b.job === 'mining') pool = WorldMap.nodes.filter(n => n.alive && (n.type === 'copper' || n.type === 'obsidian'));
      if (b.job === 'deep') pool = WorldMap.nodes.filter(n => n.alive && n.type === 'obsidian');
      if (b.job === 'combat') pool = Game.mobs.filter(m => m.alive && (m.type === 'slime' || m.type === 'shadow') && !m.target);
      if (pool.length) {
        pool.sort((a, c) => dist(b, a) - dist(b, c));
        const n = pool[randi(0, Math.min(3, pool.length - 1))];
        b.goTo(n.x, n.y);
        if (b.path.length || dist(b, n) < 90) { b.task = n; b.t = 0; } else b.t = 2;
      } else {
        b.goTo(b.origin.x + rand(-260, 260), b.origin.y + rand(-160, 160)); b.t = rand(1.5, 4);
      }
    }
  },
};
