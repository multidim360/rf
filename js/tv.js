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
      const c = await json(f);
      c.boards = c.boards.map(b => ({category:c.category, title:b.title, hint:b.hint||'', phrase:RF.upper(b.phrase)})).filter(b => b.phrase && RF.layout(b.phrase));
      cats.push(c);
    }
    $('cats').innerHTML = cats.map((c,i) => `<label><input type="checkbox" value="${i}" checked> ${esc(c.category)} (${c.boards.length})</label>`).join('');
  } catch(e) { $('error').textContent = 'Categorie non caricate: ' + e.message + '. Usa un server web o GitHub Pages, non file://'; }
}

$('create').onclick = async () => {
  const pool = [...document.querySelectorAll('#cats :checked')].flatMap(x => cats[x.value].boards);
  if (!pool.length) return $('error').textContent = 'Scegli almeno una categoria.';
  for (let i = pool.length-1; i > 0; i--) { const j = Math.random()*(i+1)|0; [pool[i],pool[j]] = [pool[j],pool[i]]; }
  const boards = pool.slice(0, Math.max(1, +$('nBoards').value || 1));
  const code = Array.from({length:6}, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[Math.random()*32|0]).join('');
  H = {code, boards, opt:{game:+$('gameMin').value*60000, turn:+$('turnSec').value*1000, cost:+$('cost').value},
    S:{phase:'LOBBY', turn:1, turnId:0, idx:0, total:boards.length, used:'', wrong:'', angle:0, cost:+$('cost').value,
       round:{p1:0,p2:0,p3:0}, score:{p1:0,p2:0,p3:0}, jolly:{p1:0,p2:0,p3:0}, value:0, msg:'', paused:false}};
  try { await publish(); open_(); if (RF.test) net.set('testRoom', code); } catch(e) { $('error').textContent = 'Firebase: ' + e.message; }
};

function publish(){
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
  S.turnEnd = H.opt.turn && ['IDLE','PICK_CONSONANT','PICK_VOWEL','GUESSING'].includes(p) ? Date.now()+H.opt.turn : 0;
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
function loadBoard(){
  const b = H.boards[H.S.idx];
  Object.assign(H.S, {used:'', wrong:'', category:b.category, title:b.title, hint:b.hint, mask:RF.mask(b.phrase,''), round:{p1:0,p2:0,p3:0}, nextAt:0});
  phase('IDLE', `Nuovo tabellone. Inizia ${nameOf(H.S.turn)}.`);
}
function solved(){
  const S = H.S, k = 'p'+S.turn, win = Math.max(1000, S.round[k]);
  S.score[k] += win; S.mask = H.boards[S.idx].phrase;
  phase('BOARD_SOLVED', `${nameOf(S.turn)} risolve e vince ${win} punti!`);
  S.nextAt = Date.now()+6000;
}
function advance(){
  if (++H.S.idx >= H.boards.length) return finish();
  H.S.turn = H.S.idx % 3 + 1;
  if (!players['p'+H.S.turn]) H.S.turn = +Object.keys(players).sort()[0].slice(1);
  loadBoard();
}
function finish(){
  const best = Math.max(...Object.keys(players).map(k => H.S.score[k]));
  H.S.paused = false;
  phase('FINISHED', 'Partita finita. Vince ' + Object.keys(players).filter(k => H.S.score[k] === best).map(k => players[k].name).join(' e ') + '!');
}

function act(a){
  const S = H.S, k = 'p'+S.turn;
  if (S.paused || a.seat !== S.turn || a.id !== players[k]?.id || a.turnId !== S.turnId) return;
  const phrase = H.boards[S.idx].phrase;
  if (a.type === 'pass' && ['IDLE','PICK_CONSONANT','PICK_VOWEL','GUESSING'].includes(S.phase)) next(`${nameOf(S.turn)} passa.`);
  else if (a.type === 'spin' && S.phase === 'IDLE' && RF.left(phrase, [...RF.CONS].filter(l => !S.used.includes(l)))) {
    const i = Math.random()*RF.SEGMENTS.length|0;
    S.seg = i; S.angle = Math.ceil(S.angle/360)*360 + 1800 - (i+.5)*360/RF.SEGMENTS.length;
    phase('SPINNING', 'La ruota gira…'); S.spinEnd = Date.now()+4200;
  }
  else if (a.type === 'vowel' && S.phase === 'IDLE' && S.round[k] >= S.cost) phase('PICK_VOWEL', 'Scelta della vocale…');
  else if (a.type === 'guess' && S.phase === 'IDLE') phase('GUESSING', `${nameOf(S.turn)} prova la soluzione…`);
  else if (a.type === 'letter' && /^PICK/.test(S.phase)) {
    const vowel = S.phase === 'PICK_VOWEL', l = a.value;
    if (typeof l !== 'string' || l.length !== 1 || !(vowel ? RF.VOWELS : RF.CONS).includes(l) || S.used.includes(l)) return;
    const n = RF.count(phrase, l);
    S.used += l; S.mask = RF.mask(phrase, S.used);
    if (vowel) S.round[k] -= S.cost; else S.round[k] += S.value*n;
    if (!n) { S.wrong += l; miss(`${l}: lettera assente.`); }
    else if (!S.mask.includes('_')) solved();
    else phase('IDLE', `${n} ${l} ${n > 1 ? 'trovate' : 'trovata'}!`);
  }
  else if (a.type === 'solve' && S.phase === 'GUESSING') {
    if (RF.key(a.value) === RF.key(phrase)) solved(); else miss('Soluzione errata.');
  }
  else return;
  publish();
}

function spinResult(){
  const S = H.S, k = 'p'+S.turn, v = RF.SEGMENTS[S.seg];
  if (v === 'PASSA') miss('PASSA.');
  else if (v === 'BANCAROTTA') { if (!S.jolly[k]) S.round[k] = 0; miss('BANCAROTTA.'); }
  else if (v === 'JOLLY') { S.jolly[k]++; phase('IDLE', 'JOLLY conquistato! Gioca ancora.'); }
  else if (v === 'x2') { S.round[k] *= 2; phase('IDLE', 'Punti del tabellone raddoppiati!'); }
  else { S.value = v; phase('PICK_CONSONANT', `${v} punti a lettera: scegli una consonante.`); }
}

function tick(){
  const S = H.S, now = Date.now();
  if (S.paused || S.phase === 'LOBBY' || S.phase === 'FINISHED') return;
  if (S.gameEnd && now >= S.gameEnd) finish();
  else if (S.phase === 'SPINNING' && now >= S.spinEnd) spinResult();
  else if (S.phase === 'BOARD_SOLVED' && now >= S.nextAt) advance();
  else if (S.turnEnd && now >= S.turnEnd) next('Tempo scaduto.');
  else return timers();
  publish();
}
function timers(){
  const S = H.S, ref = S.paused ? S.pausedAt : Date.now(), sec = t => Math.max(0, Math.ceil((t-ref)/1000));
  const g = sec(S.gameEnd);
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
    if (S.paused) { const d = Date.now()-S.pausedAt; for (const t of ['turnEnd','gameEnd','spinEnd','nextAt']) if (S[t]) S[t] += d; }
    else S.pausedAt = Date.now();
    S.paused = !S.paused;
  }
  if (c === 'skip') { S.paused = false; advance(); }
  if (c === 'end' && confirm('Terminare la partita?')) finish();
  publish();
});

