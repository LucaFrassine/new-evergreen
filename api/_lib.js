// Funzioni comuni del pagamento con Stripe e della consegna dei materiali (Vendora, Supabase).
// Variabili d'ambiente su Vercel: STRIPE_SECRET_KEY, SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY.

const PRODOTTI = {
  kit:     { nome: 'Kit Seconda Entrata', centesimi: 4700,
             file: [['Manuale «Da Zero a Venditore»', '1787748979099_1782483246316_Manuale_Formativo_Vendita_LucaFrassine.pdf'],
                    ['Script del Primo Approccio', '1788764417494_Script_Primo_Approccio_Vendora.pdf']] },
  bump:    { nome: 'Script delle chiamate (a freddo e calda)', centesimi: 2700,
             file: [['Script della Chiamata a Freddo', '1788764414479_Script_Chiamata_Fredda_Vendora.pdf'],
                    ['Script della Chiamata Calda', '1788764416896_Script_Chiamata_Calda_Vendora.pdf']] },
  upgrade: { nome: 'Kit Completo (con Analisi 1:1)', centesimi: 9700,
             file: [['Manuale «18 Domande 1 Chiusura»', '1787748882951_1779444891765_18_Domande_1_Chiusura_.pdf'],
                    ['Workbook 18 Domande (Excel)', '1787748787986_1779444828847_18_Domande_1_Chiusura_WORKBOOK.xlsx'],
                    ['Script della Qualifica', '1788764418196_Script_Qualifica_Vendora.pdf']] },
};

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

// Sessione di checkout pagata, con i prodotti comprati (kit, bump e, se c'è, l'upgrade pagato dopo).
async function acquisto(s) {
  if (!SESSIONE_VALIDA.test(s || '')) return null;
  const sess = await stripe('GET', `checkout/sessions/${s}`, { expand: ['payment_intent'] });
  if (sess.payment_status !== 'paid' || sess.metadata?.funnel !== 'gennaio') return null;
  const prodotti = (sess.metadata.prodotti || 'kit').split(',');
  const up = await stripe('GET', 'payment_intents/search', { query: `metadata['sessione']:'${s}' AND status:'succeeded'` });
  if (up.data.length) prodotti.push('upgrade');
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

const origine = (req) => `https://${req.headers['x-forwarded-host'] || req.headers.host}`;

module.exports = { PRODOTTI, stripe, acquisto, linkFirmato, origine, SESSIONE_VALIDA };
