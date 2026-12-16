// Serveur Valombre v4 : comptes, sauvegardes, Stripe (mode TEST uniquement).
// Zero dependance externe : node:http, node:sqlite, node:crypto, fetch natif.
// Toute la configuration arrive par les options (lues de l'environnement
// dans index.js). Aucune cle dans le code.
'use strict';

const http = require('node:http');
const crypto = require('node:crypto');
const fs = require('node:fs');
const { openDb } = require('./db');
const { sanitizeSave, fresh, GEM_PACKS } = require('./validate');
const { verifyWebhookSignature, createCheckoutSession } = require('./stripe');

const VERSION = '4.0.0';
const COOKIE_NAME = 'valombre_session';
const SESSION_DAYS = 30;
const USERNAME_RE = /^[a-zA-Z0-9_-]{3,20}$/;
const RATE_LIMIT_MAX = 10;
const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000;
const JSON_BODY_LIMIT = 256 * 1024;

function nowIso() { return new Date().toISOString(); }

function hashPassword(password) {
  const salt = crypto.randomBytes(16);
  const hash = crypto.scryptSync(password, salt, 64, { N: 16384, r: 8, p: 1 });
  return `scrypt$v1$${salt.toString('hex')}$${hash.toString('hex')}`;
}

function verifyPassword(password, stored) {
  try {
    const [, , saltHex, hashHex] = stored.split('$');
    const hash = crypto.scryptSync(password, Buffer.from(saltHex, 'hex'), 64, { N: 16384, r: 8, p: 1 });
    const a = Buffer.from(hashHex, 'hex');
    return a.length === hash.length && crypto.timingSafeEqual(a, hash);
  } catch { return false; }
}

