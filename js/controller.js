const $ = id => document.getElementById(id), {net} = RF;
// In prova locale ogni scheda e un giocatore diverso
const store = RF.test ? {} : RF.mock ? sessionStorage : localStorage;
const id = RF.test ? 'test'+RF.player : store.rfid ||= Math.random().toString(36).slice(2,10);
let room, seat, S, players = {}, sent = -1, listening = '', stato, posti;

$('room').value = new URLSearchParams(location.search).get('room') || store.rfroom || '';
$('name').value = store.rfname || '';

$('join').onsubmit = async e => {
  e.preventDefault();
  const code = $('room').value.trim().toUpperCase(), name = $('name').value.trim();
  try {
    if (!/^[A-Z0-9]{6}$/.test(code) || !await net.get(`rooms/${code}/state`)) throw Error('Stanza non trovata. Controlla il codice sulla TV.');
    let mine;
    const ok = await net.tx(`rooms/${code}/players`, v => {
      v = v || {};
      const all = ['p1','p2','p3'];
      mine = all.find(k => v[k]?.id === id) || (RF.test && !v['p'+RF.player] && 'p'+RF.player) || all.find(k => v[k] && !v[k].online && v[k].name.toLowerCase() === name.toLowerCase()) || all.find(k => !v[k]);
      if (!mine) return;
      v[mine] = {id, name, online:true};
      return v;
    });
    if (!ok) throw Error('Stanza piena.');
    room = code; seat = +mine.slice(1); sent = -1; $('error').textContent = ''; store.rfroom = code; store.rfname = name;
    $('join').hidden = true; $('play').hidden = false;
    net.presence(`rooms/${code}/players/${mine}/online`);
    if (listening !== code) {
      listening = code; S = null; players = {}; stato = posti = undefined;
      net.on(`rooms/${code}/state`, v => { if (room === code) { stato = v; aggiorna(); } });
      net.on(`rooms/${code}/players`, v => { if (room === code) { posti = v || {}; aggiorna(); } });
    } else aggiorna();
  } catch(x) { $('error').textContent = x.message; }
};
// Si disegna solo con dati completi, altrimenti il posto sembra liberato
function aggiorna(){
  if (stato === undefined || posti === undefined) return;
  const me = posti['p'+seat];
  if (me && !me.id && me.online) return; // è arrivata solo la presenza
  S = stato; players = posti; render();
}
$('rename').onclick = () => {
  const n = prompt('Nuovo nome', players['p'+seat].name)?.trim().slice(0,18);
  if (n) { store.rfname = n; net.set(`rooms/${room}/players/p${seat}/name`, n); }
};

// Un solo invio per ogni turnId
function send(type, value = ''){
  if (sent === S.turnId) return;
  sent = S.turnId;
  net.set(`rooms/${room}/actions/${Date.now()}-${seat}`, {seat, id, type, value, turnId:S.turnId})
    .catch(() => { sent = -1; render(); });
  render();
}
document.querySelectorAll('[data-a]').forEach(b => b.onclick = () => send(b.dataset.a));
$('keys').onclick = e => { if (e.target.dataset.l) send('letter', e.target.dataset.l); };
$('solve').onsubmit = e => { e.preventDefault(); const v = $('answer').value.trim(); if (v) { send('solve', v); $('answer').value = ''; } };

function render(){
  if (!seat) return;
  const me = players['p'+seat];
  if (!S || !me || me.id !== id) {
    seat = 0; $('join').hidden = false; $('play').hidden = true;
    $('error').textContent = 'Posto liberato o partita chiusa. Rientra.';
    return;
  }
  const k = 'p'+seat, p = S.phase, my = S.turn === seat && !S.paused && !['LOBBY','FINISHED','BOARD_SOLVED','SPINNING'].includes(p);
  $('me').textContent = `${me.name}: totale ${S.score[k]} | parziale ${S.round[k]}`;
  $('status').textContent = p === 'LOBBY' ? 'Sei dentro. Attendi l’inizio.' : S.paused ? 'In pausa' : p === 'FINISHED' ? 'Partita finita' : my ? 'Tocca a te!' : 'Attendi il tuo turno';
  if (S.turn === seat && !S.paused) {
    if (p === 'SPINNING') $('status').textContent = 'La ruota gira…';
    if (p === 'PICK_CONSONANT') $('status').textContent = `${S.value} punti per lettera`;
  }
  $('feedback').textContent = S.msg;
  $('turn').hidden = !my;
  document.querySelector('[data-a=clue]').hidden = S.hintMode !== 'pay';
  document.querySelector('[data-a=clue]').textContent = `💡 Compra indizio (${S.hintPrice ?? 500} totali)`;
  const busy = sent === S.turnId, pick = /^PICK/.test(p);
  const out = String(S.out || '').includes(seat);
  $('buzz').hidden = p !== 'BUZZ' || S.paused || out; $('buzz').disabled = busy;
  if (p === 'BUZZ' && !S.paused) $('status').textContent = out ? 'Escluso da questo tabellone' : 'Prenotati!';
  $('turn').hidden = !my || p === 'BUZZ';
  document.querySelector('[data-a=pass]').hidden = p === 'ANSWER' || p === 'FINAL';
  $('main').hidden = p !== 'IDLE'; $('keys').hidden = !pick; $('solve').hidden = !['GUESSING','ANSWER','FINAL'].includes(p);
  // La TV conosce la frase: il telefono controlla solo saldo e lettere gia usate
  document.querySelector('[data-a=vowel]').textContent = `🅰️ Compra vocale (${S.cost})`;
  if (pick) $('keys').innerHTML = [...(p === 'PICK_VOWEL' ? RF.VOWELS : RF.CONS)].map(l => `<button data-l="${l}" ${S.used.includes(l) || busy ? 'disabled' : ''}>${l}</button>`).join('');
  $('turn').querySelectorAll('[data-a],#solve button').forEach(b => b.disabled = busy || (b.dataset.a === 'clue' && (S.hintOn || S.score[k] < (S.hintPrice ?? 500))) || (b.dataset.a === 'start' && (S.round[k] < 500 || S.initials)) || (b.dataset.a === 'vowel' && (S.round[k] < S.cost || [...RF.VOWELS].every(l => S.used.includes(l)))));
}

if (RF.test) net.on('testRoom', code => {
  if (!code) return;
  $('room').value = code; $('name').value = 'Giocatore ' + RF.player;
  $('join').requestSubmit();
});
