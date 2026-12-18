// Le 2 domande di domande.html: scrive le risposte sulla scheda del contatto in GHL (Automato), cercata per email.
// Aggiorna solo contatti che esistono già (creati dall'iscrizione), non ne crea di nuovi.
// Variabili d'ambiente su Vercel: GHL_API_KEY, GHL_LOCATION_ID.
const GHL = 'https://services.leadconnectorhq.com';
const CAMPI = { lavoro: 'KlotPlNEfr6g1XcyLkvc', tempo: 'MLXOmu4M6Pq7yhk9jYMH' }; // «Lavoro gennaio», «Tempo sera gennaio»
const RISPOSTE = {
  lavoro: ['Sì, dipendente a tempo pieno', 'Sì, part-time', 'Sono autonomo', 'Al momento no'],
  tempo: ['Meno di 1 ora', '1-2 ore', 'Più di 2 ore'],
};
const attendi = (ms) => new Promise((r) => setTimeout(r, ms));

async function ghl(metodo, percorso, corpo) {
  const r = await fetch(GHL + percorso, {
    method: metodo,
    headers: { Authorization: `Bearer ${process.env.GHL_API_KEY}`, Version: '2021-07-28', 'Content-Type': 'application/json' },
    body: corpo ? JSON.stringify(corpo) : undefined,
  });
  if (!r.ok) throw new Error(`GHL ${r.status}`);
  return r.json();
}

async function trovaContatto(email) {
  const q = new URLSearchParams({ locationId: process.env.GHL_LOCATION_ID, email });
  return (await ghl('GET', `/contacts/search/duplicate?${q}`)).contact;
}

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ errore: 'Metodo non ammesso.' });
  const { email, lavoro, tempo } = req.body || {};
  if (typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 200
      || !RISPOSTE.lavoro.includes(lavoro) || !RISPOSTE.tempo.includes(tempo)) {
    return res.status(400).json({ errore: 'Risposte non valide.' });
  }
  try {
    // il contatto lo crea il webhook dell'iscrizione pochi secondi prima: se non c'è ancora, riprova una volta
    let c = await trovaContatto(email.trim().toLowerCase());
    if (!c) { await attendi(2500); c = await trovaContatto(email.trim().toLowerCase()); }
    if (!c) return res.status(404).json({ errore: 'Contatto non trovato.' });
    await ghl('PUT', `/contacts/${c.id}`, { customFields: [{ id: CAMPI.lavoro, field_value: lavoro }, { id: CAMPI.tempo, field_value: tempo }] });
    res.status(200).json({ ok: true });
  } catch (e) {
    res.status(502).json({ errore: 'Risposte non salvate.' });
  }
};
