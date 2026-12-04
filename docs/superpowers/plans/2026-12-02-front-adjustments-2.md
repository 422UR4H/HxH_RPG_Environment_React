# Ajustes do front, 2ª rodada — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Aplicar a 2ª revisão do dono sobre o PR #122 (login, ficha, lista única de personagens, arraste por toque, aba da gaveta, colunas do celular deitado).

**Architecture:** CSS nos templates (`SignPagesTemplate`, `CharacterSheetTemplate`, `MatchStageTemplate`), regra de layout em `breakpoints.ts` + `useMatchLayout` + `useStageOverlays`, gesto em `cardDragGesture`/`useCardDragGesture`, orquestração em `GameMasterPage`.

**Tech Stack:** React 19 + TS strict, styled-components, vitest + Testing Library + MSW; Pixi sem teste (browser é a única evidência).

**Spec:** `docs/superpowers/specs/2026-12-02-front-adjustments-2-design.md` (leia a seção do seu task inteira antes de começar).

## Global Constraints

- Branch `fix/front-adjustments-2026-12`, checkout principal (sem worktree). Um commit ou mais por task, mensagens em inglês no estilo `fix(scope): ...`.
- Código e títulos de teste em inglês; comentários, UI e docs em português.
- Cor só por token (`colors`, `alpha`); nada de hex/rgba/`white` em componente (`noRawColors` falha). Scrollbar só via `scrollbar.ts`.
- Botões só de ícone seguem `src/components/CLAUDE.md` ("Botões só de ícone vazam").
- O mapa nunca se desloca ao abrir/fechar colunas (só sobreposições por cima).
- A trava de 400 ms contra toque duplo (`reopenHeld`) não muda.
- Cada task atualiza os docs duráveis que descrevem o que mudou (`docs/dev/match/layout-da-mesa.md`, `painel-de-acao.md`, `combate-fechamento-fase-6.md`, `src/styles/CLAUDE.md`).
- Antes de commitar: `npx tsc -b`, `npm run lint`, testes tocados verdes; ao fim do task, a suíte completa (`npm run test`). Flaky conhecido sob carga: EditCharacterSheetPage "saves when attribute points are the only change".
- Verificação no navegador: Chrome headless via CDP (sem extensão). Servidores já de pé: REST :5000, WS :8081, Vite :5173 na branch. Logins: `docs/dev/seed.md` do back (`go run ./cmd/devseed` em `System_X_System/`) e contas test@/test2@/test3@mail.com senha 12345678. Nunca rode `./dev-checkout.sh`. Prints em `/tmp/claude-1000/-home-azzurah-Documentos-HxH-RPG-Environment-Project-System-X-System-Project/f7f4128b-1531-44fe-bf9c-6e6d0bfe5f77/scratchpad/round2/`.
- Tamanhos de referência: Moto Edge 50 Neo do dono deitado 907×427 (tela cheia) e 907×303 (navegador), em pé 412×915; Tab S9 753×1205 em pé, 1205×753 deitado; computador 1280×800 e 1440×900.

## Review Focus

- Arraste por toque real (CDP `Input.dispatchTouchEvent`, não eventos sintéticos de JS): fantasma, casa destacada e soltura no mapa.
- Rolagem vertical da lista de Personagens por toque continua funcionando depois do `touch-action: pan-y`.
- Arraste que termina por `pointercancel` com a aba à mostra: a aba some e nada é enviado.
- Girar 907×427 ↔ 412×915 com o Histórico aberto, nos dois sentidos.
- Login a 907×303 e 950×303 sem rolagem depois do padding novo.

---

### Task 1: Login/cadastro — padding do cartão e barra branca no céu

**Files:**
- Modify: `src/components/templates/SignPagesTemplate.tsx`, `src/pages/HomePage.tsx`, `src/styles/scrollbar.ts`, `src/styles/CLAUDE.md` (seção Scrollbars)

