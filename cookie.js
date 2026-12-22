// Pixel di Meta e banner cookie, uguali su tutti i funnel (decisione di Luca del 22/12/2026):
// il pixel parte subito, senza aspettare la scelta; il banner è piccolo in un angolo e non copre la lettura.
// «Rifiuta» ferma il pixel da quel momento in poi (fbq consent revoke), anche nelle pagine dopo.
// La scelta resta in localStorage «cookie_consent». Le pagine con il pixel già nel codice non lo caricano due volte.
(function () {
  var PIXEL = '1453532389593829';
  if (!window.fbq) {
    !function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};
    if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;
    s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');
    if (localStorage.getItem('cookie_consent') === 'rejected') fbq('consent', 'revoke');
    fbq('init', PIXEL); fbq('track', 'PageView');
  } else if (localStorage.getItem('cookie_consent') === 'rejected') {
    fbq('consent', 'revoke');
  }
  if (localStorage.getItem('cookie_consent')) return;
  var css = document.createElement('style');
  css.textContent = '.ck{position:fixed;left:10px;bottom:10px;z-index:9999;max-width:330px;background:#fff;border:1px solid #e3e5e8;border-radius:10px;box-shadow:0 4px 18px rgba(0,0,0,.12);padding:8px 10px;display:flex;gap:8px;align-items:center;font-size:11.5px;line-height:1.35;color:#555}'
    + '.ck a{color:inherit}.ck button{font:inherit;font-weight:600;border-radius:6px;padding:5px 9px;cursor:pointer;border:1px solid #1a1a1a;background:#fff;color:#1a1a1a;white-space:nowrap}';
  document.head.appendChild(css);
  var b = document.createElement('div');
  b.className = 'ck'; b.setAttribute('role', 'dialog'); b.setAttribute('aria-label', 'Cookie');
  b.innerHTML = '<span>Usiamo i cookie di Meta per misurare le inserzioni. <a href="https://docs.google.com/document/d/1LqYkz9saGNPjY5Xi_R4_JUgPIa0f58wKjiAPFfpzNrc/edit" target="_blank" rel="noopener">Info</a></span>'
    + '<button type="button" class="no">Rifiuta</button><button type="button" class="si">Accetta</button>';
  function chiudi (v) { localStorage.setItem('cookie_consent', v); b.remove(); if (v === 'rejected') fbq('consent', 'revoke'); }
  b.querySelector('.si').onclick = function () { chiudi('accepted'); };
  b.querySelector('.no').onclick = function () { chiudi('rejected'); };
  (document.body ? Promise.resolve() : new Promise(function (r) { document.addEventListener('DOMContentLoaded', r); })).then(function () { document.body.appendChild(b); });
})();
