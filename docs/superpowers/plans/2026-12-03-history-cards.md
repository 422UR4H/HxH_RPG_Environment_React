# Histórico em cards — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Trocar as linhas-com-glifo do Histórico da mesa (`EventStream`) por cards, cada tipo de evento com seu tom de marrom, preparando o card para virar ação/reação dentro de turno/round depois.

**Architecture:** O mapeamento puro evento → conteúdo sai de `EventStream.tsx` para `historyLines.ts` e troca o glifo (`icon`) por um tipo (`kind`). Um componente `HistoryCard` desenha um card a partir desse conteúdo; `EventStream` só lista os cards. Cores por aliases semânticos novos em `colors` (grupo `surface`/`border`), apontando para a `palette` existente.

**Tech Stack:** React 19 + TS strict (`verbatimModuleSyntax`), styled-components 6, Vitest + Testing Library.

**Spec:** `docs/superpowers/specs/2026-12-03-game-performance-and-history-cards-design.md` (seção 1).

## Global Constraints

- Código (identificadores, nomes de arquivo, títulos de `describe`/`it`) em **inglês**; UI, comentários em **português**.
- Cor só via `colors` de `src/styles/tokens.ts`; **nenhum hex/rgba/`white` em componente** (o teste `noRawColors` falha). **Não criar cor na `palette`** (decisão do designer). Alias novo em `colors` pode, com comentário do papel — leia `src/styles/CLAUDE.md` antes.
- **Nenhum ▶ ■ ou outro glifo de quadrado/triângulo** no card. O tipo é dito pela cor.
- **Tons de marrom diferentes por tipo, com contraste real entre eles** (`palette.brown500/600/700/850/900/950`); acentos já existentes (ouro `gold*`, vermelho/verde de HP) só como detalhe. Nada de cinza genérico como fundo.
- Textos do Histórico **não mudam** (as asserções de texto existentes continuam passando).
- `data-testid="event-row"` continua em cada card (testes e verificação usam).
- Card não é clicável: sem hover de "subir" do `cardSurface`; herda raio/borda/sombra da linguagem do card do site (`src/styles/card.ts`).
- Tem que ficar legível na coluna encaixada de 200 px.

## Review Focus

1. Coluna de 200 px: textos longos de turno (`Turno de X — moveu para … · Y −12, Z sem dano`) quebram sem estourar o card.
2. Card de turno com `details` (master actions dentro do turno): detalhes dentro do mesmo card, visivelmente subordinados.
3. HP: dano (`hpChange < 0`) e cura (`hpChange > 0`) são tipos diferentes (resolve o `TODO(cards de evento)` do código); `hpChange === 0` cai em dano? — não: cai num tipo neutro de HP (`hp`).
4. Pin-ao-fim (`pinKey`, rolagem presa no fim) continua funcionando com cards mais altos.
5. Estado vazio e aviso de falha de carga: iguais ao de hoje.

---

### Task 1: Conteúdo do card por tipo (puro)

**Files:**
- Create: `src/features/match/combat/historyLines.ts`
- Modify: `src/features/match/combat/EventStream.tsx` (tirar `Line`, `outcomeText`, `wallText`, `outcomesOf`, `eventLine`, `masterActionText`, `moveText`, `turnLine`, `rowLine`, `lowerFirst`, `sceneLabel`, `MINUS` daqui; importar de `historyLines.ts`)
- Test: `src/features/match/combat/__tests__/historyLines.test.ts`

**Interfaces:**
- Produces:
  ```ts
  export type HistoryCardKind =
    | "turnOpened"   // turn_opened ao vivo
    | "turn"         // turn_closed ao vivo e turno do REST
    | "damage"       // hp_changed com hpChange < 0
    | "heal"         // hp_changed com hpChange > 0
    | "hp"           // hp_changed com hpChange === 0
    | "master"       // master_action
    | "cancelled"    // action_cancelled
    | "system";      // round_closed, round_mode_changed, scene(_changed), clock
  export type HistoryLine = { kind: HistoryCardKind; text: string; details?: string[] };
  export function rowLine(row: HistoryRow, nameOf: (id: string) => string, gridKind: GridKind): HistoryLine;
  ```
  (`icon` e `tone` deixam de existir; `tone: "muted"` vira `kind: "system"`.)

