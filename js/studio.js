// Configuratore di categorie e tabelloni, generatore di partite
const $ = id => document.getElementById(id), db = firebase.database(), auth = firebase.auth();
let cats = [], cur = 0, matches = {}, match = {id:null, items:[]};
const say = t => $('msg').textContent = t;
const fail = e => say(e.code === 'PERMISSION_DENIED' ? 'Permesso negato: controlla le regole Firebase (anche "partite").' : 'Errore: ' + e.message);
const slug = s => RF.base(s).toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'') || 'categoria';
const newId = () => 'b' + Date.now().toString(36) + Math.random().toString(36).slice(2,6);
const el = (tag, text, onclick) => Object.assign(document.createElement(tag), {textContent:text, onclick});
const modeSelect = (value, change, modes = RF.MODES) => {
  const s = document.createElement('select');
  for (const [k,v] of Object.entries(modes)) s.add(new Option(v,k));
  s.value = value; s.onchange = () => change(s.value); return s;
};
const withIds = c => ({category:c.category, boards:(c.boards || []).map(b => ({id:b.id || RF.boardId(c.category, b.phrase), title:b.title || '', phrase:b.phrase || '', hint:b.hint || '', mode:b.mode || 'classic', extraTitle:b.extraTitle || '', extraPhrase:b.extraPhrase || ''}))});

