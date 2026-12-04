# Ajustes do front (2026-12-01) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Corrigir e ajustar o que o dono pediu depois da F2: movimento do cartão/ficha, toque em casa com o cartão aberto, avatares da fila, telas de login/cadastro, botões da ficha com as regras abertas, NPC fora do mapa (bug + cards para adicionar), faixa marrom no Histórico do mestre.

**Architecture:** Só front (`System_X_System_React`), branch `fix/front-adjustments-2026-12` no checkout principal. Cada tarefa é independente; as da mesa mexem em `MatchStageTemplate`/`useCardSheet`/páginas da mesa, as outras em templates isolados.

**Tech Stack:** React 19 + TS strict, styled-components, vitest + Testing Library + MSW, Pixi (sem teste: browser obrigatório).

**Spec:** `docs/superpowers/specs/2026-12-01-front-adjustments-design.md` (leia antes de cada tarefa).

## Global Constraints

- Código (identificadores, títulos de teste `describe`/`it`) em inglês; comentários, UI e mensagens em português.
- Cor só por `colors`/`gradients`/`alpha` de `src/styles/tokens.ts`; cor crua falha no `noRawColors`.
- `import type` para tipos (`verbatimModuleSyntax`).
- Antes de cada commit: `npx tsc -b` sem erro, `npm run lint` sem erro novo, testes afetados verdes. Suíte completa (`npm run test`) no fim de cada tarefa.
- Não regredir nada de `docs/dev/match/painel-de-acao.md` e `layout-da-mesa.md` que o spec não mude; atualizar esses docs quando o comportamento muda (na mesma tarefa).
- Browser: Vite na **5173** a partir do checkout principal (`System_X_System_React/`, não de worktree); se a 5173 estiver ocupada por outro diretório, matar o PID e subir aqui (`npm run dev -- --port 5173 --strictPort`). Back: API 5000 já de pé (`air`); game WS 8081. Contas: `docs/dev/seed.md` (`go run ./cmd/devseed` no back monta a mesa) e test@/test2@/test3@mail.com senha 12345678. Nunca derrubar a sessão das abas do dono: use contexto/perfil próprio (Chrome headless via CDP ou abas novas com contas seed). Medir pelo DOM; cada passo de browser curto e focado.
- Celular do dono deitado: **~950 × 303** no navegador, **~950 × 427** em tela cheia. Tablet do dono em pé: 753 px de largura.

## Review Focus

1. Fechar o cartão por um caminho que desmonta conteúdo (enviar a ação) durante a descida: o cartão não pode piscar vazio nem receber toques enquanto desce (Task 1: teste de `pointer-events`/`data-closing`).
2. Abrir e fechar rápido em sequência (toque duplo em "Ação"): a animação em curso é substituída, sem o cartão ficar preso a meia altura (Task 1).
3. Girar a tela no meio da animação: a altura cai na regra de sempre (`nextHeight`), sem animação órfã (Task 1, verificação no browser).
4. Login deitado com teclado virtual aberto (altura cai ~pela metade): pode rolar dentro, mas o fundo nunca fica cinza (Task 4: `min-height` sem `max-height`).
5. Card de NPC da campanha solto fora do mapa e fora da lista: nada acontece e o fantasma some (Task 7).

---

### Task 1: Movimento de abrir/fechar do cartão e da ficha

**Files:**
- Modify: `src/components/templates/cardSheet.ts` (curvas e durações, puras)
- Modify: `src/components/templates/useCardSheet.ts` (animação; passa a devolver `{ shown: boolean }`)
- Modify: `src/components/templates/MatchStageTemplate.tsx` e `.styles.ts` (zona visível enquanto desce; `data-closing`)
- Test: `src/components/templates/__tests__/cardSheet.test.ts` (existe; acrescentar), `src/components/templates/__tests__/MatchStageTemplate.test.tsx`
- Docs: `docs/dev/match/painel-de-acao.md` ("O cartão que se arrasta": novo item "Movimento")

