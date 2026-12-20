# Painel de ação (F2)

O painel onde se monta e se envia a ação, para mestre e jogador. Vem depois de `layout-da-mesa.md`
(onde ele fica em cada tamanho). Código: `src/features/match/combat/` (`ActionHead`, `panelFocus`,
`useFocusVitals`, `ActionPanelFrame`, `ActionComposer`, `RailNav`, `railNotch`, `useCardDismiss`,
`useSendGuard`, `MasterQueuePanel`, `MasterActPanel`, `PlayerActionPanel`), `MatchStageTemplate(.styles)`,
`cardSheet`/`useCardSheet` (o cartão que se arrasta, e a ficha) e as duas páginas.

**Desempenho:** o conteúdo do painel é um componente `memo` por seção (`MasterQueuePanel` = a Fila,
`MasterActPanel` = o Agir, `PlayerActionPanel` = o painel do jogador; `ArrangePanel` e `MatchTabPanel` também
são memo), com props estáveis: abrir e fechar o Histórico ou a ficha não o re-renderiza. O que torna as props
estáveis mora nos ganchos: `combat.send` memorizado (`useMatchCombat`), o retorno de `useReactionControls`,
`verdict`/`payload` do compositor, `useFocusVitals` (mesmo objeto enquanto os números não mudam) e os handlers
de `useSceneChangeFlow`. Ao passar algo novo ao painel, passe valor estável (memo, `useLatestCallback` para
handler de toque); um objeto ou função montado no render derruba o memo — os testes de contagem
("panel and aside isolation", nas duas páginas) pegam.

## Quem está no círculo, quem vê barras

O círculo (`ActionHead`) mostra **um** personagem ou parede: o alvo em foco; sem alvo, quem age
(`useFocusedTarget`: o alvo recém-marcado vira o foco; com vários, a fila de avatares no topo troca
o foco). Trocar o foco muda só o que está acima do cartão, não a ação nem o alvo da ação.

Geometria (`matchHeadGeometry.ts` + `ActionHead.styles`): tudo é relativo à **largura do painel** (o
`Root` da cabeça é um contêiner). Círculo `clamp(104px, 24cqi, 148px)`, com 58/104 dele acima da linha
do painel; cada barra vai de 12 px da lateral até 26 px do centro, por trás do círculo, com a base 3 px
acima da linha; os avatares da fila de alvos medem `--head-circle * 48 / 104` (48 px no círculo mínimo, ~68 no máximo) e a fila fica a 6 px do círculo. Ordem: os alvos marcados antes do que está no círculo vão à esquerda, os marcados depois à direita (critério atual, **pendente com o designer**; dono, 2026-12-01); número `clamp(13px, 3.8cqi, 20px)` (`--progress-font-size`, lido pela `ProgressBar`).
A fila de avatares nunca rola na vertical, com qualquer número de alvos: quando não cabe, desliza só
para o lado (dedo, roda), sem barra (`QueueSide`: `overflow-x: auto` sozinho faz o `overflow-y` valer `auto`,
por isso o `overflow-y: hidden` explícito; vale para toda faixa de `src/features/match` que rola de lado; dono,
2026-12-03). Com colunas a cabeça guarda a própria folga e o círculo cabe dentro
do painel; a folga (`HeadRoom`) só cresce quando a pilha de avatares e barras (`Medal`, medido em
`--medal-height`) passaria do header: é a maior entre a do círculo e `Medal + 3 + 8 px` (dono, 2026-12-03). A peça (`PieceIcon`) usa as camadas de relevo do tabuleiro (`styles/pieceRelief.ts`, fonte
única do Pixi e do CSS) e a mesma sombra (`shadow={false}` na peça erguida do arraste, que já tem a dela).

**"Agir por"** (`ActorPills`): o mestre sempre; o jogador só com dois ou mais personagens na partida.
Não há mais "Agindo como".

