# Layout da mesa (F1)

Referência de onde cada zona da partida fica, por papel e tamanho de tela. Vem depois de
`combate-polimento-mesa.md`. Código: `src/styles/breakpoints.ts`,
`src/components/templates/MatchStageTemplate(.styles).ts(x)`,
`src/features/match/combat/useMatchLayout.ts` e `useStageOverlays.ts`.

## Tamanhos

A mesa não se separa pela largura, e sim pela **orientação**: em pé, todo aparelho até 1279 px usa
o layout **empilhado** do celular (mapa em cima, painel embaixo, navegação deitada no rodapé), para
mestre e jogador. Colunas laterais (navegação em pé à esquerda, painel e fila em coluna) só existem
**deitado** e em telas de **1280 px ou mais** (decisão do dono, 2026-11-27: o tablet dele, um Galaxy
Tab S9, mede 753 px CSS em pé).

| Nome | Regra (`breakpoints.ts`) |
|---|---|
| Empilhado | não `SIDE_LAYOUT_QUERY`: em pé e < 1280 |
| Celular em pé | empilhado, < 600 (`TABLET_PORTRAIT_MIN_WIDTH`) |
| Tablet em pé | empilhado, ≥ 600 (`TABLET_PORTRAIT_QUERY`, `media.tabletPortrait`) |
| Colunas laterais | `SIDE_LAYOUT_QUERY` = `(orientation: landscape), (min-width: 1280px)` (`media.side`) |
| Colunas abaixo de 1280 | `SIDE_BELOW_ASIDE_UP_QUERY` (`media.sideBelowAsideUp`): onde, com o celular deitado, a ficha do mestre toma o lugar da coluna |
| Celular deitado | `(orientation: landscape) and (max-height: 540px)` — também é `side`; vale sobre os outros |
| Duas colunas (mestre) | `LANDSCAPE_TWO_COLUMN_QUERY` (`media.landscapeTwoColumns`): celular deitado sem altura para dividir (< 500) e com ≥ 1152 de largura |
| Duas colunas compactas (mestre) | `LANDSCAPE_TWO_COLUMN_COMPACT_QUERY` (`media.landscapeTwoColumnsCompact`): celular deitado sem altura para dividir (< 500) e de 872 a 1151.98 de largura |
| Empilhado largo (mestre) | `STACKED_WIDE_QUERY` (`media.stackedWide`): em pé, 900–1279.98 |
| Computador | `side`, 1280–1599 (`asideUp`) |
| Widescreen | `side`, ≥ 1600 (`wideUp`) |

O CSS é mobile-first: a base é o celular em pé; `media.tabletPortrait` e `media.side` sobrescrevem,
e as regras do celular deitado vêm por último. No jsdom todo `matchMedia` responde falso, e isso é o
celular em pé. Todo teto de faixa que termina antes de 1280 é `1279.98px` (derivado de
`breakpoints.asideUp`), não `1279px`: com largura fracionária (zoom da página), 1279.5 px não casaria
com nenhuma das duas regras e o CSS discordaria do hook. O teste "the template's CSS queries agree
with the hook" (`useMatchLayout.test.ts`) passa uma lista de telas pelas queries exportadas e pelo
hook e exige que concordem. Breakpoints com nome (`tabletUp` 768, `railUp` 1024, `asideUp` 1280, `wideUp` 1600),
nunca número solto; `tabletUp` e `media.phone` continuam dimensionando peças do header (pílula,
barra, controles do mestre), não o layout. O celular deitado é reconhecido pela **altura**
(`LANDSCAPE_PHONE_QUERY`), não pela largura: os Androids comuns deitados medem 640–740 px, e o
iPhone, mais. Por isso "vale sobre os outros": uma janela de computador baixa (540 px de altura ou
menos, ex.: DevTools acoplado embaixo) também ganha o layout de celular deitado. Uma janela deitada
mais alta que isso, mesmo estreita (ex.: 900 × 700), usa as regras de `side`.

## Larguras (px)

As colunas têm as medidas do computador em todo tamanho com colunas laterais: não encolhem no
tablet deitado nem no celular deitado. Os números moram em `breakpoints.ts` (`MASTER_COLUMN_WIDTH`
320, `ASIDE_WIDTH` 280, `ASIDE_NARROW_WIDTH` 200, `RAIL_WIDTH` 72, `QUEUE_COLUMN_WIDTH` 240,
`MAP_MIN_WIDTH` 320, `COMPACT_QUEUE_COLUMN_WIDTH` 200, `COMPACT_MASTER_COLUMN_WIDTH` 280) e em `MatchStageTemplate.styles.ts` (`PLAYER_COLUMN_WIDTH` 340,
`SHEET_COLUMN_WIDTH` 340); a página passa a largura da coluna da esquerda ao template pela prop
`columnWidth` e ao `useMatchLayout({ columnWidth, queue })`.

**A largura do Histórico sai do espaço do mapa** (dono, 2026-11-28): 280, a menos que, descontados a
navegação (72), as colunas à esquerda e os 280, sobrem menos de `MAP_MIN_WIDTH` (320) de mapa; aí
200. A query é `asideNarrowQuery(colunasÀEsquerda)` (só deitado): mestre abaixo de 992, jogador
abaixo de 1012, mestre em duas colunas regulares abaixo de 1232 (nas compactas o Histórico nem tem coluna, ver abaixo). Exemplos: o celular do dono deitado (907)
fica com 200 (por cima do mapa); 1024×768, o Tab S9 em pé, o monitor em pé e o computador ficam com 280.