**Interfaces:**
- Produces: `export const SHEET_OPEN_MS = 320; export const SHEET_CLOSE_MS = 240;` `export function sheetMotionAt(from: number, to: number, elapsed: number, kind: "open" | "close"): number` (altura no instante; `open` com easeOutCubic, `close` com easeInCubic; `elapsed ≥ duração` → `to` exato). `useCardSheet(...)` passa a retornar `{ shown: boolean }` (`open || descendo`).

- [ ] **Step 1: Testes das curvas** em `cardSheet.test.ts`:
  `it("open motion starts at 0, ends at the target and decelerates")`: `sheetMotionAt(0, 400, 0, "open") === 0`; `sheetMotionAt(0, 400, SHEET_OPEN_MS, "open") === 400`; `sheetMotionAt(0, 400, SHEET_OPEN_MS / 2, "open") > 300` (desacelera: passou de 3/4 na metade).
  `it("close motion accelerates down to 0")`: `sheetMotionAt(300, 0, 0, "close") === 300`; `sheetMotionAt(300, 0, SHEET_CLOSE_MS, "close") === 0`; `sheetMotionAt(300, 0, SHEET_CLOSE_MS / 2, "close") > 150` (acelera: na metade ainda não desceu metade).
  `it("motion past the duration holds the target")`: `sheetMotionAt(0, 400, 9999, "open") === 400`.
- [ ] **Step 2:** `npx vitest run src/components/templates/__tests__/cardSheet.test.ts` → FAIL (não definido).
- [ ] **Step 3: Implementar `sheetMotionAt` e as constantes** em `cardSheet.ts`.
- [ ] **Step 4:** mesmo comando → PASS.
- [ ] **Step 5: Animação no `useCardSheet`.** Regras (o porquê está no spec §1):
  - **Abrir:** no primeiro posicionamento depois de `open` virar `true` (hoje `h.stage === 0` → `place(nextHeight(...))` em `sync`), em vez de pôr a altura inicial direto, partir de `scrollTop = 0` e animar por `requestAnimationFrame` até a altura que `nextHeight` daria, chamando `place(v, m)` e `paint(h, m, false)` a cada quadro (assim `isUserMove` não conta a animação como gesto e o `--panel-cover`/dicas sobem junto). No último quadro, `paint(..., true)`. Se durante a subida o alvo mudar (conteúdo cresceu, `compact`), o quadro seguinte mira o alvo novo.
  - **Interromper:** `pointerdown`/`touchstart`/`wheel`/tecla de rolagem dentro da zona cancela a animação e a pessoa assume dali (é rolagem nativa: basta parar de escrever o `scrollTop`).
  - **Fechar:** quando `open` vira `false` com altura posta (> 0), manter um estado `closing` (`useState`), animar de `h.visible` até 0 (`close`), e só então zerar (o cleanup que hoje roda no fechamento: `height.current = null`, `scrollTop = 0`, tuck 0, `onCover(0, true)`). `shown = open || closing`. Reabrir durante a descida cancela a descida e sobe a partir da altura atual (`open` de `h.visible` até o alvo).
  - **Sem medida** (jsdom, coluna): nada anima, `shown === open` no mesmo commit — os testes existentes continuam valendo.
  - **`prefers-reduced-motion: reduce`** (`window.matchMedia`): sem animação (como hoje).
  - Foco: o `onFocusLost` continua disparando no fechamento (agora ao fim da descida).