- [ ] **Step 1:** Padding do `.form-div` conforme spec §1: > 580 px campos em 100% da coluna interna, padding `36px 36px 30px` (remova a conta `(100cqi - 429px)/2` e qualquer largura fixa de 429 que force os campos; confira `LoginPage`/`RegisterPage` e os ions de campo/botão para achar a largura fixa); ≤ 480 `28px 20px 24px`; deitado `padding-top: 22px` (resto igual). Ajuste o comentário de largura do `SignLogo` se a referência aos 429 deixar de valer (a logo pode seguir 535/100cqi).
- [ ] **Step 2:** No navegador, login sem rolagem (`#root.scrollHeight <= clientHeight`) a 907×303 e 950×303; se rolar, reduza o `gap` deitado e depois a altura de campos/botão só nessa media query. Prints: login 1280×800, 412×915, 907×303; cadastro 907×303.
- [ ] **Step 3:** Paleta `sky` em `scrollbarPalettes` (trilho `transparent`, polegar `colors.textPrimary` se for o branco — confirme em `tokens.ts`; hover um tom já existente levemente translúcido via `alpha`; `thumbBorder` transparente). Um `createGlobalStyle` exportado de `scrollbar.ts` (ex.: `SkyPageScrollbar`) aplica a paleta ao `html` e `#root` (webkit + fallback Firefox, como `globalScrollbar`); `SignPagesTemplate` e `HomePage` o renderizam. Confirme no navegador que a barra da `/` e do `/login` é branca e a de `/charactersheets` (ou outra página escura) continua a de antes ao navegar entre elas.
- [ ] **Step 4:** Atualize "Scrollbars — `scrollbar.ts`" em `src/styles/CLAUDE.md`. Testes, lint, tsc. Commit.

### Task 2: Ficha encosta no painel de regras

**Files:** Modify `src/features/sheet/CharacterSheetTemplate.tsx` (`SheetPage`/`SheetContainer`).

- [ ] **Step 1:** Com `$rulesDocked`, `SheetContainer` fica `margin: 0 0 0 auto` (encosta à direita, no painel); sem, `0 auto` como hoje. Não mexa na zona pixel-tuned.
- [ ] **Step 2:** Navegador: a 1440×900 e 1920×1080 com `?regras=atributos` numa ficha, a borda direita da ficha == borda esquerda do painel (±1 px); sem regras, centrada como antes; Gerenciar/Procurar Campanhas continuam dentro da coluna. Prints. Testes de ficha verdes. Commit.

### Task 3: Mestre — Personagens fora da navegação; "Adicionar à partida" com seta e moldura

**Files:** Modify `src/pages/GameMasterPage.tsx`, `src/features/match/combat/MasterControls.tsx` (`AddNpcPicker`), testes de `GameMasterPage`/`MasterControls`, `docs/dev/match/layout-da-mesa.md`, `docs/dev/match/painel-de-acao.md`.

- [ ] **Step 1 (teste RED):** `GameMasterPage` no jsdom (celular em pé): a navegação tem exatamente `Fila, Ficha, Agir, Partida` (sem "Personagens"); a lista de personagens continua acessível pela aba Personagens do Histórico. Ajuste/remova testes que abriam a seção Personagens do painel, mantendo a cobertura pela aba do Histórico.
- [ ] **Step 2:** Remova o item `personagens` da navegação do mestre, o ramo do painel que renderiza `renderCharactersSidebar(panelListRef)` e o `panelListRef` (os ouvintes de soltura passam a olhar só `asideListRef`). Ajuste o texto de `NpcPicker.emptyHint` se citar o caminho antigo (o caminho continua "Personagens → Adicionar à partida", agora pela aba do Histórico).
- [ ] **Step 3 (teste RED):** `AddNpcPicker`: o botão tem a seta (o mesmo ion de seta do `JointProficiencyCard`, girando com `aria-expanded`) e, aberto, botão + dica + cards ficam dentro de um mesmo contêiner com moldura (`data-add-npc` nele); fechado, a moldura não aparece.
- [ ] **Step 4:** Implemente lendo `src/features/sheet/JointProficiencyCard.tsx` (seta logo depois do rótulo, gap 8 px, rotação) e use as cores/bordas das colunas marrons já usadas na aba Personagens (tokens existentes). Com `compact` (200), cabe sem quebrar.
- [ ] **Step 5:** Navegador (mestre, devseed): 412×915 navegação de 4 itens; 1440×900 e 907×303 o "Adicionar à partida" aberto e fechado. Prints. Docs: tabela/seção "Navegação do mestre" e qualquer menção à seção Personagens do painel. Commit.

