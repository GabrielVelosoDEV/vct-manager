/* ============================================================
   GAMEPLAY · OS AGENTES E AS IMAGENS DELES
   Lista dos agentes com o papel de cada um, e o carregador das
   imagens que já chegaram (data/gameplay/imagens.js, gerado por
   tools/gameplay-imagens.py). Sem imagem, o jogo desenha o boneco
   simples de sempre — nada quebra se faltar arquivo.
   ============================================================ */
var GP = (typeof GP !== 'undefined' && GP) || {};

GP.PAPEIS = {duelista: 'Duelista', iniciador: 'Iniciador', controlador: 'Controlador', sentinela: 'Sentinela'};
GP.AGENTES = {};
[
  ['duelista', 'jett:Jett phoenix:Phoenix reyna:Reyna raze:Raze yoru:Yoru neon:Neon iso:Iso waylay:Waylay'],
  ['iniciador', 'sova:Sova breach:Breach skye:Skye kayo:KAY/O fade:Fade gekko:Gekko tejo:Tejo'],
  ['controlador', 'brimstone:Brimstone viper:Viper omen:Omen astra:Astra harbor:Harbor clove:Clove miks:Miks'],
  ['sentinela', 'sage:Sage cypher:Cypher killjoy:Killjoy chamber:Chamber deadlock:Deadlock vyse:Vyse veto:Veto'],
].forEach(([papel, lista]) => lista.split(' ').forEach(par => {
  const [id, nome] = par.split(':');
  GP.AGENTES[id] = {id, nome, papel};
}));

/* ---------- imagens ---------- */
GP.IMG = {cache: {}, tintas: {}};
/* Modo pixel (piloto da arte pixel, tools/pixelar.py): ?pixel=1 no endereço
   liga, ?pixel=0 desliga, e fica lembrado. Desligado, nada muda. */
GP.ARTE_PIXEL = (function () {
  try {
    const m = /[?&]pixel=([01])/.exec(location.search);
    if (m) localStorage.setItem('vct-arte-pixel', m[1]);
    return localStorage.getItem('vct-arte-pixel') === '1';
  } catch (e) { return false; }
})();
GP.ligarPixel = function (sim) {
  GP.ARTE_PIXEL = !!sim;
  try { localStorage.setItem('vct-arte-pixel', sim ? '1' : '0'); } catch (e) { /* sem armazenamento */ }
};
GP.pixel = () => (GP.ARTE_PIXEL && typeof IMAGENS_PIXEL !== 'undefined' ? IMAGENS_PIXEL : null);
GP.manifesto = () => (typeof IMAGENS_GAMEPLAY !== 'undefined' ? IMAGENS_GAMEPLAY : {agentes: {}, armas: {}, efeitos: {}, objetos: {}, texturas: {}});
/* a <img> de um arquivo (criada na primeira vez); null enquanto não carregou */
GP.imagem = function (src) {
  if (!src || typeof Image === 'undefined') return null;
  const px = GP.pixel();
  if (px && px.trocas[src]) src = px.trocas[src];
  let im = GP.IMG.cache[src];
  if (!im) { im = GP.IMG.cache[src] = new Image(); im.src = src; }
  return im.complete && im.naturalWidth ? im : null;
};
GP.temImagem = (grupo, id, peca) => {
  const g = GP.manifesto()[grupo] || {};
  return peca ? !!(g[id] && g[id][peca]) : !!g[id];
};
GP.agenteImg = (id, peca) => {
  const px = GP.pixel(), p = px && px.agentes[id];
  if (p && p[peca]) return p[peca];
  return ((GP.manifesto().agentes || {})[id] || {})[peca] || null;
};
/* pré-carrega tudo de um agente (para não piscar no primeiro quadro) */
GP.precarregarAgente = function (id) {
  const a = (GP.manifesto().agentes || {})[id]; if (!a) return;
  for (const k in a) GP.imagem(a[k].src);
};
GP.quadrosDePasso = function (id) {
  let n = 2;
  while (n < 8 && GP.agenteImg(id, 'passo' + (n + 1))) n++;
  return n;
};
/* qual quadro mostrar agora (não muda o estado: só lê) */
GP.quadroDoAgente = function (o, t) {
  if (!o.vivo) return 'caido';
  if (t - o.ultimoTiro < 0.12) return 'tiro';
  const vel = Math.hypot(o.vx, o.vy);
  if (vel < 0.6) return 'parado';
  /* caminhada com quantos quadros o agente tiver (passo1, passo2, ... passo8):
     o ciclo inteiro dura o mesmo, cada quadro fica menos tempo na tela */
  const n = GP.quadrosDePasso(o.agente);
  const ciclo = 0.42 * (GP.VEL.corre / Math.max(1.5, vel));
  return 'passo' + (1 + Math.floor((t % ciclo) / ciclo * n) % n);
};
/* O boneco é desenhado em pé (vista de cima inclinada), não girado: altura
   do quadro parado = BONECO_ALTURA_M. O corpo de verdade (o círculo que leva
   tiro) fica na altura do peito; os pés ficam PES_M abaixo dele. */
GP.BONECO_ALTURA_M = 2.3;
GP.BONECO_PES_M = 0.95;
