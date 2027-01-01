// La TV e l'unica autorita: i telefoni inviano azioni, la TV le convalida.
// La soluzione resta solo su questo dispositivo finche non viene scoperta.
const $ = id => document.getElementById(id), {net} = RF, SAVE = RF.test ? 'rfhost_test' : 'rfhost';
if (RF.test) $('turnSec').value = 0;
const esc = s => String(s).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
let H = null, players = {}, cats = [];

async function loadCats(){
  try {
    const json = async f => { const r = await fetch('categories/'+f, {cache:'no-store'}); if (!r.ok) throw Error(f+' non trovato'); return r.json(); };
    for (const f of await json('index.json')) {
      cats.push(await json(f));
    }
    // Le categorie salvate online sostituiscono quelle con lo stesso nome
    const online = RF.mock ? null : await net.get('categories').catch(() => null);
    for (const c of Object.values(online || {})) cats = [...cats.filter(x => x.category !== c.category), c];
    for (const c of cats) {
      c.boards = c.boards.map(b => ({id:b.id || RF.boardId(c.category, b.phrase), mode:b.mode || 'classic', bonus:1000, extraPhrase:RF.upper(b.extraPhrase), extraTitle:b.extraTitle || '', category:c.category, title:b.title, schema:b.schema || '', hint:b.hint||'', phrase:RF.upper(b.phrase)})).filter(b => b.phrase && RF.fitsMode(b.phrase, b.mode, b.schema));
    }
    $('cats').innerHTML = cats.map((c,i) => `<label><input type="checkbox" value="${i}" checked> ${esc(c.category)} (${c.boards.length})</label>`).join('');
  } catch(e) { $('error').textContent = 'Categorie non caricate: ' + e.message + '. Usa un server web o GitHub Pages, non file://'; }
}

$('create').onclick = async () => {
  const pool = [...document.querySelectorAll('#cats :checked')].flatMap(x => cats[x.value].boards);
  if (!pool.length) return $('error').textContent = 'Scegli almeno una categoria.';
  for (let i = pool.length-1; i > 0; i--) { const j = Math.random()*(i+1)|0; [pool[i],pool[j]] = [pool[j],pool[i]]; }
  createGame(pool.slice(0, Math.max(1, +$('nBoards').value || 1)));
};
// i campi dell'indizio compaiono solo per la scelta che li usa
const hintFields = () => { $('hintSecBox').hidden = $('hints').value !== 'time'; $('hintPriceBox').hidden = $('hints').value !== 'pay'; };
$('hints').addEventListener('change', hintFields); hintFields();
const bonusFields = () => {
  const letter = $('bonusType').value === 'letter';
  $('bonus').closest('label').hidden = letter; $('bonusLetter').closest('label').hidden = !letter;
};
$('bonusType').onchange = bonusFields;
async function createGame(boards, x = {}){
  const hintPrice = x.hintPrice ?? Math.max(0, +$('hintPrice').value || 0), hintSec = x.hintSec ?? (+$('hintSec').value || 120);
  const code = Array.from({length:6}, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[Math.random()*32|0]).join('');
  H = {code, boards, opt:{game:+$('gameMin').value*60000, turn:+$('turnSec').value*1000, cost:+$('cost').value, bonus:+$('bonus').value, bonusType:$('bonusType').value, bonusLetter:+$('bonusLetter').value, hints:$('hints').value, solve:x.solve === undefined ? undefined : x.solve*1000, hintPrice, hintSec},
    S:{phase:'LOBBY', turn:1, turnId:0, idx:0, total:boards.length, hintMode:$('hints').value, hintPrice, out:'', buste:0, used:'', wrong:'', angle:0, cost:+$('cost').value,
       round:{p1:0,p2:0,p3:0}, score:{p1:0,p2:0,p3:0}, jolly:{p1:0,p2:0,p3:0}, value:0, msg:'', paused:false}};
  try { await publish(); open_(); if (RF.test) net.set('testRoom', code); } catch(e) { $('error').textContent = 'Firebase: ' + e.message; }
};

