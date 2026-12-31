// Microfono accanto alla casella della soluzione
(() => {
  const Rec = window.SpeechRecognition || window.webkitSpeechRecognition;
  const mic = document.createElement('button'); mic.type = 'button'; mic.id = 'mic'; mic.textContent = '🎤'; mic.ariaLabel = 'Detta la soluzione';
  $('answer').after(mic);
  const nota = document.createElement('small'); $('solve').append(nota);
  let rec = null;
  mic.onclick = () => {
    if (!Rec) { $('answer').focus(); nota.textContent = 'Usa il microfono della tua tastiera.'; return; }
    if (rec) return rec.stop();
    rec = new Rec(); rec.lang = 'it-IT'; rec.interimResults = true;
    rec.onresult = e => $('answer').value = [...e.results].map(r => r[0].transcript).join('');
    rec.onerror = () => nota.textContent = 'Microfono non disponibile: controlla il permesso o usa la tastiera.';
    rec.onend = () => { rec = null; mic.classList.remove('ascolta'); };
    nota.textContent = 'Parla, controlla il testo e premi Invia.'; mic.classList.add('ascolta'); rec.start();
  };
})();