| Zona | Celular em pé | Tablet em pé | Celular deitado | Deitado < 1280 (tablet, janela) | Computador | Widescreen |
|---|---|---|---|---|---|---|
| Navegação | rodapé 66 (jogador), 56 (mestre) | idem | coluna 72 | coluna 72 | coluna 72 | coluna 72 |
| Painel do mestre | metade da altura, fixo | idem | coluna 320 (280 nas compactas) | coluna 320, metade de cima | coluna 320, metade de cima | coluna 320 |
| Fila do mestre | aba do painel | aba do painel; a partir de 900, coluna 320 à esquerda do painel de baixo | metade de baixo (320) se dividir (≥ 500 de altura); senão coluna 240 em duas colunas (≥ 1152); senão coluna 200 nas compactas (872–1151); senão aba | metade de baixo (320) | metade de baixo (320) | coluna 240, à esquerda do painel |
| Painel do jogador | cartão por cima do mapa | cartão por cima do mapa | coluna 340 | coluna 340 | coluna 340 | coluna 340 |
| Ficha do mestre | folha | folha | no lugar da coluna, 340 | no lugar da coluna, 340 | caixa `clamp(340px, 100% − 300px, 420px)` | idem |
| Ficha do jogador | folha | folha | no painel (340) | no painel (340) | no painel, 420 | caixa `clamp(…)` |
| Histórico | gaveta `min(86%, 280px)` | coluna 280 na faixa do mapa | 280 ou 200 (pelo mapa) | 280 ou 200 (pelo mapa) | coluna 280 | coluna 280 |

**Dividir no celular deitado (mestre):** só com altura ≥ 500 px (`LANDSCAPE_SPLIT_MIN_HEIGHT`, era
400): a metade de baixo precisa de altura para a lista da fila, e o celular do dono (427 em tela
cheia, no web app com manifest `display: "fullscreen"`; 303 no navegador) não a tem. Sem altura:
- de **872 a 1151 px** (o celular do dono, 907), **duas colunas compactas** (experimento do dono,
  2026-12-02): fila de 200 à esquerda, sempre à mostra, e painel de 280 ao lado, com o mapa de pelo
  menos 320 (72 + 200 + 280 + 320 = 872). O Histórico **não tem coluna** nesse modo: só abre por cima
  do mapa (`expanded`), sem botão de largura, e tocar fora fecha. A ficha abre na coluna do painel
  (340; o mapa fica então com 295 em 907). O topo da fila quebra linha (`Turn` com `flex-wrap`): os
  dois botões não cabem lado a lado em 176 px. A cabeça do painel (círculo e barras de vida) cabe
  em 280 sem ajuste;
- a partir de **1152 px**, **duas colunas regulares** como no widescreen (fila 240, painel em coluna
  `auto`: a ficha de 340 alarga a própria coluna em vez de cobrir o mapa, e a fila continua à mostra
  com ela aberta);
- abaixo de 872, uma seção por vez, com 4 itens na navegação (Fila · Ficha · Agir · Partida).

**Empilhado largo (mestre, em pé de 900 a 1279 px, como um monitor em pé):** a fila mora à esquerda
do painel de baixo (coluna 320), sem cobrir o mapa; a Fila sai da navegação, como com
a fila fixa.

**Empilhado, mestre:** mapa e painel com a mesma altura (`panelHalf`); o painel nunca fecha, não
tem X e rola por dentro.

## Quem decide o quê

- **`MatchStageTemplate` (+ `.styles.ts`)** decide ONDE cada zona fica, só com CSS (grid por
  media query). Rodapé e coluna são o mesmo `rail`: quem o deita é o CSS, não um ramo de JS.
  A grade reserva 66 px no jogador (`playerRail`, mesmo sem personagem) e 56 px no mestre.
  As medidas vêm de `cardSheet.ts` (`PLAYER_RAIL_HEIGHT` e `RAIL_BAR_HEIGHT`).
- **`useMatchLayout({ columnWidth, queue })`** decide O QUE vai em cada zona: `stacked` (empilhado:
  `!side`), `landscape` (celular deitado), `landscapeSplit`, `twoColumns`, `twoColumnsCompact`, `stackedWide`, `wide`,
  `asideNarrow` (o Histórico de 200), `asideIsDrawer` (`stacked && !tabletPortrait`),
  `sheetReplacesColumn` (a ficha do mestre toma o lugar da coluna: `side && (landscape || !asideUp)`).
  `queueIsSplit(layout)` diz se a fila do mestre é fixa
  (`(!stacked && (!landscape || landscapeSplit || twoColumns || twoColumnsCompact)) || stackedWide`).
- **Páginas** (`GameMasterPage`, `GamePlayerPage`) escolhem os itens da navegação, o conteúdo do
  painel e a seção ativa a partir do layout.
- **`useStageOverlays({ columnWidth, queue, panelFixed })`** guarda `panelOpen` e o modo do
  Histórico (`asideMode`, ver "Histórico em coluna"; `asideOpen` = modo ≠ `closed`). "Abrir um fecha o outro"
  vale só onde o Histórico é gaveta (`asideIsDrawer`, celular em pé); no tablet em pé e com colunas
  laterais o Histórico convive com tudo. Com `panelFixed` (mestre) o painel está sempre aberto.
  Inicial: painel aberto onde é coluna (`!stacked`); Histórico aberto só a partir de `asideUp` e
  nunca no celular deitado. O hook também guarda `sheetOpen`/`setSheetOpen` com a mesma regra: onde
  há gaveta, abrir a ficha fecha a gaveta e abrir a gaveta fecha a ficha (fechar nunca mexe na
  outra); fora dali não se acoplam. As duas páginas usam o hook em vez de estado próprio.

