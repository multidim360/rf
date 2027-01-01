// TV: il telefono come telecomando e tastiera (partite tutto con un dispositivo)
(() => {
  const icona = '<svg class="icona" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><path d="M2 2h8v8H2zm2 2v4h4V4zM14 2h8v8h-8zm2 2v4h4V4zM2 14h8v8H2zm2 2v4h4v-4zM14 14h3v3h-3zM19 14h3v3h-3zM17 17h2v2h-2zM14 19h3v3h-3zM19 19h3v3h-3z"/></svg>';
  $('regia').insertAdjacentHTML('beforeend', `<button id="kbBtn" hidden>${icona} TastieraEsterna</button>`);
  document.body.insertAdjacentHTML('beforeend', `<div id="kbqr" role="dialog" aria-modal="true" aria-labelledby="kbTitolo" hidden><h2 id="kbTitolo">TastieraEsterna</h2><div id="kbCodice"></div><p>Inquadra il QR con il telefono</p><a id="kbLink" target="_blank"></a><button id="kbChiudi">✕ Chiudi</button></div>`);
  const chiudi = () => $('kbqr').hidden = true;
  $('kbChiudi').onclick = chiudi;
  addEventListener('keydown', e => { if (e.key === 'Escape') chiudi(); });
  $('kbBtn').onclick = () => {
    const url = new URL(`tastiera.html?room=${H.code}${RF.test ? '&test' : ''}`, location.href).href;
    $('kbLink').href = $('kbLink').textContent = url;
    $('kbCodice').innerHTML = ''; new QRCode($('kbCodice'), {text:url, width:320, height:320});
    $('kbqr').hidden = false; setTimeout(() => $('kbChiudi').focus(), 60);
  };

  // le richieste di conferma del browser non si possono accettare dal telefono: si preme OK due volte
  let chiesto = {};
  function premi(el){
    const vera = window.confirm;
    window.confirm = testo => {
      if (chiesto.testo === testo && Date.now()-chiesto.quando < 5000) { chiesto = {}; return true; }
      chiesto = {testo, quando:Date.now()};
      H.S.msg = `${testo} Premi di nuovo per confermare.`; publish();
      return false;
    };
    try { el.click(); } finally { window.confirm = vera; }
  }
  const visibile = el => el && el.getClientRects().length;
  const casella = () => {
    const a = document.activeElement;
    if (a?.matches('input[type=text],input[type=password]')) return a;
    return visibile($('tvAnswer')) ? $('tvAnswer') : null;
  };
  function tasto(k){
    const attivo = document.activeElement;
    if (k === 'Escape' || k.startsWith('Arrow') || k === 'Enter') {
      // il telecomando deve essere acceso per muovere la selezione
      if (!document.body.classList.contains('remote')) $('navmode').click();
      if (k === 'Enter' && attivo === $('tvAnswer')) return $('tvSolve').requestSubmit();
      (attivo || document.body).dispatchEvent(new KeyboardEvent('keydown', {key:k, bubbles:true}));
      if (k === 'Enter' && attivo?.matches('button,a[href]')) premi(attivo);
      return;
    }
    if (k === 'Invio') return visibile($('tvAnswer')) ? $('tvSolve').requestSubmit() : undefined;
    const x = casella();
    if (x) {
      if (k === 'Backspace') x.value = x.value.slice(0,-1);
      else {
        const testo = k.startsWith('testo:') ? RF.pulisci(k.slice(6)) : k;
        const nuovo = k.startsWith('testo:') ? testo : x.value + testo;
        x.value = x.maxLength > 0 ? nuovo.slice(0, x.maxLength) : nuovo;
      }
      x.focus(); x.dispatchEvent(new Event('input', {bubbles:true}));
    } else if (!$('scelta').hidden) {
      // scelta delle lettere: il tasto della tastiera chiama la lettera
      [...$('griglia').querySelectorAll('[data-l]')].find(b => b.dataset.l === k)?.click();
    }
  }

  let stanza = '';
  const viste = new Set();
  function ascolta(code){
    const r = `rooms/${code}`;
    // i tasti premuti prima di questo momento non contano
    let pronto = false, collegato;
    RF.net.get(r+'/keys').then(v => { Object.keys(v || {}).forEach(id => viste.add(id)); }).finally(() => {
      pronto = true;
      RF.net.on(r+'/keys', v => Object.keys(v || {}).sort().forEach(id => {
        RF.net.set(`${r}/keys/${id}`, null);
        if (!pronto || viste.has(id) || !H?.tv || H.code !== code) return;
        viste.add(id);
        if (typeof v[id] === 'string') tasto(v[id]);
      }));
    });
    // appena il telefono si collega il QR si chiude da solo
    RF.net.get(r+'/keyboard').then(prima => {
      collegato = prima;
      RF.net.on(r+'/keyboard', v => { if (v && v !== collegato) { collegato = v; chiudi(); } });
    });
  }

  const base_ = render;
  render = function(){
    base_();
    if (!H) return;
    $('kbBtn').hidden = !H.tv || H.S.phase === 'FINISHED';
    if (H.tv && stanza !== H.code) { stanza = H.code; ascolta(stanza); }
  };
})();
