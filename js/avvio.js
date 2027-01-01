// TV: avvio guidato in 16:9. Riusa i campi già esistenti e li dispone a passi
(() => {
  const setup = $('setup');
  const carta = (id, icona, nome, info) => `<button type="button" class="scelta" id="${id}"><span>${icona}</span><b>${nome}</b><small>${info}</small></button>`;
  const opzioni = $('nBoards').closest('.box'), categorie = $('cats').closest('.box'),
    salvate = $('matches').closest('.box'), completa = $('scaletta').closest('.box'),
    cambio = $('takeover').closest('.box'), modo = $('modo'), nomi = $('nomiTv'),
    nome = $('matchName').closest('p'), chiave = $('recoveryKey').closest('p');
  const prova = setup.querySelector('a[href="?test"]').parentElement, titolo = setup.querySelector('h1');
  let indietro = $('back');
  if (!indietro) { indietro = document.createElement('button'); indietro.id = 'back'; }

  setup.insertAdjacentHTML('beforeend', `
    <header></header>
    <main>
      <div id="passo1"><h2>Come si gioca?</h2><div class="scelte">
        ${carta('unico','📺','Tutto con un dispositivo','Si gioca dalla TV, senza telefoni')}
        ${carta('ognuno','📱','Ognuno il suo','Ogni concorrente usa il proprio telefono')}</div></div>
      <div id="passo2" hidden><h2>Scegli partita</h2><div id="posto" class="box" hidden><b>Nomi dei giocatori</b></div><div class="scelte">
        ${carta('pronta','🎬','Avvia partita preconfigurata','Partite salvate o da file')}
        ${carta('auto','🎲','Genera partita automaticamente','Scegli categorie e regole')}</div></div>
      <div id="passo3" hidden><h2>Partita preconfigurata</h2><div class="dati"></div><div class="due"></div></div>
      <div id="passo4" hidden><h2>Genera partita</h2><div class="dati"></div></div>
    </main>
    <aside><details><summary>📡 TV disconnessa?</summary><p>Recupera la partita in corso</p></details></aside>`);
  const [testa, main, lato] = ['header','main','aside > details'].map(s => setup.querySelector(':scope > '+s));
  testa.append(indietro, titolo);
  lato.append($('resume'), cambio);
  cambio.querySelector('h2').textContent = 'Da un’altra TV';
  $('resume').textContent = '▶ Riprendi la partita salvata';
  $('posto').append(nomi); nomi.hidden = false;
  $('passo3').querySelector('.due').append(salvate, completa); // la scaletta da file sta sotto
  $('passo4').append(categorie, opzioni, $('create'));
  main.append($('error'), prova);
  modo.hidden = true;

  let passo = 1;
  function vai(n){
    passo = n;
    for (let i = 1; i <= 4; i++) $('passo'+i).hidden = i !== n;
    // nome e password seguono la pagina da cui si avvia la partita
    if (n > 2) $('passo'+n).querySelector('.dati').append(nome, chiave);
    prova.hidden = n !== 1;
    indietro.hidden = n === 1 && !$('home');
    indietro.textContent = n === 1 ? '← Menu' : '← Indietro';
    $('error').textContent = '';
    setTimeout(() => $('passo'+n).querySelector('.scelta,button')?.focus());
  }
  const come = tv => { $('modoTv').checked = tv; $('posto').hidden = !tv; vai(2); };
  $('unico').onclick = () => come(true);
  $('ognuno').onclick = () => { modo.querySelector('input[name=modo]').checked = true; come(false); };
  $('pronta').onclick = () => vai(3);
  $('auto').onclick = () => vai(4);
  indietro.onclick = () => {
    if (passo > 1) return vai(passo > 2 ? 2 : 1);
    setup.hidden = true; $('home').hidden = false;
  };
  const avviso = $('error').textContent;
  vai(1);
  $('error').textContent = avviso; // "partita passata su un'altra TV" resta visibile

  // il foglio è 1600x900 e si adatta allo schermo mantenendo il 16:9
  const adatta = () => setup.style.setProperty('--s', Math.min(innerWidth/1600, innerHeight/900));
  addEventListener('resize', adatta); adatta();
})();