function publish(){
  // millisecondi rimasti per il turno, da mostrare sui telefoni (-1 = nessun limite)
  const S = H.S, ref = S.paused ? S.pausedAt : Date.now();
  const corre = S.phase === 'F_PLAY' && S.runAt, fine = corre ? S.runAt + S.bank : S.turnEnd;
  S.left = fine ? Math.max(0, Math.min(fine - ref, corre ? S.bank : Infinity)) : -1;
  localStorage.setItem(SAVE, JSON.stringify(H));
  render();
  return net.set(`rooms/${H.code}/state`, H.S);
}

function open_(){
  const root = `rooms/${H.code}`, url = new URL('controller.html?room='+H.code, location.href).href;
  $('code').textContent = H.code; $('link').href = $('link').textContent = url;
  $('qr').innerHTML = ''; new QRCode($('qr'), {text:url, width:220, height:220});
  $('mockNote').hidden = !RF.mock;
  net.on(root+'/players', v => { players = v || {}; render(); });
  net.on(root+'/actions', v => Object.keys(v||{}).sort().forEach(k => {
    net.set(`${root}/actions/${k}`, null);
    if (!H.done?.includes(k)) { H.done = [...(H.done||[]).slice(-30), k]; act(v[k]); }
  }));
  setInterval(tick, 200);
  render();
}

// Cambia fase: turnId invalida i doppi click
function phase(p, msg){
  const S = H.S; S.phase = p; S.turnId++; if (msg !== undefined) S.msg = msg;
  const solving = p === 'GUESSING' && H.opt.solve !== undefined;
  S.turnEnd = solving ? (H.opt.solve ? Date.now()+H.opt.solve : 0) : H.opt.turn && ['IDLE','PICK_CONSONANT','PICK_VOWEL','GUESSING'].includes(p) ? Date.now()+H.opt.turn : 0;
}
const nameOf = n => players['p'+n]?.name || 'Giocatore '+n;
function next(why){
  const order = [1,2,3].map(i => (H.S.turn-1+i)%3+1);
  H.S.turn = order.find(n => players['p'+n]?.online) || order.find(n => players['p'+n]) || H.S.turn;
  phase('IDLE', `${why} Tocca a ${nameOf(H.S.turn)}.`);
}
// Il jolly salva il turno una volta
function miss(why){
  const k = 'p'+H.S.turn;
  if (H.S.jolly[k]) { H.S.jolly[k]--; phase('IDLE', why+' Il jolly salva il turno!'); } else next(why);
}
// Scaletta: puntata completa a fasi
function fromScaletta(j){
  const make = (r, mode, stage, bonus = 0) => {
    const phrase = RF.upper(r.frase);
    if (!RF.layout(phrase)) throw Error('frase troppo lunga: ' + phrase);
    return {mode, stage, bonus, phrase, category:r.categoria, title:r.categoria, hint:r.indizio || ''};
  };
  return [
    ...j.rounds.map(r => r.formato === 'Express' ? make(r,'rapido',r.fase+' - Express') : make(r,'classic',r.fase)),
    ...(j.triplete?.tabelloni || []).map(r => ({...make(r,'triplete',r.parte+' - '+j.triplete.tema_comune,1000), theme:j.triplete.tema_comune})),
    ...(j.ultimo_round ? [make(j.ultimo_round,'ultimo','Ultimo Round',5000)] : []),
    // i tre tabelloni finali hanno lo stesso titolo: il tema comune
    ...(j.fase_finale?.tabelloni || []).map(r => make({...r, categoria:j.fase_finale.tema_comune || j.fase_finale.nome},'finale',j.fase_finale.nome))
  ];
}
const box = document.createElement('div'); box.className = 'box';
box.innerHTML = '<button id="bibbia" style="width:100%;min-height:80px;font-size:1.5em">▶ Gioca una partita completa</button><p>Speciale Biblico: 6 round, Triplete, Ultimo Round e finale.</p><div class="row"><label>Usa un’altra scaletta <input id="scaletta" type="file" accept=".json"></label></div>';
$('nBoards').closest('.box').after(box);
async function playScaletta(load){
  try { await createGame(fromScaletta(await load())); } catch(e) { $('error').textContent = 'Scaletta non valida: ' + e.message; }
}
$('bibbia').onclick = () => playScaletta(async () => (await fetch('scalette/biblica.json', {cache:'no-store'})).json());
$('scaletta').onchange = e => playScaletta(async () => JSON.parse(await e.target.files[0].text()));

