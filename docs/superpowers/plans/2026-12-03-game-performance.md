# Desempenho da `/game` — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A mesa (`GameMasterPage` e `GamePlayerPage`) só re-renderiza o que mudou e não gasta CPU/GPU à toa, sem nenhuma regressão de comportamento ou visual.

**Architecture:** Isolar a página em blocos que só re-renderizam quando os próprios dados mudam (relógio por store externo; mapa, ficha, Histórico e painéis com `memo` e props estáveis), refatorando a página só onde isso é o que permite isolar. Depois, tornar o brilho dos diagramas e a sombra das peças baratos com visual idêntico.

**Tech Stack:** React 19 (sem React Compiler), TS strict (`verbatimModuleSyntax`), styled-components 6, Pixi v8 + `@pixi/react` 8 + pixi-viewport, Vitest + Testing Library (`@pixi/react` mockado em `src/test/setup.ts`).

**Spec:** `docs/superpowers/specs/2026-12-03-game-performance-and-history-cards-design.md` (seção 2).

## Global Constraints

- **Zero regressão de comportamento e de visual.** A suíte inteira (`npm run test`) passa sem mudar asserção de comportamento existente; teste existente só muda se testava detalhe de implementação, e o relatório diz qual e por quê.
- **Respiração individual de cada bolinha do diagrama fica**, em todo lugar; mais barato só com visual idêntico.
- O mapa nunca se desloca ao abrir/fechar gavetas; os movimentos de abrir/fechar (ficha, Histórico, painel) ficam iguais.
- Código em inglês (identificadores, arquivos, títulos de teste); comentários e UI em português.
- Sem cor nova; sem dependência nova.
- Arquivo da página não cresce: extrair hook/componente por responsabilidade quando isso ajuda a isolar (`src/features/match/...`), seguindo `src/components/CLAUDE.md` (components vs features).
- Commit termina com `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Medição

Scripts (fora do git) em `/home/azzurah/Documentos/HxH_RPG_Environment_Project/System_X_System_Project/System_X_System_React/.superpowers/perf/`: `perf.mjs <rótulo>` (cenários do mestre e do jogador, CPU 4×, gera `results-<rótulo>.json`), `prof.mjs <email> <s>` (perfil de CPU), `fpsprobe.mjs` (fps + JS na página; `window.__app` = app do Pixi). Base: `results-baseline-main.json`. Exigem o Vite **desta worktree** na 5173 e o back de pé (o controlador cuida disso). Implementador mede só quando a task pede.

## Review Focus

1. Callback "estável" que lê estado velho (closure presa) — ex.: tocar numa peça depois de trocar de ator, soltar card no Arrumar. Padrão: ref com o último valor (`useLatest`) ou `useCallback` com deps completas; nunca deps faltando.
2. Relógio: o aviso de 5 min, o pulso da pílula e o `EndMatchDialog` continuam vendo a hora viva; abrir o painel do relógio no meio de uma corrida mostra a mesma hora que a pílula.
3. HP ao vivo na ficha aberta e no círculo do painel continua atualizando com `memo` no caminho.
4. Ficha: trocar de personagem com a ficha aberta mostra a ficha nova; reconexão (`match_full_state`) ainda rebusca.
5. `memo` + `styled-components`: prop transitória nova a cada render derruba o memo — conferir no teste de contagem.

---

### Task 1: Relógio da história fora do render da página

**Files:**
- Create: `src/features/match/clock/storyClockStore.ts` (store externo do relógio vivo), `src/features/match/clock/__tests__/storyClockStore.test.ts`
- Modify: `src/features/match/clock/useStoryClock.ts`, `ClockPill.tsx`, `ClockPanel.tsx`, `ClockNotice` host, `EndMatchDialog` (quem lê `clock`), `src/pages/GameMasterPage.tsx`, `src/pages/GamePlayerPage.tsx`
- Test: `src/pages/__tests__/GameMasterPage.test.tsx`, `GamePlayerPage.test.tsx`

**Interfaces:**
- Produces: um store por página (criado com `useState`/`useRef`, identidade estável) que recebe `state.clock` e `{ escalate }` e expõe `subscribe`/`getSnapshot` de `StoryClockView` (o tipo atual, mesmos campos e regras de `useStoryClock`: baseline, fases, `pulseKey`, `alertKey`, `roundFlashKey`); um hook `useStoryClockView(store, selector?)` via `useSyncExternalStore`. O tick de 1 s vive no store, não em `setState` da página.

- [ ] **Step 1: Failing tests** — store: `it("ticks once per second while running and stops when paused")`, `it("keeps the baseline across a full state that arrives already running")`, `it("restarts the baseline on play")` (portar os casos de `useStoryClock` existentes, mesmos números). Página: `it("does not re-render the master page while the story clock runs")` — envolva a página num `<Profiler id="page" onRender={spy}>`, relógio correndo, `vi.advanceTimersByTime(5000)`: `spy` não é chamado com fase `update` vinda do tick, e o texto da pílula avança 5 s. Mesmo teste para o jogador.
- [ ] **Step 2:** Rodar → FAIL.
- [ ] **Step 3:** Implementar; `ClockNotice` assina só `alertKey` (selector), a pílula assina tudo. Os testes atuais do relógio continuam valendo.
- [ ] **Step 4:** `npm run test`, `npm run lint`, `npx tsc -b` passam.
- [ ] **Step 5: Commit** `perf(match): story clock ticks outside the page render`

### Task 2: Mapa isolado (memo + props estáveis) e sombra das peças em cache

**Files:**
- Modify: `src/features/tactical-map/TacticalMapViewer.tsx` (`memo`), `src/pages/GameMasterPage.tsx`, `src/pages/GamePlayerPage.tsx` (props estáveis: `map` memorizado, callbacks estáveis, `Set`s memorizados), `src/features/tactical-map/stage/PieceSprite.tsx` (sombra)
- Create (se ajudar): `src/hooks/useLatestCallback.ts` (callback de identidade estável que chama a versão mais nova) + teste
- Test: `src/pages/__tests__/GameMasterPage.test.tsx`, `GamePlayerPage.test.tsx`

**Interfaces:**
- Consumes: Task 1 (a página não re-renderiza por tick).

- [ ] **Step 1: Failing tests** — `it("does not re-render the map when the sheet opens or the Histórico toggles")` (mestre e jogador): mocke `../../features/tactical-map/TacticalMapViewer` com `memo(vi.fn(() => null))` (ou conte por `<Profiler>` dentro do viewer), abra a ficha e alterne o Histórico pela UI: o mock não renderiza de novo. `it("still re-renders the map when the board changes")` (um `piece_moved`/estado novo re-renderiza).
- [ ] **Step 2:** Rodar → FAIL.
- [ ] **Step 3:** Implementar. Callbacks lidos pelo mapa ficam estáveis sem prender estado velho (Review Focus 1). `PieceSprite`: `filters` com array estável e a sombra borrada **renderizada uma vez** (Pixi v8 `cacheAsTexture` no nó da sombra, invalidado quando raio/alpha/blur mudam) em vez do `BlurFilter` quality 4 a cada quadro — visual idêntico.
- [ ] **Step 4:** `npm run test`, `npm run lint`, `npx tsc -b` passam.
- [ ] **Step 5: Commit** `perf(match): map re-renders only when the board changes; cached piece shadow`

### Task 3: Ficha sem re-render ao abrir/fechar

**Files:**
- Modify: `src/features/match/combat/MatchSheetPanel.tsx` (`memo`, `liveHp` estável), páginas (props estáveis da ficha), `src/components/templates/MatchStageTemplate.tsx` só se a medição mostrar que vale
- Test: `src/features/match/combat/__tests__/` (MatchSheetPanel) e testes das páginas

- [ ] **Step 1: Failing tests** — `it("opening and closing the sheet does not re-render the sheet content")` (mocke `CharacterSheetTemplate` contando renders; abra/feche pela UI com o mesmo personagem); `it("switching character re-renders with the new sheet")`; `it("live HP still reaches the open sheet")`.
- [ ] **Step 2:** Rodar → FAIL.
- [ ] **Step 3:** Implementar. Depois de verde, o controlador mede abrir/fechar; mudar o `display: none` da `SheetZone` só se o layout restante ainda pesar, e sem mudar o movimento.
- [ ] **Step 4:** `npm run test`, `npm run lint`, `npx tsc -b` passam.
- [ ] **Step 5: Commit** `perf(match): sheet content stays put when the sheet opens or closes`

### Task 4: Histórico, painel, rodapé e "Adicionar à partida"

**Files:**
- Modify: `src/features/match/combat/EventStream.tsx` (`memo`), `MasterControls.tsx` (`AddNpcPicker`: cards montados só aberto/fechando), `src/features/match/MatchCharactersSidebar.tsx`, conteúdo do painel/rail/topbar das páginas (props estáveis, extrações por responsabilidade)
- Test: `src/features/match/combat/__tests__/` e testes das páginas

- [ ] **Step 1: Failing tests** — `it("keeps the add-to-match cards unmounted while the list is closed")` (fechado: nenhum `character-row-*` dentro de `[data-add-npc]`; aberto: aparecem; fechando: continuam até o fim da transição); `it("toggling the Histórico does not re-render the panel content")` (conte o `ActionPanelFrame`/`QueuePanel` como na Task 2).
- [ ] **Step 2:** Rodar → FAIL.
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** `npm run test`, `npm run lint`, `npx tsc -b` passam.
- [ ] **Step 5: Commit** `perf(match): aside and panel re-render only on their own data; lazy add-to-match cards`

### Task 5: Brilho dos diagramas barato, visual idêntico

**Files:**
- Modify: `src/features/diagrams/GlowDiagram.tsx` (e `glowLayers.ts` só se necessário, sem mudar valores aprovados), `src/features/diagrams/CLAUDE.md`
- Test: `src/features/diagrams/__tests__/`

**Contexto:** hoje cada camada é um `<g filter=feGaussianBlur>` (até stdDeviation 55) com `opacity` animada e bolinhas com `transform` animado **dentro** do grupo borrado: o navegador re-rasteriza o desfoque na CPU a cada quadro. Regras de `src/features/diagrams/CLAUDE.md` valem (uma luz por camada, opacidade no grupo).

- [ ] **Step 1:** Medir o custo atual com a ficha aberta (`perf.mjs`, cenário "ficha aberta parada") e com `prof.mjs`; anotar no relatório.
- [ ] **Step 2: Failing tests** para a estrutura nova (o que for verificável em jsdom: as camadas, a respiração por bolinha presente — mesmas `--bdur`/`--bdelay`/`--bgrow` por bolinha —, `data-motion`).
- [ ] **Step 3:** Implementar a versão barata (direção: rasterizar o desfoque uma vez e animar só opacidade/transform em camadas compostas pela GPU, mantendo a respiração por bolinha). **Prova de identidade:** congelar as animações nos mesmos instantes (`document.getAnimations().forEach(a => { a.pause(); a.currentTime = t; })`, t ∈ {0, 300, 900, 2500, 6000} ms) e comparar capturas antiga × nova do mesmo diagrama (diferença de pixel; anexar números e imagens no relatório). Diferença visível = não serve.
- [ ] **Step 4:** Medir de novo; `npm run test`, `npm run lint`, `npx tsc -b`.
- [ ] **Step 5: Commit** `perf(diagrams): glow rasterized once, breathing on the compositor`

### Task 6 (condicional): modo leve adaptativo dos diagramas na ficha da `/game`

Só entra se, depois das Tasks 1–5, a medição ainda mostrar custo relevante dos diagramas com a ficha aberta na `/game` (decisão do controlador, registrada no ledger). A página mede atraso de quadros com a ficha aberta; só nesse aparelho, e só na ficha dentro da `/game`, os diagramas passam a uma animação mais leve. Fora da `/game`, nunca. Respiração por bolinha só sai no modo leve.

### Task 7: Medição final e documentação

- [ ] Rodar `perf.mjs after` nas mesmas condições da base; tabela antes × depois no PR.
- [ ] Atualizar `docs/dev/match/layout-da-mesa.md` (ou o doc da mesa que fala de render/estrutura) com a regra: o que re-renderiza a página, o store do relógio, `memo` no mapa/ficha/Histórico e o porquê.
