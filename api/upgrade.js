// Upsell con un clic: addebita 97 € sulla carta salvata nel pagamento del Kit.
// Se la banca chiede una conferma (3D Secure), apre un pagamento Stripe solo per l'upgrade.
const { PRODOTTI, stripe, acquisto, segnaUpgrade, origine } = require('./_lib');

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ errore: 'Metodo non consentito' });
  const s = (req.body || {}).s;
  let a;
  try { a = await acquisto(s); } catch (e) { a = null; }
  if (!a) return res.status(400).json({ errore: 'Acquisto del Kit non trovato.' });
  if (a.prodotti.includes('upgrade')) return res.status(200).json({ ok: true });
  const pi = a.sess.payment_intent;
  const base = origine(req);
  try {
    const nuovo = await stripe('POST', 'payment_intents', {
      amount: PRODOTTI.upgrade.centesimi, currency: 'eur', customer: a.sess.customer, payment_method: pi.payment_method,
      off_session: 'true', confirm: 'true', description: PRODOTTI.upgrade.nome,
      metadata: { funnel: 'gennaio', prodotto: 'upgrade', sessione: s },
    }, `upgrade-${s}`); // un solo addebito anche se il pulsante viene premuto due volte
    if (nuovo.status === 'succeeded') {
      try { await segnaUpgrade(pi.id, nuovo.id); } catch (e) { /* resta la ricerca di Stripe, con un minuto di ritardo */ }
      return res.status(200).json({ ok: true });
    }
  } catch (e) { /* carta che chiede conferma o rifiutata: si passa al pagamento normale */ }
  try {
    const sess = await stripe('POST', 'checkout/sessions', {
      mode: 'payment', locale: 'it', customer: a.sess.customer,
      line_items: { 0: { quantity: 1, price_data: { currency: 'eur', unit_amount: PRODOTTI.upgrade.centesimi, product_data: { name: PRODOTTI.upgrade.nome } } } },
      payment_intent_data: { metadata: { funnel: 'gennaio', prodotto: 'upgrade', sessione: s } },
      success_url: `${base}/kit-benvenuto.html?s=${s}&u={CHECKOUT_SESSION_ID}`,
      cancel_url: `${base}/upgrade.html?s=${s}`,
    });
    res.status(200).json({ url: sess.url });
  } catch (e) {
    res.status(502).json({ errore: 'Non è stato possibile completare l\'aggiunta. Scrivici su WhatsApp.' });
  }
};
