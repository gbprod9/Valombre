# Valombre — RPG 2D

**Valombre** est un prototype de RPG 2D en français, inspiré de RuneScape. Coupe du bois, mine du minerai, forge tes armes à l'enclume, combats des monstres et suis une chaîne de 20 quêtes jusqu'au Roi des Glaces — pendant que 10 joueurs simulés farment et discutent autour de toi.

## Jouer

- **En ligne :** https://gbprod9.github.io/Valombre/ (une fois GitHub Pages activé)
- **Sur itch.io :** https://gbprod9.itch.io/valombre
- **En local :** ouvrir `index.html` (ou `dist/valombre.html`) dans un navigateur. Aucune installation.
- Générer la version en un seul fichier : `node build.js`

## Le jeu

- **Récolte et artisanat :** coupe du bois, mine du cuivre, forge des épées et des armures à l'enclume (recettes, niveaux requis)
- **Combat :** gluants, loups, squelettes… et le boss final, le **Roi des Glaces** (niveau 29, 4 500 PV) dans les Cimes Gelées, après le dragon **Ignarok** (niveau 18, 1 600 PV) dans la Crypte
- **20 quêtes :** de la première bûche au Roi des Glaces, souverain des Cimes Gelées, avec 15 000 pièces d'or à la clé
- **Monde vivant :** 10 joueurs simulés (bots) qui farment, combattent et discutent
- **Deux nouvelles zones :** la **Forêt Sombre** (à l'est — bois sombre, loups d'ombre, tréants) et les **Mines Profondes** (au sud — obsidienne, golems, chauves-souris géantes, mini-boss Spectre). Parle à **Sylvain le Rôdeur** pour t'y retrouver.
- **Deux zones v4, à l'est :** les **Cimes Gelées** (au sud de la Forêt Sombre — bois givré, glace éternelle, loups de givre, yétis, boss final le Roi des Glaces) et le **Marais des Brumes** (au sud des Cimes — bois de brume, cristal de brume, feux follets anciens, hydres). Parle à **Nils le Guide**, au sud des Cimes Gelées, pour t'y retrouver.
- **Équipement d'obsidienne :** lame, armure et heaume forgés à partir des nouvelles ressources, plus l'élixir sombre
- **Équipement de cristal (tier 5) :** Lame du Roi des Glaces, Armure et Heaume de cristal, forgés à partir du cristal de brume et du bois givré, plus l'élixir royal (320 PV)
- **Boutique cosmétique :** skins, auras, traînées, effets de level-up et de critiques, familiers, packs thématiques — en gemmes. Tout ce qui s'achète est visible en jeu : le skin change le personnage, l'aura l'entoure, la traînée laisse des particules derrière lui, le familier le suit.
- **Bonus quotidien :** +150 gemmes une fois par jour
- **Sauvegarde automatique** en localStorage (progression conservée dans le navigateur)
- **Tactile (v3) :** aucun texte sélectionnable, pas de menu contextuel ni de zoom au double-tap sur mobile ; la caméra reste bornée à la carte

## Contrôles

| Action | Touches |
|---|---|
| Se déplacer | WASD ou flèches |
| Interagir / récolter / attaquer | Clic de souris |

## Paiements simulés

La boutique affiche des prix en gemmes, mais **aucun argent réel ne bouge** : les achats sont simulés, les gemmes sont gagnées en jouant (quêtes, bonus quotidien). Pour encaisser pour vrai, il faudra des comptes côté serveur et Stripe — voir la feuille de route ci-dessous.

## Où modifier quoi

| Besoin | Fichier |
|---|---|
| Items, recettes, monstres, quêtes, cosmétiques, prix | `src/config.js` |
| Carte, zones, spawns, pathfinding | `src/world/map.js` |
| XP, inventaire, récolte, combat, quêtes | `src/systems/game.js` |
| Monstres (IA) / joueurs simulés | `src/entities/actor.js`, `src/entities/bots.js` |
| Dessin des persos, skins, familiers | `src/render/character.js` |
| Particules, auras de level up, critiques | `src/render/fx.js` |
| Menus, boutique, garde-robe | `src/ui/ui.js`, `css/style.css` |
| Sauvegarde (localStorage -> API) | `src/services/save.js` |
| Paiement (simulé -> Stripe) | `src/services/payments.js` |

## Feuille de route technique

1. **Comptes + BDD** : remplacer `SaveService.load/save` par des appels à ton API (déjà async).
2. **Serveur autoritaire** : déplacer `game.js` (XP, loot, combat) et `shop.js` (gemmes, possessions) côté serveur. Le client envoie des intentions, le serveur valide. À faire AVANT d'accepter de l'argent.
3. **Multijoueur** : remplacer `BotManager` par un gestionnaire WebSocket qui alimente la même liste `actors`.
4. **Stripe** : `PaymentService.purchase` appelle ton serveur (Checkout Session) ; les gemmes ne sont créditées que par le webhook signé `checkout.session.completed`, de façon idempotente.
