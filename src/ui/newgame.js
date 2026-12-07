/* ============================================================
   NOVO JOGO
   ============================================================ */
let escRegiao='AMER',escTier=1,escPapel='treinador',escNome='',escDif='normal',escSel=null;
/* modo jogador: a ficha do seu jogador na criação (core/jogador.js) */
let escSelecao='';   /* a seleção que o treinador comanda desde o começo (C7) */
let escJ={funcao:'Duelista',ag:['Jett','Raze','Neon'],estilo:'mira',inicio:'tier2',over:72,pot:88,nomeReal:''};
/* modo: carreira normal, ou um cenário de desafio (core/desafios.js) */
let escCenario=null;
/* o seu treinador (manager.js): foto, país, idade, gênero, trajetória e estilo */
let escFoto=null,escPais='BR',escIdade=34,escGenero='m',escModo='carreira',escEstilo='estrategista';
/* modo Dono: variante e estilo de gestão */
let escVariante='livre',escPerfilDono='paciente',escComeco='assumir';
/* foto do treinador: recorte 4:5 centrado, JPEG pequeno — vai dentro do save */
function fotoDoArquivo(file){
  return new Promise((res,rej)=>{
    /* alguns sistemas não informam o tipo (.jfif, .webp antigos): vale a extensão */
    const ehImagem=file&&(/^image\//.test(file.type||'')||/\.(jpe?g|jfif|png|webp|gif|bmp|avif)$/i.test(file.name||''));
    if(!ehImagem)return rej(new Error('Escolha um arquivo de imagem (JPG, PNG ou WebP).'));
    const fr=new FileReader();
    fr.onload=()=>{const im=new Image();im.onload=()=>{
      const W=360,H=450;
      /* PNG/WebP já recortado (fundo transparente): mantém a transparência e
         vira o recorte que flutua na carta, como os jogadores do jogo */
      const rec=_recorteTransparente(im);
      if(rec){
        const cv=document.createElement('canvas');cv.width=W;cv.height=H;
        const e=Math.min(W/rec.w,H/rec.h),w=rec.w*e,h=rec.h*e;
        cv.getContext('2d').drawImage(im,rec.x,rec.y,rec.w,rec.h,(W-w)/2,H-h,w,h);
        return res(cv.toDataURL('image/png'));
      }
      /* foto comum: recorte 4:5 puxado para cima (o rosto costuma estar no
         terço de cima) — na carta ela preenche a janela inteira */
      const cv=document.createElement('canvas');cv.width=W;cv.height=H;
      const e=Math.max(W/im.width,H/im.height),w=im.width*e,h=im.height*e;
      const cx=cv.getContext('2d');cx.fillStyle='#0F1923';cx.fillRect(0,0,W,H);
      cx.drawImage(im,(W-w)/2,(H-h)/3.2,w,h);
      res(cv.toDataURL('image/jpeg',0.9));};
      im.onerror=()=>rej(new Error('Não deu para ler essa imagem. Formatos como HEIC (foto de iPhone) precisam ser convertidos para JPG.'));im.src=fr.result;};
    fr.onerror=()=>rej(new Error('Falha ao ler o arquivo.'));fr.readAsDataURL(file);
  });
}
/* a imagem tem fundo transparente? (borda quase toda transparente) →
   caixa do que não é transparente; senão null */
function _recorteTransparente(im){
  try{
    const S=160,k=Math.min(1,S/Math.max(im.width,im.height)),w=Math.max(1,Math.round(im.width*k)),h=Math.max(1,Math.round(im.height*k));
    const cv=document.createElement('canvas');cv.width=w;cv.height=h;
    const cx=cv.getContext('2d');cx.drawImage(im,0,0,w,h);
    const d=cx.getImageData(0,0,w,h).data, a=(x,y)=>d[(y*w+x)*4+3];
    let borda=0,transp=0;
    for(let x=0;x<w;x++)for(const y of [0,h-1]){borda++;if(a(x,y)<40)transp++;}
    for(let y=0;y<h;y++)for(const x of [0,w-1]){borda++;if(a(x,y)<40)transp++;}
    if(transp/borda<0.45)return null;
    let x0=w,y0=h,x1=-1,y1=-1;
    for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(a(x,y)>=40){if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;}
    if(x1<0)return null;
    return{x:x0/k,y:y0/k,w:(x1-x0+1)/k,h:(y1-y0+1)/k};
  }catch(e){return null;}
}
function telaNovoJogo(){
  const val=edValidar();
  if(!val.ok){
    /* deixar começar com a base quebrada gera erro no meio da temporada, longe
       da causa; melhor barrar aqui e mandar para a aba que explica o problema */
    $('#modal').innerHTML=`<div class="ovl"><div class="box">
      <div class="eyebrow">Não dá para começar ainda</div>
      <h2 class="sec">${val.erros.length} erro(s) na base</h2>
      <p class="dim">O Banco de dados do menu deixa a base ficar inconsistente enquanto você monta, mas a
      temporada precisa dela fechada. Resolva o que está abaixo e volte.</p>
      <div class="card flat" style="margin-top:10px"><div class="feed">
        ${val.erros.slice(0,14).map(e=>'<div class="err">· '+esc(e)+'</div>').join('')}
        ${val.erros.length>14?'<div class="dim">… e mais '+(val.erros.length-14)+'</div>':''}
      </div></div>
      <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:12px">
        <button class="btn" id="njValidar">Abrir a aba Validação</button>
        <button class="btn ghost" data-close>Fechar</button></div></div></div>`;
    $('#modal').querySelectorAll('[data-close]').forEach(b=>b.onclick=fechar);
    $('#njValidar').onclick=()=>{edAba='validar';$('#modal').innerHTML='';modo='menu';telaMenu='banco';render();};
    return;
  }
  const cen=escCenario&&typeof desafioDef==='function'?desafioDef(escCenario):null;
  /* o cenário escolhe a divisão quando só faz sentido numa */
  if(cen&&G){const ok=tr=>G.regioes[escRegiao][tr===1?'t1':'t2'].some(id=>cen.filtro(T(id)));
    if(!ok(escTier)&&ok(escTier===1?2:1))escTier=escTier===1?2:1;}
  if(escPapel==='jogador'){const ij=inicioJogador(escJ.inicio);if(ij.tier)escTier=ij.tier;}
  const times=G?G.regioes[escRegiao][escTier===1?'t1':'t2'].filter(id=>!cen||cen.filtro(T(id))).sort((a,b)=>T(b).prestigio-T(a).prestigio):[];
  /* clube em destaque na prévia: o escolhido, se ainda estiver na lista, ou o primeiro */
  const sel=times.includes(escSel)?escSel:times[0];
  const selT=sel?T(sel):null;
  /* repintura da mesma tela (trocar região, escolher clube): sem a animação
     de abertura e no mesmo ponto da rolagem */
  const antes=$('#modal .ovl.nj-ovl');
  const rolA=antes?antes.scrollTop:0,rolB=antes&&antes.querySelector('.box')?antes.querySelector('.box').scrollTop:0;
  const trocouModo=antes&&!antes.classList.contains('nj-m-'+escPapel);
  pintarModal(`<div class="ovl nj-ovl nj-m-${escPapel} ${antes?'sem-entrada':''} ${trocouModo?'nj-troca':''}"><div class="box wide nj-box">
    <div class="nj-topo"><div class="eyebrow">Novo jogo</div><h2 class="sec">Escolha o seu modo</h2>
      <p class="dim">O mesmo circuito, três jeitos de viver. Você pode trocar de modo antes de começar.</p></div>
    ${portaisDeModo(selT)}
    <div class="cr-grid"><aside class="cr-aside">${previewPersonagem(selT)}</aside><div class="cr-passos">
    <section class="nj-sec"><div class="nj-sec-h"><span class="nj-n">1</span><div><b>${MODO_NJ[escPapel].secVoce}</b><span>${MODO_NJ[escPapel].secVoceSub}</span></div></div>
    ${camposPersonagem()}
    </section>
    <section class="nj-sec"><div class="nj-sec-h"><span class="nj-n">2</span><div><b>${MODO_NJ[escPapel].sec2}</b><span>${MODO_NJ[escPapel].sec2Sub}</span></div></div>
    ${escPapel==='jogador'?blocoJogadorNJ():''}
    ${escPapel==='dono'?`
    <div class="eyebrow" style="margin-top:4px">Como você comanda</div>
    <div class="nj-papeis">${VARIANTES_DONO.map(v=>`
        <button class="nj-papel ${escVariante===v.id?'on':''} ${v.emBreve?'nj-embreve':''}" data-variante="${v.id}" ${v.emBreve?'disabled':''}>${icNJ(v.id)}
          <b>${esc(v.nome)}${v.emBreve?' <span class="nj-ov">em construção</span>':''}</b>
          <span>${esc(v.resumo)}</span><i>${esc(v.detalhe)}</i></button>`).join('')}</div>
    <div class="eyebrow" style="margin-top:14px">Seu estilo de gestão</div>
    <div class="nj-estilos">${Object.entries(PERFIS_DONO).map(([k,pf])=>`
        <button class="nj-estilo ${escPerfilDono===k?'on':''}" data-perfildono="${k}">${icNJ(k)}<b>${esc(pf.nome)}</b><span>${esc(pf.desc)}</span></button>`).join('')}</div>
    <div class="eyebrow" style="margin-top:14px">Como você começa</div>
    <div class="nj-papeis">
      <button class="nj-papel ${escComeco==='assumir'?'on':''}" data-comeco="assumir">${icNJ('assumir')}<b>Assumir uma organização</b><span>Escolha um clube que já existe: você compra o controle e o dono de antes sai.</span></button>
      <button class="nj-papel ${escComeco==='criar'?'on':''}" data-comeco="criar">${icNJ('criar')}<b>Criar a sua</b><span>Monte a sua organização: origem do dinheiro, compra de vaga, fusão ou fundação do zero, nome, escudo e sede.</span></button>
    </div>`:''}
    ${escPapel==='treinador'?`
    <div class="eyebrow" style="margin-top:4px">Trajetória</div>
    <div class="nj-papeis">${MODOS_TREINADOR.map(md=>`
        <button class="nj-papel ${escModo===md.id?'on':''}" data-modo="${md.id}">${icNJ(md.id)}
          <b>${esc(md.nome)}</b>
          <span>${esc(md.resumo)}</span>
          <span class="cr-traj"><em>coach ${md.over[escTier]}</em><i><u style="left:${Math.round((md.over[escTier]-40)/59*100)}%;width:${Math.max(2,Math.round((md.pot-md.over[escTier])/59*100))}%"></u><s style="left:${Math.round((md.over[escTier]-40)/59*100)}%"></s></i><em>até ${md.pot}</em></span></button>`).join('')}</div>
    <div class="eyebrow" style="margin-top:14px">Estilo</div>
    <div class="nj-estilos">${ESTILOS_TREINADOR.map(e=>`
        <button class="nj-estilo ${escEstilo===e.id?'on':''}" data-estilo="${e.id}">${icNJ(e.id)}<b>${esc(e.nome)}</b><span>${esc(e.desc)}</span>
          <span class="cr-delta"><i class="up">▲ ${esc(ATTRS_STAFF.find(a=>a[0]===e.mais)[1])}</i><i class="dn">▼ ${esc(ATTRS_STAFF.find(a=>a[0]===e.menos)[1])}</i></span></button>`).join('')}</div>
    <div class="eyebrow" style="margin-top:14px">Seleção (Valorant World Cup)</div>
    <p class="dim" style="margin:-2px 0 8px">Comande só o clube ou o clube e uma seleção. Sem seleção agora, convites de federação chegam no começo de cada ciclo da Copa.</p>
    <select id="njSelecao" class="nj-selecao"><option value="">Só o clube</option>${(typeof rankingPaises==='function'&&G&&G.copa?rankingPaises():COPA_SELECOES.map(s=>({pais:s[0],nome:(PAISES[s[0]]||s[0]),sigla:s[1]}))).map(r=>`<option value="${r.pais}" ${escSelecao===r.pais?'selected':''}>${esc(r.nome)} (${esc(r.sigla)})${r.pos?' · '+r.pos+'º no ranking':''}</option>`).join('')}</select>`:''}
    </section>
    <section class="nj-sec"><div class="nj-sec-h"><span class="nj-n">3</span><div><b>Dificuldade${escPapel==='jogador'?'':' e modo de jogo'}</b><span>${MODO_NJ[escPapel].sec3Sub}</span></div></div>
    <div class="eyebrow" style="margin-top:4px">Dificuldade</div>
    <div class="nj-papeis">${Object.entries(DIFICULDADES).map(([k,d])=>`
      <button class="nj-papel ${escDif===k?'on':''}" data-dif="${k}">${icNJ(k)}<b>${esc(d.nome)}</b><span>${esc(d.resumo)}</span>${medidoresDif(k)}</button>`).join('')}</div>
    ${escPapel==='jogador'?'':`<div class="eyebrow" style="margin-top:16px">Modo de jogo</div>
    <div class="nj-papeis">
      <button class="nj-papel ${!escCenario?'on':''}" data-cenario="">${icNJ('carreira')}<b>Carreira</b><span>Escolha qualquer clube e escreva a sua história.</span></button>
      <button class="nj-papel ${escCenario?'on':''}" data-cenario="${escCenario||DESAFIOS[0].id}"><span class="cr-tic">${icone('alvo')}</span><b>Cenário de desafio</b><span>Um começo difícil, com objetivo e prazo. A carreira continua depois.</span></button>
    </div>
    ${escCenario?`<div class="nj-cenarios">${DESAFIOS.map(d=>`<button class="nj-cen ${escCenario===d.id?'on':''}" data-cenario="${d.id}">
        <span class="nj-cen-ic">${icone(d.ic,escCenario===d.id?'ouro':'')}</span><b>${esc(d.nome)}</b>
        <span>${esc(d.resumo)}</span><i>${icone('alvo')} ${esc(d.objetivo)}</i></button>`).join('')}</div>`:''}`}
    </section>
    </div></div>
    <section class="nj-sec nj-sec-clube"><div class="nj-sec-h"><span class="nj-n">4</span><div><b>${MODO_NJ[escPapel].sec4}</b><span>${MODO_NJ[escPapel].sec4Sub}</span></div></div>
    ${escPapel==='dono'&&escComeco==='criar'?`
    <h2 class="sec" style="margin-top:4px">Criar a sua organização</h2>
    <p class="dim">Cinco passos: de onde vem o seu dinheiro, como você entra no circuito (compra de vaga, fusão ou fundação do zero), a cara da equipe, o dinheiro e o resumo.</p>
    <div style="display:flex;justify-content:flex-end"><button class="btn nj-assumir" id="njCriarOrg">Montar a organização ›</button></div>`
    :escPapel==='jogador'&&inicioJogador(escJ.inicio).tier===0?`
    <h2 class="sec" style="margin-top:4px">Começar na ranked</h2>
    <p class="dim">Sem clube. As semanas passam com você na ranked até chegar um convite para teste.</p>
    <div style="display:flex;justify-content:flex-end"><button class="btn nj-assumir" data-pick="">Começar a carreira ›</button></div>`:`
    <p class="dim">${escPapel==='jogador'?'Você assina com o clube e a IA o dirige: escalação, comp, mercado e treino coletivo são do técnico dele.':'Você assume a gestão esportiva: escalação, táticas, treino, mercado, base e finanças. O circuito roda sozinho ao seu redor.'}</p>
    <div class="tabs" style="margin-top:14px">${REGIONS.map(r=>`<button data-rg="${r.id}" class="${escRegiao===r.id?'on':''}">${r.nome}</button>`).join('')}</div>
    ${escPapel==='jogador'?'':`<div class="tabs">${[[1,'Liga principal (Tier 1)'],[2,'Challengers (Tier 2) — modo difícil']].map(([k,n])=>`<button data-tr="${k}" class="${escTier===k?'on':''}">${n}</button>`).join('')}</div>`}
    <div class="nj-escolha">
      <div class="nj-grade">${times.map(id=>{const t=T(id);const ov=Math.round(t.titulares.reduce((s,i)=>s+over(P(i)),0)/5);
        return `<button class="nj-clube ${id===sel?'on':''}" data-njsel="${id}" style="--clube:${corDoClube(t)};--clube-rgb:${rgbDe(corDoClube(t))}">
          ${escudo(t,56)}<b>${esc(t.nome)}</b><span class="nj-mini"><span>prest. <b class="num">${Math.round(t.prestigio)}</b></span><span>over <b class="num">${ov}</b></span></span></button>`;}).join('')}</div>
      ${selT?(()=>{const t=selT;const ov=Math.round(t.titulares.reduce((s,i)=>s+over(P(i)),0)/5);
        const fo=t.elenco.reduce((s,i)=>s+P(i).salario,0);
        return `<div class="nj-prev" style="--clube:${corDoClube(t)};--clube-rgb:${rgbDe(corDoClube(t))}">
          <div class="nj-prev-topo">${escudo(t,84)}<div><div class="eyebrow">${esc(nomeLiga(t))}</div><h3>${esc(t.nome)}</h3>
            <div class="nj-prev-k"><span>Prestígio <b class="num">${Math.round(t.prestigio)}</b></span><span>Over <b class="num">${ov}</b></span>
              <span>Caixa <b class="num">${money(t.caixa)}</b></span><span>Folha <b class="num">${money(fo)}/mês</b></span></div></div></div>
          <div class="nj-prev-cartas">${t.titulares.map(P).filter(Boolean).map(p=>cartaJogador(p,{w:66})).join('')}</div>
          <button class="btn nj-assumir" data-pick="${t.id}">${escPapel==='jogador'?'Assinar contrato com o '+esc(t.nome):escPapel==='dono'?'Assumir a organização '+esc(t.nome):'Assumir o comando do '+esc(t.nome)} ›</button></div>`;})()
        :'<div class="nj-prev vazio">'+vazio('<b>Escolha um clube</b> na grade para ver o elenco.','clube')+'</div>'}
    </div>`}
    </section>
    <div style="display:flex;gap:8px;align-items:center;justify-content:flex-end">
      <span class="dim">Times e elencos vêm da base de dados (${Base.reg&&Base.reg.editada?'editada por você':'original'}).
        Para mudar, use o Banco de dados do menu principal.</span>
      <button class="btn ghost" data-close>Cancelar</button></div>
  </div></div>`);
  /* o nome digitado sobrevive a cada repintura da tela: sem isso, trocar de
     região no meio do preenchimento apagava o que a pessoa escreveu */
  if(antes){const o=$('#modal .ovl');if(o){o.scrollTop=rolA;const b=o.querySelector('.box');if(b)b.scrollTop=rolB;}}
  const guardaNome=()=>{const el=$('#njNome');if(el)escNome=el.value;
    const pa=$('#njPais');if(pa)escPais=pa.value;const id=$('#njIdade');if(id)escIdade=escPapel==='jogador'?clamp(parseInt(id.value)||19,15,40):clamp(parseInt(id.value)||34,22,70);
    const nr=$('#njNomeReal');if(nr)escJ.nomeReal=nr.value;
    const ge=$('#njGenero');if(ge)escGenero=ge.value;
    const se=$('#njSelecao');if(se)escSelecao=se.value;};
  ['#njNome','#njNomeReal','#njPais','#njIdade','#njGenero','#njSelecao'].forEach(sel=>{const el=$(sel);if(el){el.oninput=guardaNome;el.onchange=guardaNome;}});
  /* a carta do personagem acompanha o que você digita */
  const nIn=$('#njNome');if(nIn)nIn.addEventListener('input',()=>{const v=nIn.value.trim();const c=$('#crNome');if(c)c.textContent=v||(escPapel==='jogador'?'SEU NICK':'SEU NOME');
    const cn=$('.crd-carta .carta-nome');if(cn)cn.textContent=v||'Você';});
  const iIn=$('#njIdade');if(iIn)iIn.addEventListener('input',()=>{const a=$('#crIdadeN'),b=$('#crIdade');if(a)a.textContent=iIn.value;if(b)b.textContent=iIn.value+' anos';});
  const pIn=$('#njPais');if(pIn)pIn.addEventListener('change',()=>{guardaNome();telaNovoJogo();});
  $('#modal').querySelectorAll('[data-gen]').forEach(b=>b.onclick=()=>{guardaNome();escGenero=b.dataset.gen;telaNovoJogo();});
  const inFoto=$('#njFoto');
  if(inFoto)inFoto.onchange=async()=>{guardaNome();
    try{escFoto=await fotoDoArquivo(inFoto.files[0]);telaNovoJogo();}catch(e){flash(e.message);}};
  const tiraFoto=$('#njFotoTira');if(tiraFoto)tiraFoto.onclick=()=>{guardaNome();escFoto=null;telaNovoJogo();};
  $('#modal').querySelectorAll('[data-modo]').forEach(b=>b.onclick=()=>{guardaNome();escModo=b.dataset.modo;telaNovoJogo();});
  $('#modal').querySelectorAll('[data-estilo]').forEach(b=>b.onclick=()=>{guardaNome();escEstilo=b.dataset.estilo;telaNovoJogo();});
  $('#modal').querySelectorAll('[data-variante]').forEach(b=>b.onclick=()=>{guardaNome();escVariante=b.dataset.variante;telaNovoJogo();});
  $('#modal').querySelectorAll('[data-perfildono]').forEach(b=>b.onclick=()=>{guardaNome();escPerfilDono=b.dataset.perfildono;telaNovoJogo();});
  $('#modal').querySelectorAll('[data-comeco]').forEach(b=>b.onclick=()=>{guardaNome();escComeco=b.dataset.comeco;telaNovoJogo();});
  const criarOrg=$('#njCriarOrg');if(criarOrg)criarOrg.onclick=()=>{guardaNome();
    if(!String(escNome).trim())return flash('Escreva o seu nome primeiro.');
    if(typeof telaCriarOrg==='function'){$('#modal').innerHTML='';telaCriarOrg();}};
  $('#modal').querySelectorAll('[data-papel]').forEach(b=>b.onclick=()=>{
    guardaNome();const era=escPapel;escPapel=b.dataset.papel;
    if(escPapel==='jogador'&&era!=='jogador'&&escIdade>30)escIdade=19;
    if(era==='jogador'&&escPapel!=='jogador'&&escIdade<22)escIdade=34;
    telaNovoJogo();});
  $('#modal').querySelectorAll('[data-dif]').forEach(b=>b.onclick=()=>{guardaNome();escDif=b.dataset.dif;telaNovoJogo();});
  ligarBlocoJogadorNJ(guardaNome);
  $('#modal').querySelectorAll('[data-cenario]').forEach(b=>b.onclick=()=>{guardaNome();escCenario=b.dataset.cenario||null;escSel=null;telaNovoJogo();});
  $('#modal').querySelectorAll('[data-rg]').forEach(b=>b.onclick=()=>{guardaNome();escRegiao=b.dataset.rg;telaNovoJogo();});
  $('#modal').querySelectorAll('[data-njsel]').forEach(b=>b.onclick=()=>{guardaNome();escSel=b.dataset.njsel;telaNovoJogo();});
  $('#modal').querySelectorAll('[data-tr]').forEach(b=>b.onclick=()=>{guardaNome();escTier=+b.dataset.tr;telaNovoJogo();});
  $('#modal').querySelectorAll('[data-close]').forEach(b=>b.onclick=fechar);
  $('#modal').querySelectorAll('[data-pick]').forEach(b=>b.onclick=()=>{
    guardaNome();
    if(escPapel==='jogador')return comecarCarreiraJogadorNJ(b.dataset.pick||null);
    G.meuTime=b.dataset.pick;
    G.iniciadaEm=Date.now();
    aplicarDificuldade(escDif,T(G.meuTime));
    iniciarGuia();
    criarManager(escNome,escPapel,{foto:escFoto,pais:escPais,idade:escIdade,genero:escGenero,modo:escModo,estilo:escEstilo,variante:escVariante,perfilDono:escPerfilDono});
    if(typeof instalarManagerNoClube==='function')instalarManagerNoClube(T(G.meuTime));
    if(escSelecao&&escPapel==='treinador'&&typeof assumirSelecao==='function')assumirSelecao(escSelecao);
    if(souDono()&&typeof tornarVoceDono==='function')tornarVoceDono(T(G.meuTime));
    _finalizarInicio(T(G.meuTime),true);
  });
}
/* o resto do começo de carreira, igual para quem assume e quem cria */
function _finalizarInicio(t,anuncia){
    iniciarBase(t);
    if(escCenario&&typeof iniciarDesafio==='function')iniciarDesafio(escCenario,t);
    if(typeof iniciarPlano==='function')iniciarPlano(t);
    montarMetas();
    const eu=G.manager;
    if(anuncia)noticia(souTreinador()?'👔 '+eu.nome+' assumiu como treinador do '+t.nome+'.'
      :'🏛 '+eu.nome+' é o novo dono do '+t.nome+'.',{c:'clube',t:[t.id]});
    if(souTreinador()&&eu.metas.length)
      noticia('🎯 Meta da diretoria para '+G.ano+': '+eu.metas[0].texto+'.',{c:'clube',t:[t.id]});
    salvarRun(G.runNome);
    $('#modal').innerHTML='';
    tela='inicio';hist=['inicio'];histPos=0;
    entrarNoJogo();
    flash('Boa sorte no comando do '+t.nome+'.');
}
function _finalizarInicioDono(t){escCenario=null;_finalizarInicio(t,false);}

/* ============================================================
   MODO JOGADOR NA CRIAÇÃO (J1)
   ============================================================ */
function _todosAgentesNJ(){return [...new Set(Object.keys(AGENTS).filter(k=>k!=='Flex').flatMap(k=>AGENTS[k]))];}
function blocoJogadorNJ(){
  const funcs=['Duelista','Iniciador','Controlador','Sentinela','Flex'];
  const todos=_todosAgentesNJ();
  const sel=(i)=>`<span class="cr-agsel"><img src="${ASSETS.agente(escJ.ag[i])}" alt="" data-njagimg="${i}" onerror="this.style.opacity=0"><select data-njag="${i}">${todos.map(a=>`<option ${escJ.ag[i]===a?'selected':''}>${esc(a)}</option>`).join('')}</select></span>`;
  const ini=inicioJogador(escJ.inicio);
  return `
    <div class="eyebrow" style="margin-top:14px">Função</div>
    <div class="nj-estilos">${funcs.map(f=>`<button class="nj-estilo ${escJ.funcao===f?'on':''}" data-njfun="${f}">${icNJ(f)}<b>${esc(f)}</b><span>${esc({Duelista:'abre o bomb e ganha duelo',Iniciador:'informação e flash para o time',Controlador:'fecha a visão com smoke',Sentinela:'segura o bomb e o flanco',Flex:'joga onde o time precisar'}[f])}</span></button>`).join('')}</div>
    <div class="eyebrow" style="margin-top:14px">Agentes</div>
    <div class="campos nj-ags"><label>Main${sel(0)}</label><label>Segundo${sel(1)}</label><label>Terceiro${sel(2)}</label></div>
    <div class="eyebrow" style="margin-top:14px">Estilo de jogo</div>
    <div class="nj-estilos">${ESTILOS_JOGADOR.map(e=>`<button class="nj-estilo ${escJ.estilo===e.id?'on':''}" data-njest="${e.id}">${icNJ(e.id)}<b>${esc(e.nome)}</b><span>${esc(e.desc)}</span></button>`).join('')}</div>
    <div class="eyebrow" style="margin-top:14px">De onde começa</div>
    <div class="nj-papeis">${INICIOS_JOGADOR.map(x=>`<button class="nj-papel ${escJ.inicio===x.id?'on':''}" data-njini="${x.id}">${icNJ(x.id)}<b>${esc(x.nome)} <span class="nj-ov">over ${x.over} · teto ${x.pot}</span></b><span>${esc(x.resumo)}</span></button>`).join('')}</div>
    <div class="eyebrow" style="margin-top:14px">Quão bom você começa</div>
    <div class="nj-niveis">
      <label class="nj-sl"><span>Over inicial <b class="num" id="njOverV">${escJ.over}</b></span><input type="range" min="45" max="97" value="${escJ.over}" id="njOver"></label>
      <label class="nj-sl"><span>Potencial (teto) <b class="num" id="njPotV">${escJ.pot}</b></span><input type="range" min="50" max="99" value="${escJ.pot}" id="njPot"></label>
      <p class="dim">Os valores do ponto de partida são sugestões: dá para começar uma promessa de teto altíssimo ou uma lenda pronta em qualquer lugar. Quanto mais longe o over está do potencial, mais espaço para evoluir.</p>
    </div>
    <label class="sj-auto nj-manual"><input type="checkbox" id="njManual" ${escJ.atribManual?'checked':''}> Distribuir os atributos à mão</label>
    <div id="njAtrib">${escJ.atribManual?atribManualNJ():''}</div>`;
}
/* ---------- atributos à mão (J1) ----------
   O orçamento é o próprio over: cada ponto num atributo custa o peso dele na
   função (mira de Duelista custa 0,30; utilidade, 0,06). Dá para montar uma
   "mira pura" tirando de onde a função pouco usa, mas o over final é o que
   você escolheu no controle acima. Liderança não entra no over e tem teto. */
function atribBaseNJ(){
  const W=ROLE_W[escJ.funcao]||ROLE_W.Flex, wMax=Math.max(...Object.values(W)), at={};
  for(const[k]of ATTRS)if(k!=='lider')at[k]=clamp(Math.round(escJ.over-(1-(W[k]||0)/wMax)*22),25,99);
  for(let it=0;it<30;it++){const d=escJ.over-overNJ(at);if(Math.abs(d)<0.3)break;
    for(const k in W)at[k]=clamp(at[k]+d*W[k]*2.2,25,99);}
  for(const k in at)at[k]=Math.round(at[k]);
  at.lider=clamp(escJ.over-8,25,99);
  return at;
}
function overNJ(at){const W=ROLE_W[escJ.funcao]||ROLE_W.Flex;let t=0;for(const k in W)t+=(at[k]||0)*W[k];return t;}
function _tetoLiderNJ(){return clamp(Math.max(escJ.over,60)+5,25,99);}
function atribManualNJ(){
  if(!escJ.atrib||escJ.atribFun!==escJ.funcao||escJ.atribOver!==escJ.over){escJ.atrib=atribBaseNJ();escJ.atribFun=escJ.funcao;escJ.atribOver=escJ.over;}
  const W=ROLE_W[escJ.funcao]||ROLE_W.Flex, at=escJ.atrib;
  const sobra=escJ.over-overNJ(at);
  return `<div class="nj-at">${ATTRS.map(([k,rot])=>{const w=W[k]||0, v=at[k];
      const podeMais=k==='lider'?v<_tetoLiderNJ():v<99&&w<=sobra+0.05, podeMenos=v>25;
      return `<div><span>${esc(rot)}<i class="dim">${k==='lider'?'fora do over':'custa '+w.toFixed(2).replace('.',',')}</i></span>
        <button class="btn ghost sm" data-njat="${k}:-1" ${podeMenos?'':'disabled'}>−</button><b class="num">${v}</b><button class="btn ghost sm" data-njat="${k}:1" ${podeMais?'':'disabled'}>+</button></div>`;}).join('')}</div>
    <p class="dim">Over resultante <b>${Math.round(overNJ(at)*10)/10}</b> de ${escJ.over} · sobram <b>${sobra.toFixed(1).replace('.',',')}</b> pontos de over. <a href="#" id="njAtReset">Voltar ao perfil da função</a></p>`;
}
function ligarAtribNJ(){
  const box=$('#njAtrib');if(!box)return;
  box.querySelectorAll('[data-njat]').forEach(b=>b.onclick=e=>{e.preventDefault();
    const [k,d]=b.dataset.njat.split(':');const at=escJ.atrib;at[k]=clamp(at[k]+(+d),25,99);
    box.innerHTML=atribManualNJ();ligarAtribNJ();});
  const r=$('#njAtReset');if(r)r.onclick=e=>{e.preventDefault();escJ.atrib=atribBaseNJ();box.innerHTML=atribManualNJ();ligarAtribNJ();};
}
function ligarBlocoJogadorNJ(guardaNome){
  const m=$('#modal');if(!m)return;
  m.querySelectorAll('[data-njfun]').forEach(b=>b.onclick=()=>{guardaNome();escJ.funcao=b.dataset.njfun;
    const sug=(AGENTS[escJ.funcao]||[]).slice(0,3);if(escJ.funcao!=='Flex'&&sug.length===3)escJ.ag=sug;telaNovoJogo();});
  m.querySelectorAll('[data-njest]').forEach(b=>b.onclick=()=>{guardaNome();escJ.estilo=b.dataset.njest;telaNovoJogo();});
  m.querySelectorAll('[data-njini]').forEach(b=>b.onclick=()=>{guardaNome();escJ.inicio=b.dataset.njini;
    const ij=inicioJogador(escJ.inicio);escJ.over=ij.over;escJ.pot=ij.pot;escSel=null;telaNovoJogo();});
  m.querySelectorAll('[data-njag]').forEach(s=>s.onchange=()=>{escJ.ag[+s.dataset.njag]=s.value;telaNovoJogo();});
  const man=$('#njManual');
  if(man)man.onchange=()=>{escJ.atribManual=man.checked;const box=$('#njAtrib');if(box){box.innerHTML=man.checked?atribManualNJ():'';ligarAtribNJ();}};
  ligarAtribNJ();
  const ov=$('#njOver'),pt=$('#njPot');
  if(ov)ov.oninput=()=>{escJ.over=+ov.value;$('#njOverV').textContent=escJ.over;if(escJ.pot<escJ.over){escJ.pot=escJ.over;if(pt)pt.value=escJ.pot;$('#njPotV').textContent=escJ.pot;}
    if(escJ.atribManual){const box=$('#njAtrib');if(box){box.innerHTML=atribManualNJ();ligarAtribNJ();}}};
  if(pt)pt.oninput=()=>{escJ.pot=Math.max(+pt.value,escJ.over);pt.value=escJ.pot;$('#njPotV').textContent=escJ.pot;};
}
function comecarCarreiraJogadorNJ(timeId){
  G.iniciadaEm=Date.now();
  aplicarDificuldade(escDif,null);
  criarManager(escNome,'jogador',{foto:escFoto,pais:escPais,idade:escIdade,genero:escGenero});
  const p=criarCarreiraJogador({nick:escNome,nome:escJ.nomeReal,pais:escPais,idade:escIdade,genero:escGenero,foto:escFoto,
    funcao:escJ.funcao,agentes:[...new Set(escJ.ag)],estilo:escJ.estilo,inicio:escJ.inicio,over:escJ.over,pot:escJ.pot,
    timeId,dificuldade:escDif,atrib:escJ.atribManual?Object.assign({},escJ.atrib):null});
  if(typeof iniciarGuia==='function')iniciarGuia();
  salvarRun(G.runNome);
  $('#modal').innerHTML='';
  tela='inicio';hist=['inicio'];histPos=0;
  entrarNoJogo();
  flash(p.timeId?'Bem-vindo ao '+G.times[p.timeId].nome+', '+p.nome+'.':'A ranked é o seu palco agora, '+p.nome+'.');
}
