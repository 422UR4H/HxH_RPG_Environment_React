# F4 do front dos efeitos de status — o mestre aplica, edita e tira (plano)

> Plano de implementação (2026-12-07). **Spec (autoridade):** "Seção da F4 — para quem implementa", no fim de
> `docs/superpowers/specs/2026-12-04-status-effects-front-f4-f5-notas.md` (este repo). Contrato do fio:
> `/home/azzurah/Documentos/HxH_RPG_Environment_Project/System_X_System_Project/System_X_System/docs/dev/api/match-status-effects.md`
> (§3 nomes e apelidos, §4 parâmetros, §5 comandos e erros, §7 quem vê, §8 `status_effects_updated`).
> Branch: `feat/status-effects-apply-f4` (React). Só front; o back já está no `main`.

## Global Constraints (valem para TODA tarefa)

- **Leitura obrigatória antes de escrever UI** (tarefas 3, 4, 5): no repo React,
  `docs/superpowers/specs/2026-11-22-status-effects-front-prompt-po.md` — seções "Regras de desenho que o dono e o
  líder de PD já corrigiram", "Mockups não são especificação de espaçamento" e "Textos (cópia aprovada)": **cada
  item vale como requisito**. Mockup: `docs/superpowers/specs/2026-11-21-status-effects-front-mockups/mestre-v7.html`
  (o HTML é gerado pelo `<script>` no fim do arquivo: leia o script e o CSS; **menos a etapa 6 "Aba Status"**, e o
  "Ligado a" do mockup **não existe** na F4). Leia também `docs/dev/match/status-na-mesa.md` (o que a F3 fez).
- **O contrato é a fonte da verdade do fio.** Lacuna no contrato ou no spec: **pare e reporte NEEDS_CONTEXT**, não
  contorne. Nunca parsear a prosa das mensagens de erro: decidir só por `code` (e `characterIds`, `sentType`).
- **Código em inglês** (identificadores, nomes de arquivo, títulos de teste `describe`/`it`); **tela, comentários e
  docs em português**. `verbatimModuleSyntax`: tipo só com `import type`.
- **Cor só por token** (`src/styles/tokens.ts`); um teste falha com hex/rgba crus. **Nenhuma cor nova de palette**
  (decisão do designer: se faltar, pare e reporte). Verde de selecionado = `green500` (borda); nunca dourado.
- **Padrão do site primeiro** (`src/components/CLAUDE.md`, regra promote-don't-duplicate): `CloseButton` (X vermelho
  `x-red.svg`), `BackButton` (`setavoltarcomponta.svg`), `ExpandButton` (`arrowheadDown.svg`, girada 180° aberta),
  `Badge` (selo NPC), `MinusButton`/`PlusButton`, `FormInput`, `ConfirmDialog`/`InfoDialog`/`EdgeDrawer`, a peça de
  gungi **sem emblema** (moldura + avatar; procure o componente que o painel de ação da F2 usa no círculo),
  `errorBox` (`src/styles/errorBox.ts`) para recusa do servidor, `Ativo 10.svg` (check) e `pen.svg` (lápis). Procure o
  equivalente antes de criar; **nada de emoji como ícone**.
- **Medidas fixadas pelo PD** (prompt do PD, "Regras de desenho"): X e Voltar 36 px, 10 px para fora no topo, 8 px para
  dentro na lateral, alinhados; check ≈ 40 px centrado na caixa vazando por igual; seta do "Aplicar em" ≈ 42 px na
  coluna das caixas; seta do "Digitar" ≥ 1,8 em (mín. 26 px, margem negativa, sem crescer a linha); segmentados com
  texto centrado nos dois sentidos; controles do mesmo bloco no desktop com a mesma largura e altura (34 px); caixa do
  "Aplicar em" 44 px; segmentados do Lesionado 32–34 px; título do status em **branco** (a cor da família só no ícone
  e no traço); folha na altura do conteúdo; mais espaço entre grupos que entre rótulo e conteúdo.
- **Só o mestre** vê qualquer porta de entrada ou tela da F4; o jogador continua só lendo (nenhuma mudança no jogador).
- **Não mexer** no que a F3 entregou além do que a tarefa pede (texto, ícone ou espaçamento mexido sem pedido = regressão).
- **Desempenho:** a F3 fixou memos (`PieceAnchoredLayer`, painel, lista, `NO_STATUS_EFFECTS`, `useStableSet`, os
  testes "panel and aside isolation" das duas páginas). Callbacks novos passados a filhos `memo` usam
  `useLatestCallback`/`useCallback` estáveis; os testes de isolamento existentes têm de continuar passando.
