#!/usr/bin/env bash
# Installeur de Valombre v4 — serveur de comptes, sauvegardes et Stripe test (Debian / Ubuntu).
#
#   sudo ./install.sh                      installation guidée (1 question, tout le reste est choisi)
#   sudo ./install.sh --yes                installation sans question (valeurs par défaut)
#   sudo ./install.sh --update             mise à jour depuis ce dossier (sauvegarde automatique avant)
#   sudo ./install.sh --http-direct        accès direct en HTTP sur http://<IP-DU-CONTENEUR>/ (port 80, sans proxy)
#   sudo ./install.sh --nginx --port 8130  derrière votre propre Nginx (pas de proxy installé, port au choix)
#   sudo ./install.sh --cloudflare-tunnel  exposition via Cloudflare Tunnel (pas de proxy, écoute sur 0.0.0.0)
#
# Options : --domain valombre.example.com  --port 8130  --bind 127.0.0.1
#           --nginx  (votre Nginx sert de reverse proxy ; compatible avec --port et --bind)
#           --bind 0.0.0.0  (adresse d'écoute du serveur ; par défaut 127.0.0.1, 0.0.0.0 avec --cloudflare-tunnel)
#           --http-direct  (le serveur écoute directement sur 0.0.0.0:80 ; compatible avec --port ;
#                           COOKIE_SECURE=0, HTTP non chiffré : réseau local seulement, ou derrière
#                           Cloudflare Tunnel — voir l'avertissement à la fin de l'installation)
#
# Ce que fait le script : installe Node 24, crée un utilisateur système dédié, installe le jeu et le
# serveur dans /opt/valombre, les données (comptes + sauvegardes SQLite) dans /var/lib/valombre,
# crée le fichier de réglages /etc/valombre/valombre.env, installe un service systemd,
# et programme une sauvegarde chaque nuit (14 jours conservés dans /var/backups/valombre).
# Avec --cloudflare-tunnel, aucun serveur HTTPS n'est installé : Cloudflare termine le TLS et le tunnel
# pointe vers l'adresse IP du conteneur, port 8130.
# Une mise à jour (--update) ne touche JAMAIS aux données ni aux réglages : la base SQLite et le
# fichier .env sont conservés, et une sauvegarde est faite juste avant.
set -euo pipefail

# --- emplacements (modifiables par variables d'environnement, surtout pour les essais) ---
SRC="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
INSTALL_DIR="${VALOMBRE_INSTALL_DIR:-/opt/valombre}"
DATA_DIR="${VALOMBRE_DATA_DIR_INSTALL:-/var/lib/valombre}"
ETC_DIR="${VALOMBRE_ETC_DIR:-/etc/valombre}"
BACKUP_DIR="${VALOMBRE_BACKUP_DIR:-/var/backups/valombre}"
BIN_DIR="${VALOMBRE_BIN_DIR:-/usr/local/bin}"
SVC_USER="valombre"

DOMAIN="" PORT="8130" PORT_GIVEN=0 BIND="127.0.0.1" BIND_GIVEN=0 ASSUME_YES=0 UPDATE=0 NO_PROXY=0 CLOUDFLARE_TUNNEL=0 NGINX=0 HTTP_DIRECT=0 NO_SYSTEM=0

say()  { printf '\n\033[1m==> %s\033[0m\n' "$*"; }
warn() { printf '\033[33mAttention : %s\033[0m\n' "$*" >&2; }
die()  { printf '\033[31mErreur : %s\033[0m\n' "$*" >&2; exit 1; }

while [ $# -gt 0 ]; do
  case "$1" in
    --domain) DOMAIN="${2:-}"; shift 2 ;;
    --port) PORT="${2:-}"; PORT_GIVEN=1; shift 2 ;;
    --bind) BIND="${2:-}"; BIND_GIVEN=1; shift 2 ;;
    --nginx) NGINX=1; NO_PROXY=1; shift ;;
    --http-direct) HTTP_DIRECT=1; NO_PROXY=1; shift ;;
    --cloudflare-tunnel) CLOUDFLARE_TUNNEL=1; NO_PROXY=1; if [ "$BIND_GIVEN" = 0 ]; then BIND="0.0.0.0"; BIND_GIVEN=1; fi; shift ;;
    --yes|-y) ASSUME_YES=1; shift ;;
    --update) UPDATE=1; shift ;;
    --no-proxy) NO_PROXY=1; shift ;;
    --no-system) NO_SYSTEM=1; NO_PROXY=1; shift ;;   # essai : aucun service, aucun paquet système
    -h|--help) sed -n '2,20p' "$0" | sed 's/^# \{0,1\}//'; exit 0 ;;
    *) die "Option inconnue : $1 (voir --help)" ;;
  esac
