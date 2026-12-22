// Pagina del piano (piano.html?c=<id contatto GHL>): restituisce il piano salvato dal quiz nei campi «Quiz …».
// Solo per contatti con il tag optin-quiz. Variabili su Vercel: GHL_API_KEY, GHL_LOCATION_ID.
const { ghl } = require('./_lib');
const { CAMPI } = require('./quiz');

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const id = (req.query && req.query.c) || '';
  if (!/^[A-Za-z0-9]{10,40}$/.test(id)) return res.status(400).json({ errore: 'Link non valido.' });
  try {
    const c = (await ghl('GET', `/contacts/${id}`)).contact;
    if (!c || !(c.tags || []).includes('optin-quiz')) return res.status(404).json({ errore: 'Piano non trovato.' });
    const val = Object.fromEntries((c.customFields || []).map((f) => [f.id, f.value]));
    const piano = { nome: c.firstName || '' };
    for (const [k, idCampo] of Object.entries(CAMPI)) piano[k] = val[idCampo] || '';
    res.status(200).json(piano);
  } catch (e) {
    res.status(404).json({ errore: 'Piano non trovato.' });
  }
};
