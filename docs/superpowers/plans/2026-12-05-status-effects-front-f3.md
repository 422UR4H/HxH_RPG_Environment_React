# Status para ler (F3 do front da mesa) — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Mostrar os efeitos de status, só para ler, em três lugares da mesa — a pilha acima da peça do mapa (faixa, caixa, barras), as etiquetas no painel de ação e a faixa embaixo de cada card da lista de personagens — para mestre e jogador.

**Architecture:** O front ainda não consome nada de status. A F3 começa pelo fio: `status_effects_updated` e `match_full_state.statusEffects` entram no `combatReducer` como um mapa `characterId → StatusEffect[]` (a lista já vem projetada por destinatário pelo servidor). Um catálogo puro (`src/features/match/status/`) dá nome em português, família, cor (tokens novos no grupo `status`), ícone (`react-icons/gi`) e número de cada efeito. Componentes de apresentação (etiqueta, faixa, caixa, barras, pilha) são montados pelas páginas: o painel e a lista recebem a lista do personagem; o mapa recebe itens da camada HTML ancorada às peças (`PieceAnchoredLayer`/`MapPieceOverlay`), onde a pilha (faixa → barras → balão) substitui o balão solto de hoje. Só o escurecer da peça morta toca no Pixi.

**Tech Stack:** React 19 + TypeScript strict (`verbatimModuleSyntax`), styled-components, vitest + Testing Library, `react-icons/gi`, Pixi (`@pixi/react`, mockado nos testes).

**Spec (leia inteiro antes de qualquer tarefa; caminhos absolutos, arquivos locais sem commit — leia do disco):**
- `/home/azzurah/Documentos/HxH_RPG_Environment_Project/System_X_System_Project/System_X_System_React/docs/superpowers/specs/2026-11-29-status-effects-front-f3-notas.md` — **a fonte** (o "Decidido" do topo e a "Seção da F3" no fim).
- `/home/azzurah/Documentos/HxH_RPG_Environment_Project/System_X_System_Project/System_X_System_React/docs/superpowers/specs/2026-11-22-status-effects-front-prompt-po.md` — seção "Regras de desenho que o dono e o líder de PD já corrigiram" (vale inteira).
- Mockups (abrem com duplo clique): `.../docs/superpowers/specs/2026-11-21-status-effects-front-mockups/peca-pilha.html`, `peca-faixa-e-caixa.html`, `personagens-v3.html` (mesma pasta de specs do checkout principal).
- Contrato do fio: `/home/azzurah/Documentos/HxH_RPG_Environment_Project/System_X_System_Project/System_X_System/docs/dev/api/match-status-effects.md` (§3 nomes, §4 parâmetros, §7 quem vê, §8 `status_effects_updated`, §9 reconexão, §11 barras).
- Onde a F3 entra no painel: `docs/dev/match/painel-de-acao.md` (desta worktree), seção "Onde a F3 e a F5 entram".

**Worktree:** `/home/azzurah/Documentos/HxH_RPG_Environment_Project/System_X_System_Project/System_X_System_React/.worktrees/status-effects-read-f3`, branch `feat/status-effects-read-f3`. Rode tudo dali. Nunca edite o checkout principal.

## Global Constraints