done

# Modes d'exposition : valeurs par défaut quand l'utilisateur ne les a pas données.
# --http-direct : accès direct en HTTP sur http://<IP-DU-CONTENEUR>/.
# Port 80 et écoute sur toutes les interfaces par défaut (modifiables avec
# --port / --bind, quel que soit l'ordre des options sur la ligne de commande).
if [ "$HTTP_DIRECT" = 1 ]; then
  if [ "$PORT_GIVEN" = 0 ]; then PORT="80"; PORT_GIVEN=1; fi
  if [ "$BIND_GIVEN" = 0 ]; then BIND="0.0.0.0"; BIND_GIVEN=1; fi
fi
# --nginx : le serveur reste en local, Nginx transmet vers lui.
if [ "$NGINX" = 1 ]; then
  if [ "$PORT_GIVEN" = 0 ]; then PORT="8130"; PORT_GIVEN=1; fi
  if [ "$BIND_GIVEN" = 0 ]; then BIND="127.0.0.1"; BIND_GIVEN=1; fi
fi
# --cloudflare-tunnel : le tunnel pointe vers l'IP du conteneur.
if [ "$CLOUDFLARE_TUNNEL" = 1 ] && [ "$PORT_GIVEN" = 0 ]; then PORT="8130"; PORT_GIVEN=1; fi

[[ "$PORT" =~ ^[0-9]{2,5}$ ]] || die "Port invalide."
[[ "$BIND" =~ ^[0-9]+\.[0-9]+\.[0-9]+\.[0-9]+$ ]] || die "Adresse d'écoute invalide : $BIND (ex. 127.0.0.1 ou 0.0.0.0)."
if [ "$NO_SYSTEM" = 0 ]; then
  [ "$(id -u)" = 0 ] || die "Lancez ce script avec sudo : sudo ./install.sh"
  command -v apt-get >/dev/null || die "Ce script prend en charge Debian et Ubuntu (apt). Autre système : voir DEPLOIEMENT.md, section Docker."
  command -v systemctl >/dev/null || die "systemd est requis."
fi

# --- mise à jour ou installation ---
[ -f "$ETC_DIR/valombre.env" ] && [ "$UPDATE" = 0 ] && { warn "Une installation existe déjà : passage en mode mise à jour (vos données et réglages sont conservés)."; UPDATE=1; }
[ "$UPDATE" = 1 ] && [ ! -f "$ETC_DIR/valombre.env" ] && die "Aucune installation trouvée dans $ETC_DIR : lancez sans --update."

# En mise à jour, conserver l'adresse et le port du fichier de réglages existant
# si l'utilisateur ne les a pas redonnés explicitement (sauf changement de mode,
# déjà appliqué ci-dessus : --http-direct / --nginx / --cloudflare-tunnel).
if [ "$UPDATE" = 1 ] && [ -f "$ETC_DIR/valombre.env" ]; then
  OLD_HOST="$(sed -n 's/^HOST=//p' "$ETC_DIR/valombre.env" | head -1)"
  OLD_PORT="$(sed -n 's/^PORT=//p' "$ETC_DIR/valombre.env" | head -1)"
  if [ "$HTTP_DIRECT" = 0 ] && [ "$NGINX" = 0 ] && [ "$CLOUDFLARE_TUNNEL" = 0 ]; then
    [ "$BIND_GIVEN" = 0 ] && [ -n "$OLD_HOST" ] && BIND="$OLD_HOST"
    [ "$PORT_GIVEN" = 0 ] && [ -n "$OLD_PORT" ] && PORT="$OLD_PORT"
  fi
fi

# --- questions ---
ask() { # ask "question" "défaut" -> réponse
  local a=""
  if [ "$ASSUME_YES" = 0 ] && [ -t 0 ]; then read -r -p "$1 [$2] : " a || true; fi
  printf '%s' "${a:-$2}"
}

