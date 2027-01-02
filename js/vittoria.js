// Fine partita: festa per il vincitore (TV e telefoni). La fanfara è in suoni.js
(() => {
  document.head.insertAdjacentHTML('beforeend', `<style>
#festa{position:fixed;inset:0;z-index:10000;display:flex;flex-direction:column;align-items:center;justify-content:safe center;gap:2vh;padding:3vh 4vw;overflow:auto;background:#070d26f5;color:#fff;text-align:center}
#festa .coppa{font-size:min(18vh,30vw);line-height:1;animation:salta 1s ease-in-out infinite alternate}
#festa article{animation:entra .8s .2s cubic-bezier(.2,1.6,.4,1) both}
#festa h2{margin:0;font-size:min(10vh,11vw);color:#ffd54a;overflow-wrap:anywhere}
#festa p{margin:.5vh 0;font-size:min(4.5vh,6vw)}
#festa i{position:fixed;top:-5vh;width:1.2vmin;height:2.4vmin;pointer-events:none;animation:cade linear infinite}
@keyframes salta{to{transform:translateY(-3vh) rotate(8deg)}}
@keyframes entra{from{opacity:0;transform:scale(.3)}}
@keyframes cade{to{transform:translateY(112vh) rotate(720deg)}}
@media(prefers-reduced-motion:reduce){#festa *{animation:none!important}#festa i{display:none}}
</style>`);
  let chiusa = false;
  function crea(S, ids){
    const el = document.createElement('div'); el.id = 'festa'; el.setAttribute('role','dialog'); el.setAttribute('aria-label','Vincitore');
    const add = (padre, tag, testo = '') => { const e = document.createElement(tag); e.textContent = testo; padre.append(e); return e; };
    add(el,'div','🏆').className = 'coppa';
    for (const k of ids) {
      const a = add(el,'article'), st = S.stat?.[k] || {};
      add(a,'h2', players[k].name);
      add(a,'p', `${ids.length > 1 ? 'Pari merito' : 'Vince la partita'} con ${S.score[k]} punti`);
      add(a,'p', `Tabelloni risolti: ${st.t || 0}`);
      add(a,'p', `Lettere indovinate: ${st.l || 0}`);
    }
    const b = add(el,'button','Chiudi'); b.onclick = () => { chiusa = true; el.remove(); };
    for (let n = 0; n < 60; n++) add(el,'i').style.cssText = `left:${Math.random()*100}vw;background:hsl(${Math.random()*360} 90% 60%);animation-duration:${2.5+Math.random()*3}s;animation-delay:${-Math.random()*5}s`;
    document.body.append(el); setTimeout(() => b.focus(), 100);
  }
  const base_ = render;
  render = function(){
    base_();
    const s = typeof H !== 'undefined' ? H?.S : S, el = document.getElementById('festa');
    if (s?.phase !== 'FINISHED') { chiusa = false; el?.remove(); return; }
    if (Date.now() < (window.RFbusteFino || 0)) return;
    const ids = Object.values(s.winners || []).map(n => 'p'+n).filter(k => players?.[k]);
    if (!el && !chiusa && ids.length) crea(s, ids);
  };
})();