async function load(){
  try {
    const json = async f => (await fetch('categories/'+f, {cache:'no-store'})).json();
    cats = [];
    for (const f of await json('index.json')) cats.push(withIds(await json(f)));
    for (const c of Object.values((await db.ref('categories').once('value')).val() || {})) cats = [...cats.filter(x => x.category !== c.category), withIds(c)];
    matches = (await db.ref('partite').once('value')).val() || {};
    drawBoards(); drawMatch();
  } catch(e) { fail(e); }
}
function options(select, value){
  select.innerHTML = '';
  cats.forEach((c,i) => select.add(new Option(`${c.category || 'Senza nome'} (${c.boards.length})`, i)));
  select.value = value;
}
function drawBoards(){
  const c = cats[cur] ||= {category:'', boards:[]};
  options($('cat'), cur); $('catName').value = c.category; $('list').innerHTML = '';
  c.boards.forEach((b,i) => {
    const box = el('div',''), preview = el('div',''), note = el('small',''), row = el('div','');
    box.className = 'box'; row.className = 'row'; preview.className = 'board'; note.className = 'err';
    const show = () => {
      const p = RF.upper(b.phrase), ok = RF.fitsMode(p, b.mode);
      preview.className = 'board'; preview.innerHTML = '';
      if (ok && b.mode === 'crociata') RF.drawCross(preview, p, RF.cross(p)); else if (ok) RF.drawBoard(preview, p);
      note.textContent = b.extraPhrase && !RF.layout(RF.upper(b.extraPhrase)) ? 'Frase del raddoppio troppo lunga.' : b.mode === 'raddoppio' && !b.extraPhrase ? 'Scrivi la frase del raddoppio.' : ok || !p ? '' : b.mode === 'crociata' ? 'Servono almeno 2 parole che si possano incrociare.' : 'Frase troppo lunga.';
    };
    for (const [f,label] of [['title','Titolo'],['phrase','Frase (CruciRuota: parole separate da spazio)'],['hint','Indizio'],['extraTitle','Raddoppio: titolo (facoltativo)'],['extraPhrase','Raddoppio: frase del secondo tabellone']]) {
      const x = el('input',''); x.placeholder = label; x.value = b[f]; x.style.width = '100%';
      x.oninput = () => { b[f] = x.value; show(); }; box.append(x);
    }
    row.append(modeSelect(b.mode, v => { b.mode = v; show(); }),
      el('button','Duplica', () => { c.boards.splice(i+1, 0, {...b, id:newId()}); drawBoards(); }),
      el('button','Elimina', () => { if (confirm('Eliminare il tabellone?')) { c.boards.splice(i,1); drawBoards(); } }));
    box.append(row, note, preview); $('list').append(box); show();
  });
}
function drawMatch(){
  const all = new Map(cats.flatMap(c => c.boards.map(b => [b.id, {...b, category:c.category}])));
  $('picked').innerHTML = '';
  match.items.forEach((it,i) => {
    const b = all.get(it.id), row = el('p',''), move = d => { const j = i+d; if (match.items[j]) { [match.items[i], match.items[j]] = [match.items[j], it]; drawMatch(); } };
    row.className = 'row';
    row.append(el('span', `${i+1}. ${b ? b.category+': '+b.phrase : 'Tabellone eliminato'}`), modeSelect(it.mode, v => { it.mode = v; drawMatch(); }, RF.MATCH_MODES),
      el('button','↑', () => move(-1)), el('button','↓', () => move(1)), el('button','✕', () => { match.items.splice(i,1); drawMatch(); }));
    if (b && !RF.fitsMode(RF.upper(b.phrase), it.mode)) row.append(el('small','⚠ Non adatto a questa modalità'));
    if (b && it.mode === 'raddoppio' && !b.extraPhrase) row.append(el('small','⚠ Manca la frase del raddoppio (scheda Tabelloni)'));
    $('picked').append(row);
  });
  const sel = +$('mCat').value || 0;
  options($('mCat'), sel); $('pool').innerHTML = '';
  for (const b of cats[sel]?.boards || []) {
    const row = el('p',''); row.append(el('button','+', () => { match.items.push({id:b.id, mode:b.mode}); drawMatch(); }), ' '+b.phrase); $('pool').append(row);
  }
  $('saved').innerHTML = '';
  for (const [id,m] of Object.entries(matches)) {
    const row = el('p', `${m.name} (${m.items.length}) `);
    row.append(el('button','Modifica', () => { match = {id, items:m.items.map(x => ({...x}))}; $('mName').value = m.name; drawMatch(); }), ' ',
      el('button','Elimina', () => confirm(`Eliminare ${m.name}?`) && db.ref('partite/'+id).remove().then(load).catch(fail)));
    $('saved').append(row);
  }
}
async function saveCategory(c){
  const boards = c.boards.map(b => ({...b, phrase:RF.upper(b.phrase), extraPhrase:RF.upper(b.extraPhrase)}));
  if (!c.category.trim() || !boards.length || boards.some(b => !b.title.trim() || !RF.fitsMode(b.phrase, b.mode) || (b.extraPhrase && !RF.layout(b.extraPhrase)))) throw Error('servono nome categoria, almeno un tabellone, tutti con titolo e frase adatta.');
  await db.ref('categories/'+slug(c.category)).set({category:c.category.trim(), boards});
}
$('login').onsubmit = e => { e.preventDefault(); auth.signInWithEmailAndPassword('admin@ruota.app', $('pass').value).then(() => say('')).catch(fail); };
auth.onAuthStateChanged(u => { $('login').hidden = !!u; $('app').hidden = !u; if (u) load(); });
$('tabB').onclick = () => { $('secB').hidden = false; $('secM').hidden = true; drawBoards(); };
$('tabM').onclick = () => { $('secB').hidden = true; $('secM').hidden = false; drawMatch(); };
$('cat').onchange = () => { cur = +$('cat').value; drawBoards(); };
$('mCat').onchange = drawMatch;
$('catName').oninput = () => cats[cur].category = $('catName').value;
$('newCat').onclick = () => { cur = cats.push({category:'', boards:[]})-1; drawBoards(); };
$('add').onclick = () => { cats[cur].boards.push({id:newId(), title:'', phrase:'', hint:'', mode:'classic'}); drawBoards(); };
$('save').onclick = () => saveCategory(cats[cur]).then(() => { say('Categoria salvata.'); drawBoards(); }).catch(fail);
$('export').onclick = () => {
  const a = el('a',''); a.href = URL.createObjectURL(new Blob([JSON.stringify(cats[cur], null, 2)], {type:'application/json'}));
  a.download = slug(cats[cur].category)+'.json'; a.click();
};
$('import').onchange = async e => {
  try { const c = withIds(JSON.parse(await e.target.files[0].text())); cur = cats.push(c)-1; drawBoards(); say('Importata: premi Salva categoria.'); } catch(x) { fail(x); }
};
$('mNew').onclick = () => { match = {id:null, items:[]}; $('mName').value = ''; drawMatch(); };
// controlla composizione e ordine di Triplete, Ultimo Round e Finale
function orderError(items, all){
  const at = m => items.flatMap((it,i) => it.mode === m ? [i] : []), t = at('triplete'), u = at('ultimo'), f = at('finale'), n = items.length;
  for (let i = 0; i < t.length; i += 3) {
    const g = t.slice(i, i+3);
    if (g.length < 3 || g[2]-g[0] !== 2 || new Set(g.map(j => all.get(items[j].id).c)).size > 1) return 'Il Triplete richiede 3 tabelloni di fila della stessa categoria.';
  }
  if (f.length && (f.length !== 3 || f[0] !== n-3)) return 'La Finale richiede 3 tabelloni, in fondo alla partita.';
  if (u.length > 1 || (u.length && u[0] !== n-f.length-1)) return 'Può esserci un solo Ultimo Round: per ultimo, o subito prima della Finale.';
}
$('mSave').onclick = async () => {
  const name = $('mName').value.trim(), all = new Map(cats.flatMap(c => c.boards.map(b => [b.id, {b,c}])));
  if (!name || !match.items.length || match.items.some(it => !all.has(it.id) || !RF.fitsMode(RF.upper(all.get(it.id).b.phrase), it.mode) || (it.mode === 'raddoppio' && !all.get(it.id).b.extraPhrase))) return say('Servono un nome e tabelloni adatti alla modalità scelta.');
  const wrong = orderError(match.items, all);
  if (wrong) return say(wrong);
  try {
    // le categorie usate vanno online, così gli ID restano stabili; la partita contiene solo ID e modalità
    for (const c of new Set(match.items.map(it => all.get(it.id).c))) await saveCategory(c);
    match.id ||= 'm' + Date.now();
    await db.ref('partite/'+match.id).set({name, items:match.items});
    say('Partita salvata.'); await load();
  } catch(e) { fail(e); }
};
