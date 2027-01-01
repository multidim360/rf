// TV: modalità per tabellone, ruote dedicate, CruciRuota e partite salvate
(() => {
  const base_ = {act, spinResult, loadBoard, render};
  const CLASSIC = [...RF.SEGMENTS], MYSTERY = [3,13];
  const WHEELS = {
    rapido:CLASSIC.map((v,i) => i === 8 ? 'EXPRESS' : v),
  };
  function wheel(mode){
    // due spicchi Mistero (finché non vengono girati); Cinema: una Stella e due Popcorn
    const list = mode === 'mistero' ? CLASSIC.map((v,i) => MYSTERY.includes(i) && !(H.S.flipped || []).includes(i) ? 'MISTERO' : v)
      : mode === 'cinema' ? CLASSIC.map((v,i) => i === 3 ? 'STELLA' : i === 8 || i === 15 ? 'POPCORN' : v)
      : WHEELS[mode] || CLASSIC;
    $('wheel').dataset.mode = mode || 'classic';
    if (JSON.stringify(list) === JSON.stringify(RF.SEGMENTS)) return;
    RF.SEGMENTS.splice(0, RF.SEGMENTS.length, ...list);
    const taken = drawn; drawn = null; drawWheel(!!taken);
  }
  // Express: in gioco senza ruota; il primo errore è bancarotta
  function crash(why){
    H.S.round['p'+H.S.turn] = H.S.score['p'+H.S.turn] = 0; H.S.express = 0; next('BANCAROTTA Express: '+why);
  }
  const ask = msg => { phase('PICK_CONSONANT', msg); H.S.turnEnd = 0; };
  function expressAct(a){
    const S = H.S, k = 'p'+S.turn, p = H.boards[S.idx].phrase, picking = /^PICK/.test(S.phase);
    if (a.type === 'vowel' && S.phase === 'PICK_CONSONANT' && S.round[k] >= S.cost) { phase('PICK_VOWEL', 'Express: scelta della vocale.'); S.turnEnd = 0; }
    else if (a.type === 'guess' && picking) { phase('GUESSING', `${nameOf(S.turn)} prova la soluzione…`); if (H.opt.solve === undefined) S.turnEnd = 0; }
    else if (a.type === 'letter' && picking) {
      const vowel = S.phase === 'PICK_VOWEL', l = a.value;
      if (typeof l !== 'string' || l.length !== 1 || !(vowel ? RF.VOWELS : RF.CONS).includes(l) || S.used.includes(l)) return;
      const hidden = S.mask.split('_').length;
      S.used += l; S.mask = RF.mask(p, S.used, S.initials);
      const n = hidden - S.mask.split('_').length; conta('l', n);
      if (!RF.count(p,l)) { S.wrong += l; crash(`${l} non c’è.`); }
      else {
        if (vowel) S.round[k] -= S.cost; else S.round[k] += 500*n;
        if (!S.mask.includes('_')) { S.express = 0; solved(); } else ask(`Express: ${n} ${l}. Continua o dai la soluzione.`);
      }
    }
    else if (a.type === 'solve' && S.phase === 'GUESSING') {
      if (RF.key(a.value) === RF.key(p)) { S.express = 0; solved(); } else crash('soluzione errata.');
    }
    else return;
    publish();
  }
  loadBoard = function(){
    const b = H.boards[H.S.idx];
    H.S.flipped = []; H.S.specialAt = 0;
    H.mystery = Math.random() < .5 ? ['bonus','crash'] : ['crash','bonus'];
    wheel(b.mode);
    H.S.cross = b.mode === 'crociata' ? RF.cross(b.phrase, b.schema) : null;
    H.S.value = 0; H.S.express = 0; H.S.offer = 0;
    base_.loadBoard();
    if (RF.MODES[b.mode]) H.S.stage ||= RF.MODES[b.mode];
  };
  spinResult = function(){
    const S = H.S, seg = [RF.SEGMENTS[S.seg]].flat(), v = seg[S.slot] ?? seg[0];
    if (v === 'MISTERO' || v === 'STELLA') {
      S.value = 1000; S.special = v; S.wedge = S.seg;
      phase('PICK_CONSONANT', v === 'STELLA' ? 'STELLA DI HOLLYWOOD! Indovina una consonante e prendi i parziali degli avversari.' : 'MISTERO! Chiama una consonante.');
      S.specialAt = S.turnId; return;
    }
    if (v === 'POPCORN') {
      // il parziale va diviso tra gli avversari; il giocatore chiama comunque una consonante
      const k = 'p'+S.turn, others = Object.keys(players).filter(o => o !== k).sort(), gift = S.round[k];
      if (others.length) { others.forEach((o,i) => S.round[o] += Math.floor(gift/others.length) + (i < gift % others.length ? 1 : 0)); S.round[k] = 0; }
      S.value = 500; phase('PICK_CONSONANT', `POPCORN! ${others.length ? gift+' punti agli avversari. ' : ''}Chiama una consonante da 500.`);
      return;
    }
    if (v === 'EXPRESS') { S.value = 500; phase('PICK_CONSONANT', 'EXPRESS! Chiama una consonante: 500 per lettera.'); S.offer = S.turnId; return; }
    base_.spinResult();
  };
  act = function(a){
    const S = H.S, k = 'p'+S.turn;
    const mine = !S.paused && a.seat === S.turn && a.id === players[k]?.id && a.turnId === S.turnId;
    const done = msg => { if (!S.mask.includes('_')) solved(); else phase('IDLE', msg); };
    if (S.phase === 'MYSTERY') {
      if (!mine || !['tieni','gira'].includes(a.type)) return;
      if (a.type === 'tieni') { S.round[k] += 1000*S.pending; done(`Premio fisso: ${1000*S.pending} punti.`); }
      else {
        const hidden = H.mystery[MYSTERY.indexOf(S.wedge)];
        S.flipped = [...(S.flipped || []), S.wedge];
        if (hidden === 'bonus') { S.round[k] += 10000; done('SUPER BONUS: 10000 punti!'); }
        else { if (!S.jolly[k]) S.round[k] = S.score[k] = 0; miss('BANCAROTTA sotto il Mistero.'); }
      }
      return publish();
    }
    // consonante sugli spicchi Mistero e Stella
    if (mine && S.specialAt === S.turnId && a.type === 'letter') {
      const l = a.value, p = H.boards[S.idx].phrase;
      if (typeof l !== 'string' || l.length !== 1 || !RF.CONS.includes(l) || S.used.includes(l)) return;
      if (!RF.count(p,l)) return base_.act(a);
      const hidden = S.mask.split('_').length;
      S.used += l; S.mask = RF.mask(p, S.used, S.initials);
      const n = hidden - S.mask.split('_').length; conta('l', n);
      if (S.special === 'MISTERO') { S.pending = n; phase('MYSTERY', `${n} ${l}. Premio fisso o giri lo spicchio?`); S.turnEnd = Date.now()+20000; }
      else {
        let loot = 0;
        for (const o of Object.keys(players)) if (o !== k) { loot += S.round[o]; S.round[o] = 0; }
        S.round[k] += loot; done(`La Stella porta ${loot} punti a ${nameOf(S.turn)}!`);
      }
      return publish();
    }
    if (mine && S.mode === 'crociata' && a.type === 'solve') {
      const words = t => RF.upper(t).split(' ').map(RF.key).sort().join(' '), p = H.boards[S.idx].phrase;
      if (words(a.value) === words(p)) a = {...a, value:p};
    }
    if (!mine) return base_.act(a);
    if (S.express === S.turn) return expressAct(a);
    if (S.phase === 'EXPRESS_CHOICE') {
      if (a.type === 'si') { S.express = S.turn; S.value = 500; ask('Modalità Express attivata: un errore è bancarotta!'); }
      else if (a.type === 'no') phase('IDLE', `${nameOf(S.turn)} continua normalmente.`);
      else return;
      return publish();
    }
    // consonante chiamata sullo spicchio Express: se c'è, l'Express è obbligatorio
    if (S.offer === S.turnId && a.type === 'letter') {
      const wrong = S.wrong.length, turn = S.turn, l = a.value;
      // prima consonante assente: bancarotta
      if (S.phase === 'PICK_CONSONANT' && typeof l === 'string' && l.length === 1 && RF.CONS.includes(l) && !S.used.includes(l) && !RF.count(H.boards[S.idx].phrase, l)) {
        S.used += l; S.wrong += l; crash(`${l} non c’è.`); return publish();
      }
      base_.act(a);
      if (S.turn === turn && S.phase === 'IDLE' && S.wrong.length === wrong) { S.express = turn; S.value = 500; ask('Modalità Express attivata: un errore è bancarotta!'); publish(); }
      return;
    }
    base_.act(a);
  };
  const baseTick = tick;
  tick = function(){
    const S = H.S;
    if (!S.paused && S.phase === 'MYSTERY' && Date.now() >= S.turnEnd) return act({seat:S.turn, id:players['p'+S.turn]?.id, turnId:S.turnId, type:'tieni'});
    baseTick();
  };
  render = function(){
    base_.render();
    if (!H || H.S.phase === 'LOBBY') return;
    const S = H.S, el = $('board');
    if (S.express && (S.express !== S.turn || S.phase === 'BOARD_SOLVED')) S.express = 0;
    wheel(H.boards[S.idx]?.mode);
    if (S.cross) RF.drawCross(el, S.mask, S.cross);
    else if (el.classList.contains('cruci')) { el.classList.remove('cruci'); el.innerHTML = ''; RF.drawBoard(el, S.mask); }
  };
  // ---- Partite create nel generatore (salvate solo come ID) ----
  $('scaletta').closest('.box').insertAdjacentHTML('beforebegin', '<div class="box"><h2>Partite personalizzate</h2><div id="filtri" class="row"></div><div id="matches"></div></div>');
  let saved = {}, miste = false;
  const scelte = new Set(); // categorie filtrate
  const categorieDi = m => {
    const ids = new Set(m.items.map(it => it.id));
    return cats.filter(c => c.boards.some(b => ids.has(b.id))).map(c => c.category);
  };
  function elenco(){
    const filtro = (testo, on, click) => { const b = Object.assign(document.createElement('button'), {type:'button', textContent:testo, onclick:() => { click(); elenco(); $('filtri').querySelector(`[data-f="${CSS.escape(testo)}"]`)?.focus(); }}); b.dataset.f = testo; b.setAttribute('aria-pressed', on); return b; };
    $('filtri').replaceChildren(
      filtro('Tutte', !miste && !scelte.size, () => { miste = false; scelte.clear(); }),
      filtro('Miste', miste, () => { miste = true; scelte.clear(); }),
      ...cats.map(c => filtro(c.category, scelte.has(c.category), () => { miste = false; if (!scelte.delete(c.category)) scelte.add(c.category); })));
    const lista = Object.entries(saved).map(([id,m]) => ({id, m, di:categorieDi(m)}))
      .filter(x => miste ? x.di.length > 1 : !scelte.size || x.di.some(c => scelte.has(c)))
      .sort((a,b) => a.m.name.localeCompare(b.m.name, 'it'));
    $('matches').replaceChildren(...lista.map(({id,m,di}) => {
      const b = document.createElement('button'); b.type = 'button'; b.onclick = () => gioca(id);
      b.innerHTML = `<b>▶ ${esc(m.name)}</b><small>${esc(di.join(', '))}</small>`; return b;
    }));
    if (!lista.length) $('matches').textContent = 'Nessuna partita per questo filtro.';
  }
  // le categorie arrivano dopo: l'elenco si disegna quando ci sono
  const pronto = () => $('cats').querySelector('input') ? elenco() : setTimeout(pronto, 200);
  RF.net.get('partite').then(v => { saved = v || {}; pronto(); }).catch(() => pronto());
  async function gioca(id){
    const m = saved[id];
    if (!m) return $('error').textContent = 'Scegli una partita.';
    const all = new Map(cats.flatMap(c => c.boards).map(b => [b.id, b]));
    const boards = m.items.map(it => all.has(it.id) && {...all.get(it.id), mode:it.mode, stage:RF.MATCH_MODES[it.mode], theme:it.theme || ''});
    if (boards.some(b => !b || !RF.fitsMode(b.phrase, b.mode, b.schema))) return $('error').textContent = 'Un tabellone della partita non esiste più: correggila in admin.';
    if (!$('matchName').value) $('matchName').value = m.name;
    const o = m.opt;
    if (o) { $('bonusType').value = o.bonusType || 'fixed'; $('bonus').value = o.bonus ?? 1000; $('bonusLetter').value = o.bonusLetter ?? 100; $('bonusType').dispatchEvent(new Event('change')); $('turnSec').value = o.turn; $('cost').value = o.cost; $('hints').value = o.hints; $('hintSec').value = o.hintSec; $('hintPrice').value = o.hintPrice; $('hints').dispatchEvent(new Event('change')); }
    await createGame(boards, o);
  }
})();
