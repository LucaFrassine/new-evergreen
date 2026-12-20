// Candidatura per la chiamata con Luca: decide qui (non nel browser) chi vede il calendario.
// Esclusi: meno di 5 ore a settimana, «sto solo guardando», no all'investimento. Il partner è consigliato, non obbligatorio.
// Su GHL: contatto (creato se manca), tag candidatura-ok / candidatura-partner / candidatura-no e una nota con tutte le risposte.
const { ghl, trovaContatto } = require('./_lib');

const SCELTE = {
  lavoro: ['Lavoro come dipendente', 'Lavoro in proprio / partita IVA', 'Sono senza lavoro e cerco', 'Studio', 'Sono in pensione'],
  ore: ['Meno di 5 ore', '5-10 ore', 'Più di 10 ore'],
  quando: ['Appena possibile, entro un mese', 'Entro 2-3 mesi', 'Sto solo guardando, per ora'],
  vendita: ['No, mai', 'Sì, nel lavoro che faccio', 'Sì, al telefono o da remoto'],
  investimento: ['Sì', 'Sì, ma solo a rate', 'No, oggi non posso investire questa cifra'],
  decide: ['Decido io', 'Ne parlo con il mio partner o la mia famiglia'],
  kit: ['Sì', 'No'],
};
const TESTI = { perche: 20, novanta: 20 }; // una frase vera basta: il filtro lo fanno ore, tempi e investimento

function esito(r) {
  const motivi = [];
  if (r.ore === 'Meno di 5 ore') motivi.push('tempo');
  if (r.quando === 'Sto solo guardando, per ora') motivi.push('quando');
  if (r.investimento.startsWith('No')) motivi.push('investimento');
  if (motivi.length) return { esito: 'no', motivi };
  return { esito: r.decide === 'Decido io' ? 'ok' : 'partner', motivi };
}

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ errore: 'Metodo non ammesso.' });
  const r = req.body || {};
  // chi arriva dall'email ha già lasciato i dati: basta l'id del contatto GHL ({{contact.id}} nel link)
  let noto = null;
  if (typeof r.contatto === 'string' && /^[A-Za-z0-9]{10,40}$/.test(r.contatto)) {
    try { noto = (await ghl('GET', `/contacts/${r.contatto}`)).contact || null; } catch (e) { noto = null; }
    if (!noto) return res.status(404).json({ errore: 'Contatto non trovato.' });
  }
  const email = noto ? (noto.email || '') : typeof r.email === 'string' ? r.email.trim().toLowerCase() : '';
  const tel = noto ? (noto.phone || '') : typeof r.telefono === 'string' ? r.telefono.replace(/[\s.-]/g, '') : '';
  const nome = noto ? 'contatto' : typeof r.nome === 'string' ? r.nome.trim().slice(0, 80) : '';
  const valido = (noto || (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 200 && /^\+?\d{8,15}$/.test(tel) && nome.length >= 2))
    && Object.entries(SCELTE).every(([k, v]) => v.includes(r[k]))
    && Object.entries(TESTI).every(([k, min]) => typeof r[k] === 'string' && r[k].trim().length >= min && r[k].length <= 1500)
    && r.impegno === true;
  if (!valido) return res.status(400).json({ errore: 'Risposte non valide o incomplete.' });
  const e = esito(r);
  const tag = { ok: ['candidatura-ok'], partner: ['candidatura-ok', 'candidatura-partner'], no: ['candidatura-no'] }[e.esito];
  const nota = [`Candidatura gennaio: ${e.esito.toUpperCase()}${e.motivi.length ? ' (' + e.motivi.join(', ') + ')' : ''}`,
    `Lavoro: ${r.lavoro}`, `Ore a settimana: ${r.ore}`, `Quando iniziare: ${r.quando}`, `Ha già venduto: ${r.vendita}`,
    `Investimento 1.497 €: ${r.investimento}`, `Chi decide: ${r.decide}`, `Ha il Kit: ${r.kit}`,
    `Perché adesso: ${r.perche.trim()}`, `Fra 90 giorni: ${r.novanta.trim()}`].join('\n');
  try {
    let c = noto || await trovaContatto(email);
    if (!c) {
      const [firstName, ...resto] = nome.split(' ');
      c = (await ghl('POST', '/contacts/', { locationId: process.env.GHL_LOCATION_ID, email, phone: tel, firstName, lastName: resto.join(' '), source: 'Candidatura gennaio' })).contact;
    } else if (!c.phone && tel) await ghl('PUT', `/contacts/${c.id}`, { phone: tel });
    // chi si ricandida tiene solo l'esito nuovo
    const vecchi = ['candidatura-ok', 'candidatura-partner', 'candidatura-no'].filter((t) => !tag.includes(t) && (c.tags || []).includes(t));
    if (vecchi.length) await ghl('DELETE', `/contacts/${c.id}/tags`, { tags: vecchi });
    await ghl('POST', `/contacts/${c.id}/tags`, { tags: tag });
    await ghl('POST', `/contacts/${c.id}/notes`, { body: nota });
  } catch (err) { /* la persona vede comunque il suo esito: la candidatura non deve fermarsi per GHL */ console.error('Candidatura non salvata in GHL:', err.message); }
  res.status(200).json(e);
};
module.exports.esito = esito;
