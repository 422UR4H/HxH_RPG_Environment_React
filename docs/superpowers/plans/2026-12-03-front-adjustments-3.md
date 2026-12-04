# Ajustes do front — 3ª rodada Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Nuvens e barra branca das telas do céu no padrão, faixa de avatares sem rolagem vertical, e abrir/fechar com movimento como padrão da mesa.

**Architecture:** CSS puro onde dá (nuvens, barra, faixa). O movimento da mesa é um módulo de constantes (`src/styles/motion.ts`) + um hook de presença que mantém o elemento montado durante a saída (padrão do `EdgeDrawer`: `keyframes` + `animationend` + `useClosingFallback`), aplicado ao Histórico, à aba 👥, ao painel do mestre empilhado, ao painel do relógio e ao "Adicionar à partida" (`Collapse`).

**Tech Stack:** React 19 + TS strict, styled-components, vitest + Testing Library + MSW.

**Spec:** `docs/superpowers/specs/2026-12-03-front-adjustments-3-design.md`

## Global Constraints

- Branch `fix/front-adjustments-2026-12`, checkout principal (sem worktree). Commits a mais no PR #122.
- Código em inglês (identificadores, títulos de teste); comentários e UI em português.
- Cor só por tokens (`colors`, `alpha`); nenhuma cor nova.
- Abrir: 320 ms, `cubic-bezier(0.33, 1, 0.68, 1)`. Fechar: 240 ms, `cubic-bezier(0.32, 0, 0.67, 0)`. Os números vêm de `src/styles/motion.ts`, que `cardSheet.ts` também passa a usar (`SHEET_OPEN_MS`/`SHEET_CLOSE_MS` reexportam ou importam de lá).
- Só `transform` e `opacity` animam; sem `width`/`height`/`top` animados (exceção: o `Collapse` existente do "Adicionar à partida"). Sem `setState` a cada quadro. O mapa (Pixi) não muda de tamanho durante uma animação.
- `prefers-reduced-motion: reduce` → sem animação; fechar desmonta no ato.
- Elemento que fecha: montado até `animationend` (rede `useClosingFallback`, duração + 100 ms), sem `pointer-events` durante a saída, e sem contar como alvo de soltura (`data-aside-zone`/lista) enquanto sai.
- Trocar de modo com o elemento já aberto não repete a entrada.
- `npm run test`, `npx tsc -b`, `npm run lint` verdes ao fim de cada tarefa. Verificação no navegador obrigatória (Chrome headless via CDP; servidores REST :5000, WS :8081, Vite :5173 já de pé nesta branch; contas e partida em `System_X_System/docs/dev/seed.md`). Não rodar `dev-checkout.sh`.

## Review Focus

1. Arraste com a aba 👥: soltar sobre o Histórico enquanto ele ainda está saindo não pode contar como soltar na lista (o fechando não é alvo).
2. Abrir e fechar rápido (fechar no meio da entrada, reabrir no meio da saída) não deixa o elemento preso invisível nem montado para sempre.
3. Girar a tela com o Histórico aberto (coluna ↔ gaveta) não toca a entrada de novo nem deixa uma saída pendurada.
4. Coluna encaixada: o mapa muda de tamanho só no começo da abertura e no fim do fechamento, nunca a cada quadro.
5. Faixa de avatares com muitos alvos num celular em pé (412 px): desliza de lado, não rola na vertical, nada cortado em cima/embaixo.

---

### Task 1: Telas do céu — nuvens fora da barra e barra branca no padrão

**Files:**
- Modify: `src/components/atoms/RisingClouds.tsx`, `src/components/templates/SignPagesTemplate.tsx`, `src/pages/HomePage.tsx` (só se o contêiner precisar de `position: relative`), `src/styles/scrollbar.ts`, `src/styles/CLAUDE.md` (parágrafo das scrollbars: a barra da `sky` tem o mesmo polegar visível de 8 px; o polegar não pinta sob o anel)
- Test: `src/components/atoms/__tests__/RisingClouds.test.tsx` (se a estrutura mudar)

- [ ] **Step 1:** `webkitRules`: `background-clip: padding-box` no `::-webkit-scrollbar-thumb`. Nada mais muda nas paletas.
- [ ] **Step 2:** Nuvens só na área do conteúdo (spec §1): a camada não cobre a faixa da barra do `#root`; continua presa à janela ao rolar o cadastro; velocidade/disposição iguais; não cria rolagem. Comentário do `Layer` atualizado com o porquê.
- [ ] **Step 3:** Testes, tsc, lint.
- [ ] **Step 4: Browser.** Cadastro a 1280×800 e 950×303 (rola): nuvem nunca sobre a barra (print com uma nuvem passando na borda direita), nuvens seguem paradas na janela ao rolar; home a 1280×600 (forçar rolagem se preciso); polegar branco com 8 px visíveis (medir em print com zoom) igual ao de uma tela escura.
- [ ] **Step 5: Commit** `fix(sign): clouds stay off the page scrollbar; white scrollbar thumb matches the site's 8 px`

### Task 2: Faixa de avatares sem rolagem vertical

**Files:**
- Modify: `src/features/match/combat/ActionHead.styles.ts` (`QueueSide`), e qualquer faixa de `src/features/match` com o mesmo par que não deveria rolar na vertical (ex.: conferir `GeneralBar.tsx:144`)
- Test: o teste do `ActionHead` existente (estilo via `toHaveStyleRule` se o projeto usa; senão só browser)

