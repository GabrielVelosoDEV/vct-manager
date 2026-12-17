#!/usr/bin/env python3
"""
CICLO DE CAMINHADA A PARTIR DE UM VÍDEO (Wan 2.2 + LoRA pixel-animate).

Uso: python3 -I tools/wan-ciclo.py <pasta com quadro_*.png> <saida.png> [quadros=6]

O ComfyUI salva cada quadro do vídeo como PNG (fundo verde liso). Este script:
  1. acha o período do passo: o deslocamento p em que o quadro i mais se parece
     com o quadro i+p (procura entre 10 e 24), e o trecho mais "fechado";
  2. pega `quadros` quadros espaçados dentro de um ciclo;
  3. troca o fundo verde por transparência (tira o reflexo verde da borda e
     pedacinhos soltos);
  4. corta todos na mesma caixa (o boneco não sai do lugar) e grava a folha
     com os quadros lado a lado, pronta para `tools/pixelar.py animacao`.
"""
import glob, os, sys
import numpy as np
from PIL import Image
from scipy import ndimage as nd


def periodo(A):
    n = len(A)
    melhor = None
    for p in range(10, min(25, n - 2)):
        for i in range(1, n - p):
            d = np.abs(A[i] - A[i + p]).mean()
            if melhor is None or d < melhor[0]:
                melhor = (d, p, i)
    return melhor


def recortar(a):
    a = a.astype(int)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    verde = (g > 120) & (g > r + 50) & (g > b + 50)
    al = ~verde
    lab, n = nd.label(al)
    if n:
        tam = nd.sum(np.ones_like(lab), lab, range(1, n + 1))
        al = np.isin(lab, [k + 1 for k, s in enumerate(tam) if s >= 0.02 * tam.max()])
    rgb = a.copy()
    sobra = g > np.maximum(r, b)
    rgb[..., 1] = np.where(sobra & al, np.maximum(r, b), g)
    return np.dstack([rgb.clip(0, 255).astype(np.uint8), np.where(al, 255, 0).astype(np.uint8)])


def main():
    pasta, saida = sys.argv[1], sys.argv[2]
    nq = int(sys.argv[3]) if len(sys.argv) > 3 else 6
    fs = sorted(glob.glob(os.path.join(pasta, 'quadro_*.png')))
    if len(fs) == nq:            # os quadros do ciclo já escolhidos (ex.: no navegador)
        d, p, i0, idx = 0.0, nq, 0, list(range(nq))
    elif len(fs) < 14:
        sys.exit(f'poucos quadros em {pasta}: {len(fs)}')
    else:
        A = [np.array(Image.open(f).convert('RGB').resize((160, 96))).astype(float) for f in fs]
        d, p, i0 = periodo(A)
        idx = [i0 + round(k * p / nq) for k in range(nq)]
    quadros = [recortar(np.array(Image.open(fs[i]).convert('RGB'))) for i in idx]
    U = np.zeros(quadros[0].shape[:2], bool)
    for q in quadros:
        U |= q[..., 3] > 0
    ys, xs = np.where(U)
    x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
    fw = x1 - x0
    folha = Image.new('RGBA', (fw * nq, y1 - y0))
    for k, q in enumerate(quadros):
        folha.paste(Image.fromarray(q[y0:y1, x0:x1], 'RGBA'), (k * fw, 0))
    os.makedirs(os.path.dirname(os.path.abspath(saida)), exist_ok=True)
    folha.save(saida)
    print(f'{os.path.basename(pasta)}: ciclo de {p} quadros a partir do {i0} (diferença {d:.2f}), '
          f'usados {idx}, folha {folha.width}×{folha.height}')


if __name__ == '__main__':
    main()