- **Mensagem WS nova de servidor → cliente tem de entrar em `COMBAT_TYPES`** (`src/hooks/useMatchWs.ts`), senão
  nunca chega ao reducer (bug real da F3).
- Verificação por tarefa: `npx tsc -b`, `npx eslint <arquivos tocados>`, `npx vitest run <testes tocados>` e, no fim
  da tarefa, `npm run test` inteiro. Commits pequenos, mensagem em inglês no padrão `feat(status): …`; adicionar
  arquivos **pelo nome** (nunca `git add -A`/`.`). Não tocar em `docs/superpowers/specs/2026-12-04-…-notas.md`
  (o controlador cuida dele).
- Este repo roda no checkout principal (`System_X_System_React/`), branch `feat/status-effects-apply-f4`. Não criar
  worktree, não trocar de branch, não fazer stash.

## Decisões do controlador (rulings; vão para "Respostas da implementação" nas notas)

- **R1 — Folha × janela:** folha quando `useMatchLayout()` diz `stacked` ou `landscape` (celular em pé, tablet em pé até
  1279 px, celular deitado); janela nos demais (colunas laterais: tablet deitado, computador, widescreen).
- **R2 — Descrição sob o título** (o mockup mostra uma linha por status; o spec não lista as 20): curta, tirada da doc
  de jogo `System_X_System/docs/game/combate/efeitos-de-status.md` ("Os status, um por frase"), com a cópia aprovada do
  Preso. Tabela na Tarefa 2.
- **R3 — Intensidade (−/＋):** Paralisado/Atônito/Atordoado começam "Não definida" (sem `points`); ＋ a partir de
  não definida = 1; − em 1 = volta a não definida. Vida (`hpPerRound`) começa em 1, mínimo 1. Lento (`penalty`)
  começa em 1, mínimo 1. Sem teto no front (o contrato não dá teto).
- **R4 — Quem vê "padrão":** a opção igual ao padrão do tipo (contrato §3: kind público → "Todos"; kind escondido →
  "Mestre e alvo") leva o selo "padrão" e, escolhida, manda `{"mode":"default"}`. Na edição, `mode: "default"` marca a
  opção padrão; `public` → Todos; `owner` → Mestre e alvo; `players` com `[]`/ausente → Só o mestre; `players` com ids →
  Escolher. **Exceção:** a opção "padrão" de um kind escondido é "Mestre e alvo", então "Mestre e alvo" escolhido num
  kind escondido manda `default` e num kind público manda `owner`; "Todos" num kind público manda `default` e num
  escondido manda `public`.
- **R5 — Escolher na edição:** a janela de edição não tem a lista de status, mas com "Escolher" mostra a lista de
  personagens **só com a coluna Vê** (sem Recebe), marcando os personagens de jogador cujo dono está em `playerIds`.
- **R6 — Escolher:** o olho é por personagem de jogador; o fio leva os **ids de usuário** dos donos marcados, sem
  repetição (dois personagens do mesmo jogador = um id). Quem recebe já vem com o olho marcado. NPC: selo NPC no lugar
  do olho.
- **R7 — Controlado:** campo "Quem controla" **opcional**: a mesma lista de personagens da partida (peça de gungi, nome,
  classe), escolha única, tocar de novo desmarca; pode ser o próprio alvo (o contrato permite). Sem marcação = sem
  `controllerId`.
- **R8 — Correlação com o servidor:** o comando enviado fica "pendente" na tela; sucesso = chegou
  `status_effects_updated` de um dos personagens do comando depois do envio (fecha a tela); recusa =
  `state.lastError` novo com `sentType` igual ao tipo enviado (fica na tela, `errorBox` com a `message` do servidor).
  `status_effect_exists` com `characterIds` marca esses como "já tem", desmarca-os de Recebe e não aplica em ninguém.
- **R9 — "Ações perdidas" no Tirar:** o reducer do mestre guarda a última descrição conhecida de cada ação cancelada
  (texto da fila no instante do `action_cancelled`) e de cada reação trocada; sem descrição (ex.: depois de recarregar a
  página), a linha diz "Uma ação da fila" / "Uma reação". Os dois botões aparecem quando `cancelledActionIds` **ou**
  `swappedReactionIds` do efeito não estão vazios; nos outros casos (inclusive efeito aplicado no turno aberto sem nada
  derrubado), só "Tirar status".
- **R10 — Avisos da fila (cópia):** Lesionado inutilizado: "Usa {o ataque|a defesa|o movimento|a esquiva}, que está
  inutilizad{o|a}." (rótulo da etiqueta: "Lesionado"); Compelido: "Compelido a: {conduta}" + " · irresistível" quando
  for. Calculados dos status **atuais** do ator (o mestre recebe todos), pela regra do servidor (Tarefa 6).