const isBuzz = m => m === 'express' || m === 'triplete';
function noWinner(why){
  H.S.mask = H.boards[H.S.idx].phrase;
  phase('BOARD_SOLVED', why); H.S.nextAt = Date.now()+5000;
}
function buzzFail(why){
  const S = H.S; S.out += S.turn;
  if (Object.keys(players).every(k => S.out.includes(k.slice(1)))) return noWinner('Nessuno ha indovinato.');
  phase('BUZZ', why + ' Gli altri possono prenotarsi.'); S.revealAt = Date.now()+1500; S.turnEnd = S.mask.includes('_') ? 0 : Date.now()+8000;
}
// posizione (0, 1, 2) del tabellone dentro il suo Triplete
function tripPos(){
  let n = 0;
  while (H.boards[H.S.idx-n-1]?.mode === 'triplete') n++;
  return n % 3;
}
const blankMask = () => RF.mask(H.boards[H.S.idx].phrase, '');
// Triplete: una casella alla volta; sul terzo, per i primi 30 secondi, lampeggia e sparisce (Superfast)
function revealTriplete(){
  const S = H.S, all = [...H.boards[S.idx].phrase], blank = [...blankMask()];
  const hidden = m => all.map((c,i) => i).filter(i => m[i] === '_');
  const pick = list => list[Math.random()*list.length|0];
  if (S.flashLeft > 0) {
    let free = hidden(blank).filter(i => !H.seen.includes(i));
    if (!free.length) { H.seen = []; free = hidden(blank); }
    const i = pick(free); H.seen.push(i); blank[i] = all[i];
    S.mask = blank.join(''); S.flashing = true; S.flashLeft -= 700; S.revealAt = Date.now()+700;
    return;
  }
  if (S.flashing) { S.flashing = false; S.mask = blank.join(''); S.msg = 'Fine Superfast: ora le lettere restano.'; }
  const mask = [...S.mask], i = pick(hidden(mask));
  if (i !== undefined) mask[i] = all[i];
  S.mask = mask.join(''); S.revealAt = Date.now()+1500;
  if (!S.mask.includes('_')) S.turnEnd = Date.now()+8000;
}
function reveal(){
  if (H.S.mode === 'triplete') return revealTriplete();
  const S = H.S, phrase = H.boards[S.idx].phrase;
  const hidden = [...phrase].filter((c,i) => S.mask[i] === '_').map(RF.base);
  S.revealAt = Date.now() + (S.phase === 'FINAL' ? 4000 : 1500);
  // in finale si scopre al massimo una parte delle lettere
  if (S.phase === 'FINAL' && hidden.length <= phrase.length*.4) return;
  if (!hidden.length) return;
  S.used += hidden[Math.random()*hidden.length|0];
  S.mask = RF.mask(phrase, S.used, S.initials);
  if (S.phase === 'BUZZ' && !S.mask.includes('_')) S.turnEnd = Date.now()+8000;
}

function showHint(){
  const S = H.S; S.hintOn = true; S.hint = H.boards[S.idx].hint || 'Nessun indizio per questo tabellone.';
}
// indizio automatico: a tempo o a metà delle lettere scoperte
function hintDue(){
  const S = H.S;
  if (S.hintOn || S.phase === 'BOARD_SOLVED') return false;
  if (H.opt.hints === 'time') return Date.now() >= S.hintAt;
  const letters = (RF.base(H.boards[S.idx].phrase).match(/[A-Z]/g) || []).length;
  return H.opt.hints === 'half' && S.mask.split('_').length-1 <= letters/2;
}