- [ ] **Step 6: Template.** `const card = useCardSheet(...)`/`const sheetMotion = useCardSheet(...)`. `PanelZone` usa `$open={panelOpen || card.shown}` e `data-open` idem; acrescentar `data-closing={!panelOpen && card.shown || undefined}`; o mesmo na `SheetZone`. Com `data-closing`, o `CardSurface`/`SheetSurface` ficam `pointer-events: none` (o toque durante a descida é do mapa). `RailZone $notched` segue `cardOpen` (o recorte fecha quando o botão redondo volta a ser "Ação", no início da descida). O `PanelScrim`/`SheetScrim` seguem só o `open` real.
- [ ] **Step 7: Teste do template** (jsdom não mede, então só o contrato): `it("panel zone is hidden right after closing when nothing is measured")` — renderizar aberto, re-renderizar com `panelOpen={false}`, esperar `data-open="false"` e nenhum `data-closing`.
- [ ] **Step 8:** `npx vitest run src/components/templates src/pages/__tests__/GamePlayerPage.test.tsx src/pages/__tests__/GameMasterPage.test.tsx` → PASS.
- [ ] **Step 9: Browser** (jogador empilhado, 390×844 e tablet em pé 753×1200): abrir por "Ação", fechar por "Ação", enviar, Mover, toque fora da grade, arrastar até o rodapé; abrir/fechar a ficha pelo rodapé e pelo X. Conferir por amostragem de `scrollTop` em rAF (logar em `window`) que a subida é monotônica e desacelera, a descida acelera, nenhum quadro em branco, e que um `pointerdown` no meio da subida para a animação. Toque duplo rápido em "Ação". `prefers-reduced-motion` emulado (CDP `Emulation.setEmulatedMedia`): sem animação.
- [ ] **Step 10:** atualizar `painel-de-acao.md` (item "Movimento": durações, curvas, interrupção, descida sem toque, reduced motion) e `layout-da-mesa.md` §Ficha (uma linha: mesmo movimento). Commit `feat(match): card and sheet slide up from the footer and down on close`.

### Task 2: Toque em casa com o cartão aberto + avatares da fila maiores

**Files:**
- Modify: `src/pages/GamePlayerPage.tsx:301-316` (`handleSlotTap`)
- Modify: `src/features/match/combat/ActionHead.styles.ts:172-181` (`QueueButton`) e o que alinha a fila ao círculo (`QueueSide` margens)
- Test: `src/pages/__tests__/GamePlayerPage.test.tsx` (testes em ~720 e ~950 e ~1447 assumem que a casa vazia fecha o cartão: reescrever)
- Docs: `docs/dev/match/painel-de-acao.md` ("O que recolhe o cartão" e "Toque duplo"; geometria da fila em "Quem está no círculo")

- [ ] **Step 1: Testes.** Reescrever o de ~720 como `it("tapping an empty slot with the card open sets the destination without closing it")`: com Mover ligado e destino já escolhido, cartão aberto, clicar `empty-slot` → o painel segue `data-open="true"` e o destino do rascunho é a casa nova (o que o teste já lê hoje para o caso fechado). Ajustar ~950 e ~1447 para outro caminho de fechar (toque fora da grade não existe no mock: usar o item "Ação" do rodapé). Manter um teste de que, logo depois de enviar, a casa vazia segue segurada por 400 ms (`reopenHeld`) — o toque duplo continua protegido.
- [ ] **Step 2:** `npx vitest run src/pages/__tests__/GamePlayerPage.test.tsx` → FAIL no novo.
- [ ] **Step 3:** em `handleSlotTap`, tirar o ramo que recolhe (`if (cardOpen && (composerClosed || !awaiting)) { setPanelOpen(false); return; }`); o toque vai a `composeFromMap(() => composer.onSlotTap(slot))` como com o cartão fechado (com a sala fechada, `composeFromMap` já não faz nada). `useCardDismiss` (fora da grade) não muda.
- [ ] **Step 4:** mesmo comando → PASS.
- [ ] **Step 5: Avatares.** `QueueButton`: `width`/`height`/`flex-basis` = `calc(var(--head-circle) * 48 / 104)` (48 px no círculo mínimo de 104, ~68 no de 148: mesma proporção do círculo). Revisar as margens de `QueueSide` (`calc(var(--head-circle) / 2 - 20px)`) para a fila não encostar no círculo nem passar por cima das barras com o avatar maior; ordem esquerda/direita **não muda** (o dono decide com o designer).
- [ ] **Step 6: Browser** (jogador, 2 e 3 alvos por segurar, 390 e 753 de largura; mestre agindo por NPC com alvos): avatares de 48 a ~68, sem sobrepor barras/nick, alternar o foco funciona; trocar o destino do Mover com um toque só; toque fora da grade fecha.
- [ ] **Step 7:** docs + commit `fix(match): slot tap picks the square with the card open; bigger target avatars`.

