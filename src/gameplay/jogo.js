/* ============================================================
   GAMEPLAY · A TELA (menu, controles, laço, HUD, relatório)
   Laboratório do modo carreira jogador — fase 1: duelo 1v1 e
   treino de alvos em qualquer um dos 13 mapas.
   ============================================================ */
var GP = (typeof GP !== 'undefined' && GP) || {};

GP.NIVEIS = {
  ranked: {nome: 'Ranked', desc: 'imortal das ranqueadas', a: {mira: 56, reflexo: 55, movimento: 54, visao: 52, clutch: 50, consistencia: 48}},
  tier2:  {nome: 'Tier 2', desc: 'Challengers', a: {mira: 71, reflexo: 70, movimento: 68, visao: 66, clutch: 66, consistencia: 66}},
  tier1:  {nome: 'Tier 1', desc: 'franquia do VCT', a: {mira: 86, reflexo: 86, movimento: 82, visao: 80, clutch: 82, consistencia: 84}},
};
GP.ATRIB_ROTULO = {mira: 'Mira', reflexo: 'Reflexo', movimento: 'Movimento', visao: 'Visão', clutch: 'Controle (clutch)', consistencia: 'Consistência'};
GP.ATRIB_EFEITO = {
  mira: 'erro do tiro', reflexo: 'a mão treme menos quando o inimigo aparece', movimento: 'velocidade e parada',
  visao: 'só no bot: percebe rápido quem surge pelo lado', clutch: 'controle da rajada', consistencia: 'só no bot: oscila menos'};

GP.UI = {
  opc: {mapa: 'ascent', modo: 'partida', arma: 'vandal', nivelEu: 'tier2', nivelBot: 'tier2', spawns: 'rapido', rounds: 5, agenteEu: 'jett', agenteBot: 'aleatorio', timeA: 'LOUD', timeB: 'NRG'},
  atribEu: null,
};
GP._salvarOpc = function () { try { localStorage.setItem('vct-gameplay-opc', JSON.stringify({opc: GP.UI.opc, atribEu: GP.UI.atribEu, carreira: GP.UI.carreira || null})); } catch (e) { /* sem armazenamento */ } };
GP._lerOpc = function () {
  try { const s = JSON.parse(localStorage.getItem('vct-gameplay-opc') || 'null'); if (s) { Object.assign(GP.UI.opc, s.opc || {}); GP.UI.atribEu = s.atribEu || null; GP.UI.carreira = s.carreira || null; } } catch (e) { /* ignora */ }
  if (!GP.NIVEIS[GP.UI.opc.nivelBot]) GP.UI.opc.nivelBot = 'tier2';
  if (!GP.AGENTES[GP.UI.opc.agenteEu]) GP.UI.opc.agenteEu = 'jett';
  if (GP.UI.opc.agenteBot !== 'aleatorio' && !GP.AGENTES[GP.UI.opc.agenteBot]) GP.UI.opc.agenteBot = 'aleatorio';
  if (!GP.UI.atribEu) GP.UI.atribEu = {...GP.NIVEIS[GP.UI.opc.nivelEu in GP.NIVEIS ? GP.UI.opc.nivelEu : 'tier2'].a};
  for (const k of ['timeA', 'timeB']) if (GP.UI.opc[k] && !GP.timeReal(GP.UI.opc[k])) GP.UI.opc[k] = '';
};
GP._cartaoCarreira = function () {
  const c = GP.UI.carreira, ev = GP.UI.opc.evoluir !== false;
  const resumo = c && c.partidas ? `<p class="gp-dim">${c.partidas} partida${c.partidas > 1 ? 's' : ''} · ${c.vitorias} vitória${c.vitorias === 1 ? '' : 's'} · ACS médio ${Math.round(c.acs / c.partidas)} · K/D ${(c.k / Math.max(1, c.d)).toFixed(2)}${c.mvp ? ' · ' + c.mvp + ' MVP' : ''}${c.ultima ? ` · última: ${GP.NOME_MAPA[c.ultima.mapa] || c.ultima.mapa} ${c.ultima.placar}, ${c.ultima.acs} de ACS` : ''}</p>` : '<p class="gp-dim">Nenhuma partida 5v5 jogada ainda.</p>';
  return `<div class="gp-carreira"><div class="gp-eyebrow" style="margin-top:14px">Carreira do seu jogador</div>${resumo}
    <div class="gp-ops"><button class="gp-op ${ev ? 'on' : ''}" id="gpEvoluir"><b>Evolução ${ev ? 'ligada' : 'desligada'}</b><span>cada partida 5v5 mexe nos seus atributos</span></button>
    <button class="gp-op" id="gpZerarCarreira"><b>Zerar carreira</b><span>volta ao nível escolhido</span></button></div></div>`;
};
/* select de times reais, agrupado por liga */
GP._selTime = function (id, sel) {
  const REG = {AMER: 'Americas', EMEA: 'EMEA', PAC: 'Pacific', CN: 'China'}, grupos = {};
  for (const t of GP.timesReais()) (grupos[(REG[t.reg] || 'Outros') + (t.tier === 't1' ? ' · VCT' : ' · Challengers')] || (grupos[(REG[t.reg] || 'Outros') + (t.tier === 't1' ? ' · VCT' : ' · Challengers')] = [])).push(t);
  return `<select id="${id}"><option value="">Bots (sem elenco, nível abaixo)</option>${Object.entries(grupos).map(([g, ts]) =>
    `<optgroup label="${escGP(g)}">${ts.map(t => `<option value="${escGP(t.sigla)}" ${sel === t.sigla ? 'selected' : ''}>${escGP(t.nome)}</option>`).join('')}</optgroup>`).join('')}</select>`;
};
GP._resumoTime = function (sigla, comVoce) {
  const T = sigla && GP.timeReal(sigla); if (!T) return '';
  const pap = GP.AGENTES[GP.UI.opc.agenteEu].papel;
  let sai = comVoce ? T.jogadores.findIndex(j => GP.PAPEL_DA_FUNCAO[j.funcao] === pap) : -1;
  if (comVoce && sai < 0) sai = T.jogadores.reduce((b, j, k) => j.over < T.jogadores[b].over ? k : b, 0);
  const media = Math.round(T.jogadores.reduce((a, j) => a + j.over, 0) / 5);
  return `<p class="gp-dim gp-elenco">${T.jogadores.map((j, k) => k === sai ? `<s>${escGP(j.nome)}</s>` : `<b>${escGP(j.nome)}</b> <i>${escGP(j.funcao)} ${j.over}</i>`).join(' · ')} · over médio ${media}${comVoce ? ` · você entra no lugar de ${escGP(T.jogadores[sai].nome)}` : ''}</p>`;
};
const $gp = s => document.querySelector(s);
/* onde ficam as classes de estado: a página da gameplay ou a camada no manager */
GP._raiz = () => document.getElementById('gpCamada') || document.body;
const escGP = s => String(s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));

/* ---------- agentes no menu ---------- */
GP._rostoAgente = function (id, cls) {
  const r = GP.agenteImg(id, 'retrato'), A = GP.AGENTES[id];
  return r ? `<img class="${cls || ''}" src="${r.src}" alt="">` : `<span class="${cls || ''} gp-ini">${escGP(A.nome.slice(0, 2).toUpperCase())}</span>`;
};
GP._gradeAgentes = function (sel) {
  return Object.keys(GP.PAPEIS).map(papel => `<div class="gp-pap"><span class="gp-pap-n">${GP.PAPEIS[papel]}</span><div class="gp-ags">
    ${Object.values(GP.AGENTES).filter(a => a.papel === papel).map(a => `<button class="gp-ag ${sel === a.id ? 'on' : ''} ${GP.temImagem('agentes', a.id, 'parado') ? 'img' : ''}" data-op="agenteEu" data-val="${a.id}" title="${escGP(a.nome)}">
      ${GP._rostoAgente(a.id, 'gp-ag-r')}<b>${escGP(a.nome)}</b></button>`).join('')}</div></div>`).join('');
};
/* o rival: o escolhido, ou um duelista sorteado (de preferência um que já tem boneco) */
GP._agenteDoRival = function () {
  const o = GP.UI.opc;
  if (o.agenteBot !== 'aleatorio') return o.agenteBot;
  const duel = Object.values(GP.AGENTES).filter(a => a.papel === 'duelista' && a.id !== o.agenteEu);
  const comImg = duel.filter(a => GP.temImagem('agentes', a.id, 'parado'));
  const pool = comImg.length ? comImg : duel;
  return pool[Math.floor(Math.random() * pool.length)].id;
};