- **R11 — Lembrar o campo de apelido aberto:** `localStorage["statusAliasTyping"] = "1"` quando o mestre toca em
  "Digitar" num aparelho sem mouse; com a chave, o campo já vem aberto. Não é chave de auth (o interceptor 401 não muda).

---

### Task 1: Fio da F4 — tipos, comandos, `action_restored`/`reaction_restored`, memória das canceladas

**Arquivos:** `src/features/match/combat/combatMessages.ts`, `normalizeWire.ts`, `combatReducer.ts`,
`combatErrorMessages.ts` (se preciso), `src/hooks/useMatchWs.ts`, testes em `src/features/match/combat/__tests__/` e
`src/hooks/__tests__/` (siga onde os testes vizinhos já moram).

O que fazer (contrato §5, §6, §8 — leia-os):

1. **Tipos.**
   - `StatusVisibility.mode` ganha `"owner"`.
   - `StatusEffect` ganha (só o mestre, opcionais): `turnActionId?: string`, `cancelledActionIds?: string[]`,
     `swappedReactionIds?: string[]`. `normalizeWire` converte `null`→ausente/[] como já faz com as listas.
   - `WsError` ganha `characterIds?: string[]` (só vem em `status_effect_exists`); `useMatchWs` repassa o campo do
     `error` do fio.
   - `QueuedAction` ganha `statusNotes?: StatusNote[]` com
     `StatusNote = { kind: StatusEffectKind; domain?: "attack"|"defense"|"movement"|"dodge"; conduct?: string; irresistible?: boolean }`.
   - Payloads de saída: `ApplyStatusEffectPayload = { characterIds: string[]; kind: StatusEffectKind; sense?: SenseKind; aptitude?: Aptitude; params: StatusEffectParams; alias?: string; visibility?: StatusVisibilityInput }`,
     `EditStatusEffectPayload = { statusEffectId: string; params?: StatusEffectParams; alias?: string; visibility?: StatusVisibilityInput }`,
     `RemoveStatusEffectPayload = { statusEffectId: string; restoreCancelledActions?: boolean; hp?: number }`,
     com `StatusVisibilityInput = { mode: "default" | "public" | "owner" } | { mode: "players"; playerIds: string[] }`.
     **Nunca** `actionId` (fora da F4).
   - Entrada: `ActionRestoredPayload = { actionId: string; action: unknown; beforeActionId?: string }` e
     `ReactionRestoredPayload = { turnId: string; reactionId: string; actorId: string; reactionKind: string; consumedActionIds: string[]; replacedReactionId?: string }`.
2. **Comandos** em `useMatchWs`: `sendApplyStatusEffect`, `sendEditStatusEffect`, `sendRemoveStatusEffect`, pelo
   mesmo caminho rastreado dos outros comandos (o que preenche `sentType` do erro — veja `sendRaw`/`lastSentTypeRef`).
3. **Reducer:**
   - `action_restored`: **mestre** — a ação já volta pelo `action_queued` que o servidor manda logo depois (contrato
     §5: "o `action_queued` que vem logo depois tem o mesmo `actionId` e só a redescreve"); confira no reducer se
     `action_queued` de um id desconhecido já insere na posição certa da fila (a fila do mestre é ordenada por
     `queueOrder.ts`? Leia). Se a posição vier de `beforeActionId`, insira diante dele (ou no fim). **Dono (jogador)** —
     recoloca a ação em `ownQueue`/`declared` como a reconciliação B12 faz (leia como `match_full_state.ownQueue` e
     `action_cancelled` mexem em `declared`), diante de `beforeActionId` ou no fim. Teste os dois lados.
   - `reaction_restored`: dono — põe/mantém em `ownReactions` com esse `reactionId`, `attached` (mesma forma de
     `ownReactions[]`, sem `opened`); mestre — só registra (a fonte é o `resolution_updated` seguinte), ou ignora.
   - **Memória das canceladas (R9):** no mestre, ao receber `action_cancelled`, guardar em
     `state.cancelledActionLabels[actionId]` o texto curto da ação como a fila o mostrava (reuse o helper de texto que o
     `QueuePanel`/histórico usa para uma ação; leia `historyLines.ts`/`QueuePanel`) — se não houver helper que dê uma
     frase curta, guarde a `QueuedAction` inteira em `state.cancelledActions[actionId]` e deixe o texto para a Tarefa 4.
     Para reações trocadas, guarde o necessário da `PendingReaction` que sai do `resolution_updated` (o ator e o tipo).
     Limpe as entradas quando a ação volta (`action_restored`). Não crescer sem limite: limpar no `turn_closed`.
   - `restore_refused` chega como `error` comum (já vai para `lastError`); nada novo, só confira com teste.
