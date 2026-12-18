// Crea il pagamento Stripe del Kit (47 €) con l'eventuale aggiunta al carrello (27 €).
// La carta viene salvata (setup_future_usage) per permettere l'upsell con un clic nella pagina dopo.
const { PRODOTTI, stripe, origine } = require('./_lib');

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ errore: 'Metodo non consentito' });
  const { bump, nome, email, consenso } = req.body || {};
  if (consenso !== true) return res.status(400).json({ errore: 'Serve il consenso per ricevere subito i contenuti digitali.' });
  const mail = typeof email === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ? email.trim() : undefined;
  const prodotti = bump === true ? ['kit', 'bump'] : ['kit'];
  const righe = {};
  prodotti.forEach((p, i) => {
    righe[i] = { quantity: 1, price_data: { currency: 'eur', unit_amount: PRODOTTI[p].centesimi, product_data: { name: PRODOTTI[p].nome } } };
  });
  const base = origine(req);
  try {
    const sess = await stripe('POST', 'checkout/sessions', {
      mode: 'payment', locale: 'it', customer_creation: 'always', customer_email: mail,
      line_items: righe,
      payment_intent_data: { setup_future_usage: 'off_session', metadata: { funnel: 'gennaio', prodotti: prodotti.join(',') } },
      metadata: { funnel: 'gennaio', prodotti: prodotti.join(','), nome: String(nome || '').slice(0, 100), consenso_recesso: 'si' },
      // Stripe aggiunge da solo la frase sui «pagamenti futuri» perché la carta resta salvata: spieghiamo subito cosa vuol dire
      custom_text: { submit: { message: 'Pagamento unico, nessun abbonamento. La carta resta salvata solo per il Kit Completo che puoi aggiungere tu, con un clic, nella pagina dopo: senza il tuo clic non parte nessun altro addebito.' } },
      success_url: `${base}/upgrade.html?s={CHECKOUT_SESSION_ID}`,
      cancel_url: `${base}/checkout.html`,
    });
    res.status(200).json({ url: sess.url });
  } catch (e) {
    res.status(502).json({ errore: 'Pagamento non disponibile in questo momento. Riprova tra poco o scrivici su WhatsApp.' });
  }
};