/* ---------- menu ---------- */
GP.menu = function () {
  if (GP.UI.hub && GP.hub) return GP.hub();
  const o = GP.UI.opc, a = GP.UI.atribEu;
  if (o.modo === 'livre') o.modo = 'alvos';
  const bt = (grupo, val, rot, sub) => `<button class="gp-op ${o[grupo] === val ? 'on' : ''}" data-op="${grupo}" data-val="${val}"><b>${escGP(rot)}</b>${sub ? `<span>${escGP(sub)}</span>` : ''}</button>`;
  const mapas = Object.keys(GP.NOME_MAPA).sort().map(k => {
    const t = GP.TEMAS[k];
    return `<button class="gp-mapa ${o.mapa === k ? 'on' : ''}" data-op="mapa" data-val="${k}" style="--c1:${t.chao};--c2:${t.topo};--c3:${t.acento}">
      <i></i><b>${GP.NOME_MAPA[k]}</b><span>${escGP(t.lugar)}</span></button>`;
  }).join('');
  const cinco = ['partida', 'assistir', 'simular'].includes(o.modo);
  const armas = ['vandal', 'phantom', 'spectre', 'sheriff', 'operator', 'classic'].map(k => bt('arma', k, GP.ARMAS[k].nome, GP.ARMAS[k].preco ? GP.ARMAS[k].preco + ' créditos' : 'de graça')).join('');
  const sliders = Object.keys(GP.ATRIB_ROTULO).filter(k => k !== 'consistencia').map(k => `<label class="gp-sl"><span>${GP.ATRIB_ROTULO[k]} <i>${GP.ATRIB_EFEITO[k]}</i></span>
      <input type="range" min="40" max="95" value="${Math.round(a[k])}" data-atr="${k}"><b class="num">${Math.round(a[k])}</b></label>`).join('');
  $gp('#gpMenu').innerHTML = `<div class="gp-menu-in">
    <div class="gp-topo"><a class="gp-volta" href="index.html">← VCT Manager</a>
      <div><div class="gp-eyebrow">Modo carreira jogador · laboratório</div><h1>Gameplay de cima</h1>
      <p class="gp-dim">Partida 5v5 nos 13 mapas, com spike, economia e as habilidades dos 29 agentes. Escolha o seu time e o rival entre os elencos reais do VCT Manager: cada bot joga com os atributos e o estilo do jogador de verdade.</p></div></div>
    <div class="gp-sec"><div class="gp-eyebrow">Mapa</div><div class="gp-mapas">${mapas}</div>
      <p class="gp-dim gp-tema">${escGP(GP.NOME_MAPA[o.mapa])}: ${escGP(GP.TEMAS[o.mapa].clima)}.</p></div>
    <div class="gp-cols">
      <div class="gp-sec"><div class="gp-eyebrow">Modo</div><div class="gp-ops">
        ${bt('modo', 'partida', 'Jogar 5v5', 'você é um dos 10')}${bt('modo', 'assistir', 'Assistir 5v5', 'os 10 são bots, câmera livre')}${bt('modo', 'simular', 'Simular', 'sem tela, em segundos')}${bt('modo', 'duelo', 'Duelo 1v1', 'round a round')}${bt('modo', 'alvos', 'Treino de alvos', '60 s, bots que não atiram')}</div>
        ${cinco && o.modo !== 'simular' ? `<div class="gp-eyebrow" style="margin-top:14px">Fase de compra</div><div class="gp-ops">
        ${bt('compra', '10', '10 s', 'a loja é automática')}${bt('compra', '30', '30 s', 'como no Valorant')}</div>` : ''}
        ${o.modo === 'partida' ? `<p class="gp-dim">Você é um dos 5 do time A; o resto é bot. Armas, escudo e habilidades são comprados sozinhos pelo dinheiro do time. Segure <kbd>F</kbd> no bomb para plantar e na spike para desarmar.</p>` : ''}
        ${cinco ? `<div class="gp-eyebrow" style="margin-top:14px">${o.modo === 'partida' ? 'Seu time' : 'Time A'}</div>${GP._selTime('gpTimeA', o.timeA)}${GP._resumoTime(o.timeA, o.modo === 'partida')}
        <div class="gp-eyebrow" style="margin-top:12px">${o.modo === 'partida' ? 'Rival' : 'Time B'}</div>${GP._selTime('gpTimeB', o.timeB)}${GP._resumoTime(o.timeB, false)}
        <p class="gp-dim">Com elenco, cada bot é o jogador de verdade: atributos e estilo dele, e a comp sai do meta do mapa e dos agentes que ele joga.</p>` : ''}
        ${cinco ? '' : `<div class="gp-eyebrow" style="margin-top:14px">Arma</div><div class="gp-ops gp-ops3">${armas}</div>`}
        <div class="gp-eyebrow" style="margin-top:14px">${cinco ? 'Nível dos bots sem elenco' : 'Rival'}</div><div class="gp-ops gp-ops3">
        ${Object.keys(GP.NIVEIS).map(k => bt('nivelBot', k, GP.NIVEIS[k].nome, GP.NIVEIS[k].desc)).join('')}</div>
        ${o.modo === 'duelo' ? `<div class="gp-eyebrow" style="margin-top:14px">Onde nasce</div><div class="gp-ops">
        ${bt('spawns', 'rapido', 'Perto', '20–40 m, sem se ver')}${bt('spawns', 'oficiais', 'Spawns do mapa', 'ataque × defesa')}</div>
        <div class="gp-eyebrow" style="margin-top:14px">Vence quem fizer</div><div class="gp-ops gp-ops3">
        ${bt('rounds', 3, '3 rounds')}${bt('rounds', 5, '5 rounds')}${bt('rounds', 7, '7 rounds')}</div>` : ''}
      </div>
      ${o.modo === 'assistir' || o.modo === 'simular' ? `<div class="gp-sec"><div class="gp-eyebrow">${o.modo === 'assistir' ? 'Assistindo' : 'Simulação'}</div>
        ${o.modo === 'assistir' ? `<div class="gp-teclas"><p><kbd>1</kbd><kbd>2</kbd><kbd>3</kbd> velocidade 1×, 2× e 4× · <kbd>Tab</kbd> próximo jogador · <kbd>clique</kbd> seguir quem está embaixo do cursor ou no painel · <kbd>Espaço</kbd> câmera livre (<kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> move) · <kbd>roda</kbd> zoom · <kbd>Esc</kbd> pausa</p>
          <p class="gp-dim">O espectador vê todo mundo, os planos dos dois times e o painel com vida, arma e créditos dos 10.</p></div>`
        : `<p class="gp-dim">A partida inteira roda sem tela, do round 1 ao fim, e mostra placar, rounds e as estatísticas de cada jogador: ACS, K/D/A, ADR, KAST, first blood e first death, plant, desarme, clutch e multi-kills. É o mesmo motor que o VCT Manager vai usar para as partidas.</p>`}</div>` :
      `<div class="gp-sec"><div class="gp-eyebrow">O seu agente</div>${GP._gradeAgentes(o.agenteEu)}
        <p class="gp-dim gp-nota">Com contorno verde: já tem boneco. Os 29 agentes têm as quatro habilidades.</p>
        <label class="gp-rival">Agente do rival <select id="gpAgBot"><option value="aleatorio">um duelista sorteado</option>
          ${Object.values(GP.AGENTES).map(a => `<option value="${a.id}" ${o.agenteBot === a.id ? 'selected' : ''}>${escGP(a.nome)} · ${GP.PAPEIS[a.papel]}</option>`).join('')}</select></label>
        <div class="gp-eyebrow" style="margin-top:16px">O seu jogador</div><div class="gp-ops gp-ops3">
        ${Object.keys(GP.NIVEIS).map(k => bt('nivelEu', k, GP.NIVEIS[k].nome, 'atributos de ' + GP.NIVEIS[k].nome)).join('')}</div>
        <div class="gp-sls">${sliders}</div>
        ${GP._cartaoCarreira()}
        <div class="gp-teclas"><div class="gp-eyebrow">Controles</div>
          <p><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> mover · <kbd>Shift</kbd> andar (sem barulho, mais preciso) · <kbd>Ctrl</kbd> agachar</p>
          <p><kbd>mouse</kbd> mirar · <kbd>clique</kbd> atirar · <kbd>botão direito</kbd> luneta (Operator) · <kbd>C</kbd><kbd>Q</kbd><kbd>E</kbd><kbd>X</kbd> habilidades (o cursor marca onde cai; a ultimate libera com 5 abates) · <kbd>F</kbd> usar (porta, botão, tirolesa, corda) · <kbd>1</kbd><kbd>2</kbd> trocar arma · <kbd>roda</kbd> zoom · <kbd>Esc</kbd> pausa</p>
          <p class="gp-dim">Correndo, o tiro abre. Pare (solte as teclas ou segure Shift) antes de atirar e dê rajadas curtas. O inimigo só aparece quando faz barulho (correndo, atirando, usando habilidade) ou quando é revelado. No Shift você não faz barulho, mas anda devagar e mira pior.</p></div>
      </div>`}
    </div>
    <div class="gp-acoes">${GP.hub ? `<button class="gp-op gp-pixel" id="gpHubBt"><b>Hub de teste</b><span>agentes</span></button>` : ''}<button class="gp-op gp-pixel ${GP.ARTE_PIXEL ? 'on' : ''}" id="gpPixel" title="Teste da arte nova: desenho em pixel, sem suavização"><b>Arte pixel ${GP.ARTE_PIXEL ? 'ligada' : 'desligada'}</b><span>teste</span></button><button class="gp-jogar" id="gpJogar">${o.modo === 'assistir' ? 'Assistir' : o.modo === 'simular' ? 'Simular' : 'Jogar'}</button></div>
  </div>`;
  $gp('#gpMenu').hidden = false;
  document.querySelectorAll('#gpMenu [data-op]').forEach(el => el.onclick = () => {
    const g = el.dataset.op, v = el.dataset.val;
    o[g] = g === 'rounds' ? +v : v;
    if (g === 'nivelEu') GP.UI.atribEu = {...GP.NIVEIS[v].a};
    GP._salvarOpc(); GP.menu();
  });
  document.querySelectorAll('#gpMenu [data-atr]').forEach(el => el.oninput = () => {
    a[el.dataset.atr] = +el.value; el.nextElementSibling.textContent = el.value; o.nivelEu = 'personalizado';
    document.querySelectorAll('#gpMenu [data-op="nivelEu"]').forEach(b => b.classList.remove('on'));
    GP._salvarOpc();
  });
  if ($gp('#gpAgBot')) $gp('#gpAgBot').onchange = e => { o.agenteBot = e.target.value; GP._salvarOpc(); };
  for (const k of ['A', 'B']) { const el = $gp('#gpTime' + k); if (el) el.onchange = e => { o['time' + k] = e.target.value; GP._salvarOpc(); GP.menu(); }; }
  if ($gp('#gpEvoluir')) $gp('#gpEvoluir').onclick = () => { o.evoluir = o.evoluir === false; GP._salvarOpc(); GP.menu(); };
  if ($gp('#gpZerarCarreira')) $gp('#gpZerarCarreira').onclick = () => {
    GP.UI.carreira = null; o.nivelEu = o.nivelEu in GP.NIVEIS ? o.nivelEu : 'tier2'; GP.UI.atribEu = {...GP.NIVEIS[o.nivelEu].a}; GP._salvarOpc(); GP.menu(); };
  if ($gp('#gpHubBt')) $gp('#gpHubBt').onclick = () => { GP.UI.hub = true; GP.menu(); };
  $gp('#gpPixel').onclick = () => { GP.ligarPixel(!GP.ARTE_PIXEL); GP.menu(); };
  $gp('#gpJogar').onclick = GP.comecar;
};

/* ---------- partida ---------- */
GP.S = null;   /* a sessão em andamento */

