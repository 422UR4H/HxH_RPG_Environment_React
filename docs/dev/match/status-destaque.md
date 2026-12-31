# Destaque dos status no jogador e status no histórico (F5)

> `R<n>` neste doc = número da decisão em "Respostas da implementação (F5)" nas notas do spec.

O jogador **sente** o que acontece com o próprio personagem (avisos, luz na borda do mapa, cadeado, bloqueio
parcial) e o histórico **conta** os status, com o "Revelar" do mestre. Leitura e aplicação vêm antes:
`status-na-mesa.md` (F3) e `status-aplicar.md` (F4). Spec e decisões: "Seção da F5" e "Respostas da implementação
(F5)" em `docs/superpowers/specs/2026-12-04-status-effects-front-f4-f5-notas.md`. Contratos do fio:
`System_X_System/docs/dev/api/match-status-effects.md` (§4 Controlado, §6 bloqueios, `action_cancelled.blockedBy`),
`match-combat-ws.md` (`npc_cards`) e `match-history.md` (status no histórico, `characters`, `POST …/reveal`).
Código: `src/features/match/status/` (e `combat/` para o histórico).

Regra de base: **o servidor já projeta tudo para quem lê** (status, `blockedBy`, histórico). O front não filtra
status nem eventos de histórico e não conta o que não recebeu. Nunca se parseia a prosa do servidor: decide-se só
por `code`, `sentType`, `characterIds` e `blockedBy`. Só o **jogador** ganha avisos, luz, cadeado e bloqueio parcial;
só o **mestre** vê "Revelar". Nada disso muda a tela do outro papel.

## "Meus" personagens

`myActorIds` (os personagens do jogador na partida) vale para avisos e luz. O cadeado e o bloqueio parcial valem
só para o **ator atual** (`actorId`, o "Agindo como"). Com mais de um personagem, o aviso começa pelo nome em
negrito ("**Gon:** Você está **preso**. …"); com um só, sem prefixo.

## Quando o mestre pode soltar alguém

Para cada Preso com `releaseSuggested`, o mestre vê quem segura quem e o motivo. Fora de ação,
queda e afastamento podem aparecer juntos. Morte tem prioridade. O aviso fica até o mestre fechar
no X ou até a sugestão acabar. O X mantém a prisão e vale inclusive após reconexão ou mudança de
motivo. O aviso volta quando a lista esvazia e recebe um motivo de novo. Na edição, o motivo fica
sob “Quem segura”.

“Soltar” envia a mesma remoção de “Tirar status”. Se houver ações ou reações perdidas,
o mestre escolhe primeiro se quer devolvê-las. O jogador não recebe esse aviso.

## Avisos (`StageNotice`, `usePlayerStatusNotices`)

Sangrando, Queimando e Envenenado falam em perda de vida por segundo quando a intensidade é
múltipla de dez. Nos demais casos, mostram a quantidade exata a cada dez segundos. Sem intensidade,
a frase omite a quantidade. Lento explica a dificuldade em agilidade e celeridade. Ao ganhar
Congelando, o jogador lê que o efeito piora com o tempo. Ao sair do frio para qualquer aquecimento,
ele recebe um aviso de dez segundos sem acender a borda. Mudar entre aquecimentos não o repete.


- **Modelo puro** (`playerStatus.ts`): `gainNotice`, `canActAgainNotice`, `cancelledNotice`, `diffStatuses`,
  `canActAgainFrom`, `lockReason`, `actionBlock`, `glowColor`, `kindState`/`statusState` (a forma de estado: "preso",
  "com a visão anulada"…). A cópia (tabela de textos) mora aí; um texto é uma lista de `TextPart` (`{ text, bold? }`).
