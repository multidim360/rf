// Configuratore partite (admin). In Firebase resta il formato {name, items:[{id,mode}], opt}
const DEF = {cost:500, hints:'none', hintPrice:500, hintSec:120, turn:30, solve:20, bonusType:'fixed', bonus:1000, bonusLetter:100};
const ROUND_MODES = {classic:'Standard', rapido:'Express', mistero:'Mistero', crociata:'CruciRuota', cinema:'Cinema', raddoppio:'Se la sai, raddoppi', triplete:'Triplete'};
const HINTS = {none:'Nessuno', now:'Subito visibile', host:'Dal conduttore', time:'Dopo N secondi', half:'A metà tabellone risolto', pay:'A pagamento'};
let M = null, extra = []; // partita aperta e categorie arrivate da un file

const catNames = () => [...new Set([...cats.filter(c => !c.imported), ...extra].map(c => c.category))];
const boardsOf = name => [...new Map([...cats.filter(c => !c.imported), ...extra].filter(c => c.category === name).flatMap(c => c.boards).map(b => [b.id, b])).values()];
const find = id => { for (const category of catNames()) { const b = boardsOf(category).find(b => b.id === id); if (b) return {b, category}; } };
const slot = (mode, ids = []) => ({mode, cat:find(ids[0])?.category || '', theme:'', ids:Array.from({length:mode === 'triplete' || mode === 'finale' ? 3 : 1}, (_,i) => ids[i] || '')});
function open_(m = {}, id = null){
  const items = m.items || [], ids = mode => items.filter(x => x.mode === mode).map(x => x.id), rounds = [];
  for (let i = 0; i < items.length; i++) {
    const {mode} = items[i];
    if (mode === 'ultimo' || mode === 'finale') continue;
    if (mode === 'triplete') { rounds.push({...slot(mode, items.slice(i, i+3).map(x => x.id)), theme:items[i].theme || ''}); i += 2; }
    else rounds.push(slot(mode, [items[i].id]));
  }
  if (!items.length) rounds.push(slot('classic'), slot('classic'), slot('classic'));
  M = {id, name:m.name || '', opt:{...DEF, ...m.opt}, rounds,
    ultimo:ids('ultimo').length ? slot('ultimo', ids('ultimo')) : null, finale:ids('finale').length ? {...slot('finale', ids('finale')), theme:items.find(x => x.mode === 'finale').theme || ''} : null};
  M.cats = [...new Set(items.map(x => find(x.id)?.category).filter(Boolean))];
  drawMatch();
}
// tabellone adatto alla modalità: i CruciRuota solo al CruciRuota e viceversa
const fits = (b, mode) => (b.mode === 'crociata') === (mode === 'crociata') && RF.fitsMode(RF.upper(b.phrase), mode, b.schema);
function catPicker(){
  const box = el('div',''); box.className = 'box row';
  box.append(el('b','Categorie tra cui scegliere'));
  for (const c of catNames()) {
    const x = el('input',''); x.type = 'checkbox'; x.checked = M.cats.includes(c);
    x.onchange = () => {
      const used = [...M.rounds, M.ultimo, M.finale].filter(s => s && s.cat === c);
      if (!x.checked && used.some(s => s.ids.some(Boolean)) && !confirm(`Togliere ${c}? I tabelloni già scelti di questa categoria verranno tolti.`)) return drawMatch();
      if (x.checked) M.cats.push(c); else { M.cats = M.cats.filter(n => n !== c); for (const s of used) { s.cat = ''; s.ids.fill(''); } }
      drawMatch();
    };
    box.append(field(c, x));
  }
  return box;
}
const sel = (entries, value, change) => { const s = document.createElement('select'); for (const [k,v] of entries) s.add(new Option(v,k)); s.value = value; s.onchange = () => change(s.value); return s; };
const field = (label, input) => { const l = el('label', label+' '); l.append(input); return l; };
const num = (label, key) => { const x = el('input',''); x.type = 'number'; x.min = 0; x.value = M.opt[key]; x.oninput = () => M.opt[key] = +x.value; return field(label, x); };
const check = (label, key) => {
  const x = el('input',''); x.type = 'checkbox'; x.checked = !!M[key];
  x.onchange = () => { M[key] = x.checked ? slot(key) : null; drawMatch(); };
  return field(label, x);
};
function slotBox(title, s, controls = []){
  const box = el('div',''), head = el('div','');
  const allowed = M.cats.filter(c => boardsOf(c).filter(b => fits(b, s.mode)).length >= s.ids.length);
  if (!allowed.includes(s.cat)) { s.cat = allowed.length === 1 ? allowed[0] : ''; s.ids.fill(''); }
  box.className = 'box'; head.className = 'row'; head.append(el('b', title), ...controls,
    sel([['','Scegli la categoria…'], ...allowed.map(c => [c,c])], s.cat, v => { s.cat = v; s.ids.fill(''); drawMatch(); }));
  box.append(head);
  if (!allowed.length) box.append(el('small', !M.cats.length ? '⚠ Spunta prima almeno una categoria qui sopra.'
    : s.mode === 'crociata' ? '⚠ Nessun CruciRuota nelle categorie spuntate.' : `⚠ Nessuna categoria spuntata ha ${s.ids.length} tabelloni adatti.`));
  if (s.mode === 'triplete' || s.mode === 'finale') {
    const t = el('input',''); t.placeholder = 'Titolo che accomuna i 3 tabelloni'; t.value = s.theme; t.style.width = '100%';
    t.oninput = () => s.theme = t.value; box.append(t);
  }
  s.ids.forEach((id,i) => {
    const list = boardsOf(s.cat).filter(b => b.id === id || fits(b, s.mode) && !itemsOf().some(x => x.id === b.id));
    const pick = sel([['','Scegli il tabellone…'], ...list.map(b => [b.id, b.phrase])], id, v => { s.ids[i] = v; drawMatch(); });
    pick.style.maxWidth = '100%'; box.append(pick);
    const b = boardsOf(s.cat).find(b => b.id === id);
    if (b && s.mode !== 'triplete' && !RF.fitsMode(RF.upper(b.phrase), s.mode, b.schema)) box.append(el('small',' ⚠ Non adatto a questa modalità'));
    if (b && s.mode === 'raddoppio' && !b.extraPhrase) box.append(el('small',' ⚠ Manca la frase del raddoppio'));
  });
  return box;
}
function drawMatch(){
  const savedSel = $('saved').value;
  $('saved').innerHTML = ''; $('saved').add(new Option('Partite salvate…', ''));
  for (const [id,m] of Object.entries(matches)) $('saved').add(new Option(m.name, id));
  $('saved').value = matches[savedSel] ? savedSel : '';
  const root = $('config'); root.innerHTML = '';
  if (!M) return;
  const base = el('div',''), name = el('input',''), n = el('input','');
  base.className = 'box row'; name.value = M.name; name.oninput = () => M.name = name.value;
  n.type = 'number'; n.min = 1; n.max = 20; n.value = M.rounds.length;
  n.onchange = () => {
    const k = Math.min(20, Math.max(1, +n.value || 1));
    if (M.rounds.slice(k).some(r => r.ids.some(Boolean)) && !confirm('Togliere gli ultimi round già compilati?')) return drawMatch();
    M.rounds.length = Math.min(k, M.rounds.length); while (M.rounds.length < k) M.rounds.push(slot('classic')); drawMatch();
  };
  base.append(field('Nome partita', name), field('Numero di round', n), check('Ultimo Round', 'ultimo'), check('Finale (Ruota dei campioni)', 'finale'));
  const opt = el('div',''); opt.className = 'box row';
  opt.append(num('Costo vocale', 'cost'), field('Indizio', sel(Object.entries(HINTS), M.opt.hints, v => { M.opt.hints = v; drawMatch(); })));
  if (M.opt.hints === 'pay') opt.append(num('Prezzo indizio', 'hintPrice'));
  if (M.opt.hints === 'time') opt.append(num('Indizio dopo (secondi)', 'hintSec'));
  opt.append(field('Bonus soluzione', sel([['fixed','Punti fissi'], ['letter','Punti per ogni lettera bianca']], M.opt.bonusType, v => { M.opt.bonusType = v; drawMatch(); })),
    M.opt.bonusType === 'letter' ? num('Punti per lettera', 'bonusLetter') : num('Punti bonus', 'bonus'));
  opt.append(num('Tempo turno (secondi, 0 = libero)', 'turn'), num('Tempo “dai la soluzione” (secondi, 0 = libero)', 'solve'));
  root.append(base, catPicker(), opt);
  M.rounds.forEach((r,i) => {
    const move = d => { const j = i+d; if (M.rounds[j]) { [M.rounds[i], M.rounds[j]] = [M.rounds[j], r]; drawMatch(); } };
    root.append(slotBox(`Round ${i+1}`, r, [el('button','↑', () => move(-1)), el('button','↓', () => move(1)),
      sel(Object.entries(ROUND_MODES), r.mode, v => { const keep = r.ids.filter(id => { const f = find(id); return f && fits(f.b, v); });
        M.rounds[i] = {...slot(v, keep), cat:r.cat, theme:r.theme}; drawMatch(); })]));
  });
  if (M.ultimo) root.append(slotBox('Ultimo Round', M.ultimo));
  if (M.finale) root.append(slotBox('Finale: 3 tabelloni', M.finale));
  const actions = el('div',''); actions.className = 'row';
  if (M.id) actions.append(el('button', `Salva le modifiche a “${matches[M.id]?.name}”`, () => saveMatch(M.id)));
  actions.append(el('button','Salva come nuova', () => saveMatch(null)));
  const others = Object.entries(matches).filter(([id]) => id !== M.id);
  if (others.length) actions.append(sel([['','Sovrascrivi un’altra partita…'], ...others.map(([id,m]) => [id,m.name])], '', id => {
    if (id && confirm(`Sovrascrivere “${matches[id].name}”?`)) saveMatch(id); else drawMatch();
  }));
  actions.append(el('button','⬇ Esporta JSON', () => exportMatch({name:M.name.trim(), opt:M.opt, items:itemsOf()})));
  actions.append(el('button','Chiudi', () => { if (confirm('Chiudere senza salvare?')) { M = null; extra = []; drawMatch(); } }));
  root.append(actions);
}
const itemsOf = () => [...M.rounds, M.ultimo, M.finale].filter(Boolean).flatMap(s => s.ids.map(id => ({id, mode:s.mode, ...((s.mode === 'triplete' || s.mode === 'finale') && {theme:s.theme.trim()})})));
async function saveMatch(id){
  const name = M.name.trim(), items = itemsOf(), all = items.map(it => find(it.id));
  if (!name) return say('Scrivi il nome della partita.');
  if (all.some(x => !x)) return say('Scegli tutti i tabelloni.');
  if (M.rounds.some(r => r.mode === 'triplete' && !r.theme.trim())) return say('Scrivi il titolo di ogni Triplete.');
  if (M.finale && !M.finale.theme.trim()) return say('Scrivi il titolo comune della finale.');
  if (new Set(items.map(x => x.id)).size < items.length) return say('Lo stesso tabellone è scelto due volte.');
  if (items.some((it,i) => !RF.fitsMode(RF.upper(all[i].b.phrase), it.mode, all[i].b.schema) || (it.mode === 'raddoppio' && !all[i].b.extraPhrase))) return say('Un tabellone non è adatto alla sua modalità.');
  try {
    // le categorie usate vanno online; i tabelloni di un file si uniscono a quelli già presenti
    const remap = {};
    for (const category of new Set(all.map(x => x.category))) {
      const own = cats.find(c => !c.imported && c.category === category), ext = extra.find(c => c.category === category);
      let target = own || ext;
      if (own && ext) {
        const used = new Set(items.map(x => x.id)), add = ext.boards.filter(b => used.has(b.id));
        for (const b of add) remap[b.id] = (own.boards.find(o => o.id === b.id) || own.boards.find(o => same(o) === same(b)))?.id || b.id;
        target = {category, boards:combine(own, {boards:add}, 'merge')};
      }
      await saveCategory(target, new Set(items.map(it => remap[it.id] || it.id)));
    }
    id ||= 'm' + Date.now();
    await db.ref('partite/'+id).set({name, opt:M.opt, items:items.map(it => ({...it, id:remap[it.id] || it.id}))});
    extra = []; M = null; await load(); $('saved').value = id; say(`Partita “${name}” salvata.`);
  } catch(e) { fail(e); }
}
const chosen = () => matches[$('saved').value] || say('Scegli prima una partita dal menù.');
$('mNew').onclick = () => { extra = []; say(''); open_(); };
$('mEdit').onclick = () => { const m = chosen(); if (m) { extra = []; say(''); open_(m, $('saved').value); } };
$('mDel').onclick = () => {
  const m = chosen(), id = $('saved').value;
  if (m && confirm(`Eliminare “${m.name}”?`)) db.ref('partite/'+id).remove().then(() => { if (M?.id === id) M = null; return load(); }).catch(fail);
};
// Scarica una partita {name, opt, items} con i tabelloni che usa
function exportMatch(m){
  const used = m.items.map(it => find(it.id));
  if (used.some(x => !x)) return say('Mancano dei tabelloni: sceglili tutti prima di esportare.');
  const categories = [...new Set(used.map(x => x.category))].map(category => ({category, boards:[...new Map(used.filter(x => x.category === category).map(x => [x.b.id, x.b])).values()]}));
  const a = el('a',''); a.href = URL.createObjectURL(new Blob([JSON.stringify({name:m.name, opt:m.opt, items:m.items, categories}, null, 2)], {type:'application/json'}));
  a.download = 'partita-'+slug(m.name || 'senza-nome')+'.json'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
$('mExport').onclick = () => { const m = chosen(); if (m) { extra = []; exportMatch(m); } };
$('mImport').onchange = async e => {
  try {
    const j = JSON.parse(await e.target.files[0].text());
    if (!Array.isArray(j.items) || !Array.isArray(j.categories)) throw Error('non è una partita esportata da questo admin.');
    extra = j.categories.map(withIds); open_(j); say('Partita aperta: controllala, poi scegli come salvarla.');
  } catch(x) { fail(x); }
  e.target.value = '';
};
