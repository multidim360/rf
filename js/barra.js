// TV: tasti partita raccolti in un menu; barra in basso con simboli
(() => {
  const bar = document.createElement('div'); bar.id = 'toolbar';
  bar.innerHTML = '<div id="sinistra"><button id="menuBtn" aria-expanded="false">☰ Menu partita</button></div><div id="regia" hidden></div><div id="vista"></div>';
  document.body.append(bar);
  const row = $('pause').parentElement;
  $('regia').append(...row.children); row.remove();
  for (const id of ['zoomOut','zoomIn','fullmode','navmode']) if ($(id)) $('vista').append($(id));

  function menu(open){
    $('regia').hidden = !open; $('menuBtn').setAttribute('aria-expanded', open);
    (open ? $('pause') : $('menuBtn')).focus({preventScroll:true});
  }
  $('menuBtn').onclick = () => menu($('regia').hidden);
  $('regia').addEventListener('click', e => { if (e.target.closest('button')) setTimeout(() => menu(false)); });
  addEventListener('keydown', e => { if (e.key === 'Escape' && !$('regia').hidden) menu(false); });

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
    $('sinistra').hidden = $('game').hidden;
    if ($('game').hidden) $('regia').hidden = true;
  }
  const base_ = render;
  render = function(){
    base_();
    update();
    // a ogni nuovo tabellone il telecomando riparte dal menu
    if (H && H.S.phase !== 'LOBBY' && lastBoard !== H.code+H.S.idx) { lastBoard = H.code+H.S.idx; menu(false); }
  };
  update();
})();