### Task 4: Arrastar card por toque

**Files:** Modify `src/features/match/cardDragGesture.ts`, `src/features/match/useCardDragGesture.ts`, `src/features/match/DraggableCard.tsx`, seus testes; `docs/dev/match/combate-fechamento-fase-6.md` (parágrafo do gesto do card).

- [ ] **Step 1 (reproduzir antes):** Mestre a 753×1205 com toque emulado (`Emulation.setTouchEmulationEnabled` + `Input.dispatchTouchEvent`, segurando 500 ms parado e depois movendo até o mapa em passos). Registre: o fantasma aparece? `pointercancel` dispara? `pointermove` chega ao canvas? Guarde o resultado no relatório; ele decide se as causas 1 e 2 do spec §8 se confirmam.
- [ ] **Step 2 (testes RED, tracker):** `createCardDragTracker` com toque: movimento de 10 px na horizontal (dx 10, dy 2) começa na hora (`onStart` chamado, `isStarted()`); movimento de 10 px na vertical (dx 2, dy 10) abandona (não começa nem depois de `holdMs`); segurar `holdMs` parado continua começando. Mouse sem mudança.
- [ ] **Step 3:** Implemente no tracker (|dx| > |dy| além da tolerância → `start()`; senão abandona, como hoje).
- [ ] **Step 4 (testes RED, hook):** o wrapper tem um ouvinte `touchmove` não passivo desde a montagem que só chama `preventDefault` com o arraste começado (teste: `touchmove` cancelável antes do início não é prevenido; depois do início é); no `pointerdown` de toque o hook solta a captura implícita (`releasePointerCapture` quando `hasPointerCapture`).
- [ ] **Step 5:** Implemente: ouvinte nativo via ref no `CardWrapper` (`{ passive: false }`), removendo `blockPageScrollUntilRelease` do `document` se o novo cobrir o caso (mantenha-o se o card desmontar no meio do gesto e o teste do Step 1 mostrar que precisa); `touch-action: pan-y` no wrapper arrastável.
- [ ] **Step 6:** Repita o Step 1: fantasma visível, casa destacada no mapa, soltura no mapa abre a confirmação de pôr; arraste lateral começa sem segurar; rolar a lista na vertical por toque ainda rola. Faça também com um card de "Adicionar à partida". Docs. Commit.

### Task 5: Histórico — fecha ao virar gaveta; aba da gaveta durante arrastes

**Files:** Modify `src/features/match/combat/useStageOverlays.ts` (+ teste), `src/components/templates/MatchStageTemplate.tsx`/`.styles.ts`/`.types.ts`, `src/pages/GameMasterPage.tsx`, o componente das abas do Histórico (`AsideTabs`, controle da aba ativa), testes de `GameMasterPage`; docs `layout-da-mesa.md` ("Histórico em coluna") e `painel-de-acao.md`.

**Interfaces:**
- Consumes (Task 3): só `asideListRef` como alvo de lista. (Task 4): `DraggableCard` inalterado na API.
- Produces: `useStageOverlays` devolve também `peekAside(open: boolean)` ou equivalente para a aba abrir/recolher sem mexer no "abre um, fecha o outro" do painel; o template ganha um slot/prop para a aba de soltura (`asideDropTab?: ReactNode` ou `asideDropTabVisible` + handlers — escolha e documente).