- **Hook** (`usePlayerStatusNotices.ts`): o modelo puro é `advanceNotices(model, input)`; o hook deriva **durante o
  render** (sem efeito), então o aviso nasce no mesmo quadro da mudança. A entrada leva `statusEffects`,
  `fullStateSeq`, `cancelledOwn`, os personagens do jogador, o nome conhecido (`knownNameOf`: participante → card de
  NPC, sem "Desconhecido") e `describeDeclared`. Devolve `notices`, `dismiss(key)` e `lastGain` (a luz lê dele).
- **Quando avisa** (só em `status_effects_updated` de um personagem meu, comparando por `id` de efeito): id novo =
  ganhou; id que sumiu = perdeu; edição com o mesmo id só avisa na passagem do frio ao aquecimento. `match_full_state` (primeira carga e reconexão) só troca
  a base: sem aviso e sem luz (`state.fullStateSeq`, no reducer, conta cada `match_full_state` de forma atômica com
  `statusEffects`).
- **Vários ganhos numa mensagem** (Inconsciente traz Caído): um aviso só, com a frase do mais importante e a
  etiqueta (`StatusTag`) de todos. Importância: os que impedem agir (`dead`, `stunned`, `stupefied`, `unconscious`)
  primeiro, depois a ordem de `sortStatuses`. Dois personagens meus no mesmo render: um aviso por personagem.
- **Perdeu:** só avisa quando o personagem **deixa de estar fora de ação** (`canActAgainFrom`): "Você não está mais
  {estado}. **Já pode agir.**" Os outros "saiu" não avisam.
- **"Sua ação saiu da fila":** vem do `cancelledOwn` do reducer (ver "Cancelamento da própria ação").
- **Tempos:** 10 s (`GAIN_NOTICE_MS`), "Já pode agir" 6 s (`CAN_ACT_AGAIN_MS`), "saiu da fila" fica até fechar.
  Todos têm X. **Segurar:** ponteiro sobre o aviso (mouse: `pointerenter`/`pointerleave`) ou dedo encostado
  (`pointerdown`/`up`/`cancel`) **pausa** o relógio. O dedo vale até **soltar**, mesmo arrastando sobre o aviso
  (`touch-action: none` na caixa evita o `pointercancel` do navegador; `pointerleave` só solta para mouse); ao soltar ele continua de onde parou, com o tempo que faltava
  (padrão de toast; decisão do dono, 2026-12-19 — antes ganhava o tempo inteiro de novo). O `StageNotice` guarda o
  restante num ref e desconta o tempo corrido (`Date.now()`) ao segurar. Soltar o botão do mouse sobre o aviso não
  solta. Um `onClose` novo não reinicia o relógio; um `durationMs` novo com o aviso aberto recomeça a conta.
- **Anel de tempo:** o aviso que some sozinho (`durationMs` numérico, só no `StageNotice`) leva um anel SVG de 14 px
  na cor da borda, `aria-hidden`. Onde fica é do `StageNoticeBox`, pelo `effects`: **sem etiquetas** vai logo depois
  do texto, na mesma linha (inline, 6 px à esquerda, `vertical-align: middle`), para não entrar sob o X nem aumentar
  o aviso de uma linha (decisão do dono, 2026-12-19; se a última linha estiver cheia ele desce com a última
  palavra); **com etiquetas** fica no canto inferior direito, abaixo do X. Começa cheio e esvazia linear em `durationMs` a partir
  das 12 h (`stroke-dashoffset` por CSS, sem re-render por quadro). É uma animação só, da duração inteira: segurando
  ela pausa no ponto exato (`animation-play-state: paused`, `data-state="held"`) e ao soltar continua dali, em
  sincronia com o relógio (sem remontar). Com `prefers-reduced-motion: reduce` não anima
  (fica cheio): o texto e o fechamento por tempo não mudam. `null` e o balão do cadeado (`StageNoticeBox` puro)
  não têm anel.
