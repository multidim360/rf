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
const withIds = c => ({category:c.category, boards:(c.boards || []).map(b => ({id:b.id || RF.boardId(c.category, b.phrase), title:b.title || '', schema:b.schema || '', phrase:b.phrase || '', hint:b.hint || '', mode:b.mode || 'classic', extraTitle:b.extraTitle || '', extraPhrase:b.extraPhrase || ''}))});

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
  cats.forEach((c,i) => { if (select.id !== 'mCat' || !c.imported) select.add(new Option(`${c.imported ? '📂 File: ' : ''}${c.category || 'Senza nome'} (${c.boards.length})`, i)); });
  select.value = value;
}
function drawBoards(){
  const c = cats[cur] ||= {category:'', boards:[]};
  options($('cat'), cur); $('catName').value = c.category; $('discard').hidden = !c.imported; $('conflict').hidden = true; $('list').innerHTML = '';
  c.boards.forEach((b,i) => {
    if (b.mode === 'crociata') return; // si gestiscono nella scheda CruciRuota
    const box = el('div',''), preview = el('div',''), note = el('small',''), row = el('div','');
    box.append(el('b', `Tabellone ${i+1}`));
    box.className = 'box'; row.className = 'row'; preview.className = 'board'; note.className = 'err';
    const show = () => {
      const p = RF.upper(b.phrase), ok = RF.fitsMode(p, b.mode);
      preview.className = 'board'; preview.innerHTML = '';
      if (ok && b.mode === 'crociata') RF.drawCross(preview, p, RF.cross(p)); else if (ok) RF.drawBoard(preview, p);
      note.textContent = b.extraPhrase && !RF.layout(RF.upper(b.extraPhrase)) ? 'Frase del raddoppio troppo lunga.' : b.mode === 'raddoppio' && !b.extraPhrase ? 'Scrivi la frase del raddoppio.' : ok || !p ? '' : b.mode === 'crociata' ? 'Servono almeno 2 parole che si possano incrociare.' : 'Frase troppo lunga.';
    };
    for (const [f,label] of [['title','Titolo'],['phrase','Frase'],['hint','Indizio'],['extraTitle','Raddoppio: titolo (facoltativo)'],['extraPhrase','Raddoppio: frase del secondo tabellone']]) {
      const x = el('input',''); x.placeholder = label; x.value = b[f]; x.style.width = '100%';
      x.oninput = () => { b[f] = x.value; show(); }; box.append(x);
    }
    const {crociata, ...modi} = RF.MODES;
    row.append(modeSelect(b.mode, v => { b.mode = v; show(); }, modi),
      el('button','Duplica', () => { c.boards.splice(i+1, 0, {...b, id:newId()}); drawBoards(); }),
      el('button','Elimina', () => { if (confirm('Eliminare il tabellone?')) { c.boards.splice(i,1); drawBoards(); } }));
    // prova di gioco: la modalità scelta qui non cambia quella salvata nel tabellone
    let prova = b.mode;
    const riga = el('div',''), scelta = modeSelect(prova, v => prova = v, Object.fromEntries(Object.entries(RF.MATCH_MODES).filter(([k]) => k !== 'crociata')));
    riga.className = 'row';
    scelta.setAttribute('aria-label', 'Modalità della prova');
    // se si cambia la modalità del tabellone, la prova la segue
    row.firstChild.addEventListener('change', () => scelta.value = prova = b.mode);
    riga.append(el('span','Prova di gioco:'), scelta, el('button','▶ Prova', () => provaGioco(c, b, prova)));
    box.append(row, note, preview, riga); $('list').append(box); show();
  });
}
// Apre il gioco sopra l'editor, così le modifiche non salvate restano dove sono
function provaGioco(c, b, mode){
  const phrase = RF.upper(b.phrase), extraPhrase = RF.upper(b.extraPhrase);
  if (!phrase || !RF.fitsMode(phrase, mode, b.schema)) return alert(mode === 'crociata' ? 'Per il CruciRuota servono almeno 2 parole che si possano incrociare.' : 'Scrivi una frase che entri nel tabellone.');
  if (mode === 'raddoppio' && (!extraPhrase || !RF.layout(extraPhrase))) return alert('Per “Se la sai, raddoppi” scrivi anche la frase del raddoppio.');
  const category = c.category.trim() || 'Prova';
  localStorage.removeItem('rftest'); localStorage.removeItem('rfhost_test');
  localStorage.setItem('rfprova', JSON.stringify({id:b.id, mode, phrase, schema:b.schema || '', extraPhrase, extraTitle:b.extraTitle || '', category, title:b.title.trim() || category, hint:b.hint || '', bonus:1000, stage:''}));
  const v = el('div',''), gioco = el('iframe',''), chiudi = el('button','✕ Chiudi la prova', () => { v.remove(); document.body.style.overflow = ''; });
  v.id = 'provaGioco'; gioco.title = 'Prova di gioco'; gioco.allow = 'microphone; fullscreen'; gioco.src = 'index.html?test&p=0&prova';
  v.append(chiudi, gioco); document.body.append(v); document.body.style.overflow = 'hidden';
}
// only: ID da controllare (salvando una partita contano solo i tabelloni scelti); senza, si controllano tutti
async function saveCategory(c, only){
  const boards = c.boards.map(b => ({...b, phrase:RF.upper(b.phrase), extraPhrase:RF.upper(b.extraPhrase)}))
    .filter(b => b.title.trim() || b.phrase || b.extraPhrase); // i tabelloni del tutto vuoti si scartano
  for (const [i,b] of boards.entries()) {
    if (only && !only.has(b.id)) continue;
    const motivo = !b.title.trim() ? 'manca il titolo' : !RF.fitsMode(b.phrase, b.mode, b.schema) ? 'la frase manca o non entra nel tabellone'
      : b.extraPhrase && !RF.layout(b.extraPhrase) ? 'la frase del raddoppio è troppo lunga' : '';
    if (motivo) throw Error(`categoria “${c.category}”, tabellone ${i+1}${b.phrase ? ` (“${b.phrase}”)` : ''}: ${motivo}.`);
  }
  if (!c.category.trim() || !boards.length) throw Error('servono nome categoria e almeno un tabellone.');
  await db.ref('categories/'+slug(c.category)).set({category:c.category.trim(), boards});
}
$('login').onsubmit = e => { e.preventDefault(); auth.signInWithEmailAndPassword('admin@ruota.app', $('pass').value).then(() => say('')).catch(fail); };
auth.onAuthStateChanged(u => { $('login').hidden = !!u; $('app').hidden = !u; if (u) load(); });
$('tabB').onclick = () => { $('secB').hidden = false; $('secM').hidden = true; drawBoards(); };
$('tabM').onclick = () => { $('secB').hidden = true; $('secM').hidden = false; drawMatch(); };
$('cat').onchange = () => { cur = +$('cat').value; drawBoards(); };
$('catName').oninput = () => cats[cur].category = $('catName').value;
$('newCat').onclick = () => { cur = cats.push({category:'', boards:[]})-1; drawBoards(); };
$('add').onclick = () => { cats[cur].boards.push({id:newId(), title:'', phrase:'', hint:'', mode:'classic'}); drawBoards(); };
// ---- Salvataggio online, esportazione e file esterni ----
const same = b => RF.key(b.phrase);
// mode: 'over' sostituisce i tabelloni, 'merge' li aggiunge a quelli esistenti
function combine(target, source, mode){
  const old = target.boards, used = new Set();
  const incoming = source.boards.map(b => {
    const match = old.find(o => !used.has(o) && o.id === b.id) || old.find(o => !used.has(o) && same(o) === same(b));
    if (match) used.add(match);
    // l'ID esistente resta, così le partite salvate continuano a funzionare
    return {...b, id: match ? match.id : b.id};
  });
  if (mode === 'over') return incoming;
  const updated = old.map(o => incoming.find(b => b.id === o.id) || o);
  return [...updated, ...incoming.filter(b => !old.some(o => o.id === b.id))];
}
async function store(c, target, mode){
  const result = {category:c.category.trim(), boards: target ? combine(target, c, mode) : c.boards};
  await saveCategory(result);
  cats = cats.filter(x => x !== c && x !== target);
  cur = cats.push(result)-1;
  drawBoards();
  say(`Salvata online: ${result.category}, ${result.boards.length} tabelloni.`);
}
const conflictOf = c => cats.find(x => x !== c && !x.imported && slug(x.category) === slug(c.category));
$('save').onclick = () => {
  const c = cats[cur], target = conflictOf(c);
  if (!target) return store(c, null).catch(fail);
  $('conflictText').textContent = `Esiste già la categoria “${target.category}” con ${target.boards.length} tabelloni; tu ne stai salvando ${c.boards.length}. Sovrascrivi li sostituisce; Unisci li aggiunge e aggiorna quelli con la stessa frase.`;
  $('conflict').hidden = false; $('overwrite').focus();
};
for (const [id,mode] of [['overwrite','over'],['merge','merge']]) $(id).onclick = () => {
  const c = cats[cur], target = conflictOf(c);
  if (mode === 'over' && !confirm(`Sostituire i ${target.boards.length} tabelloni di ${target.category}?`)) return;
  store(c, target, mode).catch(fail);
};
$('cancel').onclick = () => $('conflict').hidden = true;
$('discard').onclick = () => { if (confirm('Chiudere il file? Le modifiche non salvate si perdono.')) { cats.splice(cur,1); cur = 0; drawBoards(); } };
$('export').onclick = () => {
  const c = cats[cur], a = el('a','');
  a.href = URL.createObjectURL(new Blob([JSON.stringify({category:c.category, boards:c.boards}, null, 2)], {type:'application/json'}));
  a.download = slug(c.category)+'.json'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
};
$('import').onchange = async e => {
  try {
    const json = JSON.parse(await e.target.files[0].text());
    if (typeof json.category !== 'string' || !Array.isArray(json.boards)) throw Error('il file deve contenere "category" e "boards".');
    cur = cats.push({...withIds(json), imported:true})-1; drawBoards();
    say('File aperto: controlla i tabelloni, poi premi Salva online.');
  } catch(x) { fail(x); }
  e.target.value = '';
};
