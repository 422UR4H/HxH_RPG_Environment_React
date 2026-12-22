# Diagramas com a luz — `features/diagrams/`

O losango físico, o mental e os princípios Nen aparecem na ficha e no painel de regras. A luz é uma
só peça (`GlowDiagram`) para os dois lugares parecerem o mesmo desenho e para a pintura de progresso
(feature futura) ter onde entrar. As regras valem aqui; por que foi decidido e a referência visual
aprovada (spike v7): spec §8, `System_X_System/docs/superpowers/specs/2026-11-11-sheet-rules-panel-design.md`.

## Peças

- `geometry.ts`: coordenadas do desenho. O anel Nen e os seis nós externos usam o mesmo raio e centro na entrada e no repouso.
- `ignitionTimeline.ts` calcula o percurso, os encontros e o brilho pelo tempo absoluto. `ignitionTextures.ts`
  prepara os degradês e `ignition.ts` desenha filamento e halo. `useIgnition.ts` administra o canvas
  temporário e usa os observadores do `GlowDiagram`. Ver [referência V4](../../../docs/superpowers/specs/2026-12-21-sheet-ignition-design.md).
- `paint.ts`: `parsePaintSpec` (texto do fence do Markdown) e `resolvePaint` (puro, testado).
- `glowLayers.ts`: as quatro camadas e os tempos da animação. Os números vieram da referência
  aprovada; mexer neles é mudar o visual aprovado.
- `GlowDiagram.tsx`: o desenho. Raiz `<div>` que preenche o contêiner (como o `<svg>` de antes, esticado
  a 100% pelos diagramas da ficha); dentro, um `<div class="layer">` por camada de luz (com o `<svg>` da
  luz vetorial, ou os pedaços com bitmap no fundo) e o `<svg>` do núcleo.
- `glowBitmaps.ts`: os pedaços da luz como bitmaps (ver "Bitmaps" abaixo); `featherProfile.ts`: o perfil
  exato da borda esfumada das máscaras (disco desfocado), usado como gradiente radial no canvas.

## Regras curtas

- **Uma luz por camada:** cada camada é o desfoque de todas as peças juntas, com a opacidade no grupo
  (nunca por peça), senão aparecem emendas.
- **Nada muda dentro de um desfoque** (2026-12, desempenho): bolinha respirando dentro do grupo borrado
  obrigava o navegador a desfocar a camada de novo a cada quadro (ficha aberta na mesa a 7–16 fps com
  CPU 4×). Agora (com os bitmaps prontos, ver abaixo; antes deles vale a luz de antes) a luz da camada
  é cortada **depois** do desfoque em pedaços por máscaras que somam 1
  (um por bolinha, com borda esfumada, e o resto), somados com `plus-lighter`: cada pedaço é desfocado
  uma vez, a respiração da bolinha é `transform` no pedaço dela e a da camada é `opacity` no grupo,
  as duas no compositor. Parado, refaz a luz de antes; respirando, a diferença medida contra a versão
  antiga (≤ 13/255, quase tudo ≤ 4) é do tamanho da que a própria versão antiga tinha entre dois
  caminhos de desenho do navegador (12/255); medido com as animações congeladas nos mesmos instantes,
  antiga × nova, em DPR 1 e 2. Ganho na mesa com a ficha aberta parada (Chrome headless, CPU 4×,
  `perf.mjs`, main × esta versão, 2026-12-04): mestre 8–9 → 35 fps, jogador 20 → 59–60 fps.
  Por isso: o corte é **depois** do desfoque (cortar antes muda a cor onde branco e cor se misturam,
  porque o desfoque é em linearRGB); a posição do pedaço é calculada em `cqw`/`cqh` (a raiz é
  contêiner de tamanho, então ela precisa de altura definida). A borda esfumada das máscaras é um
  gradiente radial com o perfil exato do disco desfocado (`featherProfile`), não um desfoque da máscara.
