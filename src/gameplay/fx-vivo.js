/* Efeitos vivos — desenhados no código, sem imagem nova.
   Por cima da imagem de cada poder: fumaça girando, fogo tremulando, veneno
   borbulhando, gelo, água; parede que se forma; explosão e clarão curtos.
   Tudo é calculado a partir do tempo (nada guarda estado), então funciona
   igual no replay, no modo pixel e na arte de hoje. */
(function () {
  /* número "aleatório" fixo para (i, semente): o mesmo a cada quadro */
  const rnd = (i, s) => { const x = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return x - Math.floor(x); };
  const sem = o => ((o.t0 || o.t || 0) * 997 + (o.x || 0) * 13 + (o.y || 0) * 7) % 1000;

  const CORES = {
    fumaca: ['rgba(214,222,232,A)', 'rgba(160,172,188,A)'],
    fogo: ['rgba(255,214,90,A)', 'rgba(255,118,32,A)', 'rgba(210,40,20,A)'],
    veneno: ['rgba(120,230,80,A)', 'rgba(40,150,60,A)'],
    gelo: ['rgba(200,240,255,A)', 'rgba(120,200,255,A)'],
    agua: ['rgba(120,200,255,A)', 'rgba(40,120,220,A)'],
    luz: ['rgba(255,255,255,A)', 'rgba(255,240,180,A)']
  };
  const cor = (tipo, i, a) => { const c = CORES[tipo] || CORES.luz; return c[i % c.length].replace('A', a.toFixed(3)); };

  /* que cara tem cada área */
  const SMOKE = {brimstone: 'c_area', omen: 'c_area', astra: 'c_area', jett: 'c_area'};
  function tipoArea(a) {
    if (a.objeto) return null;
    if (a.fumaca || SMOKE[a.ag] === a.img) return 'fumaca';
    if (a.ag === 'viper' || a.fragiliza) return 'veneno';
    if (a.dps && (a.ag === 'brimstone' || a.ag === 'phoenix')) return 'fogo';
    if (a.ag === 'sage' && a.lento) return 'gelo';
    if (a.ag === 'harbor' || a.ag === 'waylay') return 'agua';
    return null;
  }
  function tipoParede(w) {
    return {phoenix: 'fogo', viper: 'veneno', sage: 'gelo', harbor: 'agua', neon: 'luz', astra: 'fumaca'}[w.ag] || null;
  }

  /* ---------- área no chão ---------- */
  function area(g, a, t, alfa) {
    const tipo = tipoArea(a); if (!tipo || !a.r) return;
    const s = sem(a), R = a.r, idade = t - a.t0;
    g.save();
    if (tipo === 'fumaca') {
      /* bolos de fumaça girando devagar pela borda e pelo meio */
      for (let i = 0; i < 14; i++) {
        const rr = R * (0.35 + 0.6 * rnd(i, s)), vel = (0.12 + 0.18 * rnd(i, s + 1)) * (i % 2 ? 1 : -1);
        const ang = rnd(i, s + 2) * 6.283 + idade * vel;
        const x = a.x + Math.cos(ang) * rr, y = a.y + Math.sin(ang) * rr * 0.92;
        const raio = R * (0.28 + 0.18 * rnd(i, s + 3)) * (1 + 0.08 * Math.sin(idade * 1.3 + i));
        const gr = g.createRadialGradient(x, y, 0, x, y, raio);
        gr.addColorStop(0, cor(tipo, i, 0.30 * alfa)); gr.addColorStop(1, cor(tipo, i, 0));
        g.fillStyle = gr; g.beginPath(); g.arc(x, y, raio, 0, 6.283); g.fill();
      }
    } else if (tipo === 'fogo') {
      /* línguas de fogo que sobem e apagam, em ciclos defasados */
      g.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 22; i++) {
        const per = 0.5 + 0.4 * rnd(i, s), f = ((idade + rnd(i, s + 1) * per) % per) / per;
        const ang = rnd(i, s + 2) * 6.283, rr = R * Math.sqrt(rnd(i, s + 3)) * 0.9;
        const x = a.x + Math.cos(ang) * rr, y = a.y + Math.sin(ang) * rr - f * 0.7;
        const raio = 0.18 + 0.22 * (1 - f);
        g.fillStyle = cor(tipo, f < 0.3 ? 0 : f < 0.7 ? 1 : 2, 0.55 * (1 - f) * alfa);
        g.beginPath(); g.ellipse(x, y, raio * 0.7, raio, 0, 0, 6.283); g.fill();
      }
    } else if (tipo === 'veneno' || tipo === 'agua' || tipo === 'gelo') {
      /* bolhas (veneno, água) ou cristais piscando (gelo) */
      g.globalCompositeOperation = tipo === 'veneno' ? 'source-over' : 'lighter';
      for (let i = 0; i < 18; i++) {
        const per = 0.9 + 0.8 * rnd(i, s), f = ((idade + rnd(i, s + 1) * per) % per) / per;
        const ang = rnd(i, s + 2) * 6.283, rr = R * Math.sqrt(rnd(i, s + 3)) * 0.92;
        const x = a.x + Math.cos(ang) * rr, y = a.y + Math.sin(ang) * rr - (tipo === 'gelo' ? 0 : f * 0.35);
        const al = Math.sin(f * Math.PI) * alfa;
        if (tipo === 'gelo') {
          const L = 0.12 + 0.12 * rnd(i, s + 4);
          g.strokeStyle = cor(tipo, i, 0.8 * al); g.lineWidth = 0.05;
          g.beginPath(); g.moveTo(x - L, y); g.lineTo(x + L, y); g.moveTo(x, y - L); g.lineTo(x, y + L); g.stroke();
        } else {
          g.strokeStyle = cor(tipo, i, 0.7 * al); g.lineWidth = 0.05;
          g.beginPath(); g.arc(x, y, 0.08 + 0.12 * f, 0, 6.283); g.stroke();
        }
      }
      /* borda viva */
      g.strokeStyle = cor(tipo, 1, 0.35 * alfa); g.lineWidth = 0.08;
      g.setLineDash([0.4, 0.3]); g.lineDashOffset = -idade * 0.6;
      g.beginPath(); g.arc(a.x, a.y, R * 0.97, 0, 6.283); g.stroke(); g.setLineDash([]);
    }
    g.restore();
  }

  /* ---------- parede: se forma de uma ponta à outra e fica viva ---------- */
  const FORMA = 0.45;
  function paredeClip(g, w, t, L) {
    const p = Math.min(1, (t - w.t0) / FORMA);
    if (p >= 1) return 1;
    g.beginPath(); g.rect(0, -50, L * p, 100); g.clip();
    return p;
  }
  function parede(g, w, t, L) {
    const tipo = tipoParede(w); if (!tipo) return;
    const s = sem(w), h = w.alto || 0.8, idade = t - w.t0, p = Math.min(1, idade / FORMA);
    g.save();
    g.globalCompositeOperation = tipo === 'fumaca' || tipo === 'veneno' ? 'source-over' : 'lighter';
    const n = Math.max(4, Math.round(L * 2.2));
    for (let i = 0; i < n; i++) {
      const x = (i + rnd(i, s)) / n * L; if (x > L * p) continue;
      const per = 0.5 + 0.5 * rnd(i, s + 1), f = ((idade + rnd(i, s + 2) * per) % per) / per;
      const y = (rnd(i, s + 3) - 0.5) * h * 0.8 - (tipo === 'fogo' ? f * h * 0.6 : 0);
      g.fillStyle = cor(tipo, tipo === 'fogo' ? (f < 0.35 ? 0 : f < 0.7 ? 1 : 2) : i, 0.45 * (1 - f));
      g.beginPath(); g.ellipse(x, y, 0.16 + 0.1 * (1 - f), 0.22 + 0.12 * (1 - f), 0, 0, 6.283); g.fill();
    }
    /* frente da parede brilhando enquanto ela cresce */
    if (p < 1) {
      const gr = g.createRadialGradient(L * p, 0, 0, L * p, 0, h);
      gr.addColorStop(0, cor(tipo, 0, 0.9)); gr.addColorStop(1, cor(tipo, 0, 0));
      g.fillStyle = gr; g.beginPath(); g.arc(L * p, 0, h, 0, 6.283); g.fill();
    }
    g.restore();
  }

  /* ---------- efeitos rápidos: explosão e clarão ---------- */
  function rapido(g, f, t) {
    const k = Math.min(1, Math.max(0, (t - f.t) / f.dur)), s = sem(f), R = f.r || 1.5;
    const clarao = /clarao/.test(f.img || '') || f.tipo === 'clarao';
    const explode = f.ag === 'raze' || f.tipo === 'explosao' || (f.ag === 'kayo' && f.img === 'c_area');
    if (!clarao && !explode) return;
    g.save(); g.globalCompositeOperation = 'lighter';
    if (clarao) {
      /* estouro de luz: miolo branco que abre e raios curtos girando */
      const a = 1 - k;
      const gr = g.createRadialGradient(f.x, f.y, 0, f.x, f.y, R * (0.5 + 0.8 * k));
      gr.addColorStop(0, `rgba(255,255,255,${0.9 * a})`); gr.addColorStop(0.4, `rgba(255,250,220,${0.45 * a})`); gr.addColorStop(1, 'rgba(255,240,200,0)');
      g.fillStyle = gr; g.beginPath(); g.arc(f.x, f.y, R * (0.5 + 0.8 * k), 0, 6.283); g.fill();
      g.strokeStyle = `rgba(255,255,255,${0.7 * a})`; g.lineWidth = 0.07;
      for (let i = 0; i < 10; i++) {
        const ang = rnd(i, s) * 6.283 + k * 0.6, r0 = R * 0.25 * (1 + k), r1 = R * (0.55 + 0.5 * rnd(i, s + 1)) * (0.6 + k);
        g.beginPath(); g.moveTo(f.x + Math.cos(ang) * r0, f.y + Math.sin(ang) * r0); g.lineTo(f.x + Math.cos(ang) * r1, f.y + Math.sin(ang) * r1); g.stroke();
      }
    } else {
      /* explosão: bola de fogo, onda de choque e faíscas voando */
      const bola = Math.max(0, 1 - k * 1.6);
      if (bola > 0) {
        const gr = g.createRadialGradient(f.x, f.y, 0, f.x, f.y, R * (0.4 + 0.5 * k));
        gr.addColorStop(0, `rgba(255,240,180,${bola})`); gr.addColorStop(0.5, `rgba(255,140,40,${0.8 * bola})`); gr.addColorStop(1, 'rgba(200,40,10,0)');
        g.fillStyle = gr; g.beginPath(); g.arc(f.x, f.y, R * (0.4 + 0.5 * k), 0, 6.283); g.fill();
      }
      g.strokeStyle = `rgba(255,220,160,${0.6 * (1 - k)})`; g.lineWidth = 0.12 * (1 - k) + 0.02;
      g.beginPath(); g.arc(f.x, f.y, R * (0.3 + 0.9 * k), 0, 6.283); g.stroke();
      for (let i = 0; i < 16; i++) {
        const ang = rnd(i, s) * 6.283, v = R * (0.6 + 0.7 * rnd(i, s + 1));
        const d = v * (1 - (1 - k) * (1 - k)), x = f.x + Math.cos(ang) * d, y = f.y + Math.sin(ang) * d;
        g.fillStyle = `rgba(255,${180 + 60 * rnd(i, s + 2) | 0},80,${1 - k})`;
        g.fillRect(x - 0.05, y - 0.05, 0.1, 0.1);
      }
      g.globalCompositeOperation = 'source-over';
      /* fumaça escura que fica depois */
      if (k > 0.3) for (let i = 0; i < 6; i++) {
        const ang = rnd(i, s + 5) * 6.283, d = R * 0.5 * rnd(i, s + 6) * k, x = f.x + Math.cos(ang) * d, y = f.y + Math.sin(ang) * d - k * 0.4;
        const raio = R * (0.2 + 0.25 * k), a2 = 0.35 * (1 - k);
        const gr = g.createRadialGradient(x, y, 0, x, y, raio);
        gr.addColorStop(0, `rgba(60,55,55,${a2})`); gr.addColorStop(1, 'rgba(60,55,55,0)');
        g.fillStyle = gr; g.beginPath(); g.arc(x, y, raio, 0, 6.283); g.fill();
      }
    }
    g.restore();
  }

  GP.fxVivo = {area, parede, paredeClip, rapido, tipoArea, tipoParede};
})();