if [ "$UPDATE" = 0 ]; then
  say "Configuration"
  [ -n "$DOMAIN" ] || DOMAIN="$(ask "Nom de domaine public (laisser vide pour un usage local ou avec --http-direct)" "")"
  [ -z "$DOMAIN" ] || [[ "$DOMAIN" =~ ^[A-Za-z0-9]([A-Za-z0-9.-]*[A-Za-z0-9])?\.[A-Za-z]{2,}$ ]] || die "Nom de domaine invalide : $DOMAIN"
fi

# --- paquets système ---
if [ "$NO_SYSTEM" = 0 ]; then
  say "Paquets système"
  export DEBIAN_FRONTEND=noninteractive
  apt-get update -qq
  apt-get install -y -qq curl ca-certificates gnupg sqlite3 >/dev/null
fi

# --- Node.js 24 ---
node_ok() {
  command -v node >/dev/null 2>&1 || return 1
  node -e 'process.exit(process.versions.node.split(".")[0] >= 24 ? 0 : 1)' 2>/dev/null
}
if ! node_ok; then
  [ "$NO_SYSTEM" = 0 ] || die "Node 24 est requis (mode --no-system : installez-le vous-même)."
  say "Installation de Node.js 24"
  curl -fsSL https://deb.nodesource.com/setup_24.x | bash - >/dev/null 2>&1
  apt-get install -y -qq nodejs >/dev/null
  node_ok || die "Node 24 n'a pas pu être installé."
fi
say "Node.js $(node --version) détecté"

# --- utilisateur et dossiers ---
if [ "$NO_SYSTEM" = 0 ]; then
  id "$SVC_USER" >/dev/null 2>&1 || useradd --system --home-dir "$DATA_DIR" --shell /usr/sbin/nologin "$SVC_USER"
fi
mkdir -p "$INSTALL_DIR" "$DATA_DIR" "$ETC_DIR" "$BACKUP_DIR" "$BIN_DIR"
chmod 700 "$DATA_DIR" "$BACKUP_DIR"

# --- sauvegarde avant mise à jour ---
# Jamais de mise à jour sans sauvegarde : la base SQLite (comptes + sauvegardes)
# est copiee a chaud avec sqlite3 .backup, avant de toucher au code.
if [ "$UPDATE" = 1 ] && [ -x "$BIN_DIR/valombre-backup" ]; then
  say "Sauvegarde avant mise à jour"
  "$BIN_DIR/valombre-backup" || die "La sauvegarde a échoué : mise à jour annulée par prudence."
fi

# --- code ---
say "Installation du jeu et du serveur dans $INSTALL_DIR"
for f in server src css index.html build.js; do
  [ -e "$SRC/$f" ] || die "Fichier manquant dans le dossier d'installation : $f"
done
# Le code est remplacé, les données ne le sont jamais : la base vit dans
# $DATA_DIR et les réglages dans $ETC_DIR, jamais dans $INSTALL_DIR.
rm -rf "$INSTALL_DIR/server" "$INSTALL_DIR/src" "$INSTALL_DIR/css" "$INSTALL_DIR/dist"
cp -r "$SRC/server" "$SRC/src" "$SRC/css" "$INSTALL_DIR/"
cp "$SRC/index.html" "$SRC/build.js" "$INSTALL_DIR/"
# Le fichier .env du dossier source (s'il existe) n'est jamais copié : les
# secrets vivent uniquement dans $ETC_DIR/valombre.env.
rm -f "$INSTALL_DIR/.env"

# Droits explicites : les fichiers peuvent arriver avec des modes restrictifs
# (ex. 640 dans une archive zip) et cp les conserve. L'utilisateur du service
# doit pouvoir lire le code, quel que soit le mode d'origine.
find "$INSTALL_DIR" -type d -exec chmod 755 {} +
find "$INSTALL_DIR" -type f -exec chmod 644 {} +

# Version en un seul fichier, servie par le serveur sur GET /.
say "Construction de dist/valombre.html"
( cd "$INSTALL_DIR" && node build.js ) || die "La construction du jeu a échoué (node build.js)."
[ -f "$INSTALL_DIR/dist/valombre.html" ] || die "dist/valombre.html introuvable après construction."