## Desempenho: o que re-renderiza a mesa

Meta (dono, 2026-12-03): consumir só o recurso que a mesa precisa, sem número-alvo e sem otimizar além da
conta; otimização não muda comportamento nem visual (uma troca "mais rápido, mas muda X" vai para o dono
decidir). A respiração de cada bolinha dos diagramas fica.

Regra: a página (`GameMasterPage`/`GamePlayerPage`) re-renderiza por estado da partida (reducer, WS,
consultas) e por interação. O tique do relógio não re-renderiza a página; abrir ou fechar a ficha, o
Histórico ou o cartão re-renderiza a página, mas não o mapa, a ficha, o Histórico nem o painel.

- **Relógio:** o valor vivo mora no `storyClockStore`, fora do estado da página; a cada segundo só os
  widgets do relógio re-renderizam (`relogio-da-historia.md`, "`storyClockStore`").
- **`memo`:** o mapa (`TacticalMapViewer`), a ficha (`MatchSheetPanel`), o conteúdo do Histórico e da aba
  Personagens e o painel (`MasterQueuePanel`, `MasterActPanel`, `PlayerActionPanel` e vizinhos) são `memo`.
  Detalhes nas seções "Ficha" e "Histórico em coluna" e em `painel-de-acao.md`.
- **Props estáveis, senão o `memo` não vale nada:** objeto e lista com `useMemo`; handler de evento (toque,
  soltura, clique) com `useLatestCallback` (`src/hooks/useLatestCallback.ts`); função chamada **durante o
  render** com `useCallback` e dependências completas (ali o `useLatestCallback` vê a closure do render
  anterior). `{}`, `[]` ou `() => {}` literal, ou prop transitória de `styled-components` nova a cada render,
  derrubam o `memo` sem erro nenhum.
- **Por quê:** cada render da página re-renderizava o mapa e a ficha inteiros. Medido em 2026-12-04 no
  Chrome headless com CPU 4× (1280×800, `perf.mjs`), no mestre: reabrir ou fechar a ficha custava
  0,14–0,33 s de React, a 8–14 quadros por segundo; agora 0,02–0,05 s, a 22–50 quadros por segundo.
- **Luz dos diagramas.** Um canvas temporário traça a entrada da ficha. Sai depois de dissipar o
  brilho sobre a luz definitiva. Em repouso, a luz é desenhada uma vez por pedaço e a respiração fica
  no compositor. A rolagem pausa a entrada fora da tela, fechar a ficha a descarta e reabrir refaz
  só o traçado se as imagens já estiverem prontas. Ver `src/features/diagrams/CLAUDE.md`.