As barras (`useFocusVitals`) só aparecem para quem pode vê-las, porque o dado nem chega ao
navegador de quem não pode: o jogador vê as dele; o mestre vê as de todos; **parede** mostra a vida
dela para todos (indestrutível, `maxHp` 0, fica sem barra). Quem não pode ver não ganha barra
vazia nem "?". A vida usa o valor ao vivo do WS quando existe; a ficha só é buscada para quem tem
acesso (`allowed`).

## O mestre e o "agindo"

O painel do mestre é fixo (metade da altura, colado às laterais, sem cartão nem recorte) e envia de
dentro dele. Em Agir usa o mesmo `ActionPanelFrame`: a cabeça vem primeiro; "Agir por", "Ação do
Mestre" e o compositor vêm abaixo e rolam por dentro (`panelInnerScroll`, com ou sem cabeça: o que rola
é sempre o mesmo e escolher uma pílula não perde a posição da lista). No empilhado, com alguém no círculo
(`panelHead` no template), a cabeça fica fixa no topo e vaza sobre o mapa como a do jogador, mas o
painel não sai da linha dele: o mapa não muda de tamanho e só a altura da cabeça (`headOverhang`)
entra em `onPanelCover`. No tablet em pé o painel passa por baixo do Histórico: a lista vai até o fim da
coluna, por trás da cabeça, e o vão (`--aside-end-room`, igual a `--panel-cover`) fica no fim do que rola
(Histórico e Personagens), não como padding da coluna, que pintaria uma faixa. Rolando até o fim, o último item
fica acima da cabeça. Fila, Partida e Arrumar não têm cabeça. Com colunas ela é
o primeiro item da coluna e rola com ela. A etiqueta do
círculo (`headTag` em `GameMasterPage`): "agindo" ligada em quem age (tocar desliga e a peça passa a
ser só vista), "alvo" nos alvos, "agindo" desligada num NPC visto (tocar liga). Personagem de jogador
**nunca** recebe a etiqueta de ligar: o mestre só o vê.

A lista de Personagens (única alvo de soltura dos arrastes do mestre: a seção dela saiu do painel) mora só na
aba do Histórico; quando ela não está à mostra, a aba de soltura da borda do palco faz o papel dela durante o
arraste (ver "Histórico em coluna" em `layout-da-mesa.md`).

## O cartão que se arrasta (jogador, empilhado)

Nada rola por dentro do cartão: arrastá-lo (dedo, roda, trackpad, teclado) **é a rolagem nativa da
`PanelZone`**, com a inércia do sistema. A zona cobre o palco e mais os 56 do rodapé, com a barra
escondida e `pointer-events: none`; dentro dela vêm um espaçador transparente da altura do palco
(`CardSpacer`) e o cartão (`CardSurface`, `pointer-events: auto`; o conteúdo, a folga e a faixa atrás da
navegação, e é só isso que limita até onde ele sobe). Por isso a
**altura visível do cartão é o `scrollTop`**. Rolar leva a cabeça junto; passando do palco, ela some por
trás do header (a zona é recortada ali) e o resto do conteúdo continua subindo. `CardSpacer`,
`CardSurface` e `CardContent` existem sempre (fora do cartão, `display: none`/`contents`), para girar a
tela não remontar o painel.

- **Alturas** (`cardSheet.ts`, px acima do rodapé): inicial = `min(conteúdo até a dobra, 46% da janela)`;
  abaixo de **96** o arraste recolhe o cartão; máxima = **conteúdo + 24** (`SHEET_TAIL`), nunca mais e nunca
  menos que a inicial (dono, 2026-12-01: "um pouquinho depois do último elemento"). Conteúdo menor que o
  palco: o cartão para quando mostra tudo + a folga. Maior: sobe por trás do header até o fim do conteúdo + a
  folga ficar acima do rodapé (os 30 px que o botão redondo e a barra levantada cobrem já estão no conteúdo).
  O conteúdo mudou (um `ResizeObserver` nele): se o cartão passou do limite novo, desce até ele (o navegador
  prende a rolagem, e isso não conta como a pessoa ter mexido); se não, não se mexe.
