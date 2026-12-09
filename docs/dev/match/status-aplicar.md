# Aplicar, editar e tirar status (F4, só o mestre)

O mestre aplica, edita e tira efeitos de status na mesa. O jogador não muda em nada (continua só lendo, F3:
`status-na-mesa.md`). Spec (autoridade): "Seção da F4" no fim de
`docs/superpowers/specs/2026-12-04-status-effects-front-f4-f5-notas.md`. Contrato do fio:
`System_X_System/docs/dev/api/match-status-effects.md` (§3 nomes, §4 parâmetros, §5 comandos e erros, §8
`status_effects_updated`). Código: `src/features/match/status/form/` (telas) e `statusForm.ts` (modelo).

## Portas de entrada (todas só `isMaster`)

- **Caixa da peça** (`PieceStatusBox`): lápis (`pen.svg`) em cada linha abre a edição; no fim, um "＋ Aplicar status"
  **do personagem de cima** da casa (os outros da casa entram pelo "Aplicar em"). Passam por `usePieceStackItems`
  (`onEditStatus`/`onApplyStatus`), que fecha a caixa antes de abrir a tela.
- **Lista de Personagens:** as etiquetas viram botões (`StatusTag` com `onSelect`) e o fim da faixa ganha "＋ status"
  (`MasterStatusStrip`; o card do mestre sempre tem a faixa, mesmo sem status). `stopPropagation` evita abrir a ficha.
- **Painel de ação:** as etiquetas continuam só leitura.

A página (`GameMasterPage`) guarda um `statusScreen` (`apply` | `edit`) e monta `MasterStatusEditor`, que monta
`ApplyStatusSheet` ou `EditStatusSheet`. O editor lê o efeito **vivo** de `state.statusEffects` a cada render e fecha
se ele sumiu.

## Folha × janela (R1)

Cada tela decide sozinha com `useMatchLayout({ columnWidth: MASTER_COLUMN_WIDTH, queue: true })`: **folha** se
`stacked || landscape` (celular em pé, tablet em pé até 1279 px, celular deitado); **janela** nos demais
(`StatusLayer`). A folha é `fixed` acima da barra de baixo (`RAIL_BAR_HEIGHT`), com X/Voltar vazando; no celular deitado
fica ao lado do trilho esquerdo e **abaixo da barra de cima** (`TOP_BAR_HEIGHT`, `MatchStageTemplate.styles.ts`): a barra
é controle global da mesa e nenhuma folha a cobre. O mesmo campo (`StatusFormFields`) serve às duas telas, com
`layout: "stack" | "grid"`. Na **edição em janela** é uma grade só, rótulo à esquerda e controle à direita (inclui o
"Digitar" do apelido na coluna do controle); no Paralisado, Intensidade e Afeta empilham como duas linhas. No Aplicar
em janela, Intensidade e Afeta ficam lado a lado. A janela de Aplicar abre **só com a lista de status** (540 px); ao escolher o
primeiro, ela alarga até 1060 px (a largura troca de uma vez; `StatusLayer` anima um `transform` curto para o que já
estava na tela não saltar, `growFrom`) e o formulário entra da esquerda com `opacity`, nos números de `motion.ts`.
Barra de rolagem: a marrom (`earth`) vale para tudo dentro da folha e da janela. A ajuda do "Quem vê" fica num "?" ao
lado do rótulo (`FieldHelp`, Tooltip), não mais como frase embaixo.

## O modelo (`statusForm.ts`)

Puro e testado sem React. `StatusFormValues` é o estado do formulário; o picker tem 26 itens (`PICKER_ITEMS`):
Sentido e Debilitado entram uma vez por variante (5 sentidos, 3 aptidões), por isso passam dos 21 kinds menos Morto.

- `defaultValues(item)`, `toParams(values)`, `fromEffect(effect)` (edição), `validate(values, ctx)`,
  `toVisibility(values, ownerOf)`, `toEditPayload(id, values, ownerOf)`, `alreadyHas(map, characterId, item)`.
- **Intensidade (R3):** Paralisado/Atônito/Atordoado começam "Não definida" (sem `points`); ＋ dá 1, − em 1 volta a
  não definida. Vida (`hpPerRound`) e Lento (`penalty`) começam e param em 1. Sem teto no front (o contrato não dá).
  Tato anulado ainda manda `faces` (o contrato exige).