- [ ] **Step 1 (teste RED, hook):** com `mockScreen` 907×427 → 412×915 e o Histórico aberto, depois do giro `asideOpen` é falso; 412×915 → 907×427 com a gaveta aberta, depois do giro `asideOpen` é verdadeiro (modo encaixado/estreito como hoje).
- [ ] **Step 2:** Implemente: guarde o `asideIsDrawer` anterior; na transição falso → verdadeiro com aside ≠ `closed`, feche (ajuste de estado durante a renderização ou efeito; sem piscar a gaveta aberta num quadro).
- [ ] **Step 3 (testes RED, página):** durante um arraste de card "Fora do mapa" (gesto de mouse no jsdom, como os testes existentes) com o Histórico fechado, a aba de soltura aparece (`role="button"`/`aria-label="Soltar em Personagens"` ou rótulo equivalente — documente); soltar sobre ela com um card de candidato envia `add_npc`; terminar por `pointercancel` esconde a aba e não envia nada. Com o Histórico encaixado à mostra na aba Personagens, a aba não aparece.
- [ ] **Step 4:** Implemente (spec §7): o arraste que começa dentro da gaveta recolhe para a aba (troque o `closeAsideIfDrawer` de `startCardDrag` por recolher); `pointermove` sobre a aba por ~250 ms abre o Histórico na aba Personagens; sobre o Histórico aberto na aba Histórico por ~250 ms troca para Personagens; saindo do Histórico aberto por essa via, recolhe; soltura sobre a aba conta como lista (card de candidato → `add_npc`; peça no Arrumar → o fluxo atual de tirar do mapa, que hoje usa `releasedInside(asideListRef)`; card "Fora do mapa" → nada); ao fim, a aba some e o Histórico fica aberto só se a soltura foi dentro dele. Vale para os arrastes de peça do Arrumar (`pieceDrag`) também.
- [ ] **Step 5:** Navegador a 412×915 (gaveta), 753×1205 (Histórico fechado) e 907×303: arraste de peça no Arrumar até a aba → abre → soltar na lista → confirmação de tirar do mapa; card de candidato pela gaveta até a lista → `add_npc`; arraste e volta ao mapa → recolhe. Giro com o Histórico aberto nos dois sentidos. Prints. Docs. Commit.

### Task 6: Celular deitado — divisão só ≥ 500; duas colunas compactas

**Files:** Modify `src/styles/breakpoints.ts`, `src/features/match/combat/useMatchLayout.ts` (+ teste), `src/features/match/combat/useStageOverlays.ts` (+ teste), `src/components/templates/MatchStageTemplate.styles.ts`/`.tsx`, `src/pages/GameMasterPage.tsx`; docs `layout-da-mesa.md` (tabela de larguras, "Dividir no celular deitado", "Navegação do mestre", "Histórico em coluna").

**Interfaces:**
- Produces: `MatchLayout.twoColumnsCompact: boolean` (ou um campo `twoColumnsSize: "regular" | "compact"`; escolha e documente) e as constantes `LANDSCAPE_SPLIT_MIN_HEIGHT = 500`, `COMPACT_QUEUE_COLUMN_WIDTH = 200`, `COMPACT_MASTER_COLUMN_WIDTH = 280`, a query das duas colunas compactas (celular deitado, altura < 500, largura 872–1151.98).

- [ ] **Step 1 (testes RED, layout):** `mockScreen` 907×427 → `landscapeSplit` falso, duas colunas compactas verdadeiro, `queueIsSplit` verdadeiro; 907×303 idem; 1200×380 → duas colunas regulares (240+320) como hoje; 844×390 → nem dividir nem duas colunas (uma seção por vez); 1024×520 (altura ≥ 500) → `landscapeSplit` verdadeiro.
- [ ] **Step 2:** Implemente as constantes e a query (nome, não número, como o resto do arquivo); a query das duas colunas regulares passa a usar a nova altura (`< 500`).
- [ ] **Step 3 (testes RED, Histórico):** nas duas colunas compactas, abrir o Histórico dá o modo `expanded` (por cima do mapa), `toggleAsideWidth` não faz nada e não há modo encaixado; tocar fora fecha.
- [ ] **Step 4:** Implemente no `useStageOverlays` (o compacto é tratado como "só por cima") e no template (sem célula de coluna do Histórico, sem botão de largura nesse modo). CSS das colunas 200/280 no template por media query, como as duas colunas de hoje; a ficha alarga a coluna como no duas-colunas regular. Navegação do mestre nesse modo: `Agir · Ficha · Partida`.
- [ ] **Step 5:** Navegador 907×427 e 907×303 (mestre, devseed): fila 200 à esquerda sempre à mostra, painel 280, mapa ≥ 320, Agir com alguém no círculo legível (sem corte da cabeça/círculo; se a cabeça não couber em 280, registre e ajuste o tamanho do círculo pela variável existente), Histórico abre por cima e fecha ao tocar fora; 1200×380 igual a antes; 1024×520 dividido. Prints. Docs. Commit.