# --- réglages (créés une seule fois, jamais écrasés) ---
# Mode --http-direct : accès en HTTP sans TLS. Avec COOKIE_SECURE=1, le navigateur
# refuserait le cookie de session en HTTP et la connexion deviendrait impossible :
# il faut COOKIE_SECURE=0 dans ce mode.
COOKIE_SECURE_VAL=1
if [ "$HTTP_DIRECT" = 1 ]; then COOKIE_SECURE_VAL=0; fi
if [ ! -f "$ETC_DIR/valombre.env" ]; then
  say "Génération des réglages"
  GAME_URL_VAL=""
  [ -n "$DOMAIN" ] && GAME_URL_VAL="https://$DOMAIN"
  umask 027
  cat > "$ETC_DIR/valombre.env" <<EOF
# Reglages Valombre v4. Ne jamais commiter ce fichier, il contient des secrets.
PORT=$PORT
HOST=$BIND
DB_PATH=$DATA_DIR/valombre.db
COOKIE_SECURE=$COOKIE_SECURE_VAL
GAME_URL=$GAME_URL_VAL
# Stripe (mode TEST uniquement) : cles a recuperer dans le dashboard Stripe,
# Developers > API keys, avec le mode Test active. Le serveur refuse de
# demarrer avec une cle live (sk_live_...). Sans ces cles, le serveur demarre
# quand meme : les paiements repondent 503 et le jeu reste jouable.
#STRIPE_SECRET_KEY=sk_test_...
#STRIPE_PUBLISHABLE_KEY=pk_test_...
#STRIPE_WEBHOOK_SECRET=whsec_...
EOF
  umask 022
  if [ "$CLOUDFLARE_TUNNEL" = 1 ]; then
    printf '# Cloudflare Tunnel : pointez le tunnel vers http://<IP-DU-CONTENEUR>:%s\n' "$PORT" >> "$ETC_DIR/valombre.env"
  fi
  if [ "$HTTP_DIRECT" = 1 ]; then
    # HTTP sans TLS : le cookie de session ne doit pas être marqué Secure,
    # sinon le navigateur le refuse et la connexion devient impossible.
    printf '# HTTP direct (sans TLS) : COOKIE_SECURE=0. Si vous placez ensuite un tunnel\n# Cloudflare devant (le navigateur voit alors du HTTPS), remettez COOKIE_SECURE=1\n# puis : systemctl restart valombre\n' >> "$ETC_DIR/valombre.env"
  fi
fi
# Changement de mode en mise à jour : le fichier de réglages n'est normalement
# jamais écrasé, mais COOKIE_SECURE doit suivre le mode, sinon la connexion
# devient impossible — on l'ajuste, en le signalant clairement.
if [ "$UPDATE" = 1 ]; then
  if [ "$HTTP_DIRECT" = 1 ] && grep -q '^COOKIE_SECURE=1' "$ETC_DIR/valombre.env" 2>/dev/null; then
    warn "Mode --http-direct : COOKIE_SECURE passe à 0 dans $ETC_DIR/valombre.env (HTTP sans TLS, sinon la session ne s'établit pas)."
    sed -i 's/^COOKIE_SECURE=1/COOKIE_SECURE=0/' "$ETC_DIR/valombre.env"
  fi
  if { [ "$NGINX" = 1 ] || [ "$CLOUDFLARE_TUNNEL" = 1 ]; } && grep -q '^COOKIE_SECURE=0' "$ETC_DIR/valombre.env" 2>/dev/null; then
    warn "Mode proxy/tunnel (HTTPS côté navigateur) : COOKIE_SECURE passe à 1 dans $ETC_DIR/valombre.env."
    sed -i 's/^COOKIE_SECURE=0/COOKIE_SECURE=1/' "$ETC_DIR/valombre.env"
  fi
  # Adresse et port suivent les options (ou les valeurs conservees plus haut).
  sed -i "s/^HOST=.*/HOST=$BIND/; s/^PORT=.*/PORT=$PORT/" "$ETC_DIR/valombre.env"
fi
[ "$NO_SYSTEM" = 0 ] && { chown root:"$SVC_USER" "$ETC_DIR/valombre.env"; chmod 640 "$ETC_DIR/valombre.env"; }
[ "$NO_SYSTEM" = 0 ] && chown -R "$SVC_USER":"$SVC_USER" "$DATA_DIR" "$INSTALL_DIR"