- **A dobra:** o slot `below` do `ActionPanelFrame` (`data-panel-below`) vem depois do miolo e não conta na
  altura inicial, só na máxima: só se vê arrastando. Na altura inicial o miolo acaba com os 30 px de sempre, e
  o slot começa com 31 px vazios, para nada dele aparecer no recorte da navegação. Um slot que nada desenha não
  ocupa espaço nem faz dobra. Ninguém o usa ainda (é
  onde entram as perícias).
- **O círculo some atrás do header** (só quando o cartão chega ao header: conteúdo + folga ≥ palco): o nick fica ao lado da metade de baixo do círculo, e só subir o
  cartão não esconderia um sem esconder o outro. Do momento em que o círculo encosta no header até o
  cartão chegar lá, ele sobe um pouco mais que o cartão (`headTuck` → `--head-tuck` na cabeça, `data-panel-head`):
  na altura máxima não se vê nada dele e a linha do nick fica logo abaixo do header.
- **Quem manda na altura:** cada abertura começa na inicial e, até a pessoa mexer, acompanha o conteúdo.
  Depois que ela mexeu, conteúdo novo (alvo, reação chegando) não muda a altura. Girar ou redimensionar
  só prende a altura no palco novo, sem fechar. "Mexeu" = rolagem que o código não pôs
  (`isUserMove`); a que o navegador faz ao prender a rolagem num palco menor não conta.
- **Recolher arrastando** só com gesto da pessoa desde a abertura (`interacted`: ponteiro, roda, tecla, ou
  uma rolagem que o código não pôs e que passou por uma altura válida, como a de um leitor de tela): nem a
  abertura nem o elástico do iOS recolhem sozinhos. Arma a trava de 400 ms (`collapseCard`) e guarda o
  rascunho. Se o foco estava dentro do cartão, vai para o item "Ação" (`onCardFocusLost`; vale para
  qualquer jeito de fechar).