- **Quem vê (R4, o "padrão"):** a opção igual ao padrão do kind (§3: kind público → "Todos"; escondido → "Mestre e
  alvo") leva o selo "padrão" e, escolhida, manda `{"mode":"default"}`. As exceções cruzam: "Mestre e alvo" manda
  `default` num kind escondido e `owner` num público; "Todos" manda `default` num público e `public` num escondido.
  Na edição: `default` marca a opção padrão; `public` → Todos; `owner` → Mestre e alvo; `players` vazio/ausente →
  Só o mestre; `players` com ids → Escolher.
- **Escolher (R6):** o olho é por **personagem de jogador**, mas o fio leva **ids de usuário** dos donos marcados, sem
  repetição (dois personagens do mesmo jogador = um id). NPC leva o selo NPC no lugar do olho. Quem recebe já vem com o
  olho marcado. "Escolher" que só dá NPC (zero ids) é bloqueado. Na edição (R5) só a coluna "Vê" aparece, e
  `seerPlayerIds` do servidor é convertido para personagens pelo `ownerOf` ao abrir.
- **Controlado (R7):** "Quem controla" é opcional, escolha única (tocar de novo desmarca), pode ser o próprio alvo;
  sem marcação, sem `controllerId`.
- **"Digitar" do apelido (R11):** sem mouse, tocar em "Digitar" grava `localStorage["statusAliasTyping"] = "1"` e o
  campo já vem aberto nas próximas vezes. Não é chave de auth (o interceptor 401 não muda).

## Correlação com o servidor (R8, `useStatusCommand`)

O comando enviado fica **pendente** (botão `disabled`, "Aplicando…"). `run(characterIds, send)` guarda um *baseline*
(referências das listas dos personagens do comando + o `lastError` de então):

- **Sucesso** = a referência da lista de algum personagem do comando mudou (chegou `status_effects_updated`) depois do
  envio: chama `onSuccess` e a tela fecha. Tirar o último efeito também conta (a entrada some do mapa).
- **Recusa** = `state.lastError` novo (outra referência) cujo `sentType` é o do comando: a tela fica aberta e mostra o
  `errorBox` com a `message` do servidor. Decide-se só por `code`/`characterIds`/`sentType`, nunca pela prosa.
- `status_effect_exists` com `characterIds` marca esses personagens como "já aplicado", tira-os de "Recebe", volta ao formulário
  e **não aplica em ninguém** (nada é reenviado).
- **Banner da mesa:** `GameMasterPage` esconde do `MatchErrorBanner` as recusas de apply/edit/remove **só enquanto a
  tela delas está aberta** (a recusa aparece no `errorBox`). Fechou a tela, o banner volta ao normal.
  `restore_refused` **sempre** aparece no banner.

## "Ações perdidas" no Tirar (R9)

Tirar um efeito pode ter derrubado ações da fila (`cancelledActionIds`) ou trocado reações (`swappedReactionIds`). O
reducer guarda a última descrição conhecida:

- `state.cancelledActions: Record<actionId, QueuedAction>`: a ação como a fila a tinha no `action_cancelled`
  (descrita por `describeHistoryAction`). Só existe se a ação estava em `state.queue` (ou seja, só no mestre).
- `state.knownReactions: Record<reactionId, PendingReaction>`: a última descrição de toda reação vista em
  `resolution_updated` e `match_full_state.resolution`.
- Ambos zeram no `turn_closed` e perdem a entrada no `action_restored`/`reaction_restored`. Sem entrada, a linha diz
  "Uma ação da fila" / "Uma reação".

`RemoveStatusDialog` mostra duas saídas ("Tirar e devolver as ações" / "Tirar sem devolver as ações") quando
`cancelledActionIds` **ou** `swappedReactionIds` não está vazio, ou o kind é Morto (dialog próprio, com o intervalo de
vida em `hpRange`, vindo do resumo da ficha que o mestre já tem). Nos outros casos, "Tirar status" remove direto, sem pergunta.

## `action_restored` / `reaction_restored` (reducer)

Mensagens novas do servidor entram em `COMBAT_TYPES` (`useMatchWs.ts`), senão nunca chegam ao reducer. `useMatchCombat`
carimba o `declaredSource` nas duas.

- **`action_restored`, mestre** (`declaredSource: "queue"`): reinsere a ação em `state.queue` diante de
  `beforeActionId` (ou no fim; id já presente = atualiza no lugar), com `bars: []` até o `action_queued` seguinte
  redescrevê-la. Daí vêm o **item da fila e o fantasma no mapa**, ambos desenhados de `state.queue`. A linha "declarada"
  do NPC no Histórico **não volta**.
- **`action_restored`, dono:** recria a `DeclaredAction` `queued` (move/attack/interact lidos da `Declaration`).
- **`reaction_restored`:** decide só por `declaredSource`. Mestre (`"queue"`): apenas tira a reação de
  `knownReactions` (a fonte dele é o `resolution_updated` seguinte) e nunca toca `ownReactions`. Dono: reinsere em
  `ownReactions` como `attached` (sem duplicar). `replacedReactionId` é opcional e **não** identifica o papel; por isso o
  `declaredSource` é carimbado em `useMatchCombat`, e o mestre nunca ganha uma reação "própria".
- `restore_refused` e `characterIds` passam por `WS_ERROR`/`lastError` como qualquer erro.

## Avisos de status na fila do mestre (`statusNotes.ts`)

Cada linha do `QueuePanel` mostra, entre os detalhes e o "Ajustada:", os avisos calculados dos status **atuais** do ator
(`useQueueStatuses`): Lesionado inutilizado ("Usa o ataque, que está inutilizado.") e Compelido ("Compelido a:
{conduta}" + " · irresistível"). A fila só re-renderiza quando muda um status de quem tem ação nela. Sem a lista do
mestre, cai nos `statusNotes` do fio.

## Campos numéricos (`NumberStepper`)

Um controle só para Intensidade, Penalidade e "Vida ao voltar": `−` valor `＋`.
- **Computador** (`useFinePointer`: `(hover: hover) and (pointer: fine)`): o número é um campo de digitar (`inputMode="numeric"`, só dígitos; `-` só com mínimo negativo). Aplica ao digitar, respeitando `min`/`max`: abaixo do mínimo o texto fica como digitado até sair do campo (pode ser o começo de "15"); acima do teto mostra o teto na hora. Vazio = "não definida" quando `allowUndefined`, senão volta ao último válido ao sair.
- **Toque**: o número é uma faixa (`role="spinbutton"`, sem teclado virtual) que se arrasta na horizontal, relativa ao ponto onde o dedo começou: devagar 1 unidade a cada 8 px, rápido até 5 por 8 px (constantes e curva em `numberStepperMath.ts`). Riscos de dial andam com o dedo e "‹ ›" esmaecidos marcam que arrasta. Sem inércia; `touch-action: pan-y` deixa a folha rolar na vertical. Com `allowUndefined`, passar do mínimo à esquerda chega a "não definida" (o degrau abaixo do mínimo).
- Os botões `−`/`＋` ficam nos dois modos (ajuste fino); setas do teclado mudam a faixa focada.
- Intensidade ao lado do Apelido: `StatusFormFields` é um contêiner de container query (`status-form`, `STATUS_FORM_PAIR_MIN` = 440 px) e vale só para os tipos cujo único campo é a Intensidade. O Paralisado (Intensidade + Afeta) não muda.

## Limites conhecidos

- **"Cancelada por …" só para o que foi visto ao vivo:** o histórico gravado (`GET /history`) não guarda a causa
  do cancelamento. O reducer guarda `blockedBy` do `action_cancelled` em `cancelCauses[actionId]` (só da sessão) e
  `historyRows` o casa pelo uuid do evento `actionCancelled`. Depois de recarregar, ou para quem não vê o status
  (o dono só recebe os tipos que vê), a linha cai no texto antigo ("{nome} cancelou…") até o back gravar a causa.
  Cancelamentos em cascata sem status (movimento empilhado, `attach_reaction`) nunca trazem causa.
- **Sem "Ligado a"/`actionId`:** o mockup tem, a F4 não. Os payloads não levam `actionId`.
- **Revelar é da F5** (junto com avisos, luz na borda, cadeado e histórico).
- **Lento como está no back:** `penalty` sem teto e mínimo 1 só na tela; o front não o reinterpreta.
- **Ações perdidas sem descrição depois de recarregar:** `cancelledActions`/`knownReactions` vivem só na sessão; a
  reconexão mostra "Uma ação da fila" / "Uma reação".
- **Sem timeout no pendente:** se nada chega, a tela fica em "Aplicando…". Qualquer mudança na lista de um alvo fecha
  a tela (inerente à R8).
- **Pendente editável:** o formulário continua editável enquanto o comando está pendente.
- **Cópia inventada:** a linha de reação do Tirar ("Reação: {rótulo} ({ator})") e as frases dos avisos da fila (R10) não
  vêm do PD.
- **"Digitar" abre o campo sem foco** (quem usa teclado precisa tocar nele); Enter no campo não aplica.
- **Borda:** `playerIds` sem personagem na partida deixa `seers` vazio na edição e o jogador é descartado ao salvar.
- Comprimento de apelido/conduta é medido por `.length` (UTF-16), o servidor mede runas.
