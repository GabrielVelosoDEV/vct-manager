#!/usr/bin/env node
/* Gera o bloco RAIOS AUTOMÁTICOS de src/ui/liquid.css.
   styles.css tem centenas de caixas desenhadas com canto reto (borda ou
   fundo + espaçamento). Em vez de reescrever cada regra, este script acha
   essas caixas e manda, no fim de liquid.css, um border-radius proporcional
   ao espaçamento de cada uma, e tira os cortes diagonais (clip-path com
   canto chanfrado). Formas de verdade (estrela, gráfico em degraus) ficam.
   Uso: node tools/liquid-raios.mjs   (rode de novo depois de mexer em styles.css) */
import {readFileSync, writeFileSync} from 'node:fs';
import {resolve, dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
const raiz = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const css = readFileSync(resolve(raiz, 'src/ui/styles.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const ARQ = resolve(raiz, 'src/ui/liquid.css');

/* regras no nível de cima e dentro de @media (pula @keyframes e @font-face) */
const regras = [];
(function ler(txt) {
  let i = 0;
  while (i < txt.length) {
    const a = txt.indexOf('{', i); if (a < 0) break;
    const cab = txt.slice(i, a).trim();
    let n = 1, j = a + 1;
    while (j < txt.length && n) { if (txt[j] === '{') n++; else if (txt[j] === '}') n--; j++; }
    const corpo = txt.slice(a + 1, j - 1);
    if (cab.startsWith('@media') || cab.startsWith('@supports')) ler(corpo);
    else if (!cab.startsWith('@')) regras.push({sel: cab.replace(/\s+/g, ' '), corpo});
    i = j;
  }
})(css);

/* o que liquid.css já trata à mão, ou que não pode arredondar */
const FORA = /(^|[\s>+~,(])(html|body|main|table|thead|tbody|tr|td|th|img|svg|canvas|video|iframe|em|input|select|textarea|option|hr|path|circle|text)(?=$|[\s.:#\[>+~,)])|#side|#top|#app|#view|#modal|#toast|#shellMenu|\.ovl\b|\.box\b|^\.card\b|^\.kpi\b|^\.btn\b|^\.tabs\b|\.toast\b|\.chip\b|^\.tag\b|^\.pill\b|^\.badge\b|\.bar\b|\.vb\b|\.carta|\.foto-j|\.logo-t|\.escudo|::?(before|after)|:hover|:focus|:active|:disabled|:checked|:nth|\.on\b|\.sel\b|\.ativo\b|\.feito\b/;
const FORMAS = /polygon\(([^)]*)\)/;

const porRaio = {}, semCorte = new Set();
let total = 0;
for (const r of regras) {
  const c = r.corpo;
  /* canto quase reto (até 4 px) conta como reto: entra na escala nova */
  const raioAntes = (c.match(/(^|;)\s*border-radius\s*:\s*([^;]+)/) || [])[2];
  const quaseReto = !raioAntes || /^\s*[0-4](\.\d+)?(px)?\s*$/.test(raioAntes);
  const temCaixa = /(^|;)\s*(border|border-color|border-top|border-bottom|background|background-color|background-image)\s*:/.test(c) && quaseReto;
  const corte = c.match(FORMAS);
  for (const s0 of r.sel.split(',')) {
    const s = s0.trim();
    if (!s || FORA.test(s)) continue;
    /* <i>, <u>, <b> soltos costumam ser barra ou preenchimento: só entram se forem caixa de verdade (borda ou espaçamento) */
    if (/(^|[\s>])(i|u|b)$/.test(s) && !/(^|;)\s*(border|padding)\s*:/.test(c)) continue;
    if (corte) {
      const pts = corte[1].split(',').length;
      /* chanfro de canto: 5 ou 6 pontos com porcentagens/calc; estrela e degraus têm muitos */
      if (pts <= 6 && !/@keyframes/.test(s)) semCorte.add(s);
    }
    if (!temCaixa) continue;
    /* tamanho da caixa pelo espaçamento interno */
    const pad = c.match(/(^|;)\s*padding\s*:\s*([^;]+)/);
    const vals = pad ? (pad[2].match(/[\d.]+(?=px)/g) || []).map(Number) : [];
    const p = vals.length ? Math.max(...vals) : null;
    const altura = (c.match(/(^|;)\s*height\s*:\s*([\d.]+)px/) || [])[2];
    if (altura && +altura <= 8) continue;              /* trilhas finas: barras */
    const raio = p == null ? 'var(--r-s)' : p <= 4 ? 'var(--r-xs)' : p <= 9 ? 'var(--r-s)' : p <= 15 ? 'var(--r-m)' : 'var(--r-l)';
    (porRaio[raio] = porRaio[raio] || new Set()).add(s);
    total++;
  }
}
/* títulos que eram Bebas Neue: o espaçamento largo era da fonte condensada.
   Na Inter ele vira quase zero (rótulo em maiúsculas fica com um pouco) */
const espaco = {apertado: new Set(), rotulo: new Set()};
for (const r of regras) {
  if (!/VCT Display/.test(r.corpo) || !/letter-spacing/.test(r.corpo)) continue;
  const caps = /text-transform\s*:\s*uppercase/.test(r.corpo);
  for (const s0 of r.sel.split(',')) { const s = s0.trim(); if (s && !/::?(before|after)/.test(s)) espaco[caps ? 'rotulo' : 'apertado'].add(s); }
}
let out = '';
for (const [raio, sels] of Object.entries(porRaio)) out += [...sels].join(',\n') + `{border-radius:${raio}}\n`;
if (semCorte.size) out += [...semCorte].join(',\n') + '{clip-path:none}\n';
if (espaco.apertado.size) out += [...espaco.apertado].join(',\n') + '{letter-spacing:-.005em}\n';
if (espaco.rotulo.size) out += [...espaco.rotulo].join(',\n') + '{letter-spacing:.05em}\n';
const atual = readFileSync(ARQ, 'utf8');
const novo = atual.replace(/\/\* @liquid-raios-inicio \*\/[\s\S]*\/\* @liquid-raios-fim \*\//,
  `/* @liquid-raios-inicio */\n${out}/* @liquid-raios-fim */`);
writeFileSync(ARQ, novo);
console.log(`liquid.css: ${total} caixas arredondadas, ${semCorte.size} cortes diagonais tirados`);
