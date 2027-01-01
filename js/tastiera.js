// Telefono: telecomando e tastiera per la TV (partite tutto con un dispositivo)
(() => {
  const $ = id => document.getElementById(id), room = (new URLSearchParams(location.search).get('room') || '').toUpperCase();
  const root = `rooms/${room}`;
  let n = 0;
  const manda = k => {
    navigator.vibrate?.(20);
    RF.net.set(`${root}/keys/${Date.now()}-${String(n++).padStart(6,'0')}`, k).catch(() => $('stato').textContent = 'Invio non riuscito: controlla la connessione.');
  };
  const tasto = (k, testo = k, classe = '') => `<button data-k="${k}" class="${classe}">${testo}</button>`;
  const riga = html => `<div class="riga">${html}</div>`, lettere = s => [...s].map(l => tasto(l)).join('');
  $('tasti').innerHTML = riga(lettere('QWERTYUIOP')) + riga(lettere('ASDFGHJKL'))
    + riga(lettere('ZXCVBNM') + tasto("'") + tasto('Backspace','⌫','largo'))
    + riga('<button id="mic" class="largo" aria-label="Microfono"><svg class="icona" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="9" y="2" width="6" height="12" rx="3" fill="currentColor"/><path d="M5 11a7 7 0 0 0 14 0M12 18v4M8 22h8"/></svg></button>' + tasto(' ','spazio','spazio') + tasto('Invio','Invia','largo'));
  document.body.addEventListener('click', e => { const k = e.target.closest('[data-k]')?.dataset.k; if (k) manda(k); });

  let rec = null;
  $('mic').onclick = () => {
    const Rec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Rec) return $('detto').textContent = 'Microfono non supportato da questo browser: usa la tastiera.';
    if (rec) return rec.stop();
    let testo = '';
    rec = new Rec(); rec.lang = 'it-IT'; rec.interimResults = true;
    rec.onresult = e => $('detto').textContent = testo = [...e.results].map(r => r[0].transcript).join('');
    rec.onerror = () => $('detto').textContent = 'Microfono non disponibile: controlla il permesso.';
    rec.onend = () => { rec = null; $('mic').classList.remove('ascolta'); if (testo) manda('testo:' + testo); };
    $('mic').classList.add('ascolta'); $('detto').textContent = 'Parla…'; rec.start();
  };

  if (!room) return $('stato').textContent = 'Inquadra il QR mostrato sulla TV.';
  let salutato = false;
  RF.net.on(root+'/state', s => {
    $('stato').textContent = s ? `Collegato alla TV, stanza ${room}` : 'Partita chiusa: inquadra il nuovo QR.';
    if (s && !salutato) { salutato = true; RF.net.set(root+'/keyboard', Date.now()); }
  });
})();