- **Só leitura.** Nada de aplicar, editar, tirar, "＋ status", lápis, botão morto (F4); nada de aviso, luz na borda, cadeado, bloqueio, histórico de status (F5). Tocar numa etiqueta não faz nada.
- **Lacuna de regra ou de contrato: liste e pare** (reporte ao coordenador; não contorne).
- Código em inglês (identificadores, nomes de arquivo, títulos de `describe`/`it`); **UI e comentários em português**.
- **Cor só por token** (`src/styles/tokens.ts`, camada `colors`); componente nunca escreve hex/rgba/`white`; transparência com `alpha(colors.x, n)`. O teste `noRawColors` falha se não. **Sem cor nova na `palette`.**
- `import type` para tipos (`verbatimModuleSyntax`); `noUnusedLocals`/`noUnusedParameters` ligados.
- **Nada de emoji como ícone.** Ícones de status: `react-icons/gi` (tabela da Task 2).
- **Quem vê o status vê o número.** O servidor já manda a lista projetada para quem olha: o front **não filtra** status do jogador e **não conta** o que não recebeu.
- **Nomes na tela como no contrato §3** ("Visão anulada", "Corpo debilitado", "Guarda aberta"); texto do jogador sem jargão ("peça", "domínio", "âncora" nunca aparecem).
- **Desempenho:** painel, lista e camada ancorada são `memo` com props estáveis. Lista vazia = a constante `NO_STATUS_EFFECTS` (nunca `[]` novo no render); o mapa de status vem do reducer por referência. Os testes "panel and aside isolation" das duas páginas têm de continuar verdes.
- Ao fim de cada task: `npx tsc -b`, `npx eslint <arquivos tocados>` e os testes da área; a suíte inteira (`npx vitest run`) na última task.
- Commits pequenos, por arquivo nomeado (`git add <arquivos>`), mensagem em inglês, terminando com `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. **Toque na faixa nunca chega ao mapa:** tocar na faixa (ou dentro da caixa) não seleciona peça, não marca alvo, não começa pan, não recolhe o cartão do jogador (`useCardDismiss` ouve `pointerdown` no `window`). Teste na Task 7.
2. **Jogador nunca vê estado velho:** personagem que saiu da vista (fora de `bars.characters`, e não é dele) some da lista **e** não ganha faixa no mapa, mesmo que o reducer ainda guarde a última lista recebida. Testes nas Tasks 5 e 7.
3. **Reconexão substitui tudo:** `match_full_state` troca o mapa inteiro (personagem ausente = sem status); `status_effects_updated` com `[]` apaga a entrada. Teste na Task 1.
4. **Morto com outros status:** faixa só com a caveira (também no modo bolinha); a caixa lista todos; card escurecido com "Morto" decidido pelo status recebido, nunca pelo `deadAt` da ficha. Testes nas Tasks 5 e 6.
5. **Memo das páginas:** status mudando não pode re-renderizar o painel quando o personagem do círculo não mudou de lista; abrir/fechar Histórico/ficha não re-renderiza nada novo. Coberto pelos testes de isolamento existentes (Tasks 4, 5 e 7 rodam as duas páginas).

---

### Task 1: Status no fio e no reducer

**Files:**
- Modify: `src/features/match/combat/combatMessages.ts` (tipos novos; `MatchFullStatePayload.statusEffects`; união `CombatServerMessage`)
- Modify: `src/features/match/combat/combatReducer.ts` (estado `statusEffects`; casos `match_full_state` e `status_effects_updated`)
- Test: `src/features/match/combat/__tests__/combatReducer.statusEffects.test.ts` (novo)

**Interfaces:**
- Produces (em `combatMessages.ts`):
  ```ts
  export type StatusEffectKind = "paralyzed" | "stupefied" | "stunned" | "unconscious" | "restrained" | "injured"
    | "slowed" | "sense" | "weakened" | "bleeding" | "burning" | "freezing" | "poisoned" | "asphyxiating"
    | "prone" | "airborne" | "openGuard" | "compelled" | "controlled" | "hidden" | "dead";
  export type SenseKind = "vision" | "hearing" | "smell" | "tact" | "taste";
  export type Aptitude = "physical" | "mental" | "spiritual";
  export type StatusVisibility = { mode: "default" | "public" | "players"; playerIds?: string[] };
  export type StatusEffectParams = {
    domains?: Array<"attack" | "defense" | "movement" | "dodge">; points?: number;
    injuries?: Partial<Record<"attack" | "defense" | "movement" | "dodge", "hurt" | "disabled">>;
    penalty?: number; level?: "impaired" | "nullified"; disadvantage?: boolean;
    faces?: Array<"touch" | "balance" | "preemption">; hpPerRound?: number;
    conduct?: string; irresistible?: boolean; controllerId?: string;
  };
  export type StatusEffect = {
    id: string; kind: StatusEffectKind; sense?: SenseKind; aptitude?: Aptitude;
    params: StatusEffectParams; alias?: string; appliedAt: string;
    /** Só o mestre. */ visibility?: StatusVisibility;
    /** Só o mestre: listado para todo jogador. */ public?: boolean;
  };
  export type StatusEffectsUpdatedPayload = { characterId: string; statusEffects: StatusEffect[] };
  ```
  `MatchFullStatePayload` ganha `statusEffects?: Record<string, StatusEffect[]>`; a união ganha `{ type: "status_effects_updated"; payload: StatusEffectsUpdatedPayload }`. Os campos só do mestre (`turnActionId`, `cancelledActionIds`, `swappedReactionIds`) **não** entram (são da F4).
- Produces (em `combatReducer.ts`): `CombatState.statusEffects: Record<string, StatusEffect[]>` (inicial `{}`), e a constante exportada `NO_STATUS_EFFECTS: StatusEffect[]` (array congelado vazio, para os consumidores).

- [ ] **Step 1: Write the failing tests** (`describe("combatReducer — status effects")`):
  - `it("replaces the whole map on match_full_state")`: estado com `{ a: [e1] }`; `match_full_state` com `statusEffects: { b: [e2] }` → `state.statusEffects` é `{ b: [e2] }` (o `a` some).
  - `it("clears the map when match_full_state has no statusEffects")` → `{}`.
  - `it("replaces one character's list on status_effects_updated")`: `{ a: [e1], b: [e2] }` + update `{ characterId: "a", statusEffects: [e3] }` → `{ a: [e3], b: [e2] }`, e `state.statusEffects.b` é **a mesma referência** de antes.
  - `it("removes the entry when the list arrives empty")`: update com `[]` → a chave `a` não existe mais.
- [ ] **Step 2: Run** `npx vitest run src/features/match/combat/__tests__/combatReducer.statusEffects.test.ts` → FAIL.
- [ ] **Step 3: Implement** os tipos e os dois casos do reducer. `useMatchCombat` despacha toda mensagem do servidor como ação (ver `normalizeCombatMessage` em `normalizeWire.ts`, que deixa passar tipos sem normalização): confira que `status_effects_updated` chega ao reducer sem outro ajuste; em `normalizeMatchFullState`, `statusEffects: raw.statusEffects ?? undefined`.
- [ ] **Step 4: Run** o teste novo e `npx vitest run src/features/match/combat` → PASS; `npx tsc -b` limpo.
- [ ] **Step 5: Commit** `feat(match): keep status effects from the wire in the combat state`.

---

### Task 2: Tokens e catálogo dos status

**Files:**
- Modify: `src/styles/tokens.ts` (grupo `status`)
- Create: `src/features/match/status/statusCatalog.ts`
- Create: `src/features/match/status/statusVisibility.ts`
- Test: `src/features/match/status/__tests__/statusCatalog.test.ts`, `src/features/match/status/__tests__/statusVisibility.test.ts`

**Interfaces:**
- Consumes: `StatusEffect` e afins (Task 1).
- Produces:
  - Tokens novos em `colors`, no bloco `// status`, cada um com comentário do papel: `statusEffectBody` → `palette.gold300` · `statusEffectBodyPart` → `ochre700` · `statusEffectSense` → `blue400` · `statusEffectLife` → `red600` · `statusEffectAir` → `neutral100` · `statusEffectGuard` → `gold400` · `statusEffectMind` → `purple500` · `statusEffectPresence` → `neutral300` · `statusEffectWeakenedPhysical` → `red600` · `statusEffectWeakenedMental` → `purple500` · `statusEffectWeakenedSpiritual` → `blue400` · `statusEffectDead` → `red600` (o vermelho do selo "Morto": `Badge` tom `danger` = `feedbackDanger` = `red600`) · `statusEffectPublic` → `green500` (o rótulo "público" na caixa do mestre). Nenhuma cor nova na palette. Não existe token da família "testes": o único status dela (Debilitado) usa sempre a cor da aptidão.
  - `statusCatalog.ts`:
    ```ts
    export type StatusFamily = "body" | "bodyPart" | "sense" | "test" | "life" | "air" | "guard" | "mind" | "presence";
    export function statusFamily(e: StatusEffect): StatusFamily;
    export function statusLabel(e: StatusEffect): string;           // nome PT na mesa
    export function statusColor(e: StatusEffect): string;           // um token de `colors`
    export function statusIcon(e: StatusEffect): IconType;          // de react-icons/gi
    export function statusNumber(e: StatusEffect): number | undefined;
    export function sortStatuses(list: StatusEffect[]): StatusEffect[]; // nova lista, ordem do diagrama
    export function isDead(list: readonly StatusEffect[]): boolean;
    ```
  - `statusVisibility.ts`:
    ```ts
    export type StatusOwner = { isNpc: boolean; ownerUserId?: string };
    /** O que o cartão do mestre diz sobre quem vê. */
    export function whoSeesLabel(e: StatusEffect, owner: StatusOwner, playerName: (userId: string) => string): string;
    /** Mestre: o que a mesa não vê fica apagado. Jogador: nunca. */
    export function isDimmedForMaster(e: StatusEffect): boolean;   // = e.public === false
    ```

