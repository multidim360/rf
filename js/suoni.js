// Suoni della TV, sintetizzati con Web Audio: nessun file audio da caricare
(() => {
  let ctx = null, muto = localStorage.getItem('rfmuto') === '1', prima = null, battito = null;
  const audio = () => { ctx ||= new (window.AudioContext || window.webkitAudioContext)(); if (ctx.state === 'suspended') ctx.resume(); return ctx; };
  // il browser permette l'audio solo dopo un tocco o un tasto
  for (const e of ['pointerdown','keydown']) addEventListener(e, () => { if (!muto) audio(); }, {capture:true});

  // una nota: frequenza, inizio, durata, forma, volume, frequenza finale
  function nota(f, da = 0, dura = .2, tipo = 'sine', vol = .22, fine = f){
    if (muto) return;
    const c = audio(), o = c.createOscillator(), g = c.createGain(), t = c.currentTime+da;
    o.type = tipo; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(fine, t+dura);
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t+.015); g.gain.exponentialRampToValueAtTime(.0001, t+dura);
    o.connect(g).connect(c.destination); o.start(t); o.stop(t+dura+.05);
  }
  const SUONI = {
    // ticchettio che rallenta per i 4 secondi del giro
    ruota: () => { for (let i = 0; i < 48; i++) nota(i%2 ? 900 : 1150, 4*(1-Math.pow(1-i/48, .4)), .035, 'square', .09); },
    errore: () => nota(220, 0, .3, 'square', .14, 150),
    passa: () => { nota(700, 0, .45, 'triangle', .25, 250); nota(520, .18, .45, 'triangle', .2, 180); },
    bancarotta: () => { [392,330,262,196].forEach((f,i) => nota(f, i*.28, .35, 'sawtooth', .16, f*.92)); nota(130, 1.15, 1.1, 'sawtooth', .2, 45); },
    indovinata: () => [523,659,784,1047].forEach((f,i) => nota(f, i*.11, i === 3 ? .7 : .18, 'triangle', .26)),
    errata: () => { nota(196, 0, .3, 'sawtooth', .18); nota(147, .34, .6, 'sawtooth', .2); },
    speciale: () => [880,1109,1319,1760,2217,1760,2217].forEach((f,i) => nota(f, i*.08, .22, 'sine', .18)),
    vittoria: () => {
      [[523,0],[523,.18],[523,.36],[659,.54],[784,.9],[659,1.26],[784,1.44]].forEach(([f,t]) => nota(f, t, .22, 'triangle', .25));
      [523,659,784,1047].forEach(f => nota(f, 1.75, 1.6, 'triangle', .14));
    }
  };
  // sottofondo della Ruota dei Campioni: battito basso e nota tesa, a volume ridotto
  function tensione(accesa){
    if (accesa && !muto && !battito) {
      let n = 0;
      const colpo = () => { nota(62, 0, .22, 'sine', .14, 45); nota(58, .28, .2, 'sine', .09, 42); nota(n++ % 8 < 4 ? 220 : 233, 0, 1.15, 'triangle', .025); };
      colpo(); battito = setInterval(colpo, 1100);
    } else if ((!accesa || muto) && battito) { clearInterval(battito); battito = null; }
  }

  function evento(a, S){
    const m = S.msg || '';
    // finale: l'esito del tabellone sta nei risultati
    const nuovo = (S.results || []).find((r,i) => r && !a.results[i]);
    if (S.phase === 'FINISHED') return 'vittoria';
    if (S.phase === 'F_ENV' && S.open >= 0) return 'speciale';
    if (/bancarotta/i.test(m) && !/Attivi|Attivata|è bancarotta/i.test(m)) return 'bancarotta';
    if (/^PASSA|^Passo|\spassa\./.test(m)) return 'passa';
    if (nuovo) return nuovo === 'v' ? 'indovinata' : 'errata';
    if (/soluzione errata/i.test(m)) return 'errata';
    if (S.phase === 'BOARD_SOLVED' && /risolve|Esatto|TRIPLETE/.test(m)) return 'indovinata';
    if (S.wrong.length > a.wrong || /Tempo scaduto|Nessuno ha indovinato/.test(m)) return 'errore';
    if (a.phase === 'SPINNING') {
      const seg = [RF.SEGMENTS[S.seg]].flat(), v = seg[S.slot] ?? seg[0];
      if (typeof v === 'string' && !['PASSA','BANCAROTTA'].includes(v) && !(v === 'JOLLY' && a.jolly)) return 'speciale';
    }
  }

  $('vista').insertAdjacentHTML('afterbegin', '<button id="audioBtn"></button>');
  const etichetta = () => { const b = $('audioBtn'); b.textContent = muto ? '🔇' : '🔊'; b.title = b.ariaLabel = muto ? 'Attiva i suoni' : 'Disattiva i suoni'; };
  $('audioBtn').onclick = () => { muto = !muto; localStorage.setItem('rfmuto', muto ? '1' : '0'); etichetta(); if (muto) { ctx?.suspend(); tensione(false); } else { audio(); render(); } };
  etichetta();

  window.RFsuono = nome => SUONI[nome]?.();
  const base_ = render;
  render = function(){
    base_();
    if (!H || H.S.phase === 'LOBBY') return tensione(false);
    const S = H.S;
    if (prima && prima.turnId !== S.turnId) {
      const s = S.phase === 'SPINNING' ? 'ruota' : evento(prima, S);
      if (s === 'vittoria') setTimeout(SUONI.vittoria, Math.max(0, (window.RFbusteFino || 0) - Date.now()));
      else if (s) SUONI[s]();
    }
    prima = {turnId:S.turnId, phase:S.phase, wrong:S.wrong.length, jolly:!!S.jollyTaken, results:[...(S.results || ['','',''])]};
    tensione(S.mode === 'finale' && !S.paused && S.phase !== 'FINISHED');
  };
})();
