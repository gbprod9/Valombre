// ---------- i18n : FR par defaut, EN via ?lang=en, localStorage 'bearhub_lang'
// (cle partagee avec le portail) ou bascule en jeu. Les donnees ci-dessous
// restent en francais (source de verite FR) ; ce module ne contient que
// les traductions anglaises des noms et les paires FR/EN des textes d'UI.
// La logique du jeu ne change pas : memes IDs, memes stats, memes recompenses.
function detectLang() {
  try {
    if (typeof URLSearchParams !== 'undefined' && typeof location !== 'undefined' && location.search) {
      const l = new URLSearchParams(location.search).get('lang');
      if (l === 'en' || l === 'fr') return l;
    }
  } catch {}
  try {
    if (typeof localStorage !== 'undefined') {
      const l = localStorage.getItem('bearhub_lang');
      if (l === 'en' || l === 'fr') return l;
    }
  } catch {}
  return 'fr';
}
const I18N = { lang: detectLang() };
function setLang(l) {
  if (l !== 'en' && l !== 'fr') return;
  I18N.lang = l;
  try { if (typeof localStorage !== 'undefined') localStorage.setItem('bearhub_lang', l); } catch {}
  try { if (typeof document !== 'undefined' && document.documentElement) document.documentElement.lang = l; } catch {}
  try { if (typeof Bus !== 'undefined') Bus.emit('change'); } catch {}
}
try { if (typeof document !== 'undefined' && document.documentElement) document.documentElement.lang = I18N.lang; } catch {}
// Textes d'interface : paire { fr, en } par cle. Le francais reprend
// exactement les textes d'origine (le harnais teste en francais par defaut).
const I18N_STR = {
  hp_short: { fr: 'PV', en: 'HP' },
  gold_word: { fr: 'or', en: 'gold' },
  gems_word: { fr: 'gemmes', en: 'gems' },
  level_short: { fr: 'Niv. {n}', en: 'Lvl {n}' },
  mob_level: { fr: 'niv. {lvl}', en: 'lvl {lvl}' },
  daily_bonus: { fr: 'Bonus du jour : +150 gemmes', en: 'Daily bonus: +150 gems' },
  gate_open: { fr: "La porte de la Crypte s'est ouverte !", en: 'The Crypt gate has opened!' },
  gate_label: { fr: 'Crypte · Combat 10', en: 'Crypt · Combat 10' },
  mine_need: { fr: 'Il faut Minage {n} pour descendre ici', en: 'You need Mining {n} to go down here' },
  prop_minehole: { fr: 'Descendre', en: 'Descend' },
  prop_ladder_up: { fr: 'Remonter', en: 'Climb up' },
  prop_ladder_down: { fr: 'Descendre', en: 'Go down' },
  prop_forge: { fr: 'Forge', en: 'Forge' },
  prop_campfire: { fr: 'Feu de camp', en: 'Campfire' },
  char_name: { fr: 'Toi', en: 'You' },
  quest_done_toast: { fr: 'Quête accomplie : +{n} or', en: 'Quest complete: +{n} gold' },
  legend_toast: { fr: 'Légende de Valombre ! Toutes les quêtes sont terminées.', en: 'Legend of Valombre! All quests are complete.' },
  no_more: { fr: "Tu n'en as plus", en: 'You have none left' },
  hp_full: { fr: 'Tes PV sont déjà au maximum', en: 'Your HP is already full' },
  hunger_label: { fr: 'Faim', en: 'Hunger' },
  hunger_full: { fr: 'Tu es déjà rassasié et tes PV sont au maximum', en: 'You are already full and your HP is at maximum' },
  hunger_empty: { fr: 'Tu meurs de faim ! Mange quelque chose vite.', en: 'You are starving! Eat something soon.' },
  crafted: { fr: 'Fabriqué : {name}', en: 'Crafted: {name}' },
  // Cuisine (v4.6) : cuisson au feu de camp du village.
  cooked: { fr: 'Cuit : {name}', en: 'Cooked: {name}' },
  cook_burnt: { fr: 'Raté ! Le poisson a brûlé', en: 'Burnt! The fish caught fire' },
  cook_level: { fr: 'Cuisine niveau {n}', en: 'Cooking level {n}' },
  cook_fail: { fr: '{n} % de risque de rater', en: '{n}% chance to burn it' },
  cook_btn: { fr: 'Cuire', en: 'Cook' },
  cook_empty: { fr: "Rien à cuire : pêche d'abord du poisson.", en: 'Nothing to cook: catch some fish first.' },
  need_gold: { fr: 'Il te faut 30 or', en: 'You need 30 gold' },
  node_req: { fr: '{node} : {skill} niveau {lvl} requis (tu es {cur})', en: '{node}: {skill} level {lvl} required (you are {cur})' },
  node_level: { fr: 'Niveau {n} requis', en: 'Level {n} required' },
  gain_gold: { fr: '+{n} or', en: '+{n} gold' },
  low_hp_potion: { fr: 'PV faibles ! Utilise une potion (bouton Soin).', en: 'Low HP! Use a potion (Heal button).' },
  low_hp_shop: { fr: 'PV faibles ! Achète des potions chez Mira, la marchande.', en: 'Low HP! Buy potions from Mira the Merchant.' },
  ko: { fr: 'K.O. ! Tu te réveilles au village, sans rien perdre.', en: 'K.O.! You wake up in the village, having lost nothing.' },
  pay_confirmed: { fr: 'Paiement confirmé : +{n} gemmes', en: 'Payment confirmed: +{n} gems' },
  pay_cancelled: { fr: 'Paiement annulé : aucune gemme débitée.', en: 'Payment cancelled: no gems charged.' },
  welcome_toast: { fr: 'Bienvenue à Valombre ! Ta première quête : coupe 3 bûches dans la forêt, au nord.', en: 'Welcome to Valombre! Your first quest: chop 3 logs in the forest, to the north.' },
  levelup_level: { fr: 'Niveau {lvl}', en: 'Level {lvl}' },
  levelup_unlocked: { fr: 'Débloqué : {list}', en: 'Unlocked: {list}' },
  toast_equipped: { fr: 'Équipé : {name}', en: 'Equipped: {name}' },
  toast_bought_equipped: { fr: '{name} : acheté et équipé', en: '{name}: bought and equipped' },
  toast_missing_gems: { fr: 'Il te manque {n} gemmes', en: 'You need {n} more gems' },
  toast_redirect: { fr: 'Redirection vers le paiement securise…', en: 'Redirecting to secure checkout…' },
  toast_gems_sim: { fr: '+{n} gemmes (achat simule)', en: '+{n} gems (simulated purchase)' },
  toast_purchase_fail: { fr: 'Achat impossible pour le moment', en: 'Purchase unavailable right now' },
  acct_required: { fr: 'Nom de joueur et mot de passe requis.', en: 'Player name and password required.' },
  toast_account_created: { fr: 'Compte cree, progression envoyee sur le serveur.', en: 'Account created, progress sent to the server.' },
  toast_welcome_user: { fr: 'Bienvenue, {name}.', en: 'Welcome, {name}.' },
  toast_logout: { fr: 'Deconnecte. Ta progression reste sauvegardee dans ce navigateur.', en: 'Logged out. Your progress stays saved in this browser.' },
  acct_error: { fr: 'Erreur de connexion.', en: 'Connection error.' },
  pack_unknown: { fr: 'Pack inconnu', en: 'Unknown pack' },
  pay_unavailable: { fr: 'Paiement impossible pour le moment.', en: 'Payment unavailable right now.' },
  bag_empty: { fr: 'Ton sac est vide. Va couper un arbre au nord.', en: 'Your bag is empty. Go chop a tree to the north.' },
  equip_btn: { fr: 'Équiper', en: 'Equip' },
  use_btn: { fr: 'Boire', en: 'Drink' },
  eat_btn: { fr: 'Manger', en: 'Eat' },
  stat_atk: { fr: '+{n} attaque', en: '+{n} attack' },
  stat_def: { fr: '+{n} défense', en: '+{n} defense' },
  stat_speed: { fr: '+{n} % vitesse de récolte', en: '+{n}% gathering speed' },
  stat_heal: { fr: 'Soigne {n} PV', en: 'Restores {n} HP' },
  stat_hunger: { fr: '+{n} Faim', en: '+{n} Hunger' },
  stat_res: { fr: 'Ressource', en: 'Resource' },
  skill_next: { fr: ' · Niv. {lvl} : {name}', en: ' · Lvl {lvl}: {name}' },
  crypt_unlock: { fr: 'Crypte du Dragon', en: 'Dragon Crypt' },
  stat_hp: { fr: 'PV', en: 'HP' },
  stat_atk_label: { fr: 'Attaque', en: 'Attack' },
  stat_def_label: { fr: 'Défense', en: 'Defense' },
  stat_pack_dmg: { fr: 'Dégâts +{pct} % — {pack}', en: 'Damage +{pct}% — {pack}' },
  slot_weapon: { fr: 'Arme', en: 'Weapon' },
  slot_body: { fr: 'Armure', en: 'Armor' },
  slot_head: { fr: 'Casque', en: 'Helmet' },
  slot_axe: { fr: 'Hache', en: 'Axe' },
  slot_pick: { fr: 'Pioche', en: 'Pickaxe' },
  slot_rod: { fr: 'Canne à pêche', en: 'Fishing rod' },
  empty_slot: { fr: 'Vide', en: 'Empty' },
  equip_title: { fr: 'Équipement', en: 'Equipment' },
  appearance_title: { fr: 'Apparence', en: 'Appearance' },
  none_word: { fr: 'Aucun', en: 'None' },
  remove_btn: { fr: 'Retirer', en: 'Remove' },
  open_wardrobe: { fr: 'Ouvrir la garde-robe', en: 'Open the wardrobe' },
  reset_game: { fr: 'Recommencer la partie', en: 'Restart the game' },
  reset_confirm: { fr: 'Confirmer : tout effacer', en: 'Confirm: erase everything' },
  acct_guest_lead: { fr: 'Tu joues en invité.', en: 'You are playing as a guest.' },
  acct_guest_note: { fr: 'Ta progression est sauvegardee dans ce navigateur uniquement. Pour la retrouver sur un autre appareil et acheter des gemmes pour vrai, il faut jouer sur le serveur Valombre.', en: 'Your progress is saved in this browser only. To find it on another device and buy gems for real, play on the Valombre server.' },
  acct_connected_lead: { fr: 'Connecté en tant que {name}.', en: 'Logged in as {name}.' },
  acct_connected_note: { fr: 'Ta progression est sauvegardee sur le serveur : elle te suit sur tous tes appareils. Une copie reste aussi dans ce navigateur.', en: 'Your progress is saved on the server: it follows you on all your devices. A copy also stays in this browser.' },
  logout_btn: { fr: 'Se déconnecter', en: 'Log out' },
  acct_intro: { fr: "Un compte sauvegarde ta progression sur le serveur et permet d'acheter des gemmes pour vrai (Stripe, mode test). Sans compte, tu joues en invité : tout reste dans ce navigateur.", en: 'An account saves your progress on the server and lets you buy gems for real (Stripe, test mode). Without an account, you play as a guest: everything stays in this browser.' },
  acct_login_tab: { fr: 'Connexion', en: 'Log in' },
  acct_register_tab: { fr: 'Créer un compte', en: 'Create an account' },
  acct_user_label: { fr: 'Nom de joueur', en: 'Player name' },
  acct_user_ph: { fr: '3 à 20 caractères', en: '3 to 20 characters' },
  acct_pass_label: { fr: 'Mot de passe', en: 'Password' },
  acct_pass_ph: { fr: '8 caractères minimum', en: '8 characters minimum' },
  acct_wait: { fr: 'Patiente…', en: 'Please wait…' },
  acct_login_btn: { fr: 'Se connecter', en: 'Log in' },
  acct_register_btn: { fr: 'Créer mon compte', en: 'Create my account' },
  confirm_btn: { fr: 'Confirmer', en: 'Confirm' },
  cancel_btn: { fr: 'Annuler', en: 'Cancel' },
  shop_tab_items: { fr: 'Cosmétiques', en: 'Cosmetics' },
  shop_tab_packs: { fr: 'Packs', en: 'Packs' },
  shop_tab_gems: { fr: 'Gemmes', en: 'Gems' },
  shop_gems_demo: { fr: "Mode démo : aucun paiement réel n'est effectué.", en: 'Demo mode: no real payment is made.' },
  shop_gems_real: { fr: 'Paiement réel par carte, via Stripe (mode test). Les gemmes sont créditées après confirmation du paiement.', en: 'Real card payment via Stripe (test mode). Gems are credited after the payment is confirmed.' },
  shop_gems_login: { fr: "Connecte-toi depuis le menu Compte pour payer pour vrai. Sans connexion, l'achat reste simulé.", en: 'Log in from the Account menu to pay for real. Without logging in, the purchase stays simulated.' },
  buy_pack_btn: { fr: 'Acheter un pack', en: 'Buy a pack' },
  paying: { fr: 'Paiement…', en: 'Paying…' },
  owned_pack: { fr: 'Dans ta garde-robe', en: 'In your wardrobe' },
  try_fx: { fr: 'Essayer en jeu', en: 'Try in game' },
  wardrobe_empty: { fr: "Rien dans cette catégorie pour l'instant.", en: 'Nothing in this category yet.' },
  wardrobe_see_shop: { fr: 'Voir la boutique', en: 'See the shop' },
  forge_level: { fr: 'Forge niveau {n}', en: 'Smithing level {n}' },
  forge_level_req: { fr: 'Forge niveau {n} requis', en: 'Smithing level {n} required' },
  forge_btn: { fr: 'Forger', en: 'Forge' },
  merchant_buy_potion: { fr: 'Acheter · 30 or', en: 'Buy · 30 gold' },
  merchant_buy: { fr: 'Acheter · {n} or', en: 'Buy · {n} gold' },
  merchant_tools: { fr: 'Outils', en: 'Tools' },
  merchant_gear: { fr: 'Armes et armures', en: 'Weapons and armor' },
  sell_title: { fr: 'Vendre', en: 'Sell' },
  sell_one: { fr: 'Vendre 1 · {n} or', en: 'Sell 1 · {n} gold' },
  merchant_empty: { fr: "Rien à vendre pour l'instant.", en: 'Nothing to sell right now.' },
  quest_done: { fr: 'Terminée', en: 'Done' },
  quest_reward: { fr: 'Récompense : {n} or', en: 'Reward: {n} gold' },
  quest_line: { fr: 'Quête {i}/{total} · +{gold} or', en: 'Quest {i}/{total} · +{gold} gold' },
  quests_done_title: { fr: 'Quêtes terminées', en: 'Quests complete' },
  quests_done_text: { fr: 'Tu es la légende de Valombre', en: 'You are the legend of Valombre' },
  zone_fallback: { fr: 'Terres de Valombre', en: 'Lands of Valombre' },
  elder_lead: { fr: "Valombre dormait en paix, jusqu'à ce qu'Ignarok s'installe dans la Crypte. Fais-toi les bras, forge ton équipement, et reviens-nous en héros.", en: 'Valombre slept in peace, until Ignarok settled in the Crypt. Build your strength, forge your gear, and come back a hero.' },
  ranger_lead: { fr: "La Forêt Sombre s'étend à l'est, au-delà de la mine. Les bois y sont noirs comme la nuit, et les tréants n'aiment pas les visiteurs. Au sud, sous nos pieds, les Mines Profondes : l'obsidienne y brille, mais les golems et le Spectre montent la garde. Reviens me voir quand tu auras fait tes preuves.", en: 'The Dark Forest stretches east, beyond the mine. The woods there are black as night, and the treants dislike visitors. To the south, under our feet, the Deep Mines: obsidian shines there, but the golems and the Wraith stand guard. Come back when you have proven yourself.' },
  guide_lead: { fr: "Bienvenue au bout du monde, voyageur. Au nord, les Cimes Gelées : le bois givré et la glace éternelle y attendent les bûcherons et les mineurs aguerris, mais les loups de givre, les yétis et le Roi des Glaces lui-même montent la garde. Au sud, les Terres Brûlées : la lave y gronde sous les pas des élémentaires de feu et de Brasier, le Seigneur des Flammes. À l'est, le Marais des Brumes : le bois de brume et les cristaux de brume y poussent entre les feux follets et les hydres. Forge la Lame du Roi des Glaces à l'enclume du village, et reviens me raconter ta victoire.", en: 'Welcome to the end of the world, traveler. To the north, the Frozen Peaks: frostwood and everice wait for seasoned woodcutters and miners, but the frost wolves, the yetis, and the Frost King himself stand guard. To the south, the Scorched Lands: lava rumbles under the feet of fire elementals and Brasier, Lord of Flames. To the east, the Misty Marsh: mistwood and mist crystals grow among the wisps and hydras. Forge the Blade of the Frost King at the village anvil, and come back to tell me of your victory.' },
  hud_name: { fr: 'Toi', en: 'You' },
  hud_combat_lvl: { fr: 'Combat niv. {n}', en: 'Combat lvl {n}' },
  hud_all_max: { fr: 'Toutes les compétences au niveau max', en: 'All skills at max level' },
  hud_slot_weapon: { fr: 'Arme équipée', en: 'Equipped weapon' },
  hud_slot_body: { fr: 'Armure équipée', en: 'Equipped armor' },
  hud_slot_head: { fr: 'Casque équipé', en: 'Equipped helmet' },
  hud_empty_suffix: { fr: ' : vide', en: ' : empty' },
  hud_portrait_aria: { fr: 'Portrait du joueur', en: 'Player portrait' },
  hint: { fr: 'Touche ou clique pour te déplacer, récolter et attaquer. Clavier : WASD, ZQSD ou flèches.', en: 'Tap or click to move, gather and attack. Keyboard: WASD, ZQSD or arrow keys.' },
  heal_btn: { fr: 'Soin', en: 'Heal' },
  nav_bag: { fr: 'Sac', en: 'Bag' },
  nav_skills: { fr: 'Skills', en: 'Skills' },
  nav_profile: { fr: 'Perso', en: 'Character' },
  nav_wardrobe: { fr: 'Garde-robe', en: 'Wardrobe' },
  nav_shop: { fr: 'Boutique', en: 'Shop' },
  nav_account: { fr: 'Compte', en: 'Account' },
  close_btn: { fr: 'Fermer', en: 'Close' },
  lang_btn: { fr: 'EN', en: 'FR' },
  sound_on: { fr: 'Son', en: 'Sound' },
  sound_off: { fr: 'Muet', en: 'Muted' },
  title_bag: { fr: 'Sac', en: 'Bag' },
  title_skills: { fr: 'Compétences', en: 'Skills' },
  title_profile: { fr: 'Personnage', en: 'Character' },
  title_shop: { fr: 'Boutique', en: 'Shop' },
  title_wardrobe: { fr: 'Garde-robe', en: 'Wardrobe' },
  title_forge: { fr: 'Forge', en: 'Forge' },
  title_cooking: { fr: 'Cuisine', en: 'Cooking' },
  title_account: { fr: 'Compte', en: 'Account' },
  fs_title: { fr: 'Plein écran', en: 'Fullscreen' },
  fs_blocked: { fr: 'Plein écran bloqué par la page itch.io', en: 'Fullscreen is blocked by the itch.io page' },
  fs_unsupported: { fr: 'Plein écran non disponible sur ce navigateur', en: 'Fullscreen is not available in this browser' },
  bot_menu_lead: { fr: 'Que veux-tu faire avec {name} ?', en: 'What do you want to do with {name}?' },
  bot_talk: { fr: 'Parler', en: 'Talk' },
  bot_trade: { fr: 'Échanger', en: 'Trade' },
  bot_duel: { fr: 'Duel', en: 'Duel' },
  bot_back: { fr: 'Retour', en: 'Back' },
  bot_sells: { fr: 'Ce que {name} vend', en: 'What {name} sells' },
  bot_buy: { fr: 'Acheter · {n} or', en: 'Buy · {n} gold' },
  bot_no_gold: { fr: 'Pas assez d\'or ({n} or)', en: 'Not enough gold ({n} gold)' },
  bot_duel_start: { fr: 'Duel contre {name} !', en: 'Duel against {name}!' },
  bot_duel_win: { fr: 'Duel gagné contre {name} : +{n} or', en: 'Duel won against {name}: +{n} gold' },
  bot_gone: { fr: 'Ce joueur est parti.', en: 'That player is gone.' },
  status_poison: { fr: 'Poison', en: 'Poison' },
  status_burn: { fr: 'Brûlure', en: 'Burn' },
  status_bleed: { fr: 'Saignement', en: 'Bleeding' },
  status_freeze: { fr: 'Gel', en: 'Frozen' },
  frostking_enrage: { fr: "Le Roi des Glaces s'enrage !", en: 'The Frost King is enraged!' },
  // Zones dangereuses (v4.5) : avertissement à l'entrée, une fois par entrée.
  danger_zone_toast: { fr: 'Zone dangereuse : {zone} — niveau {n} recommandé', en: 'Dangerous zone: {zone} — recommended level {n}' },
  danger_zone_title: { fr: 'Zone dangereuse', en: 'Dangerous zone' },
  danger_zone_body: { fr: '{zone} — niveau {n} recommandé. Les ennemis ici sont bien plus forts que toi : potions et bon équipement conseillés.', en: '{zone} — recommended level {n}. Enemies here are far stronger than you: potions and good gear advised.' },
  // Drops rares des boss (v4.6) : toast à l'obtention + Collection du profil.
  rare_drop_toast: { fr: 'DROP RARE ! {name}', en: 'RARE DROP! {name}' },
  collection_title: { fr: 'Collection — drops rares', en: 'Collection — rare drops' },
  collection_owned: { fr: 'Possédé', en: 'Owned' },
  collection_missing: { fr: 'Non obtenu', en: 'Not obtained' },
  collection_from: { fr: 'Boss : {boss}', en: 'Boss: {boss}' },
  nav_achievements: { fr: 'Succès', en: 'Achievements' },
  title_achievements: { fr: 'Succès', en: 'Achievements' },
  achievement_toast: { fr: 'Succès débloqué : {name} · +{n} gemmes', en: 'Achievement unlocked: {name} · +{n} gems' },
  achievement_unlocked: { fr: 'Débloqué', en: 'Unlocked' },
  achievement_progress: { fr: '{n}/{total} succès débloqués', en: '{n}/{total} achievements unlocked' },
  achievement_reward: { fr: '+{n} gemmes', en: '+{n} gems' },
};
function t(key, vars) {
  const e = I18N_STR[key];
  let s = e ? (I18N.lang === 'en' ? (e.en !== undefined ? e.en : e.fr) : e.fr) : key;
  if (vars) for (const k of Object.keys(vars)) s = s.split('{' + k + '}').join(String(vars[k]));
  return s;
}
I18N.t = t;
function fmtNum(n) { return Number(n).toLocaleString(I18N.lang === 'en' ? 'en-CA' : 'fr-CA'); }
// Traductions anglaises des noms (FR = valeur dans les donnees ci-dessous).
const EN_NAMES = {
  item: { wood: 'Logs', oak: 'Oak', magic: 'Magic wood', copper: 'Copper', iron: 'Iron', mithril: 'Mithril', gel: 'Jelly', fur: 'Fur', bone: 'Bones', scale: 'Dragon scale', darkwood: 'Darkwood', obsidian: 'Obsidian', essence: 'Shadow essence', spectral: 'Spectral heart', frostwood: 'Frostwood', ice: 'Everice', mistwood: 'Mistwood', crystal: 'Mist crystal', frostcrown: 'Crown of the Frost King', potion: 'Potion', apple: 'Apple', elixir: 'Elixir', darkelixir: 'Dark elixir', royalelixir: 'Royal elixir', fish: 'Fish', salmon: 'Salmon', trout: 'Trout', fish_grilled: 'Grilled fish', salmon_grilled: 'Grilled salmon', trout_grilled: 'Grilled trout', rod: 'Fishing rod', silver: 'Silver', gold: 'Gold', emerald: 'Emerald', ruby: 'Ruby', diamond: 'Diamond', sword1: 'Copper sword', sword2: 'Iron sword', sword3: 'Mithril blade', sword4: 'Obsidian blade', sword5: 'Blade of the Frost King', sword_ignarok: 'Ignarok Blade', sword_frost: 'Frost Blade', sword_brasier: 'Brasier Blade', sword_goliath: 'Goliath Blade', sword_nemesis: 'Nemesis Blade', axe1: 'Copper axe', axe2: 'Iron axe', axe3: 'Mithril axe', axe4: 'Obsidian axe', axe5: 'Axe of the Frost King', pick1: 'Copper pickaxe', pick2: 'Iron pickaxe', pick3: 'Mithril pickaxe', pick4: 'Obsidian pickaxe', pick5: 'Pickaxe of the Frost King', pick6: 'Diamond pickaxe', armor1: 'Copper chestplate', armor2: 'Iron armor', armor3: 'Mithril armor', armor4: 'Obsidian armor', armor5: 'Crystal armor', helm1: 'Copper helmet', helm2: 'Iron helm', helm3: 'Mithril helm', helm4: 'Obsidian helm', helm5: 'Crystal helm' },
  mob: { slime: 'Slime', wolf: 'Wolf', skeleton: 'Skeleton', bat: 'Giant bat', shadow: 'Shadow wolf', treant: 'Dark treant', golem: 'Stone golem', wraith: 'Wraith of the Depths', dragon: 'Ignarok', frostwolf: 'Frost wolf', yeti: 'Peak yeti', wisp: 'Ancient wisp', hydra: 'Mist hydra', ember: 'Fire elemental', frostking: 'The Frost King', brasier: 'Brasier, Lord of Flames', goliath: 'Granite Goliath', nemesis: 'Nemesis, the Soul Devourer', diamondgolem: 'Diamond golem' },
  node: { tree: 'Tree', appletree: 'Apple tree', oak: 'Oak tree', magic: 'Magic tree', darkwood: 'Darkwood tree', copper: 'Copper vein', iron: 'Iron vein', mithril: 'Mithril vein', obsidian: 'Obsidian vein', frostwood: 'Frost pine', ice: 'Everice vein', mistwood: 'Mist willow', crystal: 'Mist crystal vein', fish: 'Fishing spot', salmon: 'Salmon school', trout: 'Trout school', silver: 'Silver vein', gold: 'Gold vein', emerald: 'Emerald vein', ruby: 'Ruby vein', diamond: 'Diamond vein' },
  skill: { wood: ['Woodcutting', 'Wood'], mining: ['Mining', 'Mine'], combat: ['Combat', 'Combat'], smith: ['Smithing', 'Smith'], fishing: ['Fishing', 'Fish'], cooking: ['Cooking', 'Cook'] },
  cosmetic: { skin_royal: 'Scarlet Noble', skin_obsidian: 'Obsidian Knight', skin_miner: 'Golden Miner', skin_dragon: 'Dragon Lord', aura_frost: 'Frost aura', aura_void: 'Void aura', aura_gold: 'Gold dust', aura_flame: 'Blaze', trail_flowers: 'Flower steps', trail_crystal: 'Obsidian shards', trail_gold: 'Golden steps', trail_embers: 'Ember steps', lvl_fireworks: 'Fireworks', lvl_dragon: 'Pillar of fire', crit_bolt: 'Purple lightning', crit_coins: 'Rain of nuggets', crit_dragon: 'Dragon breath', pet_cat: 'Kitty', pet_wisp: 'Wisp', pet_golem: 'Nugget golem', pet_dragon: 'Dragonling', skin_frost: 'Frost Lord', skin_shadow: 'Mist Stalker', skin_forest: 'Forest Warden', aura_nature: 'Woodland Aura', aura_shadow: 'Shadow Aura', trail_frost: 'Frost Steps', trail_shadow: 'Shadow Steps', lvl_frost: 'Frostfall', crit_frost: 'Frost Shards', pet_frostwisp: 'Frost Wisp', pet_embercat: 'Ember Cat', veil_spectral: 'Spectral Veil', frostcrown: 'Crown of the Frost King', cape_nemesis: 'Nemesis Cape' },
  slot: { skin: 'Outfits', aura: 'Auras', trail: 'Trails', levelfx: 'Level up', critfx: 'Criticals', pet: 'Pets' },
  pack: { pack_obsidian: 'Obsidian Knight Pack', pack_miner: 'Golden Miner Pack', pack_dragon: 'Dragon Pack', pack_frost: 'Frost Pack' },
  gemPack: { gems_starter: 'Starter Pack', gems_adventurer: 'Adventurer Pack', gems_legend: 'Legendary Pack' },
  achievement: { first_fish: 'First Catch', first_cook: 'First Cooked Dish', first_crit: 'First Critical Hit', first_meal: 'First Meal', first_boss: 'First Boss Down', first_rare: 'First Rare Drop', quests_10: 'Seasoned Adventurer', harvest_100: 'Heavy Harvester', level_99: 'True Master', quests_20: 'Legend of Valombre', millionaire: 'Millionaire', nemesis_slayer: 'Bane of Nemesis' },
  achievementDesc: { first_fish: 'Catch your first fish.', first_cook: 'Cook your first fish.', first_crit: 'Land your first critical hit.', first_meal: 'Eat your first meal.', first_boss: 'Defeat your first boss.', first_rare: 'Get your first rare drop.', quests_10: 'Complete 10 quests.', harvest_100: 'Harvest 100 nodes.', level_99: 'Reach level 99 in a skill.', quests_20: 'Complete all 20 quests.', millionaire: 'Hold 1,000,000 gold.', nemesis_slayer: 'Defeat Nemesis, the Soul Devourer.' },
  gemTag: { 'Populaire': 'Popular', 'Meilleure valeur': 'Best value' },
  gemPrice: { '3,99 $': '$3.99', '9,99 $': '$9.99', '24,99 $': '$24.99' },
  zone: { village: 'Valombre Village', forest: 'Whispering Forest', mine: 'Greyrock Mine', moors: 'Wild Moors', crypt: 'Dragon Crypt', darkforest: 'Dark Forest', deepmines: 'Deep Mines', peaks: 'Frozen Peaks', marsh: 'Misty Marsh', burnt: 'Scorched Lands', nemesis: "Nemesis' Lair", eastwood: 'Eastwood', mine1: 'Mine — Level 1', mine2: 'Mine — Level 2', mine3: 'Mine — Level 3' },
  npc: { elder: "Aldric the Elder", merchant: 'Mira the Merchant', ranger: 'Sylvain the Ranger', guide: 'Nils the Guide' },
  quest: [
    'Chop 3 logs in the forest (to the north)',
    'Mine 3 copper at the mine (to the east)',
    'Forge a copper sword at the anvil',
    'Equip your sword (Bag menu)',
    'Defeat 5 slimes (to the south)',
    'Defeat 6 wolves',
    'Reach Combat 10 to open the Crypt',
    'Slay Ignarok, the dragon of the Crypt',
    'Chop 5 darkwood in the Dark Forest (to the east)',
    'Mine 5 obsidian in the Deep Mines (to the south)',
    'Forge an Obsidian blade at the anvil',
    'Defeat 8 dark treants in the Dark Forest',
    'Defeat 6 stone golems in the Deep Mines',
    'Slay the Wraith of the Depths, guardian of the Mines',
    'Chop 5 frostwood in the Frozen Peaks (to the north)',
    'Mine 5 mist crystals in the Misty Marsh (to the east)',
    'Forge a Blade of the Frost King at the anvil',
    'Defeat 6 peak yetis in the Frozen Peaks',
    'Defeat 5 mist hydras in the Misty Marsh',
    'Slay the Frost King, sovereign of the Frozen Peaks',
  ],
  botLines: ['gg!', 'anyone selling iron?', 'lvl up at last', 'that wolf got me', 'nice dragonling', 'crypt run?', 'farming copper', 'hi', 'that skin is so cool', '2 more levels to go'],
};
const FR_NPC_NAMES = { elder: "Aldric l'Ancien", merchant: 'Mira la Marchande', ranger: 'Sylvain le Rôdeur', guide: 'Nils le Guide' };
function itemName(id) { return I18N.lang === 'en' ? (EN_NAMES.item[id] || (typeof ITEMS !== 'undefined' && ITEMS[id] ? ITEMS[id].name : id)) : (typeof ITEMS !== 'undefined' && ITEMS[id] ? ITEMS[id].name : id); }
function mobName(type) { return I18N.lang === 'en' ? (EN_NAMES.mob[type] || (typeof MOBS !== 'undefined' && MOBS[type] ? MOBS[type].name : type)) : (typeof MOBS !== 'undefined' && MOBS[type] ? MOBS[type].name : type); }
function nodeName(type) { return I18N.lang === 'en' ? (EN_NAMES.node[type] || (typeof NODES !== 'undefined' && NODES[type] ? NODES[type].name : type)) : (typeof NODES !== 'undefined' && NODES[type] ? NODES[type].name : type); }
function skillName(k) { return I18N.lang === 'en' ? (EN_NAMES.skill[k] ? EN_NAMES.skill[k][0] : k) : (typeof SKILLS !== 'undefined' && SKILLS[k] ? SKILLS[k].name : k); }
function skillShort(k) { return I18N.lang === 'en' ? (EN_NAMES.skill[k] ? EN_NAMES.skill[k][1] : k) : (typeof SKILLS !== 'undefined' && SKILLS[k] ? SKILLS[k].short : k); }
function cosmeticName(id) { return I18N.lang === 'en' ? (EN_NAMES.cosmetic[id] || (typeof COSMETICS !== 'undefined' && COSMETICS[id] ? COSMETICS[id].name : id)) : (typeof COSMETICS !== 'undefined' && COSMETICS[id] ? COSMETICS[id].name : id); }
function slotName(slot) { return I18N.lang === 'en' ? (EN_NAMES.slot[slot] || slot) : (typeof COSMETIC_SLOTS !== 'undefined' && COSMETIC_SLOTS[slot] ? COSMETIC_SLOTS[slot] : slot); }
function packName(id) { const p = typeof THEME_PACKS !== 'undefined' ? THEME_PACKS.find(x => x.id === id) : null; return I18N.lang === 'en' ? (EN_NAMES.pack[id] || (p ? p.name : id)) : (p ? p.name : id); }
function gemPackName(id) { const p = typeof GEM_PACKS !== 'undefined' ? GEM_PACKS.find(x => x.id === id) : null; return I18N.lang === 'en' ? (EN_NAMES.gemPack[id] || (p ? p.name : id)) : (p ? p.name : id); }
function gemPackTag(tag) { return I18N.lang === 'en' ? (EN_NAMES.gemTag[tag] || tag) : tag; }
function gemPackPrice(price) { return I18N.lang === 'en' ? (EN_NAMES.gemPrice[price] || price) : price; }
function zoneName(z) { return I18N.lang === 'en' ? (EN_NAMES.zone[z.key] || z.name) : z.name; }
function npcNameById(id) { return I18N.lang === 'en' ? (EN_NAMES.npc[id] || id) : (FR_NPC_NAMES[id] || id); }
function npcName(n) { return I18N.lang === 'en' ? (EN_NAMES.npc[n.id] || n.name) : n.name; }
function questText(i) { return I18N.lang === 'en' ? (EN_NAMES.quest[i] || (typeof QUESTS !== 'undefined' && QUESTS[i] ? QUESTS[i].text : '')) : (typeof QUESTS !== 'undefined' && QUESTS[i] ? QUESTS[i].text : ''); }
function achievementName(id) { const a = typeof ACHIEVEMENTS !== 'undefined' ? ACHIEVEMENTS.find(x => x.id === id) : null; return I18N.lang === 'en' ? (EN_NAMES.achievement[id] || (a ? a.name : id)) : (a ? a.name : id); }
function achievementDesc(id) { const a = typeof ACHIEVEMENTS !== 'undefined' ? ACHIEVEMENTS.find(x => x.id === id) : null; return I18N.lang === 'en' ? (EN_NAMES.achievementDesc[id] || (a ? a.desc : '')) : (a ? a.desc : ''); }

