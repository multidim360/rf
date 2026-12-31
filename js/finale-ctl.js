// Comandi del telefono per Ultimo Round e gioco finale
(() => {
  const base_ = render;
  $('solve').insertAdjacentHTML('afterend', '<div id="fin" class="row"></div>');
  $('fin').onclick = e => { const b = e.target.closest('button'); if (b) send(b.dataset.t, b.dataset.v || ''); };
  render = function(){
    base_();
    if (!seat || !S) return;
    const p = S.phase, mine = S.turn === seat && !S.paused, custom = /^(ULT|F_)/.test(p);
    $('fin').innerHTML = '';
    if (!custom || !mine) return;
    const busy = sent === S.turnId, ruba = p === 'F_PLAY' && S.fname === 'Ruba secondi';
    const letters = p === 'ULT_LETTER' || p === 'F_PICK' || ruba;
    const picked = String(S.picks || ''), nv = [...picked].filter(c => RF.VOWELS.includes(c)).length;
    $('keys').hidden = !letters;
    if (letters) $('keys').innerHTML = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'].map(l => {
      const full = p === 'F_PICK' && (RF.VOWELS.includes(l) ? nv >= 1 : picked.length-nv >= 3);
      return `<button data-l="${l}" ${busy || full || S.used.includes(l) || picked.includes(l) ? 'disabled' : ''}>${l}</button>`;
    }).join('');
    $('solve').hidden = !['ULT_SOLVE','F_PLAY'].includes(p);
    const pass = document.querySelector('[data-a=pass]');
    pass.hidden = !['ULT_SOLVE','ULT_LETTER','F_PLAY'].includes(p); pass.disabled = busy;
    const btn = (t,label,v='') => `<button data-t="${t}" data-v="${v}" ${busy ? 'disabled' : ''}>${label}</button>`;
    if (p === 'F_BREAK') $('fin').innerHTML = btn('go', 'Prossimo tabellone ▶');
    if (p === 'F_ENV') {
      const free = [0,1,2].filter(i => S.results[i] === 'v' && !(S.gone || []).includes(i));
      $('fin').innerHTML = S.open >= 0
        ? btn('keep', `Tengo ${S.shown[S.open]} punti`) + (free.length > 1 ? btn('other', 'Apro un’altra') : '')
        : free.map(i => btn('open', `Apri busta ${i+1}`, i)).join('');
    }
  };
})();