/* carrega as imagens do mapa escolhido (texturas e objetos) antes de montar a arte */
GP._carregarImagensDoMapa = function (mapa) {
  const man = GP.manifesto(), srcs = [];
  for (const k of [mapa + '_piso', mapa + '_parede']) if ((man.texturas || {})[k]) srcs.push(man.texturas[k].src);
  for (const k in (man.objetos || {})) srcs.push(man.objetos[k].src);
  for (const k in ((man.decoracao || {})[mapa] || {})) srcs.push(man.decoracao[mapa][k].src);
  for (const k in (man.marcas || {})) srcs.push(man.marcas[k].src);
  if ((man.mapas_arte || {})[mapa]) srcs.push(man.mapas_arte[mapa].src);
  for (const k in ((man.mecanicas || {})[mapa] || {})) srcs.push(man.mecanicas[mapa][k].src);
  const esperas = srcs.map(src => new Promise(ok => {
    const im = GP.imagem(src) || GP.IMG.cache[src];
    if (!im || (im.complete && im.naturalWidth)) return ok();
    im.addEventListener('load', ok, {once: true}); im.addEventListener('error', ok, {once: true});
  }));
  return Promise.race([Promise.all(esperas), new Promise(ok => setTimeout(ok, 4000))]);
};
GP.comecar = async function () {
  const o = GP.UI.opc;
  await GP._carregarImagensDoMapa(o.mapa);
  for (const id of Object.keys(GP.AGENTES)) GP.precarregarAgente(id);
  for (const id of GP.ORDEM_ARMAS) if (GP.temImagem('armas', id)) GP.imagem(GP.manifesto().armas[id].src);
  if (o.modo === 'simular') return GP._simularNaTela();
  const times = {timeA: (o.timeA && GP.timeReal(o.timeA)) || undefined, timeB: (o.timeB && GP.timeReal(o.timeB)) || undefined};
  const J = o.modo === 'assistir' ? GP.montarPartida({
    mapa: o.mapa, jogador: false, atribA: GP.NIVEIS[o.nivelBot].a, atribB: GP.NIVEIS[o.nivelBot].a,
    semente: (Date.now() & 0xffffff) || 1, tempoCompra: +(o.compra || 10), ...times,
  }) : o.modo === 'partida' ? GP.montarPartida({
    mapa: o.mapa, jogador: true, nome: o.timeA ? 'Você' : GP.AGENTES[o.agenteEu].nome, agentesA: [o.agenteEu],
    atribA: [GP.UI.atribEu, ...Array(4).fill(GP.NIVEIS[o.nivelBot].a)], atribB: GP.NIVEIS[o.nivelBot].a,
    semente: (Date.now() & 0xffffff) || 1, tempoCompra: +(o.compra || 10),
    timeA: (o.timeA && GP.timeReal(o.timeA)) || undefined, timeB: (o.timeB && GP.timeReal(o.timeB)) || undefined,
  }) : GP.montarDuelo({
    mapa: o.mapa, modo: o.modo === 'livre' ? 'alvos' : o.modo, arma: o.arma, armaBot: o.arma === 'operator' ? 'vandal' : o.arma,
    atribEu: GP.UI.atribEu, atribBot: GP.NIVEIS[o.nivelBot].a, spawns: o.spawns, rounds: o.rounds,
    semente: (Date.now() & 0xffffff) || 1, agenteEu: o.agenteEu, agentesBot: o.modo === 'livre' && o.agenteBot === 'aleatorio' ? [0, 1, 2, 3].map(() => GP._agenteDoRival()) : [GP._agenteDoRival()],
    nome: GP.AGENTES[o.agenteEu].nome, nomesBot: ['Rival', 'Alvo 2', 'Alvo 3', 'Alvo 4'],
    agressivo: 0.5,
  });
  /* campo livre do hub de teste: sem tempo, habilidades sem limite */
  if (o.modo === 'livre') { J.livre = true; J.duracaoRound = 24 * 3600; }
  const cv = $gp('#gpTela');
  const R = {cv, g: cv.getContext('2d'), fog: document.createElement('canvas'), dpr: Math.min(2, window.devicePixelRatio || 1), arte: GP.desenharMapa(J.m)};
  R.fg = R.fog.getContext('2d');
  for (const b of J.ents) if (b.bot && b.agente && J.modo === 'duelo') b.nome = GP.AGENTES[b.agente].nome;
  GP.S = {J, R, cam: {x: J.eu.x, y: J.eu.y, escala: 1}, ui: {mouse: null, teclas: {}, poligono: [[0, 0]], botao: false, direito: false},
    ult: performance.now(), acum: 0, pausa: false, hudEm: 0, eventosVistos: 0, feed: [], vel: 1, livre: false};
  if (o.modo === 'assistir') { J.espectador = true; GP.S.foco = J.ents[0]; }
  $gp('#gpEspec').hidden = !J.espectador;
  GP._ajustarTela();
  $gp('#gpMenu').hidden = true; $gp('#gpFim').hidden = true; $gp('#gpPausa').hidden = true;
  $gp('#gpHud').hidden = false;
  GP._raiz().classList.add('gp-jogando');
  requestAnimationFrame(GP._quadro);
};

GP._ajustarTela = function () {
  const S = GP.S; if (!S) return;
  const R = S.R, w = window.innerWidth, h = window.innerHeight;
  R.cv.width = Math.round(w * R.dpr); R.cv.height = Math.round(h * R.dpr);
  R.cv.style.width = w + 'px'; R.cv.style.height = h + 'px';
  R.fog.width = R.cv.width; R.fog.height = R.cv.height;
  /* a tela mostra ~68 m na largura (menos em tela estreita); a roda do mouse
     aproxima ou afasta (fica guardado) */
  S.metrosLargura = Math.max(36, Math.min(76, 56 * Math.sqrt(w / 1400))) * (GP.UI.opc.zoom || 1);
};

GP._comando = function () {
  const S = GP.S, J = S.J, eu = J.eu, k = S.ui.teclas, c = eu.cmd;
  c.mx = (k.KeyD ? 1 : 0) - (k.KeyA ? 1 : 0);
  c.my = (k.KeyS ? 1 : 0) - (k.KeyW ? 1 : 0);
  c.modo = k.ControlLeft || k.ControlRight ? 'agacha' : k.ShiftLeft || k.ShiftRight ? 'anda' : 'corre';
  c.spike = !!k.KeyF;
  c.luneta = S.ui.direito;
  if (S.ui.mouse) {
    const R = S.R, esc = S.cam.escala;
    const wx = S.cam.x + (S.ui.mouse.x * R.dpr - R.cv.width / 2) / esc;
    const wy = S.cam.y + (S.ui.mouse.y * R.dpr - R.cv.height / 2) / esc;
    c.ang = Math.atan2(wy - eu.y, wx - eu.x);
    c.mira = {x: wx, y: wy};
  }
  /* clique rápido (aperta e solta no mesmo quadro) ainda vale um tiro;
     arma automática atira enquanto o botão estiver apertado */
  const auto = GP.defArma(eu).auto;
  if (J.round.fase !== 'ativo') c.atirar = false;
  else if (S.ui.cliqueNovo) c.atirar = true;
  else if (auto) c.atirar = S.ui.botao;
  S.ui.cliqueNovo = false;
  if (J.round.fase !== 'ativo') { c.mx = c.my = 0; }
};

GP._quadro = function (agora) {
  const S = GP.S; if (!S) return;
  /* um laço só: partida nova com o laço anterior ainda vivo (fim de partida
     que continuava pedindo quadro) rodava o mesmo quadro duas vezes */
  if (GP._ultQuadro === agora) return;
  GP._ultQuadro = agora;
  const J = S.J;
  let dt = Math.min(0.1, (agora - S.ult) / 1000); S.ult = agora;
  if (!S.pausa && !J.fim) {
    S.acum += dt * (J.espectador ? S.vel : S.embutido && (!J.eu.vivo || S.botAssumiu) ? 3 : 1);
    const h = 1 / 120;
    while (S.acum >= h) {
      for (const e of J.ents) { e._ax = e.x; e._ay = e.y; }
      if (!J.espectador && !S.botAssumiu) GP._comando();
      GP.passo(J, h); S.acum -= h;
    }
    if (J.espectador) GP._visaoEspectador(J); else GP.atualizarVisaoDoJogador(J);
  }
  if (J.espectador) {
    /* câmera livre: WASD/setas; senão segue o foco (morreu: o próximo vivo) */
    const k = S.ui.teclas, v = 34 / (GP.UI.opc.zoom || 1) * dt;
    const mx = (k.KeyD || k.ArrowRight ? 1 : 0) - (k.KeyA || k.ArrowLeft ? 1 : 0), my = (k.KeyS || k.ArrowDown ? 1 : 0) - (k.KeyW || k.ArrowUp ? 1 : 0);
    if (mx || my) S.livre = true;
    if (!S.foco || !S.foco.vivo) { const prox = J.ents.find(o => o.vivo && (!S.foco || o.time === S.foco.time)) || J.ents.find(o => o.vivo); if (prox) S.foco = prox; }
    if (S.foco) J.eu = S.foco;
    if (S.livre) { S.cam.x += mx * v; S.cam.y += my * v; }
  }
  /* câmera: segue você e puxa um pouco para onde você mira */
  const R = S.R, eu = J.eu;
  S.cam.escala = R.cv.width / (S.metrosLargura * (eu.luneta ? 1.35 : 1));
  let ox = 0, oy = 0;
  if (S.ui.mouse && !J.espectador) {
    const fx = (S.ui.mouse.x * R.dpr - R.cv.width / 2) / S.cam.escala, fy = (S.ui.mouse.y * R.dpr - R.cv.height / 2) / S.cam.escala;
    const k = eu.luneta ? 0.55 : 0.32;
    ox = fx * k; oy = fy * k;
  }
  const dr = eu.ef && eu.ef.drone;   /* pilotando drone: a câmera vai com ele */
  /* morto na partida: assiste a um aliado vivo */
  const viz = !eu.vivo && J.modo === 'partida' ? (J.ents.find(o => o.vivo && o.time === eu.time) || eu) : eu;
  if (viz !== eu) { ox = oy = 0; }
  const tx = (dr ? dr.x : viz.x) + ox, ty = (dr ? dr.y : viz.y) + oy;
  if (!(J.espectador && S.livre)) { S.cam.x += (tx - S.cam.x) * Math.min(1, dt * 10); S.cam.y += (ty - S.cam.y) * Math.min(1, dt * 10); }
  /* mapa pintado: a câmera não passa da borda da pintura (fora dela não há nada) */
  const pt = R.arte && R.arte.pintura;
  if (pt) {
    const meiaW = R.cv.width / S.cam.escala / 2, meiaH = R.cv.height / S.cam.escala / 2;
    const prende = (v, a, b) => a > b ? (a + b) / 2 : Math.max(a, Math.min(b, v));
    S.cam.x = prende(S.cam.x, pt.x0 + meiaW, pt.x0 + pt.larg - meiaW);
    S.cam.y = prende(S.cam.y, pt.y0 + meiaH, pt.y0 + pt.alt - meiaH);
  }
  /* desenha entre o passo anterior e o atual (o motor roda a 120/s e a tela
     no ritmo do monitor): o movimento fica liso em qualquer taxa de quadros */
  const al = S.pausa || J.fim ? 1 : Math.min(1, S.acum / (1 / 120));
  const reais = J.ents.map(e => [e.x, e.y]);
  for (const e of J.ents) if (e._ax != null && Math.hypot(e.x - e._ax, e.y - e._ay) < 2) { e.x = e._ax + (e.x - e._ax) * al; e.y = e._ay + (e.y - e._ay) * al; }
  GP.render(R, J, S.cam, S.ui);
  J.ents.forEach((e, i) => { e.x = reais[i][0]; e.y = reais[i][1]; });
  GP._lerEventos();
  if (agora - S.hudEm > 66) { S.hudEm = agora; GP._hud(); }
  if (S.embutido) {
    /* no manager: o trecho acaba no fim do round (ou do mapa); o placar do fim
       do round fica um instante na tela antes de devolver */
    if (!S.fechaEm && (J.fim || (J.historico ? J.historico.length : 0) >= S.ateHist)) S.fechaEm = agora + (J.fim ? 2200 : 1400);
    if (S.fechaEm && agora >= S.fechaEm) { GP._encerrarEmbutido(); return; }
  } else if (J.fim && !S.fimMostrado) { S.fimMostrado = true; setTimeout(GP._fim, 900); }
  requestAnimationFrame(GP._quadro);
};

GP._lerEventos = function () {
  const S = GP.S, J = S.J;
  for (; S.eventosVistos < J.eventos.length; S.eventosVistos++) {
    const ev = J.eventos[S.eventosVistos];
    if (ev.tipo === 'morte') {
      const de = J.ents.find(o => o.id === ev.de), em = J.ents.find(o => o.id === ev.em);
      S.feed.unshift({t: performance.now(), de: de ? de.nome : 'Mapa', em: em.nome, arma: ev.arma, cabeca: ev.cabeca, meu: de === J.eu, morri: em === J.eu});
      S.feed = S.feed.slice(0, 5);
    }
  }
};

