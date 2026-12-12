# F5 do front dos efeitos de status — destaque no jogador e status no histórico (plano)

> Plano de implementação (2026-12-07). **Spec (autoridade):** "Seção da F5 — para quem implementa", no fim de
> `docs/superpowers/specs/2026-12-04-status-effects-front-f4-f5-notas.md` (este repo), mais a "F5 — decidido" do
> começo do mesmo arquivo. Contratos do fio (back, fonte da verdade), em
> `/home/azzurah/Documentos/HxH_RPG_Environment_Project/System_X_System_Project/System_X_System/docs/dev/api/`:
> `match-status-effects.md` (§4 Controlado, §6 bloqueios, `blocked_by_status`, `action_cancelled` com `blockedBy`),
> `match-combat-ws.md` (`npc_cards`, linha ~2448) e `match-history.md` ("Nome e avatar dos personagens —
> `characters`", "Efeitos de status no histórico", "Ações de quem estava Escondido", `POST …/reveal`).
> Branch: `feat/status-effects-f5` (React), empilhada na `feat/status-effects-apply-f4`. Só front; o back já está no `main`.

## Global Constraints (valem para TODA tarefa)

- **Leitura obrigatória antes de escrever UI** (tarefas 4 a 8): `docs/superpowers/specs/2026-11-22-status-effects-front-prompt-po.md`
  — seções "Regras de desenho que o dono e o líder de PD já corrigiram", "Mockups não são especificação de espaçamento",
  "Textos (cópia aprovada)" e "Decisões por lugar", item 5: **cada item vale como requisito**. Mockup:
  `docs/superpowers/specs/2026-11-21-status-effects-front-mockups/destaque-v5.html` (o HTML sai do `<script>` no fim do
  arquivo: leia o script e o CSS). Leia também `docs/dev/match/status-na-mesa.md` (F3) e `docs/dev/match/status-aplicar.md` (F4).
- **O contrato é a fonte da verdade do fio.** Lacuna no contrato ou no spec: **pare e reporte NEEDS_CONTEXT**, não
  contorne. **Nunca parsear a prosa** das mensagens do servidor: decidir só por `code`, `sentType`, `characterIds`,
  `blockedBy`. A `message` do `blocked_by_status` é mostrada **como vem**.
- **O servidor já projeta tudo para quem lê** (status, `blockedBy`, histórico). O front **não filtra** status nem
  eventos de histórico no cliente e não conta o que não recebeu.
- **Código em inglês** (identificadores, nomes de arquivo, títulos de teste `describe`/`it`); **tela, comentários e docs
  em português**. `verbatimModuleSyntax`: tipo só com `import type`.
- **Cor só por token** (`src/styles/tokens.ts`); um teste falha com hex/rgba crus. **Nenhuma cor nova de palette**: se
  faltar, pare e reporte. Cor de status = `statusColor(effect)` (`statusCatalog.ts`: família; Debilitado na cor da
  aptidão; Guarda `gold400`). Vermelho de dano = `colors.statusEffectLife`. Vermelho de bloqueio/erro = o de
  `errorBox` (`src/styles/errorBox.ts`: borda `red600`); **`red500` é do combate e foi recusado para erro**.
- **Padrão do site primeiro** (`src/components/CLAUDE.md`, promote-don't-duplicate): `CloseButton` (X vermelho
  `x-red.svg`; o X que vaza é o `SheetCloseX` de `MatchStageTemplate.styles.ts` — 36 px), `StatusTag` (a etiqueta do
  status), `ConfirmDialog`/`InfoDialog`, `errorBox`, `iconButtonFx`. **Nada de emoji como ícone** (o cadeado é de
  `react-icons`, ex. `GiPadlock`).
- **Botões só de ícone vazam na medida do site** (prompt do PD): X dos avisos **36 px, vazando 10 px para cima e 10 px
  para a direita**.
- **Só o jogador** ganha avisos, luz, cadeado e bloqueio parcial; **só o mestre** vê "Revelar". Nada disso muda a tela
  do outro papel.
- **Não mexer** no que F3/F4 entregaram além do que a tarefa pede (texto, ícone ou espaçamento mexido sem pedido =
  regressão). Os avisos que já existem (`MatchErrorBanner`, `ClockNotice`, `LostDeclaredNotice`) mantêm o visual; só a
  pilha (`StageNotices`) muda de medida (Tarefa 4).
- **Desempenho:** memos da F3/F4 (`PieceAnchoredLayer`, `PlayerActionPanel`/`ActionPanelFrame`, `EventStream`, lista,
  `NO_STATUS_EFFECTS`, `useStableSet`) e os testes "panel and aside isolation" das duas páginas têm de continuar
  passando. Callback novo para filho `memo` = `useCallback`/`useLatestCallback` estável; lista vazia = constante.
- **Mensagem WS nova de combate entra em `COMBAT_TYPES`** (`src/hooks/useMatchWs.ts`); mensagem que não é de combate
  ganha ramo próprio. Sem isso ela some sem erro (bug real da F3).
- **Testes:** TDD. Página: `src/pages/__tests__/GamePlayerPage.test.tsx` / `GameMasterPage.test.tsx` (FakeWS
  `src/test/fakeWebSocket.ts`, `ws.emit(type, payload)`; MSW `src/test/handlers.ts`). Antes de commitar:
  `npx vitest run <arquivos tocados>`, `npm run lint`, `npx tsc -b`. A suíte inteira (`npm run test`) no fim de cada tarefa.
- **Commits:** adicione os arquivos **pelo nome** (nunca `git add -A`/`.`). Mensagens em inglês, convencionais
  (`feat(status): …`), terminando com `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Decisões do controlador (rulings; vão para "Respostas da implementação (F5)" nas notas e para o PR)

R1. **Quais personagens contam como "meus":** `myActorIds` (os personagens do jogador na partida). Avisos e luz valem
    para qualquer um deles; cadeado e bloqueio parcial valem para o **ator atual** (`actorId`, o "Agindo como").
    Com **mais de um** personagem, o aviso começa pelo nome em negrito: "**Gon:** Você está **preso**. …" (com um só,
    sem prefixo).
R2. **Quando avisar:** só em `status_effects_updated` de um personagem meu, comparando a lista nova com a anterior
    **por `id` de efeito**. Id novo = ganhou; id que sumiu = perdeu. Edição (mesmo id) não avisa ("mudou só o número ou
    o apelido: nada"). `match_full_state` (primeira carga e reconexão) só **troca a base**, sem aviso e sem luz.
R3. **Vários ganhos numa mensagem** (Inconsciente traz Caído): **um aviso só**, com a frase do mais importante e a
    etiqueta (`StatusTag`) de **todos** os ganhos. Importância: os que impedem agir (`dead`, `unconscious`, `stunned`,
    `stupefied`) primeiro, depois a ordem de `sortStatuses`.
R4. **Saiu de um status:** só avisa quando o personagem **deixa de estar fora de ação** (nenhum `dead`/`unconscious`/
    `stunned`/`stupefied` restante depois de ter tido algum): "Você não está mais {estado}. **Já pode agir.**" ({estado}
    do que saiu; vários: o primeiro por R3). Os outros "saiu" não avisam.
R5. **Tempos:** aviso de status 10 s; "Já pode agir" 6 s; "Sua ação saiu da fila" fica até fechar. Todos com X.
    **Segurar o tempo:** com o ponteiro sobre o aviso (mouse) ou o dedo encostado nele, o relógio para; ao sair/soltar,
    o aviso ganha de novo o **tempo inteiro** (10 s ou 6 s) para terminar de ler.
R6. **Pilha:** ordem de chegada (o mais antigo em cima), depois dos avisos que já existem. No máximo **4 avisos de
    status/fila** ao mesmo tempo: chegando o 5º, sai o mais antigo **que some sozinho** (os que ficam até fechar nunca
    saem por isso).
R7. **Medidas da pilha** (`StageNotices`): largura `min(calc(100% - 40px), 440px)`, centrada (20 px de cada lado no
    celular; 440 px no computador, como o mockup); `gap: 12px`; topo = `calc(${CLOCK_PILL_BOTTOM_CSS} + 14px)` (o X,
    que vaza 10 px, fica 4 px abaixo da pílula do relógio, que é o "header" do palco).
R8. **Aviso de status (casca `StageNotice`):** padding `11px 34px 11px 12px`, raio 6, `border: 1px solid <cor>`, fundo e
    fonte do recipe dos avisos de hoje (`surfaceSidebar`, `textPrimary`, 13px, line-height 1.4), sombra como os
    vizinhos; linha de etiquetas abaixo do texto (gap 7 px, etiquetas com gap 5 px, quebram linha). **Forte** (fora de
    ação e o balão do cadeado): borda **2 px** na cor do `errorBox` (`red600`), fonte 14 px, a palavra do estado em
    negrito no vermelho de texto do `errorBox`. Cor da borda do aviso comum = `statusColor` do efeito principal; "Já pode
    agir" = o verde do site (`green500` via token semântico que já exista); "saiu da fila" = `statusColor` do primeiro
    `blockedBy`, ou a borda de aviso de hoje (`feedbackWarningBorder`) sem `blockedBy`. Papéis: `role="status"`; X com
    `aria-label="Fechar aviso"`.
R9. **Luz na borda:** só o retângulo do mapa (irmã do `CanvasWrapper` dentro do palco, `position:absolute`,
    `inset: 0 0 var(--stage-bottom-inset, 0px) 0`, `pointer-events:none`, `z-index: 25` — abaixo das dicas 29, barra 30,
    pílula 40, cartão 45 e avisos 50). Sombra: `inset 0 0 22px 7px <cor>, inset 0 0 70px 18px alpha(<cor>, .55)`.
    Curva (uma vez): opacidade 0 → 1 em **0,15 s**, depois 1 → 0 em **3,2 s** com `cubic-bezier(.25,0,.55,1)`; um
    disparo novo reinicia do zero. **Gatilhos:** ganho de status (R2; cor = `statusColor` do principal por R3) e **dano**
    num personagem meu (`character_hp_changed` com `hpChange < 0`; cor `statusEffectLife`). Dano é **só** a luz.
    `prefers-reduced-motion: reduce`: sem o pico — começa em 0,6 e some em 3,2 s.
R10. **Cadeado:** o ator atual com `dead`/`unconscious`/`stunned`/`stupefied` visível = "Ação" **bloqueado**: cadeado
    vermelho (cor do `errorBox`, sem círculo) no canto do item (celular: 20 px, `top:-8px`, à direita do ícone; coluna
    do computador: 18 px, `top:3px; right:6px`), texto do item apagado, `aria-disabled="true"`. Tocar abre o **balão do
    motivo** (aviso forte, R8) acima do item (celular) ou ao lado (coluna), com seta; fecha no X, tocando fora ou
    Escape; **não abre o painel**. Os toques no mapa que abririam o painel de ação (compor ação, reação) também abrem o
    balão em vez do painel. Se o painel está aberto quando o bloqueio chega, ele fecha (o rascunho fica guardado) e o
    botão "Enviar ação" fica cinza.
R11. **Bloqueio parcial** (o painel abre): **Mover** apagado quando o ator está `restrained` ou `paralyzed` com
    `movement`; **Atacar** (o toggle de ação/ataque) apagado com `paralyzed` com `attack`. O motivo aparece embaixo, na
    linha de dica do compositor (`S.Hint`), e no `Tooltip` do `BlockableButton` daquele toggle. Um rascunho que já
    contém a parte bloqueada não envia (`sendBlocked`). Toque em casa vazia do mapa não compõe movimento quando o
    Mover está bloqueado. Reações não são pré-bloqueadas na F5 (o servidor já troca as não abertas por `nothing` e
    recusa as novas com a mensagem; fica em "Limites conhecidos").
R12. **`blocked_by_status`:** o `MatchErrorBanner` mostra a `message` **sem prefixo** ("Não foi possível declarar a
    ação: …" some só para esse `code`) e sem destaque parcial em vermelho (destacar exigiria parsear). O resto do banner
    não muda.
R13. **"Sua ação saiu da fila":** quando chega `action_cancelled` de uma ação que está em `state.declared` (é minha),
    o reducer guarda `{ id, declared: DeclaredAction, blockedBy?: StatusEffectKind[] }` numa lista
    `cancelledOwn`. Texto: "Sua ação **{descrição}** saiu da fila porque você ficou {estados}." (estados por
    `blockedBy`, ligados com ", " e " e "); sem `blockedBy`: "Sua ação **{descrição}** saiu da fila." A descrição é
    `describeDeclared(d, nameOf, gridKind)` como ela sai, **com a primeira letra maiúscula** (a cópia aprovada do mockup: "Sua ação **Atacar o Capanga** saiu da fila"). O cancelamento **do próprio jogador** não avisa: hoje ele manda `cancel_action` e a linha só sai
    quando o `action_cancelled` volta (sem `blockedBy`, igual ao de um status que ele não vê). Por isso o envio de
    `cancel_action` registra o id no reducer (`CANCEL_REQUESTED` → `state.cancelRequested: string[]`); o
    `action_cancelled` de um id registrado tira o registro e **não** gera aviso; qualquer outro de ação minha gera.
    Recusa do `cancel_action` (`WS_ERROR` com `sentType: "cancel_action"`) limpa o registro mais antigo.
R14. **Nomes de NPC no jogador:** fonte única = `npc_cards` (guardados por `characterId`, mantidos entre reconexões;
    um card novo substitui o antigo). `nameOf` = participantes → cards → mapa da campanha → parede → **"Desconhecido"**
    (no lugar do "?" de hoje). `subjectOf` e o mapa de identidades do Pixi (`npcMap`) também passam a ler os cards
    (avatar). A lista de Personagens do jogador = os dele + os ids de `bars.characters`; um NPC dali entra com nome e
    rosto do card (sem card: "Desconhecido" e o avatar padrão). `ownerOf` no jogador: `isNpc` = o id tem card.
R15. **"Controlado por":** "Você está sendo **controlado** por {nome}." quando `params.controllerId` vem **e** o nome é
    conhecido (participante ou card); senão "Você está sendo **controlado**." Controlar a si mesmo (`controllerId` = o
    próprio) usa a segunda forma.
R16. **Histórico — onde fica cada evento:** `rounds[].events` com `kind: "statusEffect"` vira uma linha própria (card
    novo `kind: "status"`, com o visual do card `master` que já existe). `turns[].statusEffects` entram **dentro do card
    do turno**, como linhas de detalhe na ordem de `happenedAt`, depois das master actions (o card já mostra os
    detalhes assim). Nada diz qual ação causou (o `actionId` é ignorado na tela).
R17. **Histórico — texto do evento:** `applied`: "{Nome} ficou {estado}." ; `edited`: "{Rótulo} de {Nome} mudou." ;
    `removed`: "{Nome} não está mais {estado}." Morto: `applied` "{Nome} morreu."; `removed` "{Nome} voltou à vida.".
    Quando o efeito tem número ou apelido, a linha ganha " ({Rótulo} {número} · {apelido})" com as partes que existirem
    (ex.: "Gon ficou atordoado (Atordoado 2 · Em choque)."). Nomes: primeiro o `characters` do histórico, depois o
    `nameOf` da página.
R18. **Revelar no histórico (só o mestre):** botão "Revelar" no evento de status com `revealed === false` **e**
    `statusEffect.public === false` (a mesa não viu); evento já revelado (`revealed === true`) mostra o texto miúdo
    "revelado" no lugar do botão. Turno com `concealedBy`: o card do turno ganha a marca "Escondido" (ícone do
    Escondido, `statusIcon` de `hidden`, na cor `statusEffectPresence`) e um "Revelar" por efeito; com mais de um,
    "Revelar {Nome}" (nome do personagem do efeito: pelo evento de status com esse `statusEffect.id` no histórico ou pela
    lista viva `state.statusEffects`; sem achar, "Revelar"). O evento de Morto nunca oferece revelar (é público).
R19. **Revelar pede confirmação** nos dois lugares (é para todos e não se desfaz), num `ConfirmDialog` do site:
    título "Revelar para todos?" ; linha: "Todos passam a ver isso no histórico, inclusive quem não estava vendo. Não se
    desfaz." ; botões "Revelar" / "Cancelar". Enviando: "Revelando…" e botões travados; erro: `errorBox` com o
    `data.detail` do servidor (`src/pages/CLAUDE.md`); sucesso: fecha e relê o histórico (invalida
    `["matchHistory", token, matchId]`).
R20. **"Revelar?" ao tirar o Escondido:** depois que o `hidden` sai (sucesso do Tirar da F4), a página abre o mesmo
    diálogo com o título "Revelar o que {Nome} fez escondido?" e a mesma linha; botões "Revelar" / "Agora não".
R21. **Histórico relê** também em `status_effects_updated` (as duas páginas; status fora de turno entram em
    `rounds[].events` na hora). O jogador vê o que o mestre revelou na próxima releitura (não há push de revelação).

## Cópia dos avisos (aprovada = do mockup/prompt; nova = escrita aqui, para o PD conferir)

`{estado}` é a forma de estado usada em "ficou {estado}", "não está mais {estado}" e "porque você ficou {estado}":
paralyzed "paralisado"; stupefied "atônito"; stunned "atordoado"; unconscious "inconsciente"; restrained "preso";
injured "lesionado"; slowed "lento"; sense: "com a {visão|audição} {anulada|prejudicada}" / "com o {olfato|tato|paladar}
{anulado|prejudicado}"; weakened: "com o corpo debilitado" / "com a mente debilitada" / "com o espírito debilitado";
bleeding "sangrando"; burning "queimando"; freezing "congelando"; poisoned "envenenado"; asphyxiating "sem ar"; prone
"caído"; airborne "no ar"; openGuard "com a guarda aberta"; compelled "compelido"; controlled "controlado"; hidden
"escondido"; dead "morto".

Aviso de ganho (negrito = `**…**`; nos fortes, o negrito é vermelho):

| kind | texto | origem |
|---|---|---|
| restrained | Você está **preso**. Não se desloca, mas age e reage normalmente. | aprovada |
| sense vision nullified | Você **não consegue enxergar**. Seus ataques e defesas ficam mais difíceis. | aprovada |
| sense hearing nullified | Você **não consegue ouvir**. Seus testes de audição falham. | nova |
| sense smell / taste / tact nullified | Você **perdeu o {olfato\|paladar\|tato}**. Seus testes de {olfato\|paladar\|tato} falham. | nova |
| sense impaired | {Sua\|Seu} **{visão\|audição\|olfato\|tato\|paladar} está {prejudicada\|prejudicado}**. Seus testes de {sentido} ficam mais difíceis. | nova |
| weakened physical | Seu **corpo está debilitado**. Seus testes físicos ficam mais difíceis. | aprovada |
| weakened mental | Sua **mente está debilitada**. Seus testes mentais ficam mais difíceis. | aprovada |
| weakened spiritual | Seu **espírito está debilitado**. Seus testes espirituais ficam mais difíceis. | aprovada |
| bleeding | Você está **sangrando**. Perde {n} de vida por rodada até ser socorrido. | aprovada |
| burning / freezing / poisoned | Você está **{queimando\|congelando\|envenenado}**. Perde {n} de vida por rodada. | nova |
| prone | Você **caiu**. No chão, só rola ou desliza; esquivar por reflexo e repelir ficam mais difíceis. | aprovada |
| compelled | Você se sente **compelido** a: {conduta}. (irresistível: acrescenta " Não dá para resistir.") | aprovada (+ nova) |
| stunned (forte) | Você está **atordoado**. Não pode agir nem reagir enquanto durar. | aprovada |
| stupefied / unconscious (forte) | Você está **{atônito\|inconsciente}**. Não pode agir nem reagir enquanto durar. | nova (molde aprovado) |
| dead (forte) | Você **morreu**. Não pode agir nem reagir. | nova |
| paralyzed | Você está **paralisado**. Não consegue {atacar, defender, se mover e esquivar}. (os `domains`, na ordem do fio, ligados com ", " e " e ") | nova |
| injured | Você está **lesionado**. {Ataque inutilizado; defesa machucada}. (por domínio: Ataque/Defesa/Movimento/Esquiva + "machucado(a)"/"inutilizado(a)", ligados com "; ") | nova |
| slowed | Você está **lento**. Seu movimento perde {penalty} de velocidade. | nova |
| asphyxiating | Você está **sem ar**. | nova |
| airborne | Você está **no ar**. Não muda a trajetória; sem esquiva por reflexo e sem escapar. | nova |
| openGuard | Sua **guarda está aberta**. Sem esquiva por reflexo e sem repelir até a batalha acabar. | nova |
| controlled | Você está sendo **controlado** por {nome}. / Você está sendo **controlado**. | contrato §4 |
| hidden | Você está **escondido**. Quem não te percebeu não te vê. | nova |

Balão do cadeado (forte): "Você está **{estado}** e não pode agir nem reagir enquanto durar." (aprovada para
atordoado); morto: "Você está **morto** e não pode agir nem reagir.". Motivo do bloqueio parcial: "Você está **preso** e
não pode se deslocar." / "Você está **paralisado** e não pode se mover." / "Você está **paralisado** e não pode atacar."
(novas; no `S.Hint` e no `Tooltip` vão sem negrito). "Já pode agir" e "saiu da fila": R4 e R13 (aprovadas).

---

### Task 1: Fio e estado da F5

**Arquivos:** `src/features/match/combat/combatMessages.ts`, `normalizeWire.ts`, `combatReducer.ts`,
`useMatchCombat.ts`, `src/hooks/useMatchWs.ts`, `src/features/match/combat/useGameTable.ts`, `src/types/matchHistory.ts`,
`src/services/matchService.ts`, novo `src/hooks/useRevealStatusEffect.ts`; testes ao lado de cada um.

- `ActionCancelledPayload` ganha `blockedBy?: StatusEffectKind[]` (normalizar `null` → ausente).
- Reducer: `cancelledOwn: CancelledOwnAction[]` (`{ id: string; declared: DeclaredAction; blockedBy?: StatusEffectKind[] }`)
  preenchido no `action_cancelled` quando a ação estava em `state.declared` (achar **antes** de filtrar) — regra de R13;
  nova ação `CANCELLED_OWN_DISMISSED` (por id); `CANCEL_REQUESTED` (despachada por `useMatchCombat` ao enviar
  `cancel_action`) e `state.cancelRequested`, como em R13. Não persiste em `localStorage`. Lista vazia = constante estável.
- `npc_cards` (não é de combate): ramo próprio em `useMatchWs` com a opção `onNpcCards(cards: NpcCard[])`
  (`NpcCard = { characterId; nickName; avatarUrl?; masterUuid }`), repassada por `useMatchCombat` como os outros
  handlers de mapa, e guardada em `useGameTable` num `Map<string, NpcCard>` (estado; um card novo do mesmo id
  substitui; mantém entre reconexões). `useGameTable` devolve `npcCards`.
- Tipos do histórico (1:1 com `match-history.md`): `MatchHistory.characters: Record<string, { nickName: string;
  avatarUrl?: string }>` (sempre presente no fio; trate ausente como `{}`), `HistoryStatusEvent` (`uuid`, `change`,
  `characterId`, `turnId?`, `actionId?`, `happenedAt`, `statusEffect: StatusEffect`, `revealed?`),
  `HistoryRoundEvent` ganha `{ uuid; kind: "statusEffect"; createdAt; statusEffect: HistoryStatusEvent }`,
  `HistoryTurn` ganha `statusEffects: HistoryStatusEvent[]` (normalize `null`/ausente → `[]`) e `concealedBy?: string[]`.
- `matchService.revealStatusEffect(token, matchId, effectId): Promise<void>` (`POST
  /matches/${matchId}/status-effects/${effectId}/reveal`, corpo `{}`); hook `useRevealStatusEffect(token, matchId)`
  (`useMutation`, no sucesso invalida `["matchHistory", token, matchId]`).
- R21: `status_effects_updated` também chama `onHistoryChanged` em `useMatchCombat`.
- Testes: reducer (`cancelledOwn` com e sem `blockedBy`, ação alheia ignorada, dismiss), `useMatchWs` (`npc_cards` chega
  ao handler e **não** gera o warn de "unhandled"), normalização do histórico, o serviço (MSW 204), o hook invalida.

### Task 2: Nomes e rostos de NPC no jogador (`npc_cards`)

**Arquivos:** `useGameTable.ts` (`nameOf`, `subjectOf`), `GamePlayerPage.tsx` (`ownerOf`, lista de Personagens),
`src/features/match/status/visibleRoster.ts`, o tipo de `npcMap` até o `PieceSprite` (`useLiveMapSync.ts`,
`TacticalMapViewer` → `PiecesLayer` → `PieceSprite`), `MatchCharactersSidebar` se precisar de adaptador.

- R14 inteiro. `nameOf`: fallback final "Desconhecido" (era "?"). `subjectOf`: avatar do card para NPC.
- Mapa de identidades do Pixi: alargar o tipo para o mínimo que o sprite lê (ex.: `PieceIdentity = { nickName: string;
  avatarUrl?: string }`, sem obrigar `CharacterPrivateSummary`), e no jogador somar os cards ao mapa da campanha. O
  mestre não muda (não recebe cards).
- Lista de Personagens do jogador: os NPCs de `bars.characters` entram com o card (o componente hoje espera
  `Participant`; crie um adaptador `npcCardParticipant(card | id)` no `visibleRoster` em vez de mudar o card visual).
  Sem card: "Desconhecido", avatar padrão.
- **Confira** todo lugar do jogador que resolvia id → nome/rosto (lista do mapa do código: painel, fila/
  `DeclaredActions`, balões, `GeneralBar`, `MapHint`, reação, pilha da peça, histórico) e diga no relatório como cada um
  passou a resolver NPC.
- Testes de página (jogador): NPC sem card = "Desconhecido" no painel/balão; `npc_cards` chega antes de
  `bars_updated` → nome e rosto aparecem; reconexão (`match_full_state` novo) mantém os cards; NPC entra na lista de
  Personagens com o nome do card. Os testes de isolamento continuam passando.

### Task 3: Modelo puro do jogador (`src/features/match/status/playerStatus.ts`)

Funções puras, testadas sem React (cópia **exata** da seção "Cópia dos avisos"):

- `statusState(effect): string` — a forma de estado.
- `gainNotice(effects: StatusEffect[], nameOf): { parts: TextPart[]; strong: boolean; tone: string /* token */ }` —
  R3 + tabela; `TextPart = { text: string; bold?: boolean }` (a UI pinta o negrito; nos fortes, vermelho).
- `canActAgainNotice(removed: StatusEffect[]): TextPart[]` (R4) e `cancelledNotice(description, blockedBy?)` (R13).
- `diffStatuses(prev, next): { gained: StatusEffect[]; lost: StatusEffect[] }` por id (R2).
- `isOutOfAction(list): StatusEffect | null` (o primeiro bloqueador por R3) e `actionBlock(list): { locked:
  StatusEffect | null; move: TextPart[] | null; attack: TextPart[] | null }` (R10, R11).
- `lockReason(effect): TextPart[]`, `glowColor(effects): string` (R9: `statusColor` do principal).
- `joinPt(items)` ("a", "a e b", "a, b e c").
- Testes por kind (todas as linhas da tabela, sense em cada nível/sentido, weakened por aptidão, paralyzed com 1–4
  domínios, injured, controlled com/sem nome e consigo mesmo, compelled irresistível), R3 com Inconsciente + Caído, R4.

### Task 4: Avisos na pilha (`StageNotice`, `usePlayerStatusNotices`)

**Arquivos:** novo `src/features/match/status/StageNotice.tsx` (casca: R8, X que vaza, timer R5, segurar), novo
`src/features/match/status/usePlayerStatusNotices.ts` (estado dos avisos: R2–R6, R13, R15), `mapCanvasStyles.ts`
(`StageNotices`: R7), `MatchErrorBanner.tsx`/`combatErrorMessages.ts` (R12), `GamePlayerPage.tsx`.

- O hook observa `state.statusEffects[id]` dos `myActorIds` (referência muda = chegou `status_effects_updated`; a base
  troca sem aviso quando chega `match_full_state` — exponha do reducer um contador de estado completo, ex.
  `fullStateSeq`, se não houver um) e `state.cancelledOwn`. Devolve a lista de avisos e `dismiss(id)`.
- Aviso de status: texto (Task 3) + `StatusTag` de cada ganho (só do que ele vê — é o que o servidor mandou).
- Montagem na `GamePlayerPage`, dentro de `StageNotices`, depois dos três avisos de hoje. O mestre não muda.
- Testes (fake timers): aparece com a etiqueta; some em 10 s; "Já pode agir" em 6 s; "saiu da fila" fica; X fecha;
  mouse sobre/dedo encostado segura e devolve o tempo inteiro; edição (mesmo id) não avisa; `match_full_state` não
  avisa; R3 um aviso só; R6 limite; R1 prefixo com dois personagens; R12 banner sem prefixo só para `blocked_by_status`.

### Task 5: Luz na borda do mapa (`MapEdgeGlow`)

**Arquivos:** novo `src/features/match/status/MapEdgeGlow.tsx` (+ gatilho, ex. `useEdgeGlow`), `GamePlayerPage.tsx`.

- R9 inteiro. Gatilho de status: o mesmo diff da Task 4 (reaproveite o hook/derivação, sem segundo diff divergente).
  Gatilho de dano: evento `hp_changed` novo em `state.events` (chegado depois da montagem), `hpChange < 0`, de um
  personagem meu.
- Cada disparo troca uma `key` (reinicia a animação). O elemento não intercepta toque.
- Testes (jsdom): dispara com a cor certa (família, Debilitado por aptidão, dano); não dispara em edição, em
  `match_full_state`, em cura (`hpChange > 0`) nem em dano de personagem alheio; reduced motion usa a variante sem pico.
  O visual (curva, só o mapa) é verificado no navegador.

### Task 6: Cadeado, balão do motivo e bloqueio parcial

**Arquivos:** `RailNav.tsx` (item `locked` com cadeado e `aria-disabled`), novo balão (ex.
`src/features/match/status/ActionLockBalloon.tsx`, ancorado no `actionItemRef`), `GamePlayerPage.tsx`
(`handleRailSelect`, `composeFromMap`, `showReactionSection`, envio), `PlayerActionPanel.tsx` + `ActionComposer.tsx`
(`moveBlockedReason`, `attackBlockedReason`), `actionDraft.ts` (`sendBlocked`).

- R10 e R11 inteiros, com o `actionBlock` da Task 3 sobre os status do `actorId`.
- Testes de página: ator atordoado → item "Ação" com cadeado e `aria-disabled`; tocar abre o balão com o texto e não
  abre o painel; X/fora/Escape fecha; toque no mapa abre o balão; status sai → cadeado some; painel aberto fecha quando
  o bloqueio chega; Preso → painel abre, Mover apagado com o motivo no hint, Atacar livre; Paralisado com `attack` →
  Atacar apagado; casa vazia não compõe movimento com Mover bloqueado. Testes de `RailNav` para o item bloqueado.

### Task 7: Status no histórico e "Revelar" do mestre

**Arquivos:** `historyRows.ts` (linha nova de `statusEffect`), `historyLines.ts` (`kind: "status"`, detalhes de status no
card do turno, R16/R17), `HistoryCard.tsx` (botão "Revelar"/"revelado" e a marca "Escondido", só quando a linha traz a
ação; o card continua não clicável no resto), `EventStream.tsx`/`HistoryTab.tsx` (props novas estáveis), novo
`src/features/match/status/RevealDialog.tsx` (R19), `GameMasterPage.tsx` (liga o diálogo e o hook da Task 1),
`GamePlayerPage.tsx` (só o nome por `characters`).

- O `HistoryLine` ganha os dados mínimos para a ação (ex. `reveal?: { effectId: string; label: string }[]` e
  `revealed?: boolean`, por linha e por detalhe); a decisão de mostrar é do modelo (R18), a página só passa
  `onReveal(effectId, title)` quando é o mestre. No jogador nada de revelar aparece.
- `nameOf` do histórico: `characters` primeiro (R17).
- Testes: `historyRows`/`historyLines` (evento de round, eventos no turno em ordem de `happenedAt`, os três `change`,
  Morto, número/apelido, nomes por `characters`); página do mestre (botão só em `public:false` não revelado; "revelado";
  turno com `concealedBy` mostra a marca e "Revelar"; clicar → diálogo → POST → histórico relido; erro com `detail`);
  página do jogador (eventos aparecem, sem botão).

### Task 8: "Revelar?" ao tirar o Escondido

**Arquivos:** `src/features/match/status/form/MasterStatusEditor.tsx`, `EditStatusSheet.tsx`,
`RemoveStatusDialog.tsx` (o sucesso do Tirar avisa quem saiu), `GameMasterPage.tsx` (abre o `RevealDialog` da Task 7
com R20).

- O editor desmonta no sucesso (e fecha sozinho quando o efeito some da lista): o aviso de "tirei este efeito" sobe para
  a página por uma prop (ex. `onRemoved(effect, characterId)`) chamada uma vez, antes do `onClose`, quando o efeito que
  **este editor mandou tirar** sumiu (cubra os dois caminhos: tirar direto e o `RemoveStatusDialog`, e a corrida com o
  fechamento automático). Só `kind === "hidden"` abre a pergunta.
- Testes: tirar um Escondido → pergunta com o nome; "Agora não" fecha sem POST; "Revelar" faz o POST do id do efeito
  tirado; tirar outro status não pergunta; recusa do Tirar não pergunta.

### Task 9: Documentação

- Novo `docs/dev/match/status-destaque.md` (PT): avisos (hook, casca, tempos, pilha), luz (gatilhos, camada), cadeado e
  bloqueio parcial (`actionBlock`), `npc_cards` (onde mora, quem lê, "Desconhecido"), histórico de status e Revelar
  (R16–R21), limites conhecidos (reações não pré-bloqueadas; jogador vê a revelação só na próxima releitura; cópia nova
  para o PD conferir; `controllerId` no histórico ainda vaza no back).
- Atualizar `status-na-mesa.md` e `status-aplicar.md` onde dizem "F5 fora"/"Revelar é da F5", e o parágrafo "Feature:
  match combat" do `CLAUDE.md` com o doc novo.
- "Respostas da implementação (F5)" nas notas do spec: as decisões R1–R21 e o que mais surgir nas tarefas.