function loadBoard(){
  const b = H.boards[H.S.idx];
  Object.assign(H.S, {used:'', wrong:'', category:b.category, title:b.title, hint:'', hintOn:false, hintAt:H.opt.hints === 'time' ? Date.now()+(H.opt.hintSec ?? 120)*1000 : 0, mask:RF.mask(b.phrase,''), round:{p1:0,p2:0,p3:0}, nextAt:0, jollyTaken:false, initials:false});
  if (H.opt.hints === 'now') showHint();
  const S = H.S; Object.assign(S, {mode:b.mode || 'classic', stage:b.stage || '', out:''});
  S.flashLeft = 0; S.flashing = false;
  if (isBuzz(S.mode)) {
    let msg = 'Prenotati appena sai la soluzione!';
    if (S.mode === 'triplete') {
      const pos = tripPos(), theme = b.theme || b.category;
      if (!pos) H.trip = [];
      if (pos === 2) { S.flashLeft = 30000; H.seen = []; msg = 'SUPERFAST! Le lettere appaiono e spariscono. ' + msg; }
      else if (!pos) msg = `Triplete, tema: ${theme}. ${msg}`;
      if (!b.stage || b.stage === 'Triplete') S.stage = `Triplete ${pos+1} di 3: ${theme}`;
    }
    phase('BUZZ', msg); S.revealAt = Date.now()+2000;
  }
  else if (S.mode === 'finale') {
    // all'inizio della finale passa chi ha il totale più alto in quel momento
    if (H.boards[S.idx-1]?.mode !== 'finale') H.finalist = +Object.keys(players).sort((x,y) => S.score[y]-S.score[x])[0].slice(1);
    S.turn = H.finalist; phase('FINAL', `Finale: ${nameOf(S.turn)} ha 45 secondi.`);
    S.turnEnd = Date.now()+45000; S.revealAt = Date.now()+3000;
  }
  else phase('IDLE', `Nuovo tabellone. Inizia ${nameOf(S.turn)}.`);
}
// statistiche di chi è di turno: t = tabelloni risolti, l = lettere indovinate
function conta(campo, n = 1){
  const S = H.S, s = ((S.stat ||= {})['p'+S.turn] ||= {t:0, l:0});
  s[campo] += n;
}
function solved(){
  conta('t');
  const S = H.S, k = 'p'+S.turn, b = H.boards[S.idx];
  if (S.mode === 'finale') {
    S.buste++; S.mask = b.phrase; phase('BOARD_SOLVED', 'Esatto! Busta sbloccata.'); S.nextAt = Date.now()+5000; return;
  }
  const bonus = isBuzz(S.mode) || S.mode === 'ultimo' ? b.bonus : H.opt.bonusType === 'letter' ? H.opt.bonusLetter * (RF.base(b.phrase).match(/[A-Z]/g) || []).length : H.opt.bonus, partial = S.round[k], win = bonus + partial;
  if (S.mode === 'ultimo') H.finalist = S.turn;
  S.score[k] += win; S.mask = H.boards[S.idx].phrase;
  phase('BOARD_SOLVED', `${nameOf(S.turn)} risolve! Bonus ${bonus} + parziale ${partial} = ${win} punti.`);
  if (S.mode === 'triplete') {
    const pos = tripPos(); (H.trip ||= [])[pos] = S.turn;
    // en plein: 3 tabelloni da 1000 più 2000 di bonus = 5000
    if (pos === 2 && H.trip[0] === S.turn && H.trip[1] === S.turn) { S.score[k] += 2000; S.msg = `TRIPLETE di ${nameOf(S.turn)}! Bonus 2000: 5000 punti in tutto.`; }
  }
  S.round = {p1:0,p2:0,p3:0};
  S.nextAt = Date.now()+6000;
}
function advance(){
  if (++H.S.idx >= H.boards.length) {
    const S = H.S, envelopes = [2000,5000,10000].sort(() => Math.random()-.5).slice(0, S.buste);
    if (H.finalist && envelopes.length) S.score['p'+H.finalist] += envelopes.reduce((a,b) => a+b, 0);
    finish();
    if (envelopes.length) S.msg = `Buste aperte: ${envelopes.join(' + ')} punti. ${S.msg}`;
    return;
  }
  H.S.turn = H.S.idx % 3 + 1;
  if (!players['p'+H.S.turn]) H.S.turn = +Object.keys(players).sort()[0].slice(1);
  loadBoard();
}
function finish(){
  const best = Math.max(...Object.keys(players).map(k => H.S.score[k]));
  H.S.winners = Object.keys(players).filter(k => H.S.score[k] === best).map(k => +k.slice(1));
  H.S.paused = false;
  phase('FINISHED', 'Partita finita. Vince ' + Object.keys(players).filter(k => H.S.score[k] === best).map(k => players[k].name).join(' e ') + '!');
}

