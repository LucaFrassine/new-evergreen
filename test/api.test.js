// Prova delle funzioni /api con Stripe e Supabase simulati (nessuna chiamata vera).
const assert = require('assert');
const dir = require('path').join(__dirname, '..', 'api');
process.env.STRIPE_SECRET_KEY = 'sk_test_x'; process.env.SUPABASE_URL = 'https://sb.test'; process.env.SUPABASE_SERVICE_ROLE_KEY = 'k';
const chiamate = [];
let upgradeFallisce = false, giaUpgrade = false;
global.fetch = async (url, o = {}) => {
  chiamate.push({ url, o });
  const ok = (j) => ({ ok: true, json: async () => j });
  if (url.includes('checkout/sessions') && o.method === 'POST') return ok({ url: 'https://checkout.stripe.com/x' });
  if (url.includes('checkout/sessions/cs_test_')) return ok({ payment_status: 'paid', metadata: { funnel: 'gennaio', prodotti: 'kit,bump', nome: 'Mario' }, customer: 'cus_1', payment_intent: { payment_method: 'pm_1' }, amount_total: 7400, customer_details: { email: 'm@x.it' } });
  if (url.includes('payment_intents/search')) return ok({ data: giaUpgrade ? [{}] : [] });
  if (url.endsWith('/payment_intents')) return upgradeFallisce ? { ok: false, json: async () => ({ error: { code: 'authentication_required', message: 'auth' } }) } : ok({ status: 'succeeded' });
  if (url.includes('/object/sign/')) return ok({ signedURL: '/object/sign/materials/f?token=t' });
  throw new Error('url inattesa ' + url);
};
const res = () => { const r = { headers: {}, setHeader(k, v) { r.headers[k] = v; }, status(c) { r.code = c; return r; }, json(j) { r.body = j; return r; } }; return r; };
const req = (body, query) => ({ method: body ? 'POST' : 'GET', body, query: query || {}, headers: { host: 'evergreen.test' } });
(async () => {
  let r = res(); await require(dir + '/checkout.js')(req({ bump: true, email: 'm@x.it', consenso: false }), r); assert.equal(r.code, 400);
  r = res(); await require(dir + '/checkout.js')(req({ bump: true, email: 'm@x.it', nome: 'Mario', consenso: true }), r);
  assert.equal(r.code, 200); const corpo = decodeURIComponent(chiamate.at(-1).o.body);
  assert(corpo.includes('line_items[1][price_data][unit_amount]=2700') && corpo.includes('setup_future_usage]=off_session') && corpo.includes('upgrade.html?s={CHECKOUT_SESSION_ID}'));
  r = res(); await require(dir + '/materiali.js')(req(null, { s: 'cs_test_abcdefghijkl' }), r);
  assert.equal(r.code, 200); assert.equal(r.body.file.length, 4); assert.equal(r.body.completo, false); assert.equal(r.body.totaleKit, 74);
  r = res(); await require(dir + '/materiali.js')(req(null, { s: "cs_test_x' OR" }), r); assert.equal(r.code, 404);
  r = res(); await require(dir + '/upgrade.js')(req({ s: 'cs_test_abcdefghijkl' }), r); assert.deepEqual(r.body, { ok: true });
  assert.equal(chiamate.filter(c => c.url.endsWith('/payment_intents')).at(-1).o.headers['Idempotency-Key'], 'upgrade-cs_test_abcdefghijkl');
  upgradeFallisce = true; r = res(); await require(dir + '/upgrade.js')(req({ s: 'cs_test_abcdefghijkl' }), r); assert.equal(r.body.url, 'https://checkout.stripe.com/x');
  giaUpgrade = true; upgradeFallisce = false; r = res(); await require(dir + '/materiali.js')(req(null, { s: 'cs_test_abcdefghijkl' }), r); assert.equal(r.body.file.length, 7); assert.equal(r.body.completo, true);
  console.log('tutte le prove superate');
})().catch(e => { console.error('PROVA FALLITA', e); process.exit(1); });
