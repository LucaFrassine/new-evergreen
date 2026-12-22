// Consegna: dato l'acquisto (id della sessione Stripe), restituisce i link per scaricare i materiali comprati.
const { PRODOTTI, acquisto, linkFirmato, taggaAcquisto, acquistoAMeta, origine } = require('./_lib');

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  let a;
  try { a = await acquisto(req.query.s, req.query.u); } catch (e) { a = null; }
  if (!a) return res.status(404).json({ errore: 'Acquisto non trovato.' });
  // shortcut: i tag partono quando chi compra apre la pagina dopo il pagamento (succede sempre, Stripe ci riporta lì); se serve certezza totale, webhook di Stripe
  try { await taggaAcquisto(a, origine(req)); } catch (e) { /* la consegna dei materiali non deve fermarsi per GHL */ }
  try { await acquistoAMeta(a, req); } catch (e) { console.error('Purchase a Meta non inviato:', e.message); }
  try {
    const file = [];
    for (const p of a.prodotti) for (const [nome, percorso] of PRODOTTI[p].file) file.push({ nome, url: await linkFirmato(percorso) });
    res.status(200).json({
      nome: a.sess.metadata.nome || '', email: a.sess.customer_details?.email || '',
      prodotti: a.prodotti, totaleKit: a.sess.amount_total / 100, completo: a.prodotti.includes('upgrade'), ripiego: a.prodotti.includes('ripiego'), file,
    });
  } catch (e) {
    res.status(502).json({ errore: 'Materiali momentaneamente non disponibili. Scrivici su WhatsApp.' });
  }
};