Valores que o spec fixa (contrato §3 e notas do PD, "1. Peça do mapa"):

| `kind` | Rótulo | Família | Ícone (`react-icons/gi`) | Número |
|---|---|---|---|---|
| paralyzed | Paralisado | body | GiElectric | `points` |
| stupefied | Atônito | body | GiTerror | `points` |
| stunned | Atordoado | body | GiKnockedOutStars | `points` |
| unconscious | Inconsciente | body | GiSleepy | — |
| restrained | Preso | body | GiManacles | — |
| injured | Lesionado | bodyPart | GiBrokenBone | — |
| slowed | Lento | bodyPart | GiSnail | `penalty` |
| sense | ver abaixo | sense | vision GiBlindfold · hearing GiSoundWaves · smell GiNoseSide · tact GiHand (GiBodyBalance quando `faces` tem `balance` e não tem `touch`) · taste GiTongue | `penalty` se > 0 |
| weakened | Corpo debilitado · Mente debilitada · Espírito debilitado | test | GiDespair | `penalty` se > 0 |
| bleeding · burning · freezing · poisoned | Sangrando · Queimando · Congelando · Envenenado | life | GiBleedingWound · GiFire · GiSnowflake1 · GiPoisonBottle | `hpPerRound` |
| asphyxiating | Asfixiando | air | GiLungs | — |
| prone · airborne · openGuard | Caído · No ar · Guarda aberta | guard | GiFallDown · GiJumpAcross · GiBrokenShield | — |
| compelled · controlled | Compelido · Controlado | mind | GiSpiralBloom · GiPuppet | — |
| hidden | Escondido | presence | GiHood | — |
| dead | Morto | (próprio) | GiDeathSkull | — |

- Sentido: "<Sentido> <nível>" com o gênero do sentido — Visão/Audição (fem.) "prejudicada"/"anulada"; Olfato/Tato/Paladar (masc.) "prejudicado"/"anulado". Ex.: "Visão anulada", "Olfato prejudicado".
- Cor: família → token da família; `weakened` → token da aptidão (physical/mental/spiritual); `dead` → `statusEffectDead`.
- Ordem (`sortStatuses`): família na ordem body → bodyPart → sense → test → life → air → guard → mind → presence, e dentro dela a ordem da tabela acima (variantes na ordem do contrato: vision, hearing, smell, tact, taste; physical, mental, spiritual). `dead` vai primeiro. Estável para o resto.
- `whoSeesLabel`: `public === true` → "público"; `mode: "players"` com lista vazia/ausente → "só o mestre"; `mode: "players"` com ids → "mestre e " + os nomes (o dono do personagem vira "dono"; os demais por `playerName`), unidos por ", " e o último por " e " (ex.: "mestre, dono e Killua"); `mode: "default"` não público → PJ "mestre e dono", NPC "só o mestre". `playerName(userId)` é dado pela página: o apelido do primeiro personagem desse jogador na partida (fallback "um jogador").

