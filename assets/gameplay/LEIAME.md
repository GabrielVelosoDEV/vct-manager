Imagens do modo jogador (gameplay visto de cima).

Os prompts, os tamanhos e o que cada imagem é estão no documento de planejamento,
aba "Imagens e prompts". Aqui ficam as pastas de envio:

| Pasta | O que vai |
|-------|-----------|
| `agentes/<agente>/` | `retrato`, os 5 quadros do boneco (`parado`, `passo1`, `passo2`, `tiro`, `caido`) e os ícones `c`, `q`, `e`, `x` |
| `armas/` | silhuetas das 7 armas |
| `efeitos/` | `fumaca`, `fogo`, `explosao`, `flash` |
| `objetos/` | Spike e objetos de cobertura |
| `texturas/` | `<mapa>_piso` e `<mapa>_parede` dos 13 mapas |

Cada pasta tem um LISTA.md com o nome exato de cada arquivo e o que já chegou.
PNG, JPG ou WebP; fundo transparente ou verde liso #00FF00.

Depois de subir, rode `python3 -I tools/gameplay-imagens.py` (ou peça para o Claude):
ele prepara as imagens em `pronto/` (é o que o jogo lê), troca o fundo verde por
transparência, separa a faixa magenta dos bonecos para pintar com a cor do time e
atualiza `data/gameplay/imagens.js`. Não mexa em `pronto/` à mão.

## Arte pixel (branch `arte-pixel`, em teste)

Medidas do jogo, para gerar ou desenhar no tamanho certo (texturas na grade de 16 px
por metro, a mesma do mapa — `GP.PX_M`; bonecos com o dobro, quase 1:1 com a tela,
porque em 36 px o rosto e os detalhes viram borrão):

| Peça | Tamanho na grade | Na tela (1920 px de largura, ~29 px/m) |
|------|------------------|----------------------------------------|
| Boneco, quadro `parado` | 72 px de altura (+1 px de contorno) — quase 1:1 com a tela | ~67 px |
| Piso (repete a cada 3,5 m) | 56 × 56 | ~102 px |
| Parede (repete a cada 3 m) | 48 × 48 | ~88 px |
| Ícone de habilidade | 32 × 32 | — |

- `python3 -I tools/pixelar.py paleta` gera a paleta-mestre (`paleta-mestre.json`, `.png`
  e `.gpl`, que o Aseprite, o LibreSprite e o GIMP abrem). 64 cores; o contorno e o
  magenta da cor do time são reservados.
- `python3 -I tools/pixelar.py piloto` converte Jett, Sage, Brimstone e Ascent só com
  o script (grade + paleta + contorno) e grava em `pixel/`, mais a folha de comparação
  em `pixel/_comparacao/`. Os mapas usam a paleta-mestre; cada agente usa 24 cores
  próprias (as mesmas em todos os quadros dele).
- `agente <id>` e `textura <mapa>` convertem outros.
- `animacao <agente> <folha.png> <quadros> [passo|tiro|...]` traz uma animação nova
  (SpriteCook ou feita à mão): folha com os quadros lado a lado, personagem no mesmo
  lugar em todos. Vira `passo1..N` na grade e na paleta do agente, com os pés na mesma
  âncora em todos os quadros (`ancoras.json`), e a folha original fica em `fontes/`.
  Os quadros que vieram assim não são sobrescritos pelo `todos`.
- No jogo, `?pixel=1` no endereço liga o modo pixel (desenho sem suavização e as
  imagens de `pixel/` onde houver); `?pixel=0` desliga. Fica lembrado.
- Arte nova feita já em pixel (SpriteCook, PixelLab, à mão): mande no tamanho da
  tabela acima, em PNG sem perda, para `pixel/` com o mesmo nome; depois rode
  `python3 -I tools/pixelar.py agente <id>` só se quiser forçar a paleta.
