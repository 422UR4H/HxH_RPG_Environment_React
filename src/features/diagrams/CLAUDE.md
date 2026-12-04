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
  a 100% pelos diagramas da ficha); dentro, um `<svg>` por pedaço de luz e o `<svg>` do núcleo, todos
  com a caixa e o viewBox do diagrama.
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
  Preço conhecido: o desenho tem ~4× mais elementos, então o primeiro quadro ao (re)abrir a ficha
  (que sai de `display: none`) custa mais (~+75 ms com CPU 4× para os três diagramas); depois disso
  cada quadro custa bem menos.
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