- [ ] **Step 1: Write the failing tests:** `statusLabel` para `paralyzed`, `sense` vision nullified ("Visão anulada"), smell impaired ("Olfato prejudicado"), `weakened` mental ("Mente debilitada"), `openGuard` ("Guarda aberta"); `statusNumber` = 5 para `paralyzed {points:5}`, 2 para `bleeding {hpPerRound:2}`, `undefined` para `weakened {penalty:0}` e para `prone`; `statusColor` de `weakened` physical === `colors.statusEffectWeakenedPhysical` e de `prone` === `colors.statusEffectGuard`; `sortStatuses([prone, bleeding, sense vision, paralyzed])` → `[paralyzed, sense, bleeding, prone]`, `dead` sempre primeiro; `statusIcon` de tact com `faces: ["balance"]` é `GiBodyBalance`; `whoSeesLabel` nos cinco casos acima; `isDead`.
- [ ] **Step 2: Run** `npx vitest run src/features/match/status` → FAIL.
- [ ] **Step 3: Implement** os tokens e os dois módulos (tabela como `Record<StatusEffectKind, …>`, para o TypeScript pegar um `kind` esquecido).
- [ ] **Step 4: Run** `npx vitest run src/features/match/status src/styles` → PASS (inclui `noRawColors`).
- [ ] **Step 5: Commit** `feat(match): status effect catalogue, colours and who-sees labels`.

---

### Task 3: Etiqueta de status (painel e lista)

**Files:**
- Create: `src/features/match/status/StatusTag.tsx`, `src/features/match/status/StatusTagList.tsx`
- Test: `src/features/match/status/__tests__/StatusTagList.test.tsx`

**Interfaces:**
- Consumes: catálogo (Task 2).
- Produces:
  ```ts
  // A etiqueta "forma B": ícone na cor da família, nome, número em negrito, " · apelido" em itálico.
  export default function StatusTag(props: { effect: StatusEffect; dimmed?: boolean }): JSX.Element;
  // Linha que quebra, sem ocupar a linha inteira; ordena com sortStatuses. Lista vazia = nada (null).
  export default memo(function StatusTagList(props: { effects: readonly StatusEffect[]; isMaster: boolean; className?: string }));
  ```
  Visual (`personagens-v3.html`, classe `.pill`): `inline-flex`, gap 5 px, padding `3px 8px 3px 4px`, raio 7 px, fonte 12 px, fundo `alpha(cor, 0.15)`, traço `inset 3px 0 0 cor`, ícone 15 px na cor (margem esquerda 3 px), número em `<b>`, apelido em `<i>` com a cor `colors.textMuted`, precedido de "· ". Mestre: `dimmed` quando `isDimmedForMaster` → `opacity: 0.5`. A lista: `display: flex; flex-wrap: wrap; gap: 5px`. Só leitura: `<span>`, não botão. Acessível: a lista é `role="list"` com `aria-label="Status"`, cada etiqueta `role="listitem"` (o ícone `aria-hidden`).

- [ ] **Step 1: Write the failing tests:** renderiza "Preso" com "· Amarrado" para `restrained` com `alias: "Amarrado"`; "Paralisado" com "5"; a ordem dos itens segue `sortStatuses`; lista vazia não renderiza nada; com `isMaster` e `public: false` o item tem `opacity: 0.5` (`toHaveStyle`), sem `isMaster` nunca.
- [ ] **Step 2: Run** → FAIL. **Step 3: Implement.** **Step 4: Run** → PASS.
- [ ] **Step 5: Commit** `feat(match): status tag and tag list`.

---

### Task 4: Etiquetas no painel de ação

**Files:**
- Modify: `src/features/match/combat/PlayerActionPanel.tsx`, `src/features/match/combat/MasterActPanel.tsx`
- Modify: `src/pages/GamePlayerPage.tsx`, `src/pages/GameMasterPage.tsx` (passar a lista)
- Test: `src/features/match/combat/__tests__/PlayerActionPanel.test.tsx` e `MasterActPanel.test.tsx` (acrescentar; criar se não houver), e rodar os testes das duas páginas.

**Interfaces:**
- Consumes: `StatusTagList` (Task 3), `CombatState.statusEffects` e `NO_STATUS_EFFECTS` (Task 1).
- Produces: prop nova nos dois painéis `subjectStatuses: readonly StatusEffect[]` (a lista de quem está no círculo; parede ou ninguém = `NO_STATUS_EFFECTS`). Nas páginas: `const headStatuses = (headSubject?.kind === "character" && state.statusEffects[headSubject.id]) || NO_STATUS_EFFECTS;` — referência estável enquanto a lista daquele personagem não muda.

Regras (notas da F3, "O que entrega" item 2; `painel-de-acao.md`, "Onde a F3 entra"):
- `StatusTagList` é o **primeiro filho do miolo** do `ActionPanelFrame` (acima de tudo, inclusive dos saldos), com respiro de 12 px abaixo. **Exceção:** no cartão do jogador durante a escolha da casa da fuga (`card && controls.pick`), a linha "Escapar…" do `ReactionPanel` continua primeiro (cabe nos 150 px do cartão encolhido) e as etiquetas vêm logo depois dela.
- Sem status = nada (sem espaço reservado).
- O jogador vê os do próprio personagem quando ele está no círculo (sem alvo o círculo é ele) e os que recebeu do alvo; trocar o foco entre vários alvos troca as etiquetas (o `headSubject` já troca).
- `isMaster` = `true` no `MasterActPanel`, `false` no do jogador.