// Toutes les données de jeu. Ajouter un item, un monstre ou une recette = éditer ce fichier.
const TILE = 40, ISO_Y = 0.78;

const SKILLS = {
  wood:   { name: 'Bûcheronnage', short: 'Bois',   color: '#6fbf5a' },
  mining: { name: 'Minage',       short: 'Mine',   color: '#d99a4e' },
  combat: { name: 'Combat',       short: 'Combat', color: '#e05a4f' },
  smith:  { name: 'Forge',        short: 'Forge',  color: '#5aa7d9' },
  fishing:{ name: 'Pêche',        short: 'Pêche',  color: '#3aa7a3' },
  cooking:{ name: 'Cuisine',      short: 'Cuisine', color: '#e07830' },
};

// Statuts de combat (v4.5) : runtime seulement, jamais persistés.
// dps = dégâts par seconde, dur = durée en secondes. La brûlure est
// appliquée par le boss de feu Brasier (v4.5, travailleur 2) ; les autres
// statuts sont déjà utilisés par l'hydre (poison), le loup d'ombre et le
// tréant (saignement), le Roi des Glaces (gel).
const STATUS_DEFS = {
  poison: { dps: 2, dur: 6, color: '#6fd66a' },
  burn:   { dps: 3, dur: 5, color: '#ff7a1a' },
  bleed:  { dps: 2, dur: 8, color: '#e0453a' },
  freeze: { dps: 0, dur: 4, color: '#8fe3ff' },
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
  frostwood:{ name: 'Bois givré', type: 'res', color: '#bcd9e8', sell: 70 },
  ice:     { name: 'Glace éternelle', type: 'res', color: '#8fe3ff', sell: 85 },
  mistwood:{ name: 'Bois de brume', type: 'res', color: '#7a9a6a', sell: 95 },
  crystal: { name: 'Cristal de brume', type: 'res', color: '#9a7fe0', sell: 120 },
  silver:  { name: 'Argent', type: 'res', color: '#c9d2da', sell: 150 },
  gold:    { name: 'Or', type: 'res', color: '#ffd257', sell: 300 },
  emerald: { name: 'Émeraude', type: 'res', color: '#3ddc84', sell: 450 },
  ruby:    { name: 'Rubis', type: 'res', color: '#e0453a', sell: 700 },
  diamond: { name: 'Diamant', type: 'res', color: '#8fe3ff', sell: 1200 },
  frostcrown:{ name: 'Couronne du Roi des Glaces', type: 'res', color: '#ffd257', sell: 1500 },
  potion:  { name: 'Potion', type: 'use', color: '#ff5d73', heal: 45, sell: 10 },
  apple:   { name: 'Pomme', type: 'use', color: '#e0453a', hunger: 20, sell: 6 },
  elixir:  { name: 'Élixir', type: 'use', color: '#ffb02e', heal: 140, sell: 40 },
  darkelixir: { name: 'Élixir sombre', type: 'use', color: '#b36bff', heal: 200, sell: 90 },
  royalelixir: { name: 'Élixir royal', type: 'use', color: '#8fe3ff', heal: 320, sell: 180 },
  fish:    { name: 'Poisson', type: 'use', color: '#7ab8d9', hunger: 15, heal: 5, sell: 12 },
  salmon:  { name: 'Saumon', type: 'use', color: '#e07a5a', hunger: 30, heal: 10, sell: 30 },
  trout:   { name: 'Truite', type: 'use', color: '#7ab8a0', hunger: 40, heal: 20, sell: 45 },
  fish_grilled: { name: 'Poisson grillé', type: 'use', color: '#c98a4b', hunger: 30, heal: 15, sell: 20 },
  salmon_grilled: { name: 'Saumon grillé', type: 'use', color: '#c25a3a', hunger: 50, heal: 25, sell: 55 },
  trout_grilled: { name: 'Truite grillée', type: 'use', color: '#b0703a', hunger: 55, heal: 30, sell: 80 },
  rod:     { name: 'Canne à pêche', type: 'equip', slot: 'rod', speed: .25, color: '#8a6a2f', sell: 40 },
  sword1:  { name: 'Épée de cuivre', type: 'equip', slot: 'weapon', atk: 7, color: '#d9793a', sell: 30 },
  sword2:  { name: 'Épée de fer', type: 'equip', slot: 'weapon', atk: 15, color: '#c9d2da', sell: 110 },
  sword3:  { name: 'Lame de mithril', type: 'equip', slot: 'weapon', atk: 28, color: '#4fd1c5', sell: 400 },
  sword4:  { name: 'Lame d\'obsidienne', type: 'equip', slot: 'weapon', atk: 42, color: '#3a3a55', sell: 900 },
  sword5:  { name: 'Lame du Roi des Glaces', type: 'equip', slot: 'weapon', atk: 58, color: '#8fe3ff', sell: 1800 },
  // Epées drops rares des boss (v4.6) : non forgées, non vendues chez Mira,
  // obtenues uniquement en battant le boss (tirage ~10 %). Echelle calée
  // sur le niveau du boss ; la Lame de Némésis (atk 70) est la meilleure
  // arme du jeu (devant la Lame du Roi des Glaces forgée, atk 58).
  sword_ignarok: { name: "Lame d'Ignarok", type: 'equip', slot: 'weapon', atk: 35, color: '#e0453a', sell: 1000 },
  sword_frost:   { name: 'Lame de Givre', type: 'equip', slot: 'weapon', atk: 50, color: '#8fe3ff', sell: 1400 },
  sword_brasier: { name: 'Lame de Brasier', type: 'equip', slot: 'weapon', atk: 55, color: '#ff6a1a', sell: 1600 },
  sword_goliath: { name: 'Lame de Goliath', type: 'equip', slot: 'weapon', atk: 65, color: '#97a3ad', sell: 2000 },
  sword_nemesis: { name: "Lame de Némésis", type: 'equip', slot: 'weapon', atk: 70, color: '#b36bff', sell: 2500 },
  axe1:   { name: 'Hache de cuivre', type: 'equip', slot: 'axe', speed: .15, color: '#d9793a', sell: 25 },
  axe2:   { name: 'Hache de fer', type: 'equip', slot: 'axe', speed: .30, color: '#c9d2da', sell: 100 },
  axe3:   { name: 'Hache de mithril', type: 'equip', slot: 'axe', speed: .50, color: '#4fd1c5', sell: 350 },
  axe4:   { name: "Hache d'obsidienne", type: 'equip', slot: 'axe', speed: .70, color: '#3a3a55', sell: 800 },
  axe5:   { name: 'Hache du Roi des Glaces', type: 'equip', slot: 'axe', speed: 1, color: '#8fe3ff', sell: 1600 },
  pick1:  { name: 'Pioche de cuivre', type: 'equip', slot: 'pick', speed: .15, color: '#d9793a', sell: 25 },
  pick2:  { name: 'Pioche de fer', type: 'equip', slot: 'pick', speed: .30, color: '#c9d2da', sell: 100 },
  pick3:  { name: 'Pioche de mithril', type: 'equip', slot: 'pick', speed: .50, color: '#4fd1c5', sell: 350 },
  pick4:  { name: "Pioche d'obsidienne", type: 'equip', slot: 'pick', speed: .70, color: '#3a3a55', sell: 800 },
  pick5:  { name: 'Pioche du Roi des Glaces', type: 'equip', slot: 'pick', speed: 1, color: '#8fe3ff', sell: 1600 },
  pick6:  { name: 'Pioche de diamant', type: 'equip', slot: 'pick', speed: 1.2, color: '#8fe3ff', sell: 3000 },
  armor1:  { name: 'Plastron de cuivre', type: 'equip', slot: 'body', def: 3, color: '#c46f36', sell: 40 },
  armor2:  { name: 'Armure de fer', type: 'equip', slot: 'body', def: 7, color: '#97a3ad', sell: 150 },
  armor3:  { name: 'Armure de mithril', type: 'equip', slot: 'body', def: 13, color: '#3ba99f', sell: 500 },
  armor4:  { name: 'Armure d\'obsidienne', type: 'equip', slot: 'body', def: 18, color: '#2f2f42', sell: 1100 },
  armor5:  { name: 'Armure de cristal', type: 'equip', slot: 'body', def: 24, color: '#9a7fe0', sell: 2200 },
  helm1:   { name: 'Casque de cuivre', type: 'equip', slot: 'head', def: 2, color: '#d9793a', sell: 25 },
  helm2:   { name: 'Heaume de fer', type: 'equip', slot: 'head', def: 4, color: '#aab4bd', sell: 100 },
  helm3:   { name: 'Heaume de mithril', type: 'equip', slot: 'head', def: 8, color: '#4fd1c5', sell: 350 },
  helm4:   { name: 'Heaume d\'obsidienne', type: 'equip', slot: 'head', def: 11, color: '#3a3a55', sell: 750 },
  helm5:   { name: 'Heaume de cristal', type: 'equip', slot: 'head', def: 15, color: '#9a7fe0', sell: 1500 },
};

