// Aggiunta con un clic dopo il Kit: upgrade (Analisi 1:1, 147 €) o ripiego (39 €), addebitati sulla carta salvata nel pagamento del Kit.
// Se la banca chiede una conferma (3D Secure), apre un pagamento Stripe solo per l'aggiunta.
const { PRODOTTI, EXTRA, stripe, acquisto, segnaExtra, origine } = require('./_lib');

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ errore: 'Metodo non consentito' });
  const s = (req.body || {}).s;
  const p = (req.body || {}).p || 'upgrade';
  if (!EXTRA.includes(p)) return res.status(400).json({ errore: 'Prodotto non valido.' });
  let a;
  try { a = await acquisto(s); } catch (e) { a = null; }
  if (!a) return res.status(400).json({ errore: 'Acquisto del Kit non trovato.' });
  // l'Analisi 1:1 contiene già il manuale del ripiego
  if (a.prodotti.includes(p) || a.prodotti.includes('upgrade')) return res.status(200).json({ ok: true });
  const pi = a.sess.payment_intent;
  const base = origine(req);
  try {
    const nuovo = await stripe('POST', 'payment_intents', {
      amount: PRODOTTI[p].centesimi, currency: 'eur', customer: a.sess.customer, payment_method: pi.payment_method,
      off_session: 'true', confirm: 'true', description: PRODOTTI[p].nome,
      metadata: { funnel: 'gennaio', prodotto: p, sessione: s },
    }, `${p}-${s}`); // un solo addebito anche se il pulsante viene premuto due volte
    if (nuovo.status === 'succeeded') {
      try { await segnaExtra(pi.id, p, nuovo.id); } catch (e) { /* resta la ricerca di Stripe, con un minuto di ritardo */ }
      return res.status(200).json({ ok: true });
    }
  } catch (e) { /* carta che chiede conferma o rifiutata: si passa al pagamento normale */ }
  try {
    const sess = await stripe('POST', 'checkout/sessions', {
      mode: 'payment', locale: 'it', customer: a.sess.customer,
      line_items: { 0: { quantity: 1, price_data: { currency: 'eur', unit_amount: PRODOTTI[p].centesimi, product_data: { name: PRODOTTI[p].nome } } } },
      payment_intent_data: { metadata: { funnel: 'gennaio', prodotto: p, sessione: s } },
      success_url: `${base}/kit-benvenuto.html?s=${s}&u={CHECKOUT_SESSION_ID}`,
      cancel_url: `${base}/${p === 'upgrade' ? 'upgrade' : 'ripiego'}.html?s=${s}`,
    });
    res.status(200).json({ url: sess.url });
  } catch (e) {
    res.status(502).json({ errore: 'Non è stato possibile completare l\'aggiunta. Scrivici su WhatsApp.' });
  }
};
