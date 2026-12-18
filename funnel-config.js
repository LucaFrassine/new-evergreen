// Collegamenti dello step 3. Si compilano quando in GoHighLevel (Automato) esistono il modulo d'ordine e l'upsell.
// Finché un collegamento è vuoto, il pulsante resta fermo sulla pagina.
window.FUNNEL = {
  checkoutKit: '',        // modulo d'ordine GHL: Kit Seconda Entrata 47 € + aggiunta al carrello 27 €
  upgradeSi: '',          // upsell con un clic GHL: Kit Completo 97 €
  calendarioAnalisi: '',  // calendario GHL dell'Analisi 1:1 (45 minuti, massimo 15 a settimana)
  candidatura: 'thankyou.html#candidatura', // per ora: il questionario e il calendario che esistono già
  webhookSondaggio: ''    // webhook GHL per le 2 domande in cima alla pagina del video
};
document.addEventListener('DOMContentLoaded', function () {
  document.querySelectorAll('[data-link]').forEach(function (a) {
    var url = window.FUNNEL[a.getAttribute('data-link')];
    if (url) a.href = url;
    else a.addEventListener('click', function (e) { e.preventDefault(); });
  });
});