- **Pilha:** ordem de chegada (o mais antigo em cima), depois dos avisos que já existiam (`MatchErrorBanner`,
  `ClockNotice`, `LostDeclaredNotice`). No máximo 4 de status/fila (`MAX_STATUS_NOTICES`): o 5º expulsa o mais
  antigo **que some sozinho**; se os 4 são "fica até fechar", o 5º entra (passa de 4) e nada é descartado.
  Medidas de `StageNotices` (`mapCanvasStyles.ts`): largura `min(calc(100% - 40px), 440px)`, `gap: 12px`, topo
  `calc(CLOCK_PILL_BOTTOM_CSS + 14px)` (o X, que vaza 10 px, fica 4 px sob a pílula do relógio). O banner do mestre
  herda a geometria nova, porque é o mesmo styled component.
- **Casca** (`StageNotice.tsx`): `StageNoticeBox` é só a caixa (partes com negrito, linha de etiquetas, X de 36 px
  vazando 10 px para cima e para a direita; aceita props de `div`) e `StageNotice` acrescenta relógio e "segurar".
  Borda de 1 px na cor do status (`statusColor` do principal); "Já pode agir" em verde (`colors.actionConfirm`, o
  `green500` do site); "saiu da fila" na cor do primeiro `blockedBy` (ou `feedbackWarningBorder` sem ele).
  **Forte** (fora de ação e o balão do cadeado): borda de 2 px em `colors.feedbackDanger` (o `red600` do
  `errorBox`), fonte 14 px, o negrito em vermelho (inclusive o prefixo do nome). **Sem sombra**: os avisos de hoje
  não têm e a casca segue os vizinhos. `role="status"`; X com `aria-label="Fechar aviso"`.
  **Segurar sem menu do navegador** (todos os avisos e o balão): `-webkit-touch-callout: none` e `user-select: none`
  na caixa, `contextmenu` cancelado quando o último ponteiro não é mouse (padrão do `Tooltip`; o botão direito do
  mouse segue livre) e o X com `draggable={false}`. Quem passa `onPointerDown`/`onContextMenu` é composto, não
  sobrescrito.
- **`blocked_by_status`:** `combatErrorMessages.ts` mostra a `message` do servidor **sem o prefixo** do
  `sentType` ("Não foi possível declarar a ação: …" some só para esse `code`) e sem destaque parcial em vermelho
  (destacar exigiria parsear). Os outros códigos continuam como eram.

## Luz na borda (`MapEdgeGlow`, `useEdgeGlow`)

`MapEdgeGlow` é irmã direta do `CanvasWrapper` dentro do palco: `position: absolute`,
`inset: 0`, `pointer-events: none`, `z-index: 25` (abaixo das dicas 29, barra 30, pílula 40, cartão 45, avisos 50 e
das sheets, 52+). Cobre **o palco inteiro, do header ao footer**, e **nunca encurta** pela ficha, pela bottom sheet
da ação, pelo cartão do pé nem por sheet futura: não lê `--stage-bottom-inset`. As sheets ficam por cima do canvas e
o brilho pisca por trás delas; se uma sheet nova ficar abaixo de 25, ajusta-se o brilho, não a sheet. O Histórico
aberto e fixado é uma coluna que recorta o palco (inclusive na entrada, com `data-aside-cover`/`clip-path`): o brilho
é filho do `StageZone`, então fica ao lado dele, nunca por baixo. O estado vive dentro dela: só ela re-renderiza
ao disparar; a página só passa `lastGain`, `state.events` e `myActorIds`.

- **Gatilhos** (`useEdgeGlow`): ganho de status (usa o `lastGain` do hook dos avisos, sem segundo diff; cor =
  `glowColor`, a do principal por família, Debilitado na cor da aptidão) e **dano** num personagem meu
  (`hp_changed` com `hpChange < 0`; cor `colors.statusEffectLife`). Dano é **só** a luz, sem aviso. Cura, dano
  alheio, edição, `match_full_state` e eventos já presentes na montagem não disparam.
