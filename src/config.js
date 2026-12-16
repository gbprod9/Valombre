// Toutes les données de jeu. Ajouter un item, un monstre ou une recette = éditer ce fichier.
const TILE = 40, ISO_Y = 0.78;

const SKILLS = {
  wood:   { name: 'Bûcheronnage', short: 'Bois',   color: '#6fbf5a' },
  mining: { name: 'Minage',       short: 'Mine',   color: '#d99a4e' },
  combat: { name: 'Combat',       short: 'Combat', color: '#e05a4f' },
  smith:  { name: 'Forge',        short: 'Forge',  color: '#5aa7d9' },
};

const ITEMS = {
  wood:    { name: 'Bûches', type: 'res', color: '#9b6b3a', sell: 3 },
  oak:     { name: 'Chêne', type: 'res', color: '#c89b4f', sell: 9 },
  magic:   { name: 'Bois magique', type: 'res', color: '#8f7ae5', sell: 28 },
  copper:  { name: 'Cuivre', type: 'res', color: '#d9793a', sell: 4 },
  iron:    { name: 'Fer', type: 'res', color: '#aab4bd', sell: 12 },
  mithril: { name: 'Mithril', type: 'res', color: '#4fd1c5', sell: 35 },
  gel:     { name: 'Gelée', type: 'res', color: '#7ee07a', sell: 5 },
  fur:     { name: 'Fourrure', type: 'res', color: '#b8a58f', sell: 14 },
  bone:    { name: 'Os', type: 'res', color: '#e8e2cf', sell: 30 },
  scale:   { name: 'Écaille de dragon', type: 'res', color: '#e0453a', sell: 250 },
  darkwood:{ name: 'Bois sombre', type: 'res', color: '#5a3d7a', sell: 45 },
  obsidian:{ name: 'Obsidienne', type: 'res', color: '#2b2b3a', sell: 60 },
  essence: { name: 'Essence d\'ombre', type: 'res', color: '#b36bff', sell: 50 },
  spectral:{ name: 'Coeur spectral', type: 'res', color: '#e4c6ff', sell: 800 },
  potion:  { name: 'Potion', type: 'use', color: '#ff5d73', heal: 45, sell: 10 },
  elixir:  { name: 'Élixir', type: 'use', color: '#ffb02e', heal: 140, sell: 40 },
  darkelixir: { name: 'Élixir sombre', type: 'use', color: '#b36bff', heal: 200, sell: 90 },
  sword1:  { name: 'Épée de cuivre', type: 'equip', slot: 'weapon', atk: 7, color: '#d9793a', sell: 30 },
  sword2:  { name: 'Épée de fer', type: 'equip', slot: 'weapon', atk: 15, color: '#c9d2da', sell: 110 },
  sword3:  { name: 'Lame de mithril', type: 'equip', slot: 'weapon', atk: 28, color: '#4fd1c5', sell: 400 },
  sword4:  { name: 'Lame d\'obsidienne', type: 'equip', slot: 'weapon', atk: 42, color: '#3a3a55', sell: 900 },
  armor1:  { name: 'Plastron de cuivre', type: 'equip', slot: 'body', def: 3, color: '#c46f36', sell: 40 },
  armor2:  { name: 'Armure de fer', type: 'equip', slot: 'body', def: 7, color: '#97a3ad', sell: 150 },
  armor3:  { name: 'Armure de mithril', type: 'equip', slot: 'body', def: 13, color: '#3ba99f', sell: 500 },
  armor4:  { name: 'Armure d\'obsidienne', type: 'equip', slot: 'body', def: 18, color: '#2f2f42', sell: 1100 },
  helm1:   { name: 'Casque de cuivre', type: 'equip', slot: 'head', def: 2, color: '#d9793a', sell: 25 },
  helm2:   { name: 'Heaume de fer', type: 'equip', slot: 'head', def: 4, color: '#aab4bd', sell: 100 },
  helm3:   { name: 'Heaume de mithril', type: 'equip', slot: 'head', def: 8, color: '#4fd1c5', sell: 350 },
  helm4:   { name: 'Heaume d\'obsidienne', type: 'equip', slot: 'head', def: 11, color: '#3a3a55', sell: 750 },
};

