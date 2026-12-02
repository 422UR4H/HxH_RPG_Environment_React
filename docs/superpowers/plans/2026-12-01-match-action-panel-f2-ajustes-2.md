# Painel de ação (F2) — ajustes do dono, rodada 2

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development. Steps use checkbox syntax.

**Goal:** limite do arraste no fim do conteúdo, ficha com o mesmo arraste e casa da fuga marcada na hora (PR #121).

**Spec:** os pedidos do dono de 2026-12-01 abaixo, sobre `docs/dev/match/painel-de-acao.md`, `docs/dev/match/layout-da-mesa.md` e §8 de `docs/superpowers/specs/2026-11-25-match-front-status-effects-po.md`.

## Global Constraints

- Código e títulos de teste em inglês; UI e comentários em português; só tokens de cor, nenhuma cor nova; nenhum emoji novo.
- O tamanho do cartão se adaptar ao conteúdo que aparece é MUITO bom para o dono: **esse comportamento não muda** (altura inicial, crescer ao escolher alvo, encolher na fuga, colapsar no rodapé, rascunho guardado, mapa parado).
- Ficha como coluna ou caixa (telas com colunas) não muda: rola por dentro como hoje. Mestre: painel fixo não muda.
- `npx tsc -b`, `npx eslint .`, testes tocados antes do commit; suíte inteira (workers padrão) no fim da task. Commits com `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. Conteúdo que cresce ou encolhe com a folha no limite (alvo, arma, reação, ficha que termina de carregar, seção da ficha que abre): o último elemento é sempre alcançável, e a folha nunca fica mostrando mais que a folga abaixo dele.
2. Conteúdo maior que a tela: rola até o fim, por trás do header, com o último controle acima do rodapé e do botão redondo.
3. Ficha: campo ou botão dentro dela continua tocável; tocar fora fecha sem selecionar nada; X, "Ficha" e girar a tela continuam valendo.
4. Fuga: recusa do servidor, reação trocada, turno fechado, reconexão — a marca nunca fica órfã.

### Task 1: Limite do arraste e ficha arrastável

**Files:** `src/components/templates/{useCardSheet.ts,cardSheet.ts,MatchStageTemplate.tsx,MatchStageTemplate.styles.ts}`, `src/features/match/combat/ActionPanelFrame.tsx`, páginas se preciso, testes, docs.

- [ ] **Limite:** altura máxima = **altura do conteúdo + 24 px de folga** (`SHEET_TAIL`), nunca mais. O `min-height` do palco no cartão sai. Conteúdo menor que o palco: o cartão sobe até mostrar tudo + a folga e para ali. Conteúdo maior: continua subindo por trás do header até o fim do conteúdo + a folga ficar acima do rodapé (contando o que o botão redondo cobre). Nunca menor que a altura inicial. O conteúdo mudar recalcula o limite na hora (observador do conteúdo, sem depender de cada componente): se a folha está além do limite novo, desce até ele; se não, não se mexe.
- [ ] **Dobra:** `ActionPanelFrame` aceita um slot `below?: ReactNode` (renderizado depois do miolo). A altura **inicial** conta só cabeça + miolo (`min(isso, 46%)`, como hoje); a **máxima** conta tudo. É onde o dono vai pôr as perícias: não aparecem "de cara", só ao rolar. Com conteúdo em `below`, a inicial deixa um respiro de no máximo a folga. Nada usa `below` em produção ainda; testes de unidade e de template cobrem.
- [ ] **Ficha (folha, empilhado, mestre e jogador):** a folha inteira se arrasta como o cartão, sem rolagem por dentro: abre na altura de hoje (topo a 20%), sobe por trás do header até o fim do conteúdo + folga, desce e **fecha** abaixo da mínima (96 px). O X vermelho vai junto com a folha (padrão do site: 36 px, vazando como hoje). Fechar pelo X, por "Ficha" e tocando no mapa continua; o véu transparente continua sem selecionar nada. 16 px das laterais, por trás do rodapé, z 54 sobre o cartão. Enquanto carrega, a altura é a de hoje. Botões, abas e seções que abrem dentro da ficha seguem funcionando (inclusive rolagens horizontais internas, se houver). Reuse o mesmo hook, parametrizado; nada duplicado.
- [ ] Reveja a regra "o círculo some atrás do header um pouco mais rápido": só vale quando o conteúdo é maior que o palco.
- [ ] Docs (`painel-de-acao.md`, `layout-da-mesa.md` seção Ficha). Commits `fix(match): card stops a little past its last element`, `feat(match): the sheet drags as a whole`.

### Task 2: Casa da fuga marcada na hora

**Files:** `useGameTable.ts` (fantasmas), `useReactionControls.ts`, `combatReducer.ts` se preciso, `GamePlayerPage.tsx`, testes, `docs/dev/match/combate-fase-7.md`.

O dono: "o usuário deve ver a marcação que ele mesmo setou… se o mestre alterar o local, o usuário vê a nova casa quando o mestre concluir essa reação… é bom já marcar a casa de fuga".

- [ ] Ao enviar uma fuga com casa, a casa fica marcada no mapa do jogador com **o mesmo desenho** do fantasma de movimento já declarado (a seta e o círculo azuis), saindo de onde a peça está. Vale para Escapar e Escape defensivo, e para o mestre reagindo por NPC.
- [ ] Quando o mestre abre a reação, o fantasma passa a ser o da reação aberta (`openReactions`, que já existe): a casa do mestre, se ele mudou, substitui a do jogador, sem dois fantasmas.
- [ ] Some quando o turno fecha, quando a reação é trocada por outra (a casa nova substitui; sem casa, some), quando o servidor recusa o envio, e quando a peça sai do tabuleiro para este jogador. Confira no contrato (`System_X_System/docs/dev/api/match-combat-ws.md`: `attach_reaction`, `reaction_attached`, `reaction_opened`, `ownReactions`, fechamento) e no reducer o que chega ao dono da reação. Depois de recarregar a página, se `ownReactions` não traz a casa, a marca não volta: registre como limite (não invente dado).
- [ ] Durante a escolha nada muda. O destino azul do rascunho continua aparecendo só se houver rascunho; se as duas marcas coexistirem, a da fuga é a cheia (declarada) e a do rascunho a tracejada, como já é.
- [ ] Testes + navegador + doc. Commit `feat(match): the escape square stays marked until the reaction opens`.
