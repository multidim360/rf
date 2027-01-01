// TV: "Se la sai, raddoppi": tabellone lampo affine dopo quello principale
(() => {
  const base_ = {solved, act, tick, loadBoard};
  // il secondo tabellone è quello scritto in admin; senza frase non si propone il raddoppio
  const pickExtra = main => main.extraPhrase && RF.layout(main.extraPhrase) ? {phrase:main.extraPhrase, title:main.extraTitle || main.title} : null;
  solved = function(){
    const S = H.S, k = 'p'+S.turn, amount = S.round[k];
    base_.solved();
    if (S.mode !== 'raddoppio' || !amount) return;
    H.extra = pickExtra(H.boards[S.idx]);
    if (!H.extra) return;
    S.dbl = amount; phase('DOUBLE_OFFER', `${S.msg} Se la sai, raddoppi ${amount} punti!`); S.turnEnd = Date.now()+10000;
  };
  function end(msg){
    const S = H.S; if (H.extra) S.mask = H.extra.phrase;
    phase('BOARD_SOLVED', msg); S.turnEnd = 0; S.nextAt = Date.now()+6000;
  }
  function start(){
    const S = H.S; S.used = S.picks; S.mask = RF.mask(H.extra.phrase, S.used);
    phase('DOUBLE_PLAY', 'Hai 20 secondi: una sola risposta!'); S.turnEnd = Date.now()+20000;
  }
  loadBoard = function(){ H.S.dbl = 0; base_.loadBoard(); };
  act = function(a){
    const S = H.S, k = 'p'+S.turn;
    if (!/^DOUBLE/.test(S.phase)) return base_.act(a);
    if (S.paused || a.seat !== S.turn || a.id !== players[k]?.id || a.turnId !== S.turnId) return;
    if (S.phase === 'DOUBLE_OFFER' && a.type === 'no') end('Raddoppio rifiutato: punti confermati.');
    else if (S.phase === 'DOUBLE_OFFER' && a.type === 'si') {
      Object.assign(S, {used:'', wrong:'', picks:'', cross:null, hint:'', hintOn:true, title:'Raddoppio: '+H.extra.title, mask:RF.mask(H.extra.phrase,'')});
      phase('DOUBLE_PICK', 'Scegli 4 consonanti e 1 vocale.'); S.turnEnd = Date.now()+30000;
    }
    else if (S.phase === 'DOUBLE_PICK' && a.type === 'letter') {
      const l = a.value;
      if (typeof l !== 'string' || !/^[A-Z]$/.test(l) || S.picks.includes(l)) return;
      const vowels = [...S.picks].filter(c => RF.VOWELS.includes(c)).length;
      if (RF.VOWELS.includes(l) ? vowels >= 1 : S.picks.length-vowels >= 4) return;
      S.picks += l;
      if (S.picks.length === 5) start(); else { S.turnId++; S.msg = 'Lettere scelte: '+[...S.picks].join(' '); }
    }
    else if (S.phase === 'DOUBLE_PLAY' && (a.type === 'solve' || a.type === 'pass')) {
      if (a.type === 'solve' && RF.key(a.value) === RF.key(H.extra.phrase)) { S.score[k] += S.dbl; end(`Esatto! Raddoppiato: altri ${S.dbl} punti.`); }
      else end('Niente raddoppio: i punti restano invariati.');
    }
    else return;
    publish();
  };
  tick = function(){
    const S = H.S;
    if (S.paused || !/^DOUBLE/.test(S.phase)) return base_.tick();
    if (Date.now() < S.turnEnd) return timers();
    if (S.phase === 'DOUBLE_OFFER') end('Tempo scaduto: punti confermati.');
    else if (S.phase === 'DOUBLE_PICK') start();
    else end('Tempo scaduto: i punti restano invariati.');
    publish();
  };
})();
