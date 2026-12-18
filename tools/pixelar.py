#!/usr/bin/env python3
"""
ARTE PIXEL — grade + paleta (fase 1/2 do plano de arte).

Uso:
  python3 -I tools/pixelar.py paleta            # gera a paleta-mestre
  python3 -I tools/pixelar.py piloto [pasta]    # Jett, Sage, Brimstone + Ascent
  python3 -I tools/pixelar.py agente <id>...    # outros agentes
  python3 -I tools/pixelar.py todos             # os 29 agentes
  python3 -I tools/pixelar.py animacao jett folha.png 6 [passo|tiro|morte|parado|arrancada|habilidade]
                                                # animação nova: pixel e arte de hoje
  python3 -I tools/pixelar.py efeito brimstone e_area folha.png 6 [fps]   # quadros de um poder
  python3 -I tools/pixelar.py textura <mapa>... # piso e parede de outros mapas

Não mexe em assets/gameplay/pronto/ (é o que o jogo lê hoje): lê de lá e grava
a versão pixel em assets/gameplay/pixel/, com o mesmo nome de arquivo (PNG, sem
perda — WebP com perda borra os pixels) e o manifesto data/gameplay/
imagens-pixel.js. O jogo só usa essa pasta com o modo pixel ligado: abra o
jogo com ?pixel=1 no endereço (?pixel=0 desliga; fica lembrado).

O que o passo faz:
  1. reduz para a grade do jogo (GP.PX_M = 16 px por metro): boneco com
     ALTURA_PX no quadro parado, piso 56×56 (3,5 m), parede 48×48 (3 m);
  2. alfa duro: cada pixel é todo opaco ou todo transparente;
  3. troca cada cor pela mais próxima da paleta-mestre (sem pontilhado);
  4. contorno de 1 px escuro em volta do boneco (lê melhor sobre o mapa).
A faixa magenta (#FF00FF), que vira a cor do time, é cor reservada da paleta:
não se mistura com as outras.
"""
import json, os, sys
import numpy as np
from PIL import Image

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BASE = os.path.join(RAIZ, 'assets', 'gameplay')
PRONTO = os.path.join(BASE, 'pronto')
PIXEL = os.path.join(BASE, 'pixel')
PALETA = os.path.join(BASE, 'paleta-mestre.json')

PX_M = 16                 # igual a GP.PX_M
BONECO_M = 2.3            # igual a GP.BONECO_ALTURA_M
ALTURA_PX = 72            # quadro parado: ~1:1 com a tela (2,3 m × ~29 px/m em 1920 de largura)
PISO_PX = 56              # 3,5 m × 16
PAREDE_PX = 48            # 3 m × 16
ICONE_PX = 32
N_CORES = 62              # + magenta reservado + contorno = 64
MAGENTA = (255, 0, 255)
CONTORNO = (18, 16, 24)
QUADROS = ['parado', 'passo1', 'passo2', 'tiro', 'caido'] + ['passo%d' % i for i in range(3, 9)]
ICONES = ['c', 'q', 'e', 'x']
PILOTO_AGENTES = ['jett', 'sage', 'brimstone']
PILOTO_MAPAS = ['ascent']
ESCALA_PISO_M = {'split': 9}   # igual a GP.TEXTURA_ESCALA
MANIFESTO_PIXEL = os.path.join(RAIZ, 'data', 'gameplay', 'imagens-pixel.js')


# ---------- paleta ----------
def _amostras():
    """Pedaços de tudo o que o jogo desenha, para a paleta sair do próprio jogo."""
    peças = []
    pasta_ag = os.path.join(PRONTO, 'agentes')
    for ag in sorted(os.listdir(pasta_ag)):
        for q in ('parado', 'tiro'):
            c = os.path.join(pasta_ag, ag, q + '.webp')
            if os.path.exists(c):
                a = np.array(Image.open(c).convert('RGBA'))
                peças.append(a[a[..., 3] > 128][:, :3])
    for pasta, lado in (('texturas', 96), ('mapas_arte', 160)):
        p = os.path.join(PRONTO, pasta)
        for n in sorted(os.listdir(p)):
            if n.endswith('.webp'):
                im = Image.open(os.path.join(p, n)).convert('RGB').resize((lado, lado), Image.BOX)
                peças.append(np.array(im).reshape(-1, 3))
    px = np.concatenate(peças)
    # tira o que já é magenta puro (reservado)
    px = px[~((px[:, 0] > 230) & (px[:, 1] < 40) & (px[:, 2] > 230))]
    return px


