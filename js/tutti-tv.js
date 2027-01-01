// Partita "tutti dalla TV": niente telefoni, il giocatore di turno usa il Menu giocatore
(() => {
  $('setup').querySelector('#create').insertAdjacentHTML('beforebegin', `<div class="box" id="modo"><h2>Come si gioca?</h2>
    <div class="row"><label><input type="radio" name="modo" checked> 📱 Ogni giocatore con il suo dispositivo</label><label><input type="radio" name="modo" id="modoTv"> 📺 Tutti dalla TV</label></div>
    <div class="row" id="nomiTv" hidden>${[1,2,3].map(n => `<input type="text" maxlength="18" value="Giocatore ${n}" aria-label="Nome giocatore ${n}">`).join('')}</div></div>`);
  // il riquadro va in cima, così si sceglie prima di avviare qualsiasi partita
  ($('back') || $('setup').firstElementChild).after($('modo'));
  $('modo').onchange = () => $('nomiTv').hidden = !$('modoTv').checked;

  $('sinistra').insertAdjacentHTML('beforeend', '<button id="prenotaBtn" hidden>🔔 Prenota</button>');
  document.body.insertAdjacentHTML('beforeend', `<div id="giocatore" role="group" aria-label="Comandi del giocatore" hidden></div><div id="scelta" role="dialog" aria-modal="true" aria-labelledby="sceltaTitolo" hidden><h2 id="sceltaTitolo"></h2>
    <div id="griglia"></div>
    <form id="tvSolve"><input type="text" id="tvAnswer" placeholder="Scrivi la soluzione" autocapitalize="characters" autocomplete="off"><button type="button" id="tvMic" aria-label="Detta la soluzione"><svg class="icona" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="9" y="2" width="6" height="12" rx="3" fill="currentColor"/><path d="M5 11a7 7 0 0 0 14 0M12 18v4M8 22h8"/></svg></button><button>✅ Invia</button></form>
    <p id="tvNota"></p><button type="button" id="sceltaChiudi">✕ Chiudi</button></div>`);

  let aperta = null, turno = 0, avvio = false, rec = null, disegnato = '', momento = '', prima = '';
  const manda = (type, value = '') => { const S = H.S; act({seat:S.turn, id:players['p'+S.turn]?.id, turnId:S.turnId, type, value}); };
  const PICK = /^(PICK_CONSONANT|PICK_VOWEL|DOUBLE_PICK|ULT_LETTER|F_PICK)$/, SOLVE = /^(GUESSING|ANSWER|FINAL|DOUBLE_PLAY|ULT_SOLVE|F_PLAY)$/;
  const lettere = S => PICK.test(S.phase) || (S.phase === 'F_PLAY' && S.fname === 'Ruba secondi');

  function disegnaMenu(){
    const S = H.S, p = S.phase, k = 'p'+S.turn, idle = p === 'IDLE', off = S.paused || p === 'FINISHED';
    const b = (g, testo, ok, v = '') => `<button data-g="${g}" data-v="${v}" ${ok && !off ? '' : 'disabled'}>${testo}</button>`;
    let h = `<strong>${esc(players[k]?.name || '')}</strong>`;
    {
      const express = S.express === S.turn;
      h += b('spin', '🎡 Gira la ruota', idle && !express)
        + b('lettere', '<span class="sigla">CNT</span> Scegli consonante', p === 'PICK_CONSONANT')
        + b('vowel', `🅰️ Compra vocale (${S.cost})`, p === 'PICK_VOWEL' || ((idle || (express && p === 'PICK_CONSONANT')) && S.round[k] >= S.cost))
        + b('clue', '💡 Compra indizio (500)', idle && S.hintMode === 'pay' && !S.hintOn && S.score[k] >= 500)
        + b('pass', '⏭️ Passa', !express && /^(IDLE|PICK_CONSONANT|PICK_VOWEL|GUESSING|DOUBLE_PLAY|ULT_SOLVE|ULT_LETTER|F_PLAY)$/.test(p))
        + b('guess', '✅ Dai la soluzione', idle || SOLVE.test(p) || (express && p === 'PICK_CONSONANT'));
      // comandi delle modalità speciali, visibili solo quando servono
      if (idle && !S.initials && S.round[k] >= 500) h += b('start', '🔡 Chiedi l’inizio (500)', true);
      if (p === 'MYSTERY') h += b('tieni', `💰 Tieni ${1000*S.pending}`, true) + b('gira', '❓ Gira lo spicchio', true);
      if (p === 'EXPRESS_CHOICE') h += b('si', '🚄 Attiva Express', true) + b('no', '▶ Continua normale', true);
      if (p === 'DOUBLE_OFFER') h += b('si', `✖️ Raddoppio ${S.dbl}`, true) + b('no', '✋ No, grazie', true);
      if (/^(DOUBLE_PICK|ULT_LETTER|F_PICK)$/.test(p) || (p === 'F_PLAY' && S.fname === 'Ruba secondi')) h += b('lettere', '🔤 Scegli le lettere', true);
      if (p === 'F_BREAK') h += b('go', '▶ Prossimo tabellone', true);
      if (p === 'F_ENV') {
        const free = [0,1,2].filter(i => S.results[i] === 'v' && !(S.gone || []).includes(i));
        h += S.open >= 0 ? b('keep', `✉️ Tengo ${S.shown[S.open]} punti`, true) + (free.length > 1 ? b('other', '🔁 Apro un’altra', true) : '') : free.map(i => b('open', `✉️ Apri busta ${i+1}`, true, i)).join('');
      }
    }
    // si ridisegna solo se cambia, senza perdere la selezione del telecomando
    const box = $('giocatore');
    if (h === disegnato) return;
    const scelto = box.contains(document.activeElement) ? document.activeElement.dataset.g : null;
    box.innerHTML = disegnato = h;
    if (scelto) (box.querySelector(`[data-g="${scelto}"]:not(:disabled)`) || box.querySelector('button:not(:disabled)'))?.focus();
  }
  function chiudi(){
    // chiuso senza assegnare la prenotazione: il tabellone riprende
    if (aperta === 'prenota' && H.S.phase === 'BUZZ' && H.S.paused) { aperta = null; $('pause').click(); }
    aperta = null; rec?.stop(); $('scelta').hidden = true; }
  function scelta(tipo){
    aperta = tipo; turno = H.S.turn; $('tvAnswer').value = ''; $('tvNota').textContent = '';
    disegnaScelta();
    setTimeout(() => (tipo === 'soluzione' ? $('tvAnswer') : $('griglia').querySelector('button:not(:disabled)'))?.focus(), 60);
  }
  function disegnaScelta(){
    if (!aperta) return;
    const S = H.S, p = S.phase, solve = aperta === 'soluzione';
    $('griglia').classList.toggle('giocatori', aperta === 'prenota');
    if (aperta === 'prenota') {
      if (p !== 'BUZZ') return chiudi();
      $('scelta').hidden = false; $('tvSolve').hidden = true; $('griglia').hidden = false;
      $('sceltaTitolo').textContent = '🔔 Chi si è prenotato?';
      $('griglia').innerHTML = Object.keys(players).sort().map(q => {
        const fuori = String(S.out).includes(q.slice(1));
        return `<button class="${q}" data-n="${q.slice(1)}" ${fuori ? 'disabled' : ''}>${esc(players[q].name)}${fuori ? ' (escluso)' : ''}</button>`;
      }).join('');
      return;
    }
    if (S.paused || S.turn !== turno || !(solve ? SOLVE.test(p) : lettere(S))) return chiudi();
    $('scelta').hidden = false; $('tvSolve').hidden = !solve; $('griglia').hidden = solve;
    $('sceltaTitolo').textContent = `${players['p'+S.turn]?.name}: ${solve ? 'dai la soluzione' : p === 'PICK_VOWEL' ? 'scegli la vocale' : p === 'PICK_CONSONANT' ? 'scegli la consonante' : 'scegli le lettere'}`;
    if (solve) return;
    const picks = String(S.picks || ''), nv = [...picks].filter(c => RF.VOWELS.includes(c)).length;
    const elenco = p === 'PICK_VOWEL' ? RF.VOWELS : p === 'PICK_CONSONANT' ? RF.CONS : 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    const maxC = p === 'DOUBLE_PICK' ? 4 : p === 'F_PICK' ? 3 : 99;
    $('griglia').innerHTML = [...elenco].map(l => {
      const pieno = maxC < 99 && (RF.VOWELS.includes(l) ? nv >= 1 : picks.length-nv >= maxC);
      return `<button data-l="${l}" ${pieno || S.used.includes(l) || picks.includes(l) ? 'disabled' : ''}>${l}</button>`;
    }).join('');
  }

  $('prenotaBtn').onclick = () => {
    aperta = 'prenota';
    // il gioco si ferma mentre il conduttore assegna il turno
    if (H.S.paused) disegnaScelta(); else $('pause').click();
    setTimeout(() => $('griglia').querySelector('button:not(:disabled)')?.focus(), 60);
  };
  $('giocatore').onclick = e => {
    const b = e.target.closest('button'); if (!b) return;
    const g = b.dataset.g, S = H.S;
    // il gioco si ferma mentre il conduttore assegna il turno
    if (g === 'lettere') return scelta('lettere');
    if (g === 'vowel') { if (S.phase !== 'PICK_VOWEL') manda('vowel'); return scelta('lettere'); }
    if (g === 'guess') { if (!SOLVE.test(S.phase)) manda('guess'); return scelta('soluzione'); }
    manda(g, b.dataset.v);
  };
  $('griglia').onclick = e => {
    const n = +e.target.dataset.n;
    if (n) {
      aperta = null; $('scelta').hidden = true;
      if (H.S.paused) $('pause').click();
      act({seat:n, id:players['p'+n]?.id, turnId:H.S.turnId, type:'buzz'});
      // assegnato il turno, si apre subito la soluzione
      return scelta('soluzione');
    }
    const l = e.target.dataset.l; if (!l) return;
    const multi = /^(DOUBLE_PICK|F_PICK)$/.test(H.S.phase);
    if (!multi) chiudi();
    manda('letter', l);
  };
  $('tvSolve').onsubmit = e => { e.preventDefault(); const v = $('tvAnswer').value.trim(); if (v) { chiudi(); manda('solve', v); } };
  $('tvMic').onclick = () => {
    const Rec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Rec) { $('tvAnswer').focus(); $('tvNota').textContent = 'Questo browser non supporta la dettatura: scrivi la risposta.'; return; }
    if (rec) return rec.stop();
    rec = new Rec(); rec.lang = 'it-IT'; rec.interimResults = true;
    rec.onresult = e => $('tvAnswer').value = RF.pulisci([...e.results].map(r => r[0].transcript).join(''));
    rec.onerror = () => $('tvNota').textContent = 'Microfono non disponibile: controlla il permesso o scrivi la risposta.';
    rec.onend = () => { rec = null; $('tvMic').classList.remove('ascolta'); };
    $('tvNota').textContent = 'Parla, controlla il testo e premi Invia.'; $('tvMic').classList.add('ascolta'); rec.start();
  };
  $('sceltaChiudi').onclick = chiudi;
  addEventListener('keydown', e => { if (e.key === 'Escape') chiudi(); });

  // il selettore resta sui comandi del giocatore, salvo quando è aperto un altro pannello
  const fuoco = () => setTimeout(() => {
    if ($('giocatore').hidden || ['help','scelta','regia','kbqr'].some(id => $(id) && !$(id).hidden)) return;
    if (!$('giocatore').contains(document.activeElement)) $('giocatore').querySelector('button:not(:disabled)')?.focus({preventScroll:true});
  }, 100);
  for (const id of ['sceltaChiudi','helpClose','menuBtn']) $(id)?.addEventListener('click', fuoco);
  addEventListener('keydown', e => { if (e.key === 'Escape') fuoco(); });

  const base_ = render;
  render = function(){
    base_();
    if (!H) return;
    const lobby = H.S.phase === 'LOBBY';
    if (lobby && H.tv === undefined) H.tv = $('modoTv').checked;
    if (H.tv && lobby) {
      // siede i giocatori e parte subito, senza QR
      if (!H.seduti) {
        H.seduti = true;
        let nomi = [...$('nomiTv').children].map(i => i.value.trim()).filter(Boolean);
        if (!nomi.length) nomi = ['Giocatore 1'];
        RF.net.set(`rooms/${H.code}/players`, Object.fromEntries(nomi.map((name,i) => ['p'+(i+1), {id:'tv'+(i+1), name, online:true}])));
      } else if (!avvio && Object.keys(players).length) { avvio = true; setTimeout(() => $('start').click()); }
    }
    if (H.tv && $('wheelview').parentElement !== document.body) document.body.append($('wheelview'));
    const gioco = H.tv && !lobby && H.S.phase !== 'FINISHED';
    // nel Triplete Prenota resta sempre in vista; si attiva quando ci si può prenotare
    $('prenotaBtn').hidden = !gioco || H.S.mode !== 'triplete';
    $('prenotaBtn').disabled = H.S.phase !== 'BUZZ';
    // i comandi stanno sempre in vista a destra: il gioco si restringe per fargli posto
    const cambia = $('giocatore').hidden === gioco;
    $('giocatore').hidden = !gioco;
    if (gioco) disegnaMenu();
    if (cambia) dispatchEvent(new Event('resize'));
    if (!gioco) { chiudi(); return; }
    disegnaScelta();
    // finita l'animazione della ruota si apre da sola la scelta della lettera
    if (prima === 'SPINNING' && H.S.phase === 'PICK_CONSONANT' && !H.S.paused) scelta('lettere');
    prima = H.S.phase;
    // a ogni cambio di situazione il selettore torna sui comandi
    const ora = [H.code, H.S.idx, H.S.turnId, H.S.phase, H.S.paused].join();
    if (ora !== momento) { momento = ora; fuoco(); }
  };
})();