const RECIPES = [
  { out: 'potion', lvl: 1,  xp: 18,  in: { gel: 2 } },
  { out: 'sword1', lvl: 1,  xp: 60,  in: { copper: 3, wood: 3 } },
  { out: 'axe1', lvl: 1,  xp: 60,  in: { copper: 3, wood: 3 } },
  { out: 'pick1', lvl: 1,  xp: 60,  in: { copper: 3, wood: 3 } },
  { out: 'rod', lvl: 1,  xp: 60,  in: { wood: 3, copper: 2 } },
  { out: 'helm1',  lvl: 2,  xp: 70,  in: { copper: 4 } },
  { out: 'armor1', lvl: 3,  xp: 110, in: { copper: 7, wood: 2 } },
  { out: 'sword2', lvl: 5,  xp: 230, in: { iron: 5, oak: 3 } },
  { out: 'axe2', lvl: 5,  xp: 230, in: { iron: 5, oak: 3 } },
  { out: 'pick2', lvl: 5,  xp: 230, in: { iron: 5, oak: 3 } },
  { out: 'helm2',  lvl: 6,  xp: 240, in: { iron: 6, fur: 2 } },
  { out: 'armor2', lvl: 7,  xp: 380, in: { iron: 10, fur: 4 } },
  { out: 'elixir', lvl: 8,  xp: 120, in: { gel: 4, bone: 1 } },
  { out: 'sword3', lvl: 10, xp: 800, in: { mithril: 7, magic: 4 } },
  { out: 'axe3', lvl: 10, xp: 800, in: { mithril: 7, magic: 4 } },
  { out: 'pick3', lvl: 10, xp: 800, in: { mithril: 7, magic: 4 } },
  { out: 'helm3',  lvl: 11, xp: 800, in: { mithril: 8, bone: 3 } },
  { out: 'armor3', lvl: 12, xp: 1200, in: { mithril: 14, bone: 6 } },
  { out: 'darkelixir', lvl: 11, xp: 300, in: { essence: 3, gel: 2 } },
  { out: 'sword4', lvl: 12, xp: 1600, in: { obsidian: 8, darkwood: 5 } },
  { out: 'axe4', lvl: 12, xp: 1600, in: { obsidian: 8, darkwood: 5 } },
  { out: 'pick4', lvl: 12, xp: 1600, in: { obsidian: 8, darkwood: 5 } },
  { out: 'helm4',  lvl: 12, xp: 1400, in: { obsidian: 8, bone: 4 } },
  { out: 'armor4', lvl: 13, xp: 2000, in: { obsidian: 12, darkwood: 6 } },
  { out: 'royalelixir', lvl: 14, xp: 500, in: { ice: 3, crystal: 2, gel: 2 } },
  { out: 'sword5', lvl: 15, xp: 2600, in: { crystal: 6, frostwood: 5, obsidian: 4 } },
  { out: 'axe5', lvl: 15, xp: 2600, in: { crystal: 6, frostwood: 5, obsidian: 4 } },
  { out: 'pick5', lvl: 15, xp: 2600, in: { crystal: 6, frostwood: 5, obsidian: 4 } },
  { out: 'helm5', lvl: 15, xp: 2200, in: { crystal: 6, mistwood: 4, bone: 4 } },
  { out: 'armor5', lvl: 16, xp: 3000, in: { crystal: 10, mistwood: 6, obsidian: 4 } },
  { out: 'pick6', lvl: 16, xp: 4000, in: { diamond: 6, crystal: 4 } },
];