function act(a){
  const S = H.S, k = 'p'+S.turn;
  if (a.type === 'buzz') {
    if (S.paused || S.phase !== 'BUZZ' || a.turnId !== S.turnId || a.id !== players['p'+a.seat]?.id || S.out.includes(a.seat)) return;
    if (S.flashing) S.mask = blankMask();
    S.turn = a.seat; phase('ANSWER', `${nameOf(a.seat)} si è prenotato!`); S.turnEnd = Date.now()+15000;
    return publish();
  }
  if (S.paused || a.seat !== S.turn || a.id !== players[k]?.id || a.turnId !== S.turnId) return;
  const phrase = H.boards[S.idx].phrase;
  if (a.type === 'pass' && ['IDLE','PICK_CONSONANT','PICK_VOWEL','GUESSING'].includes(S.phase)) next(`${nameOf(S.turn)} passa.`);
  else if (a.type === 'spin' && S.phase === 'IDLE' && RF.left(phrase, [...RF.CONS].filter(l => !S.used.includes(l)))) {
    const i = Math.random()*RF.SEGMENTS.length|0;
    const j = Math.random()*3|0;
    S.seg = i; S.slot = j; S.angle = Math.ceil(S.angle/360)*360 + 1800 - (i+(j+.5)/3)*360/RF.SEGMENTS.length;
    phase('SPINNING', 'La ruota gira…'); S.spinEnd = Date.now()+7000; // 4 s di giro + 3 s sul risultato
  }
  else if (a.type === 'vowel' && S.phase === 'IDLE' && S.round[k] >= S.cost) phase('PICK_VOWEL', 'Scelta della vocale…');
  else if (a.type === 'start' && S.phase === 'IDLE' && !S.initials && S.round[k] >= 500) {
    S.round[k] -= 500; S.initials = true; S.mask = RF.mask(phrase, S.used, true);
    if (!S.mask.includes('_')) solved();
    else phase('IDLE', `${nameOf(S.turn)} chiede l’inizio.`);
  }
  else if (a.type === 'clue' && S.phase === 'IDLE' && H.opt.hints === 'pay' && !S.hintOn && S.score[k] >= (H.opt.hintPrice ?? 500)) {
    S.score[k] -= H.opt.hintPrice ?? 500; showHint(); phase('IDLE', `${nameOf(S.turn)} compra l’indizio.`);
  }
  else if (a.type === 'guess' && S.phase === 'IDLE') phase('GUESSING', `${nameOf(S.turn)} prova la soluzione…`);
  else if (a.type === 'letter' && /^PICK/.test(S.phase)) {
    const vowel = S.phase === 'PICK_VOWEL', l = a.value;
    if (typeof l !== 'string' || l.length !== 1 || !(vowel ? RF.VOWELS : RF.CONS).includes(l) || S.used.includes(l)) return;
    const found = RF.count(phrase, l), hidden = S.mask.split('_').length;
    S.used += l; S.mask = RF.mask(phrase, S.used, S.initials);
    const n = hidden - S.mask.split('_').length; conta('l', n);
    if (vowel) S.round[k] -= S.cost; else S.round[k] += S.value*n;
    if (!found) { S.wrong += l; miss(`${l}: lettera assente.`); }
    else if (!S.mask.includes('_')) solved();
    else phase('IDLE', `${n} ${l} ${n > 1 ? 'trovate' : 'trovata'}!`);
  }
  else if (a.type === 'solve' && S.phase === 'GUESSING') {
    if (RF.key(a.value) === RF.key(phrase)) solved(); else miss('Soluzione errata.');
  }
  else if (a.type === 'solve' && (S.phase === 'ANSWER' || S.phase === 'FINAL')) {
    if (RF.key(a.value) === RF.key(phrase)) solved();
    else if (S.phase === 'ANSWER') buzzFail('Soluzione errata.');
    else { S.msg = 'Soluzione errata, riprova.'; S.turnId++; }
  }
  else return;
  publish();
}

