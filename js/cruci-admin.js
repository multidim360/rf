// Configuratore CruciRuota: si tocca la casella, si sceglie il verso e si scrive la parola
(() => {
  const sec = el('section',''); sec.id = 'secC'; sec.hidden = true;
  sec.innerHTML = `<div class="box">
    <p><label>Categoria <input id="xCat" list="xCats" style="width:100%"></label><datalist id="xCats"></datalist></p>
    <p><select id="xList" aria-label="CruciRuota salvati" style="width:100%"></select></p>
    <p><input id="xTitle" placeholder="Titolo" style="width:100%"></p>
    <p><input id="xHint" placeholder="Indizio (facoltativo)" style="width:100%"></p>
    <p>Tocca la casella dove inizia la parola.</p>
    <div id="xGrid"></div>
    <div id="xIns" hidden><p id="xWhere"></p>
      <div class="row"><button id="xH">➡ Orizzontale</button><button id="xV">⬇ Verticale</button></div>
      <div class="row"><input id="xWord" placeholder="Parola" maxlength="14" autocapitalize="characters" autocomplete="off"><button id="xAdd">✔ Scrivi</button></div>
      <p id="xErr" class="err" aria-live="polite"></p></div>
    <div id="xList2" class="row"></div>
    <p id="xNote" aria-live="polite"></p>
    <div class="row"><button id="xProva">▶ Prova</button><button id="xSave">Salva online</button></div></div>`;
  $('secM').after(sec);
  const tab = el('button','🔠 CruciRuota'); tab.id = 'tabC'; $('tabM').after(tab);
  let id = null;
  const category = () => cats.find(c => !c.imported && c.category === $('xCat').value.trim());
  const W = 14, H = 10;
  let placedWords = [], sel = null, dir = null;   // parole: {w,x,y,d}
  const board = () => ({id:id || newId(), mode:'crociata', title:$('xTitle').value.trim(), hint:$('xHint').value.trim(), phrase:placedWords.map(p => p.w).join(' '), schema:placedWords.map(p => [p.x,p.y,p.d].join()).join(';'), extraTitle:'', extraPhrase:''});
  const cellsOf = p => [...RF.base(p.w)].map((l,k) => ({l, x:p.x+(p.d?0:k), y:p.y+(p.d?k:0)}));
  function letters(){
    const g = new Map();
    for (const p of placedWords) for (const c of cellsOf(p)) {
      const o = g.get(c.x+','+c.y) || {l:c.l, d:[]}; o.d.push(p.d); g.set(c.x+','+c.y, o);
    }
    return g;
  }
  // Errori della parola che si sta scrivendo, con le caselle da segnare in rosso
  function check(p){
    const g = letters(), has = (x,y) => g.has(x+','+y), err = new Set(), bad = new Set();
    const no = (t,x,y) => { err.add(t); bad.add(x+','+y); };
    const dx = p.d?0:1, dy = p.d?1:0, cells = cellsOf(p), n = cells.length;
    if (!/^[A-Z]{2,14}$/.test(RF.base(p.w))) err.add('Scrivi una sola parola, da 2 a 14 lettere.');
    if (p.x+dx*(n-1) >= W || p.y+dy*(n-1) >= H) err.add('La parola esce dal tabellone.');
    for (const [x,y] of [[p.x-dx,p.y-dy],[p.x+n*dx,p.y+n*dy]]) if (has(x,y)) no('La parola si attacca a un’altra all’inizio o alla fine.', x, y);
    for (const c of cells) {
      const o = g.get(c.x+','+c.y), dove = `riga ${c.y+1}, colonna ${c.x+1}`;
      if (o && o.d.includes(p.d)) no('Si sovrappone a una parola nello stesso verso.', c.x, c.y);
      else if (o && o.l !== c.l) no(`Incrocio errato in ${dove}: c’è ${o.l}, tu scrivi ${c.l}.`, c.x, c.y);
      else if (!o && (has(c.x+dy,c.y+dx) || has(c.x-dy,c.y-dx))) no(`In ${dove} la lettera ${c.l} tocca un’altra parola senza incrociarla.`, c.x, c.y);
    }
    return {err:[...err], bad, cells};
  }
  // Numero di parole non collegate alla prima
  function loose(){
    if (!placedWords.length) return 0;
    const keys = placedWords.map(p => cellsOf(p).map(c => c.x+','+c.y)), seen = new Set(keys[0]), left = new Set(keys.slice(1));
    for (let again = true; again;) { again = false; for (const k of left) if (k.some(c => seen.has(c))) { k.forEach(c => seen.add(c)); left.delete(k); again = true; } }
    return left.size;
  }
  const typed = () => RF.upper($('xWord').value);
  function draw(){
    const g = letters(), now = sel && dir !== null && typed() ? check({w:typed(), ...sel, d:dir}) : null;
    const ghost = new Map((now?.cells || []).map(c => [c.x+','+c.y, c.l]));
    $('xGrid').innerHTML = '';
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const k = x+','+y, b = el('button', ghost.get(k) || g.get(k)?.l || '', () => { sel = {x,y}; dir = null; $('xWord').value = ''; draw(); });
      b.type = 'button'; b.setAttribute('aria-label', `Riga ${y+1}, colonna ${x+1}`);
      b.className = now?.bad.has(k) ? 'no' : ghost.has(k) ? 'new' : sel?.x === x && sel?.y === y ? 'sel' : g.has(k) ? 'on' : '';
      $('xGrid').append(b);
    }
    $('xIns').hidden = !sel;
    if (sel) $('xWhere').textContent = `Inizio: riga ${sel.y+1}, colonna ${sel.x+1}. ${dir === null ? 'In che verso?' : dir ? 'Verticale' : 'Orizzontale'}`;
    $('xH').className = dir === 0 ? 'scelto' : ''; $('xV').className = dir === 1 ? 'scelto' : '';
    $('xWord').disabled = dir === null;
    $('xErr').textContent = now ? now.err.join(' ') : '';
    $('xAdd').disabled = !now || !!now.err.length;
    $('xList2').innerHTML = '';
    placedWords.forEach((p,i) => $('xList2').append(el('button', `${p.d ? '⬇' : '➡'} ${p.w} ✕`, () => { placedWords.splice(i,1); draw(); })));
    const n = placedWords.length, fuori = loose(), err = n < 2 ? 'Scrivi almeno 2 parole.' : fuori ? `Parole non collegate allo schema: ${fuori}. Incrociale prima di salvare.` : '';
    $('xNote').className = err ? 'err' : '';
    $('xNote').textContent = err || `Schema pronto: ${n} parole incrociate.`;
    $('xProva').disabled = $('xSave').disabled = !!err;
  }
  const pick = d => { dir = d; draw(); $('xWord').focus(); };
  $('xH').onclick = () => pick(0); $('xV').onclick = () => pick(1);
  $('xWord').oninput = draw;
  function add(){
    if ($('xAdd').disabled) return;
    placedWords.push({w:typed(), ...sel, d:dir}); sel = dir = null; $('xWord').value = ''; draw();
  }
  $('xAdd').onclick = add;
  $('xWord').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); add(); } };
  const css = el('style', `#xGrid{display:grid;grid-template-columns:repeat(14,1fr);gap:2px;max-width:560px;margin:auto}
    #xGrid button{aspect-ratio:3/4;min-width:0;min-height:0;margin:0;padding:0;border:0;border-radius:2px;background:#123fc0;color:#0b0d14;font:800 clamp(11px,3.6vw,22px)/1 Montserrat,Arial,sans-serif}
    #xGrid button.on{background:#fbfbfd}#xGrid button.sel{background:#ffd23f}#xGrid button.new{background:#9ef0a8}#xGrid button.no{background:#ff6b6b}
    #xH.scelto,#xV.scelto{outline:3px solid #ffd23f}`);
  document.head.append(css);
  function list(){
    const boards = (category()?.boards || []).filter(b => b.mode === 'crociata');
    $('xList').innerHTML = ''; $('xList').add(new Option('+ Nuovo CruciRuota', ''));
    for (const b of boards) $('xList').add(new Option(b.title || b.phrase, b.id));
    $('xList').value = id || '';
  }
  function open(b){
    id = b?.id || null;
    $('xTitle').value = b?.title || ''; $('xHint').value = b?.hint || '';
    placedWords = []; sel = dir = null; $('xWord').value = '';
    if (b) {
      const words = RF.upper(b.phrase).split(' ');
      let pos = b.schema ? b.schema.split(';').map(s => s.split(',').map(Number)) : null;
      if (pos?.length !== words.length) {
        const g = RF.cross(words.join(' ')); let at = 0;
        pos = g && words.map(w => {
          const c = i => g.cells.find(c => c[2] === i), [x,y] = c(at), d = c(at+1)[0] === x ? 1 : 0;
          at += w.length+1; return [x,y,d];
        });
      }
      if (pos) placedWords = words.map((w,i) => ({w, x:pos[i][0], y:pos[i][1], d:pos[i][2]}));
    }
    list(); draw();
  }
  $('xCat').onchange = () => { if (id) open(); else list(); };
  $('xList').onchange = () => open(category()?.boards.find(b => b.id === $('xList').value));
  $('xProva').onclick = () => provaGioco({category:$('xCat').value}, board(), 'crociata');
  $('xSave').onclick = async () => {
    const old = category(), b = board(), name = $('xCat').value.trim();
    if (!name || !b.title) return say('Scrivi categoria e titolo.');
    // stesso nome online scritto in modo diverso: si evita di sovrascriverlo
    if (!old && cats.some(c => !c.imported && slug(c.category) === slug(name))) return say('Esiste già una categoria simile: sceglila dall’elenco.');
    const boards = [...(old?.boards || [])], i = boards.findIndex(x => x.id === b.id);
    if (i < 0) boards.push(b); else boards[i] = b;
    const nuova = {category:name, boards};
    try {
      await saveCategory(nuova);
      if (old) cats[cats.indexOf(old)] = nuova; else cats.push(nuova);
      id = b.id; list(); say(`CruciRuota “${b.title}” salvato in ${name}.`);
    } catch(e) { fail(e); }
  };
  tab.onclick = () => {
    $('secB').hidden = $('secM').hidden = true; sec.hidden = false;
    $('xCats').innerHTML = ''; for (const c of cats) if (!c.imported) $('xCats').append(new Option(c.category));
    list(); draw();
  };
  for (const t of ['tabB','tabM']) $(t).addEventListener('click', () => sec.hidden = true);
})();
