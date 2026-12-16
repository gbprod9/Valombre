// Tests du serveur Valombre v4 : node --test server/test.js
// Aucun appel reseau reel vers Stripe : la creation de Checkout Session est
// simulee par un fetch injecte, et les webhooks sont signes en local.
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createServer } = require('./app');

const WEBHOOK_SECRET = 'whsec_test_abcdefghijklmnopqrstuvwxyz';

function tmpDb() {
  return path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'valombre-test-')), 'test.db');
}

async function startServer(options = {}) {
  const app = createServer({
    port: 0,
    host: '127.0.0.1',
    dbPath: tmpDb(),
    cookieSecure: false,
    ...options,
  });
  await app.listen();
  const { port } = app.server.address();
  return { app, base: `http://127.0.0.1:${port}` };
}

function cookieFrom(res) {
  const set = res.headers.get('set-cookie') || '';
  return set.split(';')[0];
}

async function req(base, p, { method = 'GET', body, cookie } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (cookie) headers.Cookie = cookie;
  const res = await fetch(base + p, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  let json = null;
  try { json = JSON.parse(text); } catch {}
  return { status: res.status, json, cookie: cookieFrom(res) };
}

async function registerAndLogin(base, username = 'gino', password = 'motdepasse123') {
  const reg = await req(base, '/api/auth/register', { method: 'POST', body: { username, password } });
  assert.equal(reg.status, 201, JSON.stringify(reg.json));
  return reg.cookie;
}

function signWebhook(payload, secret, ts = Math.floor(Date.now() / 1000)) {
  const signed = `${ts}.${payload}`;
  const v1 = crypto.createHmac('sha256', secret).update(signed, 'utf8').digest('hex');
  return `t=${ts},v1=${v1}`;
}

async function rawReq(base, p, { method = 'POST', raw, headers = {} }) {
  const res = await fetch(base + p, { method, headers, body: raw });
  const text = await res.text();
  let json = null;
  try { json = JSON.parse(text); } catch {}
  return { status: res.status, json };
}

const VALID_SAVE = {
  x: 1240, y: 1060, hp: 80, gold: 500, gems: 700,
  xp: { wood: 100, mining: 50, combat: 200, smith: 0 },
  inv: { potion: 3, wood: 12 },
  gear: { weapon: 'sword1', body: null, head: null },
  owned: ['skin_royal'], cosmetics: { skin: 'skin_royal' },
  quest: 2, qn: 0, lastDaily: null,
};

test('healthz repond ok et indique Stripe desactive sans cles', async () => {
  const { app, base } = await startServer();
  try {
    const r = await req(base, '/api/healthz');
    assert.equal(r.status, 200);
    assert.equal(r.json.ok, true);
    assert.equal(r.json.stripe, 'disabled');
  } finally { await app.close(); }
});

test('refus de demarrer avec une cle Stripe live', () => {
  assert.throws(
    () => createServer({ dbPath: tmpDb(), stripeSecretKey: 'sk_live_abcdef' }),
    /TEST/
  );
});

test('inscription / connexion / me / deconnexion', async () => {
  const { app, base } = await startServer();
  try {
    const badUser = await req(base, '/api/auth/register', { method: 'POST', body: { username: 'ab', password: 'motdepasse123' } });
    assert.equal(badUser.status, 400);
    const badPass = await req(base, '/api/auth/register', { method: 'POST', body: { username: 'gino', password: 'court' } });
    assert.equal(badPass.status, 400);
    const cookie = await registerAndLogin(base);
    const dup = await req(base, '/api/auth/register', { method: 'POST', body: { username: 'gino', password: 'autrepass123' } });
    assert.equal(dup.status, 409);
    const wrong = await req(base, '/api/auth/login', { method: 'POST', body: { username: 'gino', password: 'mauvaispass' } });
    assert.equal(wrong.status, 401);
    const me = await req(base, '/api/auth/me', { cookie });
    assert.equal(me.status, 200);
    assert.equal(me.json.user.username, 'gino');
    const anon = await req(base, '/api/auth/me');
    assert.equal(anon.status, 401);
    const out = await req(base, '/api/auth/logout', { method: 'POST', cookie });
    assert.equal(out.status, 200);
    const meAfter = await req(base, '/api/auth/me', { cookie });
    assert.equal(meAfter.status, 401);
  } finally { await app.close(); }
});

test('sauvegarde : 401 sans session, round-trip, sauvegarde invalide nettoyee', async () => {
  const { app, base } = await startServer();
  try {
    const anon = await req(base, '/api/save');
    assert.equal(anon.status, 401);
    const cookie = await registerAndLogin(base);
    const empty = await req(base, '/api/save', { cookie });
    assert.equal(empty.status, 200);
    assert.equal(empty.json.save, null);
    const put = await req(base, '/api/save', { method: 'PUT', body: VALID_SAVE, cookie });
    assert.equal(put.status, 200);
    assert.equal(put.json.save.gold, 500);
    assert.equal(put.json.save.inv.wood, 12);
    const get = await req(base, '/api/save', { cookie });
    assert.deepEqual(get.json.save, put.json.save);
    // Sauvegarde trafiquee : valeurs nettoyees, pas d'erreur globale.
    const dirty = await req(base, '/api/save', {
      method: 'PUT',
      body: { ...VALID_SAVE, gold: -50, gems: 1.5, inv: { wood: 5, triche: 99 }, quest: 99, gear: { weapon: 'armor1', body: null, head: null }, owned: ['skin_royal', 'inconnu'] },
      cookie,
    });
    assert.equal(dirty.status, 200);
    assert.equal(dirty.json.save.gold, 0);
    assert.equal(dirty.json.save.gems, 1);
    assert.deepEqual(dirty.json.save.inv, { wood: 5 });
    assert.equal(dirty.json.save.quest, 20);
    assert.equal(dirty.json.save.gear.weapon, null);
    assert.deepEqual(dirty.json.save.owned, ['skin_royal']);
    // Structure inutilisable : rejetee.
    const bad = await req(base, '/api/save', { method: 'PUT', body: [1, 2, 3], cookie });
    assert.equal(bad.status, 400);
    const badXp = await req(base, '/api/save', { method: 'PUT', body: { ...VALID_SAVE, xp: 'non' }, cookie });
    assert.equal(badXp.status, 400);
  } finally { await app.close(); }
});

test('sauvegarde v4 : quete 20 et equipement tier 5 conserves (bornes 0-20)', async () => {
  const { app, base } = await startServer();
  try {
    const cookie = await registerAndLogin(base);
    const saveV4 = {
      ...VALID_SAVE,
      quest: 20, qn: 0,
      inv: { frostwood: 5, crystal: 6, frostcrown: 1, royalelixir: 2, sword5: 1 },
      gear: { weapon: 'sword5', body: 'armor5', head: 'helm5' },
    };
    const put = await req(base, '/api/save', { method: 'PUT', body: saveV4, cookie });
    assert.equal(put.status, 200);
    assert.equal(put.json.save.quest, 20);
    assert.equal(put.json.save.inv.frostwood, 5);
    assert.equal(put.json.save.inv.frostcrown, 1);
    assert.equal(put.json.save.gear.weapon, 'sword5');
    assert.equal(put.json.save.gear.body, 'armor5');
    assert.equal(put.json.save.gear.head, 'helm5');
    const get = await req(base, '/api/save', { cookie });
    assert.deepEqual(get.json.save, put.json.save);
    // Quete 21 : bornee a 20, pas rejetee.
    const over = await req(base, '/api/save', { method: 'PUT', body: { ...VALID_SAVE, quest: 21 }, cookie });
    assert.equal(over.status, 200);
    assert.equal(over.json.save.quest, 20);
  } finally { await app.close(); }
});

test('rate-limit : 11 echecs de connexion consecutifs -> 429', async () => {
  const { app, base } = await startServer();
  try {
    await registerAndLogin(base, 'gino');
    let last = 0;
    for (let i = 0; i < 11; i++) {
      const r = await req(base, '/api/auth/login', { method: 'POST', body: { username: 'gino', password: 'mauvais' } });
      last = r.status;
    }
    assert.equal(last, 429);
  } finally { await app.close(); }
});

test('checkout : 401 sans session, 400 pack inconnu, 503 sans cles Stripe', async () => {
  const { app, base } = await startServer();
  try {
    const anon = await req(base, '/api/checkout', { method: 'POST', body: { packId: 'gems_starter' } });
    assert.equal(anon.status, 401);
    const cookie = await registerAndLogin(base);
    const badPack = await req(base, '/api/checkout', { method: 'POST', body: { packId: 'pack_faux' }, cookie });
    assert.equal(badPack.status, 400);
    const degraded = await req(base, '/api/checkout', { method: 'POST', body: { packId: 'gems_starter' }, cookie });
    assert.equal(degraded.status, 503);
  } finally { await app.close(); }
});

test('checkout : session creee via Stripe (fetch simule) avec les bonnes metadata', async () => {
  let captured = null;
  const stubFetch = async (url, init) => {
    captured = { url, body: init.body, auth: init.headers.Authorization };
    return { ok: true, json: async () => ({ id: 'cs_test_123', url: 'https://checkout.stripe.com/pay/cs_test_123' }) };
  };
  const { app, base } = await startServer({
    stripeSecretKey: 'sk_test_fausse_cle_pour_test',
    stripeWebhookSecret: WEBHOOK_SECRET,
    stripeFetch: stubFetch,
  });
  try {
    const cookie = await registerAndLogin(base);
    const r = await req(base, '/api/checkout', { method: 'POST', body: { packId: 'gems_adventurer' }, cookie });
    assert.equal(r.status, 200, JSON.stringify(r.json));
    assert.equal(r.json.url, 'https://checkout.stripe.com/pay/cs_test_123');
    assert.equal(captured.url, 'https://api.stripe.com/v1/checkout/sessions');
    assert.equal(captured.auth, 'Bearer sk_test_fausse_cle_pour_test');
    const params = new URLSearchParams(captured.body);
    assert.equal(params.get('metadata[pack_id]'), 'gems_adventurer');
    assert.equal(params.get('metadata[user_id]'), '1');
    assert.equal(params.get('line_items[0][price_data][unit_amount]'), '999');
    assert.equal(params.get('line_items[0][price_data][currency]'), 'cad');
  } finally { await app.close(); }
});

test('webhook : signature valide -> credit, replay -> pas de double credit, signature invalide -> 400', async () => {
  const { app, base } = await startServer({
    stripeSecretKey: 'sk_test_fausse_cle_pour_test',
    stripeWebhookSecret: WEBHOOK_SECRET,
  });
  try {
    const cookie = await registerAndLogin(base);
    await req(base, '/api/save', { method: 'PUT', body: VALID_SAVE, cookie });
    const event = {
      id: 'evt_test_1',
      type: 'checkout.session.completed',
      data: { object: { id: 'cs_test_123', metadata: { user_id: '1', pack_id: 'gems_starter' } } },
    };
    const payload = JSON.stringify(event);
    const ok = await rawReq(base, '/api/stripe/webhook', {
      raw: payload,
      headers: { 'Content-Type': 'application/json', 'Stripe-Signature': signWebhook(payload, WEBHOOK_SECRET) },
    });
    assert.equal(ok.status, 200, JSON.stringify(ok.json));
    const after = await req(base, '/api/save', { cookie });
    assert.equal(after.json.save.gems, VALID_SAVE.gems + 1200);
    // Meme evenement rejoue : pas de second credit.
    const replay = await rawReq(base, '/api/stripe/webhook', {
      raw: payload,
      headers: { 'Content-Type': 'application/json', 'Stripe-Signature': signWebhook(payload, WEBHOOK_SECRET) },
    });
    assert.equal(replay.status, 200);
    const afterReplay = await req(base, '/api/save', { cookie });
    assert.equal(afterReplay.json.save.gems, VALID_SAVE.gems + 1200);
    // Signature invalide.
    const bad = await rawReq(base, '/api/stripe/webhook', {
      raw: payload,
      headers: { 'Content-Type': 'application/json', 'Stripe-Signature': 't=123,v1=00' },
    });
    assert.equal(bad.status, 400);
  } finally { await app.close(); }
});

test('webhook : credit cree une sauvegarde si le joueur n en a pas encore', async () => {
  const { app, base } = await startServer({
    stripeSecretKey: 'sk_test_fausse_cle_pour_test',
    stripeWebhookSecret: WEBHOOK_SECRET,
  });
  try {
    const cookie = await registerAndLogin(base);
    const event = {
      id: 'evt_test_2',
      type: 'checkout.session.completed',
      data: { object: { id: 'cs_test_456', metadata: { user_id: '1', pack_id: 'gems_legend' } } },
    };
    const payload = JSON.stringify(event);
    const r = await rawReq(base, '/api/stripe/webhook', {
      raw: payload,
      headers: { 'Content-Type': 'application/json', 'Stripe-Signature': signWebhook(payload, WEBHOOK_SECRET) },
    });
    assert.equal(r.status, 200);
    const after = await req(base, '/api/save', { cookie });
    assert.equal(after.json.save.gems, 600 + 12000);
  } finally { await app.close(); }
});

test('webhook : 503 sans secret webhook configure', async () => {
  const { app, base } = await startServer();
  try {
    const r = await rawReq(base, '/api/stripe/webhook', {
      raw: '{}',
      headers: { 'Content-Type': 'application/json', 'Stripe-Signature': 't=1,v1=00' },
    });
    assert.equal(r.status, 503);
  } finally { await app.close(); }
});
