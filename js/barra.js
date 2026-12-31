// TV: un'unica barra di tasti in basso, con simboli e focus su Pausa
(() => {
  const bar = document.createElement('div'); bar.id = 'toolbar';
  bar.innerHTML = '<div id="regia"></div><div id="vista"></div>';
  document.body.append(bar);
  const row = $('pause').parentElement;
  $('regia').append(...row.children); row.remove();
  for (const id of ['zoomOut','zoomIn','fullmode','navmode']) if ($(id)) $('vista').append($(id));

  const label = (selector, icon, text) => {
    const b = bar.querySelector(selector), value = `${icon} ${text}`;
    if (b && b.textContent !== value) b.textContent = value;
  };
  let lastBoard = null;
  function update(){
    const paused = H?.S.paused;
    label('#pause', paused ? '▶' : '⏸', paused ? 'Riprendi' : 'Pausa');
    $('pause').classList.toggle('ripresa', !!paused);
    label('#passTurn', '⏭', 'Passa turno');
    label('#hintBtn', '💡', 'Mostra indizio');
    label('[data-cmd=skip]', '⏩', 'Salta tabellone');
    label('[data-cmd=end]', '⏹', 'Termina partita');
    label('[data-cmd=reset]', '↺', 'Reset');
    $('regia').hidden = $('game').hidden;
  }
  const base_ = render;
  render = function(){
    base_();
    update();
    // a ogni nuovo tabellone il telecomando riparte da Pausa
    if (H && H.S.phase !== 'LOBBY' && lastBoard !== H.code+H.S.idx) { lastBoard = H.code+H.S.idx; $('pause').focus({preventScroll:true}); }
  };
  update();
})();