function spinResult(){
  const S = H.S, k = 'p'+S.turn;
  let v = [RF.SEGMENTS[S.seg]].flat();
  v = v[S.slot] ?? v[0];
  if (v === 'JOLLY' && S.jollyTaken) v = 100;
  if (v === 'PASSA') miss('PASSA.');
  else if (v === 'BANCAROTTA') { if (!S.jolly[k]) S.round[k] = S.score[k] = 0; miss('BANCAROTTA.'); }
  else if (v === 'JOLLY') { S.jolly[k]++; S.jollyTaken = true; phase('IDLE', 'JOLLY conquistato! Gioca ancora.'); }
  else if (v === 'x2') { S.round[k] *= 2; phase('IDLE', 'Punti del tabellone raddoppiati!'); }
  else { S.value = v; phase('PICK_CONSONANT', `${v} punti a lettera: scegli una consonante.`); }
}

function tick(){
  const S = H.S, now = Date.now();
  if (S.paused || S.phase === 'LOBBY' || S.phase === 'FINISHED') return;
  if (S.gameEnd && now >= S.gameEnd) finish();
  else if (hintDue()) showHint();
  else if (S.phase === 'SPINNING' && now >= S.spinEnd) spinResult();
  else if (S.phase === 'BOARD_SOLVED' && now >= S.nextAt) advance();
  else if (S.turnEnd && now >= S.turnEnd) {
    if (S.phase === 'ANSWER') buzzFail('Tempo scaduto.');
    else if (S.phase === 'BUZZ' || S.phase === 'FINAL') noWinner('Tempo scaduto.');
    else next('Tempo scaduto.');
  }
  else if ((S.phase === 'BUZZ' || S.phase === 'FINAL') && now >= S.revealAt) reveal();
  else return timers();
  publish();
}
function timers(){
  const S = H.S, ref = S.paused ? S.pausedAt : Date.now(), sec = t => Math.max(0, Math.ceil((t-ref)/1000));
  const g = sec(S.gameEnd);
  // a ruota ferma mostra il risultato
  let spin = '';
  if (S.phase === 'SPINNING' && S.spinEnd-ref <= 3000) {
    const seg = [RF.SEGMENTS[S.seg]].flat(), v = seg[S.slot] ?? seg[0], val = v === 'JOLLY' && S.jollyTaken ? 100 : v;
    spin = typeof val === 'number' ? `${val} punti per lettera` : val === 'x2' ? 'RADDOPPIA' : val;
  }
  $('spinText').textContent = spin;
  $('timers').textContent = (S.turnEnd ? `Turno ${sec(S.turnEnd)}s ` : '') + (S.gameEnd ? ` | Partita ${g/60|0}:${String(g%60).padStart(2,'0')}` : '');
}