// Recettes de cuisine (v4.6) : 1 cru -> 1 grillé, cuit au feu de camp.
// xp = XP Cuisine gagnée si la cuisson réussit (le raté ne donne rien).
const COOK_RECIPES = [
  { in: 'fish', out: 'fish_grilled', xp: 20 },
  { in: 'salmon', out: 'salmon_grilled', xp: 40 },
  { in: 'trout', out: 'trout_grilled', xp: 60 }, // v4.7 : truite du Grand Lac
];

const NODES = {
  tree:    { name: 'Arbre', skill: 'wood', lvl: 1, xp: 25, item: 'wood', time: 1.5, respawn: 7, kind: 'tree', color: '#3f8f3a' },
  appletree:{ name: 'Pommier', skill: 'wood', lvl: 1, xp: 25, item: 'apple', time: 1.5, respawn: 7, kind: 'tree', color: '#3f8f3a' },
  oak:     { name: 'Chêne', skill: 'wood', lvl: 5, xp: 60, item: 'oak', time: 2.0, respawn: 11, kind: 'tree', color: '#a3a832' },
  magic:   { name: 'Arbre magique', skill: 'wood', lvl: 10, xp: 140, item: 'magic', time: 2.6, respawn: 16, kind: 'tree', color: '#7b5fe0' },
  darkwood:{ name: 'Arbre sombre', skill: 'wood', lvl: 12, xp: 220, item: 'darkwood', time: 3.0, respawn: 18, kind: 'tree', color: '#5a3d7a' },
  copper:  { name: 'Filon de cuivre', skill: 'mining', lvl: 1, xp: 28, item: 'copper', time: 1.6, respawn: 7, kind: 'rock', color: '#d9793a' },
  iron:    { name: 'Filon de fer', skill: 'mining', lvl: 5, xp: 70, item: 'iron', time: 2.1, respawn: 11, kind: 'rock', color: '#dfe7ee' },
  mithril: { name: 'Filon de mithril', skill: 'mining', lvl: 10, xp: 160, item: 'mithril', time: 2.7, respawn: 16, kind: 'rock', color: '#4fd1c5' },
  obsidian:{ name: 'Filon d\'obsidienne', skill: 'mining', lvl: 13, xp: 260, item: 'obsidian', time: 3.2, respawn: 18, kind: 'rock', color: '#2b2b3a' },
  frostwood:{ name: 'Pin givré', skill: 'wood', lvl: 14, xp: 300, item: 'frostwood', time: 3.4, respawn: 20, kind: 'tree', color: '#bcd9e8' },
  ice:     { name: 'Filon de glace éternelle', skill: 'mining', lvl: 15, xp: 340, item: 'ice', time: 3.5, respawn: 20, kind: 'rock', color: '#8fe3ff' },
  mistwood:{ name: 'Saule brumeux', skill: 'wood', lvl: 16, xp: 370, item: 'mistwood', time: 3.6, respawn: 20, kind: 'tree', color: '#7a9a6a' },
  crystal: { name: 'Filon de cristal de brume', skill: 'mining', lvl: 17, xp: 410, item: 'crystal', time: 3.8, respawn: 22, kind: 'rock', color: '#9a7fe0' },
  silver:  { name: "Filon d'argent", skill: 'mining', lvl: 15, xp: 300, item: 'silver', time: 3.4, respawn: 20, kind: 'rock', color: '#c9d2da' },
  gold:    { name: "Filon d'or", skill: 'mining', lvl: 30, xp: 600, item: 'gold', time: 4.0, respawn: 24, kind: 'rock', color: '#ffd257' },
  emerald: { name: "Filon d'émeraude", skill: 'mining', lvl: 35, xp: 750, item: 'emerald', time: 4.2, respawn: 26, kind: 'rock', color: '#3ddc84' },
  ruby:    { name: 'Filon de rubis', skill: 'mining', lvl: 50, xp: 1100, item: 'ruby', time: 4.6, respawn: 28, kind: 'rock', color: '#e0453a' },
  diamond: { name: 'Filon de diamant', skill: 'mining', lvl: 60, xp: 1500, item: 'diamond', time: 5.0, respawn: 30, kind: 'rock', color: '#8fe3ff' },
  fish:    { name: 'Point de pêche', skill: 'fishing', lvl: 1, xp: 30, item: 'fish', time: 2.0, respawn: 8, kind: 'spot', color: '#7ab8d9' },
  salmon:  { name: 'Banc de saumons', skill: 'fishing', lvl: 10, xp: 120, item: 'salmon', time: 3.0, respawn: 14, kind: 'spot', color: '#e07a5a' },
  trout:   { name: 'Banc de truites', skill: 'fishing', lvl: 20, xp: 200, item: 'trout', time: 3.5, respawn: 16, kind: 'spot', color: '#7ab8a0' },
};

