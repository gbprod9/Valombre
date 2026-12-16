// Integration Stripe en mode TEST uniquement, sans dependance externe :
// - Creation de Checkout Session via fetch HTTPS brut vers api.stripe.com.
// - Verification de signature webhook en node:crypto (HMAC-SHA256,
//   en-tete Stripe-Signature au format t=.../v1=...).
// Aucune cle n'est lue ici : tout arrive par les options du serveur.
'use strict';

const crypto = require('node:crypto');

function verifyWebhookSignature(rawBody, signatureHeader, webhookSecret) {
  if (!signatureHeader || !webhookSecret) return false;
  const parts = {};
  for (const seg of signatureHeader.split(',')) {
    const i = seg.indexOf('=');
    if (i > 0) parts[seg.slice(0, i).trim()] = seg.slice(i + 1).trim();
  }
  if (!parts.t || !parts.v1) return false;
  // Tolerance d'horodatage : 5 minutes, comme Stripe.
  const ts = Number(parts.t);
  if (!Number.isFinite(ts) || Math.abs(Date.now() / 1000 - ts) > 300) return false;
  const signed = `${parts.t}.${rawBody.toString('utf8')}`;
  const expected = crypto.createHmac('sha256', webhookSecret).update(signed, 'utf8').digest('hex');
  const a = Buffer.from(parts.v1, 'utf8');
  const b = Buffer.from(expected, 'utf8');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

// Cree une Checkout Session Stripe (mode payment, devise CAD).
// fetchFn est injectable pour les tests (par defaut le fetch global).
async function createCheckoutSession({ secretKey, pack, userId, gameUrl, fetchFn }) {
  const params = new URLSearchParams();
  params.set('mode', 'payment');
  params.set('success_url', `${gameUrl}?checkout=success&session_id={CHECKOUT_SESSION_ID}`);
  params.set('cancel_url', `${gameUrl}?checkout=cancelled`);
  params.set('metadata[user_id]', String(userId));
  params.set('metadata[pack_id]', pack.id);
  params.set('line_items[0][quantity]', '1');
  params.set('line_items[0][price_data][currency]', 'cad');
  params.set('line_items[0][price_data][unit_amount]', String(pack.cents));
  params.set('line_items[0][price_data][product_data][name]', `Valombre - ${pack.name} (${pack.gems} gemmes)`);
  const res = await (fetchFn || fetch)('https://api.stripe.com/v1/checkout/sessions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${secretKey}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: params.toString(),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.url) {
    const msg = (data.error && data.error.message) || `Stripe a repondu ${res.status}`;
    const err = new Error(msg);
    err.status = 502;
    throw err;
  }
  return { id: data.id, url: data.url };
}

module.exports = { verifyWebhookSignature, createCheckoutSession };
