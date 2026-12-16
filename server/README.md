# Serveur Valombre v4

Serveur Node.js 24, **zéro dépendance externe** : `node:http`,
`node:sqlite`, `node:crypto`, `fetch` natif. Comptes joueurs, sauvegardes,
paiements Stripe en **mode test uniquement**.

## Démarrage

```sh
node server/index.js          # lit .env à la racine ou dans server/ (optionnel)
npm --prefix server test      # 10 tests automatisés
```

Variables d'environnement : voir `.env.example` à la racine.
Sans clés Stripe, le serveur démarre en mode dégradé : le jeu et les
sauvegardes fonctionnent, `/api/checkout` répond 503.

## Architecture

| Fichier | Rôle |
|---|---|
| `server/index.js` | Point d'entrée : lit l'environnement, lance le serveur |
| `server/app.js` | Toutes les routes HTTP, auth, rate-limit, cookies |
| `server/db.js` | Ouverture SQLite + schéma (WAL, clés étrangères) |
| `server/validate.js` | Nettoyage des sauvegardes (miroir de `Game.sanitize`) + catalogue des packs |
| `server/stripe.js` | Checkout Session via `fetch` brut + vérification de signature webhook (HMAC-SHA256) |
| `server/test.js` | Tests `node:test` (aucun appel réel à Stripe) |
| `server/package.json` | `start` / `test`, aucune dépendance |

Le serveur sert aussi le jeu : `GET /` renvoie `dist/valombre.html`
(construit par `node build.js`) avec `window.VALOMBRE_API_URL` injectée
à l'origine du serveur. Sans `dist/`, `GET /` répond 404 avec le message
d'explication.

## Endpoints

| Méthode | Route | Auth | Rôle |
|---|---|---|---|
| GET | `/` | non | Jeu (dist/valombre.html, URL API injectée) |
| GET | `/api/healthz` | non | `{ ok, version, stripe: "test" \| "disabled", time }` |
| POST | `/api/auth/register` | non | `{ username, password }` -> 201 + cookie de session |
| POST | `/api/auth/login` | non | `{ username, password }` -> 200 + cookie de session |
| POST | `/api/auth/logout` | non | Supprime la session, efface le cookie |
| GET | `/api/auth/me` | oui | `{ user: { id, username } }` |
| GET | `/api/save` | oui | `{ save, updatedAt }` (`save: null` si vide) |
| PUT | `/api/save` | oui | Corps = état complet, nettoyé côté serveur, renvoie la sauvegarde stockée |
| DELETE | `/api/save` | oui | Efface la sauvegarde serveur (réinitialisation de partie) |
| POST | `/api/checkout` | oui | `{ packId }` -> `{ url, sessionId }` (redirection Stripe Checkout) |
| POST | `/api/stripe/webhook` | signature | `checkout.session.completed` -> crédit idempotent des gemmes |

Réponses d'erreur : `{ error: "..." }` avec le statut HTTP adapté
(400 validation, 401 non connecté, 409 nom déjà pris, 429 rate-limit,
503 Stripe non configuré, 502 Stripe injoignable).

## Schéma BDD (SQLite)

```sql
users(id INTEGER PK, username TEXT UNIQUE, password_hash TEXT, created_at TEXT)
sessions(token_hash TEXT PK, user_id INTEGER FK, created_at TEXT, expires_at TEXT)
saves(user_id INTEGER PK FK, data TEXT, updated_at TEXT)
payments(id INTEGER PK, user_id INTEGER FK,
         stripe_event_id TEXT UNIQUE, stripe_session_id TEXT UNIQUE,
         pack_id TEXT, gems INTEGER, amount_cents INTEGER, currency TEXT,
         created_at TEXT)
```

- `users.password_hash` : `scrypt$v1$<sel hex>$<empreinte hex>`
  (scrypt N=16384, r=8, p=1, sel 16 octets).
- `sessions.token_hash` : SHA-256 du token aléatoire (32 octets) ; le
  token en clair ne vit que dans le cookie du joueur. Expiration : 30 jours.
- `saves.data` : JSON de l'état complet, déjà nettoyé par `sanitizeSave`.
- `payments` : une ligne par paiement réussi. Les contraintes `UNIQUE`
  sur `stripe_event_id` et `stripe_session_id` rendent le crédit
  idempotent : un événement rejoué par Stripe ne crédite jamais deux fois
  (la transaction vérifie aussi l'existence avant d'insérer).

## Sécurité

- **Stripe test uniquement** : le serveur refuse de démarrer si
  `STRIPE_SECRET_KEY` ne commence pas par `sk_test_`, et si
  `STRIPE_WEBHOOK_SECRET` ne commence pas par `whsec_`.
- **Aucune clé dans le code** : tout passe par l'environnement.
- **Mots de passe** : scrypt + sel, comparaison en temps constant.
- **Sessions** : token aléatoire hashé en BDD, cookie `HttpOnly`,
  `SameSite=Lax`, `Secure` configurable (`COOKIE_SECURE` : 0 en HTTP
  local, 1 derrière un tunnel/proxy HTTPS).
- **Webhook** : signature vérifiée (HMAC-SHA256 sur `t.payload`,
  en-tête `Stripe-Signature`, tolérance d'horodatage 5 min) ; signature
  invalide -> 400, sans aucun crédit.
- **Validation des sauvegardes** : miroir de `Game.sanitize()` côté
  serveur — nombres finis et positifs, items/équipements/cosmétiques
  existants, quêtes bornées (0–14), coordonnées bornées à la carte
  (80×58 tuiles), plafonds de bon sens (or/gemmes/XP). Une structure
  invalide est rejetée (400) ; les valeurs aberrantes sont nettoyées.
- **Rate-limit** : 10 tentatives / 15 min / IP sur login et register
  (en mémoire) -> 429.
- **Corps limités** : 256 Ko pour les sauvegardes, 512 Ko pour le webhook.
- **Gemmes** : créditées uniquement par le webhook serveur, jamais par
  le client. Le client ne fait que rediriger vers Checkout puis recharger
  sa sauvegarde au retour.

## Flux d'achat (rappel)

1. Joueur connecté -> `POST /api/checkout { packId }` -> `{ url }`.
2. Redirection vers Stripe Checkout (paiement en CAD).
3. Stripe appelle `POST /api/stripe/webhook` (`checkout.session.completed`,
   metadata `{ user_id, pack_id }`) -> crédit idempotent en BDD.
4. Retour sur le jeu (`?checkout=success`) : le client recharge la
   sauvegarde serveur (avec retries) et affiche les gemmes créditées.

En mode invité (pas de serveur ou pas de session), l'achat reste simulé
comme en v3 : aucun appel au serveur, aucune gemme réelle.

## Tests

`npm --prefix server test` (ou `npm test` depuis `server/`) : 10 tests,
aucun appel réseau réel vers Stripe (Checkout simulé par un `fetch`
injecté, webhooks signés en local avec HMAC) :

- healthz (mode dégradé), refus de clé live au démarrage ;
- inscription / connexion / me / déconnexion, doublon 409, mauvais mot
  de passe 401, nom/mot de passe invalides 400 ;
- sauvegarde : 401 sans session, round-trip, sauvegarde trafiquée
  nettoyée, structure invalide rejetée ;
- rate-limit : 11 échecs -> 429 ;
- checkout : 401 sans session, 400 pack inconnu, 503 sans clés Stripe,
  session créée avec les bonnes metadata (user_id, pack_id, montant CAD) ;
- webhook : signature valide -> crédit, événement rejoué -> pas de double
  crédit, signature invalide -> 400, crédit sans sauvegarde existante,
  503 sans secret webhook.
