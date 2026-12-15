/* ============================================================
   LIQUID VCT — o brilho que segue o mouse
   Nos botões, abas e pílulas de vidro, um reflexo de luz acompanha o
   ponteiro (as variáveis --mx/--my, lidas em liquid.css). Um único
   ouvinte no documento; nada roda com o mouse parado, e nada roda com
   "reduzir movimento" ligado no sistema.
   ============================================================ */
(function(){
  if(typeof window==='undefined'||!window.matchMedia)return;
  if(window.matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  const ALVO='.btn,.tabs button,.top-pill,.btn-semana,#side a';
  let atual=null,pend=null,raf=0;
  function pinta(){
    raf=0;if(!pend)return;
    const {el,x,y}=pend;pend=null;
    const r=el.getBoundingClientRect();
    el.style.setProperty('--mx',((x-r.left)/r.width*100).toFixed(1)+'%');
    el.style.setProperty('--my',((y-r.top)/r.height*100).toFixed(1)+'%');
  }
  document.addEventListener('pointermove',e=>{
    const el=e.target&&e.target.closest?e.target.closest(ALVO):null;
    if(el!==atual){if(atual)atual.classList.remove('lq-luz');atual=el;
      if(el){if(getComputedStyle(el).position==='static')el.style.position='relative';el.classList.add('lq-luz');}}
    if(!el)return;
    pend={el,x:e.clientX,y:e.clientY};
    if(!raf)raf=requestAnimationFrame(pinta);
  },{passive:true});
  document.addEventListener('pointerleave',()=>{if(atual)atual.classList.remove('lq-luz');atual=null;});
})();
