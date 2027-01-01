// TV: posizione delle scritte (targhetta e messaggio, lettere ai lati, tabellone n/tot in basso)
(() => {
  const vecchiaRiga = $('progress').parentElement, stage = $('game').querySelector('.stage');
  const testa = document.createElement('div'); testa.id = 'testa';
  testa.append($('targa'), $('msg'), $('timers'));
  $('scores').before(testa);
  const campo = document.createElement('div'); campo.id = 'campo';
  stage.before(campo);
  campo.innerHTML = '<p id="chiamate"></p>';
  campo.append(stage);
  campo.insertAdjacentHTML('beforeend', '<p id="errate"></p>');
  $('toolbar').append($('progress'));
  vecchiaRiga.remove();
  $('letters').hidden = true;

  const base_ = render;
  render = function(){
    base_();
    $('progress').hidden = $('game').hidden;
    if (!H || H.S.phase === 'LOBBY') return;
    $('chiamate').textContent = `Chiamate: ${[...H.S.used].join(' ') || 'nessuna'}`;
    $('errate').textContent = `Errate: ${[...H.S.wrong].join(' ') || 'nessuna'}`;
  };
})();

// La ruota sta fuori dal foglio di gioco, così usa tutto lo schermo; in pausa lascia i comandi raggiungibili
(() => {
  document.body.append($('wheelview'));
  const base_ = render;
  render = function(){
    base_();
    if (H?.S.paused) $('wheelview').classList.remove('show');
  };
})();

// Avviso quando le consonanti o le vocali del tabellone sono state chiamate tutte
(() => {
  const segno = document.createElement('p'); segno.id = 'finite'; segno.setAttribute('aria-live','polite');
  $('testa').after(segno);
  function avviso(testo, ritardo){
    setTimeout(() => {
      const el = document.createElement('div'); el.className = 'fx finite'; el.setAttribute('role','alert');
      el.innerHTML = `<b>${testo}</b>`; document.body.append(el); setTimeout(() => el.remove(), 2600);
    }, ritardo);
  }
  const base_ = render;
  render = function(){
    base_();
    if (!H || H.S.phase === 'LOBBY') return;
    const S = H.S, b = H.boards[S.idx];
    const conta = !['triplete','finale'].includes(S.mode) && !['BOARD_SOLVED','FINISHED'].includes(S.phase);
    const lettere = [...new Set([...RF.key(b.phrase)].filter(c => c >= 'A' && c <= 'Z'))];
    const finite = tipo => conta && tipo.length > 0 && tipo.every(c => S.used.includes(c));
    const c = finite(lettere.filter(l => !RF.VOWELS.includes(l))), v = finite(lettere.filter(l => RF.VOWELS.includes(l)));
    segno.textContent = [c && 'Consonanti finite', v && 'Vocali finite'].filter(Boolean).join(' · ');
    // ogni avviso compare una volta sola per tabellone, anche riprendendo la partita
    const visti = H.finite?.idx === S.idx ? H.finite : (H.finite = {idx:S.idx});
    let attesa = 600;
    if (c && !visti.c) { visti.c = true; avviso('CONSONANTI FINITE!', attesa); attesa += 2700; }
    if (v && !visti.v) { visti.v = true; avviso('VOCALI FINITE!', attesa); }
  };
})();