GP._hud = function () {
  const S = GP.S, J = S.J, eu = J.eu, R = J.round;
  const arm = GP.armaDe(eu), A = GP.defArma(eu);
  const resta = R.fase === 'ativo' ? Math.max(0, R.ate - J.t) : R.fase === 'pre' ? Math.max(0, R.ate - J.t) : 0;
  const mmss = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
  const alvos = J.modo === 'alvos', partida = J.modo === 'partida';
  if (partida && J.espectador) GP._hudEspectador();
  else if (J.modo === 'dm') {
    $gp('#gpPlacar').innerHTML = `<span class="gp-pl-eu num">${eu.st.kills}<i>abates</i></span><span class="gp-pl-meio"><b class="num">${mmss(resta)}</b><i>deathmatch · todos contra todos</i></span><span class="gp-pl-ele num">${eu.st.mortes}<i>mortes</i></span>`;
  } else if (partida) {
    const nos = eu.time, eles = nos === 'A' ? 'B' : 'A', lado = J.lados[nos] === 'atk' ? 'ataque' : 'defesa', sp = J.spike;
    const plantada = sp && sp.estado === 'plantada';
    const tempo = R.fase === 'compra' ? 'compra ' + Math.ceil(resta) : mmss(resta);
    const vivos = t => J.ents.filter(o => o.time === t && o.vivo).length;
    $gp('#gpPlacar').innerHTML = `<span class="gp-pl-eu num">${J.placar[nos]}<i>${J.nomesTimes && !/^Time /.test(J.nomesTimes[nos]) ? escGP(J.nomesTimes[nos]) + ' · ' : ''}${vivos(nos)} vivos</i></span><span class="gp-pl-meio"><b class="num${plantada ? ' gp-spike' : ''}">${plantada ? '◆ ' + Math.ceil(Math.max(0, sp.explode - J.t)) : tempo}</b><i>round ${R.n} · você ${lado === 'ataque' ? 'no' : 'na'} ${lado}${J.plano ? ' · ' + (lado === 'ataque' ? J.plano.nomeAtk : J.plano.nomeDef) : ''}</i></span><span class="gp-pl-ele num">${J.placar[eles]}<i>${J.nomesTimes && !/^Time /.test(J.nomesTimes[eles]) ? escGP(J.nomesTimes[eles]) + ' · ' : ''}${vivos(eles)} vivos</i></span>`;
  } else
  $gp('#gpPlacar').innerHTML = alvos
    ? `<span class="gp-pl-eu num">${eu.st.kills}</span><span class="gp-pl-meio"><b class="num">${J.livre ? 'livre' : mmss(resta)}</b><i>${J.livre ? 'campo livre · Esc pausa' : 'treino de alvos'}</i></span><span class="gp-pl-ele num">${eu.st.tiros ? Math.round(eu.st.cabecas / Math.max(1, eu.st.acertos) * 100) : 0}%<i>HS</i></span>`
    : `<span class="gp-pl-eu num">${J.placar.eu}</span><span class="gp-pl-meio"><b class="num">${R.fase === 'pre' ? 'em ' + Math.ceil(resta) : mmss(resta)}</b><i>round ${R.n} · primeiro a ${J.alvoRounds}</i></span><span class="gp-pl-ele num">${J.placar.eles}</span>`;
  $gp('#gpVida').innerHTML = `${eu.agente ? GP._rostoAgente(eu.agente, 'gp-hud-r') : ''}<div class="gp-hp"><b class="num">${Math.ceil(eu.hp)}</b><span>vida</span></div>
    <div class="gp-esc"><b class="num">${Math.ceil(eu.escudo)}</b><span>escudo</span></div>
    <div class="gp-modo">${eu.modo === 'corre' ? 'correndo' : eu.modo === 'anda' ? 'andando' : 'agachado'}${Math.hypot(eu.vx, eu.vy) > 3 ? ' · <em>tiro aberto</em>' : ''}</div>`;
  const silh = GP.temImagem('armas', arm.id) ? `<img class="gp-arma-img" src="${GP.manifesto().armas[arm.id].src}" alt="">` : '';
  $gp('#gpArma').innerHTML = `${silh}<div class="gp-arma-n">${A.nome}${eu.luneta ? ' · luneta' : ''}</div>
    <div class="gp-mun"><b class="num">${eu.bot ? arm.municao : '∞'}</b>${eu.bot ? `<span class="num">/ ${arm.reserva}</span>` : ''}</div>
    <div class="gp-dim">${eu.recarregaAte ? 'recarregando…' : J.t < eu.equipaAte ? 'sacando…' : '1 primária · 2 pistola'}${J.modo === 'partida' ? ` · <b class="gp-cred">¤ ${eu.creditos}</b>` : ''}</div>`;
  if (eu.agente) {
    const HH = GP.HABS && GP.HABS[eu.agente];
    const estado = ['c', 'q', 'e', 'x'].map(k => (eu.cargas ? eu.cargas[k] : 0) + (GP.podeUsar && GP.podeUsar(J, eu, k) ? '+' : '')).join(',') + eu.agente + (eu.pontosUlt || 0);
    if (S.habDe !== estado) {
      S.habDe = estado;
      $gp('#gpHab').innerHTML = ['c', 'q', 'e', 'x'].map(k => {
        const ic = GP.agenteImg(eu.agente, k), h = HH && HH[k];
        const n = eu.cargas ? eu.cargas[k] : 0, pode = GP.podeUsar && GP.podeUsar(J, eu, k);
        const pu = Math.min(GP.PONTOS_ULT || 5, eu.pontosUlt || 0), PU = GP.PONTOS_ULT || 5;
        const pontos = k === 'x' ? `<em class="gp-ult${pu >= PU ? ' cheia' : ''}">${'<i class="on"></i>'.repeat(pu)}${'<i></i>'.repeat(PU - pu)}</em>`
          : h && h.cargas > 1 ? `<em>${'•'.repeat(n)}${'<s>•</s>'.repeat(Math.max(0, h.cargas - n))}</em>` : '';
        return `<div class="gp-hab ${pode ? 'ok' : ''}" title="${h ? h.nome : ''}">${ic ? `<img src="${ic.src}" alt="">` : '<i></i>'}${pontos}<kbd>${k.toUpperCase()}</kbd></div>`;
      }).join('') + (HH ? '' : '<span class="gp-hab-nota">habilidades deste agente na próxima leva</span>');
    }
  }
  $gp('#gpArea').textContent = [GP.NOME_MAPA[J.m.nome], GP.areaEm(J.m, eu.x, eu.y), GP.sitioEm(J.m, eu.x, eu.y) ? 'bomb ' + GP.sitioEm(J.m, eu.x, eu.y).toUpperCase() : ''].filter(Boolean).join(' · ');
  const agora = performance.now();
  $gp('#gpFeed').innerHTML = S.feed.filter(f => agora - f.t < 6000).map(f => `<div class="gp-kf ${f.meu ? 'meu' : ''} ${f.morri ? 'morri' : ''}">
    <b>${escGP(f.de)}</b><span>${escGP(f.arma)}${f.cabeca ? ' ✦' : ''}</span><b>${escGP(f.em)}</b></div>`).join('');
  let faixa = '';
  if (partida && J.espectador) {
    const sp = J.spike, nomes = J.nomesTimes || {A: 'A', B: 'B'};
    if (R.fase === 'compra') faixa = (R.n === 1 ? GP.NOME_MAPA[J.m.nome] + ' — ' : '') + 'Round ' + R.n + ' · ' + nomes[GP._timeAtk(J)] + ' no ataque';
    else if (R.fase === 'fim') faixa = 'Round de ' + nomes[R.vencedor] + ' · ' + R.como;
    else if (sp && sp.estado === 'plantada' && sp.desarmador) faixa = 'Desarmando…';
    const fx = $gp('#gpFaixa');
    fx.textContent = faixa; fx.className = 'gp-faixa' + (faixa ? ' on' : '');
    return;
  }
  if (partida) GP._loja();
  if (partida) {
    const nos = eu.time, sp = J.spike;
    if (R.fase === 'compra') faixa = (R.n === 1 ? GP.NOME_MAPA[J.m.nome] + ' — ' : '') + 'Round ' + R.n + ' · ' + (J.lados[nos] === 'atk' ? 'ataque' : 'defesa') + ' · compra ' + ({pistola: 'de pistola', cheia: 'cheia', forca: 'forçada', eco: 'econômica'}[J.compra[nos]] || '');
    else if (R.fase === 'fim') faixa = (R.vencedor === nos ? 'Round ganho' : 'Round perdido') + ' · ' + R.como;
    else if (R.trava && R.trava[nos] > J.t) faixa = 'Barreira: ' + Math.ceil(R.trava[nos] - J.t) + ' s';
    else if (S.embutido && S.botAssumiu) faixa = 'O bot está jogando por você · 3×';
    else if (S.embutido && !eu.vivo && R.fase === 'ativo') faixa = 'Você caiu · o round segue em 3×';
    else if (sp && sp.estado === 'carregada' && sp.dono === eu.id) faixa = GP.sitioEm(J.m, eu.x, eu.y) ? 'Segure F para plantar' : '';
    else if (sp && sp.estado === 'plantada' && eu.time !== GP._timeAtk(J) && Math.hypot(eu.x - sp.x, eu.y - sp.y) < GP.SPIKE.alcance) faixa = 'Segure F para desarmar';
    const fx = $gp('#gpFaixa');
    fx.textContent = faixa; fx.className = 'gp-faixa' + (faixa ? ' on' : '') + (R.fase === 'fim' ? (R.vencedor === nos ? ' ok' : ' no') : '');
    return;
  }
  if (J.modo === 'dm') faixa = R.fase === 'pre' ? 'Deathmatch — ' + GP.NOME_MAPA[J.m.nome] : !eu.vivo ? 'Você caiu · renasce em instantes' : '';
  else if (R.fase === 'pre') faixa = alvos ? 'Prepare-se' : R.n === 1 ? 'Duelo — ' + GP.NOME_MAPA[J.m.nome] : 'Round ' + R.n;
  else if (R.fase === 'fim' && R.vencedor) faixa = R.vencedor === 'eu' ? 'Round seu' : R.vencedor === 'eles' ? 'Round perdido' : 'Tempo esgotado';
  const fx = $gp('#gpFaixa');
  fx.textContent = faixa; fx.className = 'gp-faixa' + (faixa ? ' on' : '') + (R.vencedor === 'eu' ? ' ok' : R.vencedor === 'eles' ? ' no' : '');
};

/* ---------- a loja (fase de compra da partida 5v5) ----------
   Abre sozinha no começo de cada round seu: armas, escudo e as cargas
   das habilidades, com os créditos do round. Clicar no que você comprou
   neste round vende de volta. B fecha e abre; Pronto começa o round. */
