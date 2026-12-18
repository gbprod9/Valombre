// Joueurs simulés. Pour le multijoueur : remplacer BotManager par un NetManager (WebSocket)
// qui remplit la même liste `actors` avec { x, y, name, cosmetics, gear, ... }.
// Bots hostiles (v4.5) : gardent leur poste dans les zones dangereuses et
// attaquent le joueur à vue. Liste séparée de `actors` (les 10 bots neutres)
// : ils n'ont ni métier, ni commerce, ni répliques, et le compte des bots
// neutres reste à 10.
const HOSTILE_AGGRO = 200; // ~5 tuiles : rayon d'aggro à vue
const HOSTILE_LEASH = 330; // ~8 tuiles : au-delà, le bot lâche prise et retourne à son poste
const BotManager = {
  actors: [],
  hostiles: [],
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
      if (job === 'mining') p = { x: (66 + i % 2) * TILE, y: 25 * TILE };
      if (job === 'deep') p = { x: 60 * TILE, y: 73 * TILE };
      if (job === 'combat') p = { x: (30 + i % 3) * TILE, y: 48 * TILE };
      const b = new Actor(p.x, p.y, rand(95, 130));
      return Object.assign(b, { kind: 'bot', name, job, cosmetics, t: rand(0, 2), task: null, say: null, sayT: 0, origin: { ...p },
        duel: false, duelHp: null, duelMax: 0, duelAtk: 0,
        gear: { weapon: pick(['sword1', 'sword2', 'sword3']), body: pick(['armor1', 'armor2', null]), head: pick(['helm1', null]) } });
    });
    // Bots hostiles : [nom, niveau, tuile x, tuile y, cosmétiques].
    // Mines Profondes (2), Cimes Gelées (1, nord-ouest — loin du Roi des
    // Glaces, au nord, pour ne pas interrompre son combat, hors de la
    // route Crypte -> Forêt Sombre qui passe bien au sud des Cimes, et
    // loin de la Mine de Roc-Gris comme du sentier de glisse : un poste
    // au sud-est des Cimes (ex 77,13) tombait dans le rayon d'aggro
    // des filons de cuivre du nord de la mine et interrompait le minage,
    // et un poste au nord (ex 54,3) collait au premier sentier de neige
    // (y1) : le duel qu'il déclenchait bloquait la glissade),
    // Antre de Némésis (1, niveau 50, coin nord-ouest de la zone —
    // le plus loin possible du boss 99 dans cette petite zone).
    const hostileDefs = [
      ['RôdeurSombre', 15, 30, 75, { skin: 'skin_shadow', aura: 'aura_shadow' }],
      ['GardeOmbre', 20, 60, 85, { skin: 'skin_obsidian', aura: 'aura_void' }],
      ['ChasseurGivre', 25, 54, 10, { skin: 'skin_frost', aura: 'aura_frost' }],
      ['SentinelleNémésis', 50, 96, 55, { skin: 'skin_shadow', aura: 'aura_void', pet: 'pet_wisp' }],
    ];
    this.hostiles = hostileDefs.map(([name, lvl, tx, ty, cosmetics]) => {
      // Poste sur une tuile libre (un nœud peut occuper la tuile voulue) :
      // on cherche la tuile libre la plus proche, de façon déterministe.
      const free = (x, y) => x > 0 && y > 0 && x < WorldMap.W && y < WorldMap.H && !WorldMap.solid[y * WorldMap.W + x];
      let px = tx, py = ty;
      if (!free(px, py)) {
        outer: for (let r = 1; r < 10; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
          if (free(tx + dx, ty + dy)) { px = tx + dx; py = ty + dy; break outer; }
        }
      }
      const p = { x: (px + .5) * TILE, y: (py + .5) * TILE };
      const b = new Actor(p.x, p.y, rand(95, 130));
      return Object.assign(b, { kind: 'bot', name, job: 'hostile', lvl, cosmetics, t: 0, task: null, say: null, sayT: 0, origin: { ...p },
        duel: false, duelHp: null, duelMax: 0, duelAtk: 0, aggroCd: 0,
        gear: { weapon: pick(['sword1', 'sword2', 'sword3']), body: pick(['armor1', 'armor2', null]), head: pick(['helm1', null]) } });
    });
  },
  // Bot hostile : agg ro à vue, poursuite, duel au contact, leash + retour
  // au poste. En duel, il reste sur place : le combat est géré par
  // Game.runAction (comme un duel classique).
  updateHostile(b, dt) {
    b.animate(dt);
    // Grace de 30 s apres un duel : sans elle, le joueur qui vient de
    // gagner se fait re-dueller aussitot (il est toujours dans le rayon
    // d'aggro) et reste bloque en boucle de duels sans jamais avancer sur
    // sa route — constate en harnais v4.5 : 11 700 frames sur 12 000
    // passees en duel contre ChasseurGivre sur la route de la Foret Sombre.
    // La transition duel -> plus de duel couvre toutes les fins de duel
    // (victoire, K.O., leash via endDuel).
    if (b._wasDuel && !b.duel) b.aggroCd = 30;
    b._wasDuel = b.duel;
    if (b.aggroCd > 0) b.aggroCd -= dt;
    // Bots hostiles : surface uniquement. Un joueur dans la mine (autre
    // espace, autres coordonnees) ne doit jamais etre aggro.
    if (!Game.state || Game.state.map !== 'surface') { b.moving = false; return; }
    const p = Game.player, dP = dist(b, p), dHome = dist(b, b.origin);
    if (b.duel) {
      if (dP > HOSTILE_LEASH || dHome > HOSTILE_LEASH) { Game.endDuel(b); b.goTo(b.origin.x, b.origin.y); }
      b.moving = false;
      return;
    }
    if (dHome > HOSTILE_LEASH) {
      // Poursuite trop loin du poste : retour, sans attaquer.
      if (!b.path.length) b.goTo(b.origin.x, b.origin.y);
      b.moving = b.followPath(dt);
      return;
    }
    if (b.aggroCd <= 0 && dP <= HOSTILE_AGGRO && p.hp > 0) {
      if (dP <= 64) { Game.startDuel(b); return; }
      b.repath = (b.repath || 0) - dt;
      if (b.repath <= 0) { b.repath = .4; b.goTo(p.x, p.y); }
      b.moving = b.followPath(dt);
      return;
    }
    if (dHome > 24) {
      if (!b.path.length) b.goTo(b.origin.x, b.origin.y);
      b.moving = b.followPath(dt);
    } else { b.moving = false; b.path = []; }
  },
  update(dt) {
    for (const b of this.hostiles) this.updateHostile(b, dt);
    for (const b of this.actors) {
      b.animate(dt);
      b.sayT -= dt;
      if (b.sayT <= 0) { b.sayT = rand(7, 22); if (b.say) b.say = null; else if (Math.random() < .55) { b.say = pick(I18N.lang === 'en' ? this.lines_en : this.lines); b.sayT = 3; } }
      // En duel, le bot reste sur place et se bat : ni marche, ni récolte.
      if (b.duel) { b.moving = false; continue; }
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
      if (b.job === 'combat') pool = (Game.mobsByMap && Game.mobsByMap.surface ? Game.mobsByMap.surface : Game.mobs).filter(m => m.alive && (m.type === 'slime' || m.type === 'shadow') && !m.target);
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
