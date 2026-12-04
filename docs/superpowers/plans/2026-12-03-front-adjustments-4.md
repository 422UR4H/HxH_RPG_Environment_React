# Ajustes do front — 4ª rodada Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Sem gesto de "voltar" na mesa, avatares fora do header, Histórico sem faixa marrom e com largura animada, aba 👥 sem os dois casos raros, cartão descendo de uma vez.

**Architecture:** CSS global montado só com a mesa; folga do `HeadRoom` pela altura real do `Medal`; o Histórico desliza por cima do mapa durante o movimento e só ocupa a coluna parado; o rodapé levantado acompanha `card.shown` em vez de `cardOpen`.

**Tech Stack:** React 19 + TS strict, styled-components, vitest + Testing Library + MSW.

**Spec:** `docs/superpowers/specs/2026-12-03-front-adjustments-4-design.md`

## Global Constraints

- Branch `fix/front-adjustments-2026-12`, checkout principal (sem worktree). Commits a mais no PR #122.
- Código em inglês (identificadores, títulos de teste); comentários e UI em português.
- Cor só por tokens; nenhuma cor nova.
- Movimento: números e curvas de `src/styles/motion.ts` (abrir 320 ms `MOTION_OPEN_EASING`, fechar 240 ms `MOTION_CLOSE_EASING`); só `transform`/`opacity` animam; sem `setState` por quadro; o mapa (Pixi) muda de tamanho no máximo uma vez por abrir/fechar e nunca durante o deslizar; `prefers-reduced-motion` → no ato.
- O que sai não recebe toque e não é alvo de soltura (`data-aside-zone` some na saída). Trocar de modo por girar não repete a entrada; fechar por girar é no ato (`asideCloseInstant`).
- `npm run test`, `npx tsc -b`, `npm run lint` verdes ao fim de cada tarefa (rodar a suíte completa sozinha: rodadas concorrentes dão falhas falsas). Servidores REST :5000, WS :8081, Vite :5173 já de pé nesta branch; contas e partida em `System_X_System/docs/dev/seed.md`. Não rodar `dev-checkout.sh`. Chrome headless via CDP (`--disable-renderer-backgrounding`, janela visível para o rAF).
- **Verificação com os olhos:** capturas de tela no meio do movimento (animação desacelerada/pausada pelo domínio `Animation` do CDP) e olhadas, não só valores de `transform`.

## Review Focus

1. Coluna encaixada abrindo e fechando (tablet em pé 800×1280, colunas laterais 1440×900, celular deitado 915×412): nenhum quadro com a célula vazia (fundo marrom) à mostra.
2. Ampliar/reduzir rápido (clicar de novo no meio) não deixa a superfície deslocada nem o botão de largura longe da borda.
3. Abrir pela aba 👥 e soltar sobre o Histórico que ainda entra por cima do mapa: a soltura conta como no Histórico só quando ele já tem `data-aside-zone` (entrando ele tem; saindo não).
4. Cartão recolhido pelo dedo: a altura visível acima do topo do rodapé nunca cresce durante a descida; tocar no botão redondo durante a descida não envia.
5. Coluna da esquerda com barras e muitos alvos a 1440×900: avatares inteiros abaixo do header; sem barras, a folga igual à de hoje.

---

### Task 1: Gesto de voltar, folga dos avatares, aba 👥

**Files:**
- Modify: `src/components/templates/MatchStageTemplate.tsx` (global style), `src/features/match/combat/ActionHead.tsx` + `ActionHead.styles.ts` (`HeadRoom`/`Medal`), `src/pages/GameMasterPage.tsx` (restore pendente), `src/features/match/combat/useAsideDropPeek.ts` (carência)
- Test: teste do template (o global style existe enquanto montado: `getComputedStyle(document.documentElement).overscrollBehaviorX` pode não sair no jsdom; se não sair, testar só o browser e dizer no relatório), teste do `useAsideDropPeek` (segunda abertura dentro da carência não a encerra cedo: timers falsos), teste da página do mestre (re-peek dentro da volta pendente → próxima abertura pelo botão mostra Histórico)

