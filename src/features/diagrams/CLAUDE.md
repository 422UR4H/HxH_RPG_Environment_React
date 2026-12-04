# Diagramas com a luz — `features/diagrams/`

O losango físico, o mental e os princípios Nen aparecem na ficha e no painel de regras. A luz é uma
só peça (`GlowDiagram`) para os dois lugares parecerem o mesmo desenho e para a pintura de progresso
(feature futura) ter onde entrar. Regras completas e referência visual: spec §8,
`System_X_System/docs/superpowers/specs/2026-11-11-sheet-rules-panel-design.md`.

## Peças

- `geometry.ts`: coordenadas transcritas dos assets (nós, trechos, arcos/setas do Nen).
- `paint.ts`: `parsePaintSpec` (texto do fence do Markdown) e `resolvePaint` (puro, testado).
- `glowLayers.ts`: as quatro camadas e os tempos da animação. Os números vieram da referência
  aprovada; mexer neles é mudar o visual aprovado.
- `GlowDiagram.tsx`: o desenho. Raiz `<div>` que preenche o contêiner (como o `<svg>` de antes, esticado
  a 100% pelos diagramas da ficha); dentro, um `<div class="part">` por pedaço de luz (com o `<svg>` do
  diagrama inteiro, ou só o bitmap no fundo) e o `<svg>` do núcleo.
- `glowBitmaps.ts`: os pedaços da luz como bitmaps (ver "Bitmaps" abaixo); `featherProfile.ts`: o perfil
  exato da borda esfumada das máscaras (disco desfocado), usado como gradiente radial no SVG e no canvas.
- `shapeBounds.ts`: caixa folgada de uma forma (anel, setas e arcos do Nen) para o `GlowDiagram` só
  copiar para o pedaço de uma bolinha as formas que chegam perto dela.

## Regras curtas

- **Uma luz por camada:** cada camada é o desfoque de todas as peças juntas, com a opacidade no grupo
  (nunca por peça), senão aparecem emendas.
- **Nada muda dentro de um desfoque** (2026-12, desempenho): bolinha respirando dentro do grupo borrado
  obrigava o navegador a desfocar a camada de novo a cada quadro (ficha aberta na mesa a 7–16 fps com
  CPU 4×). Agora a luz da camada é cortada **depois** do desfoque em pedaços por máscaras que somam 1
  (um por bolinha, com borda esfumada, e o resto), somados com `plus-lighter`: cada pedaço é desfocado
  uma vez, a respiração da bolinha é `transform` no pedaço dela e a da camada é `opacity` no grupo,
  as duas no compositor. Parado, refaz a luz de antes; respirando, a diferença medida contra a versão
  antiga (≤ 13/255, quase tudo ≤ 4) é do tamanho da que a própria versão antiga tinha entre dois
  caminhos de desenho do navegador (12/255); medido com as animações congeladas nos mesmos instantes,
  antiga × nova, em DPR 1 e 2. Ganho na mesa com a ficha aberta parada (CPU 4×): mestre 11–12 → 24–27 fps,
  jogador 18–19 → 46–50 fps.
  Por isso: o corte é **depois** do desfoque (cortar antes muda a cor onde branco e cor se misturam,
  porque o desfoque é em linearRGB); todo pedaço usa a caixa e o viewBox do diagrama inteiro (caixa
  menor em posição quebrada é arredondada ao pixel e desloca a luz); `transform-origin` da bolinha é
  calculado em `cqw`/`cqh` (a raiz é contêiner de tamanho, então ela precisa de altura definida);
  um desfoque por camada serve a todos os pedaços e um `clip-path` em CSS limita cada pedaço ao seu
  quadrado (sem ele o navegador cria camadas do tamanho do desfoque e o custo por quadro dobra).
  A borda esfumada das máscaras é um gradiente radial com o perfil exato do disco desfocado
  (`featherProfile`), não um `feGaussianBlur` na máscara: um desfoque a menos por pedaço.
