// Esecuzione: node --test tests/*.test.js
const test = require('node:test'), assert = require('node:assert');
const B = require('../js/board.js');
const letters = s => s.cells.filter(c => c.norm);

test('vocali accentate, maiuscole e minuscole', () => {
  for (const [a,b] of [['à','A'],['È','E'],['é','E'],['ì','I'],['Ó','O'],['ù','U']]) assert.equal(B.normalizeChar(a), b);
});
test('PERCHÉ: la E scopre È/É mantenendo il glifo, senza spoiler da chiusa', () => {
  const s = B.tokenizeBoard('perché è così');
  assert.ok(letters(s).every(c => c.state === 'hidden'));
  const r = B.revealLetter(s, 'e');
  assert.equal(r.found, 3);
  assert.deepEqual(r.revealed.map(i => r.state.cells[i].ch), ['E','É','È']);
});
test("apostrofo dritto e tipografico: visibile, agganciato a ISOLA, non conta", () => {
  for (const p of ["L'ISOLA", 'L’ISOLA']) {
    const s = B.tokenizeBoard(p), a = s.cells.find(c => c.state === 'apostrophe');
    assert.equal(s.playableKey, 'LISOLA');
    assert.equal(a.side, 'pre');
    assert.equal(a.col, s.cells.find(c => c.ch === 'I').col);
  }
});
test("l'elisione non va a capo da sola", () => {
  const s = B.tokenizeBoard("SIAMO TUTTI SULL'ISOLA");
  assert.equal(new Set(letters(s).slice(-9).map(c => c.row)).size, 1);
});
test('trattino e punteggiatura finale non occupano caselle', () => {
  const s = B.tokenizeBoard('TIC-TAC, VIA!');
  assert.equal(s.playableKey, 'TICTACVIA');
  assert.equal(letters(s).length, 9);
  assert.deepEqual(s.cells.filter(c => c.state === 'punct').map(c => c.ch), ['-', ',', '!']);
});
test('lettera già chiamata, assente e non valida', () => {
  const s = B.revealLetter(B.tokenizeBoard('CASA'), 'A').state;
  assert.equal(B.revealLetter(s, 'à').status, 'repeated');
  assert.equal(B.revealLetter(s, 'Z').status, 'absent');
  assert.equal(B.revealLetter(s, "'").status, 'invalid');
});
test('soluzione completa, senza modificare lo stato di partenza', () => {
  const start = B.tokenizeBoard("UN PO' DI TÈ.");
  let r = {state:start};
  for (const l of new Set(start.playableKey)) r = B.revealLetter(r.state, l);
  assert.equal(r.status, 'solved');
  assert.ok(letters(start).every(c => c.state === 'hidden'));
});
test('maschera di gioco e frase troppo lunga', () => {
  assert.equal(B.tokenizeBoard("L'_SOL_").cells.filter(c => c.state === 'hidden').length, 2);
  assert.equal(B.tokenizeBoard('PRECIPITEVOLISSIMEVOLMENTE').valid, false);
});