const MOBS = {
  slime:    { name: 'Gluant', lvl: 1, hp: 28, atk: 4, xp: 32, gold: [3, 9], respawn: 6, size: 1, drops: [['gel', .85], ['potion', .15]] },
  wolf:     { name: 'Loup', lvl: 5, hp: 95, atk: 12, xp: 95, gold: [12, 28], respawn: 9, size: 1.1, drops: [['fur', .8], ['potion', .25]] },
  skeleton: { name: 'Squelette', lvl: 10, hp: 240, atk: 25, xp: 260, gold: [40, 85], respawn: 12, size: 1.1, drops: [['bone', .8], ['elixir', .15]] },
  bat:      { name: 'Chauve-souris géante', lvl: 12, hp: 300, atk: 28, xp: 340, gold: [50, 110], respawn: 10, size: .9, drops: [['fur', .6], ['potion', .3]] },
  shadow:   { name: 'Loup d\'ombre', lvl: 13, hp: 380, atk: 30, xp: 420, gold: [60, 130], respawn: 11, size: 1.1, status: { type: 'bleed', chance: 0.3, dps: 2, dur: 8 }, drops: [['essence', .7], ['elixir', .15]] },
  treant:   { name: 'Tréant sombre', lvl: 15, hp: 520, atk: 34, xp: 560, gold: [90, 180], respawn: 13, size: 1.4, status: { type: 'bleed', chance: 0.3, dps: 2, dur: 8 }, drops: [['darkwood', .9], ['essence', .4]] },
  golem:    { name: 'Golem de pierre', lvl: 16, hp: 700, atk: 38, xp: 700, gold: [120, 220], respawn: 14, size: 1.4, drops: [['obsidian', .8], ['iron', .5]] },
  diamondgolem: { name: 'Golem de diamant', lvl: 45, hp: 9000, atk: 110, xp: 25000, gold: [8000, 12000], respawn: 120, size: 1.8, drops: [['diamond', .8], ['ruby', .5]] },
  wraith:   { name: 'Spectre des Profondeurs', lvl: 20, hp: 2400, atk: 52, xp: 5000, gold: [1500, 2500], respawn: 90, size: 1.8, boss: true, drops: [['spectral', 1], ['elixir', 2]], rare: [{ item: 'veil_spectral', chance: 0.10 }] },
  dragon:   { name: 'Ignarok', lvl: 18, hp: 1600, atk: 44, xp: 3000, gold: [800, 1400], respawn: 60, size: 2.3, boss: true, drops: [['scale', 1], ['elixir', 1]], rare: [{ item: 'sword_ignarok', chance: 0.10 }] },
  frostwolf:{ name: 'Loup de givre', lvl: 21, hp: 950, atk: 55, xp: 1000, gold: [160, 300], respawn: 12, size: 1.1, drops: [['fur', .7], ['ice', .4]] },
  yeti:     { name: 'Yéti des cimes', lvl: 23, hp: 1250, atk: 62, xp: 1300, gold: [200, 360], respawn: 14, size: 1.5, drops: [['frostwood', .9], ['ice', .5]] },
  wisp:     { name: 'Feu follet ancien', lvl: 24, hp: 1350, atk: 65, xp: 1450, gold: [220, 400], respawn: 13, size: 1, drops: [['essence', .7], ['crystal', .5]] },
  hydra:    { name: 'Hydre des brumes', lvl: 26, hp: 1800, atk: 72, xp: 1800, gold: [280, 500], respawn: 15, size: 1.6, status: { type: 'poison', chance: 0.35, dps: 2, dur: 6 }, drops: [['crystal', .8], ['mistwood', .6]] },
  // v4.7 : mob de feu des Terres Brûlées (sud-est), lvl 35, brûlure.
  ember:    { name: 'Élémentaire de feu', lvl: 35, hp: 3500, atk: 95, xp: 5000, gold: [600, 1200], respawn: 15, size: 1.4, status: { type: 'burn', chance: 0.35, dps: 3, dur: 5 }, drops: [['scale', .6], ['royalelixir', .15]] },
  frostking:{ name: 'Le Roi des Glaces', lvl: 29, hp: 4500, atk: 78, xp: 12000, gold: [4000, 6000], respawn: 120, size: 2.3, boss: true, status: { type: 'freeze', chance: 0.35, dps: 0, dur: 4 }, drops: [['frostcrown', 1], ['crystal', 3], ['royalelixir', 1]], rare: [{ item: 'frostcrown', chance: 0.10 }, { item: 'sword_frost', chance: 0.10 }] },
  // Boss de haut niveau v4.5 (travailleur 2) : calibrés pour un joueur
  // Combat 99 (1668 PV, défense max 39, ~300 dégâts/coup avec la meilleure
  // épée + pack) — durs mais gagnables avec potions et équipement max.
  // Dégâts subis = max(1, atk x rand(.8,1.2) - def), attaque toutes les 1,5 s.
  brasier:  { name: 'Brasier, le Seigneur des Flammes', lvl: 50, hp: 10000, atk: 120, xp: 30000, gold: [12000, 18000], respawn: 180, size: 2.0, boss: true, status: { type: 'burn', chance: 0.35, dps: 3, dur: 5 }, drops: [['scale', 1], ['royalelixir', 1]], rare: [{ item: 'sword_brasier', chance: 0.10 }] },
  goliath:  { name: 'Goliath de Granit', lvl: 75, hp: 20000, atk: 160, xp: 60000, gold: [25000, 40000], respawn: 240, size: 2.4, boss: true, drops: [['obsidian', 1], ['crystal', 1], ['royalelixir', 1]], rare: [{ item: 'sword_goliath', chance: 0.10 }] },
  nemesis:  { name: 'Némésis, le Dévoreur d\'Âmes', lvl: 99, hp: 30000, atk: 200, xp: 100000, gold: [50000, 80000], gems: 500, respawn: 300, size: 2.3, boss: true, drops: [['spectral', 1], ['crystal', 1], ['royalelixir', 1]], rare: [{ item: 'cape_nemesis', chance: 0.10 }, { item: 'sword_nemesis', chance: 0.10 }] },
};

