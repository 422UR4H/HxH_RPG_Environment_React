# Fase 6 do combate — desenho no front

> Spec de design: `docs/superpowers/specs/2026-09-22-front-combat-phase-6-design.md`.
> Ledger de implementação (rulings que corrigem o spec): `.superpowers/sdd/2026-09-22-front-combat-phase-6/progress.md` (local, não versionado; as rulings que valem estão descritas aqui).
> Contrato: `System_X_System/docs/dev/api/match-combat-ws.md`.

> **Leia primeiro a seção "Revisão da Fase 6" no fim deste arquivo.** Ela substitui o
> modelo de rascunho, a vida do fantasma, o layout das páginas e a verificação no browser
> descritos nas seções intermediárias — que ficam aqui como histórico das decisões.

## O que esta fase entrega

Um turno inteiro jogável, sem reações, nas duas telas (jogador e mestre) e nos quatro
formatos (celular, tablet em pé, tablet deitado, desktop): o jogador declara uma ação, o
mestre abre o turno, a peça anda de verdade quando o servidor manda, o turno fecha,
barras e HP acompanham ao vivo. O mestre também age por um NPC, com o mesmo composer.

Fora de escopo (spec §13): reações, edição do mestre, histórico por REST, ficha e
inventário dentro da partida, Nen, cancelar ação, adicionar NPC com a sala viva, e o
fantasma de espera (o de um movimento que depende de CD).

> **Superado no fechamento:** o histórico por REST, a ficha dentro da partida e o `add_npc`
> com a sala viva foram entregues depois. Ver `combate-fechamento-fase-6.md` (F2, F3, F4).

## Arquitetura

```
  WebSocket (um por partida, useMatchWs)
        │  parse do envelope + despacho por tipo
        ▼
  combatReducer          (puro, sem React — src/features/match/combat/combatReducer.ts)
        │
        ▼
  useMatchCombat          (liga reducer ↔ useMatchWs, expõe state/status/send — .../useMatchCombat.ts)
        │
        ├── useActionComposerState   (rascunho de ação + mapas peça↔personagem — .../useActionComposerState.ts)
        ├── useLiveMapSync           (paredes/peças/fog ao vivo, REST vs WS — .../useLiveMapSync.ts)
        │
        ▼
  GamePage (rota, escolhe pelo papel)
        │
        ├── GamePlayerPage  → MatchStageTemplate + organismos
        └── GameMasterPage  → MatchStageTemplate + organismos
```

> **Superado no fechamento:** o `useLiveMapSync` não mistura mais REST e WS. O tabuleiro
> (peças, paredes, fog) vem só do servidor, a grade e o fundo também são os do tabuleiro da partida (`map_full_state`); do REST vem só o nome e o fog (e a grade/fundo até o primeiro `map_full_state`). Ver
> `combate-fechamento-fase-6.md` ("O tabuleiro é do servidor").

`GamePage.tsx` deixou de ser a página: hoje é só a rota. Ela busca `match`/`user`, decide
`isMaster = match.masterUuid === user.uuid` e monta `GameMasterPage` ou `GamePlayerPage`.
Daí para baixo, nenhum componente recebe `isMaster` — exceto as três exceções declaradas
mais abaixo.

### Arquivos, como ficaram de verdade

| Caminho | O que é |
|---|---|
| `src/styles/breakpoints.ts` | os quatro breakpoints nomeados (`tabletUp`, `railUp`, `asideUp`) |
| `src/components/templates/MatchStageTemplate.tsx` | as cinco zonas (`topbar`, `rail`, `panel`, `stage`, `aside`) |
| `src/features/match/combat/combatMessages.ts` | tipos 1:1 do wire (só tipos) |
| `src/features/match/combat/combatReducer.ts` | o reducer puro + estado inicial |
| `src/features/match/combat/useMatchCombat.ts` | liga reducer ↔ `useMatchWs`, expõe `state`/`status`/`send`, persiste fantasmas |
| `src/features/match/combat/useActionComposerState.ts` | rascunho (`localStorage`) + mapas peça↔personagem, compartilhado entre as duas páginas |
| `src/features/match/combat/useLiveMapSync.ts` | paredes/peças/fog ao vivo, só do servidor (`map_full_state` + mensagens de peça/parede) para os dois papéis (F13); grade e fundo também vêm do `map_full_state` (`boardGrid`/`boardBg`); o mapa REST só vale até ele chegar |
| `src/features/match/combat/actionDraft.ts` | rascunho + fantasmas confirmados em `localStorage`, migração de alvo |
| `src/features/match/combat/mapCanvasStyles.ts` | os três styled-components do canvas do mapa, extraídos por estarem duplicados entre as páginas |
| `src/features/match/combat/defaultMoveCategory.ts` | `defaultMoveCategory(state)` — hoje sempre `"Dash"`, é função de propósito (ver spec §6) |
| `src/features/match/combat/combatErrorMessages.ts` | `code` → texto em PT-BR |
| `src/features/match/combat/ActionComposer.tsx` | a bottom sheet de compor ação |
| `src/features/match/combat/MatchTopBar.tsx` | barra superior burra (cena, regime, status, slot `actions?` opcional) |
| `src/features/match/combat/RailNav.tsx` | rail/rodapé — um componente só, CSS decide a forma |
| `src/features/match/combat/AsideTabs.tsx` | as abas Histórico/Personagens da gaveta |
| `src/features/match/combat/GeneralBar.tsx` | a barra geral, flutuando sobre o mapa (a fila de ordem só com `showOrder`, mestre) + a faixa `CharacterBarsStrip` |
| `src/features/match/combat/ActionBalances.tsx` | o saldo das duas barras do próprio personagem/ator (ao vivo) |
| `src/features/match/combat/ActionHead.tsx` | a cabeça do painel de ação: o círculo de quem está em foco, com vida e stamina |
| `src/features/match/combat/EventStream.tsx` | a aba Histórico |
| `src/features/match/combat/HistoryCard.tsx` | um card do Histórico: o tipo (`HistoryCardKind`, de `historyLines.ts`) se lê pelo marrom do fundo e pela faixa da esquerda, sem glifo; as master actions de dentro de um turno vão no card dele |
| `src/features/match/combat/QueuePanel.tsx` | a fila do mestre (um separador `Próximo round` para as adiadas) |
| `src/features/match/combat/CloseTurnRefusedDialog.tsx` | o diálogo de `close_turn_refused` |
| `src/features/match/combat/MatchErrorBanner.tsx` | a superfície de `error` (toast, some em 6s) |
| `src/features/match/WallActionSheet.tsx` | o menu de parede, extraído do `GamePage` antigo |
| `src/features/tactical-map/hooks/useHoldGesture.ts` | o gesto de segurar + o atalho de botão direito |
| `src/features/tactical-map/utils/stacking.ts` | a cascata de empilhamento |
| `src/features/tactical-map/IntentLayer.tsx` | desenha a intenção (rascunho) e as ações declaradas no Pixi — substituiu `GhostLayer.tsx` (ver "Revisão") |
| `src/pages/GamePage.tsx` | a rota — lê o papel, monta a página certa |
| `src/pages/GamePlayerPage.tsx` · `GameMasterPage.tsx` | os dois orquestradores |
| `src/services/characterSheetsService.ts` (+) | `getCombatCatalogue(token, uuid)` |
| `src/hooks/useCombatCatalogue.ts` | React Query em cima dele |

