// Prototipo «esperienza»: logica comune alle versioni 2D e 3D (voce, sottotitoli, oggetti trovati, finale).
// Ogni scena chiama Gioco.tocca('telefono' | 'computer' | 'lavagna' | 'tazza' | 'cassetto').
(function () {
  var RIGHE = {
    '01-benvenuto': 'Ciao! Sono Luca. Sono le otto di sera: il lavoro vero è finito. Qui comincia il secondo. Entra pure, e tocca quello che vuoi.',
    '02-telefono': 'Questo è il telefono. Il mio secondo lavoro sta tutto qui: chiamo persone che hanno già chiesto informazioni a un\'azienda.',
    '03-computer': 'Questa è la lista di stasera. Non chiamo sconosciuti: sono contatti che l\'azienda mi passa, gente che aspetta la telefonata.',
    '04-lavagna': 'E questo è il conto. Un servizio da 2.000 €, il 10% a me. È un esempio, non una promessa: dipende da quanto studi e da quante chiamate fai.',
    '05-tazza': 'Ehi, quello è il mio caffè! Comunque sì: un\'ora la sera basta per iniziare.',
    '06-cassetto-chiuso': 'Il cassetto lo apri dopo. Prima guarda il telefono, il computer e la lavagna.',
    '07-cassetto': 'Ecco. Nel cassetto c\'è la traccia che uso in ogni chiamata, parola per parola. Te la spiego nella video-guida: dimmi dove mandartela.'
  };
  var CHIAVI = { telefono: '02-telefono', computer: '03-computer', lavagna: '04-lavagna', tazza: '05-tazza' };
  var NECESSARI = ['telefono', 'computer', 'lavagna'];
  var visti = {}, audio = new Audio(), finito = false;

  var css = document.createElement('style');
  css.textContent = '#g-sub{position:fixed;left:50%;bottom:22px;transform:translateX(-50%);width:min(92vw,640px);background:rgba(10,12,16,.82);color:#fff;font:500 16px/1.45 Barlow,system-ui,sans-serif;padding:12px 16px;border-radius:12px;z-index:20;opacity:0;transition:opacity .25s;pointer-events:none}' +
    '#g-sub.on{opacity:1}#g-sub b{color:#f0b35b;display:block;font-size:12px;letter-spacing:.08em;text-transform:uppercase;margin-bottom:2px}' +
    '#g-hud{position:fixed;top:14px;left:14px;z-index:20;background:rgba(10,12,16,.7);color:#fff;font:600 14px Barlow,system-ui,sans-serif;padding:8px 12px;border-radius:999px}' +
    '#g-start,#g-fine{position:fixed;inset:0;z-index:30;display:flex;align-items:center;justify-content:center;background:rgba(8,10,14,.86);color:#fff;font-family:Barlow,system-ui,sans-serif;text-align:center;padding:24px}' +
    '#g-fine{display:none}.g-card{max-width:420px}.g-card h2{font:800 34px/1.05 "Barlow Condensed",sans-serif;text-transform:uppercase;margin:0 0 10px}.g-card p{color:#c9ccd3;margin:0 0 18px}' +
    '.g-btn{display:inline-block;background:#C8102E;color:#fff;border:0;border-radius:999px;padding:15px 26px;font:700 18px Barlow,sans-serif;cursor:pointer;text-decoration:none}' +
    '.g-small{display:block;margin-top:12px;font-size:12px;color:#8d929c}';
  document.head.appendChild(css);
  document.body.insertAdjacentHTML('beforeend',
    '<div id="g-hud">Oggetti trovati: <span id="g-n">0</span>/3</div><div id="g-sub"><b>Luca</b><span></span></div>' +
    '<div id="g-start"><div class="g-card"><h2>La serata di Luca</h2><p>Entra nello studio dove Luca fa il suo secondo lavoro, la sera. Tocca gli oggetti e scopri come funziona.</p><button class="g-btn" id="g-entra">Entra e attiva l\'audio</button><span class="g-small">Prototipo · voce generata</span></div></div>' +
    '<div id="g-fine"><div class="g-card"><h2>La traccia è tua</h2><p>Ti mando la video-guida: come funziona il lavoro di venditore da remoto, la traccia delle chiamate e a quali aziende proporti.</p><a class="g-btn" href="../?percorso=nuovo">Ricevi la video-guida gratis</a><span class="g-small">Nel prototipo il pulsante porta alla landing attuale</span></div></div>');

  var sub = document.getElementById('g-sub'), t;
  function parla(k) {
    audio.pause(); audio.src = 'voci/' + k + '.m4a'; audio.play().catch(function () {});
    sub.querySelector('span').textContent = RIGHE[k]; sub.classList.add('on');
    clearTimeout(t); t = setTimeout(function () { sub.classList.remove('on'); }, Math.max(3500, RIGHE[k].length * 62));
  }
  var Gioco = window.Gioco = {
    pronto: function () {}, // la scena può sovrascriverla per partire dopo il clic iniziale
    tocca: function (o) {
      if (finito) return;
      if (o === 'cassetto') {
        if (!NECESSARI.every(function (k) { return visti[k]; })) return parla('06-cassetto-chiuso');
        finito = true; parla('07-cassetto'); Gioco.apriCassetto && Gioco.apriCassetto();
        setTimeout(function () { document.getElementById('g-fine').style.display = 'flex'; }, 7500);
        return;
      }
      if (CHIAVI[o]) parla(CHIAVI[o]);
      if (NECESSARI.indexOf(o) >= 0 && !visti[o]) {
        visti[o] = true;
        var n = NECESSARI.filter(function (k) { return visti[k]; }).length;
        document.getElementById('g-n').textContent = n;
        if (n === 3) Gioco.sbloccaCassetto && Gioco.sbloccaCassetto();
      }
    },
    visto: function (o) { return !!visti[o]; }
  };
  document.getElementById('g-entra').addEventListener('click', function () {
    document.getElementById('g-start').style.display = 'none'; parla('01-benvenuto'); Gioco.pronto();
  });
})();