function drawWheel(){
  const n = RF.SEGMENTS.length, a = 2*Math.PI/n, pt = (r,t) => `${r*Math.sin(t)},${-r*Math.cos(t)}`;
  const color = v => ({PASSA:'#ffffff',BANCAROTTA:'#000000',JOLLY:'#0e8a6d',x2:'#ff5470'})[v];
  $('wheel').innerHTML = RF.SEGMENTS.map((v,i) => `<path d="M0,0L${pt(100,i*a)}A100,100 0 0 1 ${pt(100,(i+1)*a)}Z" fill="${color(v) || ['#ffc93c','#ff8a3c','#4cc9f0','#b388ff'][i%4]}"/><text transform="rotate(${(i+.5)*360/n-90})" x="95" y="3" text-anchor="end" font-size="${v==='BANCAROTTA'?7:10}" font-weight="900" fill="${v==='BANCAROTTA'?'#fff':'#111'}">${v}</text>`).join('') + '<circle r="14" fill="#1b1150"/>';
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
  $('progress').textContent = `Tabellone ${Math.min(S.idx+1,S.total)}/${S.total}: ${S.category}`;
  $('title').textContent = S.title; $('hint').textContent = S.hint;
  RF.drawBoard($('board'), S.mask);
  $('msg').textContent = S.paused ? 'In pausa' : S.msg;
  $('letters').textContent = `Chiamate: ${[...S.used].join(' ')||'nessuna'} | Errate: ${[...S.wrong].join(' ')||'nessuna'}`;
  $('pause').textContent = S.paused ? 'Riprendi' : 'Pausa';
  $('wheel').style.transform = `rotate(${S.angle}deg)`;
  const ids = Object.keys(players).sort((a,b) => S.phase === 'FINISHED' ? S.score[b]-S.score[a] : a.localeCompare(b));
  $('scores').innerHTML = ids.map(k => `<div class="box player ${k === 'p'+S.turn && S.phase !== 'FINISHED' ? 'active' : ''}">${esc(players[k].name)}${players[k].online ? '' : ' (disconnesso)'}<div class="big">${S.score[k]}</div>tabellone: ${S.round[k]}${S.jolly[k] ? ' | jolly '+S.jolly[k] : ''}</div>`).join('');
  timers();
}

drawWheel(); loadCats();
const saved = JSON.parse(localStorage.getItem(SAVE) || 'null');
if (saved) { $('resume').hidden = false; $('resume').onclick = () => { H = saved; publish(); open_(); }; }
