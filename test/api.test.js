// Prova delle funzioni /api con Stripe e Supabase simulati (nessuna chiamata vera).
const assert = require('assert');
const dir = require('path').join(__dirname, '..', 'api');
process.env.STRIPE_SECRET_KEY = 'sk_test_x'; process.env.SUPABASE_URL = 'https://sb.test'; process.env.SUPABASE_SERVICE_ROLE_KEY = 'k'; process.env.GHL_API_KEY = 'g'; process.env.GHL_LOCATION_ID = 'L';
const chiamate = [];
let upgradeFallisce = false, giaUpgrade = false, segnato = false;
global.fetch = async (url, o = {}) => {
  chiamate.push({ url, o });
  const ok = (j) => ({ ok: true, json: async () => j });
  if (url.includes('checkout/sessions') && o.method === 'POST') return ok({ url: 'https://checkout.stripe.com/x' });
  if (url.includes('checkout/sessions/cs_test_')) return ok({ id: 'cs_test_abcdefghijkl', payment_status: 'paid', metadata: { funnel: 'gennaio', prodotti: 'kit,bump', nome: 'Mario' }, customer: 'cus_1', payment_intent: { id: 'pi_1', payment_method: 'pm_1', metadata: segnato ? { upgrade: 'pi_2' } : {} }, amount_total: 7400, customer_details: { email: 'm@x.it' } });
  if (url.endsWith('/payment_intents/pi_1') && o.method === 'POST') { segnato = true; return ok({}); }
  if (url.includes('payment_intents/search')) return ok({ data: giaUpgrade ? [{}] : [] });
  if (url.endsWith('/payment_intents')) return upgradeFallisce ? { ok: false, json: async () => ({ error: { code: 'authentication_required', message: 'auth' } }) } : ok({ id: 'pi_2', status: 'succeeded' });
  if (url.includes('/contacts/search/duplicate')) return ok({ contact: url.includes('nuovo') ? null : { id: 'c1' } });
  if (url.endsWith('/contacts/c1') && o.method === 'PUT') return ok({});
  if (url.endsWith('/contacts/c1/tags')) return ok({});
  if (url.includes('/object/sign/')) return ok({ signedURL: '/object/sign/materials/f?token=t' });
  throw new Error('url inattesa ' + url);
};
const res = () => { const r = { headers: {}, setHeader(k, v) { r.headers[k] = v; }, status(c) { r.code = c; return r; }, json(j) { r.body = j; return r; } }; return r; };
const req = (body, query) => ({ method: body ? 'POST' : 'GET', body, query: query || {}, headers: { host: 'evergreen.test' } });
(async () => {
  let r = res(); await require(dir + '/checkout.js')(req({ bump: true, email: 'm@x.it', consenso: false }), r); assert.equal(r.code, 400);
  r = res(); await require(dir + '/checkout.js')(req({ bump: true, email: 'm@x.it', nome: 'Mario', consenso: true }), r);
  assert(decodeURIComponent(chiamate.filter(c => c.url.endsWith('checkout/sessions')).at(-1).o.body).includes('custom_text[submit][message]=Pagamento unico'));
  assert.equal(r.code, 200); const corpo = decodeURIComponent(chiamate.at(-1).o.body);
  assert(corpo.includes('line_items[1][price_data][unit_amount]=2700') && corpo.includes('setup_future_usage]=off_session') && corpo.includes('upgrade.html?s={CHECKOUT_SESSION_ID}'));
  r = res(); await require(dir + '/materiali.js')(req(null, { s: 'cs_test_abcdefghijkl' }), r);
  assert.equal(r.code, 200); assert.equal(r.body.file.length, 4);
  assert.deepEqual(JSON.parse(chiamate.find(c => c.url.endsWith('/contacts/c1/tags')).o.body).tags, ['kit-gennaio', 'kit-bump']);
  const iLink = chiamate.findIndex(c => c.url.endsWith('/contacts/c1') && c.o.body.includes('kit-benvenuto.html?s=cs_test_abcdefghijkl'));
  assert(iLink >= 0 && iLink < chiamate.findIndex(c => c.url.endsWith('/contacts/c1/tags'))); assert.equal(r.body.completo, false); assert.equal(r.body.totaleKit, 74);
  r = res(); await require(dir + '/materiali.js')(req(null, { s: "cs_test_x' OR" }), r); assert.equal(r.code, 404);
  r = res(); await require(dir + '/upgrade.js')(req({ s: 'cs_test_abcdefghijkl' }), r); assert.deepEqual(r.body, { ok: true });
  assert.equal(chiamate.filter(c => c.url.endsWith('/payment_intents')).at(-1).o.headers['Idempotency-Key'], 'upgrade-cs_test_abcdefghijkl');
  assert(segnato); r = res(); await require(dir + '/materiali.js')(req(null, { s: 'cs_test_abcdefghijkl' }), r); assert.equal(r.body.file.length, 7);
  segnato = false; upgradeFallisce = true; r = res(); await require(dir + '/upgrade.js')(req({ s: 'cs_test_abcdefghijkl' }), r); assert.equal(r.body.url, 'https://checkout.stripe.com/x');
  assert(decodeURIComponent(chiamate.filter(c => c.url.endsWith('checkout/sessions')).at(-1).o.body).includes('&u={CHECKOUT_SESSION_ID}'));
  giaUpgrade = true; upgradeFallisce = false; r = res(); await require(dir + '/materiali.js')(req(null, { s: 'cs_test_abcdefghijkl' }), r); assert.equal(r.body.file.length, 7); assert.equal(r.body.completo, true);
  r = res(); await require(dir + '/domande.js')(req({ email: 'm@x.it', lavoro: 'Sì, part-time', tempo: '1-2 ore' }), r); assert.deepEqual(r.body, { ok: true });
  assert(chiamate.at(-1).o.body.includes('KlotPlNEfr6g1XcyLkvc') && chiamate.at(-1).o.body.includes('1-2 ore'));
  r = res(); await require(dir + '/domande.js')(req({ email: 'm@x.it', lavoro: '<script>', tempo: '1-2 ore' }), r); assert.equal(r.code, 400);
  r = res(); await require(dir + '/domande.js')(req({ email: 'nuovo@x.it', lavoro: 'Sì, part-time', tempo: '1-2 ore' }), r); assert.equal(r.code, 404);
  console.log('tutte le prove superate');
})().catch(e => { console.error('PROVA FALLITA', e); process.exit(1); });