$('start').onclick = () => {
  H.S.turn = +Object.keys(players).sort()[0].slice(1);
  H.S.gameEnd = H.opt.game ? Date.now()+H.opt.game : 0;
  loadBoard(); publish();
};
document.addEventListener('click', e => {
  const c = e.target.dataset.cmd, kick = e.target.dataset.kick;
  if (kick) return net.set(`rooms/${H.code}/players/${kick}`, null);
  if (!c) return;
  const S = H.S;
  if (c === 'reset') {
    if (!confirm('Annullare la partita?')) return;
    localStorage.removeItem(SAVE);
    return net.set(`rooms/${H.code}`, null).then(() => location.reload());
  }
  if (S.phase === 'FINISHED') return;
  if (c === 'pause') {
    if (S.paused) { const d = Date.now()-S.pausedAt; for (const t of ['turnEnd','gameEnd','spinEnd','nextAt','revealAt','hintAt','runAt']) if (S[t]) S[t] += d; }
    else S.pausedAt = Date.now();
    S.paused = !S.paused;
  }
  if (c === 'hint' && !S.hintOn && S.phase !== 'BOARD_SOLVED') showHint();
  if (c === 'skip') { S.paused = false; advance(); }
  if (c === 'end' && confirm('Terminare la partita?')) finish();
  publish();
});

let drawn = null;
function drawWheel(taken = false){
  if (drawn === taken) return;
  drawn = taken;
  const a = 360/RF.SEGMENTS.length, pt = (r,d) => `${r*Math.sin(d*Math.PI/180)},${-r*Math.cos(d*Math.PI/180)}`;
  const arc = (from,to,fill) => `<path d="M0,0L${pt(100,from)}A100,100 0 0 1 ${pt(100,to)}Z" fill="${fill}"/>`;
  // lettere impilate dal bordo verso il centro
  const word = (w,size,step,fill,x=0) => [...String(w)].map((c,i) => `<text x="${x}" y="${-96+size*.8+i*step}" text-anchor="middle" font-family="Arial Black,Arial,sans-serif" font-weight="900" font-size="${size}" fill="${fill}" stroke="#061044" stroke-width="${size > 8 ? 2 : 0}" paint-order="stroke">${c}</text>`).join('');
  const purple = [2,7,13,19], blue = ['#1234b8','#1c55d6','#0d2492'];
  let out = '<defs><linearGradient id="mille" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4b2bd6"/><stop offset=".35" stop-color="#ff8a2a"/><stop offset=".6" stop-color="#7ddc2f"/><stop offset="1" stop-color="#d8ff8a"/></linearGradient></defs>';
  RF.SEGMENTS.forEach((seg,i) => {
    const from = i*a, mid = from+a/2, turn = body => `<g transform="rotate(${mid})">${body}</g>`;
    const v = seg === 'JOLLY' && taken ? 100 : seg;
    if (Array.isArray(v)) {
      v.forEach((part,j) => {
        const f = from+j*a/3, x2 = part === 'x2';
        out += arc(f, f+a/3, x2 ? '#e8e8f0' : '#000') + `<g transform="rotate(${f+a/6})">${word(x2 ? 'RADDOPPIA' : 'BANCAROTTA', 5, x2 ? 6.6 : 6, x2 ? '#111' : '#fff')}</g>`;
      });
    } else if (v === 'MISTERO') out += arc(from,from+a,'#3a0d63') + turn(word(v,10,9.5,'#ffd800'));
    else if (v === 'STELLA') out += arc(from,from+a,'#c99a12') + turn(word('★STELLA',9,9.5,'#fff'));
    else if (v === 'POPCORN') out += arc(from,from+a,'#e8e2d0') + turn(word(v,9.5,9.5,'#c4122f'));
    else if (v === 'EXPRESS') out += arc(from,from+a,'#d3142f') + turn(word(v,10,9.5,'#fff'));
    else if (v === 'BANCAROTTA') out += arc(from,from+a,'#050505') + turn(word(v,8.5,6.8,'#fff'));
    else if (v === 'PASSA') out += arc(from,from+a,'#f4f4f4') + turn(word(v,13,13,'#222'));
    else out += arc(from,from+a, v === 1000 ? 'url(#mille)' : purple.includes(i) ? '#6a25c8' : blue[i%3]) + turn(v === 'JOLLY'
      ? '<rect x="-9" y="-95" width="18" height="26" rx="3" fill="#fff"/><path d="M-7,-78L-6,-90L-2,-83L0,-92L2,-83L6,-90L7,-78Z" fill="#d81b7a"/><circle cx="-6" cy="-90" r="1.6" fill="#ffd800"/><circle cy="-92" r="1.6" fill="#ffd800"/><circle cx="6" cy="-90" r="1.6" fill="#ffd800"/><text y="-72" text-anchor="middle" font-size="5" font-weight="900" fill="#111">JOLLY</text>' + `<g transform="translate(0,28)">${word(100,11,11,'#ffd800')}</g>`
      : word(v,14,15,'#ffd800'));
  });
  for (let i = 0; i < RF.SEGMENTS.length*3; i++) out += `<circle cx="0" cy="-101" r="${i%3 ? .9 : 1.6}" fill="#fff" transform="rotate(${i*a/3})"/>`;
  $('wheel').innerHTML = out + '<circle r="101" fill="none" stroke="#cfd6ff" stroke-width="1.5"/><circle r="31" fill="#1a1c55" stroke="#000" stroke-width="2"/>';
}