- **Curva:** uma vez só, `key={seq}` reinicia do zero a cada disparo. Opacidade 0 → 1 em 0,15 s (linear) e 1 → 0 em
  3,2 s com `cubic-bezier(.25,0,.55,1)` (keyframes únicos de 3,35 s). Sombra
  `inset 0 0 22px 7px <cor>, inset 0 0 70px 18px alpha(<cor>, .55)`.
- **`prefers-reduced-motion: reduce`:** sem o pico, começa em 0,6 e some em 3,2 s. É lido em JS na hora do disparo
  (`prefersReducedMotion()`), não por `@media`, para valer a preferência do momento e ser testável.
- **Desempate:** ganho e dano no mesmo quadro: o dano vence (último disparo). `data-testid="map-edge-glow"`,
  `data-color` e `data-motion` ficam no DOM para os testes.

## Cadeado e bloqueio parcial (`actionBlock`)

`actionBlock(list)` (`playerStatus.ts`) devolve `{ locked, move, hold: { move, attack } }` para a lista do ator atual:

- **Cadeado:** `dead`/`unconscious`/`stunned`/`stupefied` visível. O item "Ação" (`RailNavItem.locked`) fica com
  `aria-disabled="true"` (não `disabled`: o toque tem de chegar), texto apagado e `GiPadlock` na cor do `errorBox`.
  Medidas por variáveis CSS (`--rail-lock-size/-top/-left/-right`): celular 20 px, `top:-8px`; coluna do
  computador e celular deitado (`railUpright`) 18 px, `top:3px; right:6px`.
- **Balão do motivo** (`ActionLockBalloon`, geometria pura em `balloonPlacement.ts`/`placeBalloon`): um
  `StageNoticeBox` forte num portal no `body`, `position: fixed`, medido do item "Ação". `above` no empilhado
  (largura `min(vw - 40, 440)`), `beside` na coluna/deitado, com seta. Fecha no X, em `pointerdown` fora e no Escape;
  tocar no item alterna. `z-index: 58` (acima da navegação e dos véus, 55; abaixo da gaveta, 60). O toque no mapa que
  abriria o painel (compor ação, reação) abre o balão em vez dele. O toque fora que fecha o balão **só fecha** (decisão do dono, 2026-12-19; antes, tocar numa peça fechava e reabria):
  o fechamento por `pointerdown` fora chama `onDismissOutside`, a página liga um ref que engole o resto daquele gesto
  nos dois ramos `locked` (`composeFromMap` e `showReactionSection`, pelo ajudante `openLockBalloonFromMap`) e o
  desliga num `setTimeout(0)` após o `click`/`pointercancel` daquele gesto (listener em `window`, captura). O mapa
  reconhece no `pointerup`, antes do `click`; o aviso de reação é um `click`, que no Chrome Android chega numa tarefa
  separada depois do `pointerup` — por isso o fim é o `click`, não o `pointerup`. Gesto que vira arraste não gera
  `click`: o `pointerdown` do próximo zera. O toque seguinte no mapa reabre como antes; X e Escape não engolem nada. Se o painel está aberto quando o bloqueio chega,
  ele fecha (o rascunho fica guardado) e o "Enviar ação" fica cinza. Com a aba Ficha aberta no painel (colunas), o bloqueio que chega não fecha o painel (resposta 33).
