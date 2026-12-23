// Funzioni comuni del pagamento con Stripe e della consegna dei materiali (Vendora, Supabase).
// Variabili d'ambiente su Vercel: STRIPE_SECRET_KEY, SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, META_CAPI_TOKEN (facoltativa).

const PRODOTTI = {
  kit:     { nome: 'Kit Seconda Entrata', centesimi: 4700,
             file: [['Manuale «Da Zero a Venditore»', '1787748979099_1782483246316_Manuale_Formativo_Vendita_LucaFrassine.pdf'],
                    ['Script del Primo Approccio', '1788764417494_Script_Primo_Approccio_Vendora.pdf']] },
  bump:    { nome: 'Dove trovare le aziende + messaggi pronti', centesimi: 2700,
             file: [['Dove trovare le aziende + messaggi pronti', '1798021568000_Dove_trovare_le_aziende_messaggi_pronti.pdf'],
                    ['Script della Chiamata a Freddo', '1788764414479_Script_Chiamata_Fredda_Vendora.pdf'],
                    ['Script della Chiamata Calda', '1788764416896_Script_Chiamata_Calda_Vendora.pdf']] },
  upgrade: { nome: 'Analisi 1:1 con Luca (+ Kit Completo)', centesimi: 14700,
             file: [['Manuale «18 Domande 1 Chiusura»', '1787748882951_1779444891765_18_Domande_1_Chiusura_.pdf'],
                    ['Workbook 18 Domande (Excel)', '1787748787986_1779444828847_18_Domande_1_Chiusura_WORKBOOK.xlsx'],
                    ['Script della Qualifica', '1788764418196_Script_Qualifica_Vendora.pdf']] },
  // ripiego: offerto a chi dice no all'Analisi da 147 €
  ripiego: { nome: 'Manuale «18 Domande 1 Chiusura»', centesimi: 3900,
             file: [['Manuale «18 Domande 1 Chiusura»', '1787748882951_1779444891765_18_Domande_1_Chiusura_.pdf']] },
};
// Prodotti comprati dopo il Kit con un clic, ognuno con un pagamento a parte collegato alla sessione del Kit.
const EXTRA = ['upgrade', 'ripiego'];

// Stripe accetta i parametri come form: {a:{b:1}} → a[b]=1
function form(obj, prefisso, out = []) {
  for (const [k, v] of Object.entries(obj)) {
    if (v === undefined || v === null) continue;
    const chiave = prefisso ? `${prefisso}[${k}]` : k;
    if (typeof v === 'object') form(v, chiave, out);
    else out.push(`${encodeURIComponent(chiave)}=${encodeURIComponent(v)}`);
  }
  return out.join('&');
}

async function stripe(metodo, percorso, dati, idempotenza) {
  const headers = { Authorization: `Bearer ${process.env.STRIPE_SECRET_KEY}` };
  let url = `https://api.stripe.com/v1/${percorso}`;
  const opz = { method: metodo, headers };
  if (metodo === 'GET' && dati) url += `?${form(dati)}`;
  else if (dati) { headers['Content-Type'] = 'application/x-www-form-urlencoded'; opz.body = form(dati); }
  if (idempotenza) headers['Idempotency-Key'] = idempotenza;
  const r = await fetch(url, opz);
  const j = await r.json();
  if (!r.ok) { const e = new Error(j.error?.message || 'Errore Stripe'); e.stripe = j.error || {}; throw e; }
  return j;
}

const SESSIONE_VALIDA = /^cs_(test|live)_[A-Za-z0-9]{10,}$/;

// Segna l'aggiunta pagata sul pagamento del Kit: la si legge subito, senza aspettare la ricerca di Stripe.
const segnaExtra = (pi, prodotto, id) => stripe('POST', `payment_intents/${pi}`, { metadata: { [prodotto]: id } });

