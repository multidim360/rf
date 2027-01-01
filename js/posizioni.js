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