- [ ] **Step 1: Write the failing tests:** com `subjectStatuses=[restrained]` o painel mostra "Preso" **antes** do conteúdo do compositor (ordem no DOM: `compareDocumentPosition`); com `NO_STATUS_EFFECTS` não há `role="list"` de status; no painel do jogador com `card` e `controls.pick` definido, a linha de escape vem antes das etiquetas.
- [ ] **Step 2: Run** → FAIL. **Step 3: Implement** (os dois painéis e as duas páginas).
- [ ] **Step 4: Run** os testes dos painéis e `npx vitest run src/pages` → PASS (inclusive "panel and aside isolation").
- [ ] **Step 5: Commit** `feat(match): status tags at the top of the action panel`.

---

### Task 5: Lista de personagens (faixa, Morto, quem o jogador vê)

**Files:**
- Modify: `src/components/molecules/CharacterSidebarItem.tsx` (prop `dead?: boolean`)
- Modify: `src/features/match/MatchCharactersSidebar.tsx` (faixa embaixo do card; `dead` pelo status)
- Modify: `src/features/match/combat/MasterCharactersTab.tsx` (repassar o mapa)
- Create: `src/features/match/status/visibleRoster.ts`
- Modify: `src/pages/GamePlayerPage.tsx` (`visibleParticipants` pela visão; repassar o mapa), `src/pages/GameMasterPage.tsx` (repassar o mapa)
- Test: `src/features/match/__tests__/MatchCharactersSidebar.test.tsx` (acrescentar), `src/features/match/status/__tests__/visibleRoster.test.ts`, `src/components/molecules/__tests__/CharacterSidebarItem.test.tsx` (acrescentar, se existir)

**Interfaces:**
- Consumes: `StatusTagList`, `isDead` (Tasks 2–3).
- Produces:
  - `CharacterSidebarItem` prop `dead?: boolean` — quando definida, **vence** o `deadAt` da ficha (`const isDead = dead ?? !!character.deadAt`). A campanha não passa nada e não muda.
  - `MatchCharactersSidebar` props novas `statusEffects?: Record<string, StatusEffect[]>` (mapa do reducer, referência estável). Na mesa (`gameStarted`), para cada participante: `dead={isDead(list)}` e, se a lista não estiver vazia, a faixa `StatusTagList` presa embaixo do card. No lobby, nada muda.
  - `visibleRoster(participants: Participant[], ownIds: ReadonlySet<string>, bars: BarsPayload | null): Participant[]` — os próprios mais os de `bars.characters` (a mesma lista do `bars_updated` do jogador: dono ou enxerga), na ordem de `participants`. Sem `bars` ainda: só os próprios.

Regras (notas da F3, "Decidido" — Morto e lista do jogador; "O que entrega" item 3; `personagens-v3.html`):
- O card de hoje fica **igual** (zona ajustada à mão; não mexer no `CharacterSheetHeader`). A faixa vem **presa embaixo**, mesma largura, sem vão: fundo `colors.surfacePanel`, padding `7px 8px 8px`, a borda esquerda continua a do card (4 px, mesma cor do `borderColor` do card) para os dois lerem como uma peça só. Sem status visível = sem faixa.
- **Jogador:** a lista é `visibleRoster(...)` — substitui o filtro atual (peça no tabuleiro); quem sai da vista sai da lista, ao voltar volta com os status que o servidor manda. Vale com e sem tabuleiro.
- **Mestre:** todos os participantes, todos os status; apagado = `public === false`.
- **Morto:** card escurecido e selo "Morto" quando a lista **que aquele leitor recebeu** tem `dead`. Na mesa, passe sempre `dead` (booleano) — nunca deixe o `deadAt` decidir.
- Tocar numa etiqueta não faz nada (F4); o toque no card continua abrindo a ficha como hoje.

- [ ] **Step 1: Write the failing tests:**
  - `visibleRoster`: próprios sempre; outro em `bars.characters` entra; outro fora sai; `bars` nulo = só os próprios; ordem de `participants`.
  - `MatchCharactersSidebar` (mesa): participante com `[restrained]` mostra "Preso" depois do card (dentro do mesmo item); participante sem status não tem `role="list"`; participante com `[dead, prone]` tem o selo "Morto"; participante com `deadAt` na ficha e **sem** `dead` na lista **não** tem "Morto".
- [ ] **Step 2: Run** → FAIL. **Step 3: Implement.**
- [ ] **Step 4: Run** os testes acima, `npx vitest run src/features/match src/components/molecules src/pages src/features/campaign` → PASS.
- [ ] **Step 5: Commit** `feat(match): status strip under each character card; player list follows sight`.

---

### Task 6: A pilha da peça — faixa, caixa e barras (apresentação)

**Files:**
- Create: `src/features/match/status/PieceStatusStrip.tsx`, `PieceStatusBox.tsx`, `PieceVitalBars.tsx`, `PieceStack.tsx`
- Test: `src/features/match/status/__tests__/PieceStatusStrip.test.tsx`, `PieceStatusBox.test.tsx`, `PieceStack.test.tsx`

**Interfaces:**
- Consumes: catálogo (Task 2), `ActionBalloon` + `BalloonLine` (`src/features/match/combat/ActionBalloon.tsx`), `Vitals` (`useFocusVitals.ts`).
- Produces:
  ```ts
  export const STRIP_ICON_SIZE = 20;   // px na tela, fixo (não acompanha o zoom)
  export const STRIP_MAX_ICONS = 4;
  export type BoxGroup = { characterId: string; name: string; effects: readonly StatusEffect[]; owner: StatusOwner };
  // A faixa fechada. Um <button> com aria-expanded e aria-label "Status de <nome>: <rótulos>".
  export function PieceStatusStrip(p: { effects: readonly StatusEffect[]; extraCount: number; compact: boolean;
    isMaster: boolean; label: string; expanded: boolean; onToggle: () => void }): JSX.Element;
  // A caixa aberta: um grupo por peça da casa, a de cima primeiro; nome do grupo só com 2+ grupos.
  export function PieceStatusBox(p: { groups: BoxGroup[]; isMaster: boolean; playerName: (userId: string) => string }): JSX.Element;
  export function PieceVitalBars(p: { vitals: Vitals; width: number }): JSX.Element | null;
  // A pilha de baixo para cima: faixa (+ caixa aberta por cima) → barras → balão. Andar vazio não existe.
  export function PieceStack(p: { strip?: ReactNode; box?: ReactNode; bars?: ReactNode; balloon?: ReactNode }): JSX.Element;
  ```