### Task 3: Faixa marrom no pé do Histórico/Personagens (mestre)

**Files:**
- Modify: `src/components/templates/MatchStageTemplate.styles.ts:708-737` (`AsideSurface`: sai o `padding-bottom: var(--panel-cover)` do `$headOut`)
- Modify: o fim das listas que rolam dentro do aside — achar quem rola de verdade (o `AsideSurface` ou um scroller interno do Histórico/`CharactersSidebar`) e pôr ali um espaço final de `var(--panel-cover, 0px)` (só com `$headOut` no tablet em pé), dentro do conteúdo rolável
- Test: teste do template/página que cobre o `$headOut` se houver; senão browser
- Docs: `painel-de-acao.md` ("O mestre e o agindo": "No tablet em pé…") e `layout-da-mesa.md` se citar

- [ ] **Step 1: Browser primeiro** (mestre, tablet em pé 753×1200, NPC no círculo): fotografar a faixa e descobrir pelo DOM qual elemento rola em cada aba (Histórico, Personagens). A faixa existe porque o padding está num elemento que não rola (ou o scroller é interno).
- [ ] **Step 2:** mover o espaço para o fim do conteúdo rolável de cada aba (um `::after`/elemento final com a altura `var(--panel-cover)`), sem fundo próprio.
- [ ] **Step 3: Browser:** sem faixa; a lista vai até o fim da tela por trás da cabeça; rolando até o fim, o último item fica acima da cabeça. Sem cabeça (ninguém no círculo) nenhum espaço extra. Celular e colunas inalterados.
- [ ] **Step 4:** `npm run test`; docs; commit `fix(match): no brown strip under the master's aside, the room moves to the end of the lists`.

### Task 4: Telas de login e cadastro

**Files:**
- Modify: `src/components/templates/SignPagesTemplate.tsx`
- Test: `src/pages/__tests__/LoginPage.test.tsx`/`RegisterPage.test.tsx` só se algo de comportamento mudar (layout é browser)

- [ ] **Step 1: Medir antes** (Chrome headless ou aba sem sessão em `http://[::1]:5173`): `/` (login) e `/register` em 1280×800, 753×1200, 390×844, 950×303, 950×427; anotar altura do conteúdo vs. janela e se rola.
- [ ] **Step 2: Fundo:** tirar `max-height` (as duas linhas); o fundo (`gradients.signBg`) cobre toda a altura rolada (`min-height` 100dvh e o gradiente no elemento que cresce com o conteúdo).
- [ ] **Step 3: Margem do celular** (`@media (max-width: 480px)`): padding da página **24px** (era 16).
- [ ] **Step 4: Posição vertical:** a caixa desce metade da diferença entre "caixa centralizada" e "logo + caixa centralizados". Com L = altura da logo + a margem entre logo e caixa: **centro da caixa = centro da janela + L/4** (caixa centralizada seria +0; o conjunto centralizado, +L/2). Implementar com linhas de grid (ex.: `1fr auto auto 1fr` e um espaçador de L/2 abaixo da caixa, ou equivalente) e conferir medindo. O `margin-top: 14%` do ajuste manual do dono sai (ele queria justamente esta posição).
- [ ] **Step 5: Deitado com pouca altura** (`@media (orientation: landscape) and (max-height: 520px)`): logo **ao lado** da caixa (duas colunas, logo à esquerda centrada na vertical, caixa à direita), larguras proporcionais à janela; a logo pode encolher. Login **não rola** em 950×303 nem em 950×427 (paddings internos do cartão e `gap` podem apertar nesse modo). Cadastro: se não couber, rola com o fundo inteiro.
- [ ] **Step 6: Medir depois** nos cinco tamanhos: login sem rolagem em todos; nada cortado; fundo nunca cinza (rolar o cadastro até o fim e checar a cor do pixel do rodapé). Tablet deitado (≥ 600 de altura) igual ao de antes.
- [ ] **Step 7:** `npm run test`; commit `fix(sign): side-by-side logo on short landscape, no gray background, softer centering`.