- **Como medir:** os testes de contagem nas páginas (`src/pages/__tests__/GameMasterPage.test.tsx` e
  `GamePlayerPage.test.tsx`, blocos "sheet isolation", "panel and aside isolation", "map isolation" e "does not
  re-render the … page while the story clock runs") contam renders do filho memorizado antes e depois da ação.
  Passou prop nova a um deles: rode esses testes; uma prop instável faz a contagem subir. Tempo de verdade,
  só no browser (Profiler do React DevTools, CPU 4× mais lenta no Chrome).

## Sem o "voltar" do navegador por gesto

Enquanto a mesa está montada, `html`, `body` e `#root` têm `overscroll-behavior-x: none`
(`MatchOverscrollGuard`, `createGlobalStyle` do `MatchStageTemplate`; fora da mesa nada muda). Sem isso, no
Chrome do Android, arrastar de lado uma faixa que não tem o que rolar (avatares dos alvos, pílulas de alvo,
faixa da coluna esquerda) chegava à página e virava voltar/avançar (2026-12-03). Nenhuma rolagem horizontal
da mesa depende de passar o gesto adiante.

## Pilha de camadas (z-index)

Barra geral e botão de enquadrar do mapa 30 · pílula do relógio 40 · cartão do painel do
jogador 45 (por trás da navegação) · avisos do palco 50 · painel
do relógio 52 · folha de status atrás da ficha (e o véu dela) 52 · véu da ficha 53 · ficha (folha ou caixa) 54 · navegação e véus do painel/gaveta 55 ·
gaveta do Histórico 60. A folha desce por trás da navegação e deixa 24 px de folga acima dela no fim da
rolagem. A superfície reserva 56 + 24 px. Na ficha do jogador, o corpo reserva mais 10 px para completar a
altura do rodapé. A folha de status do mestre continua de ponta a ponta, acima dos 56 px de navegação.

**Ficha × folha de status do mestre: quem abriu por último fica na frente.** As folhas de status
(`sheetFrame`, empilhado e celular deitado) moram na camada da ficha (54, véu em 53) e vencem pela ordem do
DOM. Quando a ficha abre com uma tela de status aberta, a página (`GameMasterPage`, que nota a virada de
`sheetOpen` no render) marca a status como "atrás" (`statusStack.ts`): a folha e o véu dela descem para 52
(`SHEET_BEHIND_Z_INDEX`), abaixo do véu da ficha, e o véu da status para de pegar toque, então tocar fora
fecha a ficha, não a status. A folha de trás fica `inert`: sai do Tab e do leitor de tela, e as bordas que
aparecem além da ficha não pegam toque. Fechada a ficha (ou aberta outra tela de status), a status volta à frente. A
janela central do computador (100) é modal e não muda.

## Ficha

- **Folha (empilhado, mestre e jogador)** — A margem de cada lado mede 12 px abaixo de 600 px de largura e
  16 px no tablet em pé. A folha tem cantos de 22 px em cima e passa por trás do rodapé.
  Ela **se arrasta inteira**, como o cartão do jogador (dono, 2026-12-01), sem rolagem interna nem barra. Abre com o topo a 20% da altura abaixo do header (carregando ou não,
  `sheetInitial`), sobe por trás do header até o fim do conteúdo + 24 px, desce e, abaixo de 96 px, **fecha**
  (`onDismissSheet`). **A inércia do dedo é do navegador, com dois ímãs** (`holdsCoast`, só a ficha; dono,
  2026-12-04, 2.ª rodada: "quero algo que deslize naturalmente"; "não deve ser obrigatório ela fechar se passar do
  tamanho padrão"; "ela não deve passar e voltar"). Solta, a ficha para onde a inércia nativa parar, inclusive abaixo
  da altura inicial; o código só entra quando ela chega a um ímã (`coastAction`, avaliado a cada quadro da inércia e
  no `touchend`, este só se a zona rolou durante o toque: o gesto que um controle de dentro comeu não fecha nem puxa):
  - **ímã da altura inicial:** num gesto que começou acima dela, quando a ficha entra na faixa (até
    `SHEET_SNAP_ABOVE` = 80 px acima da inicial) e a inércia pararia até 80 px acima ou até `SHEET_SNAP_BELOW` = 60 px
    abaixo dela, a rolagem nativa para (`overflow-y: hidden`) e a ficha desliza até parar **exatamente na inicial**,
    freando por igual a partir da velocidade da inércia (`glideAt` + `glideDuration`, no máximo
    `SHEET_GLIDE_MAX_MS` = 450 ms); o congelamento e o primeiro passo
    vão no mesmo quadro (sem o quadro parado que dava a "tremida"). Só se frear até a linha não for mais brusco que a
    inércia (passaria da linha no máximo o que ainda falta até ela). Solta sem movimento (abaixo de
    `SHEET_SNAP_MIN_SPEED` = 0,05 px/ms, a inércia mínima do Android) ou tocada, fica onde está.
  - **ímã do fechar:** solta, a ficha que **passa** de `SHEET_CLOSE_SNAP` = 160 px descendo (o quadro da inércia que
    cruza a linha, ou o soltar ali de um dedo que vinha descendo) fecha dali, continuando o movimento no mesmo quadro.
    Sem previsão: fechar sem querer é o pior erro, e uma inércia que pararia a 227 px para a 227 px (a previsão que
    houve fechava esta; medido). Um dedo que subia a ficha de volta e soltou abaixo de 160 não fecha. A descida: a descida parte da velocidade da inércia e some ainda andando, a `max(70% dela,
    SHEET_CLOSE_EXIT_SPEED = 1 px/ms)` (`sheetMotionAt` com `velocity`), sem o rabo quase parado do fim; o primeiro
    passo anda um quadro da tela medido (`frameGap`, 8 ms a 120 Hz). A ficha avisa a página (`onDismissSheet`) ao
    começar a descer, para o véu sumir junto, como o cartão da ação (`painel-de-acao.md`).
  - o resto (inércia que vai bem além da inicial e não chega a 160) para onde parar.
  A velocidade da inércia é a dos últimos quadros dela (`coastVelocity`, 34 ms, no mínimo os dois últimos); até ela ter
  dois quadros, vale a do dedo ao soltar (`releaseVelocity`, últimos 100 ms), e a distância que ela ainda anda sai da
  curva do Chrome (`flingDistance`, `ui::FlingCurve`). As constantes moram em `cardSheet.ts`, com nome e comentário,
  para ajuste fino. Nada nunca a puxa de volta para cima: se a inércia passou da inicial antes de o congelamento valer,
  a ficha para ali (sem fechar), e a descida que continua um gesto nunca sobe (`min` com o `scrollTop`).
  **Por quê:** a rolagem nativa corre no compositor e o JS só a vê depois de andar. A 1.ª rodada decidia tudo no
  `touchend` e trocava a inércia pela animação no ato; com a previsão errando no Android, arraste fraco ia para "fechar"
  numa curva de até 240 ms (a ficha "tremia e fechava rapidão"). A regra antiga de todas (`coastFloor`/`coastLands`
  para o dedo) a segurava na linha durante o caminho, o que só corrigia depois de passar (afundava e voltava). O
  `touchend` depois de uma rolagem não é cancelável no Chrome e escrever o `scrollTop` não para a inércia: só o
  `overflow-y: hidden` para (medido no headless). Com o dedo na tela ela desce e fecha abaixo de
  96 px. A roda para na inicial por rajada (pausa de 250 ms = outra; medido: não passa dela). O teclado (Home,
  PageUp, seta para cima, Shift+Espaço) também para na altura inicial, ou onde ela já estava se mais baixa, e
  passava dela e voltava como o dedo: a tecla é tratada no `keydown` (cancelado) e a ficha rola daqui com
  `scrollTo` até o limite; campos, o Espaço de um botão e widgets compostos ficam com a tecla. Fechada com o foco dentro, ele vai para o item "Ficha"
  (`onSheetFocusLost`). A roda que começou nela segue dela sobre tudo o que está debaixo da janela (o `Middle`: no mestre, o painel também). Cada abertura volta à altura inicial. É o mesmo `useCardSheet` (ver "O cartão que se
  arrasta" em `painel-de-acao.md`): a `SheetZone` é a janela, do header ao fim da tela, sem toque; dentro dela,
  `CardSpacer` + `SheetSurface` (a folha). Uma seção que fecha com a folha no limite a faz descer até o limite
  novo. X vermelho de 36 px (`CloseButton` + `iconButtonFx(1.15)`), `top: -10px; right: -5px`, dentro da
  folha: vai junto com ela (na altura inicial está à vista; erguida além do header, fecha-se arrastando, por "Ficha" ou tocando no mapa).
  Com a folha baixa, o mapa descoberto continua com o véu (o toque fecha e não seleciona nada); o painel do
  mestre descoberto responde ao toque. Girar a tela para colunas a encaixa na coluna; de volta, abre na inicial.
- **No lugar da coluna (mestre, deitado abaixo de 1280 px e no celular deitado):** rola por dentro
  (`SheetBody`, o trilho da barra 22 px abaixo do topo). Aberta, a ficha ocupa
  a coluna da esquerda e o painel e a fila somem enquanto ela está aberta. 340 px, a altura toda,
  encaixada: sem sombra, sem canto arredondado, `border-right`. Sem X. O mapa ao lado é o mesmo
  palco de sempre (o Histórico de 280 continua à direita, nada sobreposto). A regra é do CSS
  (`sheet` + `sheetOpen` presentes), não do papel: o jogador só passa a ficha ao template no
  empilhado e no widescreen, então na prática só o mestre cai nela.
- **Caixa (a partir de 1280 px, fora do celular deitado):** altura do palco, colada à esquerda do
  mapa, **por cima do mapa sem deslocá-lo**, sem cantos arredondados, `border-right` e sombra à
  direita. Rola por dentro. Sem X.
- **Movimento:** a folha sobe do rodapé ao abrir e desce ao fechar, o mesmo do cartão (`docs/dev/match/painel-de-acao.md`, "Movimento").
- **Desempenho:** a ficha fica montada e, fechada, escondida com `display: none` (sem rebusca nem
  montagem ao abrir). `MatchSheetPanel` é `memo` com props estáveis (`liveVitals` = `state.vitals[id]`, que o
  reducer só troca quando as barras daquele personagem mudam): abrir, fechar e o resto da página não a
  re-renderizam; trocar de personagem, as barras ao vivo e a rebusca na reconexão, sim. O `display: none`
  fica de propósito: escondida assim, a respiração dos diagramas não roda (com `visibility: hidden` ela
  continuaria custando com a ficha fechada), e o que resta de estilo/layout ao reabrir é pequeno (medido em
  2026-12-04, CPU 4× mais lenta: ~0,1–0,3 s no mestre e no jogador, junto do movimento).
- **Fechar:** tocar de novo em "Ficha", tocar no mapa (fecha e NÃO seleciona nada; é o
  `SheetScrim`, transparente; o toque que a abriu não a fecha: `swallowGhostPress` a cada abertura) ou, na folha, o X e arrastá-la até o rodapé.
- **De quem é:** jogador = sempre o próprio personagem. Mestre = o último personagem tocado no mapa,
  escolhido no "Agir por" ou aberto pelo card da aba Personagens do Histórico.
- **Espera (mestre sem personagem):** tocar em "Ficha" não abre nada; o item fica marcado e a dica
  `${verb} numa peça para ver a ficha.` substitui as dicas do mapa (`MapHint`). A peça tocada abre a
  ficha (e só isso). Tocar no mapa fora de uma peça, numa parede ou de novo em "Ficha" desiste.
- No empilhado, escolher outra seção da navegação fecha a folha (ela cobriria o painel); onde a
  ficha toma o lugar da coluna (`sheetReplacesColumn`), escolher uma seção também fecha a ficha
  e mostra a seção. Abrir a gaveta do Histórico (celular em pé) fecha a folha e, no mestre, também desiste da espera. Entrar na escolha da casa (queda
  ou fuga) também desiste da espera. Se o último personagem tocado saiu da partida, "Ficha" age como
  sem nenhum (espera uma peça).
- Onde a ficha é folha ou caixa, "Ficha" abre/fecha a ficha e não troca o painel (no empilhado,
  abrir a folha fecha o painel de Ação do jogador).

## Painel do jogador (cartão)

Empilhado, o painel de ação do jogador é um **cartão por cima do mapa**. Ocupa a mesma largura da ficha,
inclusive com o Histórico encaixado, e se arrasta inteiro do rodapé até por trás do header.
Abrir e fechar o cartão mantém o tamanho do mapa. O rodapé tem três itens, **Ficha · Ação · Inventário** (o último
desabilitado, "em breve"); com o cartão aberto, "Ação" vira o botão redondo "Enviar ação" num
recorte em "U" da barra. Com colunas é o painel lateral de 340, com o "Enviar ação" no pé. Tudo
sobre o cartão (círculo, o que o recolhe, recorte, limites) está em `painel-de-acao.md`.
O painel do mestre continua empurrando o mapa (`panelHalf`); só a cabeça do Agir passa por cima dele
(`panelHead`, ver `painel-de-acao.md`).

## Navegação do mestre

Sem fila fixa: `Fila · Ficha · Agir · Partida` (inicial: Fila). Com fila fixa (inclusive nas duas
colunas compactas): `Agir · Ficha · Partida` (inicial: Agir). Tocar no item ativo não fecha nada. "Personagens" não é
item de navegação: a lista de personagens existe uma vez só, na aba Personagens do Histórico (um só
`asideListRef` recebe as soltaduras do Arrumar e do "Adicionar à partida").

## Histórico em coluna

Com colunas laterais, coluna de 280 px, ou 200 onde o mapa ficaria com menos de 320 (ver
"Larguras"). No celular em pé é a gaveta com véu, `min(86%, 280px)`. Abre/fecha pelo botão
"Histórico" do header.

**Onde é 200: alternância 200 / 280 / escondido** (dono, 2026-11-28). `AsideMode` =
`closed | docked | expanded | expandedOverDocked` (`MatchStageTemplate.types.ts`):
- botão "Histórico" com ele fechado → `expanded`: 280 **por cima** do mapa, com sombra, sem coluna
  embaixo (a célula da grade fica com 0, o mapa não muda de tamanho); tocar fora → fecha;
- botão de largura (‹ "Ampliar o Histórico" / › "Reduzir o Histórico", a cavalo na borda esquerda da
  superfície: 56 px, 28 dentro do Histórico e 28 sobre o mapa (a seta visível, ~40 px, fica ~20 dentro e ~20 fora), no meio da altura, sem cobrir nenhuma aba) em `docked` → `expandedOverDocked`: a célula
  continua com 200 e a superfície de 280 vaza 80 px sobre o mapa; tocar fora → volta a 200;
- "Reduzir" em qualquer modo ampliado → `docked` (fixa em 200); "Histórico" com ele à mostra → fecha;
- o toque fora cai num véu transparente (`aside-expand-scrim`) que mata o `pointerdown`: não
  seleciona peça nem começa pan; ele cobre também a navegação (o primeiro toque só reduz);
- saindo da tela estreita (girou, redimensionou), os modos ampliados valem `docked` na leitura.
O CSS dos modos ampliados usa `&&`: o styled-components escreve as declarações soltas antes dos
blocos `@media`, e sem a especificidade dobrada a largura 0 e o z-index perdiam para a regra da
coluna. Na aba Personagens a 200 o botão "Adicionar à partida" fica "Adicionar" (`AddNpcPicker compact`; ele é um disclosure: seta que
gira com `aria-expanded` depois do rótulo, e aberto, botão + dica + cards ficam numa moldura de 1 px
`borderDivider` sobre `surfaceSidebar`, `data-add-npc` no contêiner), o
título "PERSONAGENS" encolhe por container query (`min(32px, 12.13cqi)`, 32 a 280) e o selo "Fora do
mapa" sobe para a linha do "NPC" (`@container (max-width: 239px)` no card).

**Duas colunas compactas (mestre, 872–1151 px, altura < 500):** o Histórico só existe por cima do mapa.
`useStageOverlays` lê qualquer modo aberto como `expanded` (`normalizeAside` com `overlayOnly`, sem
efeito; vale também ao girar a tela), `toggleAsideWidth` não faz nada, a página não passa o botão de
largura ao template e a célula da grade fica com 0. O botão
"Histórico" abre `expanded`; tocar fora (véu `aside-expand-scrim`) fecha. A aba de soltura continua
abrindo o Histórico por cima do mapa durante os arrastes (verificado em 907×303).

**Tablet em pé (empilhado, ≥ 600 px):** coluna encaixada de 280 px à direita (era 200; com a regra do
mapa sobra 473 no Tab S9), **só na faixa do
mapa**: o painel de baixo e a navegação passam por baixo dela, na largura toda. Sem sombra, sem
véu; fica aberta até tocar de novo no botão e não fecha a ficha nem é fechada por ela. Tanto a ficha quanto
o cartão de Ação passam na frente da coluna encaixada (`z-index: auto`). Quando o cartão de Ação
para, a janela do Histórico se ajusta ao espaço visível acima dele. Se o jogador já estava no fim,
continua vendo o evento mais recente.

**Coluna encaixada × por cima:** a coluna encaixada (o Histórico em coluna, a ficha no lugar da
coluna) não tem sombra. Sombra é só de quem abre por cima: a gaveta do celular em pé, a folha e a
caixa da ficha a partir de 1280 px. A coluna do Histórico também não tem véu, então tocar fora não a
fecha; a ficha mantém a regra dela (tocar no mapa fecha, em qualquer tamanho).

**Ao girar a tela:** o Histórico que passa a ser gaveta (`asideIsDrawer` de falso para verdadeiro: celular
deitado → em pé) e estava aberto **fecha** (`useStageOverlays`, ajuste durante a renderização, sem piscar a
gaveta aberta). Gaveta aberta girada para deitado vira coluna aberta, como antes.

**A aba de soltura (mestre, durante arrastes).** Em todo arraste do mestre (card "Fora do mapa", card de
"Adicionar à partida", peça no Arrumar) em que a lista de Personagens não está à mostra (Histórico fechado em
qualquer layout, gaveta recolhida, ou aberto na aba Histórico) aparece o botão `AsideDropTab`
(`aria-label="Soltar em Personagens"`, 👥, 40 × 96 na borda direita do palco, `z-index` 20 dentro do `StageZone`,
sem mexer no mapa; entra pelo slot `asideDropTab` do template). Onde a lista está à mostra (Personagens aberta)
ela não aparece. Regras (`useAsideDropPeek.ts`, ouvinte de `pointermove` na `window` enquanto o arraste dura):
- o arraste que começa na gaveta (ou no modo ampliado) a recolhe (`closeAsideIfDrawer`); a coluna encaixada fica;
- parar ~250 ms (`DROP_PEEK_DWELL_MS`) sobre a aba abre o Histórico na aba Personagens (`peekAside(true)`: não
  fecha painel nem ficha; estreito abre `expanded`, o resto `docked`); com o Histórico aberto na aba Histórico,
  parar ~250 ms sobre ele troca para Personagens;
- voltar ao mapa (ou acabar o arraste fora dele) desfaz: recolhe o que a aba abriu e devolve a aba anterior;
  soltar dentro do Histórico o deixa aberto;
- soltar sobre a aba, sobre a lista ou, com Personagens aberta, em qualquer ponto do Histórico = soltar na
  lista: card de candidato → `add_npc`; peça do Arrumar → remoção direta.
  A captura de `pointerup` da página envia uma única remoção. O Pixi pode ler a soltura como
  movimento sobre o mapa, então `handleArrangeMove` ignora a mesma soltura.
  Card "Fora do mapa" → nada;
- a aba ativa do Histórico é controlada pela página (`AsideTabs` com `tab`/`onTabChange`).
A trava de 400 ms contra toque duplo não muda.

**Desempenho:** o conteúdo do Histórico fica montado (escondido) com ele fechado, e não re-renderiza ao
abrir/fechar o Histórico nem a ficha. Na aba Histórico, `HistoryTab` (as duas telas) memoriza o rodapé das
declaradas e passa `pinKey` como texto ao `EventStream` (memo); na aba Personagens, `MasterCharactersTab` (mestre)
memoriza o rodapé "Adicionar à partida" e a `MatchCharactersSidebar` é memo (os padrões do lobby são constantes).
As páginas passam handlers estáveis (`useLatestCallback` para os de toque, `useCallback` com deps completas) e
os mesmos refs de antes (`asideListRef`, `listShownRef`): os ouvintes de soltura não mudaram.

## Header e controles do mestre

A partir de 768, e sempre no celular deitado (mesmo abaixo de 768 px, como 667×375): conexão,
depois "Round" + seletor Livre/Disputado. No celular deitado o Round nunca vai para o topo da Fila. Abrir próxima/Encerrar rodada e
Fechar turno ficam no topo da Fila (no celular em pé, o título "Round" + seletor vêm antes). "Nova
cena" e "Encerrar partida" ficam na aba Partida. Código: `HeaderRound`, `TurnControls`,
`QueueHeader`, `MatchTabPanel`.

Ao abrir a aplicação ou a edição de status, a gaveta sobreposta de Personagens fecha para liberar o toque.
A coluna fixa continua no lugar e o mapa mantém o enquadramento.

Nos dois seletores de regime, um turno aberto mantém a opção atual acesa e desliga a outra.
No toque ou ao passar o mouse, a dica diz “Feche o turno antes de trocar o regime.”.
O estado completo da reconexão também vale. Ao avançar ou puxar uma ação, o seletor continua
bloqueado entre o fechamento do turno e a abertura do seguinte. A troca volta a ficar disponível
quando não há turno aberto nem avanço pendente. Uma recusa do servidor continua no aviso da mesa.

## Limites da câmera na mesa e na sala de espera

O jogador pode arrastar e afastar até a borda da imagem de fundo. O mestre tem mais meia
largura à esquerda e à direita e meia altura acima e abaixo. Sem imagem, a referência é o
retângulo da grade. O editor mantém a câmera livre.

Em `stage/cameraLimits.ts`, a projeção do canvas nos eixos do mapa considera a rotação e,
para a grade, a compressão vertical. O maior quociente entre a projeção e o espaço permitido
em cada eixo dá o zoom mínimo. Quando as proporções diferem, parte do mapa pode ficar fora
da tela mesmo ao enquadrar. A aproximação máxima usa três passos de célula no eixo que
comporta menos casas. Se isso deixar aparecer área externa, prevalece o zoom mínimo.

`ViewportInner` aplica a escala antes de o Pixi compensar o ponto sob a roda ou a pinça e
limita a posição depois. O arraste, o botão Enquadrar e a mudança de tamanho também respeitam
os limites. A câmera só se desloca ao abrir ou fechar uma coluna se necessário para obedecê-los.

## Posição ao mudar o layout

Abrir ou fechar uma coluna lateral (o Histórico à direita, a ficha ou a coluna à esquerda) ou o
cartão do painel do jogador não mexe no mapa: cada ponto do tabuleiro fica no mesmo lugar da tela (pedido do dono, 2026-11-27). Quando o
canvas muda **só de largura** (ou só de posição) **com a janela do mesmo tamanho**, o `ViewportInner`
não reenquadra; mede a caixa do canvas na tela e soma a `vp.x`/`vp.y` o quanto a borda andou
(`resizeShift`, em `src/features/tactical-map/stage/resizeAnchor.ts`; a caixa guarda também
`window.innerWidth`). Continua como antes, reenquadrando se ninguém arrastou nem deu zoom desde o
último enquadramento, quando muda a **altura** do canvas (o painel de baixo do celular, girar o
aparelho) ou a **largura da janela** (encolher a janela, encaixá-la em meia tela, DevTools acoplado
ao lado): aí não foi uma coluna, e o mapa parado podia ficar fora da tela. O botão Enquadrar e a abertura da mesa enquadram sempre. Vale onde há
enquadramento automático (`fitRequest`: mesa, editor e posicionador de mapa). Os testes cobrem `resizeShift`, os limites e os gestos no
`pixi-viewport`. A conferência visual continua no navegador.

## Movimento

Abrir e fechar com movimento é o padrão da `/game` (dono, 2026-12-03); os diálogos centrais (confirmações,
Nova cena, Encerrar partida), que não vêm de uma borda, ficam fora.
Tudo o que abre e fecha na mesa usa o mesmo movimento (`src/styles/motion.ts`): desliza da borda de onde
vem; abrir 320 ms em desaceleração cúbica (`MOTION_OPEN_*`), fechar 240 ms em aceleração cúbica
(`MOTION_CLOSE_*`). A folha e o cartão (`cardSheet.ts`) só compartilham os números (a curva deles é JS,
`sheetMotionAt`). Regras para qualquer painel novo:

- **Só `transform` e `opacity`**, por `keyframes` (`slideRightMotion`, `fadeMotion`); nenhum React por
  quadro, e o mapa (Pixi) nunca muda de tamanho durante o movimento.
- **Sai antes de desmontar:** `usePresence(open)` (`src/hooks/usePresence.ts`) devolve
  `{ mounted, closing, phase, onAnimationEnd }`. `phase` é `"enter"` só depois de abrir (nunca na montagem
  já aberta, nem ao trocar de modo com ele aberto), `"exit"` ao fechar, `null` parado. O elemento fica no
  layout até `animationend` (rede: duração + 100 ms, `useClosingFallback`). Fechar e reabrir no meio
  cancela a saída (a entrada recomeça da borda).
- **Saindo não é alvo:** sem `pointer-events`, `inert`, e fora das zonas de soltura (o Histórico perde
  `data-aside-zone` e a aba perde `data-aside-drop-tab` durante a saída, e ganham `data-closing`).
- **`prefers-reduced-motion`:** sem animação; `phase` nunca é `"exit"`, fechar desmonta no ato.

**Histórico (`MatchStageTemplate`):** a própria célula (`AsideZone`) desliza da borda direita em todo modo
(gaveta, ampliado, coluna encaixada); a distância vem de `--slide-from` (a largura + 40 da sombra; nos modos
ampliados, 320, porque a célula tem largura 0 e a superfície vaza). **Em coluna, entrar e sair são diferentes.**
**Entrando**, a célula é tomada no clique. O palco encolhe e a pílula do relógio, as dicas e os botões
Arrumar/Enquadrar já vão para o lugar final. O Histórico desliza dentro da própria célula, na camada
normal (z auto). A ficha, o cartão de Ação e a cabeça do painel ficam na frente. Só o canvas do mapa
mantém a largura antiga enquanto o template mede a célula num `useLayoutEffect` e escreve `--aside-cover` + `data-aside-cover` no palco; o
`CanvasWrapper` usa `right: calc(-1 * var(--aside-cover))` e o palco, com `overflow: visible` e
`clip-path: inset(0 calc(-1 * var(--aside-cover)) 0 0)` (não `overflow-x: visible`, que viraria rolável), deixa o
mapa vazar só para a direita. O `clip-path` também cria o contexto de empilhamento que mantém o mapa por baixo do
Histórico. No fim da entrada a variável vai a 0 e o canvas encolhe uma vez, escondido sob o Histórico parado.
Gaveta (celular em pé) e ampliado (célula de 0) não estendem nada. **Saindo**, a célula se solta no clique
(`position: absolute`, `data-sliding`, sem sombra; a faixa `auto` colapsa a 0, então não sobra célula vazia
mostrando o fundo marrom), o palco e o canvas crescem por baixo e o Histórico sai por cima do mapa em `z-index` 53,
abaixo da ficha (54). O mapa muda de tamanho uma vez em cada sentido. **Largura (200 <-> 280)** também anima (`useAsideWidthMotion`): a
superfície, com o botão de largura na borda dela (centrado por `top: calc(50% - 28px)`, sem `transform`),
desliza os 80 px de diferença (`slideRightMotion`, abrir 320 ms para ampliar, fechar 240 ms para reduzir).
Reduzir (e `expanded` -> `docked`) segura o modo desenhado em `expandedOverDocked` (célula de 200 já ocupada,
superfície de 280 por cima) até o `animationend` e só então vira `docked`; outro clique no meio do movimento
vai direto ao fim. Com `prefers-reduced-motion` tudo é no ato. O véu da gaveta (`AsideScrim`) aparece e some junto (opacidade). Saindo, a célula continua desenhada no
último modo aberto (`data-aside-mode` já diz `closed`). A aba 👥 (`AsideDropTab`, sempre montada pela
página, `open` a liga) entra em 320 ms e sai deslizando em 240 ms.

**`PanelZone` sem cartão, empilhado:** qualquer `PanelZone` sem `panelCard` que alterne `panelOpen` (hoje, o
jogador sem personagem) abre e fecha deslizando de baixo (`slideBottomMotion`, `usePresence(panelOpen)` no
template). **O painel do mestre é sempre aberto** (`panelOpen` fixo): o rodapé dele só troca de seção, então
ele não tem esse movimento. A zona ocupa o lugar no começo e o devolve ao fim da saída (o mapa muda de
tamanho uma vez, nunca durante). Trocar de seção com o painel aberto não anima (`phase` só muda em
aberto↔fechado). Nas colunas laterais (`side`, `asideUp`, celular deitado) não há movimento: `animation:
none` e, saindo, `display: none` no ato. O cartão do jogador (`panelCard`) segue com o movimento próprio
(`useCardSheet`).

**Painel do relógio (`ClockPanel`):** `dropMotion`, um deslocamento curto de 12 px para baixo mais opacidade;
a página o mantém montado durante a saída (`usePresence(clockOpen)`), e ele sai `inert` e sem toque. Clique
fora, Esc e "fechar" continuam chamando `onClose`.

**"Adicionar à partida" (`AddNpcPicker`):** a lista de cards abre e fecha com o `Collapse` (altura, a exceção à
regra do `transform`/`opacity`). Os cards só existem aberta ou fechando (a moldura `usePresence` do bloco):
fechada, nenhum card é montado — numa campanha grande eles custavam a cada render da aba. Fechando, ficam
(`inert`/`aria-hidden`, sem toque) até o `Collapse` terminar (`transitionend` de `grid-template-rows`). O espaço
entre os itens mora dentro do `Collapse` para o botão fechado não ganhar folga.