- **Bloqueio parcial** (o painel abre). Dois mecanismos distintos (decisão do dono, 2026-12-08 e 2026-12-11):
  - **Preso (`restrained`) apaga o Mover** (`block.move`): `BlockableButton` com `blockedReason`, o toque numa casa
    vazia do mapa não compõe, a aproximação vira `stay` (efeito na página, só olha o motivo de apagar) e o `Enviar`
    trava se o rascunho tem a parte de mover. **Se o Mover já estava ligado** quando o status chegou, tocar nele
    **desliga** só aquela parte (`allowClickWhenBlocked` no `BlockableButton`, prop opcional, padrão = ignora; o
    visual segue apagado, com `aria-disabled`). Apagado e desligado, o toque segue ignorado e o `Tooltip` explica.
  - **Paralisado não apaga botão; trava o Enviar** (`block.hold.move` com `movement`, `block.hold.attack` com
    `attack`): a mente do Paralisado funciona, ele monta a ação e só não a concretiza; saindo a paralisia, o mesmo
    rascunho envia. Mover e Atacar ficam livres, o mapa compõe normalmente (casa vazia vira destino, alvo longe liga
    a aproximação, sem reset) e `sendBlocked` trava o envio quando o rascunho tem a parte paralisada. O motivo
    ("Você está paralisado e não pode se mover/atacar.") aparece na linha `composer-status-hint` **sempre que o ator
    está paralisado naquele domínio**, mesmo com o rascunho vazio. `defense`/`dodge` (reações) ficam fora.
  - `ActionComposer`/`PlayerActionPanel` recebem `moveBlockedReason` (Preso), `moveHoldReason` e `attackHoldReason`
    (strings, para o `memo` do painel não quebrar). O motivo vai na linha `composer-status-hint` (`S.Hint`, acima da
    dica do rascunho). `sendBlocked({ …, statusBlock })` em `actionDraft.ts` junta os dois mecanismos.
    Tocar num alvo longe liga a aproximação (`moveMode: "approach"`); com o Mover apagado (Preso) um efeito na página
    a troca por `stay` (ataca de onde está).

## `npc_cards`: nomes e rostos de NPC no jogador

A lista de participantes do REST **não traz NPC** ao jogador. O nome e o avatar do NPC chegam pelo `npc_cards` do WS,
tratado em `useMatchWs.ts` num ramo próprio (não é mensagem de combate, não entra em `COMBAT_TYPES`) e guardado em
`useGameTable` como `npcCards: ReadonlyMap<characterId, NpcCard>`. Um card novo do mesmo id substitui o antigo; os
cards sobrevivem ao `match_full_state` (reconexão).

Quem lê, só no jogador (a página do mestre continua com `live.npcMap`):

- `nameOf` = participantes → cards → mapa da campanha → parede → **"Desconhecido"** (era "?"). Alimenta painel,
  composer, barras, dicas, reação, fila, histórico, balões e pilha da peça.
- `subjectOf` (avatar: participante → card → campanha) e `pieceIdentities` (fichas da campanha + cards, o card vence)
  para o `npcMap` do Pixi (`PieceIdentity = { nickName, avatarUrl? }`; a camada Pixi só lê `avatarUrl`).
- `ownerOf.isNpc` = o id tem card.
- A lista de Personagens: `visibleRoster(participants, seenIds, npcCards?)` põe no fim os ids de `bars.characters`
  que não são participantes, via `npcCardParticipant` (selo NPC; sem card, "Desconhecido" e avatar padrão). O card
  sozinho não põe ninguém na lista, e a página só passa os cards depois de `participantsLoaded`.

## Status no histórico e Revelar

Os tipos ficam em `types/matchHistory.ts`. Na leitura de `matchService.getHistory`, o
`normalizeMatchHistory` trata `characters` ausente ou nulo como objeto vazio e garante listas
para `turns[].statusEffects` e `turns[].automaticTests`, inclusive em turnos antigos.

- **Onde cada evento fica** (`historyRows.ts`, `historyLines.ts`). Um evento de status fora de turno
  ganha linha própria com o visual do cartão do mestre, salvo se estiver ligado a uma cobrança
  visível. Dentro do turno, as mudanças entram em ordem de `happenedAt` depois das ações do mestre.
  O teste automático do golpe ocupa a linha do Atordoado que criou ou somou, preservando o
  “Revelar”. O `against` identifica o efeito. Quando vários golpes somam pontos ao mesmo Atordoado,
  a tela associa os testes às últimas mudanças vinculadas por `actionId`, na ordem de resolução
  dos golpes. Assim, uma aplicação manual anterior fica na própria linha, mesmo que o mestre a
  tenha vinculado a uma ação ou reação. Quem aguentou o golpe também ganha uma linha com o teste.