`GamePageTemplate.tsx` (o template antigo, pré-Fase-6) ficou órfão depois da Tarefa 12 e
não é mais usado por nenhuma página.

## O reducer

Todo o estado que importa mora em `CombatState` (`combatReducer.ts`): `scene`, `roundMode`,
`bars`, `openTurn`, `queue`, `hp`, `ghosts`, `events`, `pendingCloseTurn`, `lastError`. Uma
ação de reducer por mensagem do wire, mais três locais: `ACTION_SENT`, `WS_ERROR`,
`ERROR_DISMISSED`.

**`bars_updated` é por destinatário** (contrato:
[`bars_updated`](../../../../System_X_System/docs/dev/api/match-combat-ws.md#bars_updated)): o
mestre recebe pendentes, adiadas, preço provisório e a ordem; o jogador só o que foi aberto, com
`order: []`. `actionBalance`/`moveBalance` são o saldo ao vivo e o carry é `actionCarry`/`moveCarry`.
Detalhe em `combate-polimento-mesa.md`, "Barras ao vivo, por destinatário".

**Guarda de `seq`.** `bars` só é substituído quando `state.bars === null || payload.seq >
state.bars.seq` (`acceptBars`) — vale tanto para `bars_updated` quanto para
`match_full_state.bars`, porque o contador é o mesmo e não reinicia na reconexão.

**Envios pendentes em FIFO e a vida do fantasma (ruling R2, ampliada por R28/R29 na revisão
final).** O spec original previa reindexar "o último fantasma" quando `action_enqueued`
chega. Isso quebra se um envio sem movimento for seguido de um envio com movimento: o ack
do primeiro roubaria o fantasma do segundo. A implementação mantém `pendingSends:
PendingSend[]` — uma fila FIFO de `{ localId, actorId, clearsDraft }` ainda sem confirmação
— e `action_enqueued` sempre reindexa o envio mais **antigo** ainda pendente, nunca o mais
recente. Todo `enqueueAction` empurra uma entrada em `pendingSends`, com ou sem fantasma (o
payload pode não ter `move`). `WS_ERROR` com `sentType === "enqueue_action"` também consome
o envio mais antigo pendente e descarta o fantasma correspondente — é assim que "morre
quando chega `error` para aquele envio" (spec §8) foi implementado, já que o spec original
não detalhava o mecanismo.

`actorId`/`clearsDraft` (R28) existem para `useMatchCombat` saber, no ack, QUEM mandou e SE
deve limpar o rascunho daquele ator — antes disso `onActionEnqueued` só limpava o rascunho
do ator **selecionado no momento do ack**, que podia já não ser quem enviou (o mestre troca
de NPC rápido). O composer manda `clearsDraft: true` por padrão; o menu de parede do
jogador (R29, ver abaixo) manda `clearsDraft: false` para não apagar um rascunho do
composer em voo. `useActionComposerState.clearDraftFor(actorId)` limpa o `localStorage`
desse ator sempre, e o rascunho **em memória** só se for o ator selecionado agora.

Revisão final (Important 2): `enqueueAction` só nasce fantasma/entra em `pendingSends`
quando `sendRaw` (agora booleano) confirma que o envio saiu de verdade pelo socket — sem
isso, Declarar com o socket caído ou reconectando deixava um fantasma órfão que nunca
ganharia ack nem erro. E `match_full_state` — um registro é sempre um socket novo — zera
`pendingSends` inteiro e descarta todo fantasma ainda provisório (`local-*`): um envio em
voo na hora da queda pertencia ao socket anterior e nunca vai ganhar ack por este.

O fantasma morre também quando chega `turn_opened` com aquele `actionId`, e é varrido por
`round_closed` (varredura conservadora). `scene_changed` também varre os fantasmas, mas
**não** mexe em `queue`/`openTurn` desde a revisão final (ruling R30 — nem o spec §5 nem o
contrato pedem isso, e é inalcançável na Fase 6). Na reconexão, `match_full_state.openTurn`
não carrega `actionId` (o campo só chegou até `turn_opened` — ver §15 do spec), então a
varredura ali é por ator: fantasma cujo ator é o `openTurn.actorId` é descartado.

**Persistência do fantasma (ruling R3, ampliada por M2 na revisão final).** O spec pedia
que o fantasma sobrevivesse ao refresh na mesma chave de `localStorage` do rascunho. A
implementação usa uma chave separada, `match-ghosts:{matchUuid}:{userUuid}`
(`actionDraft.ts`), porque o rascunho é por ator (o mestre tem um por NPC) e o fantasma é
por partida **e usuário** — sem o usuário na chave, duas abas logadas como papéis
diferentes na mesma partida (comum em teste manual) viam o fantasma uma da outra. Só
fantasmas **confirmados** (chave sem prefixo `local-`, ou seja, já com `actionId` de
verdade) são persistidos — um fantasma ainda em voo não teria como ser recasado depois de
um refresh. `useMatchCombat` (que agora recebe `userUuid`, vindo de `useUser()` nas duas
páginas) hidrata os fantasmas confirmados no mount e os regrava a cada mudança.

**Histórico por `turnId`.** `turn_closed` e `resolution_updated` não têm ordem garantida
entre si (o contrato diz isso explicitamente). O histórico resolve por chave: quem chegar
primeiro cria a linha do turno (indexada por `turnId`), quem chegar depois a enriquece. Só
a resolução **liquidada** (`isSettled`) vira linha — a de turno aberto é o cálculo
provisório que o mestre já vê no próprio painel.

## As três decisões de UX

### O gesto de segurar

**Decisão.** Um gesto só, `pointerdown` → timer de 450 ms (`HOLD_MS`) → dispara, sobre
Pointer Events (idêntico para mouse, toque e caneta). No desktop, botão direito
(`contextmenu`) dispara o mesmo caminho na hora, como atalho, e o menu nativo do navegador
é suprimido sobre o canvas.

**Por quê.** *Hover* não existe no toque — o gesto precisa ser o mesmo nos dois, porque a
Fase 7 vai reusar exatamente este mecanismo nos botões de reação. *Só botão direito* falha
pela mesma razão (não existe no celular). O long-press cai onde a lógica de
clique-vs-arraste já existia: `PiecesLayer` já discrimina os dois com um limiar de 4-6 px
no par `pointerdown`/`pointerup` (`createHoldTracker`, `useHoldGesture.ts`); o timer entra
no mesmo par, sem nascer uma segunda máquina de estado sobre a zona pixel-tuned do mapa.

**Correção feita durante a implementação (ruling R20, substitui a R5 original).** O
desenho inicial fazia o atalho de botão direito compartilhar o mesmo tracker do
long-press: `fireNow(id)` disparava na hora e deixava o rastreador marcado como "já
disparado", para o `pointerup` seguinte ver `end() === "hold"` e não duplicar em
`onPieceSelect`. Isso assumia que `contextmenu` sempre chega **antes** do `pointerup`
correspondente — verdade no Linux/macOS, falso no Windows (lá `contextmenu` chega
**depois**). Na ordem invertida, o `pointerup` resolvia como clique normal antes do
`contextmenu` disparar o hold, e um único botão direito virava clique + hold ao mesmo
tempo. A correção (`createRightPressTracker`) desacopla completamente as duas
possibilidades: um `pointerdown` com botão não-primário grava o `pieceId` pendente;
`release()` (o `pointerup` correspondente) nunca produz clique, sempre; só `contextmenu()`
resolve o gesto, consumindo e limpando o id pendente — não importa qual dos dois eventos o
navegador entrega primeiro.

**Mecânica.** Cancela no movimento > 6 px (é pan ou arraste), no `pointerup` antes do
prazo, no `pointercancel`, no `blur` da janela (revisão final, M7 — alt-tab ou um diálogo
nativo no meio do gesto não entrega pointerup/pointercancel, e sem isto o anel de
progresso e o `localDrag` ficavam presos) e é limpo a cada novo `pointerdown` (para não
vazar um botão direito sem `contextmenu` correspondente para um clique não relacionado
depois). A partir de 120 ms um anel de progresso (`pixiGraphics`, arco desenhado em
`PiecesLayer`) dá feedback visual — sem ele o gesto parece travamento. `onPieceLongPress`
só é consumido quando o chamador o passa (`R19`): a lobby e o editor de mapa não passam
esse prop, então um clique um pouco lento lá continua sendo um clique normal, não é
engolido pela contabilidade de hold.

**Correção da revisão final (Important 1).** `GamePlayerPage`/`GameMasterPage` nunca
passavam `draggablePieceIds` a `PiecesLayer`, que trata `undefined` como "toda peça é
arrastável" (a semântica certa para o editor de mapa, não para o jogo — o servidor é quem
decide onde a peça para, I1). Um dedo escorregando 5px no toque já passava o limiar de 4px
de arraste ali e cancelava o hold. As duas páginas agora passam `draggablePieceIds={new
Set()}` (constante de módulo, para a identidade nunca invalidar os memos do
`PiecesLayer`). Isso expôs um bug latente: com `draggable: false`, um press que anda mais
que a tolerância de 6px do hold tracker cancela o hold e `end()` retorna `"none"` — mas
`handleUp`/`handleWindowUp` só suprimiam `onPieceSelect` em `"hold"`, então um pan
começando sobre uma peça (ex.: parte de uma seleção múltipla) virava clique e
`replaceTarget` apagava o resto da seleção. `shouldSelectOnRelease` (nova função pura em
`useHoldGesture.ts`) só libera `onPieceSelect` em `"click"` quando `onPieceLongPress` foi
passado (jogo); a lobby (sem esse prop, R19) mantém o comportamento de sempre selecionar.

### Empilhamento em cascata

**Decisão.** Quando N peças dividem um slot, são desenhadas em cascata: cada ocupante
extra desloca `0.18 × inradius` (`STACK_STEP`) em x e y, no máximo 3 visíveis, e a de cima
leva um selo `×N` quando `N > 1`. A ordem é estável por `id`, e a peça selecionada (ou do
próprio jogador) é desenhada por último, no topo (`stackOffsets`,
`src/features/tactical-map/utils/stacking.ts`).

**Por quê.** Não exige asset nem textura nova, funciona igual em grade quadrada e hexagonal
(o deslocamento é fração do inradius, que `slotInradius` já calcula para os dois), continua
legível com zoom baixo, e é derivação pura da lista de peças — nenhum estado novo.
`PieceSprite` já desenhava offset e sombra por `z`; a cascata reusa exatamente esse
mecanismo, com `stackOffsetToPx` convertendo fração → pixels tanto para o sprite quanto
para o anel de hold (para o anel não flutuar longe de uma peça empilhada). É desenho de
protótipo, como o spec §7.2 já assumia — declarado para evoluir depois.

### O mestre clica numa peça que não controla, sem ator selecionado

**Decisão.** A peça vira **inspecionada**: recebe moldura de foco (anel cinza,
`colors.pieceInspectRing`, distinto do dourado de seleção e do azul de alvo — round de
browser F7) e a aba Personagens rola até aquele personagem. Nada é enviado ao servidor, e
ela não vira ator (`GameMasterPage.handlePieceSelect`: sem `actorId`, clique num NPC
controlável vira ator; clique numa peça de jogador OU num NPC do mapa que não é
participante da partida vira `inspectedId`, força a aba Personagens e abre a gaveta — o
painel explica que um NPC não-participante não está inscrito na partida).

> **Superado no fechamento:** inspecionar só marca o anel e não troca a aba (F11), e o NPC
> não-participante entra por "Adicionar à partida" (F2). Ver `combate-fechamento-fase-6.md`.

**Por quê.** Virar ator produziria `action actor does not match player` na primeira
tentativa de declarar — o servidor só deixa o mestre agir por NPC. E não fazer nada
desperdiçaria o gesto mais natural numa mesa ("quem é esse, como ele está"), que a Fase 6
já consegue responder porque o HP do mestre chega por `character_hp_changed`.

**Emenda do round de browser (F7).** Antes, inspecionar reaproveitava `selectedPieceId` —
a mesma prop/anel do ator — então "só olhando" e "virou meu ator" eram visualmente
idênticos. `TacticalMapViewer`/`TacticalMapStage`/`ViewportInner`/`PiecesLayer` ganharam um
`inspectedPieceId` próprio, até `PieceSprite.isInspected`. `onPieceLongPress` e
`onEmptySlotClick` também só chegam ao viewer quando há ator selecionado (sem ator não há
alvo pra um hold marcar, nem `actorSlot` pra um clique em slot vazio desenhar). A dica do
painel Fichas passou a distinguir "esta partida não tem NPC nenhum" (`npcCharacterIds.size
=== 0` — convide alguém a adicionar um) de "clique num NPC no mapa" (existe um, é só
clicar).

## Exceções declaradas ao invariante I2

I2 diz que nenhum componente abaixo da rota pergunta "sou mestre?". Três exceções
sobrevivem, todas conscientes:

1. **`TacticalMapStage.fogDisabled={isMaster}`** — já existia antes desta fase, é da fatia
   do mapa, não desta; ficou como estava.
2. **`WallActionSheet`** (ruling R23) — continua recebendo `isMaster` porque o menu de
   parede tem verbos diferentes por papel (`enqueue_action` vs `enqueue_master_action`). O
   plano original extraía o componente sem mudar sua API. Consequência colateral: paredes
   **não** viraram alvo do `ActionComposer` nesta fase (o spec §6 previa "parede marca
   alvo" como alvo do composer) — o menu de parede continua sendo o único caminho para
   interagir/atacar parede.
3. **`MatchCharactersSidebar`** (ruling R25) — organismo pré-existente compartilhado com o
   lobby (`MatchPage`), onde `isMaster` já controlava se a linha era clicável. Mudar a API
   dele está fora do escopo desta fase; aceito como terceira exceção declarada. Custo
   conhecido: as linhas de personagem nunca são clicáveis para o jogador (o organismo
   precisaria de um `isOwn` que não existe).
   **Superado no fechamento:** a página do jogador passa `ownPlayerUuid`, e o card do dono é
   clicável (`isOwn`).

## O fantasma da intenção declarada

Cópia translúcida da peça no slot pretendido + seta ligando origem e destino
(`GhostLayer.tsx`, montado em `ViewportInner` depois de `PiecesLayer` para desenhar por
cima das peças reais). Chave: o `actionId` de `action_enqueued`; antes do ack vive sob
`local-N` (ver seção do reducer acima). `eventMode="none"` — nunca intercepta ponteiro.
Respeita I1: desenha só o pedido (`from`/`to`), nunca uma posição calculada.

**Desvio do spec (ruling R22).** Com `move.from` opcional (a `ActionComposer` só o envia
quando o ator tem peça no tabuleiro — `actorSlot`), `useMatchCombat.enqueueAction` só
constrói um fantasma quando `payload.move?.from` existe: sem origem conhecida não há como
desenhar a seta. Na prática isso só afeta atores sem peça no mapa, um caso de borda; toda
página sempre passa `actorSlot` quando o ator tem peça.

## O que não tem cobertura de teste

A camada Pixi inteira: `src/test/setup.ts` mocka `@pixi/react` (tudo vira `<div>`) e
`ResizeObserver` com dimensão zero. Isso inclui `PiecesLayer`, `PieceSprite`, `GhostLayer`,
`WallsLayer`, `MapHandlesLayer` — seleção de peça, long-press sobre a peça de verdade, o
fantasma desenhado, a cascata de empilhamento e o clique em slot vazio só são verificáveis
no browser, nunca pelo vitest.

O que **é** coberto: `combatReducer` (guarda de `seq`, `match_full_state` substituindo
tudo, ordem invertida `turn_closed`/`resolution_updated`, vida do fantasma, HP, eventos),
`actionDraft` (persistir, migrar alvo, `localStorage` que lança), `useMatchWs` (despacho
por tipo, `error`, mensagem desconhecida não derruba nada), `useHoldGesture` (timers
falsos: dispara, cancela por movimento, cancela por soltar, suprime o clique seguinte), e
as páginas via integração com MSW + socket falso + um stub do `TacticalMapViewer` que
renderiza um botão por peça (`select-actor-${characterId}`) para simular cliques no mapa
sem depender do Pixi real.

## O que ficou fora (spec §13) e desvios deliberados do spec

**Fora de escopo, como o spec já previa:** reações; edição do mestre (`edit_action`);
histórico por REST; ficha e inventário dentro da partida; Nen; cancelar ação (não existe no
contrato); `add_npc` com a sala viva (o NPC entra pelo REST antes de a sala nascer);
o fantasma de espera; migrar os breakpoints antigos do resto do app.

> **Superado no fechamento:** histórico por REST, ficha dentro da partida e `add_npc` com a
> sala viva já existem. Ver `combate-fechamento-fase-6.md`.

**Desvios decididos durante a implementação, registrados no ledger:**

- **R23 — paredes não são alvo do composer.** *(Superado em 2026-10-10: a parede virou alvo do
  compositor e o `WallActionSheet` saiu — ver `combate-parede-alvo.md`.)* O spec §6 dizia "clicar numa peça, parede ou
  campo marca o alvo". A implementação manteve o menu de parede separado
  (`WallActionSheet`) em vez de fazer clique em parede alimentar o `ActionComposer`. Ver a
  exceção I2 #2 acima. **Emenda da revisão final (R29):** o menu do jogador era sempre
  recusado pelo servidor — `send.wallAction`/`ws.sendAction` mandava `enqueue_action` sem
  `actorId`, e o contrato exige o campo (erro `invalid_action`, "actorId is required");
  pior, o `WS_ERROR` daquele `enqueue_action` derrubava o fantasma de uma declaração do
  composer em voo (mesmo mecanismo do R2, sem distinguir quem mandou). O menu do jogador
  agora passa por `send.enqueueAction` com `actorId` = a sheet do próprio jogador,
  `targetId: [wallId]`, `interact`/`attack` como antes, e `clearsDraft: false` (R28) — o
  envio entra no mesmo FIFO de `pendingSends` do composer, então ack/erro não colidem mais
  com um envio alheio. `wallAction` saiu do `send` de `useMatchCombat` (nada mais usava). O
  menu do mestre (`enqueue_master_action`, sem `actorId` no contrato) não muda.
- **R22 — sem `move.from` conhecido, não há fantasma.** Ver seção "O fantasma" acima.
- **R24 — `panelOpen`/`asideOpen` em vez do comportamento implícito do spec.**
  `MatchStageTemplate` ganhou os dois props (default `true`); abaixo de `railUp` um painel
  fechado some por CSS, abaixo de `asideUp` uma gaveta fechada some por CSS — sem isso a
  bottom sheet/gaveta do celular cobriria o mapa permanentemente. Acima desses breakpoints
  eles sempre aparecem, independente do estado. O rail alterna o painel; um controle na
  topbar alterna a gaveta. Decisão pura de CSS — nenhum `useMediaQuery` decide o quê
  montar. **Emenda da revisão final (Important 4):** abaixo de `railUp`, `RailZone` e
  `PanelZone` eram ambos `position: fixed; bottom: 0` empilhados no mesmo canto — como as
  páginas nascem com `panelOpen=true`, o painel aberto cobria o rail (o único controle pra
  fechá-lo) e não havia como fechar (`ActionComposer` não tem botão de fechar próprio).
  `MatchStageTemplate` ganhou uma constante `RAIL_BAR_HEIGHT` (56px): abaixo de `railUp` o
  painel passa a `bottom: RAIL_BAR_HEIGHT` (acima do rail, não empilhado nele) e o
  `StageZone` reserva a mesma faixa (`padding-bottom`) para o mapa não ficar embaixo do
  rail fixo. Em/acima de `railUp` os dois voltam ao normal (o rail entra na grade como
  coluna estática) — ainda decisão só de CSS.

## Normalização do wire (R33)

`normalizeWire.ts` aplica, uma vez só (`useMatchWs`, antes do reducer ver qualquer coisa),
a normalização de campos nil-áveis que o Go serializa como `null` em vez de `[]`/`{}`
sempre que a struct tag não tem `omitempty`. `combatMessages.ts` promete a esses campos o
tipo array/objeto sempre presente; sem isto um round vazio (`bars_updated` com
`order`/`characters`/`prices` genuinamente `null`) derrubava a página inteira em
`bars.order is not iterable` (regressão pós-PR#67).

| Mensagem | Campo | Tag Go | Nil-ável? |
|---|---|---|---|
| `bars_updated` / `match_full_state.bars` | `prices` (`map[string]int`) | sem `omitempty` | sim |
| ” | `characters` (`[]CharacterBarsPayload`) | sem `omitempty` | sim |
| ” | `characters[].actionSpeeds`/`moveSpeeds` (`[]int`) | sem `omitempty` | sim — `append([]int(nil), …)` num round vazio devolve nil de verdade |
| ” | `characters[].pendingActionSpeeds`/`pendingMoveSpeeds`/`deferredActionSpeeds`/`deferredMoveSpeeds` (`[]int`) | `omitempty` (só do mestre) | sim — ausentes para o jogador; viram `[]` |
| ” | `provisionalPrices` (`map[string]int`) | `omitempty` (só do mestre) | sim — ausente para o jogador; vira `{}` |
| ” | `order` (`[]BarSlotPayload`) | sem `omitempty` | sim |
| ” | `order[].bars` (`[]string`) | sem `omitempty` | defensivo — os dois construtores atuais sempre `make` não-nil |
| `resolution_updated` / `match_full_state.resolution` | `targets` (`[]CharacterResultPayload`) | sem `omitempty` | defensivo — `newResolutionUpdatedPayload` sempre semeia `[]CharacterResultPayload{}` hoje, mas a tag não promete isso pra sempre |
| ” | `action.diceRolled` (`[]int`) | sem `omitempty` | sim, alcançável de verdade (`ActionResult.DiceRolled` sem rolagem) |
| ” | `pendingReactions` | **com** `omitempty` | **não normalizado** — `omitempty` omite a chave inteira, não emite `null`; já bate com o `pendingReactions?:` opcional de `combatMessages.ts` |
| `close_turn_refused` | `pendingReactions` | sem `omitempty` | sim, genuinamente nil-ável — mesmo `room.go` só construindo hoje quando `len(result.Refused) > 0` |
| `action_queued`, e cada item de `match_full_state.queue` | `bars` (`[]string`) | sem `omitempty` | defensivo — os dois construtores conhecidos sempre `make`m não-nil |
| `match_full_state` | `queue` (`[]ActionQueuedPayload`) | **com** `omitempty` | **não normalizado** — opcional, nunca `null`, já bate com `queue?:` |

A lacuna de contrato (o back não documentar quais campos carecem de `omitempty`) foi
registrada como um fix de doc separado no repo `System_X_System` — este arquivo é só o
lado de consumo.

## Correções do round de browser (F1–F7)

Uma sessão de verificação manual real (a que a seção anterior registrava como pendente)
encontrou sete problemas, com causa raiz achada por um debugger e corrigidos numa sessão
subsequente (`W/browser-fix-findings.md`, relatório completo em
`W/browser-fix-report.md`):

- **F1 — o fog engolia cliques em peça/slot vazio DENTRO do campo de visão.**
  `FogLayer`'s Graphics de mundo inteiro não tinha `eventMode` — o Pixi 8 propaga o
  `eventMode="static"` do viewport para filhos "passive" durante o hit-test, e a máscara
  inversa de estêncil só afeta o desenho, nunca `containsPoint`. `eventMode="none"` em
  `FogLayer` e nos dois wrappers de `LosSplit` (usados por `WallsLayer` quando há fog —
  paredes já resolvem clique por `pointerup` de DOM, nunca hit-test do Pixi, então nada se
  perde). `PieceSprite` ganhou um `hitArea` circular (`Circle` no raio do token): sem ele
  o Pixi testava a união da geometria dos filhos, incluindo os anéis de seleção/alvo, que
  alcançam além do token e por cima de linhas de parede vizinhas; o anel de progresso do
  gesto de segurar (`PiecesLayer`, não por peça) ganhou o mesmo `eventMode="none"` pela
  mesma razão. Secundário: em jogo toda peça tem `draggable:false` (o servidor decide onde
  ela para, I1), então uma pressão numa peça também deixava o pan da câmera começar por
  baixo (`ViewportInner`), e o arrasto cancelava o gesto de segurar.
  **Emenda (browser batch 2):** a correção original inferia a supressão do pan de
  `onPieceLongPress`/`onPieceSelect`, o que quebrava o lobby — o editor também liga
  `onPieceSelect`, e `draggablePieceIds` de um jogador ali só contém as peças dele
  próprio, então pressionar a peça de OUTRO jogador (não arrastável) parava de
  arrastar-para-panorâmica. Agora é um prop explícito, só de jogo —
  `suppressPanOnPiecePress` (`stageProps.ts` → `TacticalMapViewer` → `TacticalMapStage` →
  `ViewportInner` → `PiecesLayer`) — que só `GamePlayerPage`/`GameMasterPage` passam; o
  editor/placer do lobby nunca o passam, então `pieceDragActiveRef` ali continua governado
  só por `draggable`, como sempre foi.
- **F2 — rascunho sobrevivia a uma recusa do servidor para sempre.** Uma recusa do
  Declarar (`WS_ERROR`, `sentType: "enqueue_action"`, sobre o envio mais antigo com
  `clearsDraft:true`) agora derruba só o `move` do rascunho — alvo e arma continuam,
  porque o culpado de uma recusa é quase sempre o destino (`move_blocked`).
- **F3 (crítico) — o socket da partida não tratava `piece_moved`/`piece_removed`.** O
  contrato prevê o servidor movendo peças sozinho na abertura do turno (ou numa fuga de
  reação) — o par reaproveita exatamente o formato que o lobby já entende
  (`useLobbyWs.ts`). `useMatchWs` agora expõe `onPieceMoved`/`onPieceRemoved`, aplicados em
  `useLiveMapSync` para os dois papéis; uma peça ainda não conhecida é inserida (dado
  suficiente chega no wire), não ignorada. `actorSlot`/`actorPiece` são derivados a cada
  render, então seguem a peça movida de graça.
- **F4 — `RailNav` ficava deitado mesmo em pé.** `Nav` tinha `flex-direction: row` fixo
  mesmo com o template (`MatchStageTemplate`/`RailZone`) já decidindo a orientação por CSS
  (rodapé abaixo de `railUp`, coluna dali em diante). Agora herda a orientação do
  container.
- **F5 — mensagens do lobby no socket de partida.** `room_state`,
  `player_joined`/`master_joined`/`player_left`/`master_left`, `chat_message`,
  `match_started` e `player_kicked` são legítimas nesse socket (é a mesma conexão
  `room.go`) — um conjunto de ignorados explícito em `useMatchWs` evita o warn de "tipo não
  tratado" para elas, mantendo o warn útil para tipos realmente desconhecidos.
- **F6 — lista de Personagens vazava/escondia errado.** O mestre agora vê todo
  participante MAIS todo personagem com peça no mapa, mesmo sem inscrição (uma entrada
  sintética sem `.private`, então sem HP inventado — R7 intacto). O jogador só vê quem tem
  peça projetada no canvas dele após o fog do servidor, mais o próprio personagem. Nenhum
  `isMaster` novo: cada página deriva a lista das peças que já renderiza.
- **F7 — ver seção "O mestre clica numa peça que não controla" acima.**

Camada Pixi (F1, parte de F7): não coberta por teste (mock de `@pixi/react`) — verificada
por leitura do caminho do ponteiro, não em browser real (sem ferramenta de browser nesta
sessão). Lobby/editor de mapa (que compartilham `PiecesLayer`/`PieceSprite`/`WallsLayer`)
não mudam de comportamento visível: `FogLayer`/`LosSplit` nunca montam lá (nenhuma das duas
páginas passa `fog`), o hitArea mais estreito só deixa de responder num anel de seleção
fora do token — nunca dentro dele —, e `suppressPanOnPiecePress` (acima) é um prop que só
as duas páginas de jogo passam, então o pan-ao-pressionar do lobby/editor é bit-a-bit o
mesmo de antes desta fase inteira.

## Verificação no browser (histórico — ver "Revisão da Fase 6")

A verificação manual descrita no spec §12 e no brief da Tarefa 14 (seleção, long-press,
botão direito, fantasma, cascata, fechamento de turno em duas telas, ação por NPC, recusa
do servidor, reconexão, os quatro formatos) **não foi executada por este agente** — depende
de login interativo e de uma mesa com mapa + NPC já montados, que exigem um humano na
frente do browser. A suíte automatizada (vitest, incluindo os testes de integração das
páginas com MSW + socket falso) cobre tudo que não é puramente Pixi; os itens acima ficam
como pendência de validação manual explícita (ruling R26 do ledger).

## Revisão da Fase 6

Depois do PR 67, o uso real mostrou que a ação estava presa a um formato só: todo Declarar
mandava movimento (o jogador era obrigado a se mover), não havia como declarar só um
movimento ou só um ataque, o mapa não mostrava para onde o toque ia levar a peça, e o
tabuleiro do jogador às vezes nascia escuro e sem peças. As regras (`barra-de-acao.md`)
dizem o contrário: mover e atacar são metades independentes — cada uma cobra a sua barra,
e as duas juntas são uma ação composta (`Action.Bars()` no back). Esta revisão reorganiza a
interação em cima disso, sem mudar o contrato.

### O modelo de interação

O padrão é **não fazer nada**: o rascunho nasce vazio e o painel diz como começar.

| Gesto | Efeito no rascunho |
|---|---|
| tocar num slot vazio | liga **Mover** com aquele destino (`chooseDestination`) |
| tocar em alguém | liga **Atacar** com ele de alvo (`chooseTarget`); se ele está longe, liga também **Mover** com destino automático ao lado dele |
| segurar alguém (ou botão direito) | adiciona/remove alvo (vários alvos) |
| botão **Mover** | liga/desliga o movimento. Desligar com alvo = "ataco de onde estou" (ataque à distância) — o destino automático não volta sozinho |
| botão **Atacar** | liga/desliga o ataque |
| Dash / Shift | categoria do movimento (padrão `defaultMoveCategory`) |
| **Limpar** | volta ao rascunho vazio |

O botão de envio diz o que vai sair — "Declarar movimento", "Declarar ataque",
"Declarar movimento + ataque" — e fica travado enquanto uma metade ligada está incompleta
(Mover sem destino, Atacar sem alvo): uma metade ligada nunca é descartada em silêncio.

`actionDraft.ts` é todo puro: `ActionDraft { moveMode: "none" | "manual" | "approach" |
"stay"; to?; category?; attack? }`, transições (`chooseDestination`, `chooseTarget`,
`toggleTarget`, `removeTarget`, `toggleMove`, `toggleAttack`, `setMoveCategory`,
`setWeapon`), `resolveDraft(draft, ctx, defaultCategory)` — que deriva o destino da
aproximação contra o tabuleiro (`ReachContext`: slot do ator, slot de cada personagem,
slots livres) —, `draftVerdict` e `buildEnqueuePayload`. O destino automático vem de
`tactical-map/utils/reach.ts` (`slotDistance` Chebyshev/hex, `approachSlot`: o vizinho
livre do alvo mais perto do ator, ou `no_room`). "Longe" = mais de 1 passo. Nada disso
calcula onde a peça **para** (I1): é só a proposta que o jogador vê e pode trocar.

Persistência: chave `match-draft:v2:{matchUuid}:{actorId}`; as chaves v1 (`match-draft:`
sem versão e `match-ghosts:`) são apagadas por `purgeLegacyMatchStorage`.

### Declaradas em vez de fantasmas

`combatReducer` trocou `ghosts` + `pendingSends` por uma lista só, `declared:
DeclaredAction[]` (`status: "sending" | "queued" | "open"`, `move?`, `attack?`,
`interact?`, `fromComposer`). O FIFO de acks continua (o ack mais antigo casa com o envio
mais antigo), mas agora vale para qualquer declaração — com ou sem movimento — e o jogador
vê a lista ("Suas ações declaradas", com o status) em vez de só um fantasma quando havia
movimento.

- `action_enqueued` → `queued` com o `actionId`; o rascunho daquele ator é limpo
  (`onComposerSendAccepted`, só para envios do composer).
- `error` sobre `enqueue_action` → a declaração `sending` mais antiga some e **o rascunho
  fica inteiro** — o jogador corrige o que o servidor recusou (ex.: `move_blocked`) e
  declara de novo. (Substitui a F2, que derrubava o destino.)
- `turn_opened` → `open`; o evento do histórico carrega o detalhe da própria declaração.
- `turn_closed` → sai da lista.
- `round_closed` e `scene_changed` **não** varrem mais — a fila sobrevive aos dois no
  servidor, então a declaração também. `match_full_state` mantém as `queued` que ainda
  estão na fila e a `open` do turno aberto.
- Persistência por partida e usuário: `declaredStorage.ts`, chave
  `match-declared:v1:{matchUuid}:{userUuid}`.

No mapa, `IntentLayer` desenha as duas coisas: o **rascunho** (slot de destino destacado,
seta tracejada da peça até ele, anel nos alvos) e as **declaradas** com movimento (seta
contínua da posição atual da peça até o destino pedido, marcador no destino). Uma
declarada cujo destino já foi alcançado some do mapa.

### O mapa responde ao toque

- Slot sob o ponteiro destacado quando há ator (`highlightHoverSlot`).
- Anel verde na peça de quem está com o turno aberto (`activePieceId`).
- Enquadramento automático: `ViewportInner` encaixa o mapa inteiro na área visível
  (escala `min(w/gw, h/gh) × 0.94`, entre 0.25 e 1.75) e reencaixa no resize até o usuário
  mexer na câmera; o botão **Enquadrar** reencaixa na hora (`fitRequest`).
- **Correção crítica — tabuleiro escuro/sem peças.** `@pixi/react` monta o `<Application>`
  de forma assíncrona e comitava os filhos de antes do `app.init()` terminar; tudo que
  mudava nesse meio-tempo (peças do `map_full_state`, fog) só aparecia no próximo render
  qualquer — às vezes nunca. `TacticalMapStage` agora força um render no `onInit`.

### Conexão

- Um socket só por partida: o connect é adiado um tick (o double-mount do StrictMode
  abria dois, e o back fechava a sala quando o segundo caía), e as duas páginas
  compartilham um único `useGameTable`.
- Watchdog: socket aberto que não recebe nada em 5 s é fechado e reaberto (o back às vezes
  registra o socket numa sala fechada e ele fica mudo).
- `lobby_not_open` → status **"Aguardando o mestre"**, tentando a cada 5 s sem gastar o
  orçamento de reconexão. Botão **Reconectar** na topbar quando a conexão cai de vez.

### Páginas

`useGameTable` concentra o que as duas páginas dividem (REST, mapa ao vivo, combate,
composer, declaradas, fantasmas, enquadramento). As páginas ficaram orquestradoras sem
styled-components próprios:

- **Jogador:** rail com **Ação**; painel com vida/saldos, composer (seletor de personagem
  se tiver mais de um na partida) e as declaradas. Vida e Stamina vêm de `state.vitals`,
  com a ficha como fonte complementar. Ver [Status na mesa](status-na-mesa.md).
- **Mestre:** topbar com regime (Livre/Disputado), **Abrir próxima** e **Fechar turno**
  (no celular o regime vai para o painel da fila); rail **Fila** (com contador) e **Agir**
  (escolher o NPC em `NpcPicker` e compor por ele). Na fila, **Abrir agora** antecipa uma
  ação. Tocar numa peça que o mestre não controla continua inspecionando (F7).
- `MatchStageTemplate` virou uma grade sem `position: fixed` (palco / painel / rail
  empilhados abaixo de `railUp`, colunas acima), e força a fonte sans em tudo (o reset
  global pede `Lato`, que não é carregada).

### Pendências para o back (anotadas, não resolvidas aqui)

1. **Posições só em memória.** A posição das peças na sala não é persistida: quando a sala
   esvazia (ou o serviço reinicia), tudo volta ao REST — e o REST não é atualizado pelos
   movimentos do jogo. O mestre ressincroniza o tabuleiro ao entrar, mas com o REST velho.
2. **Mesmo usuário conectado duas vezes** deixa um socket mudo; fechar esse socket fecha a
   sala para todos.
3. **`Register` numa sala fechada** bloqueia para sempre (socket zumbi) — o watchdog do
   front contorna, mas o back deveria recusar.
4. **Participantes:** `private` só vem para o mestre — o dono do personagem não recebe a
   própria vida por esse endpoint (o front busca a ficha à parte).
5. **Checagem de parede** usa os cantos dos slots (`from × gridSize`), não os centros —
   um movimento rente a uma parede pode ser bloqueado/liberado errado.
6. **`move.from = [0,0,0]`** é tratado como sentinela de "sem origem" e colide com o slot
   (0,0) de verdade.
7. **`enqueue_master_action` com `attack`** não é mapeado — o mestre ataca parede por um
   NPC via `enqueue_action`.
8. **Grade hexagonal:** confirmar a convenção das triplas `[col,row,z]` em hex.

### Verificação no browser (feita)

Contra o back real (Postgres + `api` + `game` locais) com Playwright, jogador e mestre em
paralelo: só movimento; só ataque em alvo colado; ataque em alvo longe com aproximação
automática; desligar Mover e atacar à distância; destino manual + ataque; ação pelo NPC do
mestre; abrir/antecipar/fechar turno com a peça andando nas duas telas e o fog
acompanhando; recusa `move_blocked` com o rascunho preservado; celular, tablet
em pé/deitado e desktop.