const RECIPES = [
  { out: 'potion', lvl: 1,  xp: 18,  in: { gel: 2 } },
  { out: 'sword1', lvl: 1,  xp: 60,  in: { copper: 3, wood: 3 } },
  { out: 'helm1',  lvl: 2,  xp: 70,  in: { copper: 4 } },
  { out: 'armor1', lvl: 3,  xp: 110, in: { copper: 7, wood: 2 } },
  { out: 'sword2', lvl: 5,  xp: 230, in: { iron: 5, oak: 3 } },
  { out: 'helm2',  lvl: 6,  xp: 240, in: { iron: 6, fur: 2 } },
  { out: 'armor2', lvl: 7,  xp: 380, in: { iron: 10, fur: 4 } },
  { out: 'elixir', lvl: 8,  xp: 120, in: { gel: 4, bone: 1 } },
  { out: 'sword3', lvl: 10, xp: 800, in: { mithril: 7, magic: 4 } },
  { out: 'helm3',  lvl: 11, xp: 800, in: { mithril: 8, bone: 3 } },
  { out: 'armor3', lvl: 12, xp: 1200, in: { mithril: 14, bone: 6 } },
  { out: 'darkelixir', lvl: 11, xp: 300, in: { essence: 3, gel: 2 } },
  { out: 'sword4', lvl: 12, xp: 1600, in: { obsidian: 8, darkwood: 5 } },
  { out: 'helm4',  lvl: 12, xp: 1400, in: { obsidian: 8, bone: 4 } },
  { out: 'armor4', lvl: 13, xp: 2000, in: { obsidian: 12, darkwood: 6 } },
];

const NODES = {
  tree:    { name: 'Arbre', skill: 'wood', lvl: 1, xp: 25, item: 'wood', time: 1.5, respawn: 7, kind: 'tree', color: '#3f8f3a' },
  oak:     { name: 'Chêne', skill: 'wood', lvl: 5, xp: 60, item: 'oak', time: 2.0, respawn: 11, kind: 'tree', color: '#a3a832' },
  magic:   { name: 'Arbre magique', skill: 'wood', lvl: 10, xp: 140, item: 'magic', time: 2.6, respawn: 16, kind: 'tree', color: '#7b5fe0' },
  darkwood:{ name: 'Arbre sombre', skill: 'wood', lvl: 12, xp: 220, item: 'darkwood', time: 3.0, respawn: 18, kind: 'tree', color: '#5a3d7a' },
  copper:  { name: 'Filon de cuivre', skill: 'mining', lvl: 1, xp: 28, item: 'copper', time: 1.6, respawn: 7, kind: 'rock', color: '#d9793a' },
  iron:    { name: 'Filon de fer', skill: 'mining', lvl: 5, xp: 70, item: 'iron', time: 2.1, respawn: 11, kind: 'rock', color: '#dfe7ee' },
  mithril: { name: 'Filon de mithril', skill: 'mining', lvl: 10, xp: 160, item: 'mithril', time: 2.7, respawn: 16, kind: 'rock', color: '#4fd1c5' },
  obsidian:{ name: 'Filon d\'obsidienne', skill: 'mining', lvl: 13, xp: 260, item: 'obsidian', time: 3.2, respawn: 18, kind: 'rock', color: '#2b2b3a' },
};

const MOBS = {
  slime:    { name: 'Gluant', lvl: 1, hp: 28, atk: 4, xp: 32, gold: [3, 9], respawn: 6, size: 1, drops: [['gel', .85], ['potion', .15]] },
  wolf:     { name: 'Loup', lvl: 5, hp: 95, atk: 12, xp: 95, gold: [12, 28], respawn: 9, size: 1.1, drops: [['fur', .8], ['potion', .25]] },
  skeleton: { name: 'Squelette', lvl: 10, hp: 240, atk: 25, xp: 260, gold: [40, 85], respawn: 12, size: 1.1, drops: [['bone', .8], ['elixir', .15]] },
  bat:      { name: 'Chauve-souris géante', lvl: 12, hp: 300, atk: 28, xp: 340, gold: [50, 110], respawn: 10, size: .9, drops: [['fur', .6], ['potion', .3]] },
  shadow:   { name: 'Loup d\'ombre', lvl: 13, hp: 380, atk: 30, xp: 420, gold: [60, 130], respawn: 11, size: 1.1, drops: [['essence', .7], ['elixir', .15]] },
  treant:   { name: 'Tréant sombre', lvl: 15, hp: 520, atk: 34, xp: 560, gold: [90, 180], respawn: 13, size: 1.4, drops: [['darkwood', .9], ['essence', .4]] },
  golem:    { name: 'Golem de pierre', lvl: 16, hp: 700, atk: 38, xp: 700, gold: [120, 220], respawn: 14, size: 1.4, drops: [['obsidian', .8], ['iron', .5]] },
  wraith:   { name: 'Spectre des Profondeurs', lvl: 20, hp: 2400, atk: 52, xp: 5000, gold: [1500, 2500], respawn: 90, size: 1.8, boss: true, drops: [['spectral', 1], ['elixir', 2]] },
  dragon:   { name: 'Ignarok', lvl: 18, hp: 1600, atk: 44, xp: 3000, gold: [800, 1400], respawn: 60, size: 2.3, boss: true, drops: [['scale', 1], ['elixir', 1]] },
};