// ---------- Drops rares des boss (v4.6) ----------
// Un tirage indépendant par entrée de `MOBS[boss].rare` (~10 % chacune) ;
// un boss peut donc donner deux drops rares à la fois (cosmétique + arme).
// La liste sert à la Collection du profil et à la validation des
// sauvegardes ; les tirages eux-mêmes vivent dans MOBS[].rare.
// 'frostcrown' : l'item ressource du même nom (drop garanti du Roi des
// Glaces) existe déjà ; le drop rare est la version cosmétique (skin),
// dans l'espace de noms COSMETICS, séparé de l'inventaire.
const RARE_DROPS = [
  { boss: 'dragon', item: 'sword_ignarok' },
  { boss: 'wraith', item: 'veil_spectral' },
  { boss: 'frostking', item: 'frostcrown' },
  { boss: 'frostking', item: 'sword_frost' },
  { boss: 'brasier', item: 'sword_brasier' },
  { boss: 'goliath', item: 'sword_goliath' },
  { boss: 'nemesis', item: 'cape_nemesis' },
  { boss: 'nemesis', item: 'sword_nemesis' },
];
function isRareDrop(item) { return RARE_DROPS.some(r => r.item === item); }
function rareDropName(item) { return COSMETICS[item] ? cosmeticName(item) : itemName(item); }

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
  { text: 'Coupe 5 bois givrés dans les Cimes Gelées (au nord)', ev: 'get:frostwood', n: 5, gold: 1000, target: 'frostwood' },
  { text: 'Mine 5 cristaux de brume dans le Marais des Brumes (à l\'est)', ev: 'get:crystal', n: 5, gold: 1500, target: 'crystal' },
  { text: 'Forge une Lame du Roi des Glaces à l\'enclume', ev: 'craft:sword5', n: 1, gold: 2500, target: 'anvil' },
  { text: 'Vaincs 6 yétis des cimes dans les Cimes Gelées', ev: 'kill:yeti', n: 6, gold: 3000, target: 'yeti' },
  { text: 'Vaincs 5 hydres des brumes dans le Marais des Brumes', ev: 'kill:hydra', n: 5, gold: 4000, target: 'hydra' },
  { text: 'Abats le Roi des Glaces, souverain des Cimes Gelées', ev: 'kill:frostking', n: 1, gold: 15000, target: 'frostking' },
];

