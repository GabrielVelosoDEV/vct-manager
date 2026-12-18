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
GP.anim = () => (typeof IMAGENS_ANIM !== 'undefined' ? IMAGENS_ANIM : null);
GP.agenteImg = (id, peca) => {
  const px = GP.pixel(), p = px && px.agentes[id];
  if (p && p[peca]) return p[peca];
  const an = GP.anim(), a = an && an.agentes[id];
  if (a && a[peca] && !px) return a[peca];
  return ((GP.manifesto().agentes || {})[id] || {})[peca] || null;
};
/* quantos quadros numerados (base1, base2...) o agente tem; 0 se nenhum */
GP._nQuadros = {};
GP.quadrosDe = function (id, base) {
  const ch = id + '|' + base + '|' + (GP.ARTE_PIXEL ? 1 : 0);
  if (GP._nQuadros[ch] != null) return GP._nQuadros[ch];
  let n = 0;
  while (n < 16 && GP.agenteImg(id, base + (n + 1))) n++;
  return (GP._nQuadros[ch] = n);
};
/* pré-carrega tudo de um agente (para não piscar no primeiro quadro) */
GP.precarregarAgente = function (id) {
  const a = (GP.manifesto().agentes || {})[id]; if (!a) return;
  for (const k in a) GP.imagem(a[k].src);
};
GP.quadrosDePasso = function (id) {
  return Math.max(2, Math.min(8, GP.quadrosDe(id, 'passo')));
};
/* qual quadro mostrar agora (não muda o estado: só lê) */
GP.quadroDoAgente = function (o, t) {
  const id = o.agente;
  if (!o.vivo) {
    /* morte: a queda toca uma vez (12 quadros por segundo) e fica no último */
    const n = GP.quadrosDe(id, 'morte');
    if (!n) return 'caido';
    return 'morte' + Math.min(n, 1 + Math.floor(Math.max(0, t - (o._morreuEm || t)) * 12));
  }
  const ef = o.ef || {};
  if (ef.dash && t < ef.dash.ate) {
    const n = GP.quadrosDe(id, 'arrancada');
    if (n) { const t0 = ef.dash.t0 || ef.dash.ate - 0.25; return 'arrancada' + Math.min(n, 1 + Math.floor((t - t0) / Math.max(0.05, ef.dash.ate - t0) * n)); }
  }
  if (o._habEm != null && t - o._habEm < 0.45) {
    const n = GP.quadrosDe(id, 'habilidade');
    if (n) return 'habilidade' + Math.min(n, 1 + Math.floor((t - o._habEm) / 0.45 * n));
  }
  if (t - o.ultimoTiro < 0.12) {
    const n = GP.quadrosDe(id, 'tiro');
    return n ? 'tiro' + (1 + Math.floor(t * 18) % n) : 'tiro';
  }
  const vel = Math.hypot(o.vx, o.vy);
  if (vel < 0.6) {
    /* parado: respiração lenta; cada boneco num ponto do ciclo */
    const n = GP.quadrosDe(id, 'parado');
    if (!n) return 'parado';
    const fase = ((o.id || '').length * 7 + (o.id || '').charCodeAt(0) || 0) % n;
    return 'parado' + (1 + (Math.floor(t * 6) + fase) % n);
  }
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