GP.COMPRA_JOGADOR = 25;
GP._lojaGrupos = [['Pistolas', ['classic', 'ghost', 'sheriff']], ['Submetralhadora', ['spectre']], ['Rifles', ['phantom', 'vandal']], ['Sniper', ['operator']]];
GP._loja = function () {
  const S = GP.S; if (!S) return;
  const J = S.J, eu = J.eu, R = J.round;
  let el = document.getElementById('gpLoja');
  if (!el) {
    el = document.createElement('div'); el.id = 'gpLoja'; el.className = 'gp-loja'; el.hidden = true;
    (document.getElementById('gpCamada') || document.body).appendChild(el);
    el.addEventListener('mousedown', ev => ev.stopPropagation());
    el.addEventListener('click', ev => {
      const S2 = GP.S; if (!S2) return;
      const b = ev.target.closest('[data-gpcompra],[data-gplojapronto],[data-gplojafecha]'); if (!b) return;
      const J2 = S2.J, e2 = J2.eu;
      if (b.dataset.gplojapronto != null) { GP.encerrarCompra(J2); S2.lojaFechada = true; }
      else if (b.dataset.gplojafecha != null) S2.lojaFechada = true;
      else {
        const [tipo, id, op] = b.dataset.gpcompra.split(':');
        if (tipo === 'arma') GP.comprarArma(J2, e2, id);
        else if (tipo === 'esc') GP.comprarEscudo(J2, e2, id);
        else if (tipo === 'hab') GP.comprarCarga(J2, e2, id, op === '+');
      }
      S2.lojaDe = null; GP._loja();
    });
  }
  /* round novo: a loja abre de novo */
  if (S.lojaRound !== R.n) { S.lojaRound = R.n; S.lojaFechada = false; }
  const mostra = !J.espectador && !S.botAssumiu && !S.pausa && GP.lojaAberta(J, eu) && !S.lojaFechada;
  if (!mostra) { if (!el.hidden) el.hidden = true; return; }
  const resta = Math.max(0, Math.ceil(R.ate - J.t));
  const assin = [eu.creditos, eu.escudo, eu.armas.primaria && eu.armas.primaria.id, eu.armas.secundaria && eu.armas.secundaria.id, JSON.stringify(eu.cargas), resta, R.n].join('|');
  el.hidden = false;
  if (S.lojaDe === assin) return;
  S.lojaDe = assin;
  const A = GP.ARMAS, img = id => GP.temImagem('armas', id) ? `<img src="${GP.manifesto().armas[id].src}" alt="">` : `<i class="gp-item-sem"></i>`;
  const item = id => {
    const slot = GP.slotDaArma(id), tem = eu.armas[slot] && eu.armas[slot].id === id, vende = tem && GP._pagoNoSlot(eu, slot) > 0;
    const pode = tem || eu.creditos + GP._pagoNoSlot(eu, slot) >= A[id].preco;
    return `<button class="gp-item ${tem ? 'tem' : ''} ${pode ? '' : 'caro'}" data-gpcompra="arma:${id}" ${pode ? '' : 'disabled'}>${img(id)}
      <b>${A[id].nome}</b><span class="num">${A[id].preco ? '¤ ' + A[id].preco : 'grátis'}</span>${tem ? `<em>${vende ? 'vender' : 'na mão'}</em>` : ''}</button>`;
  };
  const esc = n => {
    const alvo = GP.ESCUDOS[n], tem = eu.escudo === alvo, base = eu._compra.escudo || 0, pago = GP._pagoEscudo(eu);
    const pode = tem || (base < alvo && eu.creditos + pago >= GP.PRECO_ESCUDO[n]);
    return `<button class="gp-item gp-item-esc ${tem ? 'tem' : ''} ${pode ? '' : 'caro'}" data-gpcompra="esc:${n}" ${pode ? '' : 'disabled'}><i class="gp-esc-ic ${n}"></i>
      <b>${n === 'leve' ? 'Escudo leve' : 'Escudo pesado'}</b><span class="num">¤ ${GP.PRECO_ESCUDO[n]} · ${alvo}</span>${tem ? `<em>${pago ? 'vender' : 'já tem'}</em>` : ''}</button>`;
  };
  const H = GP.HABS[eu.agente] || {};
  const hab = k => {
    const h = H[k]; if (!h) return '';
    const ic = GP.agenteImg(eu.agente, k), n = (eu.cargas && eu.cargas[k]) || 0;
    const custo = GP.CUSTO_HAB[k];
    const acoes = custo && h.cargas ? `<span class="gp-hab-bt"><button data-gpcompra="hab:${k}:-" ${n > ((eu._compra.cargas || {})[k] || 0) ? '' : 'disabled'}>−</button><button data-gpcompra="hab:${k}:+" ${n < h.cargas && eu.creditos >= custo ? '' : 'disabled'}>+</button></span>`
      : `<span class="gp-dim">${k === 'e' ? 'grátis a cada round' : k === 'x' ? `ultimate · ${Math.min(GP.PONTOS_ULT || 5, eu.pontosUlt || 0)}/${GP.PONTOS_ULT || 5} pontos` : ''}</span>`;
    const cargas = h.cargas > 0 ? `<em>${'<i class="on"></i>'.repeat(Math.min(n, h.cargas))}${'<i></i>'.repeat(Math.max(0, h.cargas - n))}</em>` : '';
    return `<div class="gp-loja-hab"><span class="gp-loja-hab-ic">${ic ? `<img src="${ic.src}" alt="">` : '<i></i>'}<kbd>${k.toUpperCase()}</kbd></span>
      <span class="gp-loja-hab-n"><b>${escGP(h.nome || '')}</b>${custo && h.cargas ? `<span class="num">¤ ${custo} por carga</span>` : ''}${cargas}</span>${acoes}</div>`;
  };
  const time = J.ents.filter(o => o.time === eu.time && o !== eu);
  const lado = J.lados[eu.time] === 'atk' ? 'ataque' : 'defesa';
  el.innerHTML = `<div class="gp-loja-in">
    <div class="gp-loja-topo">
      <div><div class="gp-eyebrow">Loja · round ${R.n} · ${lado}</div><h2 class="num">¤ ${eu.creditos}</h2></div>
      <div class="gp-loja-tempo"><b class="num">${resta}</b><span>segundos de compra</span></div>
      <div class="gp-acoes"><button class="gp-sec-bt" data-gplojafecha>Fechar (B)</button><button class="gp-jogar" data-gplojapronto>Pronto ›</button></div>
    </div>
    <div class="gp-loja-grade">
      <div class="gp-loja-armas">${GP._lojaGrupos.map(([n, ids]) => `<div class="gp-loja-g"><div class="gp-eyebrow">${n}</div><div class="gp-loja-itens">${ids.map(item).join('')}</div></div>`).join('')}</div>
      <div class="gp-loja-lado">
        <div class="gp-loja-g"><div class="gp-eyebrow">Escudo</div><div class="gp-loja-itens">${esc('leve')}${esc('pesado')}</div></div>
        <div class="gp-loja-g"><div class="gp-eyebrow">Habilidades · ${escGP((GP.AGENTES[eu.agente] || {}).nome || '')}</div>${['c', 'q', 'e', 'x'].map(hab).join('')}</div>
      </div>
    </div>
    <div class="gp-loja-time">${time.map(o => `<span>${o.agente ? GP._rostoAgente(o.agente, 'gp-loja-r') : ''}<b>${escGP(o.nome)}</b><i class="num">¤ ${o.creditos}</i><em>${A[(o.armas.primaria || o.armas.secundaria || {id: 'classic'}).id].nome}${o.escudo ? ' · ' + o.escudo : ''}</em></span>`).join('')}</div>
    <p class="gp-dim gp-loja-nota">Você começa com a compra que o time faria no seu lugar. Clique no que comprou neste round para vender pelo preço cheio. B abre e fecha a loja.</p>
  </div>`;
};

