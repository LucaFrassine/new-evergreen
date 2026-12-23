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
  if (url.endsWith('/contacts/c1abcdefghijk') && o.method === 'GET') return ok({ contact: { id: 'c1', email: 'm@x.it', phone: '+393331234567', tags: ['candidatura-no'] } });
  if (url.endsWith('/contacts/zzzzzzzzzzzz')) return { ok: false, status: 404, json: async () => ({}) };
  if (url.includes('/contacts/search/duplicate')) return ok({ contact: url.includes('nuovo') ? null : { id: 'c1' } });
  if (url.endsWith('/contacts/c1') && o.method === 'PUT') return ok({});
  if (url.endsWith('/contacts/c1/tags') || url.endsWith('/contacts/c1/notes') || url.endsWith('/contacts/c2/tags') || url.endsWith('/contacts/c2/notes')) return ok({});
  if (url.endsWith('/contacts/') && o.method === 'POST') return ok({ contact: { id: 'c2' } });
  if (url.startsWith('https://graph.facebook.com/')) return ok({ events_received: 2 });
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
  assert.equal(r.code, 200); assert.equal(r.body.file.length, 5);
  assert.deepEqual(JSON.parse(chiamate.find(c => c.url.endsWith('/contacts/c1/tags')).o.body).tags, ['kit-gennaio', 'kit-bump']);
  const iLink = chiamate.findIndex(c => c.url.endsWith('/contacts/c1') && c.o.body.includes('kit-benvenuto.html?s=cs_test_abcdefghijkl'));
  assert(iLink >= 0 && iLink < chiamate.findIndex(c => c.url.endsWith('/contacts/c1/tags'))); assert.equal(r.body.completo, false); assert.equal(r.body.totaleKit, 74);
  r = res(); await require(dir + '/materiali.js')(req(null, { s: "cs_test_x' OR" }), r); assert.equal(r.code, 404);
  r = res(); await require(dir + '/upgrade.js')(req({ s: 'cs_test_abcdefghijkl' }), r); assert.deepEqual(r.body, { ok: true });
  assert.equal(chiamate.filter(c => c.url.endsWith('/payment_intents')).at(-1).o.headers['Idempotency-Key'], 'upgrade-cs_test_abcdefghijkl');
  assert(segnato); r = res(); await require(dir + '/materiali.js')(req(null, { s: 'cs_test_abcdefghijkl' }), r); assert.equal(r.body.file.length, 8);
  segnato = false; upgradeFallisce = true; r = res(); await require(dir + '/upgrade.js')(req({ s: 'cs_test_abcdefghijkl' }), r); assert.equal(r.body.url, 'https://checkout.stripe.com/x');
  assert(decodeURIComponent(chiamate.filter(c => c.url.endsWith('checkout/sessions')).at(-1).o.body).includes('&u={CHECKOUT_SESSION_ID}'));
  // Ripiego da 39 €: stesso addebito con un clic, chiave e importo suoi; prodotti sconosciuti rifiutati
  upgradeFallisce = false; r = res(); await require(dir + '/upgrade.js')(req({ s: 'cs_test_abcdefghijkl', p: 'ripiego' }), r); assert.deepEqual(r.body, { ok: true });
  const rip = chiamate.filter(c => c.url.endsWith('/payment_intents')).at(-1).o; assert.equal(rip.headers['Idempotency-Key'], 'ripiego-cs_test_abcdefghijkl'); assert(rip.body.includes('amount=3900'));
  r = res(); await require(dir + '/upgrade.js')(req({ s: 'cs_test_abcdefghijkl', p: 'altro' }), r); assert.equal(r.code, 400);
  segnato = false;
  giaUpgrade = true; upgradeFallisce = false; r = res(); await require(dir + '/materiali.js')(req(null, { s: 'cs_test_abcdefghijkl' }), r); assert.equal(r.body.file.length, 8); assert.equal(r.body.completo, true);
  r = res(); await require(dir + '/domande.js')(req({ email: 'm@x.it', lavoro: 'Sì, part-time', tempo: '1-2 ore' }), r); assert.deepEqual(r.body, { ok: true });
  assert(chiamate.at(-1).o.body.includes('KlotPlNEfr6g1XcyLkvc') && chiamate.at(-1).o.body.includes('1-2 ore'));
  r = res(); await require(dir + '/domande.js')(req({ email: 'm@x.it', lavoro: '<script>', tempo: '1-2 ore' }), r); assert.equal(r.code, 400);
  r = res(); await require(dir + '/domande.js')(req({ email: 'nuovo@x.it', lavoro: 'Sì, part-time', tempo: '1-2 ore' }), r); assert.equal(r.code, 404);
  // Purchase a Meta dal server: spento senza chiave, poi due eventi (Kit 74 € e upgrade 147 €) con gli stessi event_id del pixel
  assert(!chiamate.some(c => c.url.startsWith('https://graph.facebook.com/')));
  process.env.META_CAPI_TOKEN = 'tok'; r = res(); await require(dir + '/materiali.js')(req(null, { s: 'cs_test_abcdefghijkl' }), r);
  assert(!chiamate.some(c => c.url.startsWith('https://graph.facebook.com/'))); // pagamento di prova senza codice test: niente
  process.env.META_TEST_EVENT_CODE = 'TEST1'; r = res(); await require(dir + '/materiali.js')(req(null, { s: 'cs_test_abcdefghijkl' }), r);
  assert.equal(r.body.file.length, 8);
  const meta = JSON.parse(chiamate.find(c => c.url.startsWith('https://graph.facebook.com/v21.0/1453532389593829/events')).o.body);
  assert.equal(meta.test_event_code, 'TEST1');
  assert.deepEqual(meta.data.map(e => [e.event_name, e.event_id, e.custom_data.value]), [['Purchase', 'kit-cs_test_abcdefghijkl', 74], ['Purchase', 'up-cs_test_abcdefghijkl', 147]]);
  assert.equal(meta.data[0].user_data.em[0], require('crypto').createHash('sha256').update('m@x.it').digest('hex'));
  assert(chiamate.some(c => c.url.endsWith('/payment_intents/pi_1') && decodeURIComponent(c.o.body).includes('metadata[capi_kit]=1') && decodeURIComponent(c.o.body).includes('metadata[capi_up]=1')));
  // Candidatura: l'esito lo decide il server
  const cand = { nome: 'Mario Rossi', email: 'm@x.it', telefono: '+39 333 1234567', impegno: true, lavoro: 'Lavoro come dipendente', ore: '5-10 ore',
    quando: 'Entro 2-3 mesi', vendita: 'No, mai', investimento: 'Sì, ma solo a rate', decide: 'Decido io', kit: 'No',
    perche: 'Il mio stipendio non basta più e voglio imparare un lavoro che posso fare da casa la sera.', novanta: 'Aver fatto le prime telefonate vere con una azienda.' };
  r = res(); await require(dir + '/candidatura.js')(req(cand), r); assert.deepEqual(r.body, { esito: 'ok', motivi: [] });
  const nota = JSON.parse(chiamate.find(c => c.url.endsWith('/contacts/c1/notes')).o.body).body; assert(nota.includes('Investimento 1.497 €: Sì, ma solo a rate'));
  r = res(); await require(dir + '/candidatura.js')(req({ ...cand, decide: 'Ne parlo con il mio partner o la mia famiglia' }), r); assert.equal(r.body.esito, 'partner');
  r = res(); await require(dir + '/candidatura.js')(req({ ...cand, ore: 'Meno di 5 ore', investimento: 'No, oggi non posso investire questa cifra' }), r);
  assert.deepEqual(r.body, { esito: 'no', motivi: ['tempo', 'investimento'] });
  assert.deepEqual(JSON.parse(chiamate.filter(c => c.url.endsWith('/contacts/c1/tags')).at(-1).o.body).tags, ['candidatura-no']);
  r = res(); await require(dir + '/candidatura.js')(req({ ...cand, perche: 'perché sì' }), r); assert.equal(r.code, 400);
  r = res(); await require(dir + '/candidatura.js')(req({ ...cand, impegno: false }), r); assert.equal(r.code, 400);
  r = res(); await require(dir + '/candidatura.js')(req({ ...cand, email: 'nuovo@x.it' }), r); assert.equal(r.body.esito, 'ok');
  assert(chiamate.some(c => c.url.endsWith('/contacts/c2/tags')));
  // dall'email: solo l'id del contatto, niente dati da riscrivere
  const { nome: _n, email: _e, telefono: _t, ...soloRisposte } = cand;
  r = res(); await require(dir + '/candidatura.js')(req({ ...soloRisposte, contatto: 'c1abcdefghijk' }), r); assert.equal(r.body.esito, 'ok');
  assert.deepEqual(JSON.parse(chiamate.filter(c => c.url.endsWith('/contacts/c1/tags') && c.o.method === 'DELETE').at(-1).o.body).tags, ['candidatura-no']);
  r = res(); await require(dir + '/candidatura.js')(req({ ...soloRisposte, contatto: 'zzzzzzzzzzzz' }), r); assert.equal(r.code, 404);
  r = res(); await require(dir + '/candidatura.js')(req(soloRisposte), r); assert.equal(r.code, 400);
  // esperienza 3D: il tag giusto per ogni passo
  r = res(); await require(dir + '/esperienza.js')(req({ passo: 'boh', email: 'm@x.it' }), r); assert.equal(r.code, 400);
  r = res(); await require(dir + '/esperienza.js')(req({ passo: 'casa', contatto: 'c1abcdefghijk' }), r); assert.equal(r.code, 200);
  assert.deepEqual(JSON.parse(chiamate.filter(c => c.url.endsWith('/contacts/c1/tags')).at(-1).o.body).tags, ['esperienza-casa']);
  r = res(); await require(dir + '/esperienza.js')(req({ passo: 'kit', email: 'm@x.it' }), r); assert.equal(r.code, 200);
  assert.deepEqual(JSON.parse(chiamate.filter(c => c.url.endsWith('/contacts/c1/tags')).at(-1).o.body).tags, ['esperienza-click-kit']);
  r = res(); await require(dir + '/esperienza.js')(req({ passo: 'video', email: 'nuovo@x.it' }), r); assert.equal(r.code, 404);
  r = res(); await require(dir + '/esperienza.js')(req({ passo: 'optin', email: 'nuovo@x.it', nome: 'Mario' }), r); assert.equal(r.body.creato, true);
  assert.deepEqual(JSON.parse(chiamate.filter(c => c.url.endsWith('/contacts/') && c.o.method === 'POST').at(-1).o.body).tags, ['esperienza-3d']);
  // quiz: dati non validi, contatto esistente (campi poi tag, telefono non toccato), contatto nuovo con il link deciso dal server
  r = res(); await require(dir + '/quiz.js')(req({ nome: 'Mario', email: 'm@x.it', whatsapp: '123', esito: 'kit' }), r); assert.equal(r.code, 400);
  r = res(); await require(dir + '/quiz.js')(req({ nome: 'Mario', email: 'm@x.it', whatsapp: '333 1234567', esito: 'chiamata', blocco: 'b' }), r); assert.equal(r.code, 200);
  assert.deepEqual(JSON.parse(chiamate.filter(c => c.url.endsWith('/contacts/c1/tags')).at(-1).o.body).tags, ['optin-quiz', 'quiz-chiamata']);
  r = res(); await require(dir + '/quiz.js')(req({ nome: 'Anna', email: 'nuovo@x.it', whatsapp: '3331234567', esito: 'gratis', link: 'https://male.it' }), r); assert.equal(r.code, 200);
  const q = JSON.parse(chiamate.filter(c => c.url.endsWith('/contacts/') && c.o.method === 'POST').at(-1).o.body);
  assert.equal(q.phone, '+393331234567'); assert(q.customFields.some(f => f.field_value === 'https://youtu.be/MEFPuR38Dkc'));
  // quiz: riassunto nelle note con le risposte etichettate; piano: solo contatti del quiz
  r = res(); await require(dir + '/quiz.js')(req({ nome: 'Mario', email: 'm@x.it', whatsapp: '3331234567', esito: 'kit', profilo: 'Il Riservato', risposte: { ore: 'Da 5 a 10', adesso_parole: 'basta' } }), r);
  const notaQuiz = JSON.parse(chiamate.filter(c => c.url.endsWith('/contacts/c1/notes')).at(-1).o.body).body;
  assert(notaQuiz.includes('• Ore libere a settimana: Da 5 a 10') && notaQuiz.includes('piano.html?c=c1') && notaQuiz.includes('Esito: KIT'));
  r = res(); await require(dir + '/piano.js')({ method: 'GET', query: { c: 'c1abcdefghijk' }, headers: {} }, r); assert.equal(r.code, 404); // tag candidatura-no, non optin-quiz
  r = res(); await require(dir + '/piano.js')({ method: 'GET', query: { c: '../x' }, headers: {} }, r); assert.equal(r.code, 400);
  console.log('tutte le prove superate');
})().catch(e => { console.error('PROVA FALLITA', e); process.exit(1); });
