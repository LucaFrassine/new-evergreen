// Funnel quiz: crea o aggiorna il contatto in GHL (Automato) con il piano nei campi «Quiz …» e i tag optin-quiz + quiz-<esito>.
// L'email con il piano e l'avviso a Luca li manda il workflow «Quiz – Piano Seconda Entrata», che parte dal tag optin-quiz.
// Variabili su Vercel: GHL_API_KEY, GHL_LOCATION_ID.
const { ghl, trovaContatto } = require('./_lib');

const CAMPI = {
  blocco: 's3qyQuPJCnUZOCCvnS0n', profilo: '1v06WXDYiH0sWaLhOgCt', profiloTesto: 'YmQQpMPseLxTPujNF440',
  fase1: 'S01PYFNt0rRPDjm9jqnY', fase2: 'fCTwgCiL86dM9TsSf4NJ', fase3: 'LI3Vu17GiGVbGep2K1N0',
  passo: 'M5tNaYn880vOb7wQnTrv', link: 'zf6ObM0hBSdkJ9aI2yp7', bottone: 'MXMja6YuE8lVm1fLBAO2',
  esito: 'k4pu9QWynnW1hFlLZKAE', risposte: 'tmCnXYmaz5SEof9oIZ2B',
};
// Il prossimo passo lo decide il server dall'esito: link e testi non arrivano dal browser.
const PASSI = {
  chiamata: ['Il tuo profilo è adatto per guardare il piano insieme. Ti scrivo io su WhatsApp dal 348 259 6299: salvalo, così vedi il messaggio. Se preferisci, scegli tu l\'orario: sono 20 minuti, guardiamo il tuo blocco n. 1 e la fase 1, e ti dico onestamente se il percorso fa per te.',
    'https://go.automatoai.it/widget/booking/jKxXkAFXjEx4s6r3wTm2', 'Scegli l\'orario della chiamata'],
  kit: ['Il primo passo del tuo piano è il Kit Seconda Entrata: il manuale «Da Zero a Venditore» e lo script per la prima telefonata. Richiede un investimento di 47 €, pagamento unico, e lo usi già nella fase 1.',
    'https://evergreen.lucafrassine.com/checkout.html', 'Prendi il Kit · 47 €'],
  gratis: ['Comincia dalla fase 1 questa settimana: il piano basta per partire. Quando vorrai una guida, la strada c\'è. Intanto guarda la storia di Manuel, dipendente su turni con due bambini.',
    'https://youtu.be/MEFPuR38Dkc', 'Guarda cosa dice Manuel'],
};
const testo = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
// Etichette delle domande del quiz, nell'ordine in cui le vede la persona: servono per il riassunto nelle note.
const DOMANDE = [['blocco', 'Cosa pensa che lo blocchi'], ['lavoro', 'Lavoro'], ['ore', 'Ore libere a settimana'],
  ['esperienza', 'Ha mai venduto'], ['telefono', 'Chiamare uno sconosciuto'], ['obiettivo', 'Obiettivo a 12 mesi'],
  ['adesso', 'Perché adesso'], ['adesso_parole', 'Con parole sue'], ['quando', 'Quando partirebbe'], ['partenza', 'Come vuole partire']];
const ESITI = { chiamata: 'CHIAMATA (parte presto, almeno 5 ore, vuole qualcuno che lo segua)', kit: 'KIT 47 €', gratis: 'PIANO GRATIS (vuole partire da solo)' };
const BASE = 'https://evergreen.lucafrassine.com';

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ errore: 'Metodo non ammesso.' });
  const b = req.body || {};
  const email = testo(b.email, 200).toLowerCase(), nome = testo(b.nome, 40);
  const tel = testo(b.whatsapp, 20).replace(/[^\d+]/g, '');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !nome || !/^(\+?39)?3\d{8,9}$/.test(tel) || !PASSI[b.esito]) {
    return res.status(400).json({ errore: 'Dati non validi.' });
  }
  const phone = tel.startsWith('+') ? tel : '+39' + tel.replace(/^39(?=3\d{8,9}$)/, '');
  const [passo, link, bottone] = PASSI[b.esito];
  const valori = {
    blocco: testo(b.blocco, 1000), profilo: testo(b.profilo, 60), profiloTesto: testo(b.profiloTesto, 500),
    fase1: testo(b.fase1, 500), fase2: testo(b.fase2, 500), fase3: testo(b.fase3, 500),
    passo, link, bottone, esito: b.esito, risposte: '',
  };
  const r = b.risposte && typeof b.risposte === 'object' ? b.risposte : {};
  const righe = DOMANDE.filter(([k]) => testo(r[k], 300)).map(([k, l]) => `• ${l}: ${testo(r[k], 300)}`);
  valori.risposte = righe.join('\n').slice(0, 2000);
  const customFields = Object.entries(valori).map(([k, v]) => ({ id: CAMPI[k], field_value: v }));
  const tags = ['optin-quiz', 'quiz-' + b.esito];
  try {
    const c = await trovaContatto(email);
    let id = c && c.id;
    if (c) {
      // prima i campi, poi i tag: così l'email del workflow trova già il piano
      // il telefono solo se manca: un numero già su un altro contatto farebbe fallire l'aggiornamento
      await ghl('PUT', `/contacts/${c.id}`, c.phone ? { customFields } : { phone, customFields });
      await ghl('POST', `/contacts/${c.id}/tags`, { tags });
    } else {
      const nuovo = { locationId: process.env.GHL_LOCATION_ID, email, firstName: nome, phone, tags, customFields, source: 'Funnel quiz' };
      // un numero già usato da un altro contatto fa rifiutare la creazione: si riprova senza, per non perdere il contatto
      const creato = await ghl('POST', '/contacts/', nuovo).catch(() => ghl('POST', '/contacts/', { ...nuovo, phone: undefined }));
      id = creato.contact && creato.contact.id;
    }
    // Riassunto schematico nelle note del contatto, per la chiamata di Luca
    if (id) {
      const nota = ['📋 RIASSUNTO QUIZ', `Esito: ${ESITI[b.esito]}`, `Profilo: ${valori.profilo}`, '',
        'BLOCCO', valori.blocco, '', 'RISPOSTE', ...righe, '',
        'CONTATTI', `WhatsApp: ${phone}`, `Email: ${email}`, '', `Piano: ${BASE}/piano.html?c=${id}`].join('\n');
      await ghl('POST', `/contacts/${id}/notes`, { body: nota }).catch(() => {}); // la nota non deve bloccare il piano
    }
    res.status(200).json({ ok: true });
  } catch (e) {
    res.status(502).json({ errore: 'Piano non salvato.' });
  }
};
module.exports.CAMPI = CAMPI;
