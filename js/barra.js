// TV: tasti partita raccolti in un menu; barra in basso con simboli
(() => {
  const bar = document.createElement('div'); bar.id = 'toolbar';
  bar.innerHTML = '<div id="sinistra"><button id="menuBtn" aria-expanded="false">☰ Menu partita</button></div><div id="regia" hidden></div><div id="vista"></div>';
  document.body.append(bar);
  const row = $('pause').parentElement;
  $('regia').append(...row.children); row.remove();
  for (const id of ['zoomOut','zoomIn','fullmode','navmode']) if ($(id)) $('vista').append($(id));

  // al posto di Reset: a partita finita si torna al menu
  $('regia').querySelector('[data-cmd=reset]').remove();
  $('regia').insertAdjacentHTML('beforeend', '<button id="newGame" hidden>🏠 Torna al menu</button>');
  $('newGame').onclick = () => { localStorage.removeItem(SAVE); RF.net.set(`rooms/${H.code}`, null).then(() => location.reload()); };
  // omino con freccia: cambio giocatore
  $('passTurn').innerHTML = '<svg class="icona" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><circle cx="7" cy="6" r="3.5"/><path d="M1 21v-4a6 6 0 0 1 12 0v4z"/><path d="M13 9h5V5.5l5.5 5-5.5 5V12h-5z"/></svg> Passa turno';

  function menu(open){
    $('regia').hidden = !open; $('menuBtn').setAttribute('aria-expanded', open);
    // nelle partite a un dispositivo, chiuso il menu si torna ai comandi del giocatore
    const comandi = $('giocatore');
    (open ? $('pause') : comandi && !comandi.hidden && comandi.querySelector('button:not(:disabled)') || $('menuBtn')).focus({preventScroll:true});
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
    label('#hintBtn', '💡', 'Mostra indizio');
    label('[data-cmd=skip]', '⏩', 'Salta tabellone');
    label('[data-cmd=end]', '⏹', 'Termina partita');
    const finished = H?.S.phase === 'FINISHED';
    $('newGame').hidden = !finished;
    for (const s of ['#pause','[data-cmd=skip]','[data-cmd=end]']) bar.querySelector(s).hidden = finished;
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
