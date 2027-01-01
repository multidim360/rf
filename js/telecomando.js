// Navigazione della TV con le frecce del telecomando; il tasto in basso torna al mouse
(() => {
  let on = localStorage.getItem('rfremote') !== '0', edit = null;
  const btn = document.createElement('button'); btn.id = 'navmode'; document.body.append(btn);
  const visible = el => !el.disabled && el.getClientRects().length && getComputedStyle(el).visibility !== 'hidden';
  const items = () => [...(document.querySelector('#help:not([hidden]),#scelta:not([hidden]),#kbqr:not([hidden])') || document).querySelectorAll('button,input,select,a[href]')].filter(visible);
  const stopEdit = () => { edit?.classList.remove('editing'); edit = null; };
  function paint(){
    document.body.classList.toggle('remote', on);
    btn.innerHTML = on ? '<svg class="icona" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 2v17l4.5-4.2 3 7 3.4-1.5-3-6.8H19z" fill="#fff" stroke="#000" stroke-width="1.3" stroke-linejoin="round"/></svg>' : '🎮';
    btn.title = btn.ariaLabel = on ? 'Torna al mouse' : 'Usa le frecce del telecomando';
  }
  btn.onclick = () => { on = !on; localStorage.setItem('rfremote', on ? '1' : '0'); stopEdit(); paint(); if (!on) btn.blur(); };

  // elemento più vicino nella direzione della freccia
  function move(dx, dy){
    const list = items(), cur = list.includes(document.activeElement) ? document.activeElement : null;
    if (!cur) return list[0]?.focus();
    const mid = el => { const r = el.getBoundingClientRect(); return [r.x+r.width/2, r.y+r.height/2]; };
    const [x,y] = mid(cur); let best, score = Infinity;
    for (const el of list) {
      if (el === cur) continue;
      const [a,b] = mid(el), ahead = (a-x)*dx + (b-y)*dy, side = Math.abs((a-x)*dy) + Math.abs((b-y)*dx);
      if (ahead > 2 && ahead + side*2 < score) { score = ahead + side*2; best = el; }
    }
    if (best) { best.focus(); best.scrollIntoView({block:'nearest'}); }
  }
  addEventListener('keydown', e => {
    if (!on) return;
    const el = document.activeElement, adjustable = el?.matches('select,input[type=number]');
    const dir = {ArrowLeft:[-1,0], ArrowRight:[1,0], ArrowUp:[0,-1], ArrowDown:[0,1]}[e.key];
    if (e.key === 'Enter') {
      // OK su numeri e menu: entra o esce dalla modifica
      if (adjustable) { e.preventDefault(); if (edit === el) stopEdit(); else { stopEdit(); edit = el; el.classList.add('editing'); } }
      else if (el?.matches('input[type=checkbox],input[type=file]')) { e.preventDefault(); el.click(); }
      return;
    }
    if (!dir) return;
    if (el?.matches('input:not([type]),input[type=text],input[type=password]') && dir[0] && e.isTrusted) return;
    e.preventDefault();
    if (edit && edit === el) {
      const up = dir[1] < 0 || dir[0] > 0;
      if (el.tagName === 'SELECT') el.selectedIndex = Math.max(0, Math.min(el.length-1, el.selectedIndex + (up ? -1 : 1)));
      else up ? el.stepUp() : el.stepDown();
      el.dispatchEvent(new Event('change', {bubbles:true}));
    } else { stopEdit(); move(...dir); }
  });
  paint();

  // schermo intero: attiva e disattiva
  if (!document.fullscreenEnabled) return;
  const full = document.createElement('button'); full.id = 'fullmode'; document.body.append(full);
  const label = () => {
    full.textContent = document.fullscreenElement ? '🗗' : '⛶';
    full.title = full.ariaLabel = document.fullscreenElement ? 'Esci da schermo intero' : 'Schermo intero';
  };
  full.onclick = () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {});
  addEventListener('fullscreenchange', label);
  label();
})();

// Tasto schermo intero
(() => {
  const root = document.documentElement;
  if (!root.requestFullscreen) return;
  const btn = document.createElement('button'); btn.id = 'fullscreen'; document.body.append(btn);
  const paint = () => {
    btn.textContent = document.fullscreenElement ? '🗗' : '⛶';
    btn.title = btn.ariaLabel = document.fullscreenElement ? 'Esci da schermo intero' : 'Schermo intero';
  };
  btn.onclick = () => (document.fullscreenElement ? document.exitFullscreen() : root.requestFullscreen()).catch(() => {});
  document.addEventListener('fullscreenchange', paint); paint();
})();
