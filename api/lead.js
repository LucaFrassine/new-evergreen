// Evento Lead a Meta dall'API Conversions, quando qualcuno lascia i dati (landing, esperienza 3D).
// Il contatto in Automato lo crea il webhook del workflow «Gennaio – Iscrizione dalla landing»; qui parte solo l'evento.
// Variabili su Vercel: META_CAPI_TOKEN (senza, non fa nulla), META_TEST_EVENT_CODE (facoltativa, eventi di prova).
const crypto = require('crypto');
const sha = (v) => (v ? crypto.createHash('sha256').update(String(v).trim().toLowerCase()).digest('hex') : undefined);
const solo = (v) => (typeof v === 'string' && v.length < 300 ? v : '');

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ errore: 'Metodo non ammesso.' });
  const b = req.body || {}, email = solo(b.email).trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ errore: 'Email non valida.' });
  const token = process.env.META_CAPI_TOKEN, prova = process.env.META_TEST_EVENT_CODE;
  if (!token) return res.status(200).json({ ok: false });
  const tel = solo(b.phone).replace(/\D/g, '');
  const url = solo(b.landingUrl) || `https://${req.headers['x-forwarded-host'] || req.headers.host}/`;
  const evento = {
    event_name: 'Lead', event_time: Math.floor(Date.now() / 1000), action_source: 'website',
    // stesso id per la stessa email nella stessa ora: un doppio invio non conta due Lead
    event_id: 'lead-' + sha(email + Math.floor(Date.now() / 3600000)).slice(0, 24),
    event_source_url: url,
    user_data: {
      em: [sha(email)], ph: tel ? [sha(tel)] : undefined,
      fn: solo(b.firstName) ? [sha(b.firstName)] : undefined, ln: solo(b.lastName) ? [sha(b.lastName)] : undefined,
      client_ip_address: (req.headers['x-forwarded-for'] || '').split(',')[0].trim() || undefined,
      client_user_agent: req.headers['user-agent'], fbp: solo(b.fbp) || undefined, fbc: solo(b.fbc) || undefined,
    },
  };
  try {
    const r = await fetch(`https://graph.facebook.com/v21.0/${process.env.META_PIXEL_ID || '1453532389593829'}/events?access_token=${encodeURIComponent(token)}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(prova ? { data: [evento], test_event_code: prova } : { data: [evento] }),
    });
    res.status(r.ok ? 200 : 502).json({ ok: r.ok });
  } catch (e) {
    res.status(502).json({ ok: false });
  }
};
