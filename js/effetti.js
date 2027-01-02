// TV: schermata 16:9, zoom, animazioni e travaso dei punti
(() => {
  const base_ = render, num = n => Math.round(n).toLocaleString('it-IT', {useGrouping:'always'});
  const game = $('game');
  let zoom = 1, prev = null, travaso = null;

  // il gioco è disegnato su 1600x900 e scalato per stare nello schermo
  function fit(){
    const on = !game.hidden;
    document.body.classList.toggle('ingame', on);
    for (const id of ['home','setup','lobby']) if ($(id)) $(id).style.zoom = zoom;
    if (!on) return;
    const spazio = innerHeight - ($('toolbar')?.offsetHeight || 0);
    game.style.setProperty('--t', Math.max(1,zoom));
    // le caselle del tabellone occupano sempre almeno il 60% dell'altezza dello schermo:
    // il resto della schermata si scala nello spazio che rimane
    const bh = innerHeight*.605, board = $('board');
    game.style.minHeight = '0';
    game.style.width = '1600px';
    // misura sempre nelle stesse condizioni: con l'altezza del giro prima l'arrotondamento fa tremolare lo schermo
    game.style.setProperty('--bh', '600px');
    const resto = game.offsetHeight - board.offsetHeight + 12;
    // a destra resta libero lo spazio dei comandi giocatore (tutto sullo stesso dispositivo)
    const pannello = $('giocatore'), largo = innerWidth - (pannello && !pannello.hidden ? pannello.offsetWidth+16 : 0);
    const s = Math.min(largo/1600*Math.min(zoom,1), Math.max(1, spazio-bh)/resto);
    game.style.setProperty('--bh', bh/s+'px');
    // il gioco occupa tutta la larghezza (anche sui 16:9) e il tabellone si allarga con lui
    const w = largo/s;
    game.style.width = w+'px';
    game.style.setProperty('--bw', w-72+'px');
    const h = spazio/s;
    game.style.minHeight = h+'px';
    game.style.transform = `scale(${s})`;
    game.style.left = Math.max(0, (largo-w*s)/2)+'px';
    // i punteggi totali restano al centro dello schermo, su tutta la larghezza
    const totali = $('totals'), ridotto = largo < innerWidth;
    totali.style.width = ridotto ? innerWidth/s+'px' : '';
    totali.style.marginLeft = ridotto ? -(parseFloat(game.style.left)/s + parseFloat(getComputedStyle(game).paddingLeft))+'px' : '';
    game.style.top = Math.max(0, (spazio-h*s)/2)+'px';
  }
  for (const [id,label,title,step] of [['zoomOut','−','Riduci',-.05],['zoomIn','+','Ingrandisci',.05]]) {
    const b = document.createElement('button'); b.id = id; b.textContent = label; b.title = b.ariaLabel = title;
    b.onclick = () => { zoom = Math.min(1.3, Math.max(.7, +(zoom+step).toFixed(2))); localStorage.setItem('rfzoom', zoom); fit(); };
    document.body.append(b);
  }

  // scritta a tutto schermo; per la bancarotta i punti persi vanno in pezzi
  function effetto(tipo, testo, punti = 0){
    const el = document.createElement('div'); el.className = 'fx '+tipo; el.setAttribute('aria-hidden','true');
    const pezzi = punti ? [...num(punti)].map(c => `<i style="--x:${(Math.random()-.5)*60}vw;--y:${20+Math.random()*45}vh;--r:${(Math.random()-.5)*540}deg">${c}</i>`).join('') : '';
    el.innerHTML = `<b>${testo}</b><div>${pezzi}</div>`;
    document.body.append(el); setTimeout(() => el.remove(), 2600);
  }

  function passo(){
    if (!travaso) return;
    const t = travaso, q = Math.min(1, Math.max(0, (Date.now()-t.start)/2500));
    const tot = document.querySelector(`#totals .${t.k} .valore`), par = document.querySelector(`#scores .${t.k}`);
    if (tot) { tot.textContent = num(t.from+(t.to-t.from)*q); tot.classList.toggle('travaso', q < 1); }
    if (par) { par.textContent = num(t.partial*(1-q)); par.classList.toggle('travaso', q < 1); }
  }
  function anima(){ passo(); if (travaso && Date.now()-travaso.start < 2500) requestAnimationFrame(anima); }

  render = function(){
    base_();
    if (H && H.S.phase !== 'LOBBY') {
      const S = H.S;
      if (prev && prev.turnId !== S.turnId) {
        const k = 'p'+prev.turn;
        if (/^BANCAROTTA/.test(S.msg)) {
          const lost = prev.round[k] - S.round[k] + prev.score[k] - S.score[k];
          effetto('crollo', /jolly/.test(S.msg) ? 'IL JOLLY TI SALVA' : 'BANCAROTTA', Math.max(0, lost));
        } else if (/^PASSA/.test(S.msg)) effetto('passa', /jolly/.test(S.msg) ? 'IL JOLLY TI SALVA' : 'PASSA');
        const win = Object.keys(S.score).find(p => S.score[p] > prev.score[p]);
        if (win && /^(BOARD_SOLVED|DOUBLE_OFFER)$/.test(S.phase)) {
          travaso = {k:win, from:prev.score[win], to:S.score[win], partial:prev.round[win], start:Date.now()+400, turnId:S.turnId};
          setTimeout(anima, 400);
        }
      }
      if (travaso && travaso.turnId !== S.turnId) travaso = null;
      prev = {turnId:S.turnId, turn:S.turn, score:{...S.score}, round:{...S.round}};
      passo();
    }
    fit();
  };
  addEventListener('resize', fit);
  setInterval(fit, 500);
})();
