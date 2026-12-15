#!/usr/bin/env node
/* Prints das telas principais nos três modos, para conferir o visual
   (Liquid VCT). Precisa do Playwright com Chromium instalado.
   Uso: node tools/visual.mjs pasta-de-saida [treinador,jogador,dono,menu]
   Gera PNGs 1440×900 e um relatorio.txt com erros de página e os textos
   com contraste abaixo de 4,5:1 (texto sobre o fundo calculado por amostra
   do próprio print). */
import {createRequire} from 'node:module';
import {mkdirSync, writeFileSync} from 'node:fs';
import {resolve, dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
const require = createRequire(import.meta.url);
let pw; try { pw = require('playwright'); } catch (e) { pw = require('/opt/npm-tools/node_modules/playwright'); }
const raiz = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const saida = resolve(process.argv[2] || '/tmp/visual');
const quais = (process.argv[3] || 'menu,treinador,jogador,dono').split(',');
mkdirSync(saida, {recursive: true});
const rel = [];

const TELAS = {
  treinador: ['inicio', 'elenco', 'mercado', 'calendario', 'preparacao', 'financas', 'comp', 'stats', 'vestiario', 'estrutura', 'copa', 'historia', 'base', 'config'],
  jogador: ['inicio', 'perfil', 'semana', 'contrato', 'financas', 'midia'],
  dono: ['inicio', 'financas', 'elenco'],
};

const b = await pw.chromium.launch();
async function pagina() {
  const p = await b.newPage({viewport: {width: 1440, height: 900}});
  p._erros = [];
  p.on('pageerror', e => p._erros.push(String(e).slice(0, 200)));
  await p.goto('file://' + raiz + '/index.html');
  await p.waitForTimeout(1500);
  await p.evaluate(() => { try { Prefs.set('dicas', false); Prefs.set('aoVivo', false); } catch (e) {} });
  return p;
}
async function foto(p, nome) {
  await p.waitForTimeout(700);
  await p.screenshot({path: `${saida}/${nome}.png`});
  if (p._erros.length) rel.push(`${nome}: ERROS ${p._erros.splice(0).join(' | ')}`);
  /* contraste: cada elemento folha com texto visível, cor do texto contra a
     cor de fundo efetiva (primeiro ancestral com fundo opaco o bastante) */
  const ruins = await p.evaluate(() => {
    const lum = c => { const v = c.map(x => { x /= 255; return x <= .03928 ? x / 12.92 : Math.pow((x + .055) / 1.055, 2.4); }); return .2126 * v[0] + .7152 * v[1] + .0722 * v[2]; };
    const rgba = s => { const m = s.match(/[\d.]+/g); return m ? m.map(Number) : [0, 0, 0, 0]; };
    const fundo = el => {
      const camadas = [];
      for (let e = el; e; e = e.parentElement) {
        const cs = getComputedStyle(e);
        /* degradê ou imagem atrás do texto: a conta não vale, pula */
        if (cs.backgroundImage !== 'none') return null;
        const c = rgba(cs.backgroundColor);
        if (c.length === 4 ? c[3] > 0 : true) camadas.push(c);
        if ((c.length === 3 || c[3] >= .95)) break;
      }
      let r = [11, 18, 24];
      for (const c of camadas.reverse()) { const a = c.length === 4 ? c[3] : 1; r = r.map((v, i) => v * (1 - a) + c[i] * a); }
      return r;
    };
    const out = [];
    for (const el of document.querySelectorAll('#view *, #top *, #side *, .ovl *')) {
      if (el.children.length || !el.textContent.trim()) continue;
      const cs = getComputedStyle(el); if (cs.visibility === 'hidden' || cs.display === 'none' || +cs.opacity < .5) continue;
      const r = el.getBoundingClientRect(); if (!r.width || r.bottom < 0 || r.top > innerHeight) continue;
      const t = rgba(cs.color); const f = fundo(el); if (!f) continue;
      const a = t.length === 4 ? t[3] : 1; const tc = t.slice(0, 3).map((v, i) => v * a + f[i] * (1 - a));
      const L1 = lum(tc), L2 = lum(f); const ct = (Math.max(L1, L2) + .05) / (Math.min(L1, L2) + .05);
      const grande = parseFloat(cs.fontSize) >= 18 || (parseFloat(cs.fontSize) >= 14 && +cs.fontWeight >= 700);
      if (ct < (grande ? 3 : 4.5)) out.push(`${ct.toFixed(2)} «${el.textContent.trim().slice(0, 30)}» ${el.className || el.tagName}`);
    }
    return out.slice(0, 25);
  });
  if (ruins.length) rel.push(`${nome}: contraste baixo (${ruins.length})\n    ` + ruins.join('\n    '));
}
async function carreira(papel) {
  const p = await pagina();
  await p.evaluate(async () => { await novaCarreira(20260828); });
  await p.waitForTimeout(1200);
  if (papel !== 'treinador') { await p.click(`[data-papel="${papel}"]`); await p.waitForTimeout(900); }
  await foto(p, `${papel}-00-criacao`);
  await p.fill('#njNome', 'Teste').catch(() => {});
  await p.click('button.nj-assumir[data-pick]').catch(() => {});
  await p.waitForTimeout(2500);
  await p.evaluate(() => { document.querySelector('#modal').innerHTML = ''; for (let i = 0; i < 9; i++) avancarDia(); document.querySelector('#modal').innerHTML = ''; });
  let i = 1;
  for (const t of TELAS[papel]) {
    await p.evaluate(t => { document.querySelector('#modal').innerHTML = ''; irPara(t); }, t);
    await foto(p, `${papel}-${String(i++).padStart(2, '0')}-${t}`);
  }
  if (papel === 'treinador') {
    await p.evaluate(() => { irPara('elenco'); const t = G.times[G.meuTime]; modalJogador(t.elenco[0]); });
    await foto(p, 'treinador-90-modal');
    await p.evaluate(() => { document.querySelector('#modal').innerHTML = ''; flash('Semana fechada · aviso de teste'); });
    await p.waitForTimeout(200); await foto(p, 'treinador-91-aviso');
  }
  await p.close();
}
if (quais.includes('menu')) { const p = await pagina(); await foto(p, 'menu-00-inicio'); await p.close(); }
for (const papel of ['treinador', 'jogador', 'dono']) if (quais.includes(papel)) await carreira(papel);
await b.close();
writeFileSync(saida + '/relatorio.txt', rel.join('\n') + '\n');
console.log(rel.length ? rel.join('\n').slice(0, 3000) : 'sem erros nem contraste baixo');
