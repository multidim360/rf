// Targhetta della modalità e tasto "?" con le regole del round
(() => {
  const ROUND = {
    classic:['🎡','Round classico', s => ['Gira la ruota e chiama una consonante: ogni lettera trovata vale i punti dello spicchio.', `Una vocale costa ${s.cost} punti parziali.`, 'Chi risolve porta nel totale bonus e parziale. Gli altri perdono il parziale.', 'BANCAROTTA azzera parziale e totale e cede il turno. Il Jolly ti salva.', 'PASSA e lettera assente cedono il turno.']],
    triplete:['⚡','Triplete', () => ['Senza ruota: le lettere compaiono una alla volta.', 'Chi preme PRENOTA ha 15 secondi per rispondere. Chi sbaglia è escluso dal tabellone.', 'Ogni tabellone vale 1000. Chi li vince tutti e tre arriva a 5000.', 'Nel terzo (Superfast) per 30 secondi le lettere lampeggiano e spariscono.']],
    rapido:['🚄','Express', () => ['Sullo spicchio EXPRESS chiama una consonante da 500 a lettera.', 'Se c’è, puoi continuare normalmente o attivare l’Express.', 'In Express non giri più: consonanti, vocali e soluzione.', 'Una lettera assente o una soluzione errata è BANCAROTTA: azzera parziale e totale, e il Jolly non protegge.']],
    mistero:['❓','Mistero', () => ['Due spicchi Mistero: chiama una consonante.', 'Poi tieni 1000 a lettera oppure giri lo spicchio.', 'Sotto uno ci sono 10000 punti, sotto l’altro la Bancarotta, che azzera parziale e totale. Il Jolly ti salva.']],
    cinema:['🎬','Manche Cinema', () => ['STELLA: con una consonante esatta prendi i parziali degli avversari.', 'POPCORN: il tuo parziale va agli avversari, poi chiami una consonante da 500.']],
    crociata:['🔠','CruciRuota', () => ['Le parole sono incrociate come in un cruciverba.', 'Le lettere chiamate si scoprono in tutto lo schema.', 'Per risolvere scrivi tutte le parole, separate da uno spazio.']],
    raddoppio:['✖2','Se la sai, raddoppi', () => ['Risolvi il tabellone principale, poi hai 10 secondi per accettare il raddoppio.', 'Scegli 4 consonanti e 1 vocale.', 'Hai 20 secondi e una sola risposta: se è esatta il parziale raddoppia.']],
    ultimo:['🔥','Ultimo Round', () => ['Un solo giro di ruota: ogni lettera vale quel punteggio più 1000.', 'A turno si chiama una lettera e si hanno 10 secondi per risolvere.', 'Chi risolve aggiunge il parziale al totale.']],
    spareggio:['⚖️','Spareggio', () => ['Giocano solo i concorrenti in testa a pari merito.', 'Senza ruota: le lettere si accendono una alla volta.', 'Chi si prenota per primo ha 15 secondi per rispondere.', 'Chi dà la soluzione esatta vince 1000 punti.']],
    finale:['🏆','Ruota dei Campioni', () => ['Gioca solo il primo in classifica: 3 tabelloni in 120 secondi.', 'Primo: S T L N E, più 3 consonanti e 1 vocale a scelta.', 'Testa Coda: prima e ultima lettera. Ruba secondi: ogni lettera errata costa 5 secondi.', 'Soluzione errata o passo: busta persa. Alla fine scegli una busta verde.']]
  };
  ROUND.express = ROUND.rapido;
  const kind = () => H.boards[H.S.idx]?.spareggio ? 'spareggio' : /^DOUBLE/.test(H.S.phase) ? 'raddoppio' : ROUND[H.S.mode] ? H.S.mode : 'classic';

  $('progress').parentElement.insertAdjacentHTML('afterbegin', '<div id="targa"></div>');
  $('vista').insertAdjacentHTML('beforebegin', '<button id="helpBtn" aria-label="Regole del round">?</button>');
  $('sinistra').append($('helpBtn'));
  document.body.insertAdjacentHTML('beforeend', '<div id="help" role="dialog" aria-modal="true" aria-labelledby="helpTitle" hidden><h2 id="helpTitle"></h2><ul id="helpRules"></ul><button id="helpClose">▶ Torna al gioco</button></div>');
  let paused = false;
  function open(auto, indizio){
    const [icon, name, rules] = ROUND[kind()];
    // la stessa schermata serve per le regole del round e per l'indizio
    $('helpTitle').textContent = indizio ? '💡 Indizio' : `${icon} ${name}`;
    $('help').classList.toggle('indizio', !!indizio);
    $('helpRules').innerHTML = (indizio ? [''] : rules(H.S)).map(r => `<li>${r}</li>`).join('');
    // il testo dell'indizio viene dal tabellone: va inserito come testo, non come HTML
    if (indizio) $('helpRules').firstChild.textContent = indizio;
    // mette in pausa solo se il gioco stava andando
    if (!H.S.paused && H.S.phase !== 'FINISHED') { $('pause').click(); paused = true; }
    $('helpClose').textContent = auto ? '▶ Inizia il round' : '▶ Torna al gioco';
    // il menu partita riprende il focus dopo la pausa: lo spostiamo qui subito dopo
    $('help').hidden = false; setTimeout(() => $('helpClose').focus(), 60);
  }
  $('helpBtn').onclick = () => open(false);
  function close(){
    $('help').hidden = true;
    if (paused && H.S.paused) $('pause').click();
    paused = false; $('helpBtn').focus();
  }
  $('helpClose').onclick = close;
  addEventListener('keydown', e => { if (e.key === 'Escape' && !$('help').hidden) close(); });

  const base_ = render;
  render = function(){
    base_();
    if (!H || H.S.phase === 'LOBBY') return;
    const k = kind(), [icon, name] = ROUND[k];
    $('targa').className = 'targa-'+k; $('targa').textContent = `${icon} ${name}`;
    // spiegazione automatica: al primo round e alla prima volta di ogni modalità speciale
    if (H.S.phase !== 'FINISHED' && !H.explained?.includes(k) && (H.S.idx === 0 || k !== 'classic')) {
      H.explained = [...(H.explained || []), k];
      setTimeout(() => open(true));
    }
    // INDIZIO: compare una volta per tabellone, comunque sia arrivato; aspetta se è aperta la spiegazione
    setTimeout(() => {
      const S = H.S, chiave = S.idx+':'+S.hint;
      if (!S.hintOn || !S.hint || H.hintShown === chiave || !$('help').hidden || ['BOARD_SOLVED','FINISHED'].includes(S.phase)) return;
      H.hintShown = chiave;
      open(false, S.hint);
    });
  };
})();