/* ---------- fim: números e o que treinar ---------- */
GP._fim = function () {
  const S = GP.S; if (!S) return;
  const J = S.J, r = GP.resumo(J), alvos = J.modo === 'alvos';
  if (J.modo === 'partida') return GP._fimPartida();
  const dicas = [];
  if (r.tiros >= 8 && r.correndo >= 30) dicas.push(`<b>${r.correndo}%</b> dos seus tiros saíram correndo. Correndo o tiro abre muito: solte as teclas (ou segure Shift) um instante antes de atirar.`);
  if (r.tiros >= 10 && r.abertos >= 35) dicas.push(`<b>${r.abertos}%</b> dos tiros com a rajada já aberta. Atire em rajadas de 3–5 e solte; de longe, tiro a tiro.`);
  if (r.acertos >= 6 && r.hs < 20) dicas.push(`Só <b>${r.hs}%</b> na cabeça. Mire no centro do boneco e espere o círculo da mira fechar.`);
  if (r.reacaoMs && r.reacaoMs > 450) dicas.push(`Do inimigo aparecer ao seu primeiro tiro: <b>${r.reacaoMs} ms</b>. Ande com a mira já apontada para onde ele pode surgir.`);
  if (!dicas.length) dicas.push(r.precisao >= 30 ? 'Mira e disciplina boas. Tente o rival um nível acima.' : 'Jogue de novo com Shift nas esquinas: andar não faz barulho e deixa o tiro mais preciso.');
  const titulo = alvos ? `${r.kills} abates em 60 s` : (J.fim.venceu ? 'Vitória ' : 'Derrota ') + J.placar.eu + '–' + J.placar.eles;
  $gp('#gpFim').innerHTML = `<div class="gp-fim-in"><div class="gp-eyebrow">${alvos ? 'Treino de alvos' : 'Duelo'} · ${GP.NOME_MAPA[J.m.nome]} · ${GP.ARMAS[GP.UI.opc.arma].nome}</div>
    <h2 class="${alvos ? '' : J.fim.venceu ? 'ok' : 'no'}">${titulo}</h2>
    <div class="gp-nums">
      <div><b class="num">${r.kills}/${r.mortes}</b><span>abates / mortes</span></div>
      <div><b class="num">${r.precisao}%</b><span>precisão</span></div>
      <div><b class="num">${r.hs}%</b><span>na cabeça</span></div>
      <div><b class="num">${r.reacaoMs != null ? r.reacaoMs + ' ms' : '—'}</b><span>reação média</span></div>
      <div><b class="num">${r.dano}</b><span>dano</span></div>
    </div>
    <div class="gp-eyebrow">O que treinar</div><ul class="gp-dicas">${dicas.map(d => `<li>${d}</li>`).join('')}</ul>
    <div class="gp-acoes"><button class="gp-jogar" id="gpDeNovo">Jogar de novo</button><button class="gp-sec-bt" id="gpMenuBt">Mudar opções</button></div></div>`;
  $gp('#gpFim').hidden = false;
  $gp('#gpDeNovo').onclick = GP.comecar;
  $gp('#gpMenuBt').onclick = GP.sair;
};
GP._tabelaEstat = function (J, jog, time, titulo, euId) {
  const linhas = jog.filter(j => j.time === time).sort((a, b) => b.acs - a.acs);
  const cl = j => j.clutchTent ? `${j.clutches}/${j.clutchTent}` : '–';
  return `<table class="gp-tab"><thead><tr><th>${titulo}</th><th title="pontuação de combate por round">ACS</th><th>K</th><th>D</th><th>A</th><th title="dano por round">ADR</th><th title="% de rounds com abate, assistência, sobrevivência ou troca">KAST</th><th title="primeiro abate / primeira morte">FB/FD</th><th>Plant</th><th title="desarmes">Des.</th><th title="clutches ganhos / tentados">Clutch</th></tr></thead>
    <tbody>${linhas.map(j => `<tr class="${j.id === euId ? 'eu' : ''}"><td>${GP._rostoAgente(j.agente, 'gp-tab-r')}${escGP(j.nome)}</td><td class="num"><b>${j.acs}</b></td><td class="num">${j.k}</td><td class="num">${j.d}</td><td class="num">${j.a}</td>
      <td class="num">${j.adr}</td><td class="num">${j.kast}%</td><td class="num">${j.fb}/${j.fd}</td><td class="num">${j.plants}</td><td class="num">${j.desarmes}</td><td class="num">${cl(j)}</td></tr>`).join('')}</tbody></table>`;
};
GP._telaResultado = function (J, r, o) {
  const nos = o.nos || 'A', eles = nos === 'A' ? 'B' : 'A', nomes = r.times;
  const temNome = t => nomes[t] && !/^Time /.test(nomes[t]);
  const rounds = r.rounds.map(h => `<i class="${h.vencedor === nos ? 'ok' : 'no'}" title="Round ${h.n}: ${escGP(nomes[h.vencedor])} por ${h.como}${h.plant ? ' · plant ' + h.plant.toUpperCase() : ''} · ${escGP(h.planoAtk || '')} × ${escGP(h.planoDef || '')}"></i>`).join('');
  const mvp = r.jogadores.find(j => j.id === r.mvp);
  const titulo = o.jogador ? `<h2 class="${r.vencedor === nos ? 'ok' : 'no'}">${r.vencedor === nos ? 'Vitória' : 'Derrota'} ${r.placar[nos]}–${r.placar[eles]}</h2>`
    : `<h2>${escGP(nomes.A)} ${r.placar.A}–${r.placar.B} ${escGP(nomes.B)}</h2>`;
  $gp('#gpFim').innerHTML = `<div class="gp-fim-in gp-fim-largo"><div class="gp-eyebrow">${escGP(o.rotulo)} · ${GP.NOME_MAPA[r.mapa]}${!o.jogador ? '' : temNome('A') ? ' · ' + escGP(nomes[nos]) + ' × ' + escGP(nomes[eles]) : ''}</div>
    ${titulo}<div class="gp-rounds">${rounds}</div>
    ${mvp ? `<p class="gp-dim">MVP: <b>${escGP(mvp.nome)}</b> (${escGP(GP.AGENTES[mvp.agente].nome)}) · ${mvp.acs} de ACS, ${mvp.k}/${mvp.d}/${mvp.a}${o.extra ? ' · ' + o.extra : ''}</p>` : ''}
    ${GP._tabelaEstat(J, r.jogadores, nos, o.jogador ? 'Seu time' + (temNome(nos) ? ' · ' + escGP(nomes[nos]) : '') : escGP(nomes[nos]), o.euId)}
    ${GP._tabelaEstat(J, r.jogadores, eles, o.jogador ? 'Rivais' + (temNome(eles) ? ' · ' + escGP(nomes[eles]) : '') : escGP(nomes[eles]), o.euId)}
    ${o.evolucao ? `<div class="gp-evo"><div class="gp-eyebrow">Seu jogador depois desta partida</div><div class="gp-evo-l">${Object.keys(o.evolucao).map(k => {
      const v = o.evolucao[k]; return `<span class="${v > 0 ? 'sobe' : v < 0 ? 'desce' : ''}">${GP.ATRIB_ROTULO[k]} <b class="num">${Math.round(GP.UI.atribEu[k])}</b> <i>${v > 0 ? '+' : ''}${v.toFixed(1)}</i></span>`; }).join('')}</div></div>` : ''}
    <div class="gp-acoes"><button class="gp-jogar" id="gpDeNovo">${o.de_novo || 'Jogar de novo'}</button><button class="gp-sec-bt" id="gpMenuBt">Mudar opções</button></div></div>`;
  $gp('#gpFim').hidden = false;
  $gp('#gpDeNovo').onclick = GP.comecar;
  $gp('#gpMenuBt').onclick = GP.sair;
};
/* ---------- carreira do seu jogador (etapa 7) ----------
   O que você faz em campo vira evolução: cada partida 5v5 jogada mexe nos
   seus atributos pelo que pesou no jogo, com ganho menor perto do teto
   (como no manager). A carreira guarda partidas, vitórias e médias. */
GP.ATRIB_TETO = 95;
GP.evolucaoDaPartida = function (J, r) {
  const eu = J.ents.find(e => !e.bot); if (!eu) return null;
  const j = r.jogadores.find(x => x.id === eu.id), R = Math.max(1, j.rounds), st = eu.st;
  const lim = (v, a, b) => Math.max(a, Math.min(b, v));
  const perf = lim((j.acs - 170) / 130, -0.6, 1);
  const correndo = st.tiros ? (st.tirosCorrendo || 0) / st.tiros : 0.3;
  const venceu = r.vencedor === eu.time ? 0.05 : 0;
  const d = {
    mira: 0.10 + 0.35 * perf + lim((j.hs - 25) / 50, -0.2, 0.3),
    reflexo: 0.08 + 0.25 * perf + lim((j.fb - j.fd) / R * 2, -0.2, 0.3),
    movimento: 0.06 + 0.2 * perf - lim((correndo - 0.3) * 1.2, -0.2, 0.3),
    visao: 0.06 + 0.15 * perf + lim((j.kast - 70) / 100, -0.2, 0.2),
    clutch: 0.05 + 0.1 * perf + 0.25 * j.clutches - 0.05 * Math.max(0, j.clutchTent - j.clutches),
    consistencia: 0.05 + (j.kast >= 70 ? 0.1 : -0.05),
  };
  const a = GP.UI.atribEu, out = {};
  for (const k in d) {
    let v = d[k] + venceu;
    if (v > 0) v *= lim((GP.ATRIB_TETO - (a[k] || 60)) / 40, 0, 1);   /* perto do teto, cresce pouco */
    v = Math.round(v * 10) / 10;
    a[k] = lim(Math.round(((a[k] || 60) + v) * 10) / 10, 40, GP.ATRIB_TETO);
    out[k] = v;
  }
  const c = GP.UI.carreira || (GP.UI.carreira = {partidas: 0, vitorias: 0, acs: 0, k: 0, d: 0, mvp: 0});
  c.partidas++; if (r.vencedor === eu.time) c.vitorias++;
  c.acs += j.acs; c.k += j.k; c.d += j.d; if (r.mvp === eu.id) c.mvp++;
  c.ultima = {mapa: r.mapa, placar: r.placar[eu.time] + '–' + r.placar[eu.time === 'A' ? 'B' : 'A'], acs: j.acs, evolucao: out};
  GP.UI.opc.nivelEu = 'personalizado';
  GP._salvarOpc();
  return out;
};
GP._fimPartida = function () {
  const J = GP.S.J, r = GP.resultadoPartida(J);
  if (J.espectador) return GP._telaResultado(J, r, {rotulo: 'Partida assistida', de_novo: 'Assistir outra'});
  const evo = GP.UI.opc.evoluir !== false ? GP.evolucaoDaPartida(J, r) : null;
  GP._telaResultado(J, r, {rotulo: 'Partida 5v5', jogador: true, nos: J.ents[0].time, euId: J.ents[0].id, evolucao: evo});
};
/* modo simular: roda sem tela, mostrando o progresso, e abre o resultado */
GP._simularNaTela = async function () {
  const o = GP.UI.opc, t0 = performance.now();
  $gp('#gpMenu').hidden = true;
  $gp('#gpFim').hidden = false;
  const nomes = {A: o.timeA ? (GP.timeReal(o.timeA) || {}).nome || o.timeA : 'Time A', B: o.timeB ? (GP.timeReal(o.timeB) || {}).nome || o.timeB : 'Time B'};
  $gp('#gpFim').innerHTML = `<div class="gp-fim-in"><div class="gp-eyebrow">Simulando · ${GP.NOME_MAPA[o.mapa]}</div><h2 id="gpSimPlacar">${escGP(nomes.A)} 0–0 ${escGP(nomes.B)}</h2><p class="gp-dim" id="gpSimRound">round 1</p></div>`;
  let J0 = null;
  const r = await GP.simularPartidaAos({mapa: o.mapa, semente: (Date.now() & 0xffffff) || 1, atribA: GP.NIVEIS[o.nivelBot].a, atribB: GP.NIVEIS[o.nivelBot].a,
    timeA: (o.timeA && GP.timeReal(o.timeA)) || undefined, timeB: (o.timeB && GP.timeReal(o.timeB)) || undefined}, J => {
    J0 = J;
    const p = $gp('#gpSimPlacar'), rd = $gp('#gpSimRound');
    if (p) p.textContent = `${nomes.A} ${J.placar.A}–${J.placar.B} ${nomes.B}`;
    if (rd) rd.textContent = 'round ' + J.round.n;
  });
  GP._telaResultado(J0, r, {rotulo: 'Simulação', de_novo: 'Simular de novo', extra: `simulado em ${((performance.now() - t0) / 1000).toFixed(1)} s`});
};
GP.sair = function () {
  GP.S = null;
  GP._raiz().classList.remove('gp-jogando');
  $gp('#gpHud').hidden = true; $gp('#gpFim').hidden = true; $gp('#gpPausa').hidden = true; $gp('#gpEspec').hidden = true;
  const R = $gp('#gpTela').getContext('2d'); R.setTransform(1, 0, 0, 1, 0, 0); R.clearRect(0, 0, 99999, 99999);
  GP.menu();
};
GP.pausar = function (on) {
  const S = GP.S; if (!S || S.J.fim) return;
  S.pausa = on; S.ui.teclas = {}; S.ui.botao = false;
  $gp('#gpPausa').hidden = !on;
  if (on && S.embutido && S.treino) {
    /* treino da semana: dá para encerrar (no retake, o bot termina o round) */
    $gp('#gpPausa').innerHTML = `<div class="gp-fim-in"><h2>Pausa</h2><p class="gp-dim">Treino da semana. Encerrar agora conta o que você fez até aqui.</p><div class="gp-acoes">
      <button class="gp-jogar" id="gpVoltar">Voltar ao treino</button><button class="gp-sec-bt" id="gpEncerrar">Encerrar o treino</button></div></div>`;
    $gp('#gpVoltar').onclick = () => GP.pausar(false);
    $gp('#gpEncerrar').onclick = () => {
      if (S.J.modo === 'partida') { S.botAssumiu = true; S.J.eu.bot = true; }
      else S.J.fim = Object.assign({modo: S.J.modo, desistiu: true}, S.J.modo === 'duelo' ? {venceu: S.J.placar.eu > S.J.placar.eles} : {});
      GP.pausar(false); S.pausa = false; $gp('#gpPausa').hidden = true;
    };
    return;
  }
  if (on && S.embutido) {
    $gp('#gpPausa').innerHTML = `<div class="gp-fim-in"><h2>Pausa</h2><p class="gp-dim">A partida é oficial: o round continua contando.</p><div class="gp-acoes">
      <button class="gp-jogar" id="gpVoltar">Voltar ao jogo</button><button class="gp-sec-bt" id="gpBot">Deixar o bot jogar ${S.ateHist === Infinity ? 'o resto do mapa' : 'este round'}</button></div></div>`;
    $gp('#gpVoltar').onclick = () => GP.pausar(false);
    $gp('#gpBot').onclick = () => { S.botAssumiu = true; S.J.eu.bot = true; GP.pausar(false); };
    return;
  }
  if (on) $gp('#gpPausa').innerHTML = `<div class="gp-fim-in"><h2>Pausa</h2><div class="gp-acoes">
    <button class="gp-jogar" id="gpVoltar">Voltar ao jogo</button><button class="gp-sec-bt" id="gpDesistir">Sair da partida</button></div></div>`;
  if (on) { $gp('#gpVoltar').onclick = () => GP.pausar(false); $gp('#gpDesistir').onclick = GP.sair; }
};

