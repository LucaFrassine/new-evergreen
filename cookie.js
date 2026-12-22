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
  // piccolo e in un angolo: non copre la pagina (richiesta di Luca); i due pulsanti hanno lo stesso peso, come chiede il Garante
  css.textContent = '.ck{position:fixed;left:10px;bottom:10px;z-index:9999;max-width:330px;background:#fff;border:1px solid #e3e5e8;border-radius:10px;box-shadow:0 4px 18px rgba(0,0,0,.12);padding:8px 10px;display:flex;gap:8px;align-items:center;font-size:11.5px;line-height:1.35;color:#555}'
    + '.ck a{color:inherit}.ck button{font:inherit;font-weight:600;border-radius:6px;padding:5px 9px;cursor:pointer;border:1px solid #1a1a1a;background:#fff;color:#1a1a1a;white-space:nowrap}';
  document.head.appendChild(css);
  var b = document.createElement('div');
  b.className = 'ck'; b.setAttribute('role', 'dialog'); b.setAttribute('aria-label', 'Consenso cookie');
  b.innerHTML = '<span>Cookie di Meta solo se accetti. <a href="https://docs.google.com/document/d/1LqYkz9saGNPjY5Xi_R4_JUgPIa0f58wKjiAPFfpzNrc/edit" target="_blank" rel="noopener">Info</a></span>'
    + '<button type="button" class="no">Rifiuta</button><button type="button" class="si">Accetta</button>';
  function chiudi (v) { localStorage.setItem('cookie_consent', v); b.remove(); if (v === 'accepted') caricaPixel(); }
  b.querySelector('.si').onclick = function () { chiudi('accepted'); };
  b.querySelector('.no').onclick = function () { chiudi('rejected'); };
  (document.body ? Promise.resolve() : new Promise(function (r) { document.addEventListener('DOMContentLoaded', r); })).then(function () { document.body.appendChild(b); });
})();
