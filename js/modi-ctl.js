// Telefono: scelta del Mistero e soluzione durante l'Express
(() => {
  const base_ = render;
  render = function(){
    base_();
    if (!seat || !S || S.turn !== seat || S.paused) return;
    const off = sent === S.turnId ? 'disabled' : '';
    if (S.phase === 'MYSTERY') $('fin').innerHTML = `<button data-t="tieni" ${off}>💰 Tieni ${1000*S.pending} punti</button><button data-t="gira" ${off}>❓ Gira lo spicchio (10000 o Bancarotta)</button>`;
    const pass = document.querySelector('[data-a=pass]');
    if (S.phase === 'EXPRESS_CHOICE') { pass.hidden = true; $('fin').innerHTML = `<button data-t="si" ${off}>🚄 Attiva Express</button><button data-t="no" ${off}>▶ Continua normale</button>`; }
    if (S.express === seat) {
      pass.hidden = true; $('status').textContent = '🚄 EXPRESS: un errore è bancarotta';
      const noVowel = S.phase !== 'PICK_CONSONANT' || S.round['p'+seat] < S.cost ? 'disabled' : off;
      if (/^PICK/.test(S.phase)) $('fin').innerHTML = `<button data-t="vowel" ${noVowel}>🅰️ Compra vocale (${S.cost})</button><button data-t="guess" ${off}>✅ Dai la soluzione</button>`;
    }
  };
})();
// Telefono: "Se la sai, raddoppi"
(() => {
  const base_ = render;
  render = function(){
    base_();
    if (!seat || !S || S.turn !== seat || S.paused || !/^DOUBLE/.test(S.phase)) return;
    const busy = sent === S.turnId, off = busy ? 'disabled' : '', pass = document.querySelector('[data-a=pass]');
    pass.hidden = S.phase !== 'DOUBLE_PLAY';
    if (S.phase === 'DOUBLE_OFFER') $('fin').innerHTML = `<button data-t="si" ${off}>✖️ Raddoppio ${S.dbl}</button><button data-t="no" ${off}>✋ No, grazie</button>`;
    if (S.phase === 'DOUBLE_PLAY') $('solve').hidden = false;
    if (S.phase !== 'DOUBLE_PICK') return;
    const picks = String(S.picks || ''), vowels = [...picks].filter(c => RF.VOWELS.includes(c)).length;
    $('keys').hidden = false;
    $('keys').innerHTML = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'].map(l => {
      const full = RF.VOWELS.includes(l) ? vowels >= 1 : picks.length-vowels >= 4;
      return `<button data-l="${l}" ${busy || full || picks.includes(l) ? 'disabled' : ''}>${l}</button>`;
    }).join('');
  };
})();