Regras e medidas (notas da F3 "Decidido"/"O que entrega" item 1; `peca-faixa-e-caixa.html` e `peca-pilha.html` — os mockups dão forma, não espaçamento do que já existe):
- **Faixa:** chips de 20 × 20 px (raio 6, fundo `alpha(cor, 0.22)`, ícone 15 px na cor), gap 3 px, padding 3 px, raio 9, fundo `colors.surfacePanel`, borda 1 px `alpha(colors.textPrimary, 0.14)`, sombra `colors.shadowStrong`. Número num selo no canto de baixo à direita (−5 px/−6 px, `min-width` 13 px, fonte 700 9 px/12 px, fundo `colors.overlayDark`, borda 1 px na cor da família, raio 7). **Mestre:** chip de status não público com `opacity: 0.45`.
- **Até 4 ícones:** com 5 ou mais efeitos, mostra os 3 primeiros (ordem `sortStatuses`) e o 4º lugar vira o chip "+N" (N = total − 3; texto 700 11 px `colors.textPrimary`, fundo `alpha(colors.textPrimary, 0.12)`). `extraCount` (status das outras peças da casa — Task 7) soma ao "+N". Algoritmo, com `n = effects.length` e `x = extraCount`: `x = 0` → `n ≤ 4` mostra todos, senão 3 ícones e "+(n−3)"; `x > 0` → `n ≤ 3` mostra os `n` e "+x", senão 3 ícones e "+(n−3+x)". Com a peça de cima sem status e `x > 0`, a faixa é só o chip "+x".
- **Morto:** se `isDead(effects)`, a faixa mostra **só** a caveira (`GiDeathSkull`, cor `statusEffectDead`), sem número e sem "+N", em qualquer modo.
- **`compact`** (mapa afastado, peça menor que um ícone): a faixa vira uma bolinha de 20 px com o total (`effects.length + extraCount`), fundo `colors.surfacePanel`, borda 1 px `alpha(colors.textPrimary, 0.14)`; morto continua sendo a caveira.
- **Caixa:** cresce **do centro da faixa para todos os lados** (absoluta, centrada nela, `transform-origin: center`, `scale(0.3)→1` e `opacity 0→1` em ~160 ms; sem animação com `prefers-reduced-motion: reduce`), por cima das barras e da peça; a faixa fica `visibility: hidden` enquanto aberta. `min-width` 190 px, raio 12, padding 6, gap 4, fundo `colors.surfacePanel`, borda 1 px `alpha(colors.textPrimary, 0.14)`, sombra `colors.shadowFloating`. Cada linha: grade `26px 1fr auto`, gap 8, padding `4px 8px 4px 4px`, raio 8, fundo `alpha(cor, 0.12)`, traço `inset 3px 0 0 cor`; quadradinho do ícone 26 px (fundo `alpha(cor, 0.25)`, ícone 17 px); nome 600 13 px `colors.textPrimary`; apelido embaixo, 11,5 px itálico `colors.textMuted`; número num selo (700 12 px, fundo `colors.overlayDark`, borda 1 px na cor, raio 8, padding `1px 7px`). **Mestre:** linha não pública com `opacity: 0.8` e, à direita, o rótulo de `whoSeesLabel` (11 px, `colors.textMuted`, com `GiSemiClosedEye` 12 px antes); público em `colors.statusEffectPublic`, sem olho. Morto é uma linha como as outras (a primeira). Com 2+ grupos, cada grupo tem o nome do personagem em cima (600 12 px `colors.textMuted`), na ordem recebida. Grupo sem nenhum status visível não aparece.
- **Barras:** largura da peça (`width` = diâmetro na tela), duas barras de 5 px com 2 px entre elas, raio 3, trilho `colors.surfaceBar`, contorno `0 0 0 1px` `colors.shadowStrong`; Vida em `colors.vitalHp`, Stamina em `colors.vitalSp`, preenchimento `clamp(current / max, 0, 1)` (vida negativa = vazia; morto em −40 continua −40, nunca volta ao máximo). Só a barra que existe em `vitals` aparece; nenhuma = `null` (nunca barra vazia nem "?").
- **Pilha:** coluna de baixo para cima (`flex-direction: column-reverse`, gap 4 px, centrada): faixa → barras → balão. A caixa é filha do embrulho da faixa (para crescer a partir dela). O embrulho da faixa e a caixa têm `pointer-events: auto` e `onPointerDown={(e) => e.stopPropagation()}`; o resto da pilha deixa o toque passar ao mapa (como o balão hoje).