4. **`COMBAT_TYPES`:** `action_restored`, `reaction_restored`.

Testes (TDD): normalização dos campos novos; `action_restored` no mestre e no dono (com e sem `beforeActionId`);
`reaction_restored` no dono; `WsError.characterIds` repassado; os três `send*` mandam o envelope e o `sentType`
certos; memória das canceladas criada e limpa.

### Task 2: Modelo puro do formulário (`statusForm.ts`)

**Arquivos novos:** `src/features/match/status/statusForm.ts`, `statusFormCatalog.ts` (ou um arquivo só, se couber em
~300 linhas), testes em `src/features/match/status/__tests__/`. Sem React.

Dá às telas tudo o que não é desenho:

1. **Itens escolhíveis (o "picker"):** uma entrada por `(kind, variante)` aplicável: os 19 kinds menos `dead`, com
   `sense` desdobrado em Visão/Audição/Olfato/Tato/Paladar e `weakened` em Corpo/Mente/Espírito debilitado. Cada item:
   `key` estável (`"sense:vision"`, `"weakened:physical"`, `"paralyzed"`…), kind, variante, nome (reuse
   `statusCatalog.ts`), ícone e cor (reuse `statusColor`/ícones do catálogo), família. **Ordem da grade do desktop**
   (prompt do PD): 3 colunas, famílias da maior para a menor, linha por linha — Consciência e corpo (Paralisado,
   Atônito, Atordoado, Inconsciente, Preso), Sentidos (Visão, Audição, Olfato, Tato, Paladar), Vida (Sangrando,
   Queimando, Congelando, Envenenado) · Testes (Corpo, Mente, Espírito debilitado), Guarda (Caído, No ar, Guarda
   aberta), Mente (Compelido, Controlado) · Parte do corpo (Lesionado, Lento), Ar (Asfixiando), Presença (Escondido).
   Nomes das famílias como acima. No picker, Sentido aparece pelo nome do sentido ("Visão"), não "Visão anulada".
2. **Descrição (R2)** — uma linha por item, para o subtítulo da folha/janela:
   - Paralisado: "O que está marcado não obedece; a mente está inteira."
   - Atônito: "A mente trava: não age e não reage."
   - Atordoado: "Fora de ação: não age, não reage e não usa os sentidos."
   - Inconsciente: "Sem consciência: não age, não reage. Traz o Caído junto."
   - Preso: "Não se desloca, mas age e reage normalmente."
   - Lesionado: "As partes marcadas estão machucadas ou inutilizadas."
   - Lento: "Penalidade na velocidade do movimento."
   - Sentido (qualquer): "Prejudicado pesa nos testes do sentido; anulado faz o teste falhar."
   - Debilitado (qualquer): "Desvantagem em todo teste da aptidão."
   - Sangrando/Queimando/Congelando/Envenenado: "Perde vida a cada round."
   - Asfixiando: "Sem ar."
   - Caído: "No chão: esquiva, repelir e escape ficam mais difíceis."
   - No ar: "Não muda a trajetória; sem esquiva por reflexo e sem escapar."
   - Guarda aberta: "Descuidado: sem esquiva por reflexo e sem repelir. Sai quando a batalha acaba."
   - Compelido: "Carrega uma conduta imposta. O sistema avisa o mestre quando ele age."
   - Controlado: "Outro manda no personagem."
   - Escondido: "Quem não o percebeu não o vê em lugar nenhum."
   - Morto (só na edição/tirar): "Morreu: não age, não reage e todos o veem."
3. **Sugestões de apelido** (contrato §3, com **"Amarrado"**): Visão — Cego, Ofuscado · Audição — Surdo, Zumbido · Tato
   — Tonto, Vertigem, Dormente · Corpo debilitado — Enjoado, Febril, Fraco · Mente debilitada — Abalado, Confuso ·
   Espírito debilitado — Aura abalada, Desanimado · Paralisado — Em choque, Travado · Atônito — Em pânico, Horrorizado ·
   Preso — Agarrado, Amarrado, Soterrado, Pendurado · Compelido — Amedrontado, Hipnotizado, Em fúria · Escondido —
   Furtivo, Emboscado · Guarda aberta — Desprevenido, Surpreso · Queimando — Em chamas · Asfixiando — Afogando,
   Estrangulado. Os demais (Lesionado inclusive): sem sugestões. Apelido: até 60 caracteres depois de aparado.
