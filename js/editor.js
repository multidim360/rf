const $ = id => document.getElementById(id);
const blank = () => ({title:'', phrase:'', hint:''});
let data = {category:'', boards:[blank()]}, sel = 0;
const fileName = () => (RF.base($('category').value.trim()).toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'') || 'categoria') + '.json';
const output = () => JSON.stringify({category:data.category.trim(), boards:data.boards.map(b => ({title:b.title.trim(), phrase:RF.upper(b.phrase), hint:b.hint.trim()}))}, null, 2);

function list(){
  $('category').value = data.category;
  $('list').innerHTML = '';
  data.boards.forEach((b,i) => {
    const d = document.createElement('div'); d.className = 'box';
    d.onfocusin = () => { sel = i; check(); };
    for (const [f,label] of [['title','Titolo'],['phrase','Frase'],['hint','Indizio']]) {
      const x = document.createElement('input');
      x.placeholder = label; x.value = b[f]; x.style.width = '100%';
      x.oninput = () => { b[f] = x.value; check(); };
      d.append(x);
    }
    const del = document.createElement('button'); del.textContent = 'Elimina';
    del.onclick = () => { data.boards.splice(i,1); sel = 0; list(); };
    d.append(del); $('list').append(d);
  });
  check();
}
function check(){
  const errors = [], seen = {};
  if (!data.category.trim()) errors.push('Manca il nome della categoria.');
  if (!data.boards.length) errors.push('Aggiungi almeno un tabellone.');
  data.boards.forEach((b,i) => {
    const n = `Tabellone ${i+1}: `, p = RF.upper(b.phrase), k = RF.key(p);
    if (!b.title.trim()) errors.push(n+'manca il titolo.');
    if (!k) errors.push(n+'manca la frase.');
    else if (seen[k]) errors.push(n+'frase duplicata del tabellone '+seen[k]+'.');
    else seen[k] = i+1;
    if (p && !RF.layout(p)) errors.push(n+'troppo lungo (massimo 4 righe da 14, parole fino a 14 caratteri).');
  });
  const b = data.boards[sel] || blank(), p = RF.upper(b.phrase);
  $('ptitle').textContent = b.title;
  RF.drawBoard($('preview'), RF.layout(p) ? p : '');
  $('problems').textContent = errors.join(' ') || 'Tutto in ordine.';
  $('download').disabled = $('copy').disabled = !!errors.length;
}
function save(name, text){
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], {type:'application/json'}));
  a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
const read = (input, fn) => input.onchange = async () => {
  try { fn(JSON.parse(await input.files[0].text())); } catch(e) { alert('File non valido: ' + e.message); }
  input.value = '';
};
read($('import'), j => {
  if (typeof j.category !== 'string' || !Array.isArray(j.boards)) throw Error('servono category e boards');
  data = {category:j.category, boards:j.boards.map(b => ({title:String(b.title||''), phrase:String(b.phrase||''), hint:String(b.hint||'')}))};
  sel = 0; list();
});
read($('importIndex'), j => { if (!Array.isArray(j)) throw Error('serve un elenco'); $('index').value = j.join('\n'); });
const names = () => [...new Set($('index').value.split('\n').map(s => s.trim()).filter(Boolean))];
$('category').oninput = e => { data.category = e.target.value; check(); };
$('add').onclick = () => { data.boards.push(blank()); sel = data.boards.length-1; list(); };
$('download').onclick = () => save(fileName(), output());
$('copy').onclick = () => navigator.clipboard.writeText(output()).then(() => $('problems').textContent = 'JSON copiato.');
$('addIndex').onclick = () => $('index').value = [...new Set([...names(), fileName()])].join('\n');
$('exportIndex').onclick = () => save('index.json', JSON.stringify(names(), null, 2));
list();
