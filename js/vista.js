// Telefono: tabellone in primo piano, con gli stessi dati che vede la TV (lettere coperte comprese)
(() => {
  const base_ = render;
  $('play').insertAdjacentHTML('afterbegin', '<button type="button" id="apriTab" hidden>🔎 Vedi il tabellone</button>');
  document.body.insertAdjacentHTML('beforeend', '<div id="vistaTab" role="dialog" aria-modal="true" aria-label="Tabellone" hidden><button type="button" id="chiudiTab" aria-label="Chiudi">✕</button><div class="foglio"><p id="vistaStato" aria-live="polite"></p><div class="stage"><div id="vistaBoard" class="board"></div></div><h2 id="vistaTitolo"></h2><p id="vistaInfo"></p></div></div>');
  let open = false;
  function disegna(){
    const inGioco = !!(seat && S && S.phase !== 'LOBBY' && S.mask);
    $('apriTab').hidden = !inGioco;
    if (!inGioco) open = false;
    $('vistaTab').hidden = !open;
    document.body.style.overflow = open ? 'hidden' : '';
    if (!open) return;
    // nel finale, in pausa e alle buste la TV copre il tabellone: lo copre anche il telefono
    const coperto = /^F_/.test(S.phase) && (S.paused || S.phase === 'F_BREAK' || S.phase === 'F_ENV');
    const el = $('vistaBoard');
    $('vistaTab').classList.toggle('cruciverba', !!S.cross && !S.cross.full);
    el.parentElement.style.visibility = coperto ? 'hidden' : '';
    if (S.cross) RF.drawCross(el, S.mask, S.cross);
    else {
      if (el.classList.contains('cruci')) { el.classList.remove('cruci'); el.innerHTML = ''; }
      RF.drawBoard(el, S.mask);
    }
    $('vistaStato').textContent = $('status').textContent;
    $('vistaTitolo').textContent = coperto ? '' : S.title || '';
    $('vistaInfo').textContent = coperto ? '' : [S.hint, S.used?.length ? 'Lettere chiamate: ' + [...S.used].join(' ') : ''].filter(Boolean).join('. ');
  }
  const chiudi = () => { open = false; disegna(); $('apriTab').focus(); };
  $('apriTab').onclick = () => { open = true; disegna(); $('chiudiTab').focus(); };
  $('chiudiTab').onclick = chiudi;
  addEventListener('keydown', e => { if (open && e.key === 'Escape') chiudi(); });
  render = function(){ base_(); disegna(); };
})();