- **Bitmaps** (2026-12, reabrir a ficha): `display: none` apaga o que estava desenhado, e reabrir
  refazia um desfoque por pedaço (dezenas por diagrama): o quadro de abrir ficou pior que o de antes do
  corte. Agora, depois do primeiro desenho, `glowBitmaps` desenha cada pedaço uma vez em canvas (a luz
  da camada pelo mesmo SVG, já desfocada, vezes a máscara do pedaço) e o pedaço passa a mostrar só a
  imagem no fundo (BMP em blob URL: o PNG levava segundos por pedaço). Reabrir passa a copiar imagens. Regras: até os
  bitmaps ficarem prontos, e sempre que o desenho muda (pintura, cor), vale o vetorial, nunca bitmap
  de desenho antigo. O tamanho guardado é o último visível. **O vetorial é a luz de antes do corte** (um
  grupo desfocado por camada, bolinhas respirando dentro, sem máscara): o primeiro abrir da ficha monta
  quase o mesmo que antes (montar os pedaços mascarados ali, 4× o DOM e um desfoque por pedaço, deixou o
  primeiro abrir ~700 ms pior que o main). "Quase": cada camada ganha um `<div>` e um `<svg>` próprios
  e o CSS tem 7 regras a mais, ~100 ms a mais de render do React no dev (CPU 4×), quase tudo do
  styled-components de dev, que reanalisa a `<style>` inteira a cada regra nova; em produção ele usa
  `insertRule`. Na mesa isso não aparece: o mestre vê a ficha pintada ~600 ms antes que no main, porque
  o clique não re-renderiza mais a página nem o mapa (A/B sem perfilador, 2026-12-04, em
  `.superpowers/perf/before-after.md`). Os `<div>` das bolinhas entram quando a primeira geração
  começa (não no quadro em que a ficha abre), vazios e fora do desenho (`display: none`: nem estilo nem
  animação), e daí em diante ficam sempre montados; na troca, `alignBeads` põe a
  respiração deles no passo da camada (todas nasceram juntas) e o inchaço em curso, no ponto em que
  está, antes do primeiro quadro com a imagem; o mesmo vale para a luz vetorial que volta numa
  pintura nova. Sem isso a bolinha dava um salto ~1,5 s depois de aparecer e a cada pintura nova. A
  respiração que recomeça depois de um inchaço (inclusive o interrompido ao sair da tela) é guardada
  no passo da camada, não no relógio da página: pausado fora da tela, o navegador empurra o início
  de todas as animações pelo tempo da pausa, e um tempo absoluto faria a bolinha saltar na troca.
  Medido no navegador: 0 ms de diferença de passo na troca; o inchaço entra até 2 quadros adiantado
  (≤ 0,6% de escala). Com o bitmap o pedaço é a caixa dele (camada grande dobra o custo do quadro
  parado), posicionado com `translate` em `cqw`/`cqh` (com `left`/`top` o layout arredonda ao pixel e a
  luz desloca) e com `transform-origin` em % da caixa. O SVG de cada camada só é lido para os bitmaps
  depois da espera, nunca no quadro em que a ficha abre. **Memória:** cada camada é desenhada com no máximo
  `PIXELS_PER_SIGMA` pixels por σ do desfoque (a luz desfocada não tem detalhe menor) e o navegador
  estica; a ficha do jogador na mesa em DPR 2 caiu de 21 MB de bitmaps (+175 MB no Chrome) para 4 MB
  (+87, contra +34 da versão antiga). Tudo o que uma geração cria é revogado se ela não chega ao fim
  (cancelada por pintura nova, tamanho novo ou desmontagem). Os bitmaps só
  da primeira entrada com traçado substituem uma camada de cada vez. Cada camada instalada passa a
  pertencer ao componente, que libera suas URLs ao trocar a geração ou desmontar. No redimensionamento
  a troca espera todas as imagens novas, para nunca perder uma camada pronta. Os bitmaps
  são feitos após `GLOW_BITMAP_DELAY_MS`, um pedaço por vez, com espera por tempo ocioso limitada a
  24 ms e decodificação individual. A montagem dos pedaços, a leitura do SVG e a geração das imagens
  esperam o diagrama ficar visível e terminar o traçado. Isso vale mesmo se a espera já venceu com o
  capítulo das regras fora da tela. A geração pausa com o diagrama fora da tela (a ficha fechada não
  custa nada; um diagrama abaixo da dobra fica no vetorial até aparecer). Medido com as animações
  congeladas: diferença ≤ 12/255 contra a versão de antes do corte (a mesma que a própria versão antiga
  tem entre dois caminhos de desenho). Exceção conhecida: no pico do inchaço (×1,13) chega a 16–17/255
  na borda do halo da bolinha que incha, porque escalar o pedaço já desfocado alarga o desfoque junto
  (a versão antiga desfocava a bolinha maior com o mesmo σ); é do corte depois do desfoque, não dos
  bitmaps (sem o limite de resolução: 16).
