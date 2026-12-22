// Tag dell'esperienza 3D su GHL (Automato): ogni passo importante mette il suo tag, così i workflow sanno chi ha fatto cosa.
// Il contatto si riconosce dall'id GHL ({{contact.id}} nei link delle email) oppure dall'email lasciata nel modulo dell'ufficio.
const { ghl, trovaContatto } = require('./_lib');

const PASSI = {
  optin: 'esperienza-3d',              // ha lasciato i dati nell'ufficio
  casa: 'esperienza-casa',             // è entrato nella seconda simulazione
  vendita: 'esperienza-vendita-chiusa', // ha chiuso la vendita con Marco
  video: 'esperienza-videoguida',      // ha avviato la video-guida sulla TV
  kit: 'esperienza-click-kit',         // ha cliccato per prendere il Kit
};
const pausa = (ms) => new Promise((r) => setTimeout(r, ms));

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ errore: 'Metodo non ammesso.' });
  const r = req.body || {};
  const tag = PASSI[r.passo];
  if (!tag) return res.status(400).json({ errore: 'Passo sconosciuto.' });
  const email = typeof r.email === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(r.email.trim()) && r.email.length <= 200 ? r.email.trim().toLowerCase() : '';
  const contatto = typeof r.contatto === 'string' && /^[A-Za-z0-9]{10,40}$/.test(r.contatto) ? r.contatto : '';
  if (!email && !contatto) return res.status(400).json({ errore: 'Manca il contatto.' });
  try {
    let id = null;
    if (contatto) { try { id = (await ghl('GET', `/contacts/${contatto}`)).contact?.id || null; } catch (e) { id = null; } }
    // all'iscrizione il webhook della landing sta ancora creando il contatto: lo aspettiamo un attimo prima di crearlo noi
    for (let i = 0; !id && email && i < 3; i++) { const c = await trovaContatto(email); if (c) id = c.id; else if (r.passo === 'optin') await pausa(1500); else break; }
    if (!id && email && r.passo === 'optin') {
      const nome = typeof r.nome === 'string' ? r.nome.trim().slice(0, 80) : '';
      await ghl('POST', '/contacts/', { locationId: process.env.GHL_LOCATION_ID, email, firstName: nome, tags: [tag], source: 'Esperienza 3D' });
      return res.status(200).json({ ok: true, creato: true });
    }
    if (!id) return res.status(404).json({ errore: 'Contatto non trovato.' });
    await ghl('POST', `/contacts/${id}/tags`, { tags: [tag] });
    return res.status(200).json({ ok: true });
  } catch (e) {
    return res.status(502).json({ errore: 'Automato non risponde.' });
  }
};
