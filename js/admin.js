// Area admin: accesso con Firebase Authentication e salvataggio online delle categorie.
// La protezione vera e nelle regole del database (solo il tuo UID puo scrivere).
(() => {
  const box = document.createElement('div'); box.className = 'box';
  box.innerHTML = `<h2>Admin</h2>
    <form id="login" class="row"><input id="pass" type="password" placeholder="Password" required><button>Accedi</button></form>
    <div id="logged" hidden><p>Il tuo UID: <code id="uid"></code></p>
      <div class="row"><button id="saveOnline">Salva online</button><button id="newCat">Nuova categoria</button><button id="logout">Esci</button></div>
      <div id="online"></div></div>
    <p id="adminMsg" aria-live="polite"></p>`;
  document.querySelector('h1').after(box);
  const say = t => $('adminMsg').textContent = t;
  if (RF.mock) return say('Firebase non configurato.');
  const auth = firebase.auth(), db = firebase.database();
  const fail = e => say(e.code === 'PERMISSION_DENIED' ? 'Permesso negato: controlla le regole e il tuo UID.' : 'Errore: ' + e.message);
  $('login').onsubmit = e => { e.preventDefault(); auth.signInWithEmailAndPassword('admin@ruota.app', $('pass').value).then(() => say('')).catch(fail); };
  $('logout').onclick = () => auth.signOut();
  auth.onAuthStateChanged(u => {
    $('login').hidden = !!u; $('logged').hidden = !u;
    if (u) { $('uid').textContent = u.uid; refresh(); }
  });
  async function refresh(){
    try {
      const all = (await db.ref('categories').once('value')).val() || {};
      $('online').innerHTML = '<p>Categorie online:</p>';
      for (const [k,c] of Object.entries(all)) {
        const row = document.createElement('p'), open = document.createElement('button'), del = document.createElement('button');
        row.textContent = `${c.category} (${c.boards.length}) `;
        open.textContent = 'Modifica'; del.textContent = 'Elimina';
        open.onclick = () => { data = {category:c.category, boards:c.boards.map(b => ({...b}))}; sel = 0; list(); };
        del.onclick = () => confirm(`Eliminare ${c.category}?`) && db.ref('categories/'+k).remove().then(refresh).catch(fail);
        row.append(open, ' ', del); $('online').append(row);
      }
    } catch(e) { fail(e); }
  }
  $('saveOnline').onclick = () => {
    check();
    if ($('download').disabled) return say('Correggi prima gli errori segnalati.');
    db.ref('categories/' + fileName().replace('.json','')).set(JSON.parse(output()))
      .then(() => { say('Salvata. Ricarica la pagina TV per usarla.'); refresh(); }).catch(fail);
  };
  $('newCat').onclick = () => { data = {category:'', boards:[blank()]}; sel = 0; list(); };
})();