// Sessione di checkout pagata, con i prodotti comprati (kit, bump e le aggiunte pagate dopo: upgrade, ripiego).
// u: sessione del pagamento di un'aggiunta quando la banca ha chiesto la conferma (3D Secure).
async function acquisto(s, u) {
  if (!SESSIONE_VALIDA.test(s || '')) return null;
  const sess = await stripe('GET', `checkout/sessions/${s}`, { expand: ['payment_intent'] });
  if (sess.payment_status !== 'paid' || sess.metadata?.funnel !== 'gennaio') return null;
  const prodotti = (sess.metadata.prodotti || 'kit').split(',');
  const segnati = sess.payment_intent?.metadata || {};
  const preso = new Set(EXTRA.filter((p) => segnati[p]));
  if (SESSIONE_VALIDA.test(u || '')) {
    const su = await stripe('GET', `checkout/sessions/${u}`, { expand: ['payment_intent'] });
    const m = su.payment_intent?.metadata || {};
    if (su.payment_status === 'paid' && m.sessione === s && EXTRA.includes(m.prodotto) && !preso.has(m.prodotto)) {
      preso.add(m.prodotto);
      await segnaExtra(sess.payment_intent.id, m.prodotto, su.payment_intent.id);
    }
  }
  // la ricerca di Stripe si aggiorna con circa un minuto di ritardo: resta come ultima verifica
  if (preso.size < EXTRA.length) {
    const trovati = (await stripe('GET', 'payment_intents/search', { query: `metadata['sessione']:'${s}' AND status:'succeeded'` })).data;
    for (const pi of trovati) preso.add(pi.metadata?.prodotto || 'upgrade'); // i primi upgrade non avevano «prodotto»
  }
  for (const p of EXTRA) if (preso.has(p)) prodotti.push(p);
  return { sess, prodotti };
}