const QUESTS = [
  { text: 'Coupe 3 bûches dans la forêt (au nord)', ev: 'get:wood', n: 3, gold: 40, target: 'tree' },
  { text: 'Mine 3 cuivres à la mine (à l\'est)', ev: 'get:copper', n: 3, gold: 60, target: 'copper' },
  { text: 'Forge une épée de cuivre à l\'enclume', ev: 'craft:sword1', n: 1, gold: 80, target: 'anvil' },
  { text: 'Équipe ton épée (menu Sac)', ev: 'equip:weapon', n: 1, gold: 50 },
  { text: 'Terrasse 5 gluants (au sud)', ev: 'kill:slime', n: 5, gold: 150, target: 'slime' },
  { text: 'Vaincs 6 loups', ev: 'kill:wolf', n: 6, gold: 400, target: 'wolf' },
  { text: 'Atteins Combat 10 pour ouvrir la Crypte', ev: 'level:combat', n: 10, gold: 700, target: 'gate' },
  { text: 'Abats Ignarok, le dragon de la Crypte', ev: 'kill:dragon', n: 1, gold: 5000, target: 'dragon' },
  { text: 'Coupe 5 bois sombres dans la Forêt Sombre (à l\'est)', ev: 'get:darkwood', n: 5, gold: 600, target: 'darkwood' },
  { text: 'Mine 5 obsidiennes dans les Mines Profondes (au sud)', ev: 'get:obsidian', n: 5, gold: 800, target: 'obsidian' },
  { text: 'Forge une Lame d\'obsidienne à l\'enclume', ev: 'craft:sword4', n: 1, gold: 1200, target: 'anvil' },
  { text: 'Vaincs 8 tréants sombres dans la Forêt Sombre', ev: 'kill:treant', n: 8, gold: 1500, target: 'treant' },
  { text: 'Vaincs 6 golems de pierre dans les Mines Profondes', ev: 'kill:golem', n: 6, gold: 2000, target: 'golem' },
  { text: 'Abats le Spectre des Profondeurs, gardien des Mines', ev: 'kill:wraith', n: 1, gold: 8000, target: 'wraith' },
];