function render(){
  if (!H) return;
  const S = H.S, lobby = S.phase === 'LOBBY';
  $('setup').hidden = true; $('lobby').hidden = !lobby; $('game').hidden = lobby;
  if (lobby) {
    $('slots').innerHTML = [1,2,3].map(n => { const p = players['p'+n]; return `<div class="box player">Posto ${n}<div class="big">${p ? esc(p.name) : 'libero'}</div>${p ? (p.online ? 'collegato' : 'disconnesso') + ` <button data-kick="p${n}">Libera</button>` : 'in attesa'}</div>`; }).join('');
    $('start').disabled = !Object.keys(players).length;
    return;
  }
  $('progress').textContent = `Tabellone ${Math.min(S.idx+1,S.total)}/${S.total}: ${S.stage || S.category}`;
  $('title').textContent = S.title; $('hint').textContent = S.hint;
  $('board').classList.toggle('lampo', !!S.flashing);
  RF.drawBoard($('board'), S.mask);
  $('msg').textContent = S.paused ? 'In pausa' : S.msg;
  $('letters').textContent = `Chiamate: ${[...S.used].join(' ')||'nessuna'} | Errate: ${[...S.wrong].join(' ')||'nessuna'}`;
  $('hintBtn').hidden = S.hintMode !== 'host' || S.hintOn || ['BOARD_SOLVED','FINISHED'].includes(S.phase);
  $('pause').textContent = S.paused ? 'Riprendi' : 'Pausa';
  drawWheel(!!S.jollyTaken);
  $('wheelview').classList.toggle('show', S.phase === 'SPINNING');
  $('wheel').style.transform = `rotate(${S.angle}deg)`;
  // totali in alto (cartello), parziali nei pannelli colorati sopra il tabellone
  const ids = Object.keys(players).sort(), num = n => n.toLocaleString('it-IT', {useGrouping:'always'});
  const cls = k => `${k} ${k === 'p'+S.turn && !['FINISHED','BUZZ'].includes(S.phase) ? 'active' : ''}`;
  $('totals').innerHTML = ids.map(k => `<div class="total ${cls(k)}"><div class="nome">${esc(players[k].name)}${players[k].online ? '' : ' (disconnesso)'}</div><div class="valore">${num(S.score[k])}</div></div>`).join('');
  $('scores').innerHTML = ids.map(k => `<div class="partial ${cls(k)}">${num(S.round[k])}${S.jolly[k] ? `<small>JOLLY ${S.jolly[k]}</small>` : ''}</div>`).join('');
  timers();
}

drawWheel(); loadCats();
const saved = JSON.parse(localStorage.getItem(SAVE) || 'null');
if (saved) { $('resume').hidden = false; $('resume').onclick = () => { H = saved; publish(); open_(); }; }
