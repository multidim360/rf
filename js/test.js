// index.html?test mostra TV e 3 giocatori; altrimenti avvia la TV normale
(() => {
  const q = new URLSearchParams(location.search);
  if (q.has('admin')) return location.replace('editor.html');
  if (!q.has('test') || q.has('p')) {
    for (const src of ['js/tv.js','js/finale.js','js/buste.js','js/modi.js','js/raddoppio.js','js/recupero.js','js/effetti.js','js/home.js','js/telecomando.js','js/barra.js','js/aiuto.js','js/posizioni.js','js/tutti-tv.js','js/avvio.js','js/tastiera-tv.js','js/suoni.js','js/vittoria.js']) { const s = document.createElement('script'); s.src = src; s.async = false; document.body.append(s); }
    if (q.has('prova')) { const s = document.createElement('script'); s.src = 'js/prova.js'; s.async = false; document.body.append(s); }
    return;
  }
  // Ogni prova parte da zero, senza toccare la partita vera
  localStorage.removeItem('rftest'); localStorage.removeItem('rfhost_test');
  const names = ['TV','G1','G2','G3'];
  document.body.className = 'tester';
  document.body.innerHTML = '<nav><button class="arrow" aria-label="Schermata precedente">◀</button><button class="arrow" aria-label="Schermata successiva">▶</button></nav><main></main>';
  const nav = document.querySelector('nav'), [prev, next] = nav.children;
  let cur = 0;
  const frames = names.map((n,i) => {
    const f = document.createElement('iframe'); f.title = n; f.allowFullscreen = true; f.allowFullscreen = true;
    f.src = (i ? 'controller.html' : 'index.html') + '?test&p=' + i;
    document.querySelector('main').append(f); return f;
  });
  const tabs = names.map((n,i) => {
    const b = document.createElement('button'); b.textContent = n; b.onclick = () => show(i);
    nav.insertBefore(b, next); return b;
  });
  function show(i){
    cur = (i+4)%4;
    frames.forEach((f,j) => { f.classList.toggle('on', j === cur); tabs[j].setAttribute('aria-selected', j === cur); });
  }
  prev.onclick = () => show(cur-1);
  next.onclick = () => show(cur+1);
  // Il pallino indica a chi tocca
  setInterval(() => tabs.forEach((b,i) => {
    const t = frames[i].contentDocument?.getElementById('status')?.textContent;
    b.textContent = names[i] + (i && t === 'Tocca a te!' ? ' ●' : '');
  }), 400);
  show(0);
})();