4. **Estado do formulário** (`StatusFormValues`) por kind e `defaultValues(item)`:
   - `paralyzed`: `domains` (os quatro marcados), `points` (indefinido). `stupefied`/`stunned`: `points` (indefinido).
   - `bleeding|burning|freezing|poisoned`: `hpPerRound` = 1. `slowed`: `penalty` = 1 (R3).
   - `sense`: `level` = `"impaired"`, `disadvantage` = true, `penalty` = 0; Tato: `faces` vazio (obrigatório escolher).
   - `weakened`: `disadvantage` = true, `penalty` = 0.
   - `injured`: as quatro partes em "Nada" (obrigatório marcar ao menos uma).
   - `compelled`: `conduct` = "", `irresistible` = false. `controlled`: `controllerId` indefinido.
   - Sem parâmetros (`unconscious`, `restrained`, `prone`, `airborne`, `openGuard`, `asphyxiating`, `hidden`): nada.
   - Comuns: `alias` = "", `whoSees` = a opção padrão do kind (R4), `seers` (personagens marcados em "Vê").
5. **`toParams(values)`** — só os campos do kind (contrato §4; campo estranho é recusado): Paralisado manda **sempre**
   `domains` (na ordem `attack, defense, movement, dodge`) e `points` só se definido; Atônito/Atordoado `points` só se
   definido; vida `hpPerRound`; Lento `penalty`; Sentido: `level`; prejudicado manda `disadvantage` e `penalty`;
   **anulado não manda nenhum dos dois**; Tato manda `faces` (ordem `touch, balance, preemption`); Debilitado
   `disadvantage`, `penalty`; Lesionado `injuries` só com as partes ≠ Nada; Compelido `conduct` aparado e
   `irresistible`; Controlado `controllerId` só se marcado; sem parâmetros → `{}`.
6. **`fromEffect(effect)`** — a edição parte do efeito do servidor: todos os campos voltam (inclusive `domains` do
   Paralisado e `points` ausente = não definida); `whoSees` pelo `visibility` (R4); `seers` pelos `playerIds`.
7. **`validate(values, ctx)`** → `{ ok: true } | { ok: false; reason: string }` (texto de tela, PT) para **impedir
   antes** (o botão fica desabilitado e a razão aparece em `FieldHelpText` ou equivalente):
   - Paralisado sem nenhum "Afeta" marcado: "Marque ao menos uma parte que não obedece."
   - Lesionado sem nenhuma parte: "Marque ao menos uma parte."
   - Sentido prejudicado / Debilitado com `disadvantage` false e `penalty` 0: "Marque a desvantagem ou ponha uma penalidade."
   - Tato sem face: "Marque ao menos uma face do Tato."
   - Compelido com conduta vazia: "Escreva a conduta." (e mais de 255 caracteres: "A conduta passa de 255 caracteres.")
   - Apelido > 60: "O apelido passa de 60 caracteres."
   - Aplicar sem ninguém em Recebe: "Escolha ao menos um personagem."
   - Escolher sem ninguém em Vê: permitido (= ninguém além do mestre vê; mandar `players` com os ids marcados, que
     podem ser `[]`)? **Não:** se o mestre quer só ele, há "Só o mestre". Com Escolher e nenhum marcado, impedir:
     "Marque quem vê, ou escolha Só o mestre."
8. **`toVisibility(values, kind)`** (R4/R6): Todos/Mestre e alvo/Só o mestre/Escolher → `StatusVisibilityInput`, com
   "padrão" → `{mode:"default"}`; Escolher → ids de usuário dos donos marcados, sem repetição.
9. **`alreadyHas(statusEffects, characterId, item)`**: o personagem já tem o `(kind, variante)` (sentido por `sense`,
   debilitado por `aptitude`).
10. **`applyButtonLabel(names)`**: 1 → "Aplicar em {nome}"; n → "Aplicar nos {n} personagens"; no Confira: "Aplicar
    nos {n}".

Testes (TDD) cobrindo cada ponto acima, em especial: anulado sem `disadvantage`/`penalty`; Paralisado sempre com
`domains`; `fromEffect`→`toParams` de um Paralisado sem `points` devolve `domains` e nenhum `points`; R4 nos dois
sentidos para um kind público e um escondido; Escolher sem repetição de dono.

### Task 3: Peças do formulário (componentes de campo)

**Arquivos novos** em `src/features/match/status/form/` (um por componente, com testes RTL em `__tests__/`). Sem
lógica de envio: recebem `values`/`onChange` e o contexto.

