// Versione del gioco: aumentare a ogni aggiornamento
document.body.insertAdjacentHTML('beforeend', '<div class="versione">v.6.5</div>');
// Regole condivise e accesso ai dati (Firebase oppure mock locale)
const RF = (() => {
  const VOWELS = 'AEIOU', CONS = 'BCDFGHJKLMNPQRSTVWXYZ', COLS = 14, ROWS = 4;
  // 24 spicchi in senso orario, ciascuno di 3 spazi; lo "specchio" ha valori diversi nei 3 spazi
  const SEGMENTS = ['BANCAROTTA',1000,200,700,'JOLLY',900,'PASSA',800,400,100,500,300,['BANCAROTTA','x2','BANCAROTTA'],800,200,900,300,500,'PASSA',400,200,700,100,500];
  const upper = s => String(s||'').normalize('NFC').toLocaleUpperCase('it').replace(/[’‘`´]/g,"'").replace(/_/g,' ').replace(/\s+/g,' ').trim();
  const base = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g,'');
  const key = s => base(upper(s)).replace(/[^A-Z0-9]/g,'');
  // casella della soluzione: maiuscolo e senza punteggiatura (il trattino diventa spazio)
  const pulisci = s => s.toLocaleUpperCase('it').replace(/[-–—]/g,' ').replace(/[^\p{L}\p{M}\p{N}\s]/gu,'').replace(/\s{2,}/g,' ');
  addEventListener('input', e => {
    const el = e.target;
    if (!['answer','tvAnswer'].includes(el.id)) return;
    const v = pulisci(el.value), fine = pulisci(el.value.slice(0, el.selectionStart)).length;
    if (v !== el.value) { el.value = v; el.setSelectionRange(fine, fine); }
  });
  // initials: scopre anche la prima lettera di ogni parola (pure dopo l'apostrofo)
  const mask = (p, used, initials) => [...p].map((c,i,all) => /[A-Z]/.test(base(c)) && !used.includes(base(c)) && !(initials && (!i || /[\s'-]/.test(all[i-1]))) ? '_' : c).join('');
  const count = (p, l) => [...base(p)].filter(c => c === l).length;
  const left = (p, set) => [...set].some(l => count(p,l));
  // Righe, a capo e disegno stanno in board.js
  const layout = text => Board.tokenizeBoard(text).valid || null;
  // Una maschera senza '_' è la frase risolta: va mostrata tutta
  const drawBoard = (el, masked) => Board.render(el, Board.tokenizeBoard(masked, {reveal:true}),
    (cell, ch) => el.dispatchEvent(new CustomEvent('lettera-rivelata', {bubbles:true, detail:{cell, ch}})));
  const cfg = window.FIREBASE_CONFIG;
  const q = new URLSearchParams(location.search), test = q.has('test'), player = +q.get('p') || 0;
  const mock = test || !cfg || cfg.apiKey.startsWith('INSERISCI');
  let net;
  if (!mock) {
    firebase.initializeApp(cfg);
    const db = firebase.database();
    net = {
      get: p => db.ref(p).once('value').then(s => s.val()),
      set: (p,v) => db.ref(p).set(v),
      on: (p,cb) => db.ref(p).on('value', s => cb(s.val())),
      tx: (p,fn) => db.ref(p).transaction(fn).then(r => r.committed),
      presence: p => db.ref('.info/connected').on('value', s => {
        if (s.val()) db.ref(p).onDisconnect().set(false).then(() => db.ref(p).set(true));
      })
    };
  } else if (window.FIREBASE_CONFIG) {
    const subs = [], KEY = test ? 'rftest' : 'rfmock';
    const load = () => JSON.parse(localStorage.getItem(KEY) || '{}');
    const read = p => p.split('/').reduce((o,k) => o?.[k], load()) ?? null;
    const fire = () => subs.forEach(s => { const v = read(s.p), j = JSON.stringify(v); if (j !== s.j) { s.j = j; s.cb(v); } });
    const write = (p,v) => {
      const root = load(), ks = p.split('/'), last = ks.pop();
      const o = ks.reduce((o,k) => o[k] ??= {}, root);
      if (v === null) delete o[last]; else o[last] = v;
      localStorage.setItem(KEY, JSON.stringify(root));
      setTimeout(fire);
    };
    addEventListener('storage', fire);
    net = {
      get: async p => read(p),
      set: async (p,v) => write(p,v),
      on: (p,cb) => { subs.push({p,cb}); setTimeout(fire); },
      tx: async (p,fn) => { const v = fn(read(p)); if (v === undefined) return false; write(p,v); return true; },
      presence: p => { write(p,true); addEventListener('pagehide', () => write(p,false)); addEventListener('pageshow', () => write(p,true)); }
    };
  }
  const MODES = {classic:'Classico', triplete:'Triplete', rapido:'Express', mistero:'Mistero', crociata:'CruciRuota', cinema:'Cinema', raddoppio:'Se la sai, raddoppi'};
  // nel generatore di partite si scelgono anche Ultimo Round e Finale
  const MATCH_MODES = {...MODES, ultimo:'Ultimo Round', finale:'Finale'};
  // ID stabile per i tabelloni che non ne hanno ancora uno
  const boardId = (cat, p) => 'b' + [...key(cat+'|'+p)].reduce((h,c) => (h*31 + c.charCodeAt(0)) >>> 0, 7).toString(36);
  // Incrocia le parole (max 14x10); ogni cella rimanda alla posizione nella frase
  // Schema disegnato a mano: "x,y,verso" per ogni parola, nell'ordine della frase
  function placed(phrase, schema){
    const pos = String(schema).split(';'), words = phrase.split(' '), grid = new Map();
    if (pos.length !== words.length) return null;
    let at = 0;
    for (const [n,word] of words.entries()) {
      const [x,y,d] = pos[n].split(',').map(Number);
      for (const [k,l] of [...base(word)].entries()) {
        const X = x+(d?0:k), Y = y+(d?k:0), c = grid.get(X+','+Y);
        if (c && c.l !== l) return null;
        if (!c) grid.set(X+','+Y, {x:X,y:Y,l,i:at+k});
      }
      at += word.length+1;
    }
    const all = [...grid.values()], mx = Math.min(...all.map(c => c.x)), my = Math.min(...all.map(c => c.y));
    // schema che sta nel tabellone TV (4 righe, senza i 4 angoli): le parole restano dove sono state scritte
    if (all.every(c => inBoard(c.x, c.y))) return {w:14, h:4, full:true, cells:all.map(c => [c.x, c.y, c.i])};
    return {w:Math.max(...all.map(c => c.x))-mx+1, h:Math.max(...all.map(c => c.y))-my+1, cells:all.map(c => [c.x-mx, c.y-my, c.i])};
  }
  const corner = (x,y) => (x === 0 || x === 13) && (y === 0 || y === 3);
  const inBoard = (x,y) => x >= 0 && x < 14 && y >= 0 && y < 4 && !corner(x,y);
  function cross(phrase, schema){
    const mano = schema && placed(phrase, schema);
    if (mano) return mano;
    let at = 0;
    const words = phrase.split(' ').map(w => { const o = {w:base(w), at}; at += w.length+1; return o; }).sort((a,b) => b.w.length-a.w.length);
    if (words.length < 2 || words[0].w.length > COLS) return null;
    const grid = new Map(), get = (x,y) => grid.get(x+','+y);
    const put = (o,x,y,d) => [...o.w].forEach((l,k) => { const X = x+(d?0:k), Y = y+(d?k:0); if (!get(X,Y)) grid.set(X+','+Y, {x:X,y:Y,l,d,i:o.at+k}); });
    const fits = (o,x,y,d) => {
      const dx = d?0:1, dy = d?1:0, n = o.w.length;
      if (get(x-dx,y-dy) || get(x+n*dx,y+n*dy)) return false;
      const ok = [...o.w].every((l,k) => { const X = x+k*dx, Y = y+k*dy, c = get(X,Y); return c ? c.l === l && c.d !== d : !get(X+dy,Y+dx) && !get(X-dy,Y-dx); });
      const all = [...grid.values()], xs = all.map(c => c.x).concat(x, x+(n-1)*dx), ys = all.map(c => c.y).concat(y, y+(n-1)*dy);
      return ok && Math.max(...xs)-Math.min(...xs) < COLS && Math.max(...ys)-Math.min(...ys) < 10;
    };
    put(words.shift(),0,0,0);
    let tries = 4000;
    const solve = list => !list.length || list.some((o,n) => {
      for (const c of [...grid.values()]) for (let k = 0; k < o.w.length; k++) {
        const d = c.d?0:1, x = c.x-(d?0:k), y = c.y-(d?k:0);
        if (tries <= 0 || o.w[k] !== c.l || !fits(o,x,y,d)) continue;
        tries--;
        const prima = new Set(grid.keys()); put(o,x,y,d);
        if (solve(list.filter((_,m) => m !== n))) return true;
        for (const key of [...grid.keys()]) if (!prima.has(key)) grid.delete(key);
      }
      return false;
    });
    if (!solve(words)) return null;
    const all = [...grid.values()], mx = Math.min(...all.map(c => c.x)), my = Math.min(...all.map(c => c.y));
    return {w:Math.max(...all.map(c => c.x))-mx+1, h:Math.max(...all.map(c => c.y))-my+1, cells:all.map(c => [c.x-mx, c.y-my, c.i])};
  }
  function drawCross(el, chars, g){
    if (g.full) {
      const at = new Map(g.cells.map(([x,y,i]) => [y*14+x, chars[i] === '_' ? '' : chars[i]]));
      el.classList.remove('cruci');
      el.innerHTML = Array.from({length:56}, (_,n) => `<div class="cell${at.has(n) ? ' on' : corner(n%14, Math.floor(n/14)) ? ' corner' : ''}"><b>${at.get(n) || ''}</b></div>`).join('');
      return;
    }
    el.classList.add('cruci'); el.style.setProperty('--n', Math.max(g.w, 9)); el.style.setProperty('--r', Math.max(...g.cells.map(c => c[1]))+1);
    el.innerHTML = g.cells.map(([x,y,i]) => `<div class="cell on" style="grid-area:${y+1}/${x+1}"><b>${chars[i] === '_' ? '' : chars[i]}</b></div>`).join('');
  }
  const fitsMode = (p, mode, schema) => mode === 'crociata' ? !!cross(p, schema) : !!layout(p);
  return {pulisci,MODES,MATCH_MODES,boardId,cross,drawCross,fitsMode,VOWELS,CONS,SEGMENTS,upper,base,key,mask,count,left,layout,drawBoard,net,mock,test,player};
})();
