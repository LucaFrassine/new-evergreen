// Collegamenti dello step 3. Il pagamento è su Stripe (funzioni in /api); qui restano solo i collegamenti esterni.
// Finché un collegamento è vuoto, il pulsante resta fermo sulla pagina.
window.FUNNEL = {
  checkoutKit: 'checkout.html', // modulo d'ordine: Kit 47 € + aggiunta al carrello 27 €, poi Stripe
  calendarioAnalisi: '',  // calendario GHL dell'Analisi 1:1 (45 minuti, massimo 15 a settimana)
  candidatura: 'thankyou.html#candidatura', // per ora: il questionario e il calendario che esistono già
  webhookSondaggio: ''    // webhook GHL per le 2 domande di domande.html (campi: email, name, phone, lavoro, tempo)
};
document.addEventListener('DOMContentLoaded', function () {
  document.querySelectorAll('[data-link]').forEach(function (a) {
    var url = window.FUNNEL[a.getAttribute('data-link')];
    if (url) a.href = url;
    else a.addEventListener('click', function (e) { e.preventDefault(); });
  });
});