- **Movimento** (2026-12-01; a ficha usa o mesmo hook): ao abrir, o cartão **sobe de trás do rodapé** até a
  altura inicial (`SHEET_OPEN_MS` 320 ms, `easeOutCubic`: rápido no começo, assentando no fim); ao fechar, por
  qualquer caminho, **desce** (`SHEET_CLOSE_MS` 240 ms, `easeInCubic`) e só então some. A animação é a própria
  rolagem: um `requestAnimationFrame` escreve o `scrollTop` por `place` + `paint` (`sheetMotionAt`, em
  `cardSheet.ts`), então `isUserMove` não a conta como gesto e `--panel-cover`, as dicas e o círculo andam junto.
  O relógio começa no primeiro quadro (a altura de partida aparece sem tranco) e um quadro longo adianta no
  máximo 34 ms (o conteúdo montando não engole a subida). O alvo é relido a cada quadro (conteúdo que cresce,
  `compact`). **Interrupção:** `pointerdown`, `touchstart`, roda ou tecla de rolagem dentro da zona param a
  subida onde está e marcam a altura como "mexida" (a rolagem nativa segue dali). **Descida:** `useCardSheet`
  devolve `{ shown }` (`open` ou descendo); a zona fica visível com `data-closing` (superfície com
  `pointer-events: none` e zona sem rolagem: o toque é do mapa e um dedo que seguia no cartão não briga com a
  animação), e o que fecha de verdade (zerar, `onCover(0, true)`, `onFocusLost`) vem ao fim. O rodapé levantado, o recorte e o botão
  redondo **ficam até o fim da descida** (`RailZone $notched` segue `card.shown`; o template avisa a página por
  `onCardShownChange`, e o botão, inerte e `aria-disabled` na descida, não envia): baixar a barra 10 px no meio
  dela faria aparecer 10 px a mais do cartão de uma vez. A altura visível acima do rodapé só diminui ao fechar.
  Recolhido pelo gesto (arraste, roda, inércia), a descida **continua o gesto sem pausa** (dono, 2026-12-04:
  "continuar deslizando sem atrito até fechar, de fato"): começa **no mesmo quadro** em que o cartão passa abaixo de
  96 px (`collapseByGesture(velocity, now)`), parte da velocidade dos últimos quadros (`coastVelocity`) e some ainda
  andando: muda por igual até `max(70% dela, SHEET_CLOSE_EXIT_SPEED = 1 px/ms)` (`closeGlideAt`, via `sheetMotionAt`
  com `velocity`). Se a rolagem nativa (o dedo ainda na tela) passou à frente da curva, a descida recomeça de onde ela
  está, na velocidade que já tinha (`closeSpeedAt`). A página fecha **no começo da descida** (`onCollapseCard` no
  mesmo quadro): as travas dela valem desde ali (o "Enviar ação" redondo que fica à vista na descida não envia, o
  toque no mapa nos 400 ms seguintes não mexe no rascunho, e depois dele reabre o cartão, que sobe de onde está).
  Adiar o fechar da página para o fim da descida tirava o quadro longo do render dela, mas deixava o envio vivo
  enquanto descia: foi revertido (o quadro longo ficou, ver abaixo). **Arremessado para baixo, fecha** (coordenador, 2026-12-04, pela
  queixa do dono: "para um pouco e só depois fecha"): solto com o dedo descendo a `CARD_FLING_CLOSE_SPEED` = 0,5 px/ms
  ou mais, num gesto que rolou a zona de fato, o cartão fecha continuando do dedo, sem esperar a inércia se arrastar
  até 96 px. Se o compositor ainda não rolou no soltar (medido no headless: a rolagem chega depois do `touchend`),
  fecha no primeiro quadro em que a zona desce. Mais devagar, ou subindo, a inércia é do navegador e ele fecha ao
  passar de 96 px. O cartão não tem linha de altura inicial: não há o que voltar. Num soltar que não rolou a zona,
  nada fica armado (nem a velocidade do dedo). **Por quê (medido no headless):** o fechar esperava o render da página (`setPanelOpen(false)`, uma tarefa longa
  de 55–80 ms) e mais um quadro: o cartão ficava 60–120 ms parado na altura em que passou de 96 px, partia parado e
  freava até 0, com 70–120 ms se arrastando a 1–2 px no fim. Começar a descida antes do render ainda deixa um quadro
  de ~67 ms parado no meio dela (o render da página ao fechar): **pendente**, só se resolve deixando esse render mais
  barato. Fechar por
  botão ou toque segue com a curva que acelera. Véus seguem o `open` real.
  Reabrir no meio da descida sobe dali. Voltar de coluna para empilhado com o cartão ou a ficha abertos também sobe do rodapé, como uma abertura nova. Tocar antes de o cartão chegar a 96 px (`CARD_MIN_VISIBLE`) não o recolhe: a subida segue até lá e só então é da pessoa. Sem medida (jsdom, coluna) ou com `prefers-reduced-motion: reduce`
  nada anima.
- **Tab:** o navegador centraliza quem ganha o foco e o cartão saltaria até o header; o `useCardSheet`
  rola só o mínimo para o controle aparecer (`nearestScroll`).
- **Escolha da casa da fuga** (`cardCompact`): encolhe para `min(atual, 150, 25% do palco)`, nunca menos
  de 96, e volta à altura de antes quando a escolha termina, a menos que a pessoa mexa no meio. A
  linha "Escapar: …" com o "Cancelar" vem primeiro no miolo (`pickFirst`), para caber nos 150. Aberto já
  durante a escolha, nasce na inicial.
