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
