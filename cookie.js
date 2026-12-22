// Consenso cookie: il pixel di Meta parte SOLO dopo «Accetta» (cookie di marketing, serve il consenso preventivo).
// La scelta resta in localStorage «cookie_consent» (la stessa chiave del banner della landing). Pagine: quiz.html, piano.html.
(function () {
  var PIXEL = '1453532389593829';
  function caricaPixel () {
    if (window.fbq) return;
    !function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};
    if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;
    s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');
    fbq('init', PIXEL); fbq('track', 'PageView');
  }
  var scelta = localStorage.getItem('cookie_consent');
  if (scelta === 'accepted') return caricaPixel();
  if (scelta === 'rejected') return;
  var css = document.createElement('style');
  css.textContent = '.ck{position:fixed;left:0;right:0;bottom:0;z-index:9999;background:#fff;border-top:3px solid var(--red,#c8102e);box-shadow:0 -4px 24px rgba(0,0,0,.15);padding:14px 16px;display:flex;flex-wrap:wrap;gap:10px 14px;align-items:center;font-size:14px;line-height:1.45}'
    + '.ck p{flex:1 1 320px;margin:0;color:#3d4048}.ck a{color:inherit}.ck div{display:flex;gap:8px}'
    + '.ck button{font:inherit;font-weight:600;border-radius:8px;padding:10px 16px;cursor:pointer;border:1.5px solid #1a1a1a;background:#fff;color:#1a1a1a}.ck button.si{background:#1a1a1a;color:#fff}';
  document.head.appendChild(css);
  var b = document.createElement('div');
  b.className = 'ck'; b.setAttribute('role', 'dialog'); b.setAttribute('aria-label', 'Consenso cookie');
  b.innerHTML = '<p><b>Cookie.</b> Usiamo i cookie tecnici per far funzionare la pagina. Con il tuo consenso usiamo anche il pixel di Meta, per misurare le inserzioni e mostrarti contenuti pertinenti. '
    + '<a href="https://docs.google.com/document/d/1LqYkz9saGNPjY5Xi_R4_JUgPIa0f58wKjiAPFfpzNrc/edit" target="_blank" rel="noopener">Cookie Policy</a> · '
    + '<a href="https://docs.google.com/document/d/1YSi7Bkkm6seKDexQgJScU1cCEy6tEpZIyARKbVbBBV4/edit" target="_blank" rel="noopener">Privacy Policy</a></p>'
    + '<div><button type="button" class="no">Solo necessari</button><button type="button" class="si">Accetta</button></div>';
  function chiudi (v) { localStorage.setItem('cookie_consent', v); b.remove(); if (v === 'accepted') caricaPixel(); }
  b.querySelector('.si').onclick = function () { chiudi('accepted'); };
  b.querySelector('.no').onclick = function () { chiudi('rejected'); };
  (document.body ? Promise.resolve() : new Promise(function (r) { document.addEventListener('DOMContentLoaded', r); })).then(function () { document.body.appendChild(b); });
})();