- **De quem é o gesto:** o que começa no cartão (o círculo e as barras incluídos, `--head-events`) é dele
  até o fim; o que começa no mapa é do mapa. Dois casos que o navegador não resolve sozinho e o
  `useCardSheet` segura: a **roda** cujo ponteiro ficou sobre o mapa porque o cartão desceu (daria zoom;
  vale até 250 ms de pausa; passados 800 ms da última volta no cartão, só enquanto a roda não acelera (a
  inércia do trackpad) e até 2 s; só sobre o palco, nunca sobre o Histórico ou um diálogo) e o **`mousedown`/`click` de um toque** que mudou o cartão no `pointerup`, nos
  dois sentidos: o que começou no cartão não vale no mapa (um botão de canto que passou para baixo do
  dedo) e o que começou no mapa não vale no cartão (o que cresceu na volta da escolha da fuga, ou acabou
  de abrir). Os botões de reação (no mapa ou no painel, jogador ou mestre) agem no `pointerup` e engolem o
  `mousedown`/`click` do próprio toque (`swallowGhostPress`): sem isso ele fecharia a caixa do Repelir ou
  cancelaria a fuga. Ao lado do cartão (20 px) e em volta das barras, o toque é do mapa.
- **A ficha (folha)** usa o mesmo hook, com a altura inicial dela (`sheetInitial`) e sem `onCover` nem
  `compact`: ver "Ficha" em `layout-da-mesa.md`. Ela fica aberta ao virar coluna ou caixa; sem espaçador
  medido o hook não toca em clique nem em roda, e de volta ao empilhado a altura recomeça da inicial.
- **Custo:** nenhum render por quadro. A rolagem escreve `--panel-cover` no palco e, só perto do header (e só
  quando muda), `--head-tuck` na cabeça; a página recebe `onPanelCover` 120 ms depois de a altura parar.

## O que recolhe o cartão (jogador, empilhado)

Com colunas laterais o painel é sempre coluna e nada disto vale. Empilhado, o painel é um cartão por
cima do mapa e:

- **Recolhe:** arrastá-lo até o rodapé (acima); tocar no mapa **fora da grade** (`useCardDismiss`, ouve na `window`, depois do canvas;
  sem mapa na tela, qualquer toque no palco); abrir a Ficha; abrir o Histórico, só onde ele é gaveta; tocar
  ligar Mover sem destino (o mapa pede a casa e a casa tocada reabre o cartão); enviar a ação.
- **Não recolhe:** tocar em casa vazia, peça ou parede (escolhem destino ou alvo: o toque na casa troca o destino e o cartão segue aberto; com a sala fechada o toque na casa não faz nada, o cartão segue aberto, e só o toque fora da grade o recolhe); a escolha da casa de queda/fuga (o toque é
  dela). Com a ficha já aberta, o toque no mapa só a fecha. O rascunho da ação fica guardado ao recolher.
- **Toque duplo** (`useSendGuard`): o botão redondo nasce no lugar do item "Ação", e o que fecha o
  cartão (enviar, Mover) tem o mapa por baixo. Por 400 ms depois de o cartão abrir, o envio é
  ignorado. Por 400 ms depois de **enviar**, de **Mover** o fechar ou de **arrastá-lo até o rodapé**, são ignorados o item "Ação", os
  toques no mapa que compõem a ação (casa, peça e parede, tocar e segurar: `composeFromMap`) e a dica
  "Você é alvo". A escolha da casa da fuga e o item "Ficha" nunca são segurados.

## O recorte do rodapé

