// TV, Ruota dei Campioni: le tre buste a tutto schermo, apertura animata e scoperta di quelle non aggiudicate
(() => {
  document.head.insertAdjacentHTML('beforeend', `<style>
/* sotto la barra dei tasti (30) e il menu del giocatore (31), sopra il foglio di gioco */
#buste{position:fixed;inset:0;z-index:25;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2vh;padding:12px;text-align:center;overflow:hidden;background:#050b24 radial-gradient(ellipse at 50% 55%,#1b2f7d,#050b24 72%)}
#buste h2{margin:0;font-size:min(5vw,7vh);line-height:1.15;color:var(--gold);text-transform:uppercase}
#buste p{margin:0;min-height:1.3em;font-size:min(3vw,4.5vh);line-height:1.3;font-weight:700}
#bustine{display:flex;flex-wrap:wrap;justify-content:center;align-items:flex-end;gap:calc(var(--w)*.06)}
#buste.colonna #bustine{flex-direction:column;align-items:center;gap:0}
.busta{--c:#2fd368;--s:#137a3a;position:relative;width:var(--w);height:calc(var(--w)*1.18);padding:0;border:0;background:none;border-radius:0;perspective:calc(var(--w)*4);font:inherit;color:#fff}
.busta:hover:not(:disabled){background:none}.busta:disabled{opacity:1}
.busta.rossa{--c:#ff3b57;--s:#8f1327}
.busta span{position:absolute;display:block}
.busta .corpo{left:0;right:0;bottom:calc(var(--w)*.14);height:calc(var(--w)*.66)}
.busta .dentro{inset:0;background:var(--s);border-radius:calc(var(--w)*.03);box-shadow:0 calc(var(--w)*.05) calc(var(--w)*.09) #000a}
.busta .tasca{inset:0;z-index:3;border-radius:calc(var(--w)*.03);background:linear-gradient(160deg,var(--c),var(--s));clip-path:polygon(0 0,50% 55%,100% 0,100% 100%,0 100%)}
.busta .tasca::after{content:'';position:absolute;inset:0;background:#fff3;clip-path:polygon(0 100%,50% 48%,100% 100%,98% 100%,50% 51%,2% 100%)}
.busta .lembo{left:0;right:0;top:0;height:58%;z-index:4;transform-origin:50% 0;clip-path:polygon(0 0,100% 0,50% 100%);background:linear-gradient(#fff5,#fff0),var(--c);filter:brightness(1.08)}
.busta .sigillo{left:50%;top:52%;z-index:5;width:calc(var(--w)*.22);height:calc(var(--w)*.22);transform:translate(-50%,-50%);border-radius:50%;display:grid;place-items:center;background:radial-gradient(circle at 35% 30%,#ffe9a0,#d09a1e);border:calc(var(--w)*.012) solid #fff;color:#3a2700;font-weight:800;font-size:calc(var(--w)*.11)}
.busta .foglio{left:7%;right:7%;bottom:4%;height:92%;z-index:2;display:flex;flex-direction:column;align-items:center;padding-top:calc(var(--w)*.05);background:linear-gradient(#fffdf2,#f2e6bd);border-radius:calc(var(--w)*.025);color:#1a1405;visibility:hidden}
.busta .foglio b{font-size:calc(var(--w)*.23);line-height:1.05;font-weight:800;font-variant-numeric:tabular-nums}
.busta .foglio b.lunga{font-size:calc(var(--w)*.18);line-height:1.35}
.busta .foglio small{font-size:calc(var(--w)*.07);font-weight:700;letter-spacing:.15em}
.busta .targa{left:0;right:0;bottom:0;font-size:calc(var(--w)*.07);line-height:1.5;font-weight:800;text-transform:uppercase;white-space:nowrap}
.busta.scelta:not(:disabled){cursor:pointer}.busta.scelta:not(:disabled) .corpo{animation:invito 1s ease-in-out infinite alternate}
.busta.aperta .corpo{animation:scuoti .6s}
.busta.aperta .sigillo{animation:stacca .4s .55s forwards}
.busta.aperta .lembo{animation:apri .7s .65s ease-in-out forwards}
.busta.aperta .foglio{animation:esci .9s 1.25s cubic-bezier(.2,1.3,.4,1) forwards}
.busta.spenta{opacity:.5;filter:saturate(.5);transition:opacity .6s .2s,filter .6s .2s}
.busta.vinta{filter:drop-shadow(0 0 calc(var(--w)*.06) #ffd400)}
.busta.vinta .targa{color:var(--gold)}
@keyframes invito{to{transform:translateY(calc(var(--w)*-.035))}}
@keyframes scuoti{20%,60%{transform:rotate(-3deg)}40%,80%{transform:rotate(3deg)}}
@keyframes stacca{to{opacity:0;transform:translate(-50%,-50%) scale(1.8) rotate(40deg)}}
@keyframes apri{0%{transform:rotateX(0);z-index:4}49%{z-index:4}50%{z-index:1}100%{transform:rotateX(180deg);z-index:1}}
@keyframes esci{0%{visibility:visible;transform:none}100%{visibility:visible;transform:translateY(-47%)}}
@media (prefers-reduced-motion:reduce){.busta *{animation-duration:.01s!important;animation-delay:0s!important;animation-iteration-count:1!important}}
</style>`);

  const PRIMA = 1200, PASSO = 2300, ATTESA = 4500; // millisecondi della scoperta finale
  let el = null, partita = null, timers = [], finita = null;

  function chiudi(){ timers.forEach(clearTimeout); timers = []; el?.remove(); el = null; partita = null; window.RFbusteFino = 0; }
  function crea(){
    el = document.createElement('div'); el.id = 'buste'; el.setAttribute('role','region'); el.setAttribute('aria-label','Le tre buste');
    el.innerHTML = '<h2></h2><div id="bustine">' + [0,1,2].map(i => `<button type="button" class="busta" data-i="${i}" aria-label="Busta ${i+1}">
      <span class="corpo"><span class="dentro"></span><span class="foglio"><b></b><small>PUNTI</small></span><span class="tasca"></span><span class="lembo"></span><span class="sigillo">${i+1}</span></span>
      <span class="targa"></span></button>`).join('') + '</div><p aria-live="polite"></p>';
    // toccando una busta si fa lo stesso del tasto "Apri busta" (partite tutti dalla TV)
    el.onclick = e => { const b = e.target.closest('.busta'); if (b) document.querySelector(`#giocatore [data-g=open][data-v="${b.dataset.i}"]:not(:disabled)`)?.click(); };
    document.body.append(el);
  }
  const busta = i => el.querySelector(`.busta[data-i="${i}"]`);
  const targa = (i, testo) => busta(i).querySelector('.targa').textContent = testo;
  function apri(i){
    const b = busta(i);
    if (b.classList.contains('aperta')) return false;
    b.querySelector('b').textContent = Number(H.prizes[i]).toLocaleString('it-IT', {useGrouping:'always'});
    b.querySelector('b').classList.toggle('lunga', H.prizes[i] >= 10000);
    b.classList.add('aperta');
    return true;
  }
  // le buste più grandi che stanno nello spazio lasciato libero da barra e menu del giocatore
  function misura(){
    if (!el) return;
    const menu = $('giocatore'), destra = menu && !menu.hidden ? menu.offsetWidth+20 : 12, sotto = ($('toolbar')?.offsetHeight || 0)+4;
    el.style.paddingRight = destra+'px'; el.style.paddingBottom = sotto+'px';
    const w = innerWidth-destra-12, h = innerHeight-sotto-12 - el.querySelector('h2').offsetHeight - el.querySelector('p').offsetHeight - innerHeight*.04;
    const riga = Math.min(w/3.14, h/1.18), colonna = Math.min(w*.9, h/3.54);
    el.classList.toggle('colonna', colonna > riga);
    el.style.setProperty('--w', Math.floor(Math.max(riga, colonna))+'px');
  }
  addEventListener('resize', misura);

  // a partita finita: la busta tenuta brilla, le altre si aprono una alla volta
  function scopri(S){
    const tenuta = S.open, altre = [0,1,2].filter(i => i !== tenuta);
    const daAprire = altre.filter(i => !busta(i).classList.contains('aperta'));
    if (tenuta >= 0) { apri(tenuta); busta(tenuta).classList.add('vinta'); busta(tenuta).classList.remove('spenta'); targa(tenuta, '🏆 Aggiudicata'); }
    altre.filter(i => !daAprire.includes(i)).forEach(i => targa(i, 'Non aggiudicata'));
    daAprire.forEach((i,n) => timers.push(setTimeout(() => {
      apri(i); targa(i, 'Non aggiudicata'); window.RFsuono?.('speciale');
      timers.push(setTimeout(() => busta(i).classList.add('spenta'), 2200));
    }, PRIMA + n*PASSO)));
    const durata = PRIMA + daAprire.length*PASSO + ATTESA;
    // la festa del vincitore aspetta che le buste siano state viste tutte
    window.RFbusteFino = Date.now()+durata;
    const codice = H.code;
    timers.push(setTimeout(() => { finita = codice; chiudi(); render(); }, durata));
  }

  function disegna(){
    const S = H?.S;
    const fine = S?.phase === 'FINISHED' && S.mode === 'finale' && H.prizes && (S.shown || []).filter(Boolean).length === 3;
    const scelta = S?.phase === 'F_ENV';
    if (!scelta && !fine) { if (el) chiudi(); return; }
    if (fine && finita === H.code) return;
    if (el && partita !== H.code) chiudi();
    if (!el) { crea(); partita = H.code; }
    const nome = players['p'+S.turn]?.name || '';
    el.querySelector('h2').textContent = fine ? `🏆 ${nome} è il campione` : `✉️ ${nome}, le tue buste`;
    el.querySelector('p').textContent = fine ? `Totale: ${S.score['p'+S.turn]} punti` : S.paused ? 'In pausa' : S.msg;
    const gone = S.gone || [];
    for (const i of [0,1,2]) {
      const b = busta(i), verde = S.results[i] === 'v', rifiutata = gone.includes(i), libera = scelta && S.open < 0 && verde && !rifiutata && !S.paused;
      b.classList.toggle('rossa', !verde);
      b.classList.toggle('scelta', libera);
      b.disabled = !libera;
      if (fine) continue;
      if (i === S.open || rifiutata) apri(i);
      b.classList.toggle('spenta', !verde || rifiutata);
      targa(i, i === S.open ? 'La tua busta' : rifiutata ? 'Rifiutata' : verde ? 'Disponibile' : 'Persa');
    }
    misura();
    // il menu del giocatore e la barra si aggiornano dopo questa funzione
    requestAnimationFrame(misura);
    if (fine && !timers.length) scopri(S);
  }
  const base_ = render;
  render = function(){ base_(); if (H) disegna(); };
})();