- `StatusSheetHeader` — Voltar (opcional) e X no topo, alinhados (medidas das Global Constraints); abaixo, o ícone do
  status (≈ 44 px, fundo na cor da família a 25 %, ícone na cor da família) na altura do bloco título (branco) +
  descrição. Mockup: `.sh-h`, `.tt`.
- `IntensityStepper` — "−", valor (ou "—" com a linha "Não definida" embaixo, quando permitido), "＋" (R3). Para
  Paralisado/Atônito/Atordoado, abaixo do controle, uma linha curta: **"Não definida: não se recupera sozinho e segue
  impedindo até você definir ou tirar."** (só quando está não definida). Rótulo "Intensidade".
- `AffectsToggles` — "Afeta": Ataque · Defesa · Movimento · Esquiva, quatro botões iguais, alternáveis, verdes quando
  ligados (`.tgl`).
- `SenseFields` — nível (segmentado "Prejudicado · Anulado"); com prejudicado: "Desvantagem" (alternável) e
  "Penalidade" (stepper ≥ 0); com anulado, os dois somem; Tato: "Faces" (Toque · Equilíbrio · Preempção, alternáveis).
- `WeakenedFields` — "Desvantagem" (alternável) e "Penalidade" (stepper ≥ 0).
- `InjuriesGrid` — "Como está cada parte": uma linha por parte (Ataque, Defesa, Movimento, Esquiva), segmentado
  "Nada · Machucado · Inutilizado" (32–34 px), grade rótulo + controle.
- `ConductFields` — "Conduta" (campo de texto, até 255) e "Irresistível" (alternável).
- `ControllerPicker` (R7) — "Quem controla (opcional)", lista de escolha única no formato da lista de personagens.
- `AliasField` — rótulo "Apelido do status" + "(opcional)"; sugestões como pílulas (a linha cheia encosta nos dois
  lados, a última incompleta no tamanho natural à esquerda — `.chips`); tocar numa pílula a escolhe (verde) e põe o
  texto no campo; tocar de novo desmarca. **Sem mouse** (`matchMedia("(hover: hover) and (pointer: fine)")` falso):
  campo fechado, "Digitar" + seta (`arrowheadDown.svg`) ao lado do rótulo; tocar abre o campo abaixo do rótulo e grava
  R11. **Com mouse**, ou com R11 gravado, ou com apelido já preenchido: campo aberto, sem "Digitar".
- `WhoSeesField` — rótulo "Quem vê"; segmentado Todos · Mestre e alvo · Só o mestre · Escolher, com "padrão" pequeno
  embaixo da opção padrão; embaixo, a linha de ajuda fixa: **"Quem enxerga este status daqui para frente. Para mostrar
  a todos o que ficou escondido, use Revelar, no histórico."**; com Escolher, mais a linha "Marcados com [ícone de
  olho] veem os status aplicados." (ícone de olho em SVG inline ou `react-icons`, nunca emoji).
- `ApplyToBox` (R6) — caixa "Aplicar em" (44 px): o resumo (nomes separados por vírgula + "N personagem(ns)") e a seta
  grande (≈ 42 px, na coluna das caixas); aberta, a lista dentro, separada por um traço. Cabeçalho da lista:
  "Personagem", "Vê" (só com Escolher), "Recebe". Linha: peça de gungi sem emblema + capa de fundo (o card da lista de
  personagens da F3 usa capa: siga ele), nome e classe; caixa "Recebe" (check `Ativo 10.svg`, borda `green500`,
  linha selecionada com borda verde); coluna "Vê": caixa com olho para PJ, `Badge` "NPC" para NPC. Quem **já tem** o
  status: linha apagada com "já tem" no lugar da caixa, não marcável. Modo "só Vê" (R5, para a edição): sem a coluna
  Recebe.

Testes: cada componente renderiza a cópia exata acima; `AliasField` nos três casos (sem mouse, com mouse, já com
apelido) com `matchMedia` mockado; `ApplyToBox` não deixa marcar "já tem" e mostra NPC com selo; `WhoSeesField` mostra
"padrão" na opção certa.

### Task 4: As telas — Aplicar, Confira, Editar, Tirar

**Arquivos novos** em `src/features/match/status/form/`: `ApplyStatusSheet.tsx` (contêiner que decide folha ×
janela por R1), `StatusPicker.tsx` (lista de status do desktop), `ConfirmApplyStep.tsx`, `EditStatusSheet.tsx`,
`RemoveStatusDialog.tsx`, um hook `useStatusCommand.ts` (R8). Testes RTL com o reducer/estado simulado.