function parseCookies(req) {
  const out = {};
  const header = req.headers.cookie || '';
  for (const part of header.split(';')) {
    const i = part.indexOf('=');
    if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}

function readBody(req, limit) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', c => {
      size += c.length;
      if (size > limit) { reject(Object.assign(new Error('Corps trop volumineux.'), { status: 413 })); req.destroy(); return; }
      chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

function createServer(options = {}) {
  const {
    port = 8130,
    host = '127.0.0.1',
    dbPath = './valombre.db',
    cookieSecure = false,
    gameUrl = '',
    stripeSecretKey = '',
    stripeWebhookSecret = '',
    stripeFetch = null,
    distPath = null,
  } = options;

  // MODE TEST UNIQUEMENT : une cle live empeche le demarrage.
  if (stripeSecretKey && !stripeSecretKey.startsWith('sk_test_')) {
    throw new Error('Refus de demarrer : STRIPE_SECRET_KEY doit etre une cle TEST (sk_test_...). Les cles live sont interdites en v4.');
  }
  if (stripeWebhookSecret && !stripeWebhookSecret.startsWith('whsec_')) {
    throw new Error('Refus de demarrer : STRIPE_WEBHOOK_SECRET doit commencer par whsec_.');
  }
  const stripeConfigured = Boolean(stripeSecretKey && stripeWebhookSecret);

  const db = openDb(dbPath);

  // Rate-limit en memoire sur login/register : 10 tentatives / 15 min / IP.
  const attempts = new Map();
  function rateLimited(ip) {
    const now = Date.now();
    const rec = attempts.get(ip) || { count: 0, resetAt: now + RATE_LIMIT_WINDOW_MS };
    if (now > rec.resetAt) { rec.count = 0; rec.resetAt = now + RATE_LIMIT_WINDOW_MS; }
    rec.count += 1;
    attempts.set(ip, rec);
    return rec.count > RATE_LIMIT_MAX;
  }
  function resetAttempts(ip) { attempts.delete(ip); }

  function sessionCookie(token, maxAge) {
    let c = `${COOKIE_NAME}=${token}; HttpOnly; Path=/; SameSite=Lax; Max-Age=${maxAge}`;
    if (cookieSecure) c += '; Secure';
    return c;
  }

  function createSession(userId) {
    const token = crypto.randomBytes(32).toString('hex');
    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
    const expires = new Date(Date.now() + SESSION_DAYS * 24 * 3600 * 1000).toISOString();
    db.prepare('INSERT INTO sessions (token_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)')
      .run(tokenHash, userId, nowIso(), expires);
    return token;
  }

  function authUser(req) {
    const token = parseCookies(req)[COOKIE_NAME];
    if (!token) return null;
    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
    const row = db.prepare(
      'SELECT u.id, u.username, s.expires_at FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ?'
    ).get(tokenHash);
    if (!row) return null;
    if (new Date(row.expires_at).getTime() < Date.now()) {
      db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(tokenHash);
      return null;
    }
    return { id: row.id, username: row.username };
  }

  function send(res, status, obj, extraHeaders = {}) {
    const body = JSON.stringify(obj);
    res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', ...extraHeaders });
    res.end(body);
  }

  const server = http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url, 'http://localhost');
      const path = url.pathname;
      const ip = req.socket.remoteAddress || 'unknown';

      // --- Page du jeu : GET / sert dist/valombre.html avec l'URL API injectee.
      if (req.method === 'GET' && path === '/') {
        if (!distPath || !fs.existsSync(distPath)) {
          return send(res, 404, { error: 'Jeu non construit : lance "node build.js" puis redemarre le serveur.' });
        }
        let html = fs.readFileSync(distPath, 'utf8');
        const origin = gameUrl || `http${cookieSecure ? 's' : ''}://${req.headers.host || `${host}:${port}`}`;
        html = html.replace("window.VALOMBRE_API_URL = '';", `window.VALOMBRE_API_URL = ${JSON.stringify(origin)};`);
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        return res.end(html);
      }

      if (req.method === 'GET' && path === '/api/healthz') {
        return send(res, 200, { ok: true, version: VERSION, stripe: stripeConfigured ? 'test' : 'disabled', time: nowIso() });
      }

      // --- Authentification ---
      if (path === '/api/auth/register' && req.method === 'POST') {
        if (rateLimited(ip)) return send(res, 429, { error: 'Trop de tentatives. Reessaie dans 15 minutes.' });
        const body = JSON.parse((await readBody(req, 16 * 1024)).toString('utf8') || '{}');
        const username = typeof body.username === 'string' ? body.username.trim() : '';
        const password = typeof body.password === 'string' ? body.password : '';
        if (!USERNAME_RE.test(username)) {
          return send(res, 400, { error: 'Nom de joueur invalide : 3 a 20 caracteres, lettres, chiffres, tiret et tiret bas.' });
        }
        if (password.length < 8) {
          return send(res, 400, { error: 'Mot de passe trop court : 8 caracteres minimum.' });
        }
        const exists = db.prepare('SELECT id FROM users WHERE username = ?').get(username);
        if (exists) return send(res, 409, { error: 'Ce nom de joueur est deja pris.' });
        const info = db.prepare('INSERT INTO users (username, password_hash, created_at) VALUES (?, ?, ?)')
          .run(username, hashPassword(password), nowIso());
        const userId = Number(info.lastInsertRowid);
        const token = createSession(userId);
        resetAttempts(ip);
        return send(res, 201, { user: { id: userId, username } },
          { 'Set-Cookie': sessionCookie(token, SESSION_DAYS * 24 * 3600) });
      }

      if (path === '/api/auth/login' && req.method === 'POST') {
        if (rateLimited(ip)) return send(res, 429, { error: 'Trop de tentatives. Reessaie dans 15 minutes.' });
        const body = JSON.parse((await readBody(req, 16 * 1024)).toString('utf8') || '{}');
        const username = typeof body.username === 'string' ? body.username.trim() : '';
        const password = typeof body.password === 'string' ? body.password : '';
        const user = db.prepare('SELECT id, username, password_hash FROM users WHERE username = ?').get(username);
        if (!user || !verifyPassword(password, user.password_hash)) {
          return send(res, 401, { error: 'Nom de joueur ou mot de passe incorrect.' });
        }
        const token = createSession(user.id);
        resetAttempts(ip);
        return send(res, 200, { user: { id: user.id, username: user.username } },
          { 'Set-Cookie': sessionCookie(token, SESSION_DAYS * 24 * 3600) });
      }

      if (path === '/api/auth/logout' && req.method === 'POST') {
        const token = parseCookies(req)[COOKIE_NAME];
        if (token) {
          const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
          db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(tokenHash);
        }
        return send(res, 200, { ok: true }, { 'Set-Cookie': sessionCookie('', 0) });
      }

      if (path === '/api/auth/me' && req.method === 'GET') {
        const user = authUser(req);
        if (!user) return send(res, 401, { error: 'Non connecte.' });
        return send(res, 200, { user });
      }

      // --- Sauvegarde (authentification requise) ---
      if (path === '/api/save' && req.method === 'GET') {
        const user = authUser(req);
        if (!user) return send(res, 401, { error: 'Connexion requise.' });
        const row = db.prepare('SELECT data, updated_at FROM saves WHERE user_id = ?').get(user.id);
        if (!row) return send(res, 200, { save: null, updatedAt: null });
        return send(res, 200, { save: JSON.parse(row.data), updatedAt: row.updated_at });
      }

      if (path === '/api/save' && req.method === 'PUT') {
        const user = authUser(req);
        if (!user) return send(res, 401, { error: 'Connexion requise.' });
        let body;
        try { body = JSON.parse((await readBody(req, JSON_BODY_LIMIT)).toString('utf8')); }
        catch { return send(res, 400, { error: 'Corps JSON invalide.' }); }
        const { save, error } = sanitizeSave(body);
        if (error) return send(res, 400, { error });
        const updatedAt = nowIso();
        db.prepare(`INSERT INTO saves (user_id, data, updated_at) VALUES (?, ?, ?)
          ON CONFLICT(user_id) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at`)
          .run(user.id, JSON.stringify(save), updatedAt);
        return send(res, 200, { ok: true, save, updatedAt });
      }

      if (path === '/api/save' && req.method === 'DELETE') {
        const user = authUser(req);
        if (!user) return send(res, 401, { error: 'Connexion requise.' });
        db.prepare('DELETE FROM saves WHERE user_id = ?').run(user.id);
        return send(res, 200, { ok: true });
      }

      // --- Checkout Stripe (authentification requise) ---
      if (path === '/api/checkout' && req.method === 'POST') {
        const user = authUser(req);
        if (!user) return send(res, 401, { error: 'Connexion requise pour acheter des gemmes.' });
        let body;
        try { body = JSON.parse((await readBody(req, 16 * 1024)).toString('utf8') || '{}'); }
        catch { return send(res, 400, { error: 'Corps JSON invalide.' }); }
        const packDef = GEM_PACKS[body.packId];
        if (!packDef) return send(res, 400, { error: 'Pack de gemmes inconnu.' });
        if (!stripeConfigured) {
          return send(res, 503, { error: 'Paiements indisponibles : cles Stripe test non configurees sur le serveur.' });
        }
        const origin = gameUrl || `http${cookieSecure ? 's' : ''}://${req.headers.host || `${host}:${port}`}`;
        try {
          const session = await createCheckoutSession({
            secretKey: stripeSecretKey,
            pack: { id: body.packId, ...packDef },
            userId: user.id,
            gameUrl: origin,
            fetchFn: stripeFetch,
          });
          return send(res, 200, { url: session.url, sessionId: session.id });
        } catch (e) {
          return send(res, e.status || 502, { error: `Stripe : ${e.message}` });
        }
      }

      // --- Webhook Stripe (corps brut, signature verifiee) ---
      if (path === '/api/stripe/webhook' && req.method === 'POST') {
        if (!stripeConfigured) {
          return send(res, 503, { error: 'Webhook non configure : STRIPE_WEBHOOK_SECRET manquant.' });
        }
        const raw = await readBody(req, 512 * 1024);
        const signature = req.headers['stripe-signature'];
        if (!verifyWebhookSignature(raw, signature, stripeWebhookSecret)) {
          return send(res, 400, { error: 'Signature Stripe invalide.' });
        }
        let event;
        try { event = JSON.parse(raw.toString('utf8')); }
        catch { return send(res, 400, { error: 'Evenement JSON invalide.' }); }
        if (event.type === 'checkout.session.completed') {
          const session = event.data && event.data.object ? event.data.object : {};
          const userId = Number(session.metadata && session.metadata.user_id);
          const packId = session.metadata && session.metadata.pack_id;
          const packDef = GEM_PACKS[packId];
          if (Number.isInteger(userId) && packDef && session.id) {
            const user = db.prepare('SELECT id FROM users WHERE id = ?').get(userId);
            if (user) {
              // Credit idempotent : une seule transaction, gardee par les
              // contraintes UNIQUE sur stripe_event_id et stripe_session_id.
              let result;
              try {
                db.exec('BEGIN IMMEDIATE');
                const dup = db.prepare(
                  'SELECT id FROM payments WHERE stripe_event_id = ? OR stripe_session_id = ?'
                ).get(event.id, session.id);
                if (dup) {
                  result = { duplicate: true };
                } else {
                  db.prepare(`INSERT INTO payments
                    (user_id, stripe_event_id, stripe_session_id, pack_id, gems, amount_cents, currency, created_at)
                    VALUES (?, ?, ?, ?, ?, ?, 'cad', ?)`)
                    .run(userId, event.id, session.id, packId, packDef.gems, packDef.cents, nowIso());
                  const row = db.prepare('SELECT data FROM saves WHERE user_id = ?').get(userId);
                  const { save } = sanitizeSave(row ? JSON.parse(row.data) : fresh());
                  save.gems += packDef.gems;
                  db.prepare(`INSERT INTO saves (user_id, data, updated_at) VALUES (?, ?, ?)
                    ON CONFLICT(user_id) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at`)
                    .run(userId, JSON.stringify(save), nowIso());
                  result = { duplicate: false, gems: save.gems };
                }
                db.exec('COMMIT');
              } catch (e) {
                try { db.exec('ROLLBACK'); } catch {}
                throw e;
              }
              if (result.duplicate) console.log(`[webhook] evenement deja traite : ${event.id}`);
              else console.log(`[webhook] +${packDef.gems} gemmes pour le joueur ${userId} (pack ${packId})`);
            }
          }
        }
        return send(res, 200, { received: true });
      }

      return send(res, 404, { error: 'Route inconnue.' });
    } catch (e) {
      console.error('[valombre]', e);
      if (!res.headersSent) return send(res, e.status || 500, { error: e.message || 'Erreur serveur.' });
      res.end();
    }
  });

  function listen() {
    return new Promise(resolve => {
      server.listen(port, host, () => {
        console.log(`Valombre v${VERSION} : http://${host}:${port} (Stripe : ${stripeConfigured ? 'test configure' : 'desactive'})`);
        resolve(server);
      });
    });
  }

  function close() {
    return new Promise(resolve => {
      server.close(() => { try { db.close(); } catch {} resolve(); });
    });
  }

  return { server, db, listen, close, version: VERSION };
}

module.exports = { createServer };