// Partita automatica: round speciali a scelta. Ordine: classici e speciali, poi Ultimo Round, per ultima la Finale
(() => {
  const SPECIALI = {rapido:'Express', mistero:'Mistero', crociata:'CruciRuota', cinema:'Cinema', raddoppio:'Se la sai, raddoppi', triplete:'Triplete (3 tabelloni)', ultimo:'Ultimo Round', finale:'Finale: Ruota dei Campioni (3 tabelloni)'};
  $('create').insertAdjacentHTML('beforebegin', `<div class="box row" id="speciali"><h2>Round speciali</h2>${Object.entries(SPECIALI).map(([k,v]) => `<label><input type="checkbox" value="${k}"> ${v}</label>`).join('')}<small>Si aggiungono ai tabelloni classici indicati in “Tabelloni”.</small></div>`);
  const mescola = a => { for (let i = a.length-1; i > 0; i--) { const j = Math.random()*(i+1)|0; [a[i],a[j]] = [a[j],a[i]]; } return a; };

  $('create').onclick = () => {
    const pool = mescola([...document.querySelectorAll('#cats :checked')].flatMap(x => cats[x.value].boards));
    if (!pool.length) return $('error').textContent = 'Scegli almeno una categoria.';
    const scelti = [...document.querySelectorAll('#speciali :checked')].map(x => x.value), usati = new Set(), mancano = [];
    const adatto = (b, mode) => (b.mode === 'crociata') === (mode === 'crociata') && RF.fitsMode(b.phrase, mode, b.schema)
      && (!['cinema','raddoppio'].includes(mode) || !!b.extraPhrase);
    const prendi = (mode, n) => {
      // prima i tabelloni pensati per quella modalità; per i gruppi da 3, se possibile la stessa categoria
      let liberi = pool.filter(b => !usati.has(b) && adatto(b, mode)).sort((a,b) => (b.mode === mode) - (a.mode === mode));
      if (n > 1) { const uguali = liberi.map(b => liberi.filter(x => x.category === b.category)).find(g => g.length >= n); if (uguali) liberi = uguali; }
      if (liberi.length < n) { mancano.push(SPECIALI[mode] || 'Classico'); return []; }
      return liberi.slice(0, n).map(b => (usati.add(b), {...b, mode, stage:mode === 'classic' ? '' : RF.MATCH_MODES[mode], theme:''}));
    };
    // gli speciali scelgono per primi perché hanno meno tabelloni adatti
    const gruppi = Object.fromEntries(scelti.map(m => [m, prendi(m, m === 'triplete' || m === 'finale' ? 3 : 1)]));
    // con pochi tabelloni si giocano i classici disponibili
    const liberi = pool.filter(b => !usati.has(b) && adatto(b, 'classic')).length;
    const classici = prendi('classic', Math.min(Math.max(1, +$('nBoards').value || 1), Math.max(1, liberi)));
    if (mancano.length) return $('error').textContent = `Non ci sono abbastanza tabelloni adatti per: ${mancano.join(', ')}. Spunta altre categorie o togli il round.`;
    // il primo è sempre un classico, gli speciali si distribuiscono tra gli altri
    const speciali = mescola(scelti.filter(m => m !== 'ultimo' && m !== 'finale'));
    const giro = [], ogni = classici.length / (speciali.length + 1);
    classici.forEach((b,i) => { giro.push(b); while (speciali.length && (i+1) >= ogni*(giro.filter(x => x.mode !== 'classic' && x.mode !== 'triplete').length + giro.filter(x => x.mode === 'triplete').length/3 + 1)) giro.push(...gruppi[speciali.shift()]); });
    for (const m of speciali) giro.push(...gruppi[m]);
    createGame([...giro, ...(gruppi.ultimo || []), ...(gruppi.finale || [])]);
  };
})();