// ---------- Cosmétiques (aucune stat : jamais pay-to-win) ----------
const COSMETIC_SLOTS = {
  skin: 'Tenues', aura: 'Auras', trail: 'Traînées', levelfx: 'Level up', critfx: 'Critiques', pet: 'Familiers',
};
const RARITY = { rare: '#4f9dff', epic: '#b36bff', legend: '#ffb02e' };
const COSMETICS = {
  skin_royal:    { slot: 'skin', name: 'Noble écarlate', price: 450, rarity: 'rare', look: { body: '#a8233b', trim: '#f2d27a', head: '#f2d27a', hat: 'crown', cape: '#6e1026', weapon: '#f2d27a' } },
  skin_obsidian: { slot: 'skin', name: 'Chevalier d\'obsidienne', price: 1200, rarity: 'epic', look: { body: '#211b2e', trim: '#b36bff', head: '#2d2540', hat: 'helm', cape: '#4a2175', weapon: '#b36bff', eyes: '#e4c6ff' } },
  skin_miner:    { slot: 'skin', name: 'Mineur doré', price: 900, rarity: 'epic', look: { body: '#e6a817', trim: '#7a4d05', head: '#ffd257', hat: 'lamp', weapon: '#ffe58a' } },
  skin_dragon:   { slot: 'skin', name: 'Seigneur dragon', price: 2400, rarity: 'legend', look: { body: '#9e1f16', trim: '#ffb02e', head: '#741009', hat: 'horns', cape: '#e0453a', weapon: '#ff7a1a', eyes: '#ffe14d' } },
  aura_frost:    { slot: 'aura', name: 'Aura de givre', price: 500, rarity: 'rare', color: '#8fe3ff' },
  aura_void:     { slot: 'aura', name: 'Aura du néant', price: 900, rarity: 'epic', color: '#b36bff' },
  aura_gold:     { slot: 'aura', name: 'Poussière d\'or', price: 800, rarity: 'epic', color: '#ffd257' },
  aura_flame:    { slot: 'aura', name: 'Brasier', price: 1500, rarity: 'legend', color: '#ff6a1a' },
  trail_flowers: { slot: 'trail', name: 'Pas fleuris', price: 350, rarity: 'rare', colors: ['#ff8fb8', '#fff27a', '#c7ff8a'] },
  trail_crystal: { slot: 'trail', name: 'Éclats d\'obsidienne', price: 600, rarity: 'epic', colors: ['#b36bff', '#6c3bb5'] },
  trail_gold:    { slot: 'trail', name: 'Pas dorés', price: 500, rarity: 'epic', colors: ['#ffd257', '#e6a817'] },
  trail_embers:  { slot: 'trail', name: 'Pas de braise', price: 900, rarity: 'legend', colors: ['#ff3b1a', '#ffb02e'] },
  lvl_fireworks: { slot: 'levelfx', name: 'Feux d\'artifice', price: 600, rarity: 'epic', colors: ['#ff5d73', '#ffd257', '#4fd1c5', '#b36bff'] },
  lvl_dragon:    { slot: 'levelfx', name: 'Colonne de feu', price: 1100, rarity: 'legend', colors: ['#ff3b1a', '#ff7a1a', '#ffd257'] },
  crit_bolt:     { slot: 'critfx', name: 'Foudre violette', price: 550, rarity: 'epic', colors: ['#e4c6ff', '#b36bff'] },
  crit_coins:    { slot: 'critfx', name: 'Pluie de pépites', price: 450, rarity: 'rare', colors: ['#ffd257', '#e6a817'] },
  crit_dragon:   { slot: 'critfx', name: 'Souffle du dragon', price: 1000, rarity: 'legend', colors: ['#ff3b1a', '#ffb02e'] },
  pet_cat:       { slot: 'pet', name: 'Minou', price: 400, rarity: 'rare', kind: 'cat', color: '#f09a3e' },
  pet_wisp:      { slot: 'pet', name: 'Feu follet', price: 750, rarity: 'epic', kind: 'wisp', color: '#b36bff' },
  pet_golem:     { slot: 'pet', name: 'Golem pépite', price: 950, rarity: 'epic', kind: 'golem', color: '#ffd257' },
  pet_dragon:    { slot: 'pet', name: 'Dragonnet', price: 2000, rarity: 'legend', kind: 'dragon', color: '#e0453a' },
};
const THEME_PACKS = [
  { id: 'pack_obsidian', name: 'Pack Chevalier d\'Obsidienne', price: 2100, items: ['skin_obsidian', 'aura_void', 'trail_crystal', 'crit_bolt', 'pet_wisp'] },
  { id: 'pack_miner', name: 'Pack Mineur Doré', price: 2300, items: ['skin_miner', 'aura_gold', 'trail_gold', 'crit_coins', 'pet_golem'] },
  { id: 'pack_dragon', name: 'Pack Dragon', price: 5500, items: ['skin_dragon', 'aura_flame', 'trail_embers', 'lvl_dragon', 'crit_dragon', 'pet_dragon'] },
];
const GEM_PACKS = [
  { id: 'gems_starter', name: 'Pack Débutant', gems: 1200, price: '3,99 $' },
  { id: 'gems_adventurer', name: 'Pack Aventurier', gems: 4000, price: '9,99 $', tag: 'Populaire' },
  { id: 'gems_legend', name: 'Pack Légendaire', gems: 12000, price: '24,99 $', tag: 'Meilleure valeur' },
];
