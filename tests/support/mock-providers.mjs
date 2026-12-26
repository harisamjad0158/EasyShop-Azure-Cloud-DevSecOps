// Local stand-in for Google sign-in and PayPal Checkout. For tests only: it
// speaks the same protocol, but there are no real accounts and no real money.
import { createHash, generateKeyPairSync, randomBytes, sign } from 'node:crypto';
import { createServer } from 'node:http';

const PUBLIC = process.env.PUBLIC_URL ?? 'http://127.0.0.1:3399';
const { publicKey, privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const rogue = generateKeyPairSync('rsa', { modulusLength: 2048 }).privateKey;
const id = (prefix) => (prefix + randomBytes(8).toString('hex')).toUpperCase();
const codes = new Map();
const orders = new Map();
const replies = new Map(); // PayPal-Request-Id -> earlier answer

const json = (res, status, body) => res.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(body));
const go = (res, to) => res.writeHead(302, { location: to }).end();
const esc = (text) => String(text).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const page = (res, title, body) => res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }).end(`<!doctype html><html lang="en"><meta name="viewport" content="width=device-width"><title>${title}</title><link rel="icon" href="data:,">
<style>body{font:16px system-ui;max-width:26rem;margin:3rem auto;padding:0 1rem;color:#1f2937}b{display:inline-block;background:#fff3c4;border:1px solid #ffc400;padding:.4rem .7rem;border-radius:.4rem}button,input{font:inherit;width:100%;box-sizing:border-box;padding:.7rem;margin:.35rem 0;border-radius:.4rem;border:1px solid #9ca3af}button{background:#1f2937;color:#fff;cursor:pointer}</style>
<p><b>Local test page, not ${title.includes('PayPal') ? 'PayPal' : 'Google'}</b></p><h1>${title}</h1>${body}</html>`);

const b64 = (value) => Buffer.from(typeof value === 'string' ? value : JSON.stringify(value)).toString('base64url');
const jwt = (payload, key) => {
  const body = `${b64({ alg: 'RS256', kid: 'mock', typ: 'JWT' })}.${b64(payload)}`;
  return `${body}.${sign('RSA-SHA256', Buffer.from(body), key).toString('base64url')}`;
};

function google(req, res, url, form) {
  const q = url.searchParams;
  if (url.pathname === '/google/certs') return json(res, 200, { keys: [{ ...publicKey.export({ format: 'jwk' }), kid: 'mock', alg: 'RS256', use: 'sig' }] });
  if (url.pathname === '/google/authorize') {
    const hidden = [...q].map(([k, v]) => `<input type="hidden" name="${esc(k)}" value="${esc(v)}">`).join('');
    return page(res, 'Mock Google sign-in', `<form action="/google/consent">${hidden}
      <label>Email<input name="email" type="email" value="google.tester@example.com"></label><label>Name<input name="name" value="Google Tester"></label>
      <button name="mode" value="ok">Continue</button><button name="mode" value="unverified">Continue with an unverified email</button>
      <button name="mode" value="forged">Continue with a forged token</button><button name="mode" value="deny">Cancel</button></form>`);
  }
  if (url.pathname === '/google/consent') {
    const back = new URL(q.get('redirect_uri'));
    if (!['127.0.0.1', 'localhost'].includes(back.hostname)) return json(res, 400, { error: 'redirect_uri' });
    back.searchParams.set('state', q.get('state'));
    if (q.get('mode') === 'deny') back.searchParams.set('error', 'access_denied');
    else {
      const code = id('code');
      codes.set(code, Object.fromEntries(q));
      back.searchParams.set('code', code);
    }
    return go(res, back.href);
  }
  if (url.pathname === '/google/token') {
    const data = new URLSearchParams(form);
    const grant = codes.get(data.get('code'));
    codes.delete(data.get('code')); // a code works once
    const challenge = createHash('sha256').update(data.get('code_verifier') ?? '').digest('base64url');
    if (!grant || grant.code_challenge !== challenge || grant.redirect_uri !== data.get('redirect_uri') || data.get('client_secret') !== 'mock-secret') return json(res, 400, { error: 'invalid_grant' });
    const now = Math.floor(Date.now() / 1000);
    const claims = {
      iss: 'https://accounts.google.com', aud: grant.client_id, azp: grant.client_id, iat: now, exp: now + 3600, nonce: grant.nonce,
      sub: createHash('sha256').update(grant.email).digest('hex').slice(0, 21), email: grant.email, email_verified: grant.mode !== 'unverified', name: grant.name,
    };
    return json(res, 200, { id_token: jwt(claims, grant.mode === 'forged' ? rogue : privateKey), token_type: 'Bearer' });
  }
  return json(res, 404, {});
}

