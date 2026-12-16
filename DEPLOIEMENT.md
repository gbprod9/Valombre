# Déploiement — Valombre v4

Valombre v4 se déploie en **deux temps** :

1. **Phase 1 — version TEST statique** : le jeu seul, en mode invité
   (localStorage, boutique simulée), sans aucun backend. C'est cette version
   qui est publiée sur GitHub Pages et itch.io.
2. **Phase 2 — version LXC complète** : le même jeu, servi par le serveur
   Node.js (comptes + sauvegardes SQLite + Stripe en mode test).

Rien ne doit être publié ou poussé depuis ce dossier : le coordinateur
s'occupe de la publication après intégration et tests.

## Phase 1 — Version TEST statique (GitHub Pages / itch.io)

Le jeu fonctionne sans backend quand `window.VALOMBRE_API_URL` est vide
(valeur par défaut dans `index.html`). Aucune erreur au chargement, aucun
appel réseau vers un serveur : la sauvegarde reste en localStorage
(clé `valombre_save_v1`, identique à la v3) et les achats de gemmes restent
simulés.

Construire la version en un seul fichier :

```sh
node build.js
# -> dist/valombre.html (115 Ko environ)
```

Publier `dist/valombre.html` (ou le contenu de `index.html` + `css/` + `src/`)
tel quel. Vérifier après publication :

- le jeu se lance, pas d'erreur dans la console du navigateur ;
- le menu **Compte** affiche « Tu joues en invité » ;
- la boutique affiche « Mode démo : aucun paiement réel n'est effectué » ;
- une progression (couper du bois, fermer, rouvrir) est bien conservée.

## Phase 2 — Version LXC complète (serveur)

### Prérequis

- LXC Debian (comme pour la plateforme de flotte), accès root (sudo).
- Le dossier du projet (cette version) dézippé dans le conteneur.
- Node.js 24 : installé automatiquement par `install.sh` si absent.

### Commande exacte (premier test, comme la flotte)

Dans le conteneur, depuis le dossier du projet dézippé :

```sh
sudo ./install.sh --http-direct
```

Ce mode lance le serveur directement en HTTP sur le port 80, sans Nginx
ni Caddy, avec `COOKIE_SECURE=0` (comme la flotte en `--http-direct`) :
le jeu est joignable sur `http://<IP-DU-CONTENEUR>/`. Réseau local
seulement, ou derrière un tunnel Cloudflare.

Variantes :

```sh
sudo ./install.sh --yes                    # sans question, valeurs par défaut (127.0.0.1:8130)
sudo ./install.sh --nginx --port 8130      # derrière votre propre Nginx
sudo ./install.sh --cloudflare-tunnel      # exposition via Cloudflare Tunnel (0.0.0.0:8130)
sudo ./install.sh --update                 # mise à jour (voir ci-dessous)
sudo ./install.sh --help                   # toutes les options
```

Ce que fait l'installation :

- Node 24 (via NodeSource si absent), utilisateur système `valombre` ;
- jeu + serveur dans `/opt/valombre`, données dans `/var/lib/valombre`
  (`valombre.db` : comptes + sauvegardes + paiements) ;
- réglages dans `/etc/valombre/valombre.env` (créé une seule fois,
  jamais écrasé par une mise à jour) ;
- service systemd `valombre` (redémarrage automatique) ;
- sauvegarde automatique chaque nuit à 2 h 30 dans `/var/backups/valombre`
  (14 jours conservés, commande manuelle : `sudo valombre-backup`).

### Mise à jour (sans jamais perdre les données)

Dézipper la nouvelle version dans le conteneur, puis, depuis son dossier :

```sh
sudo ./install.sh --update
```

Le script fait une sauvegarde de la base **avant** de toucher au code,
remplace uniquement le code dans `/opt/valombre`, reconstruit
`dist/valombre.html`, et conserve `/var/lib/valombre/valombre.db` et
`/etc/valombre/valombre.env`. Les comptes et les sauvegardes survivent.

Changer de mode d'exposition en mise à jour (ex. passer de `--http-direct`
à Nginx) :

```sh
sudo ./install.sh --update --nginx
```

`COOKIE_SECURE` est ajusté automatiquement (0 en HTTP direct, 1 derrière
un proxy/tunnel HTTPS) et signalé dans la sortie du script.

### Nginx + tunnel Cloudflare

Avec `--nginx`, le script affiche le bloc à coller dans votre Nginx
(`proxy_pass http://127.0.0.1:8130;`). Si votre Nginx sert déjà en HTTPS,
ajoutez le même `location /` dans votre `server 443` existant.

Avec `--cloudflare-tunnel`, le serveur écoute sur `0.0.0.0:8130` et le
script affiche un exemple de `config.yml` pour `cloudflared`. Cloudflare
termine le TLS côté navigateur : les cookies Secure fonctionnent
(`COOKIE_SECURE=1`). L'accès direct en HTTP ne permet pas de se connecter
dans ce mode : passez toujours par le tunnel.

### Vérifier que ça tourne

```sh
curl http://127.0.0.1:8130/api/healthz
# {"ok":true,"version":"4.0.0","stripe":"test"|"disabled",...}

sudo journalctl -u valombre -f
```