- [ ] **Step 1:** `QueueSide`: `overflow-y: hidden` (com comentário do porquê, como o BF2 da `CharacterBarsStrip`), `overscroll-behavior-x: contain`. Se algo dos avatares vaza na vertical (anel de foco, selo), dar o espaço com `padding-block` em vez de cortar.
- [ ] **Step 2:** Varredura do par `overflow-x: auto` sem `overflow-y` em `src/features/match`; corrigir as faixas horizontais. Listar no relatório o que olhou e o que mudou.
- [ ] **Step 3:** Testes, tsc, lint.
- [ ] **Step 4: Browser.** Mestre ou jogador com uma ação de vários alvos (Ataque em área, ou alvos marcados) a 412×915 e 1440×900: a faixa não rola na vertical (roda e dedo vertical sobre ela não mexem nada; `scrollHeight === clientHeight`), desliza de lado quando não cabe, sem barra visível, nada cortado.
- [ ] **Step 5: Commit** `fix(match): target avatar strip never scrolls vertically; sideways swipe only, no visible bar`

### Task 3: Movimento padrão + Histórico + aba 👥

**Files:**
- Create: `src/styles/motion.ts` (`MOTION_OPEN_MS = 320`, `MOTION_CLOSE_MS = 240`, `MOTION_OPEN_EASING`, `MOTION_CLOSE_EASING`, e um helper de `keyframes`/css para deslizar de uma borda), `src/hooks/usePresence.ts` (ou nome equivalente: recebe `open`, devolve `{ mounted, closing, onAnimationEnd }`; em reduced-motion `closing` nunca é verdadeiro; usa `useClosingFallback`)
- Modify: `src/components/templates/cardSheet.ts` (números de `motion.ts`), `src/components/templates/MatchStageTemplate.tsx` + `.styles.ts` (`AsideZone`, `AsideScrim`, `AsideExpandScrim`), `src/features/match/combat/AsideDropTab.tsx` (e quem a monta, para sair antes de desmontar), `src/features/match/combat/useAsideDropPeek.ts` se o "fechando" precisar ficar fora das zonas de soltura
- Test: `src/hooks/__tests__/usePresence.test.ts` (abre → montado; fecha → `closing` até `animationend`; fecha e reabre no meio → sem `closing`; reduced-motion → desmonta no ato; fallback por tempo), teste do template/página: Histórico fechando fica com `data-closing` e sem `data-aside-zone` até o fim; reabrir no meio cancela a saída.

- [ ] **Step 1:** Testes do hook (falham). Hook + `motion.ts`. `cardSheet.ts` usa os números.
- [ ] **Step 2:** Histórico (spec §3): entrada da direita em todo modo, saída para a direita, véu com opacidade junto; montado no layout até o fim da saída; durante a saída sem `pointer-events` e fora das zonas de soltura; trocar de modo aberto não repete a entrada; largura 200/280 no ato; fechar ao girar pode ser no ato.
- [ ] **Step 3:** Aba 👥 sai deslizando para a direita (fechar: 240 ms da curva de fechar; entrar pode passar a 320 ms da curva de abrir).
- [ ] **Step 4:** Testes, tsc, lint. Teste dos itens 1–3 do Review Focus.
- [ ] **Step 5: Browser.** Medir quadros (ex.: `getComputedStyle(el).transform` em `requestAnimationFrame` gravado, com a janela visível/`--disable-renderer-backgrounding`) nos modos: gaveta 412×915, por cima 907×303 (duas colunas compactas), coluna 1440×900, e a abertura pela aba 👥 num arraste. Conferir que o canvas do mapa muda de tamanho no máximo uma vez por abrir/fechar.
- [ ] **Step 6: Commit(s)** `feat(match): Histórico and the drop tab slide in and out with the sheet's motion`

### Task 4: Painel do mestre empilhado, relógio, "Adicionar à partida" + regra no doc

**Files:**
- Modify: `MatchStageTemplate.tsx`/`.styles.ts` (`PanelZone` quando não é cartão, só nos layouts empilhados), `src/features/match/clock/ClockPanel.tsx` + `src/pages/GameMasterPage.tsx` (montado durante a saída; e onde mais o `ClockPanel` é montado, ex.: página do jogador), `src/features/match/combat/MasterControls.tsx` (`AddNpcPicker` com `Collapse`; a moldura e o `data-add-npc` continuam), `docs/dev/match/layout-da-mesa.md` (seção "Movimento", spec §3 "Regra registrada"), `docs/dev/match/painel-de-acao.md` se citar o painel aparecendo
- Test: testes existentes do `GameMasterPage` e do `AddNpcPicker` ajustados (o `Collapse` deixa os cards montados com `inert`/`aria-hidden`: consultas por papel podem mudar); teste do relógio fechando com `data-closing`.

- [ ] **Step 1:** Painel do mestre empilhado: desliza de baixo ao abrir/fechar pelo rodapé; trocar de seção não anima; ocupa o lugar no começo e devolve no fim.
- [ ] **Step 2:** Painel do relógio: translate curto + opacidade, abre e fecha; clique fora e o "fechar" continuam iguais.
- [ ] **Step 3:** "Adicionar à partida" com `Collapse`; arrastar um card da lista continua funcionando (o `DraggableCard` montado e escondido não pode iniciar arraste).
- [ ] **Step 4:** Doc "Movimento" em `layout-da-mesa.md`.
- [ ] **Step 5:** Testes, tsc, lint.
- [ ] **Step 6: Browser.** Mestre a 412×915 (painel pelo rodapé), relógio a 1440×900, "Adicionar à partida" (a devseed tem todos os NPCs na partida: tirar um da partida pela lista para o botão aparecer, e devolvê-lo ao fim).
- [ ] **Step 7: Commit(s)** `feat(match): master panel, clock panel and Adicionar à partida open and close with motion`