const view = (order) => ({
  id: order.id, status: order.status,
  purchase_units: [{ ...order.unit, ...(order.capture ? { payments: { captures: [order.capture] } } : {}) }],
  links: [{ rel: 'payer-action', href: `${PUBLIC}/paypal/approve?token=${order.id}` }],
});
const capture = (order) => {
  order.status = 'COMPLETED';
  const amount = order.mode === 'wrong-amount' ? { ...order.unit.amount, value: '1.00' } : order.unit.amount;
  order.capture = { id: id('CAP'), status: 'COMPLETED', amount };
};

function paypal(req, res, url, form) {
  const path = url.pathname.slice('/paypal'.length);
  if (path === '/approve') {
    const order = orders.get(url.searchParams.get('token'));
    if (!order) return json(res, 404, {});
    return page(res, 'Mock PayPal', `<p>EasyShop asks for <strong>${esc(order.unit.amount.value)} ${esc(order.unit.amount.currency_code)}</strong></p><form action="/paypal/decide">
      <input type="hidden" name="token" value="${order.id}"><button name="mode" value="pay">Pay now</button><button name="mode" value="declined">Pay with a declined card</button>
      <button name="mode" value="offline">Pay, but lose the connection</button><button name="mode" value="wrong-amount">Pay a wrong amount</button><button name="mode" value="cancel">Cancel and return</button></form>`);
  }
  if (path === '/decide') {
    const order = orders.get(url.searchParams.get('token'));
    order.mode = url.searchParams.get('mode');
    if (order.mode === 'cancel') return go(res, order.cancel);
    order.status = 'APPROVED';
    return go(res, order.back);
  }
  if (path === '/v1/oauth2/token') return json(res, 200, { access_token: 'mock-token', expires_in: 3600 });
  if (req.headers.authorization !== 'Bearer mock-token') return json(res, 401, {});
  if (path === '/v1/notifications/verify-webhook-signature') {
    return json(res, 200, { verification_status: JSON.parse(form).transmission_sig === 'mock-signature' ? 'SUCCESS' : 'FAILURE' });
  }
  const key = req.headers['paypal-request-id'];
  if (path === '/v2/checkout/orders') {
    if (!replies.has(key)) {
      const body = JSON.parse(form);
      const context = body.payment_source.paypal.experience_context;
      const order = { id: id('MOCK'), status: 'PAYER_ACTION_REQUIRED', unit: body.purchase_units[0], back: context.return_url, cancel: context.cancel_url };
      orders.set(order.id, order);
      replies.set(key, order);
    }
    return json(res, 201, view(replies.get(key)));
  }
  const [, orderId, action] = /^\/v2\/checkout\/orders\/([A-Z0-9]+)(\/capture)?$/.exec(path) ?? [];
  const order = orders.get(orderId);
  if (!order) return json(res, 404, {});
  if (!action) return json(res, 200, view(order));
  if (order.status === 'COMPLETED') return json(res, 201, view(order));
  if (order.status !== 'APPROVED' || order.mode === 'declined') return json(res, 422, { name: 'UNPROCESSABLE_ENTITY' });
  if (order.mode === 'offline') { // the money moves, the answer gets lost once
    capture(order);
    return json(res, 503, {});
  }
  capture(order);
  return json(res, 201, view(order));
}

createServer(async (req, res) => {
  let form = '';
  for await (const chunk of req) form += chunk;
  const url = new URL(req.url, PUBLIC);
  try {
    if (url.pathname.startsWith('/google/')) return google(req, res, url, form);
    if (url.pathname.startsWith('/paypal/')) return paypal(req, res, url, form);
    return json(res, 404, {});
  } catch (error) {
    console.error(error.message);
    return json(res, 500, {});
  }
}).listen(3399, '0.0.0.0', () => console.log('mock providers ready'));
