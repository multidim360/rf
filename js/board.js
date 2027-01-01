// Tabellone: funzioni pure (testabili con Node) e un solo disegnatore per TV, telefoni ed editor
(function(root){
  const COLS = 14, ROWS = 4;
  const APOSTROPHES = "'’‘`´", PUNCT = ',.!?:;-–—…"«»“”()';
  const normalizeChar = ch => String(ch).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase();
  const normalizeLetter = normalizeChar;
  const isLetter = ch => /^[A-Z]$/.test(normalizeChar(ch));
  const playableKey = phrase => [...String(phrase).normalize('NFC')].map(normalizeChar).filter(c => /^[A-Z]$/.test(c)).join('');

  // Una parola = caselle che occupano una colonna; apostrofi e punteggiatura si agganciano a una casella
  function words(text){
    const out = [];
    let lead = ''; // segni isolati all'inizio della frase
    for (const raw of text.split(/\s+/).filter(Boolean)) {
      const cells = []; let pre = '';
      const chars = [...raw];
      chars.forEach((ch,i) => {
        const apo = APOSTROPHES.includes(ch);
        if (apo || PUNCT.includes(ch)) {
          // apostrofo tra due lettere: sta sulla parola successiva (L'|ISOLA); la punteggiatura resta a sinistra
          const next = chars.slice(i+1).some(c => !APOSTROPHES.includes(c) && !PUNCT.includes(c));
          if (next && (apo || !cells.length)) pre += ch;
          else if (cells.length) cells[cells.length-1].post += ch;
          else if (out.length) out[out.length-1].at(-1).post += ' '+ch;
          else lead += ch;
        } else { cells.push({ch, pre:lead+pre, post:''}); pre = ''; lead = ''; }
      });
      if (cells.length) out.push(cells);
    }
    return out;
  }
  // Va a capo solo tra parole; una composta troppo lunga si divide dopo il trattino
  function wrap(list){
    const lines = [[]];
    const parts = list.flatMap(w => {
      if (w.length <= COLS) return [w];
      const out = [[]];
      for (const c of w) { out.at(-1).push(c); if (c.post.includes('-')) out.push([]); }
      return out.filter(p => p.length);
    });
    for (const w of parts) {
      if (w.length > COLS) return null;
      const line = lines.at(-1);
      if (!line.length) line.push(...w);
      else if (line.length+1+w.length <= COLS) line.push(null, ...w);
      else lines.push([...w]);
    }
    return lines.length <= ROWS ? lines : null;
  }

  // phrase può essere la frase intera o la maschera di gioco ('_' = casella ancora chiusa)
  function tokenizeBoard(phrase, {reveal = false} = {}){
    const displayText = String(phrase).normalize('NFC').toLocaleUpperCase('it').replace(/\s+/g,' ').trim();
    const lines = wrap(words(displayText)), masked = displayText.includes('_');
    const state = {displayText, playableKey:playableKey(displayText), rows:ROWS, cols:COLS, valid:!!lines, called:[], cells:[]};
    if (!lines) return state;
    const top = Math.floor((ROWS-lines.length)/2), left = Math.floor((COLS-Math.max(...lines.map(l => l.length)))/2);
    lines.forEach((line,r) => line.forEach((c,i) => {
      if (!c) return;
      const row = top+r, col = left+i;
      const mark = (ch,side) => state.cells.push({state:APOSTROPHES.includes(ch) ? 'apostrophe' : 'punct', ch, row, col, side});
      [...c.pre].forEach(ch => mark(ch,'pre'));
      const letter = c.ch === '_' || isLetter(c.ch);
      // in una maschera le lettere in chiaro sono già scoperte; in una frase intera partono chiuse
      state.cells.push({state:!letter ? 'punct' : c.ch !== '_' && (reveal || masked) ? 'revealed' : 'hidden',
        ch:c.ch, norm:letter && c.ch !== '_' ? normalizeChar(c.ch) : '', row, col});
      [...c.post.replace(/ /g,'')].forEach(ch => mark(ch,'post'));
    }));
    return state;
  }
  // Non modifica lo stato ricevuto: restituisce quello nuovo e le caselle appena scoperte
  function revealLetter(boardState, guessedLetter){
    const l = normalizeLetter(guessedLetter);
    if (!/^[A-Z]$/.test(l)) return {state:boardState, found:0, revealed:[], status:'invalid'};
    if (boardState.called.includes(l)) return {state:boardState, found:0, revealed:[], status:'repeated'};
    const revealed = [];
    const cells = boardState.cells.map((c,i) => c.state === 'hidden' && c.norm === l ? (revealed.push(i), {...c, state:'revealed'}) : c);
    const state = {...boardState, called:[...boardState.called, l], cells};
    return {state, found:revealed.length, revealed, status:!revealed.length ? 'absent' : cells.some(c => c.state === 'hidden') ? 'found' : 'solved'};
  }

  // Disegno: 56 caselle; apostrofi e punteggiatura stanno nel blu, non nelle caselle
  function render(el, state, onReveal){
    const grid = Array.from({length:ROWS*COLS}, () => ({ch:null, pre:'', post:''}));
    for (const c of state.cells) {
      const g = grid[c.row*COLS+c.col];
      if (c.side) g[c.side] += c.ch;
      else g.ch = c.state === 'hidden' ? '_' : c.ch;
    }
    // ogni segno vive nel blu, sul confine fra due colonne: mai dentro la casella bianca
    const marks = grid.map(() => ({l:'', r:'', gl:false, gr:false, mid:false}));
    grid.forEach((g,i) => {
      const col = i % COLS, white = j => grid[j].ch !== null;
      if (g.pre) {
        if (!col) { marks[i].l += g.pre; marks[i].gl = true; }
        else if (white(i-1)) { marks[i].l += g.pre; marks[i].mid = marks[i].gl = marks[i-1].gr = true; }
        else marks[i-1].r += g.pre;
      }
      if (g.post) {
        if (col === COLS-1) { marks[i].r += g.post; marks[i].gr = true; }
        else if (white(i+1)) { marks[i+1].l += g.post; marks[i+1].mid = marks[i+1].gl = marks[i].gr = true; }
        else marks[i+1].l += g.post;
      }
    });
    const height = m => m === '?' ? 'ask' : m === '!' ? 'bang' : m === '?!' ? 'askbang' : APOSTROPHES.includes(m[0]) || '"«»“”'.includes(m[0]) ? 'top' : ',.…'.includes(m[0]) ? 'bottom' : 'middle';
    if (el.children.length !== grid.length) el.innerHTML = '<div class="cell"><b></b></div>'.repeat(grid.length);
    grid.forEach((g,i) => {
      const cell = el.children[i], b = cell.firstChild, m = marks[i], sig = [g.ch ?? ' ', m.l, m.r, m.gl, m.gr, m.mid].join('|');
      if (cell.dataset.sig === sig) return;
      const flip = cell.dataset.c === '_' && g.ch && g.ch !== '_';
      cell.dataset.sig = sig; cell.dataset.c = g.ch ?? ' ';
      const corner = g.ch === null && !m.l && !m.r && [0, COLS-1, COLS*(ROWS-1), COLS*ROWS-1].includes(i);
      cell.className = 'cell' + (g.ch !== null ? ' on' : '') + (flip ? ' flip' : '') + (corner ? ' corner' : '')
        + (m.gl ? ' gap-l' : '') + (m.gr ? ' gap-r' : '') + (m.mid ? ' mid' : '')
        + (m.l ? ' l-'+height(m.l) : '') + (m.r ? ' r-'+height(m.r) : '');
      b.textContent = g.ch === '_' || g.ch === null ? '' : g.ch;
      cell.dataset.l = m.l; cell.dataset.r = m.r;
      if (flip) onReveal?.(cell, g.ch);
    });
  }
  const api = {COLS, ROWS, normalizeChar, normalizeLetter, playableKey, tokenizeBoard, revealLetter, render};
  if (typeof module === 'object' && module.exports) module.exports = api; else root.Board = api;
})(this);
