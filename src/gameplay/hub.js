/* ============================================================
   HUB DE TESTE (temporário, enquanto a arte nova não fica pronta)
   Abre com gameplay.html?hub=1 (o menu principal tem o atalho).
   Escolha o agente e veja os quadros dele lado a lado, na arte de hoje
   e na pixel, sobre o chão do mapa; depois entre no campo livre
   (habilidades sem limite, ultimate pronta, alvos andando, sem tempo),
   num duelo ou numa partida 5v5 com ele.
   ============================================================ */
GP.HUB = {agente: null, alvo: 'mesmo', anim: 0};

GP.hub = function () {
  const o = GP.UI.opc, H = GP.HUB;
  if (o.modo === 'livre') o.modo = 'alvos';
  H.agente = H.agente || o.agenteEu || 'jett';
  const ag = GP.AGENTES[H.agente];
  const habs = GP.HABS[H.agente] || {};
  const px = typeof IMAGENS_PIXEL !== 'undefined' ? IMAGENS_PIXEL : null;
  const temPixel = !!(px && px.agentes[H.agente]);
  const nPassos = set => { let n = 0; while (set && set['passo' + (n + 1)]) n++; return n; };
  const orig = (GP.manifesto().agentes || {})[H.agente] || {};
  const icone = k => {
    const e = orig[k]; if (!e) return '';
    const src = GP.ARTE_PIXEL && px && px.trocas[e.src] ? px.trocas[e.src] : e.src;
    return `<img src="${src}" alt=""${GP.ARTE_PIXEL ? ' style="image-rendering:pixelated"' : ''}>`;
  };
  const grade = Object.keys(GP.PAPEIS).map(papel => `<div class="gp-pap"><span class="gp-pap-n">${GP.PAPEIS[papel]}</span><div class="gp-ags">
    ${Object.values(GP.AGENTES).filter(a => a.papel === papel).map(a => `<button class="gp-ag img ${H.agente === a.id ? 'on' : ''}" data-hub-ag="${a.id}" title="${escGP(a.nome)}">
      ${GP._rostoAgente(a.id, 'gp-ag-r')}<b>${escGP(a.nome)}</b></button>`).join('')}</div></div>`).join('');
  const mapas = Object.keys(GP.NOME_MAPA).sort().map(k => {
    const t = GP.TEMAS[k];
    return `<button class="gp-mapa ${o.mapa === k ? 'on' : ''}" data-hub-mapa="${k}" style="--c1:${t.chao};--c2:${t.topo};--c3:${t.acento}"><i></i><b>${GP.NOME_MAPA[k]}</b></button>`;
  }).join('');
  const opAlvo = `<option value="mesmo"${H.alvo === 'mesmo' ? ' selected' : ''}>O mesmo agente</option><option value="aleatorio"${H.alvo === 'aleatorio' ? ' selected' : ''}>Sorteado</option>` +
    Object.values(GP.AGENTES).map(a => `<option value="${a.id}"${H.alvo === a.id ? ' selected' : ''}>${escGP(a.nome)}</option>`).join('');
  $gp('#gpMenu').innerHTML = `<div class="gp-menu-in gp-hub">
    <div class="gp-topo"><a class="gp-volta" href="index.html">← VCT Manager</a>
      <div><div class="gp-eyebrow">Hub de teste · temporário</div><h1>Agentes em campo</h1>
      <p class="gp-dim">Para conferir a arte e a gameplay de cada agente enquanto a arte nova não fica pronta. Some quando terminarmos.</p></div></div>
    <div class="gp-hub-cols">
      <div class="gp-sec"><div class="gp-eyebrow">Agente</div>${grade}</div>
      <div class="gp-sec gp-hub-ver">
        <div class="gp-hub-cab"><div><div class="gp-eyebrow">${escGP(GP.PAPEIS[ag.papel] || '')}</div><h2>${escGP(ag.nome)}</h2></div>
          <button class="gp-op ${GP.ARTE_PIXEL ? 'on' : ''}" id="gpHubPixel"><b>Arte pixel ${GP.ARTE_PIXEL ? 'ligada' : 'desligada'}</b><span>vale para o jogo</span></button></div>
        <canvas id="gpHubTela" width="760" height="420"></canvas>
        <p class="gp-dim gp-hub-nota">Em cima, a arte de hoje; embaixo, a pixel${temPixel ? '' : ' (este agente ainda não tem)'}. Duas vezes o tamanho da tela.
          Caminhada: ${nPassos(orig)} quadros hoje${temPixel ? ', ' + nPassos(px.agentes[H.agente]) + ' na pixel' : ''}.</p>
        <div class="gp-hub-habs">${['c', 'q', 'e', 'x'].map(k => habs[k] ? `<div class="gp-hub-hab">${icone(k)}<kbd>${k.toUpperCase()}</kbd><b>${escGP(habs[k].nome)}</b><span>${habs[k].cargas || 0} carga${habs[k].cargas === 1 ? '' : 's'}</span></div>` : '').join('')}</div>
      </div>
    </div>
    <div class="gp-sec"><div class="gp-eyebrow">Mapa</div><div class="gp-mapas">${mapas}</div></div>
    <div class="gp-sec gp-hub-ir">
      <label class="gp-hub-alvo"><span class="gp-eyebrow">Alvos e rival</span><select id="gpHubAlvo">${opAlvo}</select></label>
      <div class="gp-acoes">
        <button class="gp-jogar" data-hub-modo="livre">Campo livre</button>
        <button class="gp-sec-bt" data-hub-modo="duelo">Duelo 1v1</button>
        <button class="gp-sec-bt" data-hub-modo="partida">Partida 5v5</button>
        <button class="gp-sec-bt" id="gpHubMenu">Menu completo</button>
      </div>
      <p class="gp-dim">Campo livre: habilidades sem limite, ultimate pronta, alvos que andam e não atiram, sem tempo. <kbd>Esc</kbd> pausa e “Sair da partida” volta para cá.</p>
    </div></div>`;
  $gp('#gpMenu').hidden = false;
  document.querySelectorAll('#gpMenu [data-hub-ag]').forEach(b => b.onclick = () => { H.agente = b.dataset.hubAg; o.agenteEu = H.agente; GP._salvarOpc(); GP.hub(); });
  document.querySelectorAll('#gpMenu [data-hub-mapa]').forEach(b => b.onclick = () => { o.mapa = b.dataset.hubMapa; GP._salvarOpc(); GP.hub(); });
  $gp('#gpHubAlvo').onchange = e => { H.alvo = e.target.value; };
  $gp('#gpHubPixel').onclick = () => { GP.ligarPixel(!GP.ARTE_PIXEL); GP.hub(); };
  $gp('#gpHubMenu').onclick = () => { GP.UI.hub = false; GP.menu(); };
  document.querySelectorAll('#gpMenu [data-hub-modo]').forEach(b => b.onclick = () => {
    const m = b.dataset.hubModo;
    o.agenteEu = H.agente;
    o.agenteBot = H.alvo === 'mesmo' ? H.agente : H.alvo;
    o.modo = m;
    if (m === 'duelo') { o.spawns = 'rapido'; o.rounds = o.rounds || 5; }
    GP._salvarOpc();
    GP.comecar();
  });
  GP._hubAnimar();
};

