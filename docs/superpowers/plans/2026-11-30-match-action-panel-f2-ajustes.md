# Painel de ação (F2) — ajustes do dono, rodada 1

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development. Steps use checkbox syntax.

**Goal:** aplicar as melhorias pedidas pelo dono em 2026-11-30 no PR #121.

**Spec:** `docs/superpowers/specs/2026-11-25-match-front-status-effects-po.md` §8 e `docs/dev/match/painel-de-acao.md`, mais os pedidos abaixo (valem sobre os dois).

## Global Constraints

- Código e títulos de teste em inglês; UI e comentários em português. Nada de cor crua (só `colors`/`alpha`/`gradients`), nenhuma cor nova na palette, nenhum emoji novo.
- Mudar só o que foi pedido. O mapa nunca se mexe nem muda de tamanho ao abrir, arrastar ou fechar o cartão.
- Cartão/recolher só no jogador empilhado com personagem. Com colunas laterais o círculo e as barras ficam **dentro** da coluna (o dono aprovou).
- `npx tsc -b`, `npx eslint .` e os testes tocados antes de cada commit; suíte inteira no fim da task.
- Commits terminam com `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. Tocar no mapa (casa, peça, parede, fora da grade), arrastar o mapa e pinçar com o cartão aberto em **qualquer** altura: o cartão nunca rouba gesto do mapa descoberto nem deixa passar gesto que começou nele.
2. Conteúdo que muda com o cartão aberto (escolher alvo, reação chegando) não faz o cartão pular se a pessoa já o ajustou, nem o fecha.
3. Girar/redimensionar com o cartão erguido ou baixo: volta a uma altura válida, sem fechar sozinho.
4. Botões de reação junto à peça na borda da tela, ou atrás do cartão: alcançáveis ou dispensáveis, nunca um toque fantasma.
5. Toque duplo e a trava de 400 ms continuam valendo (enviar, Mover, colapsar por arraste).

---

### Task 1: Visual — margens, barras, relevo da peça, rolagem, "Agindo como"

**Files:** `MatchStageTemplate.styles.ts`, `ActionHead(.styles).ts(x)`, `ProgressBar.tsx`, `PieceIcon.tsx`, `ActionComposer(.styles)`, `MasterControls.tsx` (pílulas), `GamePlayerPage.tsx`, `GameMasterPage.tsx`, testes.

- [ ] **Margens do cartão:** 8 → **20 px** de cada lado (`margin: 0 20px …`), como constante com nome.
- [ ] **Barras:** largura **relativa ao cartão**: cada uma vai de 12 px da lateral do cartão até passar por trás do círculo (26 px do centro), em qualquer largura; o `Medal` passa a ter a largura do cartão. **Encostadas no cartão:** a base da barra fica 3 px acima da linha do cartão. Altura e número escalam com a largura, com teto: a `ProgressBar` lê `font-size: var(--progress-font-size, 3.8cqi)` (padrão idêntico a hoje; a regra do `@container (max-width: 315px)` também respeita a variável) e o `ActionHead` define `--progress-font-size: clamp(13px, 3.8cqi, 20px)`. O círculo também acompanha: `clamp(104px, 24cqi, 148px)`, mantendo a proporção de quanto sobe (58/104) — variável CSS única para os cálculos (linha do nick, recuo do nick, barras, fila de alvos). `HEAD_OVERHANG` precisa cobrir o maior caso: expor o valor como função/variável coerente (ex.: medir a cabeça, ou CSS `calc`), sem deixar dica ou botão de canto embaixo do círculo.
- [ ] **Relevo da peça:** o `PieceIcon` ganha o sombreado/clareamento que as peças do tabuleiro têm hoje. Fonte: `src/features/tactical-map/stage/PieceSprite.tsx` + `utils/avatarTexture.ts` (`getAvatarInsetShadowTexture`, a sombra embaixo, a moldura) e o `AvatarRelief` do `CharacterSheetHeader`. Preferência: o **mesmo desenho** do tabuleiro em CSS (inset box-shadow num overlay circular alinhado ao avatar, escalando com o tamanho: use `container-type` ou porcentagem/`em`, não px fixos) mais a sombra projetada da peça. Vale para o círculo, a fila de alvos e parede. Compare lado a lado com a peça do tabuleiro.
- [ ] **Barra de rolagem:** a mesa usa a paleta `earth` (`scopedScrollbar(scrollbarPalettes.earth)`), o padrão das páginas marrons, em todos os roláveis marrons (painel do mestre, fila, Histórico, coluna do jogador). A **ficha** (folha, caixa ou coluna) fica como está: é tela escura.
- [ ] **"Agindo como" sai por completo** (select, rótulo e ×) do `ActionComposer`, para mestre e jogador. O mestre tem as pílulas "Agir por". O jogador com **dois ou mais** personagens ganha as mesmas pílulas (extraia de `NpcPicker` um componente de pílulas reutilizável, título "Agir por"); com um, nada. Solta-se o ator do mestre pela pílula ou pela etiqueta "agindo".
- [ ] Testes: largura/posição por CSS onde der (`declarationsOf`), ausência do select, pílulas do jogador com dois personagens trocando o ator. Commit `fix(match): action panel visual round from the owner`.

### Task 2: Mestre — círculo e barras em cima, como no jogador

**Files:** `MatchStageTemplate(.styles).ts(x)`, `ActionPanelFrame.tsx`, `GameMasterPage.tsx`, testes, `docs/dev/match/painel-de-acao.md`.

O dono: "na interface do mestre esse ícone e as barras devem aparecer acima ao invés de aparecer no meio… quase igual à interface do jogador".

- [ ] **Empilhado:** na seção Agir com alguém no círculo, a cabeça fica no **topo do painel fixo**, com o círculo quase todo acima da borda de cima, sobre o mapa, e as barras encostadas na borda (igual ao jogador). A linha do nick/etiqueta é a primeira do painel; "Agir por", "Ação do Mestre" e o composer vêm abaixo e rolam por dentro, com a cabeça fixa. O painel segue colado às laterais, metade da altura, sem cartão e sem recorte. Sem ninguém no círculo, nada muda no painel. Nas outras seções (Fila, Personagens, Partida) não há cabeça.
- [ ] Dicas do mapa, botões de canto (Arrumar/Enquadrar) e `MapPickConfirm` não ficam embaixo do círculo: o recuo `--stage-bottom-inset` vale também aqui, só enquanto a cabeça está à mostra (só a altura dela; o painel do mestre não cobre o mapa). O "Enquadrar" conta esse recuo (`fitInsetBottom`).
- [ ] **Com colunas:** a cabeça é o **primeiro** item da coluna (acima de "Agir por"), dentro dela. Mestre empilhado largo (fila à esquerda do painel): cabeça no topo do painel, idem.
- [ ] Reuse `ActionPanelFrame` (cabeça | miolo que rola) para os dois papéis; nada duplicado. Testes + doc. Commit `fix(match): the master's panel head sits on top like the player's`.

### Task 3: Cartão que se arrasta (jogador, empilhado)

**Files:** `MatchStageTemplate(.styles).ts(x)`, `ActionPanelFrame.tsx`, novo `useCardSheet.ts`, `GamePlayerPage.tsx`, testes, doc.

O dono: "ao invés de existir scroll DENTRO da bottom sheet, ao arrastar o usuário deve arrastar a própria bottom sheet: se eu scrollar para baixo, ela vai para cima, tomando uma parte maior da tela, até que suma atrás do header. Aumentar ou diminuir conforme quiser. Ao scrollar para cima ela vai encolhendo e, em determinado tamanho, simplesmente colapsa no footer e fica escondida ali, com as opções em rascunho."

Desenho recomendado (rolagem **nativa**, com inércia e teclado de graça):
- Uma zona de rolagem cobre o palco (`pointer-events: none`, `overflow-y: auto`, barra escondida, `overscroll-behavior: contain`), com um espaçador transparente e o cartão (`pointer-events: auto`) depois. Rolar move o cartão inteiro, **cabeça junto**; no fim ele passa por trás do header (a zona é recortada no topo do palco). Nada rola por dentro do cartão. O cartão tem altura mínima do palco, para poder cobri-lo inteiro, e continua descendo por trás do rodapé (recorte intacto).
- Alturas (px visíveis, medidos acima do rodapé): **inicial** = `min(conteúdo, 46% da altura da janela)`, como hoje; **mínima** = 96 px: abaixo dela o cartão colapsa (`setPanelOpen(false)`, com a trava de 400 ms armada); **máxima** = palco inteiro.
- Cada abertura começa na inicial. Enquanto a pessoa não mexeu, a inicial acompanha o conteúdo (escolher alvo cresce até 46%). Depois que mexeu, conteúdo novo não muda a altura.
- **Escolha da casa da fuga** (`controls.pick`): o cartão **encolhe** para uma altura compacta = `min(atual, 150 px, 25% do palco)` (cabeça + a linha "Escapar: toque no mapa…" à vista), para não atrapalhar o toque na casa; fica assim até a pessoa mexer ou a escolha terminar (aí volta à altura de antes). Nunca colapsa por causa disso. Se a linha com o "Cancelar" não couber nos 150 px, ela vem primeiro no miolo durante a escolha.
- Mapa: `--stage-bottom-inset` e `fitInsetBottom` acompanham a altura visível atual (variável CSS atualizada no `scroll` via rAF, sem re-render por quadro; o valor do `fitInsetBottom` num ref/estado só ao parar). Dicas e botões de canto sobem com o cartão até 60% do palco; acima disso ficam atrás dele.
- Toque fora (casa vazia, fora da grade) recolhe como hoje; o gesto que começa no cartão é do cartão, o que começa no mapa é do mapa (pan, pinça, toque).
- Roda do mouse e trackpad sobre o cartão também o movem. Em jsdom (medidas 0) nada colapsa.
- Com colunas, e no mestre, a rolagem continua como é.
- Verifique no navegador de verdade (há um driver CDP e contas da seed; ver o despacho): arrastar com toque sintético (`Input.dispatchTouchEvent`/`Input.synthesizeScrollGesture`), inércia, colapso, tocar no mapa descoberto com o cartão em várias alturas.
- [ ] Testes de unidade para a lógica pura (alturas, colapso, compacto, "mexeu") e de página para o que jsdom permite. Doc. Commit `feat(match): the player's action card drags as a whole`.

