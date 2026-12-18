/* Vida no mapa — só enfeite, desenhado no código, sem mexer no jogo.
   Lê o que aconteceu (tiros, acertos, mortes, explosões, passos) e deixa
   rastro na cena: faíscas e poeira no impacto, buraco de bala na parede,
   cápsulas no chão, poeira dos passos, marca de queimado, tremor na tela,
   boneco piscando ao levar tiro. Nada disso entra na simulação: é guardado
   à parte e zera a cada round. */
(function () {
  const C = GP.CENA = {J: null, round: -1, t: 0, parts: [], marcas: [], capsulas: [], tremor: 0, tremorT: 0, levou: {}, passo: {}};
  const MAX_P = 500, MAX_M = 260, MAX_C = 160;
  const r = Math.random;

  function zerar(J) {
    C.J = J; C.round = J.round; C.parts.length = 0; C.marcas.length = 0; C.capsulas.length = 0;
    C.levou = {}; C.passo = {}; C.tremor = 0;
  }
  const visivel = (J, id) => { const eu = J.eu; if (id === eu.id) return true; const o = J.ents.find(e => e.id === id); return !!(o && o._visivel); };
  function part(p) { if (C.parts.length < MAX_P) C.parts.push(p); }
  function tremer(forca) { C.tremor = Math.min(1, Math.max(C.tremor, forca)); }

  /* ---------- o que aconteceu desde o último quadro ---------- */
  function ler(J) {
    if (C.J !== J || C.round !== J.round || J.t < C.t - 0.5) zerar(J);
    const t = J.t, eu = J.eu;
    for (const tr of J.tiros) {
      if (tr._cena) continue; tr._cena = 1;
      if (!visivel(J, tr.dono)) continue;
      const dx = tr.x1 - tr.x0, dy = tr.y1 - tr.y0, L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L;
      /* clarão que ilumina em volta de quem atira */
      part({k: 'luz', x: tr.x0, y: tr.y0, t, dur: 0.07, r: 2.2});
      /* cápsula voando para o lado (direita da arma) e quicando no chão */
      if (!tr.hab && C.capsulas.length < MAX_C) {
        const lado = 2.2 + r() * 1.4;
        C.capsulas.push({x: tr.x0 - ux * 0.2, y: tr.y0 - uy * 0.2, vx: -uy * lado - ux * 0.6, vy: ux * lado - uy * 0.6, z: 0.5, vz: 2 + r() * 1.5, rot: r() * 6, vr: 20 * (r() - 0.5), t});
      }
      if (tr.dono === eu.id && !tr.hab) tremer(0.18);
      if (!tr.acertou) {
        /* impacto na parede: faíscas voltando, poeira e um buraco que fica */
        for (let i = 0; i < 6; i++) {
          const a = Math.atan2(-uy, -ux) + (r() - 0.5) * 2.2, v = 3 + r() * 6;
          part({k: 'faisca', x: tr.x1, y: tr.y1, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t, dur: 0.12 + r() * 0.16});
        }
        for (let i = 0; i < 3; i++) part({k: 'poeira', x: tr.x1 - ux * 0.1, y: tr.y1 - uy * 0.1, vx: -ux * (0.6 + r()) + (r() - 0.5), vy: -uy * (0.6 + r()) + (r() - 0.5), t, dur: 0.6 + r() * 0.5, r: 0.18 + r() * 0.15, cor: '200,190,170'});
        if (C.marcas.length >= MAX_M) C.marcas.shift();
        C.marcas.push({k: 'bala', x: tr.x1 - ux * 0.04, y: tr.y1 - uy * 0.04, a: r() * 6, t});
      }
    }
    for (const m of J.marcas) {
      if (m._cena || m.tipo !== 'acerto') continue; m._cena = 1;
      C.levou[m.em] = t;
      if (!visivel(J, m.em) && !visivel(J, m.de)) continue;
      /* acerto: estalo de faíscas brancas/vermelhas, mais forte na cabeça */
      const n = m.parte === 0 ? 10 : 6;
      for (let i = 0; i < n; i++) {
        const a = r() * 6.283, v = 2 + r() * (m.parte === 0 ? 7 : 4);
        part({k: 'faisca', x: m.x, y: m.y - 0.9, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t, dur: 0.1 + r() * 0.15, cor: m.parte === 0 ? '255,220,120' : '255,120,110'});
      }
      if (m.em === eu.id) tremer(0.35);
    }
    for (const ev of J.eventos) {
      if (ev._cena || ev.tipo !== 'morte') continue; ev._cena = 1;
      const o = J.ents.find(e => e.id === ev.em); if (!o) continue;
      /* poeira quando o corpo cai */
      for (let i = 0; i < 8; i++) {
        const a = r() * 6.283, v = 0.6 + r() * 1.2;
        part({k: 'poeira', x: o.x + (r() - 0.5) * 0.6, y: o.y + 0.2, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.5, t: t + 0.3, dur: 0.7 + r() * 0.4, r: 0.25 + r() * 0.2, cor: '185,175,160'});
      }
    }
    const H = J.hab;
    if (H && H.fx) for (const f of H.fx) {
      if (f._cena) continue; f._cena = 1;
      const expl = f.tipo === 'explosao' || f.ag === 'raze';
      if (!expl) continue;
      /* marca de queimado no chão e tremor perto */
      if (C.marcas.length >= MAX_M) C.marcas.shift();
      C.marcas.push({k: 'queimado', x: f.x, y: f.y, r: (f.r || 1.5) * 0.8, a: r() * 6, t});
      const d = Math.hypot(f.x - eu.x, f.y - eu.y);
      if (d < 14) tremer(0.8 * (1 - d / 14) + 0.15);
    }
    /* passos: poeira nos pés de quem corre, alternando os lados */
    for (const o of J.ents) {
      if (!o.vivo || !(o === eu || o._visivel)) continue;
      const v = Math.hypot(o.vx || 0, o.vy || 0);
      const dash = o.ef && o.ef.dash && t < o.ef.dash.ate;
      if (v < 3.2 && !dash) { C.passo[o.id] = null; continue; }
      const ult = C.passo[o.id];
      const cada = dash ? 0.04 : 0.3;
      if (ult != null && t - ult < cada) continue;
      C.passo[o.id] = t;
      const lado = (Math.floor(t / 0.3) % 2 ? 1 : -1) * 0.18, nx = -(o.vy || 0) / (v || 1), ny = (o.vx || 0) / (v || 1);
      part({k: 'poeira', x: o.x + nx * lado, y: o.y + 0.25 + ny * lado, vx: -(o.vx || 0) * 0.08 + (r() - 0.5) * 0.4, vy: -(o.vy || 0) * 0.08 - 0.15, t, dur: dash ? 0.45 : 0.55, r: dash ? 0.32 : 0.2, cor: '205,195,175', a0: dash ? 0.45 : 0.3});
    }
    C.t = t;
  }

  /* ---------- chão: buracos, queimados, cápsulas ---------- */
  function chao(g, J) {
    ler(J);
    const t = J.t, dt = Math.min(0.05, Math.max(0, t - (C.tc || t))); C.tc = t;
    for (const m of C.marcas) {
      if (m.k === 'queimado') {
        const gr = g.createRadialGradient(m.x, m.y, 0, m.x, m.y, m.r);
        gr.addColorStop(0, 'rgba(20,14,10,.55)'); gr.addColorStop(0.6, 'rgba(30,22,16,.3)'); gr.addColorStop(1, 'rgba(30,22,16,0)');
        g.fillStyle = gr; g.beginPath(); g.arc(m.x, m.y, m.r, 0, 6.283); g.fill();
      } else {
        /* buraco escuro, borda lascada clara e três rachaduras curtas */
        g.strokeStyle = 'rgba(240,230,210,.45)'; g.lineWidth = 0.035; g.beginPath(); g.arc(m.x, m.y, 0.14, m.a, m.a + 4.2); g.stroke();
        g.fillStyle = 'rgba(18,14,12,.85)'; g.beginPath(); g.arc(m.x, m.y, 0.1, 0, 6.283); g.fill();
        g.strokeStyle = 'rgba(18,14,12,.55)'; g.lineWidth = 0.025; g.beginPath();
        for (let i = 0; i < 3; i++) { const an = m.a + i * 2.1, L = 0.2 + 0.06 * i; g.moveTo(m.x + Math.cos(an) * 0.1, m.y + Math.sin(an) * 0.1); g.lineTo(m.x + Math.cos(an + 0.3) * L, m.y + Math.sin(an + 0.3) * L); }
        g.stroke();
      }
    }
    for (const c of C.capsulas) {
      /* física simples: voa, cai, quica duas vezes e para */
      if (c.vz !== 0 || c.z > 0) {
        c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt; c.vz -= 14 * dt; c.rot += c.vr * dt;
        if (c.z <= 0) { c.z = 0; if (Math.abs(c.vz) > 1.2) { c.vz = -c.vz * 0.35; c.vx *= 0.5; c.vy *= 0.5; c.vr *= 0.5; } else { c.vz = 0; c.vx = c.vy = 0; } }
      }
      const idade = t - c.t, a = idade > 6 ? Math.max(0, 1 - (idade - 6) / 2) : 1;
      if (a <= 0) continue;
      g.save(); g.translate(c.x, c.y - c.z * 0.5); g.rotate(c.rot); g.globalAlpha = a;
      g.fillStyle = '#d9b44a'; g.fillRect(-0.07, -0.03, 0.14, 0.06);
      g.fillStyle = '#7a5a1c'; g.fillRect(0.05, -0.03, 0.02, 0.06);
      g.restore();
    }
    if (C.capsulas.length && t - C.capsulas[0].t > 8) C.capsulas = C.capsulas.filter(c => t - c.t < 8);
  }

  /* ---------- no ar: faíscas, poeira, clarões ---------- */
  function ar(g, J) {
    const t = J.t, vivas = [];
    for (const p of C.parts) {
      const idade = t - p.t; if (idade < 0) { vivas.push(p); continue; }
      const k = idade / p.dur; if (k >= 1) continue; vivas.push(p);
      if (p.k === 'faisca') {
        const x = p.x + p.vx * idade, y = p.y + p.vy * idade;
        g.strokeStyle = `rgba(${p.cor || '255,225,150'},${1 - k})`; g.lineWidth = 0.045;
        g.beginPath(); g.moveTo(x, y); g.lineTo(x - p.vx * 0.03, y - p.vy * 0.03); g.stroke();
      } else if (p.k === 'poeira') {
        const s = 1 - (1 - k) * (1 - k), x = p.x + p.vx * s * p.dur, y = p.y + p.vy * s * p.dur, rr = p.r * (1 + 1.5 * k);
        g.fillStyle = `rgba(${p.cor},${(p.a0 || 0.45) * (1 - k)})`;
        g.beginPath(); g.arc(x, y, rr, 0, 6.283); g.fill();
      } else if (p.k === 'luz') {
        g.save(); g.globalCompositeOperation = 'lighter';
        const gr = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r);
        gr.addColorStop(0, `rgba(255,220,150,${0.35 * (1 - k)})`); gr.addColorStop(1, 'rgba(255,200,120,0)');
        g.fillStyle = gr; g.beginPath(); g.arc(p.x, p.y, p.r, 0, 6.283); g.fill(); g.restore();
      }
    }
    C.parts = vivas;
  }

  /* bala riscando o ar: cabeça brilhante que corre pela linha do tiro */
  function rastro(g, tr, t, cor) {
    const dx = tr.x1 - tr.x0, dy = tr.y1 - tr.y0, L = Math.hypot(dx, dy) || 1;
    const vel = 160, d = Math.min(L, (t - tr.t) * vel), cauda = Math.min(d, 3.5);
    if (d >= L && t - tr.t > L / vel + 0.03) return;
    const ux = dx / L, uy = dy / L, hx = tr.x0 + ux * d, hy = tr.y0 + uy * d;
    const gr = g.createLinearGradient(hx - ux * cauda, hy - uy * cauda, hx, hy);
    gr.addColorStop(0, `rgba(${cor},0)`); gr.addColorStop(1, `rgba(${cor},1)`);
    g.strokeStyle = gr; g.lineWidth = 0.09; g.lineCap = 'round';
    g.beginPath(); g.moveTo(hx - ux * cauda, hy - uy * cauda); g.lineTo(hx, hy); g.stroke();
  }

  /* tremor da tela: deslocamento em metros para a câmera */
  function tremorAgora(t) {
    const dt = Math.max(0, t - (C.tremorT || t)); C.tremorT = t;
    C.tremor = Math.max(0, C.tremor - dt * 4);
    if (GP.UI && GP.UI.opc && GP.UI.opc.tremor === false) return [0, 0];
    const a = C.tremor * C.tremor * 0.35;
    return [Math.sin(t * 91) * a, Math.cos(t * 77) * a];
  }

  /* boneco piscando ao levar tiro */
  const levouHa = (o, t) => { const v = C.levou[o.id]; return v == null ? 9 : t - v; };

  GP.vidaMapa = {chao, ar, rastro, tremorAgora, levouHa};
})();