- [ ] **Step 1: Write the failing tests:**
  - Faixa: 2 efeitos → 2 ícones e nenhum "+N"; 6 efeitos → 3 ícones e "+3"; 4 efeitos + `extraCount` 2 → 3 ícones e "+3"; 2 efeitos + `extraCount` 2 → 2 ícones e "+2"; 0 efeitos + `extraCount` 2 → só "+2"; `[dead, prone, bleeding]` → só a caveira; `compact` com 3 efeitos → texto "3"; mestre com `public: false` → chip com `opacity: 0.45`; `aria-expanded` segue `expanded`; clicar chama `onToggle`.
  - Caixa: um grupo sem nome de personagem; dois grupos com os dois nomes, na ordem; mestre mostra "só o mestre"/"público"; jogador não mostra rótulo de quem vê; grupo vazio some.
  - Barras: `{ hp: { current: -40, max: 50 } }` → preenchimento 0% e sem barra de SP; `{}` → nada renderizado.
  - Pilha: sem faixa nem barras, só o balão; `pointerdown` na faixa não borbulha (um ouvinte no pai não é chamado).
- [ ] **Step 2: Run** → FAIL. **Step 3: Implement.** **Step 4: Run** → PASS.
- [ ] **Step 5: Commit** `feat(match): piece status strip, open box and vital bars`.

---

### Task 7: A pilha no mapa (camada ancorada, peças na mesma casa, barras)

**Files:**
- Modify: `src/features/match/combat/PieceAnchoredLayer.tsx`, `MapPieceOverlay.tsx` (item com render por raio e `raised`)
- Modify: `src/features/match/combat/anchoredItems.tsx` (balões saem; a pilha entra)
- Modify: `src/features/match/combat/useFocusVitals.ts` (extrair `pieceVitals`)
- Create: `src/features/match/status/cellGroups.ts`, `src/features/match/status/usePieceStackItems.tsx`, `src/features/match/status/useStatusBoxOpen.ts`
- Modify: `src/pages/GamePlayerPage.tsx`, `src/pages/GameMasterPage.tsx`
- Test: `src/features/match/status/__tests__/cellGroups.test.ts`, `usePieceStackItems.test.tsx`, `useStatusBoxOpen.test.ts`; acrescentar em `src/features/match/combat/__tests__/` os de `MapPieceOverlay`/`anchoredItems`/`useFocusVitals` existentes.

**Interfaces:**
- Consumes: Tasks 1, 2, 6; `stackOffsets` (`src/features/tactical-map/utils/stacking.ts`); `TableBalloon` (`useGameTable.ts`).
- Produces:
  - `PieceAnchoredItem.node: ReactNode | ((radius: number) => ReactNode)` (a camada chama com o raio da peça na tela, `pieceScreenRadius`) e `raised?: boolean` (o `Item` ganha `z-index: 1`: a caixa aberta passa por cima das pilhas vizinhas). `MapPieceAnchor` recebe o nó já resolvido e `raised`.
  - `cellGroups(pieces: Piece[], topPieceId?: string): Array<{ topId: string; memberIds: string[] }>` — ids de **personagem**; `memberIds` com a de cima primeiro e depois as outras de cima para baixo; usa `stackOffsets` (a mesma regra que decide quem fica em cima no Pixi: `topPieceId` por último).
  - `pieceVitals(characterId: string, participants: Participant[], liveHp: Record<string, { hp: number; maxHp: number }>): Vitals` — Vida ao vivo (`liveHp`) ou `characterSheet.private.health`; Stamina de `private.stamina`; **sem busca de ficha**. `useFocusVitals` passa a usá-la (a ficha buscada continua só no círculo).
  - `useStatusBoxOpen(): { openKey: string | null; toggle: (key: string) => void; close: () => void }` — fecha num `pointerdown` em captura no `window` cujo alvo não está dentro de `[data-status-anchor="<openKey>"]`, e no `Escape`. Tocar em outra faixa fecha esta e abre aquela.
  - `usePieceStackItems(args: { pieces: Piece[]; topPieceId?: string; statusEffects: Record<string, StatusEffect[]>; isMaster: boolean; seenIds?: ReadonlySet<string>; barsOf: (characterId: string) => Vitals; balloons: TableBalloon[]; nameOf: (id: string) => string; ownerOf: (characterId: string) => StatusOwner; playerName: (userId: string) => string }): PieceAnchoredItem[]` — memorizado.
  - `useCombatAnchoredItems(controls, nameOf, stackItems: PieceAnchoredItem[])` — o terceiro parâmetro deixa de ser `balloons`; `balloonAnchoredItems` passa a ser usado só por dentro de `usePieceStackItems` (junta as frases por personagem como hoje).

Regras (notas da F3, "Decidido" e "O que entrega" item 1):
- **Um item por casa**, chave `stack-<topId>`, `placement: "above"`, ancorado no personagem de cima: faixa da peça de cima (com `extraCount` = soma dos status das outras peças da casa), barras da de cima (`barsOf(topId)`), balão da de cima. As outras peças da casa que têm balão ganham o próprio item `stack-<id>` só com o balão (como hoje). Item sem faixa, sem barras e sem balão não sai.
- **Caixa:** tocar na faixa abre a caixa com todas as peças da casa (a de cima primeiro), cada uma com os seus status; `raised` no item aberto; um `data-status-anchor="<topId>"` no embrulho da faixa.
- **`compact`** quando `2 * radius < STRIP_ICON_SIZE`; barras com `width = 2 * radius`.
- **Barras** (quem vê, F2): o jogador as dos próprios personagens, o mestre as de todos — a página dá `barsOf` (`allowed ? pieceVitals(...) : {}`), estável (`useCallback` sobre `participants` e `state.hp`).
- **Jogador e estado velho:** `seenIds` = os próprios + `bars.characters` (o mesmo conjunto do `visibleRoster`, Task 5): personagem fora dele não ganha faixa nem barras (o reducer pode ainda guardar a última lista que chegou; a peça pode ainda estar no mapa explorado). Mestre: sem `seenIds` (vê tudo).
- `topPieceId` = o mesmo `selectedPieceId` que a página passa ao `TacticalMapViewer` (jogador: `composer.actorPiece?.id`; mestre: a expressão de hoje em `GameMasterPage`), para a faixa ficar na peça que o Pixi desenha em cima.
- O toque na faixa e na caixa **não chega ao mapa** (Task 6 corta o `pointerdown`); o fechamento ouve em captura, então ainda vê esse toque.