### Task 4: Reação junto à peça e o seletor da fuga

**Files:** `anchoredItems.tsx`, `ReactionButtons.tsx`, `MapPieceOverlay.tsx`/`overlayLayout.ts` (se preciso), o que a investigação apontar; testes; `docs/dev/match/combate-fase-7.md`.

- [ ] As opções de reação voltam a aparecer **abaixo da peça do alvo em todo tamanho de tela** (hoje `useCombatAnchoredItems` as esconde abaixo de 768 px; o tablet do dono mede 753). A seção "Você é alvo" do painel continua. Com o cartão cobrindo a peça, os botões ficam atrás dele (z) sem roubar toque. No celular: alvo de toque ≥ 36 px, sem sair da tela (a camada já prende às bordas?), sem cobrir a própria peça. Reação que pede configuração (Repelir) segue abrindo o diálogo.
- [ ] **Bug:** ao escapar, o dono clicou numa casa e "o seletor parece ter escolhido a casa de baixo", mas o servidor (e o mestre) receberam a casa certa. Investigue com `superpowers:systematic-debugging`: reproduza (mouse e toque, com zoom de página 90%, com o cartão aberto, e com o palco mudando entre o `pointerdown` e o desenho), ache a causa no realce de casa (`PiecesLayer` `drawHoverSlot`/`pointerSlot`, `highlightHoverSlot`, `IntentLayer`, fantasmas) e corrija na raiz. Sem reproduzir, diga exatamente o que tentou.
- [ ] Testes onde der + doc. Commits separados para os dois itens.
