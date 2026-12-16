// Point d'entree du serveur Valombre v4.
// Toute la configuration vient de l'environnement (voir .env.example).
// Charge un fichier .env situe a cote de ce dossier si present (sans dependance).
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { createServer } = require('./app');

function loadEnvFile(file) {
  if (!fs.existsSync(file)) return;
  for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const i = trimmed.indexOf('=');
    if (i <= 0) continue;
    const key = trimmed.slice(0, i).trim();
    const value = trimmed.slice(i + 1).trim().replace(/^["']|["']$/g, '');
    if (!(key in process.env)) process.env[key] = value;
  }
}

loadEnvFile(path.join(__dirname, '..', '.env'));
loadEnvFile(path.join(__dirname, '.env'));

const env = process.env;
const root = path.join(__dirname, '..');

const app = createServer({
  port: Number(env.PORT || 8130),
  host: env.HOST || '127.0.0.1',
  dbPath: env.DB_PATH || path.join(root, 'valombre.db'),
  cookieSecure: env.COOKIE_SECURE === '1',
  gameUrl: env.GAME_URL || '',
  stripeSecretKey: env.STRIPE_SECRET_KEY || '',
  stripeWebhookSecret: env.STRIPE_WEBHOOK_SECRET || '',
  distPath: path.join(root, 'dist', 'valombre.html'),
});

app.listen();

process.on('SIGINT', () => app.close().then(() => process.exit(0)));
process.on('SIGTERM', () => app.close().then(() => process.exit(0)));