Rodapé empilhado do jogador: **Ficha · Ação · Inventário** (Inventário desabilitado, "em breve").
Com o cartão aberto, "Ação" vira o botão redondo "Enviar ação" (verde; cinza se não dá para enviar)
e o `RailNav` pinta a barra por um SVG (`notchPath`) com um recorte em "U" por onde o cartão aparece.
Números em `railNotch.ts`: botão de 48 (`ORB_SIZE`), raio do U 31 (24 + 7 de folga igual em toda a
volta), concordância de 12, e a barra aberta **sobe 10 px** (`NAV_RAISE`) acima dos 56. Sobe porque
o centro do botão fica na linha de cima da barra e o U precisa de parede dos dois lados; sem essa
altura extra o botão sairia do cartão pela barra plana. Por isso o `ActionPanelFrame` (`notched`) guarda 30 px
de `padding-bottom` no miolo: 24 que o botão sobe acima da barra de 56 (já contam os 10 da barra
levantada) + 6 de folga. O recorte é centrado na **tela** (o rodapé tem a largura toda) e o cartão, na
**coluna do mapa**: no tablet em pé com o Histórico encaixado os dois centros não coincidem. Com o
cartão aberto, a coluna do Histórico ganha 10 px de `padding-bottom` ali (`RAIL_RAISE`), para a barra
levantada não cobrir o fim dela. Sem largura medida (1º
quadro) a barra fica plana em vez de piscar. Com colunas, o "Enviar ação" é um botão grande no pé da
coluna (`FootSendButton`), sem recorte.

## O mapa não se mexe

O cartão mora na área do palco, por cima do mapa (z-index 45, atrás da navegação; o recorte da barra
deixa ver o cartão). O mapa não muda de tamanho nem se mexe ao abrir e fechar.
O que muda é o que fica **visível**: `fitInsetBottom` (`ViewportInner`) diz quanto do pé do canvas
está coberto (o `onPanelCover` do template: no jogador, a altura **atual** do cartão, contada até 60% do palco, + `headOverhang(largura do cartão)`, o círculo que vaza e a folga), e o enquadramento
(abertura, "Enquadrar", novo foco, girar a tela) usa só a parte de cima, nunca menos de 40% do canvas:
com o cartão perto dos 60%, o círculo pode cobrir o pé dessa parte (até ~90 px). O
template mede o cartão na fase de layout de cada commit: ao girar, o enquadramento vem junto com o novo
tamanho do canvas e não pode esperar o ResizeObserver do cartão. Dicas e botões de canto sobem
`--stage-bottom-inset` junto com o cartão, até 60% do palco + o círculo; acima disso ficam atrás dele.

O painel recebe Vida e Stamina ao vivo pela sessão. A ficha e os dados privados do participante
completam os valores ainda ausentes, conforme [Status na mesa](status-na-mesa.md).

## Limites conhecidos

- **Mestre agindo por personagem de jogador espera o back:** o servidor ainda recusa
  (`System_X_System/docs/dev/api/match-combat-ws.md` §2, ficha de jogador negada ao mestre). Até lá
  o personagem de jogador só é visto.
- **Grade hexagonal:** uma peça de borda levantada/empilhada tocada fora da própria casa pode também
  recolher o cartão (o teste "fora da grade" é geométrico).
- **Mestre inspecionando** um personagem enxerga pela névoa dele (comportamento anterior à F2):
  outras peças podem sumir do mapa até ele escolher alguém no "Agir por".

## Onde a F3 e a F5 entraram

- **F3 (etiquetas de status), entrou:** no topo do miolo do `ActionPanelFrame` (primeiro filho do `Scroll`, acima
  dos saldos), via `PanelStatusTags`, para o alvo e para si mesmo (`MasterActPanel`, `PlayerActionPanel`). Exceção: na
  escolha da casa da fuga (cartão encolhido) a linha "Escapar…" segue primeiro e as etiquetas vêm logo depois
  (`InlinePanelStatusTags`). Lista vazia não ocupa espaço. Ver `status-na-mesa.md`.
- **F5 (aviso de bloqueio, cadeado), entrou:** no `ActionComposer` e no botão de enviar. O bloqueio segue
  `sendBlocked` (agora com `statusBlock`), `BlockableButton`/Tooltip e a cor cinza do botão redondo e do
  `FootSendButton`; o cadeado mora no item "Ação" e o motivo do bloqueio parcial na linha `composer-status-hint`.
  Ver `status-destaque.md`.