### Task 5: Ficha — os dois botões não se mexem ao abrir as regras

**Files:**
- Modify (provável): `src/features/sheet/SheetBottomActions.tsx:35-55` (medida da coluna só no `resize` da janela)
- Talvez: `src/features/sheet/CharacterSheetTemplate.tsx:224-234,422-423` (`RulesHelpButton`, `SheetPage padding-right`)

- [ ] **Step 1: Reproduzir no browser** (`/charactersheet/<uuid>` de uma ficha da conta logada; larguras 1440 e 1920, onde as regras encaixam): abrir/fechar as regras pelo botão de ajuda e medir pelo DOM a posição de todo botão fixo/flutuante antes e depois. Identificar os **dois** que se deslocam e qual é "o mesmo local" (o de antes de abrir as regras). Use superpowers:systematic-debugging; sem palpite.
- [ ] **Step 2:** corrigir na causa (se for a medida: `ResizeObserver` no wrapper/coluna em vez de só `resize`, ou âncora que não dependa da largura da coluna; se for o `padding-right` do `SheetPage`, ancorar os botões fora dele). Os botões ficam onde estavam com as regras fechadas e não ficam por baixo do painel de regras (se ficariam, parar e perguntar ao controlador).
- [ ] **Step 3: Browser:** posições iguais (±1 px) com regras abertas e fechadas, nas duas larguras e numa estreita (regras como gaveta).
- [ ] **Step 4:** `npm run test`; commit `fix(sheet): floating buttons stay put when the rules panel opens`.

### Task 6: Bug — arrastar NPC "Fora do mapa" até o mapa (mestre)

**Files:** a descobrir; ponto de partida: `src/features/match/MatchCharactersSidebar.tsx` (`DraggableCard`), `src/features/match/useCardDragGesture.ts`, `cardDragGesture.ts`, `src/pages/GameMasterPage.tsx:250-260,365-380,705-752,1140-1146` (`cardDrag`, `releaseOnMapRef`, `handleCardPlaced`, `placingNpcId`/`onNpcPlaced`), `src/features/tactical-map/TacticalMapPlacer.tsx`.

- [ ] **Step 1: Reproduzir** (mestre na mesa da seed, NPC participante sem peça: tirar a peça pelo Arrumar se preciso; desktop 1440×900 e tablet em pé 753): arrastar o card da aba Personagens (no Histórico e na seção Personagens do painel) até uma casa vazia. Registrar o que acontece (fantasma aparece? solta? diálogo de confirmação?) com `PointerEvent`s sintéticos pelo DOM e/ou CDP `Input.dispatchMouseEvent`/touch. Use superpowers:systematic-debugging: achar a causa raiz antes de mexer.
- [ ] **Step 2: Teste que falha** no nível mais baixo que alcança a causa (unidade de `cardDragGesture`, teste da página com o mock do mapa, ou do componente). Se a causa estiver só no Pixi/DOM real, registrar a evidência de browser no commit.
- [ ] **Step 3:** corrigir; teste verde; `npm run test`.
- [ ] **Step 4: Browser:** arrastar card → casa vazia → diálogo "pôr" → confirmar → peça no mapa; soltar sobre outra peça ou fora do mapa não faz nada.
- [ ] **Step 5:** commit `fix(match): off-board NPC card drags onto the map again`.