- **Texto:** `applied` "{Nome} ficou {estado}."; `edited` "{Rótulo} de {Nome} mudou."; `removed` "{Nome} não está
  mais {estado}." Morto: "{Nome} morreu." / "{Nome} voltou à vida." Com número ou apelido a linha ganha
  " ({Rótulo} {número} · {apelido})". Nomes: `historyNameOf(characters, nameOf)` (o `characters` do histórico
  primeiro, depois o `nameOf` da página).
- **Revelar (só o mestre)** (`R18`): botão "Revelar" no evento com `revealed === false` **e**
  `statusEffect.public === false`; evento com `revealed === true` mostra "revelado" miúdo no lugar. O evento de
  Morto nunca oferece revelar. Turno com `concealedBy`: o card ganha a marca "Escondido" (`kindIcon("hidden")`, cor
  `statusEffectPresence`) e um "Revelar" por efeito; com **2 ou mais** efeitos o rótulo é "Revelar {Nome}" (o dono do
  efeito vem do evento de status do histórico com aquele `statusEffect.id`, ou da lista viva `state.statusEffects`;
  sem achar, "Revelar"). O jogador não recebe `onReveal`, então nada disso aparece para ele.
- **Diálogo** (`RevealDialog.tsx`): título "Revelar para todos?" (`REVEAL_FOR_ALL_TITLE`) e a linha "Todos passam a
  ver isso no histórico, inclusive quem não estava vendo. Não se desfaz."; botões "Revelar"/"Cancelar". Enviando:
  "Revelando…" e botões travados; erro: `errorBox` com o `data.detail` do servidor; sucesso: fecha e relê o histórico
  (`useRevealStatusEffect` invalida `["matchHistory", token, matchId]`). **Não usa o `ConfirmDialog` do site**:
  ele só tem `message` e dois botões, sem título, estado pendente nem erro. É montado na casca de diálogos da mesa
  (`combat/dialogStyles`, a do `ArrangeConfirmDialog`) com `errorBox`; o botão de confirmar não é destrutivo
  (`AccentConfirmButton`).
- **"Revelar?" ao tirar o Escondido** (`R20`): depois que a remoção do `hidden` dá certo, a página do mestre abre o
  mesmo diálogo com o título "Revelar o que {Nome} fez escondido?" e os botões "Revelar"/"Agora não". O sinal vem do
  `MasterStatusEditor` (`onRemoved(effect, characterId)`), que embrulha o envio da remoção (`sendRemove`) e
  centraliza o fechamento; o `kind` vem do efeito guardado no envio. Recusa do servidor, efeito que some sem remoção
  enviada daqui, e Cancelar enquanto o "Tirando…" está pendente **não** perguntam.

### Cobranças de status

`historyRows` liga os eventos de status à cobrança pelo `tickId`. Agrupa apenas cobranças
consecutivas de tempo real com a mesma situação de devolução. Uma linha entre elas interrompe
o grupo. A cobrança do fim do round vem logo depois de “Fim da rodada”, quando há esse marcador.
Num recuo parcial, a cobrança devolvida e a que continua valendo têm ids distintos mesmo
com `createdAt` igual. Só a primeira traz os testes e as alterações originais.

