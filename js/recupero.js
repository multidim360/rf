// Disconnessioni e passaggio della partita su un'altra TV
(() => {
  const base_ = {publish, open_, createGame, render};
  const me = Math.random().toString(36).slice(2), enc = new TextEncoder();
  const root = () => `rooms/${H.code}`;
  const active = () => !['LOBBY','FINISHED'].includes(H.S.phase);

  // copia cifrata della partita: senza password non si leggono le soluzioni
  let cache = {};
  async function cryptoKey(pwd, code){
    if (cache.id !== code+pwd) {
      const raw = await crypto.subtle.importKey('raw', enc.encode(pwd), 'PBKDF2', false, ['deriveKey']);
      cache = {id:code+pwd, key: await crypto.subtle.deriveKey({name:'PBKDF2', salt:enc.encode('ruota'+code), iterations:150000, hash:'SHA-256'}, raw, {name:'AES-GCM', length:256}, false, ['encrypt','decrypt'])};
    }
    return cache.key;
  }
  const b64 = buf => btoa(Array.from(new Uint8Array(buf), c => String.fromCharCode(c)).join(''));
  const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  async function backup(){
    if (!H?.key) return;
    const iv = crypto.getRandomValues(new Uint8Array(12)), code = H.code, json = JSON.stringify(H);
    const data = await crypto.subtle.encrypt({name:'AES-GCM', iv}, await cryptoKey(H.key, code), enc.encode(json));
    await RF.net.set(`rooms/${code}/backup`, {iv:b64(iv), data:b64(data)});
  }
  publish = function(){
    H.savedAt = Date.now();
    const done = base_.publish();
    backup().catch(() => {});
    return done;
  };
  createGame = async function(boards){
    await base_.createGame(boards);
    if (H) { H.key = $('recoveryKey').value; publish(); }
  };

  // chi riprende riparte in pausa, con i tempi fermi all'ultimo salvataggio
  function resumeWith(h){
    H = h;
    if (active() && !H.S.paused) { H.S.paused = true; H.S.pausedAt = H.savedAt || Date.now(); H.S.msg = 'Partita ripresa: premi Riprendi.'; }
    publish(); open_();
  }
  function setPause(value){
    const S = H.S;
    if (S.paused && !value) { const d = Date.now()-S.pausedAt; for (const t of ['turnEnd','gameEnd','spinEnd','nextAt','revealAt','hintAt','runAt']) if (S[t]) S[t] += d; }
    if (!S.paused && value) S.pausedAt = Date.now();
    S.paused = value;
  }

  open_ = function(){
    base_.open_();
    const r = root();
    let wasOnline = {}, autoPaused = 0;
    RF.net.set(r+'/host', me).then(() => {
      RF.net.on(r+'/host', v => {
        if (!v || v === me) return;
        localStorage.removeItem(SAVE); sessionStorage.setItem('rfmoved', '1'); location.reload();
      });
    });
    RF.net.presence(r+'/tv');
    RF.net.on(r+'/tv', v => { if (v === false) RF.net.set(r+'/tv', true); });
    RF.net.on(r+'/players', v => {
      const S = H.S, k = 'p'+S.turn, online = v?.[k]?.online;
      // pausa automatica se si scollega chi ha il turno, e ripresa quando torna
      if (active() && S.phase !== 'BUZZ' && !S.paused && wasOnline[k] && online === false) {
        setPause(true); autoPaused = S.turn; S.msg = `${v[k].name} si è disconnesso: partita in pausa.`; publish();
      } else if (autoPaused && v?.['p'+autoPaused]?.online) {
        autoPaused = 0;
        if (S.paused) { setPause(false); S.msg = 'Di nuovo collegato, si continua.'; publish(); }
      }
      wasOnline = Object.fromEntries(Object.entries(v || {}).map(([id,p]) => [id, p.online]));
    });
    setInterval(() => { if (active()) publish(); }, 5000);
  };

  // ---- Comandi ----
  $('pause').insertAdjacentHTML('afterend', '<button data-cmd="passturn" id="passTurn" hidden>Passa turno</button>');
  $('passTurn').onclick = () => { setPause(false); H.S.turnEnd = 1; };
  render = function(){
    base_.render();
    if (H) $('passTurn').hidden = !['IDLE','PICK_CONSONANT','PICK_VOWEL','GUESSING','ANSWER','ULT_LETTER','ULT_SOLVE'].includes(H.S.phase);
  };
  $('create').insertAdjacentHTML('beforebegin', '<p><label>Password di recupero (per cambiare TV) <input id="recoveryKey" type="password" maxlength="30"></label></p>');
  $('scaletta').closest('.row').before($('recoveryKey').closest('p'));
  $('setup').insertAdjacentHTML('beforeend', '<div class="box"><h2>Cambio TV: continua una partita</h2><div class="row"><input id="oldCode" type="text" placeholder="Codice stanza" maxlength="6"><input id="oldKey" type="password" placeholder="Password di recupero"><button id="takeover">Continua qui</button></div><p id="takeMsg" class="err"></p></div>');
  $('takeover').onclick = async () => {
    const code = $('oldCode').value.trim().toUpperCase(), pwd = $('oldKey').value;
    try {
      const copy = await RF.net.get(`rooms/${code}/backup`);
      if (!copy) throw Error('Nessuna partita salvata con questo codice.');
      const data = await crypto.subtle.decrypt({name:'AES-GCM', iv:unb64(copy.iv)}, await cryptoKey(pwd, code), unb64(copy.data))
        .catch(() => { throw Error('Password errata.'); });
      resumeWith(JSON.parse(new TextDecoder().decode(data)));
    } catch(e) { $('takeMsg').textContent = e.message; }
  };
  $('resume').onclick = () => resumeWith(JSON.parse(localStorage.getItem(SAVE)));
  if (sessionStorage.getItem('rfmoved')) { sessionStorage.removeItem('rfmoved'); $('error').textContent = 'La partita è passata su un’altra TV.'; }
})();

// La X del telefono annulla il tentativo di soluzione e riporta ai comandi di prima
(() => {
  const avanti = act;
  act = function(a){
    const S = H.S;
    if (a.type === 'annulla') {
      if (S.phase !== 'GUESSING' || !S.indietro || S.paused || a.turnId !== S.turnId || a.seat !== S.turn || players['p'+a.seat]?.id !== a.id) return;
      const {fase, msg, resto} = S.indietro;
      phase(fase, msg);
      // il tempo del turno riparte da dov'era, non da capo
      if (resto) S.turnEnd = Date.now() + resto;
      return publish();
    }
    const prima = {fase:S.phase, msg:S.msg, resto:S.turnEnd ? Math.max(1000, S.turnEnd - Date.now()) : 0};
    avanti(a);
    if (a.type === 'guess' && prima.fase !== 'GUESSING' && H.S.phase === 'GUESSING') H.S.indietro = prima;
  };
})();