// ---------- Succès (v4.6) ----------
// Récompenses en gemmes volontairement petites (25-100) pour ne pas
// casser l'économie : le total des 12 succès vaut 700 gemmes, soit moins
// qu'un Pack Débutant acheté (1200 gemmes). Table dans config.js comme
// toutes les autres données de jeu (QUESTS, ITEMS) : pas de nouveau module,
// donc build.js et index.html n'ont rien de plus à charger.
const ACHIEVEMENTS = [
  { id: 'first_fish', name: 'Premier poisson', desc: 'Attrape ton premier poisson.', gems: 25 },
  { id: 'first_cook', name: 'Premier plat cuisiné', desc: 'Cuisine ton premier poisson.', gems: 25 },
  { id: 'first_crit', name: 'Premier coup critique', desc: 'Inflige ton premier coup critique.', gems: 25 },
  { id: 'first_meal', name: 'Premier repas', desc: 'Mange ton premier repas.', gems: 25 },
  { id: 'first_boss', name: 'Premier boss vaincu', desc: 'Vaincs ton premier boss.', gems: 50 },
  { id: 'first_rare', name: 'Premier drop rare', desc: 'Obtiens ton premier butin rare.', gems: 50 },
  { id: 'quests_10', name: 'Aventurier confirmé', desc: 'Termine 10 quêtes.', gems: 50 },
  { id: 'harvest_100', name: 'Récolte intensive', desc: 'Récolte 100 nœuds.', gems: 50 },
  { id: 'level_99', name: 'Maître absolu', desc: 'Atteins le niveau 99 dans une compétence.', gems: 100 },
  { id: 'quests_20', name: 'Légende de Valombre', desc: 'Termine les 20 quêtes.', gems: 100 },
  { id: 'millionaire', name: 'Millionnaire', desc: 'Possède 1 000 000 d\'or.', gems: 100 },
  { id: 'nemesis_slayer', name: 'Fléau de Némésis', desc: 'Vaincs Némésis, le Dévoreur d\'Âmes.', gems: 100 },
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
  skin_frost:    { slot: 'skin', name: 'Seigneur du givre', price: 2000, rarity: 'legend', look: { body: '#bcd9e8', trim: '#8fe3ff', head: '#dff2ff', hat: 'helm', cape: '#5a8aa8', weapon: '#8fe3ff', eyes: '#dff2ff' } },
  skin_shadow:   { slot: 'skin', name: 'Rôdeur des brumes', price: 1200, rarity: 'epic', look: { body: '#2e3d33', trim: '#9a7fe0', head: '#3d5a3a', hat: 'helm', cape: '#22301f', weapon: '#9a7fe0' } },
  skin_forest:   { slot: 'skin', name: 'Gardien de la forêt', price: 900, rarity: 'epic', look: { body: '#3f8f3a', trim: '#c7ff8a', head: '#2d5a27', hat: 'helm', cape: '#2d5a27', weapon: '#c7ff8a' } },
  aura_nature:   { slot: 'aura', name: 'Aura sylvestre', price: 600, rarity: 'epic', color: '#7ee07a' },
  aura_shadow:   { slot: 'aura', name: "Aura d'ombre", price: 1000, rarity: 'epic', color: '#6c3bb5' },
  trail_frost:   { slot: 'trail', name: 'Pas givrés', price: 700, rarity: 'epic', colors: ['#bcd9e8', '#8fe3ff'] },
  trail_shadow:  { slot: 'trail', name: "Pas d'ombre", price: 800, rarity: 'epic', colors: ['#6c3bb5', '#2b2b3a'] },
  lvl_frost:     { slot: 'levelfx', name: 'Pluie de givre', price: 900, rarity: 'epic', colors: ['#bcd9e8', '#8fe3ff', '#ffffff'] },
  crit_frost:    { slot: 'critfx', name: 'Éclats de givre', price: 800, rarity: 'epic', colors: ['#8fe3ff', '#bcd9e8'] },
  pet_frostwisp: { slot: 'pet', name: 'Feu follet givré', price: 900, rarity: 'epic', kind: 'wisp', color: '#8fe3ff' },
  pet_embercat:  { slot: 'pet', name: 'Chat de braise', price: 600, rarity: 'rare', kind: 'cat', color: '#ff6a1a' },
  // Cosmétiques drops rares des boss (v4.6) : jamais vendus en boutique
  // (filtrés dans v_shop), obtenus uniquement par le tirage ~10 % du boss.
  // Le prix affiché ne sert qu'à valoriser l'objet ; aucun chemin d'achat
  // ne les propose. 'frostcrown' reprend l'id de l'item ressource du même
  // nom (drop garanti du Roi des Glaces) : espaces de noms séparés.
  veil_spectral: { slot: 'skin', name: 'Voile spectral', price: 1500, rarity: 'legend', dropOnly: true, look: { body: '#3a2a5a', trim: '#e4c6ff', head: '#e4c6ff', hat: 'horns', cape: '#6c3bb5', weapon: '#e4c6ff', eyes: '#e4c6ff' } },
  frostcrown:    { slot: 'skin', name: 'Couronne du Roi des Glaces', price: 2500, rarity: 'legend', dropOnly: true, look: { body: '#5a8aa8', trim: '#8fe3ff', head: '#dff2ff', hat: 'crown', cape: '#5a8aa8', weapon: '#8fe3ff', eyes: '#dff2ff' } },
  cape_nemesis:  { slot: 'skin', name: 'Cape de Némésis', price: 3000, rarity: 'legend', dropOnly: true, look: { body: '#1a1026', trim: '#b36bff', head: '#2b1a3a', hat: 'horns', cape: '#b36bff', weapon: '#b36bff', eyes: '#ff3b1a' } },
};
const THEME_PACKS = [
  { id: 'pack_obsidian', name: 'Pack Chevalier d\'Obsidienne', price: 2100, dmgPct: 5, items: ['skin_obsidian', 'aura_void', 'trail_crystal', 'crit_bolt', 'pet_wisp'] },
  { id: 'pack_miner', name: 'Pack Mineur Doré', price: 2300, dmgPct: 8, items: ['skin_miner', 'aura_gold', 'trail_gold', 'crit_coins', 'pet_golem'] },
  { id: 'pack_dragon', name: 'Pack Dragon', price: 5500, dmgPct: 15, items: ['skin_dragon', 'aura_flame', 'trail_embers', 'lvl_dragon', 'crit_dragon', 'pet_dragon'] },
  { id: 'pack_frost', name: 'Pack Givre', price: 3900, dmgPct: 10, items: ['skin_frost', 'aura_frost', 'trail_frost', 'crit_frost', 'pet_frostwisp'] },
];
const GEM_PACKS = [
  { id: 'gems_starter', name: 'Pack Débutant', gems: 1200, price: '3,99 $' },
  { id: 'gems_adventurer', name: 'Pack Aventurier', gems: 4000, price: '9,99 $', tag: 'Populaire' },
  { id: 'gems_legend', name: 'Pack Légendaire', gems: 12000, price: '24,99 $', tag: 'Meilleure valeur' },
];
