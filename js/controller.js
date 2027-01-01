const $ = id => document.getElementById(id), {net} = RF;
// In prova locale ogni scheda e un giocatore diverso
const store = RF.test ? {} : RF.mock ? sessionStorage : localStorage;
const id = RF.test ? 'test'+RF.player : store.rfid ||= Math.random().toString(36).slice(2,10);
let room, seat, S, players = {}, sent = -1, listening = '', stato, posti;
// aperta = turno in cui si è toccato "Scegli consonante"; scadenza = fine del turno secondo l'orologio del telefono
let aperta = -1, scadenza = 0, restano = -1, ultimo = '';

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
      net.on(`rooms/${code}/state`, v => { if (room === code) { stato = v; orologio(v); aggiorna(); } });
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
// La TV manda i millisecondi rimasti: così non conta se gli orologi dei due dispositivi sono diversi
function orologio(v){
  const ora = [room, v?.turnId, v?.left, v?.paused].join();
  if (ora === ultimo) return;
  ultimo = ora; restano = v?.left ?? -1; scadenza = Date.now() + restano;
}
function secondi(){
  const el = $('secondi');
  const vedo = !!S && restano >= 0 && (S.turn === seat || S.phase === 'BUZZ') && !['LOBBY','SPINNING','BOARD_SOLVED','FINISHED'].includes(S.phase);
  el.hidden = !vedo;
  if (!vedo) return;
  const n = Math.ceil(Math.max(0, S.paused ? restano : scadenza - Date.now()) / 1000);
  el.textContent = `⏱ ${n}s`;
  el.classList.toggle('poco', n <= 10 && !S.paused);
}
setInterval(secondi, 200);
$('lettere').onclick = () => { aperta = S.turnId; render(); };
$('indietro').onclick = () => { aperta = -1; render(); };
$('annulla').onclick = () => send('annulla');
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
  $('pannello').hidden = p === 'LOBBY';
  $('nome').textContent = me.name;
  $('me').textContent = `Totale ${S.score[k]} | Parziale ${S.round[k]}`;
  $('status').textContent = p === 'LOBBY' ? 'Sei dentro. Attendi l’inizio.' : S.paused ? 'In pausa' : p === 'FINISHED' ? 'Partita finita' : my ? 'Tocca a te!' : 'Attendi il tuo turno';
  if (S.turn === seat && !S.paused) {
    if (p === 'SPINNING') $('status').textContent = 'La ruota gira…';
    if (p === 'PICK_CONSONANT') $('status').textContent = `${S.value} punti per lettera`;
  }
  $('feedback').textContent = S.msg;
  const busy = sent === S.turnId, out = String(S.out || '').includes(seat);
  $('buzz').hidden = p !== 'BUZZ' || S.paused || out; $('buzz').disabled = busy;
  if (p === 'BUZZ' && !S.paused) $('status').textContent = out ? 'Escluso da questo tabellone' : 'Prenotati!';
  // i sei comandi restano sempre in vista nei round con la ruota; negli altri compaiono solo quelli che servono
  const ruota = /^(IDLE|SPINNING|PICK_CONSONANT|PICK_VOWEL|GUESSING|BOARD_SOLVED)$/.test(p) && !['triplete','finale','ultimo'].includes(S.mode);
  $('turn').hidden = p === 'LOBBY' || p === 'FINISHED' || p === 'BUZZ' || (!ruota && !my);
  const lettere = my && (p === 'PICK_VOWEL' || (p === 'PICK_CONSONANT' && aperta === S.turnId));
  const soluzione = my && ['GUESSING','ANSWER','FINAL'].includes(p);
  $('keys').hidden = !lettere; $('solve').hidden = !soluzione;
  $('indietro').hidden = !(lettere && p === 'PICK_CONSONANT');
  // La TV conosce la frase: il telefono controlla solo saldo e lettere gia usate
  $('keys').innerHTML = lettere ? [...(p === 'PICK_VOWEL' ? RF.VOWELS : RF.CONS)].map(l => `<button data-l="${l}" ${S.used.includes(l) || busy ? 'disabled' : ''}>${l}</button>`).join('') : '';

  const express = S.express === seat, idle = p === 'IDLE', rapida = express && p === 'PICK_CONSONANT', prezzo = S.hintPrice ?? 500;
  const puo = {
    spin: idle && !express,
    vowel: (idle || rapida) && S.round[k] >= S.cost && ![...RF.VOWELS].every(l => S.used.includes(l)),
    clue: idle && S.hintMode === 'pay' && !S.hintOn && S.score[k] >= prezzo,
    pass: !express,
    guess: idle || rapida,
    start: true
  };
  const tasto = a => document.querySelector(`#main [data-a=${a}]`);
  tasto('vowel').textContent = `🅰️ Compra vocale (${S.cost})`;
  tasto('clue').textContent = `💡 Compra indizio (${prezzo})`;
  for (const [a, ok] of Object.entries(puo)) {
    const b = tasto(a);
    b.hidden = !ruota || ((lettere || soluzione) && a !== 'pass');
    b.disabled = busy || !my || (ruota && !ok);
  }
  if (p === 'ANSWER' || p === 'FINAL') tasto('pass').hidden = true;
  if (!(idle && !S.initials && S.round[k] >= 500)) tasto('start').hidden = true;
  $('lettere').hidden = !ruota || lettere || soluzione;
  $('lettere').disabled = busy || !my || p !== 'PICK_CONSONANT';
  $('solve').querySelectorAll('button').forEach(b => b.disabled = busy);
  // mentre tenta la soluzione: Invia al posto di Passa, X in alto a destra per tornare indietro
  const tenta = my && p === 'GUESSING';
  if (tenta) tasto('pass').hidden = true;
  $('inviaSol').hidden = $('annulla').hidden = !tenta;
  $('inviaSol').disabled = $('annulla').disabled = busy;
  $('solve').querySelector('button:not(#mic)').hidden = tenta;
  // cornice gialla sul prossimo passo
  tasto('spin').classList.toggle('ora', !tasto('spin').disabled);
  $('lettere').classList.toggle('ora', !$('lettere').disabled);
  secondi();
}

if (RF.test) net.on('testRoom', code => {
  if (!code) return;
  $('room').value = code; $('name').value = 'Giocatore ' + RF.player;
  $('join').requestSubmit();
});