- **Bitmaps** (2026-12, reabrir a ficha): `display: none` apaga o que estava desenhado, e reabrir
  refazia um desfoque por pedaço (dezenas por diagrama): o quadro de abrir ficou pior que o de antes do
  corte. Agora, depois do primeiro desenho, `glowBitmaps` desenha cada pedaço uma vez em canvas (a luz
  da camada pelo mesmo SVG, já desfocada, vezes a máscara do pedaço) e o pedaço passa a mostrar só a
  imagem no fundo (BMP em blob URL: o PNG levava segundos por pedaço). Reabrir passa a copiar imagens. Regras: até os
  bitmaps ficarem prontos, e sempre que o desenho muda (pintura, cor), vale o vetorial, nunca bitmap
  de desenho antigo; o tamanho guardado é o último visível, então mudança com a ficha fechada já
  prepara os bitmaps do tamanho em que ela vai abrir; o `<div>` do pedaço é o **mesmo** nos dois modos
  (trocar de elemento remontava a bolinha: a respiração recomeçava e o inchaço caía, um salto visível
  ~1,5 s depois de aparecer e a cada pintura nova); com o bitmap ele vira a caixa do pedaço (camada
  grande dobra o custo do quadro parado; dezenas de `<svg>` custavam layout ao reabrir), posicionado
  com `translate` em `cqw`/`cqh` (com `left`/`top` o layout arredonda ao pixel e a luz desloca) e com
  `transform-origin` em % da caixa. **Memória:** cada camada é desenhada com no máximo
  `PIXELS_PER_SIGMA` pixels por σ do desfoque (a luz desfocada não tem detalhe menor) e o navegador
  estica; a ficha do jogador na mesa em DPR 2 caiu de 21 MB de bitmaps (+175 MB no Chrome) para 4 MB
  (+87, contra +34 da versão antiga). Tudo o que uma geração cria é revogado se ela não chega ao fim
  (cancelada por pintura nova, tamanho novo ou desmontagem). Os bitmaps só
  são feitos com o desenho parado por `GLOW_BITMAP_DELAY_MS` (nem durante o abrir da ficha, nem a cada
  clique da edição), um pedaço por tarefa, e param com o diagrama fora da tela (a ficha fechada não
  custa nada; um diagrama abaixo da dobra fica no vetorial até aparecer). Medido com as animações
  congeladas: diferença ≤ 12/255 contra a versão de antes do corte (a mesma que a própria versão antiga
  tem entre dois caminhos de desenho). Exceção conhecida: no pico do inchaço (×1,13) chega a 16–17/255
  na borda do halo da bolinha que incha, porque escalar o pedaço já desfocado alarga o desfoque junto
  (a versão antiga desfocava a bolinha maior com o mesmo σ); é do corte depois do desfoque, não dos
  bitmaps (sem o limite de resolução: 16).
- **Reaparecer** (ficha que sai de `display: none`): o primeiro quadro já leva estilo e layout da ficha
  inteira, então a luz fica fora dele (`data-held` → `.glow { display: none }`) e entra no quadro
  seguinte; ela está apagada nesse começo (a ignição só a acende depois de
  `IGNITION_GLOW_DELAY_SECONDS`), e `--late` (o tempo entre os dois quadros) é descontado dos atrasos
  da ignição e das respirações, que acendem e respiram no mesmo tempo de antes. Na mesa (CPU 4×,
  `perf.mjs`), maior quadro ao reabrir: mestre 117–250 ms, jogador 117–250 ms (antes do corte:
  200–350 e 117–367).
- **Pintado = cor, o resto = branco** (aceso, não apagado). A cor vai por cima, um pouco mais larga.
- **Vazamento de 32% é o padrão do módulo** (`BLEED_FRACTION`): quando o progresso chega numa bolinha,
  a cor avança 32% pelas linhas vizinhas não pintadas. Não é um ajuste de um diagrama só.
- **Cores só pelos aliases `diagram*`** de `tokens.ts` (8 de cor, mais
  `diagramMaskShow`/`diagramMaskHide`, cores técnicas das máscaras que nunca aparecem; todos apontando
  para a palette existente).
  Nada de hex aqui nem cor nova na palette.
- **`paint` precisa ser referência estável:** o componente é memoizado por referência; um objeto novo
  a cada render (literal inline no JSX) recalcula a pintura e redesenha o SVG à toa.
- `prefers-reduced-motion`: estado final, sem animação (`data-motion="off"`). Diagrama fora da tela
  pausa a animação.