- [ ] **Step 1: Write the failing tests:**
  - `cellGroups`: duas peças na mesma casa e uma sozinha → dois grupos; com `topPieceId` da de baixo, ela vira `topId`.
  - `pieceVitals`: usa `liveHp` antes do `private.health`; sem `private` nem `liveHp` → `{}`.
  - `useStatusBoxOpen`: `toggle("a")` abre; `pointerdown` fora fecha; `pointerdown` dentro de `[data-status-anchor="a"]` não fecha; `Escape` fecha.
  - `usePieceStackItems` (`renderHook`): personagem com status e sem balão → um item `stack-<id>`; casa com duas peças → um item só, da de cima, com `extraCount` certo (renderize o `node(30)` e confira o "+N"); jogador com `seenIds` sem o personagem → nenhum item para ele; mestre sem `seenIds` → item; outra peça da casa com balão → item próprio só com o balão; `node(5)` (raio 5 → diâmetro 10 < 20) renderiza a bolinha com o total.
  - Regressão de toque: renderize `PieceAnchoredLayer` com um item de pilha e um ouvinte de `pointerdown` no `window` (bolha): `pointerdown` na faixa não o chama.
- [ ] **Step 2: Run** → FAIL. **Step 3: Implement** (camada, hooks, páginas).
- [ ] **Step 4: Run** `npx vitest run src/features/match src/pages` → PASS.
- [ ] **Step 5: Commit** `feat(match): status and bars stack above pieces on the map`.

---

### Task 8: Peça do Morto escurecida (Pixi)

**Files:**
- Modify: `src/features/tactical-map/TacticalMapViewer.tsx`, `TacticalMapStage.tsx`, `stage/PiecesLayer.tsx`, `stage/PieceSprite.tsx`
- Modify: `src/pages/GamePlayerPage.tsx`, `src/pages/GameMasterPage.tsx`
- Test: o que for testável fora do Pixi (o conjunto de mortos — ver Step 1)

**Interfaces:**
- Consumes: `isDead` (Task 2), `CombatState.statusEffects`.
- Produces: prop `dimmedCharacterIds?: ReadonlySet<string>` em `TacticalMapViewer` → `TacticalMapStage` → `PiecesLayer`; `PieceSprite` ganha `dimmed?: boolean` e aplica `alpha = 0.7` ao contêiner da peça (o mesmo escurecido do card morto, `opacity: 0.7`). Nas páginas: `deadIds = useMemo(() => new Set(Object.entries(state.statusEffects).filter(([, l]) => isDead(l)).map(([id]) => id)), [state.statusEffects])` — numa função pura exportada `deadCharacterIds(map)` em `statusCatalog.ts`, com conjunto vazio constante quando não há mortos (o mapa é `memo`).

- [ ] **Step 1: Write the failing test** de `deadCharacterIds`: `{ a: [dead], b: [prone] }` → `Set(["a"])`; sem mortos → a mesma referência constante.
- [ ] **Step 2: Run** → FAIL. **Step 3: Implement** a função e o fio de props até o `PieceSprite` (a camada Pixi não tem teste; a prova é o navegador, no fim).
- [ ] **Step 4: Run** `npx vitest run src/features/match src/features/tactical-map src/pages` → PASS; `npx tsc -b` limpo.
- [ ] **Step 5: Commit** `feat(map): dim the piece of a dead character`.

---

### Task 9: Documentação do desenvolvedor e suíte inteira

**Files:**
- Create: `docs/dev/match/status-na-mesa.md`
- Modify: `docs/dev/match/painel-de-acao.md` (seção "Onde a F3 e a F5 entram": a F3 entrou — onde, e a exceção da escolha da fuga), `CLAUDE.md` (na lista de docs de "Feature: match combat", uma frase para `status-na-mesa.md`), `src/styles/CLAUDE.md` (uma linha: os `statusEffect*` entraram no grupo `status`, sem prefixo novo, na F3)

`status-na-mesa.md` em português, curto: de onde vêm os status (fio → reducer, substituição por personagem, reconexão), o catálogo (nome, família, cor, ícone, número; Debilitado na cor da aptidão; Guarda em `gold400`), os três lugares (pilha da peça com a regra da casa com várias peças, os 4 ícones e o "+N", o modo bolinha, a caixa e como fecha; painel; lista), quem vê o quê (o servidor projeta; jogador = `bars.characters` + os próprios; mestre apagado = `public: false`; Morto só para quem recebeu), o escurecer no Pixi, e os limites conhecidos (sem teste de Pixi; F4/F5 fora).

- [ ] **Step 1:** Escrever/atualizar os quatro arquivos.
- [ ] **Step 2: Run** `npx tsc -b && npm run lint && npx vitest run` → tudo verde (anotar o total de testes).
- [ ] **Step 3: Commit** `docs(match): status effects on the table (F3)`.