### Task 7: Adicionar à partida vira cards arrastáveis

**Files:**
- Modify: `src/features/match/combat/MasterControls.tsx:172-200` (`AddNpcPicker` → botão que abre os cards)
- Modify: `src/features/match/MatchCharactersSidebar.tsx` (seção dos candidatos, reaproveitando `DraggableCard`/`CharacterSidebarItem`)
- Modify: `src/pages/GameMasterPage.tsx` (`npcCandidates` passa a carregar a ficha; `buildGhostDrag` acha o avatar também em `live.npcMap`; soltura na lista)
- Test: `src/features/match/combat/__tests__/MasterControls.test.tsx`, `src/pages/__tests__/GameMasterPage.test.tsx`
- Docs: `docs/dev/match/layout-da-mesa.md` ou `combate-fechamento-fase-6.md` (onde o "Adicionar à partida" estiver descrito)

**Interfaces:**
- Consumes: correção da Task 6 (o arraste do card funciona).
- Produces: `npcCandidates: Array<{ id: string; sheet: CharacterPrivateSummary }>` (o valor de `live.npcMap`; `toSidebarCharacter` já aceita esse tipo).

- [ ] **Step 1: Testes** (`GameMasterPage.test.tsx`): `it("add-to-match button reveals campaign NPC cards")` — sem clicar, nenhum card de candidato; clicar "Adicionar à partida" → um card por NPC da campanha fora da partida, com o nick. `it("dropping a candidate card on the characters list sends add_npc")` — simular o arraste do card até a lista (mesmo mecanismo do `releaseOnListRef` do Arrumar) → `add_npc` com o id. `it("dropping a candidate card on the map asks to place it")` — com o mock do mapa, `onNpcPlaced` → diálogo de pôr com o NPC. Remover/adaptar os testes do select em `MasterControls.test.tsx`.
- [ ] **Step 2:** rodar → FAIL.
- [ ] **Step 3: Implementar.** "Adicionar à partida" é um botão (padrão dos botões da coluna; texto curto no `compact`) no fim da lista de Personagens que alterna a lista de candidatos logo abaixo dele (cards = `CharacterSidebarItem`, o mesmo da lista, arrastáveis por `DraggableCard`). Sem candidatos: o botão não aparece (como hoje). Tocar no card de um candidato **não** abre a ficha (não é participante); só arrasta. Soltura: no mapa → `setArrangePending({ kind: "place", characterId, to })` (o servidor inscreve ao pôr; o mesmo caminho do card fora do mapa); sobre a lista de Personagens (o `containerRef` dela, realçada com `isDropTarget` durante o arraste) → `combat.send.addNpc(id)`; noutro lugar → nada. O fantasma usa o avatar do NPC (`live.npcMap`).
- [ ] **Step 4:** rodar → PASS; `npm run test`.
- [ ] **Step 5: Browser** (mestre, desktop e tablet em pé com o Histórico gaveta/encaixado): abrir a lista, arrastar um candidato para a lista (vira participante "Fora do mapa") e outro para o mapa (diálogo → peça). Toque (CDP touch) também.
- [ ] **Step 6:** docs + commit `feat(match): campaign NPCs to add appear as draggable cards`.

### Task 8: Fechamento

- [ ] `npm run test`, `npx tsc -b`, `npm run lint`, `npm run build`.
- [ ] Code review do branch inteiro (superpowers:requesting-code-review).
- [ ] PR no React com o que foi verificado no browser e o que não; se sobrar algo não verificado, `./dev-checkout.sh fix/front-adjustments-2026-12` a partir de `System_X_System_Project/` no fim.