/* ---------- espectador ---------- */
GP._visaoEspectador = function (J) {
  for (const o of J.ents) { o._visivel = o.vivo && !(o.ef && o.ef.invis > J.t && o.time !== (GP.S.foco || {}).time); o._naLinha = o._visivel; }
};
GP._teclaEspectador = function (e) {
  const S = GP.S, J = S.J;
  const vel = {Digit1: 1, Digit2: 2, Digit3: 4}[e.code];
  if (vel) S.vel = vel;
  if (e.code === 'Space' && !e.repeat) S.livre = !S.livre;
  if (e.code === 'Tab' && !e.repeat) {
    const vivos = J.ents.filter(o => o.vivo); if (!vivos.length) return;
    const i = vivos.indexOf(S.foco);
    S.foco = vivos[(i + (e.shiftKey ? vivos.length - 1 : 1)) % vivos.length]; S.livre = false;
  }
};
GP._seguirNoCursor = function () {
  const S = GP.S, J = S.J, R = S.R; if (!S.ui.mouse) return;
  const wx = S.cam.x + (S.ui.mouse.x * R.dpr - R.cv.width / 2) / S.cam.escala, wy = S.cam.y + (S.ui.mouse.y * R.dpr - R.cv.height / 2) / S.cam.escala;
  const o = J.ents.filter(o => o.vivo).sort((a, b) => Math.hypot(a.x - wx, a.y - wy) - Math.hypot(b.x - wx, b.y - wy))[0];
  if (o && Math.hypot(o.x - wx, o.y - wy) < 3) { S.foco = o; S.livre = false; }
};
GP._hudEspectador = function () {
  const S = GP.S, J = S.J, R = J.round, sp = J.spike, nomes = J.nomesTimes || {A: 'A', B: 'B'};
  const resta = Math.max(0, R.ate - J.t), mmss = x => Math.floor(x / 60) + ':' + String(Math.floor(x % 60)).padStart(2, '0');
  const plantada = sp && sp.estado === 'plantada', atk = GP._timeAtk(J);
  const vivos = t => J.ents.filter(o => o.time === t && o.vivo).length;
  const plano = t => J.plano ? (t === atk ? J.plano.nomeAtk : J.plano.nomeDef) : '';
  const lado = t => (t === atk ? 'ataque' : 'defesa');
  $gp('#gpPlacar').innerHTML = `<span class="gp-pl-eu num">${J.placar.A}<i>${escGP(nomes.A)} · ${lado('A')} · ${vivos('A')} vivos</i></span><span class="gp-pl-meio"><b class="num${plantada ? ' gp-spike' : ''}">${plantada ? '◆ ' + Math.ceil(Math.max(0, sp.explode - J.t)) : R.fase === 'compra' ? 'compra ' + Math.ceil(resta) : mmss(resta)}</b><i>round ${R.n} · ${S.vel}× · ${escGP(plano('A'))} × ${escGP(plano('B'))}</i></span><span class="gp-pl-ele num">${J.placar.B}<i>${escGP(nomes.B)} · ${lado('B')} · ${vivos('B')} vivos</i></span>`;
  const linha = e => {
    const arm = e.armas.primaria ? GP.ARMAS[e.armas.primaria.id].nome : GP.ARMAS[e.armas.secundaria.id].nome;
    return `<div class="gp-es-l ${e.vivo ? '' : 'morto'} ${e === S.foco ? 'foco' : ''} ${e.time === 'A' ? 'ta' : 'tb'}" data-id="${e.id}">
      ${GP._rostoAgente(e.agente, 'gp-es-r')}<div class="gp-es-n"><b>${escGP(e.nome)}</b><span>${escGP(arm)}${e.escudo > 0 ? ' · escudo' : ''} · ¤${e.creditos}</span>
      <div class="gp-es-hp"><i style="width:${e.vivo ? Math.max(0, Math.min(100, e.hp)) : 0}%"></i></div></div>
      <div class="gp-es-k num">${e.st.kills}/${e.st.mortes}/${e.st.assist || 0}${J.spike.dono === e.id ? ' ◆' : ''}</div></div>`;
  };
  const el = $gp('#gpEspec');
  el.innerHTML = ['A', 'B'].map(t => `<div class="gp-es-t">${escGP(nomes[t])}</div>` + J.ents.filter(e => e.time === t).map(linha).join('')).join('') +
    `<div class="gp-es-ajuda"><kbd>1</kbd><kbd>2</kbd><kbd>3</kbd> velocidade · <kbd>Tab</kbd> próximo · <kbd>Espaço</kbd> câmera ${S.livre ? 'livre' : 'seguindo'}</div>`;
  if (!el._ligado) { el._ligado = true; el.addEventListener('click', ev => { const d = ev.target.closest('[data-id]'); if (!d || !GP.S) return; const o = GP.S.J.ents.find(x => x.id === d.dataset.id); if (o && o.vivo) { GP.S.foco = o; GP.S.livre = false; } }); }
};