- [ ] **Step 1: Write the failing test** — `describe("rowLine")` com um caso por tipo, montando `HistoryRow` mínimos (ver `historyRows.ts` e `historyRows.test.ts` para o formato): `it("classifies a live hp loss as damage")` (`hpChange: -12` → `kind: "damage"`, texto contém `−12` com U+2212), `"…hp gain as heal"`, `"…zero hp change as hp"`, `"…turn_opened as turnOpened"`, `"…REST turn as turn and keeps master actions as details"` (`details` com o texto `Mestre moveu …`), `"…round/regime/scene/clock as system"`, `"…master_action as master"`, `"…action_cancelled as cancelled"`. Asserte `kind` e `text` exatos (copie os textos do código atual).
- [ ] **Step 2:** `npx vitest run src/features/match/combat/__tests__/historyLines.test.ts` → FAIL (módulo não existe).
- [ ] **Step 3:** Mover as funções para `historyLines.ts`, trocar `icon`/`tone` por `kind`, apagar o `TODO(cards de evento)` (resolvido pelo `damage`/`heal`).
- [ ] **Step 4:** O teste novo passa; `npx vitest run src/features/match` passa.
- [ ] **Step 5: Commit** `refactor(match): history line content by card kind, out of EventStream`

### Task 2: `HistoryCard` e a lista em cards

**Files:**
- Create: `src/features/match/combat/HistoryCard.tsx`
- Modify: `src/features/match/combat/EventStream.tsx` (render), `src/styles/tokens.ts` (aliases), `docs/dev/match/` (o doc que descreve o Histórico, se houver menção a ícones/linhas — `grep -rn "EventStream\|Histórico" docs/dev/match`)
- Test: `src/features/match/combat/__tests__/combatOrganisms.test.tsx` (bloco do `EventStream`)

**Interfaces:**
- Consumes: `HistoryLine`, `HistoryCardKind`, `rowLine` (Task 1).
- Produces: `export default function HistoryCard({ line }: { line: HistoryLine }): JSX.Element` — renderiza `<li data-testid="event-row" data-kind={line.kind}>`.

- [ ] **Step 1: Write the failing test** — no bloco do `EventStream`: `it("renders each row as a card tagged with its kind")` (linha de dano → `getAllByTestId("event-row")[i]` tem `data-kind="damage"`); `it("shows no glyph bullets")` (o texto do card não contém nenhum de `▶ ■ ♥ ↻ ⇄ ✦ ◷ ⚑ ✕`); `it("keeps master actions inside the turn card")` (o `details` está dentro do mesmo `event-row`).
- [ ] **Step 2:** Rodar → FAIL.
- [ ] **Step 3:** Implementar `HistoryCard` e trocar o `Row`/`Icon`/`Detail` do `EventStream` por ele (o `<ol>` fica). Cores: aliases novos em `colors` com prefixo `surface`/`border` (ex.: `surfaceHistoryTurn`, `borderHistoryDamage` …), um comentário de papel cada, todos para a `palette` existente. Decisão visual é sua dentro das Global Constraints — capricho é requisito: hierarquia clara entre turno (o evento principal) e sistema (o mais discreto), dano/cura distinguíveis à primeira vista sem depender só de matiz (ex.: faixa/borda lateral com acento de HP + fundo marrom próprio).
- [ ] **Step 4:** `npm run test` e `npm run lint` e `npx tsc -b` passam.
- [ ] **Step 5: Commit** `feat(match): history as cards, one brown tone per kind`
