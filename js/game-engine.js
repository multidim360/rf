// Versione del gioco: aumentare a ogni aggiornamento
document.body.insertAdjacentHTML('beforeend', '<div class="versione">v.1.8</div>');
// Regole condivise e accesso ai dati (Firebase oppure mock locale)
const RF = (() => {
  const VOWELS = 'AEIOU', CONS = 'BCDFGHJKLMNPQRSTVWXYZ', COLS = 14, ROWS = 4;
  // 24 spicchi in senso orario, ciascuno di 3 spazi; lo "specchio" ha valori diversi nei 3 spazi
  const SEGMENTS = ['BANCAROTTA',1000,200,700,'JOLLY',900,'PASSA',800,400,100,500,300,['BANCAROTTA','x2','BANCAROTTA'],800,200,900,300,500,'PASSA',400,200,700,100,500];
  const upper = s => String(s||'').toLocaleUpperCase('it').replace(/[’‘`´]/g,"'").replace(/_/g,' ').replace(/\s+/g,' ').trim();
  const base = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g,'');
  const key = s => base(upper(s)).replace(/[^A-Z0-9]/g,'');
  // initials: scopre anche la prima lettera di ogni parola (pure dopo l'apostrofo)
  const mask = (p, used, initials) => [...p].map((c,i,all) => /[A-Z]/.test(base(c)) && !used.includes(base(c)) && !(initials && (!i || /[\s'-]/.test(all[i-1]))) ? '_' : c).join('');
  const count = (p, l) => [...base(p)].filter(c => c === l).length;
  const left = (p, set) => [...set].some(l => count(p,l));
  // Restituisce le righe del tabellone, o null se la frase non ci sta
  function layout(text){
    const lines = [''];
    for (const w of text.split(' ')) {
      if (w.length > COLS) return null;
      const i = lines.length-1, t = lines[i] ? lines[i]+' '+w : w;
      if (t.length <= COLS) lines[i] = t; else lines.push(w);
    }
    return lines.length <= ROWS ? lines : null;
  }
  // Disegna la griglia; anima solo le celle appena scoperte
  function drawBoard(el, masked){
    const lines = layout(masked) || [];
    while (lines.length < ROWS) lines.length % 2 ? lines.push('') : lines.unshift('');
    const pad = ' '.repeat(Math.floor((COLS - Math.max(...lines.map(l => l.length)))/2));
    const chars = lines.flatMap(l => (l ? pad+l : '').padEnd(COLS).split(''));
    if (el.children.length !== chars.length) el.innerHTML = '<div class="cell"><b></b></div>'.repeat(chars.length);
    chars.forEach((c,i) => {
      const cell = el.children[i];
      if (cell.dataset.c === c) return;
      const reveal = cell.dataset.c === '_' && c !== '_';
      cell.dataset.c = c;
      const corner = c === ' ' && [0, COLS-1, COLS*(ROWS-1), COLS*ROWS-1].includes(i);
      cell.className = 'cell' + (c !== ' ' ? ' on' : '') + (reveal ? ' flip' : '') + (corner ? ' corner' : '');
      cell.firstChild.textContent = c === '_' ? '' : c;
    });
  }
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
  return {VOWELS,CONS,SEGMENTS,upper,base,key,mask,count,left,layout,drawBoard,net,mock,test,player};
})();