/* ---------- entrada ---------- */
GP.ligar = function () {
  GP._lerOpc();
  try { GP.UI.hub = /[?&]hub=1/.test(location.search); } catch (e) { /* sem endereço */ }
  GP._ouvir();
  GP.menu();
};
GP._ouvir = function () {
  if (GP._ouvindo) return;
  GP._ouvindo = true;
  const cv = $gp('#gpTela');
  window.addEventListener('resize', GP._ajustarTela);
  window.addEventListener('keydown', e => {
    if (!GP.S) return;
    if (e.code === 'Escape') { GP.pausar(!GP.S.pausa); e.preventDefault(); return; }
    if (GP.S.pausa) return;
    /* B abre e fecha a loja na fase de compra */
    if (e.code === 'KeyB' && !e.repeat && !GP.S.J.espectador) { GP.S.lojaFechada = !GP.S.lojaFechada; GP.S.lojaDe = null; GP._loja(); e.preventDefault(); return; }
    GP.S.ui.teclas[e.code] = true;
    if (GP.S.J.espectador) { GP._teclaEspectador(e); return; }
    const c = GP.S.J.eu.cmd;
    if (e.code === 'KeyR') c.recarregar = true;
    if (e.code === 'KeyF' && !e.repeat) c.usar = true;
    const tecla = {KeyC: 'c', KeyQ: 'q', KeyE: 'e', KeyX: 'x'}[e.code];
    if (tecla && !e.repeat) c.hab = tecla;
    if (e.code === 'Digit1') c.trocar = 'primaria';
    if (e.code === 'Digit2') c.trocar = 'secundaria';
    if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ControlLeft', 'ShiftLeft', 'Space', 'Tab'].includes(e.code)) e.preventDefault();
  });
  window.addEventListener('keydown', e => { if (GP.S && GP.S.J.espectador && ['Tab', 'Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault(); });
  window.addEventListener('keyup', e => { if (GP.S) GP.S.ui.teclas[e.code] = false; });
  window.addEventListener('blur', () => { if (GP.S && !GP.S.J.fim) GP.pausar(true); });
  cv.addEventListener('mousemove', e => { if (GP.S) GP.S.ui.mouse = {x: e.clientX, y: e.clientY}; });
  cv.addEventListener('mousedown', e => {
    if (!GP.S || GP.S.pausa) return;
    if (GP.S.J.espectador) { if (e.button === 0) GP._seguirNoCursor(); return; }
    if (e.button === 0) { GP.S.ui.botao = true; GP.S.ui.cliqueNovo = true; }
    if (e.button === 2) GP.S.ui.direito = true;
  });
  window.addEventListener('mouseup', e => { if (!GP.S) return; if (e.button === 0) GP.S.ui.botao = false; if (e.button === 2) GP.S.ui.direito = false; });
  cv.addEventListener('contextmenu', e => e.preventDefault());
  cv.addEventListener('wheel', e => {
    if (!GP.S) return;
    e.preventDefault();
    GP.UI.opc.zoom = Math.max(0.65, Math.min(1.5, (GP.UI.opc.zoom || 1) * (e.deltaY > 0 ? 1.08 : 1 / 1.08)));
    GP._salvarOpc(); GP._ajustarTela();
  }, {passive: false});
  /* no navegador, Ctrl+W fecha a aba: pergunta antes, no meio da partida */
  window.addEventListener('beforeunload', e => { if (GP.S && !GP.S.J.fim && !GP.S.embutido) { e.preventDefault(); e.returnValue = ''; } });
};
/* a página da gameplay se monta sozinha; dentro do manager quem chama é o dia de jogo */
if (typeof document !== 'undefined') document.addEventListener('DOMContentLoaded', () => { if (document.getElementById('gpMenu') && !document.getElementById('gpCamada')) GP.ligar(); });

/* ============================================================
   DENTRO DO VCT MANAGER (modo jogador, dia de jogo)
   A mesma partida que o motor está jogando (M.J) abre por cima do
   manager, presa no seu boneco. Você joga o round (ou o mapa); no fim,
   o boneco volta para a IA e a promessa resolve. Esc pausa; na pausa dá
   para deixar o bot terminar. Morto, o round segue em 3×.
   ============================================================ */
GP._embutir = function () {
  let c = document.getElementById('gpCamada');
  if (!c) {
    c = document.createElement('div'); c.id = 'gpCamada'; c.hidden = true;
    c.innerHTML = `<canvas id="gpTela"></canvas><div id="gpHud" hidden><div id="gpPlacar" class="gp-placar"></div><div id="gpArea" class="gp-area"></div>
      <div id="gpFeed" class="gp-feed"></div><div id="gpVida" class="gp-vida"></div><div id="gpArma" class="gp-arma"></div><div id="gpHab" class="gp-habs"></div>
      <div id="gpFaixa" class="gp-faixa"></div><div id="gpEspec" class="gp-espec" hidden></div></div>
      <div id="gpMenu" class="gp-tela-cheia" hidden></div><div id="gpPausa" class="gp-tela-cheia gp-vidro" hidden></div><div id="gpFim" class="gp-tela-cheia gp-vidro" hidden></div>`;
    document.body.appendChild(c);
    GP._lerOpc();
    GP._ouvir();
  }
  return c;
};
GP._arteCache = {};
/* o: {euMid: id do jogador do manager, ate: 'round' | 'mapa', rotulo} */
GP.jogarNoManager = async function (J, o) {
  const eu = J.ents.find(e => e.mid === o.euMid);
  if (!eu) return {jogou: false};
  const c = GP._embutir();
  if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
  await GP._carregarImagensDoMapa(J.m.nome);
  for (const id of new Set(J.ents.map(e => e.agente))) GP.precarregarAgente(id);
  for (const id of GP.ORDEM_ARMAS) if (GP.temImagem('armas', id)) GP.imagem(GP.manifesto().armas[id].src);
  const cv = $gp('#gpTela');
  const arte = GP._arteCache[J.m.nome] || (GP._arteCache[J.m.nome] = GP.desenharMapa(J.m));
  const R = {cv, g: cv.getContext('2d'), fog: document.createElement('canvas'), dpr: Math.min(2, window.devicePixelRatio || 1), arte};
  R.fg = R.fog.getContext('2d');
  /* o seu boneco passa a ser seu */
  const eraEu = J.eu;
  J.eu = eu; eu.bot = false; eu.cmd.mx = eu.cmd.my = 0; eu.cmd.atirar = false; eu.cmd.ang = eu.ang;
  /* a compra do motor do manager dura um segundo; com você em quadra, abre a
     loja com tempo de verdade (Pronto encerra antes) */
  const compraAntes = J.tempoCompra;
  if (!o.treino && J.modo === 'partida') {
    J.tempoCompra = Math.max(J.tempoCompra || 0, GP.COMPRA_JOGADOR);
    if (J.round && J.round.fase === 'compra') J.round.ate = Math.max(J.round.ate, J.t + GP.COMPRA_JOGADOR);
  }
  return new Promise(ok => {
    GP.S = {J, R, cam: {x: eu.x, y: eu.y, escala: 1}, ui: {mouse: null, teclas: {}, poligono: [[0, 0]], botao: false, direito: false},
      ult: performance.now(), acum: 0, pausa: false, hudEm: 0, eventosVistos: J.eventos.length, feed: [], vel: 1, livre: false,
      embutido: true, treino: o.treino || null, ateHist: o.ate === 'mapa' ? Infinity : J.historico.length + 1, eraEu, euEnt: eu, compraAntes,
      aoFim: () => ok({jogou: true, bot: !!GP.S && GP.S.botAssumiu})};
    c.hidden = false;
    $gp('#gpEspec').hidden = true; $gp('#gpMenu').hidden = true; $gp('#gpFim').hidden = true; $gp('#gpPausa').hidden = true;
    $gp('#gpHud').hidden = false;
    GP._raiz().classList.add('gp-jogando');
    GP._ajustarTela();
    /* situação pronta (retake): começa parado, com a situação na tela */
    if (o.intro) {
      GP.S.pausa = true;
      $gp('#gpPausa').innerHTML = `<div class="gp-fim-in"><div class="gp-eyebrow">${escGP(o.intro.titulo || '')}</div><h2>${escGP(o.intro.texto || '')}</h2><div class="gp-acoes"><button class="gp-jogar" id="gpComecar">Começar</button></div></div>`;
      $gp('#gpPausa').hidden = false;
      $gp('#gpComecar').onclick = () => GP.pausar(false);
    }
    requestAnimationFrame(GP._quadro);
  });
};
GP._encerrarEmbutido = function () {
  const S = GP.S; if (!S) return;
  const J = S.J, eu = S.euEnt;
  eu.bot = true; eu.cmd.atirar = false; eu.cmd.mx = eu.cmd.my = 0; eu.cmd.hab = null;
  if (eu.ia) { eu.ia.caminho = null; eu.ia.lanca = null; }
  J.eu = S.eraEu || J.ents[0];
  if (S.compraAntes != null) J.tempoCompra = S.compraAntes;
  const lj = document.getElementById('gpLoja'); if (lj) lj.hidden = true;
  GP._raiz().classList.remove('gp-jogando');
  const c = document.getElementById('gpCamada'); if (c) c.hidden = true;
  const fim = S.aoFim;
  GP.S = null;
  if (fim) fim();
};

/* ============================================================
   TREINOS DA SEMANA (modo jogador, J3)
   range (alvos), duelo, deathmatch e retake abrem por cima do manager.
   o: {modo, mapa, nome, euMid, funcao, over, atrib (do manager), agente,
       rival:{over, funcao}, aliados:{over}}
   Devolve {resumo da gameplay, eu, eles, venceu, kills, desistiu}.
   ============================================================ */
GP.treinarNoManager = async function (o) {
  const c = GP._embutir();
  if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
  await GP._carregarImagensDoMapa(o.mapa);
  for (const id of GP.ORDEM_ARMAS) if (GP.temImagem('armas', id)) GP.imagem(GP.manifesto().armas[id].src);
  const semente = (Date.now() & 0xffffff) || 1;
  if (o.modo === 'retake') return GP._retakeNoManager(o, semente);
  const atribEu = GP.atribDoManager(o.atrib);
  const rv = o.rival || {over: 70, funcao: 'Duelista'};
  const atribBot = GP.atribDoManager(GP.atributosDe('rival' + semente, rv.funcao || 'Duelista', rv.over || 70));
  const ags = Object.keys(GP.AGENTES), sorteia = i => ags[(semente + i * 7) % ags.length];
  const modo = o.modo === 'range' ? 'alvos' : o.modo;
  const J = GP.montarDuelo({mapa: o.mapa, modo, arma: 'vandal', armaBot: 'vandal', atribEu, atribBot, spawns: 'rapido', rounds: 5,
    semente, agenteEu: o.agente, agentesBot: [0, 1, 2, 3, 4].map(sorteia), nome: o.nome || 'Você',
    nomesBot: modo === 'duelo' ? ['Rival'] : modo === 'dm' ? ['Bot 1', 'Bot 2', 'Bot 3', 'Bot 4', 'Bot 5'] : ['Alvo 1', 'Alvo 2', 'Alvo 3', 'Alvo 4'],
    agressivo: 0.5, escudo: modo === 'dm' ? 'leve' : undefined});
  for (const id of new Set(J.ents.map(e => e.agente).filter(Boolean))) GP.precarregarAgente(id);
  const cv = $gp('#gpTela');
  const arte = GP._arteCache[J.m.nome] || (GP._arteCache[J.m.nome] = GP.desenharMapa(J.m));
  const R = {cv, g: cv.getContext('2d'), fog: document.createElement('canvas'), dpr: Math.min(2, window.devicePixelRatio || 1), arte};
  R.fg = R.fog.getContext('2d');
  return new Promise(ok => {
    GP.S = {J, R, cam: {x: J.eu.x, y: J.eu.y, escala: 1}, ui: {mouse: null, teclas: {}, poligono: [[0, 0]], botao: false, direito: false},
      ult: performance.now(), acum: 0, pausa: false, hudEm: 0, eventosVistos: 0, feed: [], vel: 1, livre: false,
      embutido: true, treino: o.modo, ateHist: Infinity, euEnt: J.eu,
      aoFim: () => ok(Object.assign(GP.resumo(J), {eu: J.placar.eu, eles: J.placar.eles, venceu: !!(J.fim && J.fim.venceu), desistiu: !!(J.fim && J.fim.desistiu)}))};
    c.hidden = false;
    $gp('#gpEspec').hidden = true; $gp('#gpMenu').hidden = true; $gp('#gpFim').hidden = true; $gp('#gpPausa').hidden = true;
    $gp('#gpHud').hidden = false;
    GP._raiz().classList.add('gp-jogando');
    GP._ajustarTela();
    requestAnimationFrame(GP._quadro);
  });
};
/* retake: uma partida 5v5 corre com bots até a spike ser plantada com você
   vivo na defesa; aí o boneco é seu até o fim do round */
GP._retakeNoManager = async function (o, semente) {
  const jog = (pref, n, ov, fun) => Array.from({length: n}, (_, i) => {
    const f = fun[i % fun.length], nome = pref + ' ' + (i + 1);
    return {nome, funcao: f, over: ov, at: null, agentes: []};
  });
  const funcoes = ['Iniciador', 'Controlador', 'Sentinela', 'Duelista'];
  const aliados = jog('Aliado', 4, (o.aliados && o.aliados.over) || o.over || 70, funcoes)
    .map(j => Object.assign(j, {at: GP._paraManager(GP.atributosDe(j.nome + semente, j.funcao, j.over))}));
  const rivais = jog('Rival', 5, (o.rival && o.rival.over) || 70, ['Duelista', ...funcoes])
    .map(j => Object.assign(j, {at: GP._paraManager(GP.atributosDe(j.nome + semente, j.funcao, j.over))}));
  const tA = {nome: 'Seu time', sigla: 'VOCÊ', jogadores: [{id: o.euMid, nome: o.nome || 'Você', funcao: o.funcao || 'Duelista', over: o.over || 70, at: o.atrib, agentes: o.agente ? [o.agente] : []}, ...aliados]};
  const tB = {nome: 'Rivais', sigla: 'RIV', jogadores: rivais};
  const J = GP.montarPartida({mapa: o.mapa, jogador: false, tempoCompra: 1, semente, timeA: tA, timeB: tB,
    agentesA: [o.agente || null, null, null, null, null], agentesB: [null, null, null, null, null], primeiroAtk: 'B'});
  const eu = J.ents.find(e => e.mid === o.euMid) || J.ents[0];
  if (!eu.mid) eu.mid = o.euMid;
  /* corre até a situação: spike plantada, você vivo na defesa, atacante vivo */
  let guarda = 0, achou = false;
  while (!J.fim && J.historico.length < 8 && guarda++ < 60 * 60 * 12) {
    GP.passo(J, 1 / 60);
    const sp = J.spike;
    if (sp && sp.estado === 'plantada' && eu.vivo && J.lados[eu.time] === 'def') {
      /* retake jogável: no máximo um a menos (depois do quinto round, vale qualquer um) */
      const nos = J.ents.filter(x => x.vivo && x.time === eu.time).length, eles = J.ents.filter(x => x.vivo && x.time !== eu.time).length;
      if (eles && (nos >= eles - 1 || J.historico.length >= 5)) { achou = true; break; }
    }
  }
  const k0 = eu.st.kills, h0 = J.historico.length;
  const sp = J.spike, vivos = t => J.ents.filter(x => x.vivo && x.time === t).length, eles = eu.time === 'A' ? 'B' : 'A';
  const intro = achou ? {titulo: 'Retake · ' + GP.NOME_MAPA[J.m.nome], texto: `Spike plantada no ${String(sp.letra || '').toUpperCase()} · ${vivos(eu.time)} contra ${vivos(eles)} · ${Math.ceil(Math.max(0, sp.explode - J.t))} s`}
    : {titulo: 'Retake · ' + GP.NOME_MAPA[J.m.nome], texto: 'Sem plant nos rounds simulados: jogue a defesa deste round'};
  const r = await GP.jogarNoManager(J, {euMid: eu.mid, ate: 'round', treino: 'retake', intro});
  const h = J.historico[h0];
  return Object.assign(GP.resumo(J), {kills: eu.st.kills - k0, venceu: !!(h && h.vencedor === eu.time), situacao: achou, bot: r && r.bot});
};
GP._paraManager = at => ({mira: at.mira, reflexo: at.reflexo, mov: at.mov, util: at.util, visao: at.visao, clutch: at.clutch, consist: at.consist, lider: at.lider});
