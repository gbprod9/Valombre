// Validation et nettoyage d'une sauvegarde, cote serveur.
// Miroir de Game.sanitize() (src/systems/game.js) : memes regles, memes bornes.
// Une sauvegarde invalide n'est jamais stockee telle quelle : les champs
// incorrects sont nettoyes, et une structure completement invalide est rejetee.
'use strict';

const TILE = 40;
const MAP_W = 80;
const MAP_H = 58;
const QUEST_COUNT = 20;
const SKILLS = ['wood', 'mining', 'combat', 'smith'];

const ITEMS = new Set([
  'wood', 'oak', 'magic', 'copper', 'iron', 'mithril', 'gel', 'fur', 'bone',
  'scale', 'darkwood', 'obsidian', 'essence', 'spectral',
  'frostwood', 'ice', 'mistwood', 'crystal', 'frostcrown',
  'potion', 'elixir', 'darkelixir', 'royalelixir',
  'sword1', 'sword2', 'sword3', 'sword4', 'sword5',
  'armor1', 'armor2', 'armor3', 'armor4', 'armor5',
  'helm1', 'helm2', 'helm3', 'helm4', 'helm5',
]);

const EQUIP_BY_SLOT = {
  weapon: new Set(['sword1', 'sword2', 'sword3', 'sword4', 'sword5']),
  body: new Set(['armor1', 'armor2', 'armor3', 'armor4', 'armor5']),
  head: new Set(['helm1', 'helm2', 'helm3', 'helm4', 'helm5']),
};

const COSMETICS = {
  skin_royal: 'skin', skin_obsidian: 'skin', skin_miner: 'skin', skin_dragon: 'skin',
  aura_frost: 'aura', aura_void: 'aura', aura_gold: 'aura', aura_flame: 'aura',
  trail_flowers: 'trail', trail_crystal: 'trail', trail_gold: 'trail', trail_embers: 'trail',
  lvl_fireworks: 'levelfx', lvl_dragon: 'levelfx',
  crit_bolt: 'critfx', crit_coins: 'critfx', crit_dragon: 'critfx',
  pet_cat: 'pet', pet_wisp: 'pet', pet_golem: 'pet', pet_dragon: 'pet',
};

// Plafonds de bon sens (inatteignables en jeu normal) contre les sauvegardes trafiquees.
const MAX_GOLD = 999999999;
const MAX_GEMS = 999999999;
const MAX_XP = 10000000;
const MAX_STACK = 9999;

// Packs de gemmes vendus via Stripe (prix en cents CAD). Doit rester
// synchronise avec GEM_PACKS dans src/config.js.
const GEM_PACKS = {
  gems_starter: { gems: 1200, cents: 399, name: 'Pack Debutant' },
  gems_adventurer: { gems: 4000, cents: 999, name: 'Pack Aventurier' },
  gems_legend: { gems: 12000, cents: 2499, name: 'Pack Legendaire' },
};

function fresh() {
  return {
    x: 31 * TILE, y: 26.5 * TILE, hp: 100, gold: 25, gems: 600,
    xp: { wood: 0, mining: 0, combat: 0, smith: 0 },
    inv: { potion: 3 },
    gear: { weapon: null, body: null, head: null },
    owned: [], cosmetics: {}, quest: 0, qn: 0, lastDaily: null,
  };
}

// Nettoie une sauvegarde. Retourne { save } ou { error } si la structure
// de base est inutilisable (pas un objet, xp/inv/gear/cosmetics du mauvais type).
function sanitizeSave(saved) {
  if (!saved || typeof saved !== 'object' || Array.isArray(saved)) {
    return { error: 'La sauvegarde doit etre un objet JSON.' };
  }
  for (const k of ['xp', 'inv', 'gear', 'cosmetics']) {
    if (saved[k] !== undefined && (typeof saved[k] !== 'object' || saved[k] === null || Array.isArray(saved[k]))) {
      return { error: `Le champ "${k}" doit etre un objet.` };
    }
  }
  if (saved.owned !== undefined && !Array.isArray(saved.owned)) {
    return { error: 'Le champ "owned" doit etre une liste.' };
  }

  const f = fresh();
  const num = (v, d, max) => {
    if (!Number.isFinite(v)) return d;
    return Math.min(max, Math.max(0, Math.floor(v)));
  };
  const out = { ...f };
  out.gold = num(saved.gold, f.gold, MAX_GOLD);
  out.gems = num(saved.gems, f.gems, MAX_GEMS);
  out.x = Number.isFinite(saved.x)
    ? Math.min(Math.max(saved.x, TILE), (MAP_W - 1) * TILE) : f.x;
  out.y = Number.isFinite(saved.y)
    ? Math.min(Math.max(saved.y, TILE), (MAP_H - 1) * TILE) : f.y;
  out.hp = Number.isFinite(saved.hp) ? Math.min(Math.max(saved.hp, 0), 10000) : f.hp;
  out.xp = {};
  for (const k of SKILLS) out.xp[k] = num(saved.xp && saved.xp[k], 0, MAX_XP);
  out.inv = {};
  if (saved.inv && typeof saved.inv === 'object') {
    for (const [k, v] of Object.entries(saved.inv)) {
      if (ITEMS.has(k) && Number.isFinite(v) && v > 0) out.inv[k] = Math.min(MAX_STACK, Math.floor(v));
    }
  }
  out.gear = { weapon: null, body: null, head: null };
  if (saved.gear && typeof saved.gear === 'object') {
    for (const slot of ['weapon', 'body', 'head']) {
      const id = saved.gear[slot];
      if (id && EQUIP_BY_SLOT[slot].has(id)) out.gear[slot] = id;
    }
  }
  out.owned = Array.isArray(saved.owned) ? saved.owned.filter(id => COSMETICS[id]) : [];
  out.cosmetics = {};
  if (saved.cosmetics && typeof saved.cosmetics === 'object') {
    for (const [slot, id] of Object.entries(saved.cosmetics)) {
      if (COSMETICS[id] && COSMETICS[id] === slot) out.cosmetics[slot] = id;
    }
  }
  out.quest = Number.isInteger(saved.quest)
    ? Math.min(Math.max(saved.quest, 0), QUEST_COUNT) : 0;
  out.qn = Number.isInteger(saved.qn) && out.quest < QUEST_COUNT
    ? Math.min(Math.max(saved.qn, 0), 999) : 0;
  out.lastDaily = typeof saved.lastDaily === 'string' ? saved.lastDaily : null;
  return { save: out };
}

module.exports = { sanitizeSave, fresh, GEM_PACKS, QUEST_COUNT };