- **Entrada com pintura inteira** (V4). Os dois lados dos losangos descem em 850 ms. No Nen, Ten
  dispara os percursos e o círculo dá uma volta desde Shu em sentido horário até fechar o desenho
  de 1.900 ms. Os nós acendem no centro e o brilho decai em 885 ms após o pico. Só o fechamento se
  antecipa até a borda do último nó. O Nen tem um único pico ao voltar a Shu, sem o reforço de
  32 ms que precede o fechamento dos losangos. No contato o canvas se sobrepõe ao desenho definitivo
  e perde opacidade em 1.470 ms no compositor, sem novos desenhos. Mental e Nen usam `screen` nessa
  transição. O físico usa composição normal e `diagramPhysicalWarm` no clarão dos nós para preservar
  o vermelho. Os degradês do traçado usam de 13 a 19 paradas por perfil, com erro de alfa de até
  1/255 nas 61 amostras de cada perfil. O canvas nunca intercepta cliques.
  A resolução do canvas é limitada a DPR 2,5 e 1.480 px no lado maior. Só os perfis numéricos
  sobrevivem ao descarte. A pintura parcial ou a falta de suporte a animações do navegador
  usa a entrada vetorial. Se o canvas falhar na hora de desenhar, a ficha mostra o estado final.
- **Reaparecer** depois de `display: none` reinicia o traçado. Rolar para fora da tela apenas pausa
  o traçado ou a dissipação. Na entrada vetorial, `data-held` adia a luz um quadro e `--late`
  desconta esse intervalo das animações. Com movimento reduzido, inclusive se ativado durante a
  entrada, o desenho aceso aparece de imediato.
- **Pintado = cor, o resto = branco** (aceso, não apagado). A cor vai por cima, um pouco mais larga.
- **Filamento branco contínuo:** o núcleo branco das linhas atravessa a bolinha até o centro e emenda
  com o disco branco dela, sem quebra. Bolinha de aresta (médio) brilha menos que a de vértice, na
  proporção do raio.
- **Cor de cada diagrama** (2026-11-11): físico `diagramPhysical` (red600), mental `diagramMental`
  (purple500), princípios Nen `diagramNen` (blue400). A luz não pintada é branca, com halo
  `diagramLightHalo` (neutral300), porque um halo branco com os mesmos valores lê muito mais forte
  que um colorido.
- **Losango mental** = os vértices do físico **sem** as quatro contas de aresta (atributo mental não
  tem médio); `mental_lozenge.svg` não é usado.
- **Na ficha** os três diagramas vêm **inteiros pintados**, com o mesmo movimento do painel; rótulos,
  números, botões +/− e posições ficam como estavam (zona pixel-tuned). **No painel de regras** a luz
  fica sob as mesmas siglas, mas números e centro da habilidade ficam escondidos.
- **Movimento:** ignição ao aparecer (linhas se desenham, bolinhas surgem em sequência), depois cada
  camada respira devagar, cada bolinha pulsa ≤ ±5% no próprio ritmo e, a cada ~2 s, uma bolinha
  abre o halo (≤ +13%) e volta. Tempos e amplitudes do repouso em `glowLayers.ts`. Com
  `prefers-reduced-motion`, o estado final já aceso, sem ignição nem respiração (`GlowDiagram`).
- **Vazamento de 32% é o padrão do módulo** (`BLEED_FRACTION`): quando o progresso chega numa bolinha,
  a cor avança 32% pelas linhas vizinhas não pintadas. Não é um ajuste de um diagrama só.
- **Cores só pelos aliases `diagram*`** de `tokens.ts` (8 de cor, mais o genérico `maskShow`, a cor
  técnica das máscaras que nunca aparece; todos apontando para a palette existente).
  Nada de hex aqui nem cor nova na palette.
- **`paint` precisa ser referência estável:** o componente é memoizado por referência; um objeto novo
  a cada render (literal inline no JSX) recalcula a pintura e redesenha o SVG à toa.
- `prefers-reduced-motion`: estado final, sem animação (`data-motion="off"`). Diagrama fora da tela
  pausa a animação.