`historyTicks.ts` soma a duração dos trechos de história com `diffSeconds` e reúne as informações
por personagem. `StatusTickCard` mostra a perda de Vida que o servidor entregou ao leitor e indica
a morte mesmo quando a perda é zero. A faixa vermelha indica perda ou morte. Em cobrança devolvida,
o cartão fica tracejado e a perda fica riscada. A tela só risca “Morreu” quando o personagem
perdeu Vida na cobrança e o histórico mostra a remoção do mesmo efeito Morto fora de turno a partir da
devolução. Se o mesmo personagem atingiu a 30ª subida após ficar inconsciente no frio
(`cold.unconsciousRises` na mesma cobrança), a morte continua valendo mesmo com perda de Vida.
Sem esse contador, o histórico não distingue uma remoção manual posterior fora de turno da remoção
pela devolução. Os horários dos dois eventos da devolução podem diferir, e o servidor não envia
um vínculo entre eles. Os testes e as mudanças de status continuam valendo. Cobrança sem informação
visível fica fora da lista.

As edições de um mesmo efeito ocupam uma linha, com o número do evento anterior quando disponível.
Para obter esse número, `historyRows` ordena as mudanças por `happenedAt` com precisão de microssegundos.
Assim, uma cobrança durante um turno considera as alterações que já aconteceram nele. O cartão do
turno continua na posição do fechamento e o vínculo de cada mudança com a cobrança segue o `tickId`.
Para pontos de recuperação, também é possível obter o valor anterior somando ao saldo final os
testes do efeito. A tela nunca deduz a Vida, a CD ou a barra de frio. Um teste fica junto do
efeito correspondente ou sozinho quando o evento está ausente. Com dois ou mais no mesmo
personagem, o botão “N testes” abre a lista na ordem do servidor. A sobra de recuperação
(`leftover`) indica o bônus de velocidade no próximo ato.

O motivo da pausa vem de `clockRealTime.reason`. Com `dying`, o mestre lê que o tempo parou
antes de uma morte. Com `awaitingMaster`, o jogador lê que o tempo parou esperando o mestre.
Sem motivo, a linha só informa a pausa.

`useMatchCombat` relê o histórico ao receber `character_hp_changed`, `status_effects_updated`
ou `automatic_tests`. Em tempo real, a primeira dessas mensagens abre uma janela fixa de cinco
segundos para uma única leitura. A pausa força uma leitura imediata e cancela a pendente.
Com o relógio parado, uma perda de Vida ou um teste agenda a leitura para o próximo ciclo.
Se o turno fecha na mesma leva, a leitura do fechamento já inclui esses dados e substitui a agendada.
A desconexão e a saída da mesa também cancelam o temporizador. Ao reconectar, `useGameTable`
relê o histórico com o estado completo.

## Cancelamento da própria ação (`cancelledOwn`, `cancelRequested`)

`action_cancelled` ganhou `blockedBy?: StatusEffectKind[]` (só os tipos que o leitor vê; `null`, ausente ou vazio
viram chave ausente em `normalizeActionCancelled`). O reducer, ao receber o cancelamento de uma ação que está em
`state.declared` (é minha), guarda `{ id, declared, blockedBy? }` em `state.cancelledOwn`, e o aviso diz: "Sua ação
**{descrição}** saiu da fila porque você ficou {estados}." (sem `blockedBy`: "Sua ação **{descrição}** saiu da
fila."). A descrição é `describeDeclared(...)` como sai, com a primeira letra maiúscula.

O cancelamento **do próprio jogador** não avisa: `send.cancelAction` registra o id em `state.cancelRequested`
(`CANCEL_REQUESTED`) ao enviar; o `action_cancelled` de um id registrado só tira o registro. Recusa
(`WS_ERROR` com `sentType: "cancel_action"`) limpa o registro mais antigo; `match_full_state` zera a lista (o ack do
socket anterior nunca chega). `cancelledOwn` também enche no mestre; só a página do jogador o lê.

**Quando o mestre desfaz:** o `action_restored` do dono (`declaredSource` diferente de `"queue"`) tira de
`cancelledOwn` o aviso do mesmo `actionId` (esvaziada, volta a `NO_CANCELLED_OWN`) e a ação volta para `declared`;
o `match_full_state` descarta os avisos cujo id já está em `declared`. O hook de avisos tira o aviso da tela quando a
entrada sai do estado.