def gerar_paleta():
    px = _amostras()
    lado = int(np.ceil(np.sqrt(len(px))))
    mosaico = np.zeros((lado * lado, 3), np.uint8)
    mosaico[:len(px)] = px
    mosaico[len(px):] = px[:lado * lado - len(px)] if lado * lado - len(px) <= len(px) else 0
    im = Image.fromarray(mosaico.reshape(lado, lado, 3), 'RGB')
    q = im.quantize(colors=N_CORES, method=Image.Quantize.MEDIANCUT, kmeans=4)
    cores = np.array(q.getpalette()[:N_CORES * 3]).reshape(-1, 3)
    # ordena por luminância (fica fácil de ler no Aseprite/LibreSprite)
    lum = cores @ np.array([0.299, 0.587, 0.114])
    cores = cores[np.argsort(lum)]
    lista = ['#%02X%02X%02X' % tuple(c) for c in cores]
    dados = {'sobre': 'Paleta-mestre da arte pixel (tools/pixelar.py paleta). '
                      'Reservadas: contorno e magenta (cor do time).',
             'contorno': '#%02X%02X%02X' % CONTORNO, 'time': '#FF00FF', 'cores': lista}
    with open(PALETA, 'w') as f:
        json.dump(dados, f, indent=1)
    # amostra visual + .gpl (GIMP/Aseprite/LibreSprite abrem)
    todas = [CONTORNO] + [tuple(c) for c in cores] + [MAGENTA]
    sw = Image.new('RGB', (8 * 24, 8 * 24))
    for i, c in enumerate(todas):
        sw.paste(c, ((i % 8) * 24, (i // 8) * 24, (i % 8 + 1) * 24, (i // 8 + 1) * 24))
    sw.save(os.path.join(BASE, 'paleta-mestre.png'))
    with open(os.path.join(BASE, 'paleta-mestre.gpl'), 'w') as f:
        f.write('GIMP Palette\nName: VCT Manager\nColumns: 8\n#\n')
        for c in todas:
            f.write('%3d %3d %3d\n' % tuple(c))
    print(f'paleta: {len(todas)} cores → {os.path.relpath(PALETA, RAIZ)}')


def carregar_paleta():
    if not os.path.exists(PALETA):
        gerar_paleta()
    d = json.load(open(PALETA))
    cores = [tuple(int(h[i:i + 2], 16) for i in (1, 3, 5)) for h in d['cores']]
    return np.array([CONTORNO] + cores, np.float32)


def _lab(rgb):
    """RGB 0..255 → aproximação de Lab (distância mais parecida com o olho)."""
    c = rgb / 255.0
    c = np.where(c > 0.04045, ((c + 0.055) / 1.055) ** 2.4, c / 12.92)
    m = np.array([[0.4124, 0.3576, 0.1805], [0.2126, 0.7152, 0.0722], [0.0193, 0.1192, 0.9505]])
    xyz = c @ m.T / np.array([0.9505, 1.0, 1.089])
    f = np.where(xyz > 0.008856, np.cbrt(xyz), 7.787 * xyz + 16 / 116)
    return np.stack([116 * f[..., 1] - 16, 500 * (f[..., 0] - f[..., 1]), 200 * (f[..., 1] - f[..., 2])], -1)


class Paleta:
    def __init__(self, rgb=None):
        self.rgb = carregar_paleta() if rgb is None else np.array(rgb, np.float32)
        self.lab = _lab(self.rgb)

    def aplicar(self, rgb, magenta=None):
        """rgb: (n,3) float. magenta: máscara dos pixels da faixa do time."""
        lab = _lab(rgb)
        d = ((lab[:, None, :] - self.lab[None, :, :]) ** 2).sum(-1)
        d[:, 0] += 60          # o contorno só entra se for mesmo quase preto
        out = self.rgb[d.argmin(1)]
        if magenta is not None:
            out[magenta] = MAGENTA
        return out


# ---------- grade ----------
def reduzir_rgba(im, w, h):
    """Redução por média com alfa pré-multiplicado (sem halo nas bordas)."""
    a = np.array(im.convert('RGBA')).astype(np.float32)
    al = a[..., 3:4] / 255
    pre = np.concatenate([a[..., :3] * al, a[..., 3:4]], -1)
    r = np.stack([np.array(Image.fromarray(pre[..., i]).resize((w, h), Image.BOX)) for i in range(4)], -1)
    al2 = r[..., 3:4] / 255
    rgb = np.where(al2 > 0, r[..., :3] / np.maximum(al2, 1e-6), 0)
    return np.clip(rgb, 0, 255), r[..., 3]


def pixelar_rgba(im, w, h, pal, contorno=True, corte=110):
    rgb, al = reduzir_rgba(im, w, h)
    if contorno:              # 1 px de folga em volta para o contorno
        rgb = np.pad(rgb, ((1, 1), (1, 1), (0, 0)))
        al = np.pad(al, 1)
    cheio = al >= corte
    mag = (rgb[..., 0] > 170) & (rgb[..., 1] < 90) & (rgb[..., 2] > 170)
    out = np.zeros(rgb.shape[:2] + (4,), np.uint8)
    flat = pal.aplicar(rgb[cheio].reshape(-1, 3), mag[cheio])
    out[cheio, :3] = flat
    out[cheio, 3] = 255
    if contorno:
        viz = np.zeros_like(cheio)
        viz[1:] |= cheio[:-1]; viz[:-1] |= cheio[1:]
        viz[:, 1:] |= cheio[:, :-1]; viz[:, :-1] |= cheio[:, 1:]
        borda = viz & ~cheio
        out[borda, :3] = CONTORNO
        out[borda, 3] = 255
    return Image.fromarray(out, 'RGBA')


def pixelar_textura(im, lado, pal):
    rgb = np.array(im.convert('RGB').resize((lado, lado), Image.BOX)).astype(np.float32)
    out = pal.aplicar(rgb.reshape(-1, 3)).reshape(lado, lado, 3)
    return Image.fromarray(out.astype(np.uint8), 'RGB')


def salvar(im, rel):
    c = os.path.join(PIXEL, rel)
    os.makedirs(os.path.dirname(c), exist_ok=True)
    im.save(c)
    return c


CORES_AGENTE = 24


def paleta_do_agente(pasta, k):
    """Paleta própria do agente (as mesmas cores em todos os quadros dele):
    a paleta-mestre, com poucas cores médias, escurece as roupas e apaga
    detalhes como o verde da Sage; aqui cada agente guarda os tons dele."""
    px = []
    for q in QUADROS:
        c = os.path.join(pasta, q + '.webp')
        if os.path.exists(c):
            im = Image.open(c)
            rgb, al = reduzir_rgba(im, max(1, round(im.width * k)), max(1, round(im.height * k)))
            px.append(rgb[al >= 110])
    px = np.concatenate(px).astype(np.uint8)
    mag = (px[:, 0] > 170) & (px[:, 1] < 90) & (px[:, 2] > 170)
    px = px[~mag]
    lado = int(np.ceil(np.sqrt(len(px))))
    m = np.zeros((lado * lado, 3), np.uint8); m[:len(px)] = px
    m[len(px):] = px[0]
    q = Image.fromarray(m.reshape(lado, lado, 3)).quantize(CORES_AGENTE, Image.Quantize.MEDIANCUT, kmeans=4)
    cores = np.array(q.getpalette()[:CORES_AGENTE * 3]).reshape(-1, 3)
    return Paleta(np.concatenate([[CONTORNO], cores]))


def agente(ag, pal_mestre=None):
    pasta = os.path.join(PRONTO, 'agentes', ag)
    if not os.path.isdir(pasta):
        print(f'  {ag}: sem imagens em pronto/'); return
    parado = Image.open(os.path.join(pasta, 'parado.webp'))
    k = ALTURA_PX / parado.height          # mesmo fator em todos os quadros
    pal = paleta_do_agente(pasta, k)
    feitos = ancoras(ag)                   # quadros que vieram de animação nova: não sobrescreve
    for q in QUADROS:
        c = os.path.join(pasta, q + '.webp')
        if os.path.exists(c) and q not in feitos:
            im = Image.open(c)
            salvar(pixelar_rgba(im, max(1, round(im.width * k)), max(1, round(im.height * k)), pal),
                   f'agentes/{ag}/{q}.png')
    for q in ICONES:
        c = os.path.join(pasta, q + '.webp')
        if os.path.exists(c):
            im = Image.open(c)
            f = ICONE_PX / max(im.size)
            salvar(pixelar_rgba(im, round(im.width * f), round(im.height * f), pal, contorno=False),
                   f'agentes/{ag}/{q}.png')
    print(f'  {ag}: ok (fator {k:.3f})')


# ---------- animação nova (SpriteCook ou feita à mão) ----------
def ancoras(ag):
    c = os.path.join(PIXEL, 'agentes', ag, 'ancoras.json')
    return json.load(open(c)) if os.path.exists(c) else {}


def importar_animacao(ag, folha, n, base='passo', altura_quadro_m=None):
    """Folha com n quadros lado a lado (mesmo tamanho, personagem no mesmo
    lugar em todos) → <base>1..<base>n do agente, na grade e na paleta dele.
    A altura do quadro inteiro vira ALTURA_PX (como o quadro parado), e a
    âncora dos pés é a mesma em todos os quadros (não treme ao andar).
    A folha original fica guardada em assets/gameplay/fontes/."""
    im = Image.open(folha).convert('RGBA')
    fw = im.width // n
    quadros = [im.crop((i * fw, 0, (i + 1) * fw, im.height)) for i in range(n)]
    # caixa comum a todos os quadros
    al = np.zeros((im.height, fw), bool)
    for q in quadros:
        al |= np.array(q)[..., 3] > 0
    ys, xs = np.where(al)
    caixa = (xs.min(), ys.min(), xs.max() + 1, ys.max() + 1)
    quadros = [q.crop(caixa) for q in quadros]
    # altura do corpo = mediana das alturas de cada quadro (o cabelo que sobe
    # num quadro só não encolhe o boneco), igual à do quadro parado
    alts = []
    for q in quadros:
        yy = np.where(np.array(q)[..., 3].max(1) > 0)[0]
        alts.append(yy.max() - yy.min() + 1)
    # caminhada: mediana; morte, arrancada etc.: o 1º quadro (ainda em pé)
    alt_ref = float(np.median(alts)) if base == 'passo' else float(alts[0])
    k = ALTURA_PX / alt_ref
    w, h = max(1, round(quadros[0].width * k)), max(1, round(quadros[0].height * k))
    pasta = os.path.join(PRONTO, 'agentes', ag)
    p0 = Image.open(os.path.join(pasta, 'parado.webp'))
    pal = paleta_do_agente(pasta, ALTURA_PX / p0.height)
    # âncora: pés = última linha com corpo; x = centro dos pés somando todos os quadros
    soma = np.zeros(w + 2)
    saidas = []
    for i, q in enumerate(quadros):
        px_im = pixelar_rgba(q, w, h, pal)
        saidas.append(px_im)
        if base == 'passo' or i == 0:     # pés: todos os passos, ou o 1º quadro (em pé)
            a = np.array(px_im)[..., 3] > 0
            linhas = np.where(a.any(1))[0]
            fim = (linhas.max() + 1) if len(linhas) else a.shape[0]
            soma[:a.shape[1]] += a[max(0, fim - 6):fim].sum(0)
            if i == 0: pe_y0 = fim
    xs = np.arange(len(soma))
    pe_x = float((xs * soma).sum() / soma.sum()) if soma.sum() else w / 2
    # linha dos pés: base da figura (passo) ou dos pés do 1º quadro (em pé)
    pe_y = h if base == 'passo' else int(pe_y0)
    an = ancoras(ag)
    for i, q in enumerate(saidas):
        nome = f'{base}{i + 1}'
        salvar(q, f'agentes/{ag}/{nome}.png')
        an[nome] = {'px': round(pe_x, 1), 'py': pe_y, 'cx': round(pe_x, 1), 'origem': os.path.basename(folha)}
    # quadros a mais de uma animação anterior com o mesmo nome saem
    i = n + 1
    while os.path.exists(os.path.join(PIXEL, 'agentes', ag, f'{base}{i}.png')):
        os.remove(os.path.join(PIXEL, 'agentes', ag, f'{base}{i}.png')); an.pop(f'{base}{i}', None); i += 1
    with open(os.path.join(PIXEL, 'agentes', ag, 'ancoras.json'), 'w') as f:
        json.dump(an, f, indent=1)
    fontes = os.path.join(BASE, 'fontes'); os.makedirs(fontes, exist_ok=True)
    destino = os.path.join(fontes, f'{ag}_{base}_{n}q.png')
    if os.path.abspath(folha) != os.path.abspath(destino):
        Image.open(folha).save(destino)
    print(f'  {ag}: {n} quadros de {base} ({w}×{h}), pés em x={pe_x:.1f}')
    animacao_hd(ag, quadros, base, alt_ref)


# ---------- a mesma animação na arte de hoje (HD) ----------
ANIM = os.path.join(BASE, 'anim')
ANIM_INDICE = os.path.join(ANIM, 'indice.json')
MANIFESTO_ANIM = os.path.join(RAIZ, 'data', 'gameplay', 'animacoes.js')


def _indice():
    return json.load(open(ANIM_INDICE)) if os.path.exists(ANIM_INDICE) else {'agentes': {}, 'habilidades': {}}


def _gravar_indice(ind):
    os.makedirs(ANIM, exist_ok=True)
    with open(ANIM_INDICE, 'w') as f:
        json.dump(ind, f, indent=1, sort_keys=True)
    with open(MANIFESTO_ANIM, 'w') as f:
        f.write('/* GERADO por tools/pixelar.py — não editar à mão.\n'
                '   Animações novas na arte de hoje (caminhada, tiro, morte, parado,\n'
                '   arrancada, habilidade) e quadros dos poderes. Medidas dos bonecos na\n'
                '   mesma escala do manifesto normal (quadro parado com 200 px). */\n')
        f.write('const IMAGENS_ANIM=' + json.dumps(ind, separators=(',', ':')) + ';\n')




def redimensionar_rgba(q, w, h):
    rgb, al = reduzir_rgba(q, w, h) if w <= q.width else (None, None)
    if rgb is None:                      # aumentar: LANCZOS com alfa pré-multiplicado
        a = np.array(q.convert('RGBA')).astype(np.float32)
        alf = a[..., 3:4] / 255
        pre = np.concatenate([a[..., :3] * alf, a[..., 3:4]], -1)
        r = np.stack([np.array(Image.fromarray(pre[..., i]).resize((w, h), Image.LANCZOS)) for i in range(4)], -1)
        al = np.clip(r[..., 3], 0, 255)
        rgb = np.where(al[..., None] > 0, r[..., :3] / np.maximum(al[..., None] / 255, 1e-6), 0)
    out = np.dstack([np.clip(rgb, 0, 255), np.where(al >= 60, al, 0)]).astype(np.uint8)
    return Image.fromarray(out, 'RGBA')


def animacao_hd(ag, quadros, base, alt_ref):
    """Os mesmos quadros na arte de hoje: altura de referência = a do quadro
    parado do manifesto (200 px), pés fixos, WebP em assets/gameplay/anim/."""
    base_man = _manifesto_atual().get('agentes', {}).get(ag, {})
    if 'parado' not in base_man:
        return
    href = base_man['parado']['h']
    k = href / alt_ref
    w, h = max(1, round(quadros[0].width * k)), max(1, round(quadros[0].height * k))
    saidas = [redimensionar_rgba(q, w, h) for q in quadros]
    soma = np.zeros(w)
    for i, q in enumerate(saidas):
        if base == 'passo' or i == 0:
            a = np.array(q)[..., 3] > 0
            linhas = np.where(a.any(1))[0]
            fundo = linhas.max() if len(linhas) else h - 1
            soma += a[max(0, fundo - h // 7):fundo + 1].sum(0)
    pe_x = float((np.arange(w) * soma).sum() / max(1, soma.sum()))
    ind = _indice()
    ent = ind['agentes'].setdefault(ag, {})
    for nome in [n for n in ent if n.startswith(base) and n[len(base):].isdigit()]:
        ent.pop(nome)
    pasta = os.path.join(ANIM, 'agentes', ag)
    os.makedirs(pasta, exist_ok=True)
    for f in os.listdir(pasta):
        if f.startswith(base) and f[len(base):-5].isdigit():
            os.remove(os.path.join(pasta, f))
    for i, q in enumerate(saidas):
        nome = f'{base}{i + 1}'
        q.save(os.path.join(pasta, nome + '.webp'), 'WEBP', quality=90, method=6)
        ent[nome] = {'src': f'assets/gameplay/anim/agentes/{ag}/{nome}.webp', 'w': w, 'h': h,
                     'px': round(pe_x, 1), 'py': h - 1, 'cx': round(pe_x, 1)}
    _gravar_indice(ind)


def importar_efeito(ag, nome, folha, n, fps=10):
    """Quadros de um poder (fumaça, fogo, parede...): cada quadro no tamanho da
    imagem parada de hoje, para o desenho do jogo não mudar de medida."""
    base_man = _manifesto_atual().get('habilidades', {}).get(ag, {}).get(nome)
    if not base_man:
        sys.exit(f'{ag}/{nome} não existe no manifesto')
    im = Image.open(folha).convert('RGBA')
    fw = im.width // n
    quadros = [im.crop((i * fw, 0, (i + 1) * fw, im.height)) for i in range(n)]
    W, H = base_man['w'], base_man['h']
    pasta = os.path.join(ANIM, 'habilidades', ag)
    os.makedirs(pasta, exist_ok=True)
    srcs = []
    for i, q in enumerate(quadros):
        q = redimensionar_rgba(q, W, H)
        c = os.path.join(pasta, f'{nome}_{i + 1}.webp')
        q.save(c, 'WEBP', quality=88, method=6)
        srcs.append(f'assets/gameplay/anim/habilidades/{ag}/{nome}_{i + 1}.webp')
    ind = _indice()
    ind['habilidades'].setdefault(ag, {})[nome] = {'quadros': srcs, 'fps': fps}
    _gravar_indice(ind)
    fontes = os.path.join(BASE, 'fontes'); os.makedirs(fontes, exist_ok=True)
    destino = os.path.join(fontes, f'hab_{ag}_{nome}_{n}q.png')
    if os.path.abspath(folha) != os.path.abspath(destino):
        Image.open(folha).save(destino)
    print(f'  {ag}/{nome}: {n} quadros ({W}×{H}), {fps} por segundo')


def mapa(m, pal):
    piso = round(ESCALA_PISO_M.get(m, 3.5) * PX_M)
    for tipo, lado in (('piso', piso), ('parede', PAREDE_PX)):
        c = os.path.join(PRONTO, 'texturas', f'{m}_{tipo}.webp')
        if os.path.exists(c):
            salvar(pixelar_textura(Image.open(c), lado, pal), f'texturas/{m}_{tipo}.png')
    print(f'  {m}: piso {piso}px, parede {PAREDE_PX}px')


# ---------- manifesto ----------
def _manifesto_atual():
    txt = open(os.path.join(RAIZ, 'data', 'gameplay', 'imagens.js')).read()
    return json.loads(txt[txt.index('{'):txt.rindex('}') + 1])


def gravar_manifesto():
    """data/gameplay/imagens-pixel.js: o que já tem versão pixel. Boneco com as
    medidas na mesma escala do manifesto normal (o desenho no jogo não muda),
    mais o contorno de 1 px; hRef = altura do quadro parado sem contorno."""
    base = _manifesto_atual()
    trocas, agentes = {}, {}
    pasta = os.path.join(PIXEL, 'agentes')
    for ag in sorted(os.listdir(pasta)) if os.path.isdir(pasta) else []:
        orig = base.get('agentes', {}).get(ag, {})
        if 'parado' not in orig:
            continue
        p0 = Image.open(os.path.join(PRONTO, 'agentes', ag, 'parado.webp'))
        k = ALTURA_PX / p0.height
        ent = {}
        an = ancoras(ag)
        for q in list(dict.fromkeys(QUADROS + list(an.keys()))):
            c = os.path.join(pasta, ag, q + '.png')
            if q in an and os.path.exists(c):
                im = Image.open(c); a = an[q]
                ent[q] = {'src': 'assets/gameplay/pixel/agentes/%s/%s.png' % (ag, q),
                          'w': round(im.width / k, 1), 'h': round(im.height / k, 1),
                          'px': round(a['px'] / k, 1), 'py': round(a['py'] / k, 1),
                          'cx': round(a['cx'] / k, 1), 'hRef': orig['parado']['h']}
            elif q in orig and os.path.exists(c):
                im = Image.open(c); o = orig[q]
                ent[q] = {'src': 'assets/gameplay/pixel/agentes/%s/%s.png' % (ag, q),
                          'w': round(im.width / k, 1), 'h': round(im.height / k, 1),
                          'px': round(o['px'] + 1 / k, 1), 'py': round(o['py'] + 1 / k, 1),
                          'cx': round(o['cx'] + 1 / k, 1), 'hRef': orig['parado']['h']}
        for q in ICONES:
            c = os.path.join(pasta, ag, q + '.png')
            if q in orig and os.path.exists(c):
                trocas[orig[q]['src']] = 'assets/gameplay/pixel/agentes/%s/%s.png' % (ag, q)
        if ent:
            agentes[ag] = ent
    pasta = os.path.join(PIXEL, 'texturas')
    for n in sorted(os.listdir(pasta)) if os.path.isdir(pasta) else []:
        t = base.get('texturas', {}).get(n[:-4])
        if t:
            trocas[t['src']] = 'assets/gameplay/pixel/texturas/' + n
    with open(MANIFESTO_PIXEL, 'w') as f:
        f.write('/* GERADO por tools/pixelar.py — não editar à mão.\n'
                '   Versão pixel das imagens (só vale com o modo pixel ligado). */\n')
        f.write('const IMAGENS_PIXEL=' + json.dumps({'agentes': agentes, 'trocas': trocas},
                                                    separators=(',', ':')) + ';\n')
    print(f'manifesto: {len(agentes)} agentes, {len(trocas)} trocas → {os.path.relpath(MANIFESTO_PIXEL, RAIZ)}')


# ---------- folha de comparação ----------
def comparacao(pasta_saida, agentes, mapas):
    """Antes × depois, do jeito que aparece na tela (1920 de largura: ~29 px/m)."""
    tela = 29.3
    alt_tela = round(BONECO_M * tela)
    blocos = []
    for ag in agentes:
        linha = []
        for q in ('parado', 'passo1', 'tiro'):
            antes = Image.open(os.path.join(PRONTO, 'agentes', ag, q + '.webp')).convert('RGBA')
            k = alt_tela / Image.open(os.path.join(PRONTO, 'agentes', ag, 'parado.webp')).height
            antes = antes.resize((round(antes.width * k), round(antes.height * k)), Image.LANCZOS)
            depois = Image.open(os.path.join(PIXEL, 'agentes', ag, q + '.png'))
            depois = depois.resize((depois.width * 2, depois.height * 2), Image.NEAREST)
            linha += [antes, depois]
        blocos.append(linha)
    Z = 3                                   # zoom da folha, para enxergar o pixel
    celula = 0
    for l in blocos:
        for im in l:
            celula = max(celula, im.width, im.height)
    celula += 8
    fundo_piso = None
    if mapas:
        fundo_piso = Image.open(os.path.join(PIXEL, 'texturas', f'{mapas[0]}_piso.png')).convert('RGBA')
        fundo_piso = fundo_piso.resize((fundo_piso.width * 2, fundo_piso.height * 2), Image.NEAREST)
    W = celula * 6 * Z
    H = celula * len(blocos) * Z
    folha = Image.new('RGBA', (W, H), (40, 44, 52, 255))
    for i, l in enumerate(blocos):
        for j, im in enumerate(l):
            cel = Image.new('RGBA', (celula, celula), (70, 74, 82, 255))
            if fundo_piso:
                for yy in range(0, celula, fundo_piso.height):
                    for xx in range(0, celula, fundo_piso.width):
                        cel.paste(fundo_piso, (xx, yy))
            cel.alpha_composite(im, ((celula - im.width) // 2, celula - im.height - 4))
            folha.paste(cel.resize((celula * Z, celula * Z), Image.NEAREST), (j * celula * Z, i * celula * Z))
    os.makedirs(pasta_saida, exist_ok=True)
    s = os.path.join(pasta_saida, 'piloto-bonecos.png')
    folha.convert('RGB').save(s)
    # texturas: 3×3 repetições, antes (borrado, como o jogo faz hoje) × depois
    for m in mapas:
        partes = []
        for tipo, lado in (('piso', PISO_PX), ('parede', PAREDE_PX)):
            antes = Image.open(os.path.join(PRONTO, 'texturas', f'{m}_{tipo}.webp')).convert('RGB')
            antes = antes.resize((lado, lado), Image.LANCZOS)
            depois = Image.open(os.path.join(PIXEL, 'texturas', f'{m}_{tipo}.png')).convert('RGB')
            for im in (antes, depois):
                t = Image.new('RGB', (lado * 3, lado * 3))
                for y in range(3):
                    for x in range(3):
                        t.paste(im, (x * lado, y * lado))
                if im is antes:   # o jogo de hoje amplia com suavização
                    t = t.resize((t.width * 4, t.height * 4), Image.BILINEAR)
                else:
                    t = t.resize((t.width * 4, t.height * 4), Image.NEAREST)
                partes.append(t)
        Wt = sum(p.width for p in partes) + 12 * (len(partes) - 1)
        Ht = max(p.height for p in partes)
        f = Image.new('RGB', (Wt, Ht), (40, 44, 52))
        x = 0
        for p in partes:
            f.paste(p, (x, 0)); x += p.width + 12
        f.save(os.path.join(pasta_saida, f'piloto-{m}-texturas.png'))
    return s


def main():
    if len(sys.argv) < 2:
        print(__doc__); return
    cmd = sys.argv[1]
    if cmd == 'paleta':
        gerar_paleta(); return
    pal = Paleta()
    if cmd == 'piloto':
        for ag in PILOTO_AGENTES:
            agente(ag, pal)
        for m in PILOTO_MAPAS:
            mapa(m, pal)
        saida = sys.argv[2] if len(sys.argv) > 2 else os.path.join(PIXEL, '_comparacao')
        print('comparação:', comparacao(saida, PILOTO_AGENTES, PILOTO_MAPAS))
        gravar_manifesto()
    elif cmd == 'todos':
        for ag in sorted(os.listdir(os.path.join(PRONTO, 'agentes'))):
            agente(ag, pal)
        gravar_manifesto()
    elif cmd == 'animacao':      # animacao <agente> <folha.png> <quadros> [passo|tiro...]
        ag, folha, n = sys.argv[2], sys.argv[3], int(sys.argv[4])
        importar_animacao(ag, folha, n, sys.argv[5] if len(sys.argv) > 5 else 'passo')
        gravar_manifesto()
    elif cmd == 'efeito':        # efeito <agente> <nome> <folha.png> <quadros> [fps]
        importar_efeito(sys.argv[2], sys.argv[3], sys.argv[4], int(sys.argv[5]),
                        int(sys.argv[6]) if len(sys.argv) > 6 else 10)
    elif cmd == 'agente':
        for ag in sys.argv[2:]:
            agente(ag, pal)
        gravar_manifesto()
    elif cmd == 'textura':
        for m in sys.argv[2:]:
            mapa(m, pal)
        gravar_manifesto()
    else:
        print(__doc__)


if __name__ == '__main__':
    main()