# --- outil de sauvegarde ---
cat > "$BIN_DIR/valombre-backup" <<EOF
#!/usr/bin/env bash
# Sauvegarde cohérente à chaud de la base Valombre (comptes + sauvegardes).
# Conserve 14 jours. Usage : sudo valombre-backup
set -euo pipefail
D="$BACKUP_DIR"; DB="$DATA_DIR/valombre.db"; STAMP="\$(date +%Y%m%d-%H%M%S)"
mkdir -p "\$D"; umask 077
[ -f "\$DB" ] || { echo "Aucune base à sauvegarder (\$DB absent, première installation)."; exit 0; }
if command -v sqlite3 >/dev/null 2>&1; then
  sqlite3 "\$DB" ".backup '\$D/valombre-\$STAMP.db'"
else
  cp "\$DB" "\$D/valombre-\$STAMP.db"
fi
find "\$D" -type f -name 'valombre-*.db' -mtime +14 -delete
echo "Sauvegarde : \$D/valombre-\$STAMP.db"
EOF
chmod 755 "$BIN_DIR/valombre-backup"
if [ "$NO_SYSTEM" = 0 ]; then
  echo '30 2 * * * root /usr/local/bin/valombre-backup >/dev/null 2>&1' > /etc/cron.d/valombre-backup
  chmod 644 /etc/cron.d/valombre-backup
fi

# --- service ---
if [ "$NO_SYSTEM" = 0 ]; then
  SVC_FILE="/etc/systemd/system/valombre.service"
else
  SVC_FILE="$ETC_DIR/valombre.service"
fi
say "Service systemd"
# Ports < 1024 (ex. 80 en mode --http-direct) : le serveur tourne sous
# l'utilisateur système « valombre », il faut la capacité CAP_NET_BIND_SERVICE
# pour écouter un port privilégié sans être root. Vérifié : les capacités
# ambiantes survivent à NoNewPrivileges=yes, qui reste donc activé.
CAP_LINES=""
if [ "$PORT" -lt 1024 ]; then
  CAP_LINES="AmbientCapabilities=CAP_NET_BIND_SERVICE
CapabilityBoundingSet=CAP_NET_BIND_SERVICE"
fi
NODE_BIN="$(command -v node)"
cat > "$SVC_FILE" <<EOF
[Unit]
Description=Valombre v4 — comptes, sauvegardes et Stripe test
After=network.target

[Service]
User=$SVC_USER
Group=$SVC_USER
WorkingDirectory=$INSTALL_DIR
EnvironmentFile=$ETC_DIR/valombre.env
ExecStart=$NODE_BIN $INSTALL_DIR/server/index.js
Restart=always
RestartSec=3
NoNewPrivileges=yes
$CAP_LINES
PrivateTmp=yes
ProtectSystem=strict
ProtectHome=yes
ReadWritePaths=$DATA_DIR
ProtectKernelTunables=yes
ProtectControlGroups=yes
RestrictSUIDSGID=yes

[Install]
WantedBy=multi-user.target
EOF
if [ "$NO_SYSTEM" = 0 ]; then
  systemctl daemon-reload
  systemctl enable valombre >/dev/null 2>&1
  systemctl restart valombre
  # Même avec BIND=0.0.0.0, le service répond sur 127.0.0.1.
  for i in $(seq 1 30); do curl -fsS "http://127.0.0.1:$PORT/api/healthz" >/dev/null 2>&1 && break; sleep 1; done
  curl -fsS "http://127.0.0.1:$PORT/api/healthz" >/dev/null 2>&1 || { journalctl -u valombre -n 30 --no-pager >&2; die "Le service ne démarre pas (voir ci-dessus)."; }
else
  echo "Mode --no-system : fichier unit écrit dans $SVC_FILE (service non installé, non démarré)."
fi

# --- résumé ---
print_http_direct_warning() {
cat <<EOF

ATTENTION — accès HTTP non chiffré : le serveur est exposé directement en
HTTP, sans TLS. À utiliser en réseau local seulement.
  - Si vous placez ensuite un tunnel Cloudflare devant (le navigateur voit alors
    du HTTPS), remettez COOKIE_SECURE=1 dans $ETC_DIR/valombre.env, puis :
    sudo systemctl restart valombre
  - Ne jamais exposer ce mode HTTP direct sur Internet sans tunnel ni proxy HTTPS.
EOF
}