/* os quadros do agente, animados: parado, andando, atirando, caído */
GP._hubAnimar = function () {
  const H = GP.HUB, id = H.agente, cv = $gp('#gpHubTela');
  if (!cv) return;
  const n = ++H.anim;
  const px = typeof IMAGENS_PIXEL !== 'undefined' ? IMAGENS_PIXEL : null;
  const sets = [(GP.manifesto().agentes || {})[id] || null, (px && px.agentes[id]) || null];
  const carregar = (set, pixel) => {
    if (!set) return;
    for (const k in set) if (set[k].src && !GP.IMG.cache[set[k].src]) { const im = new Image(); im.src = set[k].src; GP.IMG.cache[set[k].src] = im; }
  };
  carregar(sets[0]); carregar(sets[1]);
  const pega = src => { const im = src && GP.IMG.cache[src]; return im && im.complete && im.naturalWidth ? im : null; };
  const arte = (GP.manifesto().mapas_arte || {})[GP.UI.opc.mapa];
  if (arte && !GP.IMG.cache[arte.src]) { const im = new Image(); im.src = arte.src; GP.IMG.cache[arte.src] = im; }
  const g = cv.getContext('2d');
  const PPM = 58;                       /* 2× os ~29 px/m da tela */
  const t0 = performance.now();
  const quadro = () => {
    if (n !== H.anim || !document.body.contains(cv) || GP.S) return;
    const t = (performance.now() - t0) / 1000;
    const W = cv.width, Hh = cv.height, linha = Hh / 2;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = '#1b1f27'; g.fillRect(0, 0, W, Hh);
    /* chão: o miolo da arte do mapa, na mesma escala do boneco */
    const fundo = arte && pega(arte.src);
    for (let r = 0; r < 2; r++) {
      if (fundo) {
        const ppmArte = arte.w / arte.larg_m, k = PPM / ppmArte;
        const sw = W / k, sh = linha / k, sx = arte.w * 0.5 - sw / 2, sy = arte.h * 0.5 - sh / 2 + r * 0;
        g.imageSmoothingEnabled = true;   /* o chão é só referência: o que se compara é o boneco */
        g.drawImage(fundo, sx, sy, sw, sh, 0, r * linha, W, linha);
        g.fillStyle = 'rgba(10,12,18,.25)'; g.fillRect(0, r * linha, W, linha);
      }
    }
    g.fillStyle = 'rgba(255,255,255,.08)'; g.fillRect(0, linha - 1, W, 2);
    const nomes = [['parado', 'Parado'], ['andando', 'Andando'], ['tiro', 'Atirando'], ['caido', 'Caído']];
    for (let r = 0; r < 2; r++) {
      const set = sets[r];
      g.font = '600 12px Inter, system-ui, sans-serif'; g.textBaseline = 'top';
      g.fillStyle = 'rgba(255,255,255,.85)'; g.fillText(r ? 'PIXEL' : 'HOJE', 10, r * linha + 8);
      if (!set || !set.parado) { g.fillStyle = 'rgba(255,255,255,.6)'; g.fillText('sem imagens', W / 2 - 36, r * linha + linha / 2); continue; }
      const ref = set.parado, k = GP.BONECO_ALTURA_M * PPM / (ref.hRef || ref.h);
      let passos = 0; while (set['passo' + (passos + 1)]) passos++;
      nomes.forEach(([q, rot], i) => {
        let peca = q;
        if (q === 'andando') peca = passos ? 'passo' + (1 + Math.floor(t / 0.42 * passos) % passos) : 'parado';
        if (q === 'tiro') peca = (t % 0.6) < 0.14 ? 'tiro' : 'parado';
        const ent = set[peca] || set.parado, im = pega(ent.src);
        const cx = W * (i + 0.5) / 4, pe = r * linha + linha - 34;
        g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.ellipse(cx, pe, 0.62 * PPM, 0.26 * PPM, 0, 0, Math.PI * 2); g.fill();
        if (im) {
          g.imageSmoothingEnabled = r === 0;
          const ox = peca === 'caido' ? ent.cx : ent.px;
          g.drawImage(im, cx - ox * k, pe - ent.py * k, ent.w * k, ent.h * k);
        }
        g.fillStyle = 'rgba(255,255,255,.7)'; g.font = '500 11px Inter, system-ui, sans-serif';
        g.fillText(rot + (q === 'andando' && passos ? ' · ' + passos : ''), cx - 30, r * linha + linha - 20);
      });
    }
    requestAnimationFrame(quadro);
  };
  requestAnimationFrame(quadro);
};
