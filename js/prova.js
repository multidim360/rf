// Prova di un solo tabellone aperta dall'admin: partita "tutti dalla TV", dati di prova, nessun salvataggio online
(() => {
  const board = JSON.parse(localStorage.getItem('rfprova') || 'null');
  if (!board) return;
  $('setup').hidden = true;
  $('modoTv').checked = true;
  $('hints').value = 'host';
  // la finale è fatta di tre tabelloni: si usa tre volte lo stesso
  createGame(Array.from({length:board.mode === 'finale' ? 3 : 1}, () => ({...board})));
  H.prova = true;
})();