print_nginx_block() {
cat <<EOF

Configuration Nginx (à adapter : server_name et TLS selon votre configuration existante) :
  server {
      listen 80;
      server_name ${DOMAIN:-valombre.example.com};

      location / {
          proxy_pass http://$BIND:$PORT;
          proxy_set_header Host \$host;
          proxy_set_header X-Forwarded-For \$remote_addr;
          proxy_set_header X-Forwarded-Proto \$scheme;
          proxy_read_timeout 120s;
          client_max_body_size 1m;
      }
  }

Si votre Nginx sert déjà en HTTPS, ajoutez le même bloc location dans votre
server 443 existant (avec vos certificats). Cloudflare Tunnel pointe ensuite
vers Nginx (ou directement vers le serveur sur $BIND:$PORT, au choix).
EOF
}

say "Terminé"
if [ "$UPDATE" = 1 ]; then
  echo "Mise à jour terminée. Vos données (comptes + sauvegardes) et vos réglages sont intacts."
  echo "Une sauvegarde faite juste avant se trouve dans $BACKUP_DIR."
  [ "$NGINX" = 1 ] && print_nginx_block
  [ "$HTTP_DIRECT" = 1 ] && print_http_direct_warning
  exit 0
fi
LXC_IP="$(hostname -I 2>/dev/null | awk '{print $1}')"
URL="http://$LXC_IP:$PORT"
if [ "$HTTP_DIRECT" = 1 ]; then
  if [ "$PORT" = 80 ]; then URL="http://$LXC_IP"; else URL="http://$LXC_IP:$PORT"; fi
fi
if [ "$CLOUDFLARE_TUNNEL" = 1 ]; then
  if [ -n "$DOMAIN" ]; then URL="https://$DOMAIN"; else URL="https://<votre-domaine> (voir le bloc Cloudflare ci-dessous)"; fi
fi
if [ "$NGINX" = 1 ] && [ -n "$DOMAIN" ]; then URL="https://$DOMAIN"; fi
cat <<EOF

  Adresse            : $URL
  Santé (API)        : $URL/api/healthz
  Données            : $DATA_DIR/valombre.db
  Réglages           : $ETC_DIR/valombre.env

Commandes utiles
  Sauvegarde manuelle   : sudo valombre-backup   (automatique chaque nuit à 2 h 30, 14 jours conservés)
  Journaux              : sudo journalctl -u valombre -f
  Mise à jour           : dézipper la nouvelle version puis  sudo ./install.sh --update
  Réglages (Stripe...)  : $ETC_DIR/valombre.env  puis  sudo systemctl restart valombre

Stripe (mode test) : tant que les clés ne sont pas renseignées dans
$ETC_DIR/valombre.env, le serveur démarre quand même et le jeu reste jouable ;
les achats répondent 503. Voir DEPLOIEMENT.md pour récupérer les clés test.
EOF
if [ "$NGINX" = 1 ]; then
  print_nginx_block
fi
if [ "$CLOUDFLARE_TUNNEL" = 1 ]; then
cat <<EOF

Cloudflare Tunnel : pointez votre tunnel vers le serveur, qui écoute sur $BIND:$PORT.
Exemple de config.yml pour cloudflared (remplacez l'IP par celle du conteneur si elle diffère) :
  tunnel: <ID-DU-TUNNEL>
  credentials-file: /chemin/vers/credentials.json
  ingress:
    - hostname: ${DOMAIN:-valombre.example.com}
      service: http://${LXC_IP:-<IP-DU-CONTENEUR>}:$PORT
    - service: http_status:404

Cloudflare termine le HTTPS côté navigateur : les cookies Secure fonctionnent.
L'accès direct en HTTP à http://${LXC_IP:-<IP-DU-CONTENEUR>}:$PORT ne permet pas de se connecter
(les cookies Secure exigent HTTPS) : passez toujours par le tunnel.
EOF
fi
[ "$HTTP_DIRECT" = 1 ] && print_http_direct_warning
[ "$NGINX" = 0 ] && [ "$CLOUDFLARE_TUNNEL" = 0 ] && [ "$HTTP_DIRECT" = 0 ] && {
  echo ""
  echo "Sans proxy, le serveur écoute sur $BIND:$PORT (accès local seulement)."
  print_nginx_block
}
exit 0