- **Aplicar** (abre com um personagem já marcado em Recebe):
  - **Folha** (R1): primeiro a escolha do status (a mesma lista do `StatusPicker`, numa coluna; o mockup não desenha
    esse passo no celular — use a grade em uma ou duas colunas, mesma ordem e mesmas famílias), depois o formulário
    com Voltar (volta à escolha) e X. A folha fica por cima do mapa e da navegação do mestre? **Não:** ancorada acima da
    navegação, como no mockup (`.sheet`: `bottom` = altura da navegação), na altura do conteúdo, rolando por dentro
    quando passar da tela. Procure a folha que a ficha do mestre já usa no celular (`useCardSheet`/`cardSheet.ts`/
    `MatchSheetPanel`) e siga o mesmo padrão de camada (z-index do template, comentado em `MatchStageTemplate`).
  - **Janela** (R1): diálogo central (procure `ConfirmDialog`/`InfoDialog` para scrim e camada), título "Aplicar
    status" + "em {nomes}" pequeno, X; à esquerda o `StatusPicker` (grade de 3 colunas, itens da mesma largura, um por
    linha na coluna da família, cor da família no ícone e no traço do título da família; item escolhido com borda
    verde; item que **todos** os marcados em Recebe já têm fica apagado com "já tem"); à direita o formulário do
    escolhido; rodapé: "Cancelar" (caixa) + botão principal. Sem status escolhido, o lado direito diz "Escolha um
    status." e o botão fica desabilitado.
  - Formulário: só os campos do kind (Paralisado: Intensidade + Afeta na mesma linha no desktop, Afeta encostado à
    esquerda; no celular, Afeta em linha própria), depois Apelido, Quem vê, Aplicar em.
  - Botão principal: `applyButtonLabel`; com mais de um em Recebe abre o **Confira** antes de enviar.
  - **Confira**: cabeçalho com o ícone do status, título "Confira" (uma linha), descrição "{Status}, antes de
    aplicar"; corpo em pares rótulo/valor: "O status" → **nome em negrito**, a intensidade, o que afeta, o apelido em
    itálico (só o que existe); "Em quem" → peças de gungi + nomes; "Quem vê" → frase pela pessoa ("Todos", "O mestre,
    Jogador1 e Jogador2", "Só o mestre", reuse `whoSeesLabel`/`statusVisibility.ts` onde couber); rodapé "Voltar e
    ajustar" (caixa) + "Aplicar nos {n}".
  - Envio por `useStatusCommand` (R8): botão em "Aplicando…" e desabilitado enquanto pendente; sucesso fecha;
    recusa mostra `errorBox` acima do rodapé com a `message`; `status_effect_exists` + `characterIds` → R8.
- **Editar** (janela estreita ~500 px no desktop / folha no celular), título "Editar status" + "em {nome}"; mesmo
  formulário **sem** a escolha de status e **sem** "Aplicar em" (R5 para Escolher); no desktop, grade única rótulo à
  esquerda e controle à direita. Rodapé: "Tirar status" à **esquerda** (estilo de ação destrutiva do site; procure),
  "Cancelar", "Salvar". Salvar manda `edit_status_effect` com `params` **inteiro** (`toParams`), `alias` (string;
  `""` limpa) e `visibility` (`toVisibility`). Kinds sem parâmetros mandam `params: {}`? **Não** — omita `params`
  quando o kind não tem parâmetros (ausente = intocado). Morto: a edição mostra só o cabeçalho, a descrição e o Tirar.
- **Tirar** (`RemoveStatusDialog`, a partir do "Tirar status" da edição):
  - efeito com `cancelledActionIds` ou `swappedReactionIds` não vazios (R9): diálogo "Tirar {Status} de {nome}?" /
    "Quando ficou {estado} neste turno, {nome} perdeu estas ações:" (estado = o nome do status em minúsculas; para
    Sentido/Debilitado use o nome composto em minúsculas) / lista das ações e reações (R9) / **"Tirar e devolver as
    ações"** ("Elas voltam para a fila, no mesmo lugar.", `restoreCancelledActions: true`) / **"Tirar sem devolver as
    ações"** ("{nome} terá que declarar de novo.") / "Cancelar" numa caixa. Mockup etapa 7.
  - **Morto**: "Tirar Morto de {nome}?" + campo numérico "Vida ao voltar" com a faixa `[mínimo, máximo]` da barra de
    vida da ficha (`health.min`/`health.max` da ficha que a mesa já carrega para o mestre; procure onde
    `useFocusVitals` lê a ficha) e a ajuda "Vazio: a vida fica onde está, nunca abaixo de {mínimo}."; valor fora da
    faixa impede o botão. Vazio = sem `hp`. Botões "Tirar" e "Cancelar".
  - Demais: o "Tirar status" manda `remove_status_effect` direto (sem diálogo extra).
  - Recusas (`restore_refused` inclusive) aparecem em `errorBox` na mesma tela, R8 (`restore_refused` chega depois do
    sucesso da remoção: mostre-o no aviso de erro de combate que o mestre já tem — procure onde `lastError` vira aviso
    na `GameMasterPage` — e não segure a tela aberta por ele).

Testes: aplicar em um (payload exato), em dois (passa pelo Confira), recusa `status_effect_exists` com
`characterIds` (marca "já tem", nada aplicado), editar Paralisado reenviando `domains`, esvaziar intensidade (sem
`points`), Tirar com os dois botões (flag certa), Morto com e sem `hp`, impedir antes (botão desabilitado + razão).

### Task 5: Portas de entrada e ligação na `GameMasterPage`

**Arquivos:** `src/features/match/status/PieceStatusBox.tsx`, `usePieceStackItems.tsx` (se preciso),
`MatchCharactersSidebar` (procure onde mora), `StatusTagList.tsx`/`StatusTag.tsx` (etiqueta tocável só no mestre),
`src/pages/GameMasterPage.tsx` (ou um contêiner `MasterStatusEditor` montado nela para não engordar a página),
testes vizinhos.

- **Caixa da peça (F3), só no mestre:** cada linha ganha o lápis (`pen.svg`, maior, vazando o quadradinho da linha,
  mockup etapa 1 `.pen`) → abre a **edição** daquele efeito; no fim da caixa, **"＋ Aplicar status"** → abre o
  **aplicar** com o personagem daquele grupo marcado (com vários grupos na casa, um "＋ Aplicar status" por grupo ou um
  só com o de cima marcado — escolha o que o mockup e a caixa da F3 comportam e registre no relatório). Tocar dentro da
  caixa não a fecha (já é assim); abrir a folha/janela fecha a caixa.
- **Lista de personagens, só no mestre:** tocar numa etiqueta → edição daquele efeito; **"＋ status"** em cada card →
  aplicar com ele marcado. **Sem** botão geral.
- Jogador: nada muda (teste que o jogador não vê lápis, "＋ Aplicar status" nem "＋ status" e que tocar numa etiqueta
  não faz nada).
- A página guarda qual tela está aberta (`{ mode: "apply", characterId } | { mode: "edit", characterId, effectId } | null`),
  fornece os dados (participantes com dono/NPC/classe/capa/avatar, `state.statusEffects`, layout R1, ficha para o
  Morto) e os `send*`. Se o efeito em edição some (outro caminho o tirou), a tela fecha.
- Manter os testes "panel and aside isolation" verdes (callbacks estáveis).

### Task 6: Avisos no cartão da ação na fila (`statusNotes`)

**Arquivos:** `src/features/match/status/statusNotes.ts` (novo, puro) + o item da fila do mestre (`QueuePanel` ou o
componente do item; procure) + testes.

- `currentStatusNotes(effects, action)`: espelha o servidor (`statusNotesFor` + `ActionDomains`): domínios usados pela
  ação = `attack` se tem `attack` ou `feint`; `defense` se `defense`; `dodge` se `dodge`; `movement` se `move`. Para
  cada efeito atual do ator: `injured` com `injuries[d] === "disabled"` e `d` usado → nota de domínio; `compelled` →
  nota de conduta, sempre. Confira os nomes dos campos da ação na `QueuedAction` do front.
- O item da fila do mestre mostra as notas (R10) com a etiqueta do status (reuse `StatusTag` ou o ícone + cor da
  família), abaixo da linha da ação, sem mexer no espaçamento atual dos itens. Notas **atuais** (status de agora);
  `statusNotes` do fio fica só como fallback quando o mestre não tem a lista do ator. Jogador: nunca.
- Testes: função pura (domínio usado/não usado, conduta sempre, irresistível) e o item renderizando as notas.

### Task 7: Documentação

**Arquivos:** `docs/dev/match/status-na-mesa.md` (atualizar "Limites conhecidos" e o topo: a F4 existe) e um doc novo
`docs/dev/match/status-aplicar.md` (PT): portas de entrada; folha × janela (R1); o modelo `statusForm.ts`; R4 (padrão),
R6 (Escolher), R8 (correlação pendente/sucesso/recusa), R9 (memória das canceladas), `action_restored`/
`reaction_restored` no reducer; limites conhecidos (sem "Ligado a"/`actionId`; Revelar é da F5; o Lento como está no
back; sem descrição das ações perdidas depois de recarregar). Uma linha nova na seção "Feature: match combat" do
`CLAUDE.md` do React apontando o doc novo.