Puis dans un navigateur : créer un compte (menu **Compte**), jouer,
fermer, rouvrir sur un autre appareil avec le même compte : la
progression suit. Sans compte, le jeu reste en invité (localStorage).

## Stripe (mode test uniquement)

Sans clés Stripe, le serveur démarre quand même : le jeu est jouable,
les sauvegardes serveur fonctionnent, et `/api/checkout` répond 503
(« Paiements indisponibles »). Pour activer les paiements test :

1. Dans le [dashboard Stripe](https://dashboard.stripe.com/) (compte de
   Gino), basculer en **mode Test** (interrupteur en haut, « Test »),
   puis **Developers > API keys** : copier la **Secret key** (`sk_test_...`).
   Ne jamais coller une clé dans le chat : elle va uniquement dans le
   fichier de réglages du serveur.
2. Toujours dans le dashboard, **Developers > Webhooks > Add endpoint** :
   URL `https://<votre-domaine>/api/stripe/webhook` (ou l'URL du tunnel),
   événement à écouter : `checkout.session.completed`. Copier le
   **Signing secret** (`whsec_...`) affiché après création.
3. Éditer les réglages et redémarrer :

```sh
sudo nano /etc/valombre/valombre.env
# Décommenter et remplir :
# STRIPE_SECRET_KEY=sk_test_...
# STRIPE_WEBHOOK_SECRET=whsec_...
sudo systemctl restart valombre
curl http://127.0.0.1:8130/api/healthz   # stripe doit afficher "test"
```

4. Tester un achat avec la carte test Stripe `4242 4242 4242 4242`
   (n'importe quelle date future, n'importe quel CVC) : les gemmes sont
   créditées par le webhook, jamais par le client. Vérifier dans les
   journaux : `sudo journalctl -u valombre | grep webhook`.

Le serveur **refuse de démarrer** avec une clé live (`sk_live_...`) :
la v4 est test uniquement. Le passage en live fera l'objet d'une étape
séparée (clés live, webhook live, vérification des montants, domaine
définitif) — voir le rapport d'intégration.

## Test en local (sans LXC)

```sh
# Serveur seul, sans Stripe (mode dégradé) :
node server/index.js
# -> http://127.0.0.1:8130/ (jeu servi avec l'URL API injectée)
# -> http://127.0.0.1:8130/api/healthz

# Avec Stripe test (clés dans un fichier .env à la racine, jamais commité) :
cp .env.example .env   # puis remplir STRIPE_SECRET_KEY et STRIPE_WEBHOOK_SECRET
node server/index.js

# Tests automatisés :
npm --prefix server test
# -> 10 tests : auth, sauvegardes, rate-limit, checkout, webhook (dont replay)
```

Pour tester le webhook en local sans domaine public, utiliser la
[Stripe CLI](https://docs.stripe.com/stripe-cli) : `stripe listen --forward-to
localhost:8130/api/stripe/webhook` donne un secret `whsec_...` temporaire.

## Docker (optionnel)

```sh
docker build -t valombre .
docker run -d --name valombre -p 8130:8130 -v valombre-data:/data \
  -e COOKIE_SECURE=0 valombre
```

Ajouter `-e STRIPE_SECRET_KEY=sk_test_... -e STRIPE_WEBHOOK_SECRET=whsec_...`
pour activer les paiements test. La base vit dans le volume `valombre-data`.

## Plus tard : AWS / Azure

Ce qui change, et seulement ça :

- **Variables d'environnement** : mêmes noms (`PORT`, `HOST`, `DB_PATH`,
  `COOKIE_SECURE=1`, `GAME_URL=https://<domaine>`, clés Stripe test puis
  live quand la v4 live sera décidée). Les secrets passent par le
  gestionnaire de secrets du cloud (AWS Secrets Manager / Azure Key Vault),
  jamais dans l'image.
- **Volume persistant** : la base SQLite doit vivre sur un volume
  persistant (EBS / Azure Disk) monté sur `DB_PATH`, sinon les comptes
  et les sauvegardes disparaissent à chaque redéploiement.
- **Webhook Stripe** : l'URL publique du webhook change
  (`https://<nouveau-domaine>/api/stripe/webhook`) : créer un nouvel
  endpoint dans le dashboard Stripe et mettre à jour
  `STRIPE_WEBHOOK_SECRET`.
- **HTTPS** : terminé par le load balancer / le service (Application
  Load Balancer, Azure App Service) : `COOKIE_SECURE=1`, le serveur
  reste en HTTP en interne sur `127.0.0.1:8130`.

Le code ne change pas : aucune dépendance externe, `node:sqlite` et
`node:crypto` uniquement.

## Fichiers

| Fichier | Rôle |
|---|---|
| `install.sh` | Installation / mise à jour LXC Debian |
| `server/` | Serveur Node.js (aucune dépendance) |
| `server/README.md` | Architecture, endpoints, schéma BDD, sécurité |
| `server/test.js` | Tests automatisés (`npm --prefix server test`) |
| `.env.example` | Toutes les variables d'environnement |
| `Dockerfile` | Image Docker du serveur |
| `DEPLOIEMENT.md` | Ce document |