## Limites conhecidos

- **Visual sem teste:** a luz, a geometria da pilha e do balão, o cadeado e a casca do diálogo só têm o navegador
  como evidência (o jsdom prova disparo, cor, textos e estado; `getBoundingClientRect` é 0).
- **Personagem de outro jogador visto antes da releitura dos participantes:** se aparece em `bars.characters` antes
  de o REST de participantes (relido só em `npc_added` e `match_full_state`) o conter, a lista o mostra como
  "Desconhecido" com o selo NPC até a próxima releitura.
- **Reações não são pré-bloqueadas:** o servidor já troca as não abertas por `nothing` e recusa as novas com a
  mensagem (`blocked_by_status`, mostrada como vem). A F5 só pré-bloqueia declarar ação e mover/atacar.
- **O jogador vê uma revelação só na próxima releitura** do histórico: não há push de revelação. O histórico relê em
  `status_effects_updated` (e nos outros gatilhos de sempre), não quando o mestre revela.
- **Cancelar durante "Tirando…" não pergunta "Revelar?":** fechar a tela com a remoção ainda pendente descarta o
  pedido; se a remoção chegar depois, a pergunta não abre.
- **Cópia nova a conferir com o PD:** textos que não vieram do mockup (ver a lista em "Respostas da implementação
  (F5)"), entre eles os avisos de audição, olfato/tato/paladar, sentido prejudicado, Queimando/Congelando/Envenenado,
  Atônito, Inconsciente, Morto, Paralisado, Lesionado, Lento, Sem ar, No ar, Guarda aberta, Escondido, os motivos
  do bloqueio parcial, "Desconhecido" e as formas genéricas de `kindState`.
- **Regra do toggle apagado (decisão do dono, 2026-12-11):** só o Preso apaga o Mover; um Mover já ligado desliga ao
  toque, desligado não liga. O Paralisado não apaga nada (trava só o Enviar), então já não há "compor um ataque que
  não se envia" como brecha: é o comportamento desenhado.
- **Dicas de alcance:** `needs_destination` ainda manda "ligue/desligue Mover" com o Mover bloqueado (pendente do PO).
  `out_of_reach` com o Mover bloqueado (`moveBlockedReason`) já não manda ligar Mover nem escolher destino: diz só
  "{Alvo} está fora do alcance." (`NotReadyHint` em `ActionComposer.tsx`). Nesse caso o `S.Muted` de distância da
  seção do alvo (`farTarget`) também não aparece quando manda ligar Mover ou escolher destino (verbo de parede, ou
  `approachBlocked`); o "ataque à distância" segue, pois não precisa de Mover.
- **Esconder não é tirar:** quando o mestre só esconde do dono um status que trava (sem tirar), o jogador recebe
  "Já pode agir" e o cadeado some, mas o servidor continua recusando a ação. O cliente não distingue esconder de tirar.
- **Jogador com 2 ou mais personagens e o atual travado:** o balão do cadeado é a única saída; o painel de
  "Agindo como" não abre e o balão não nomeia o personagem travado. Só se troca tocando em outro na lista de
  Personagens. Pendente de decisão do PO (pergunta c nas notas).
- **Balão `beside`** não tem limite vertical (pode vazar pelo topo se o item estiver muito no alto) e mede só na
  montagem e no `resize`; o `RevealDialog` não fecha com Escape nem prende o foco (igual aos outros diálogos da mesa);
  o desenho do botão "Revelar" tem cerca de 24 px de altura, com área de toque de 44 px.
- **`controllerId` no histórico ainda vaza no back:** o histórico nomeia o controlador de um Controlado Escondido
  (pelo `characters`). Pendência do back (PR #119); o front não filtra.
- **`alpha()` da luz:** ele supõe cor em hex de 6 dígitos (vale para todos os `statusColor`
  atuais); um token em outro formato quebraria.