async function linkFirmato(percorso) {
  const base = process.env.SUPABASE_URL, k = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const r = await fetch(`${base}/storage/v1/object/sign/materials/${encodeURIComponent(percorso)}`, {
    method: 'POST', headers: { apikey: k, Authorization: `Bearer ${k}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ expiresIn: 60 * 60 * 24 }), // il link vale 24 ore; la pagina di benvenuto ne crea di nuovi a ogni visita
  });
  if (!r.ok) throw new Error('Materiale non disponibile');
  const { signedURL } = await r.json();
  return `${base}/storage/v1${signedURL}`;
}

// GoHighLevel (Automato): variabili GHL_API_KEY e GHL_LOCATION_ID.
const GHL = 'https://services.leadconnectorhq.com';
async function ghl(metodo, percorso, corpo) {
  const r = await fetch(GHL + percorso, {
    method: metodo,
    headers: { Authorization: `Bearer ${process.env.GHL_API_KEY}`, Version: '2021-07-28', 'Content-Type': 'application/json' },
    body: corpo ? JSON.stringify(corpo) : undefined,
  });
  if (!r.ok) throw new Error(`GHL ${r.status}`);
  return r.json();
}

async function trovaContatto(email) {
  const q = new URLSearchParams({ locationId: process.env.GHL_LOCATION_ID, email });
  return (await ghl('GET', `/contacts/search/duplicate?${q}`)).contact;
}

// Tag dell'acquisto sulla scheda GHL (la crea se chi compra non c'è). In Automato i workflow partono da questi tag.
const TAG = { kit: 'kit-gennaio', bump: 'kit-bump', upgrade: 'kit-completo', ripiego: 'kit-18domande' };
// Prima il link personale ai materiali (campo «Link Kit gennaio»), poi i tag: così l'email del workflow trova già il link.
const CAMPO_LINK = 'AaaNR35rNejNdRUCpqqZ';
async function taggaAcquisto(a, base) {
  const email = (a.sess.customer_details?.email || '').trim().toLowerCase();
  if (!email) return;
  const tags = a.prodotti.map((p) => TAG[p]);
  const customFields = [{ id: CAMPO_LINK, field_value: `${base}/kit-benvenuto.html?s=${a.sess.id}` }];
  const c = await trovaContatto(email);
  if (c) {
    await ghl('PUT', `/contacts/${c.id}`, { customFields });
    await ghl('POST', `/contacts/${c.id}/tags`, { tags });
  } else {
    await ghl('POST', '/contacts/', { locationId: process.env.GHL_LOCATION_ID, email, firstName: a.sess.metadata?.nome || '', tags, customFields, source: 'Kit gennaio (Stripe)' });
  }
}

// Acquisto a Meta dalla API Conversions: arriva anche quando il browser blocca il pixel (restrizioni sui dati di Meta).
// Spento finché su Vercel manca META_CAPI_TOKEN. I pagamenti di prova di Stripe partono solo con META_TEST_EVENT_CODE
// (finiscono in «Testa gli eventi», non nelle statistiche). Ogni acquisto parte una volta sola: il segno resta sul pagamento Stripe.
const crypto = require('crypto');
const sha = (v) => (v ? crypto.createHash('sha256').update(String(v).trim().toLowerCase()).digest('hex') : undefined);
const cookie = (req, nome) => ((req.headers.cookie || '').match(new RegExp('(?:^|; )' + nome + '=([^;]+)')) || [])[1];
async function acquistoAMeta(a, req) {
  const token = process.env.META_CAPI_TOKEN, prova = process.env.META_TEST_EVENT_CODE;
  if (!token || (!a.sess.livemode && !prova)) return;
  const pi = a.sess.payment_intent, fatti = pi?.metadata || {};
  const eventi = [];
  const base = origine(req);
  const em = sha(a.sess.customer_details?.email), fn = sha((a.sess.metadata?.nome || '').split(' ')[0]);
  const utente = {
    em: em ? [em] : undefined, fn: fn ? [fn] : undefined,
    client_ip_address: (req.headers['x-forwarded-for'] || '').split(',')[0].trim() || undefined,
    client_user_agent: req.headers['user-agent'], fbp: cookie(req, '_fbp'), fbc: cookie(req, '_fbc'),
  };
  // event_id uguale a quello del pixel nel browser: se arrivano tutti e due, Meta ne conta uno
  if (!fatti.capi_kit) eventi.push(['capi_kit', { event_name: 'Purchase', event_id: 'kit-' + a.sess.id, event_time: a.sess.created,
    event_source_url: base + '/upgrade.html', custom_data: { value: a.sess.amount_total / 100, currency: 'EUR' } }]);
  for (const [p, segno, id] of [['upgrade', 'capi_up', 'up-'], ['ripiego', 'capi_rip', 'rip-']]) {
    if (a.prodotti.includes(p) && !fatti[segno]) eventi.push([segno, { event_name: 'Purchase', event_id: id + a.sess.id,
      event_time: Math.floor(Date.now() / 1000), event_source_url: base + '/kit-benvenuto.html', custom_data: { value: PRODOTTI[p].centesimi / 100, currency: 'EUR' } }]);
  }
  if (!eventi.length) return;
  const data = eventi.map(([, e]) => ({ ...e, action_source: 'website', user_data: utente }));
  const r = await fetch(`https://graph.facebook.com/v21.0/${process.env.META_PIXEL_ID || '1453532389593829'}/events?access_token=${encodeURIComponent(token)}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(prova ? { data, test_event_code: prova } : { data }),
  });
  if (!r.ok) throw new Error('Meta ' + r.status);
  await stripe('POST', `payment_intents/${pi.id}`, { metadata: Object.fromEntries(eventi.map(([k]) => [k, '1'])) });
}

const origine = (req) => `https://${req.headers['x-forwarded-host'] || req.headers.host}`;

module.exports = { acquistoAMeta, PRODOTTI, EXTRA, stripe, acquisto, segnaExtra, ghl, trovaContatto, taggaAcquisto, linkFirmato, origine, SESSIONE_VALIDA };
