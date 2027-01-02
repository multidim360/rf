// Menu di apertura della prima pagina
(() => {
  if (RF.test) return;
  const tiles = [['tv','📺','Avvia partita TV','Questo schermo conduce il gioco'],
    ['play','📱','Sono un concorrente','Entra con il codice stanza'],
    ['rank','🏆','Classifica dei campioni','I migliori di sempre'],
    ['admin','🛠️','Crea tabelloni','Area admin']];
  $('setup').insertAdjacentHTML('beforebegin', `<section id="home">
    <div class="hero"><div class="giro" aria-hidden="true"></div><h1>LA RUOTA</h1><p>Gira, indovina, vinci</p><small class="numero">Versione 7.0</small></div>
    <nav class="menu">${tiles.map(([id,icon,name,info]) => `<button id="go-${id}"><span>${icon}</span><b>${name}</b><small>${info}</small></button>`).join('')}</nav>
    <div id="homeRank"></div></section>`);
  const openSetup = () => { $('home').hidden = true; $('setup').hidden = false; };
  $('setup').hidden = true;
  $('setup').insertAdjacentHTML('afterbegin', '<button id="back">← Menu</button>');
  $('back').onclick = () => { $('setup').hidden = true; $('home').hidden = false; };
  $('homeRank').append($('setupRank'));
  $('showRank').hidden = true;
  $('go-tv').onclick = openSetup;
  $('go-play').onclick = () => location.href = 'controller.html';
  $('go-admin').onclick = () => location.href = 'editor.html';
  $('go-rank').onclick = () => $('showRank').click();
  // se la partita è passata a un'altra TV, mostra subito l'avviso
  if ($('error').textContent.includes('altra TV')) openSetup();
})();
