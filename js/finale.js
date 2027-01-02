// Ultimo Round (3 giocatori), gioco finale del campione e classifica. Estende tv.js.
(() => {
  const base_ = {act, tick, loadBoard, spinResult, render, timers, createGame};
  const ALL = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', PRIZES = [100,200,500,1000,5000,10000,50000,100000,200000];
  const NAMES = ['Il tabellone','Testa Coda','Ruba secondi'];
  const shuffle = a => a.map(v => [Math.random(),v]).sort((x,y) => x[0]-y[0]).map(x => x[1]);
  const phraseNow = () => H.boards[H.S.idx].phrase;
  const fIndex = () => H.boards.slice(0, H.S.idx).filter(b => b.mode === 'finale').length;
  const remaining = () => { const S = H.S, ref = S.paused ? S.pausedAt : Date.now(); return Math.max(0, S.bank - (S.runAt ? Math.max(0, ref-S.runAt) : 0)); };

  // ---- Ultimo Round: un solo giro, valore + 1000 ----
  function spin(){
    const S = H.S, i = Math.random()*RF.SEGMENTS.length|0, j = Math.random()*3|0;
    S.seg = i; S.slot = j; S.angle = Math.ceil(S.angle/360)*360 + 1800 - (i+(j+.5)/3)*360/RF.SEGMENTS.length;
    phase('SPINNING', 'La ruota gira: ogni lettera varrà 1000 punti in più.'); S.spinEnd = Date.now()+7000;
  }
  function ultLetter(msg){ phase('ULT_LETTER', `${msg} ${nameOf(H.S.turn)}, chiama una lettera.`); H.S.turnEnd = Date.now()+15000; }
  function ultNext(why){
    const order = [1,2,3].map(i => (H.S.turn-1+i)%3+1);
    H.S.turn = order.find(n => players['p'+n]) || H.S.turn; ultLetter(why);
  }
  spinResult = function(){
    const S = H.S;
    if (S.mode !== 'ultimo') return base_.spinResult();
    const seg = [RF.SEGMENTS[S.seg]].flat(); let v = seg[S.slot] ?? seg[0];
    if (v === 'JOLLY' && S.jollyTaken) v = 100;
    if (typeof v !== 'number') return spin();
    S.value = v+1000; ultLetter(`${S.value} punti per lettera.`);
  };

  // ---- Gioco finale ----
  function run(msg){ const S = H.S; phase('F_PLAY', msg); S.runAt = Date.now()+1500; }
  function stopClock(){ H.S.bank = remaining(); H.S.runAt = 0; }
  function endBoard(ok, why = 'Passato.'){
    const S = H.S, f = fIndex(); stopClock();
    S.results[f] = ok ? 'v' : 'r';
    if (f < 2 && S.bank > 0) phase('F_BREAK', (ok ? 'Esatto!' : why) + ' Il tempo è fermo.');
    else envelopes();
  }
  function envelopes(){
    const S = H.S; S.results = S.results.map(r => r === 'v' ? 'v' : 'r');
    H.prizes = shuffle([...PRIZES]).slice(0,3); S.open = -1; S.gone = []; S.shown = ['','',''];
    if (!S.results.includes('v')) return champion(0);
    phase('F_ENV', 'Scegli una busta verde.');
  }
  function champion(prize){
    const S = H.S, k = 'p'+S.turn; S.score[k] += prize; S.winners = [S.turn]; S.paused = false; S.shown = [...H.prizes];
    phase('FINISHED', `${players[k].name} è il campione con ${S.score[k]} punti!` + (prize ? ` Busta da ${prize}.` : ''));
    const rec = {name:players[k].name, date:new Date().toISOString().slice(0,10), score:S.score[k], seconds:Math.floor(S.bank/1000), note:H.note || '', boards:H.boards.map(b => b.id || RF.boardId(b.category, b.phrase))};
    RF.net.set('classifica/'+Date.now(), rec).then(showRanking).catch(() => { S.msg += ' (classifica non salvata: controlla le regole Firebase)'; publish(); });
  }

  loadBoard = function(){
    base_.loadBoard();
    const S = H.S, b = H.boards[S.idx], p = b.phrase;
    if (b.spareggio) {
      // chi non è a pari merito resta escluso
      S.out = [1,2,3].filter(n => !b.pari.includes(n)).join('');
      S.msg = `SPAREGGIO tra ${b.pari.map(nameOf).join(' e ')}: prenotati e risolvi!`;
    }
    if (S.mode === 'ultimo') { S.gameEnd = 0; spin(); }
    if (S.mode !== 'finale') return;
    const f = fIndex(); S.gameEnd = 0; S.turnEnd = 0; S.fname = NAMES[f] || NAMES[2]; S.stage = 'Finale: ' + S.fname + (b.theme ? ' · ' + b.theme : ''); // titolo comune dei 3 tabelloni
    if (f === 0) {
      Object.assign(S, {bank:120000, runAt:0, results:['','',''], shown:['','',''], picks:'', used:'STLNE'});
      S.mask = RF.mask(p, S.used);
      phase('F_PICK', `${nameOf(S.turn)} è il campione! Scegli 3 consonanti e 1 vocale.`);
    } else if (f === 1) {
      const all = [...p], edge = c => !c || /[\s'-]/.test(c);
      S.mask = all.map((c,i) => /[A-Z]/.test(RF.base(c)) && !edge(all[i-1]) && !edge(all[i+1]) ? '_' : c).join('');
      run('Testa Coda: risolvi o passa.');
    } else run('Ruba secondi: ogni lettera sbagliata costa 5 secondi.');
  };

  // ---- Spareggio: sempre, quando c'è parità in testa prima della finale o a fine partita ----
  // Inserisce il tabellone di spareggio dopo quello attuale; false se non serve o non ce ne sono più
  function spareggio(b){
    const S = H.S, ids = Object.keys(players), best = Math.max(...ids.map(k => S.score[k]));
    const pari = ids.filter(k => S.score[k] === best).map(k => +k.slice(1)).sort();
    if (pari.length < 2 || H.prova) return false;
    const usate = new Set(H.boards.map(x => RF.key(x.phrase)));
    const libere = Object.values(cats).flatMap(c => c.boards).filter(x => !usate.has(RF.key(x.phrase)) && RF.layout(x.phrase));
    const stessa = libere.filter(x => RF.key(x.category) === RF.key(b.category));
    const pool = stessa.length ? stessa : libere;
    if (!pool.length) return false;
    H.boards.splice(S.idx+1, 0, {...pool[Math.random()*pool.length|0], mode:'triplete', spareggio:true, pari, stage:'Spareggio', bonus:1000});
    S.total = H.boards.length;
    return true;
  }
  const baseAdvance = advance, baseFinish = finish;
  advance = function(){
    const b = H.boards[H.S.idx], next = H.boards[H.S.idx+1];
    if (b && b.mode !== 'finale' && (b.mode === 'ultimo' || b.spareggio || !next || next.mode === 'finale')) spareggio(b);
    baseAdvance();
  };
  // anche con "Termina partita" o a tempo scaduto; un secondo "Termina" durante lo spareggio chiude comunque
  finish = function(){
    const S = H.S, b = H.boards[S.idx];
    if (b && b.mode !== 'finale' && !b.spareggio && spareggio(b)) { S.idx++; S.gameEnd = 0; S.paused = false; return loadBoard(); }
    baseFinish();
  };

  act = function(a){
    const S = H.S, k = 'p'+S.turn;
    if (S.mode !== 'ultimo' && S.mode !== 'finale') return base_.act(a);
    if (S.paused || a.seat !== S.turn || a.id !== players[k]?.id || a.turnId !== S.turnId) return;
    const p = phraseNow(), l = a.value;
    const letter = typeof l === 'string' && l.length === 1 && ALL.includes(l) && !S.used.includes(l);
    const right = () => RF.key(a.value) === RF.key(p);
    if (S.phase === 'ULT_LETTER' && a.type === 'letter' && letter) {
      const hidden = S.mask.split('_').length;
      S.used += l; S.mask = RF.mask(p, S.used);
      const n = hidden - S.mask.split('_').length; S.round[k] += n*S.value; conta('l', n);
      if (!RF.count(p,l)) S.wrong += l;
      phase('ULT_SOLVE', `${l}: ${n || 'nessuna'}. Hai 10 secondi per la soluzione.`); S.turnEnd = Date.now()+10000;
    }
    else if (S.phase === 'ULT_SOLVE' && a.type === 'solve') {
      if (!right()) ultNext('Soluzione errata.');
      else {
        S.score[k] += S.round[k]; S.mask = p; conta('t');
        phase('BOARD_SOLVED', `${nameOf(S.turn)} risolve e incassa ${S.round[k]} punti!`); S.nextAt = Date.now()+6000;
      }
    }
    else if (/^ULT/.test(S.phase) && a.type === 'pass') ultNext('Passo.');
    else if (S.phase === 'F_PICK' && a.type === 'letter' && letter) {
      const vowel = RF.VOWELS.includes(l), v = [...S.picks].filter(c => RF.VOWELS.includes(c)).length;
      if (vowel ? v >= 1 : S.picks.length-v >= 3) return;
      S.picks += l;
      if (S.picks.length < 4) S.turnId++;
      else { const prima = S.mask.split('_').length; S.used += S.picks; S.mask = RF.mask(p, S.used); conta('l', prima - S.mask.split('_').length); run('120 secondi: risolvi o passa.'); }
      S.msg = `Lettere scelte: ${[...S.picks].join(' ')}` + (S.picks.length === 4 ? '. Via al tempo!' : '');
    }
    else if (S.phase === 'F_PLAY' && a.type === 'solve') {
      if (right()) { S.mask = p; conta('t'); endBoard(true); } else endBoard(false, 'Soluzione errata: busta persa.');
    }
    else if (S.phase === 'F_PLAY' && a.type === 'pass') endBoard(false);
    else if (S.phase === 'F_PLAY' && a.type === 'letter' && letter && fIndex() === 2) {
      const prima = S.mask.split('_').length; S.used += l; S.mask = RF.mask(p, S.used); S.turnId++; conta('l', prima - S.mask.split('_').length);
      if (RF.count(p,l)) S.msg = `${l}: c’è!`;
      else { S.wrong += l; S.bank -= 5000; S.msg = `${l}: assente, meno 5 secondi.`; }
    }
    else if (S.phase === 'F_BREAK' && a.type === 'go') { S.idx++; loadBoard(); }
    else if (S.phase === 'F_ENV' && a.type === 'open' && S.open < 0 && S.results[+a.value] === 'v' && !(S.gone||[]).includes(+a.value)) {
      S.open = +a.value; S.shown[S.open] = H.prizes[S.open];
      phase('F_ENV', `Busta ${S.open+1}: ${H.prizes[S.open]} punti.`);
    }
    else if (S.phase === 'F_ENV' && a.type === 'keep' && S.open >= 0) champion(H.prizes[S.open]);
    else if (S.phase === 'F_ENV' && a.type === 'other' && S.open >= 0 && S.results.some((r,i) => r === 'v' && i !== S.open && !(S.gone||[]).includes(i))) {
      S.gone = [...(S.gone||[]), S.open]; S.open = -1; phase('F_ENV', 'Scegli un’altra busta.');
    }
    else return;
    publish();
  };

  tick = function(){
    const S = H.S;
    if (S.paused || S.phase === 'LOBBY' || S.phase === 'FINISHED' || (S.mode !== 'ultimo' && S.mode !== 'finale')) return base_.tick();
    if (S.mode === 'finale') {
      if (S.phase === 'F_PLAY' && remaining() <= 0) { S.bank = 0; S.runAt = 0; S.results[fIndex()] = 'r'; envelopes(); return publish(); }
      return timers();
    }
    if (S.phase === 'BOARD_SOLVED') return base_.tick();
    if (hintDue()) showHint();
    else if (S.phase === 'SPINNING' && Date.now() >= S.spinEnd) spinResult();
    else if (/^ULT/.test(S.phase) && Date.now() >= S.turnEnd) ultNext('Tempo scaduto.');
    else return timers();
    publish();
  };
  timers = function(){
    base_.timers();
    if (H.S.mode === 'finale' && H.S.bank !== undefined) $('timers').textContent = `⏱ ${Math.ceil(remaining()/1000)}s`;
  };

  // tre postazioni: blu = da giocare, verde = risolta, rossa = persa
  function lampsSvg(S){
    const color = r => r === 'v' ? '#2fd368' : r === 'r' ? '#ff3b57' : '#2f9bff';
    const pt = (r,d) => [300+r*Math.sin(d*Math.PI/180), 520-r*Math.cos(d*Math.PI/180)];
    const arc = (r,from,to,c,w) => `<path d="M${pt(r,from)}A${r},${r} 0 0 1 ${pt(r,to)}" fill="none" stroke="${c}" stroke-width="${w}"/>`;
    let out = '';
    for (let d = -48; d <= 48; d += 4) out += `<path d="M${pt(232,d)}L${pt(298,d)}" stroke="#f4f1dc" stroke-width="3"/>`;
    out += arc(300,-49,49,'#f4f1dc',5) + [0,1,2].map(i => arc(218,-49+i*33,-17+i*33,color(S.results[i]),28)).join('') + arc(196,-49,49,'#1d8fff',12);
    [[150,150,180,322],[300,125,300,290],[450,150,420,322]].forEach(([x,y,bx,by],i) => {
      const c = color(S.results[i]);
      const ring = (cx,cy,r) => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${c}" stroke="#fff" stroke-width="6"/><circle cx="${cx}" cy="${cy}" r="${r-10}" fill="none" stroke="#fff" stroke-width="3"/>`;
      out += `<path d="M${x-30},${y}L${x+30},${y}L${bx+17},${by}L${bx-17},${by}Z" fill="${c}" stroke="#fff" stroke-width="4"/>`
        + ring(x+9,y-50,58) + `<rect x="${x-26}" y="${y-88}" width="70" height="32" rx="3" fill="#c9a460" stroke="#6b5322"/>`
        + `<text x="${x+9}" y="${y-66}" text-anchor="middle" font-size="${S.shown[i] >= 100000 ? 15 : 18}" font-weight="800" fill="#231a08">${S.shown[i] || ''}</text>`
        + ring(x,y,52) + `<circle cx="${x}" cy="${y}" r="30" fill="${c}" stroke="#fff" stroke-width="3"/><text x="${x}" y="${y+13}" text-anchor="middle" font-size="38" font-weight="800" fill="#050816">${i+1}</text>`;
    });
    return `<svg viewBox="50 0 500 340" role="img" aria-label="Buste della finale">${out}</svg>`;
  }

  // ---- Grafica ----
  $('game').querySelector('.stage').insertAdjacentHTML('beforebegin', '<div id="lamps" hidden></div>');
  $('game').insertAdjacentHTML('beforeend', '<div id="ranking"></div>');
  $('setup').insertAdjacentHTML('beforeend', '<button id="showRank">🏆 Classifica campioni</button><div id="setupRank"></div>');
  $('create').insertAdjacentHTML('beforebegin', '<p><label>Nome partita o tema <input id="matchName" maxlength="60" placeholder="Speciale Biblico"></label></p>');
  $('scaletta').closest('.row').before($('matchName').closest('p'));
  async function showRanking(target = 'ranking'){
    const el = $(typeof target === 'string' ? target : 'ranking');
    try {
      const all = Object.values(await RF.net.get('classifica') || {}).sort((a,b) => b.score-a.score || b.seconds-a.seconds).slice(0,20);
      el.innerHTML = '<div class="box" style="overflow-x:auto"><h2>Classifica campioni</h2><table class="rank"><tr><th>#</th><th>Nome</th><th>Data</th><th>Punti</th><th>Sec.</th><th>Partita</th></tr>' +
        all.map((r,i) => `<tr><td>${i+1}</td><td>${esc(r.name)}</td><td>${esc(r.date.split('-').reverse().join('/'))}</td><td>${+r.score}</td><td>${+r.seconds}</td><td>${esc(r.note)}</td></tr>`).join('') + '</table></div>';
    } catch(e) { el.textContent = 'Classifica non disponibile: controlla le regole Firebase.'; }
  }
  $('showRank').onclick = () => showRanking('setupRank');
  createGame = async function(boards){
    await base_.createGame(boards);
    if (H) H.note = $('matchName').value.trim() || (boards[0].stage ? 'Speciale Biblico' : boards[0].category);
  };
  render = function(){
    base_.render();
    if (!H || H.S.phase === 'LOBBY') return;
    const S = H.S, fin = S.mode === 'finale' && !!S.results;
    $('lamps').hidden = !fin;
    $('game').querySelector('.stage').classList.toggle('coperto', fin && (S.paused || S.phase === 'F_BREAK' || S.phase === 'F_ENV'));
    $('scores').hidden = fin;
    if (fin) $('lamps').innerHTML = lampsSvg(S);
  };
})();