- [ ] **Step 1:** Spec §1: `createGlobalStyle` com `overscroll-behavior-x: none` em `html`, `body`, `#root`, montado pelo `MatchStageTemplate`. Comentário com o porquê.
- [ ] **Step 2:** Spec §2: `HeadRoom` com a folga `max(hoje, Medal + 3px + 8px)` só em `media.side`; sem barras, igual a hoje.
- [ ] **Step 3:** Spec §4: testes falhando, depois as duas correções.
- [ ] **Step 4:** Testes, tsc, lint.
- [ ] **Step 5: Browser.** (a) Arraste lateral com toque emulado (`Emulation.setTouchEmulationEnabled` + `Input.dispatchTouchEvent`) sobre a faixa de avatares e sobre as pílulas de alvo: `location.href` não muda e `history.length` igual (e, se der, captura sem a seta). (b) Mestre a 1440×900 com uma ação de vários alvos e barras: captura mostrando os avatares inteiros abaixo do header; outra sem barras (ou medir a folga) igual à de antes.
- [ ] **Step 6: Commit(s).**

### Task 2: Histórico por cima durante o movimento + largura animada

**Files:**
- Modify: `src/components/templates/MatchStageTemplate.tsx` + `.styles.ts` (`AsideZone`, `AsideSurface`, `AsideWidthButton`), `src/hooks/usePresence.ts` só se precisar, `src/components/templates/useShownAsideMode.ts` se o modo desenhado precisar segurar `expandedOverDocked` durante a redução, `docs/dev/match/layout-da-mesa.md` (seção "Movimento": a coluna só ocupa o lugar parada; largura anima)
- Test: teste do template: durante `enter`/`exit` em coluna a zona tem o marcador de "por cima" (ex.: `data-sliding`), parada não tem; reduzir mantém a superfície de 280 até o `animationend` e então vira 200; ampliar começa com a fase de entrada da largura; reduced-motion no ato.

- [ ] **Step 1:** Spec §3, abrir/fechar: em coluna, durante a fase a zona não ocupa a coluna (desliza por cima do mapa, acima do que flutua nele, sem sombra); parada, ocupa. O mapa muda de tamanho no fim da abertura e no começo do fechamento.
- [ ] **Step 2:** Spec §3, largura: as três transições (ampliar, reduzir, `expanded` → `docked`), o botão de largura acompanhando a borda (ele usa `transform` para centrar: trocar por `top: calc(50% - 28px)` ou similar, para a animação poder usar `transform`), interromper no meio (clicar de novo) começa do ponto certo ou no ato, sem ficar preso.
- [ ] **Step 3:** Testes, tsc, lint.
- [ ] **Step 4: Browser (Review Focus 1–3).** Para cada modo: abrir e fechar pelo botão Histórico, ampliar/reduzir onde há, abrir pela aba 👥 num arraste do mestre. Capturas a ~25%, 50% e 90% do movimento (`Animation.setPlaybackRate` baixo) e a parada; olhar cada uma procurando fundo marrom vazio, mapa saltando, botão de largura fora da borda. Contar os resizes do canvas do mapa por abrir/fechar (≤ 1).
- [ ] **Step 5: Commit(s).**

### Task 3: Cartão descendo de uma vez

**Files:**
- Modify: `src/components/templates/MatchStageTemplate.tsx` (`RailZone $notched` por `card.shown`; avisar a página de que o cartão ainda aparece, ex.: um `onCardShownChange` ou equivalente), `src/pages/GamePlayerPage.tsx` (o `send` do `RailNav` continua até o cartão sumir; durante a descida não envia), `docs/dev/match/painel-de-acao.md` (o rodapé baixa no fim da descida)
- Test: teste do template/página: recolher o cartão mantém o recorte e o botão redondo até o fim da descida (no jsdom o cartão não tem altura e a descida não acontece: se for o caso, testar a regra na página pelo sinal do template e deixar a descida real para o browser); o botão redondo durante a descida não chama o envio.

- [ ] **Step 1:** Spec §5: o rodapé levantado, o recorte e o botão redondo ficam até o fim da descida; botão inerte na descida.
- [ ] **Step 2:** Conferir a ficha (folha) e qualquer outra coisa que desliza por trás do rodapé com a mesma medida; corrigir o que achar do mesmo tipo e listar no relatório.
- [ ] **Step 3:** Testes, tsc, lint.
- [ ] **Step 4: Browser (Review Focus 4).** Jogador a 412×915: cartão aberto, arrastar para baixo com toque emulado até recolher; gravar por `requestAnimationFrame` `rodapé.top - cartão.top` (a altura visível) e confirmar que só diminui; capturas no meio e no fim. O mesmo com a ficha.
- [ ] **Step 5: Commit(s).**
