# F4 — rodada de ajustes 4 do dono (2026-12-10)

Branch: `feat/status-effects-apply-f4` (PR #128). Fonte: o pedido do dono abaixo e as notas
`docs/superpowers/specs/2026-12-04-status-effects-front-f4-f5-notas.md` (decisões até a 57). O tamanho dos botões
− e ＋ da régua vai para mockup antes (fora deste plano).

## Pedido do dono

1. O texto do campo do apelido está grande demais perto dos outros textos do modal. Medido: 16 px no celular e
   **24 px no tablet** (o `FormInput` escala com a tela), contra 17 px do título do status e 12,5 px das pílulas.
2. Apelido digitado e recolhido: o texto fica mal centrado na faixa, com muito espaço em cima e colado nas pílulas
   embaixo. No tablet o "g" é cortado pela borda de baixo da faixa. O texto recolhido usa o mesmo tamanho novo do campo.
3. Com "Aplicar status" aberto (tablet em pé), tocar em "Ficha" abre a ficha **por baixo** da folha de status. Quem
   abriu por último fica por cima.
4. Na régua da Intensidade, às vezes, ao soltar o dedo num número, ele corre para o vizinho.

## Global Constraints

- Código e títulos de teste em inglês; comentários, UI e docs em português.
- Cores e fontes só por token; seguir `src/styles/CLAUDE.md` e `src/components/CLAUDE.md`.
- Não regredir: faixa do apelido (brown950), "Digitar ⌄"/"Fechar ⌃", foco, pílulas, campo sempre aberto no
  computador; a régua (roda, ganho por velocidade, `emitted`, `emptyEntryBounds`, teclado, teto 1000, assentamento,
  redução de movimento); a pilha de z-index descrita em `MatchStageTemplate.styles.ts`.
- Commits por nome de arquivo, assunto em inglês, terminando com
  `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Sem push.

## Task 1 — texto do apelido no tamanho do título e faixa com ritmo igual

Arquivos: `src/features/match/status/form/AliasField.tsx`, testes em `src/features/match/status/form/__tests__/`.

1. O campo do apelido e a linha do apelido recolhido usam **17 px** em todas as telas (o tamanho do título do status,
   `StatusSheetHeader`; reaproveite a constante/token de lá se existir, senão uma constante nomeada com o porquê). Por
   que o título e não as pílulas: o apelido renomeia o status (é o nome que aparece no lugar do título) e, com menos de
   16 px, o Safari do iPhone dá zoom ao focar o campo. A altura do campo acompanha (sem os 46 px do tablet).
2. Ritmo da faixa: um único espaçamento vertical entre as linhas (rótulo, campo ou texto recolhido, pílulas), por
   `row-gap` da grade, sem margens soltas (sai o `margin-bottom: 7px` do campo). Respiro interno da faixa igual em
   cima e embaixo. O texto recolhido tem `line-height` que comporta descendentes ("g", "j", "ç") e não é cortado:
   nada de altura fixa nem `overflow: hidden` vertical; as reticências são só na horizontal.
3. Testes: tamanho 17 px no campo e no texto recolhido; sem `margin-bottom` no campo. Suíte completa, tsc e lint.

## Task 2 — soltar o dedo não muda o número; botões maiores na régua larga

Arquivos: `src/features/match/status/form/NumberStepper.tsx`, `numberStepperMath.ts`, testes.

Causa provável (as duas juntas): (a) o valor entregue durante o arrasto é a parte inteira da posição (`trunc`), mas a
roda mostra a posição com a fração, então o número que parece estar no centro pode ser o vizinho do valor de verdade,
e ao soltar a roda desliza para o valor; (b) ao levantar o dedo ele rola alguns pixels muito rápido, a velocidade
alta liga o ganho (até 5×) e esse tremor final anda uma ou mais casas.

1. **Arredondar, não truncar:** guarde no arrasto a posição contínua `p` (já limitada aos limites da régua). O valor
   entregue é o da posição mais perto do centro, `fromPosition(round(p))`; o rótulo verde é esse mesmo. Ao soltar, a
   roda assenta em `round(p)`, que é o valor já entregue: nada muda ao soltar. Mantenha `emitted`, `emptyEntryBounds`
   (o primeiro valor que sai de "não definida") e os limites.
2. **Tremor ao levantar:** guarde as amostras `(t, p)` dos últimos ~120 ms. No `pointerup`, se a posição mudou menos
   de 1,5 unidade nos últimos 60 ms, o valor final é o de `round(p)` de **antes** desses 60 ms (o tremor é desfeito,
   entregue ao pai se diferir). Se mudou 1,5 unidade ou mais (um gesto rápido de propósito), vale o `round(p)` atual.
   Constantes nomeadas em `numberStepperMath.ts`, com teste puro da função que decide.
4. **Botões − e ＋ crescem com a régua (decisão do dono sobre o mockup https://claude.ai/artifact/G4a8UL7gMAEc8nJScwG1yn, opção D
   "em degraus", um pouco maior):** largura do botão por container query na caixa do `NumberStepper`
   (`container-type: inline-size`), sem JS: **42 px** abaixo de 200 px de largura da caixa (o seletor pequeno não
   muda), **60 px** de 200 a 399 px, **68 px** de 400 px em diante. Altura da caixa segue 40 px; glifo igual. Vale nos
   dois modos (toque e computador). Constantes nomeadas com o porquê; teste das regras de container query.
5. Testes: soltar com fração 0,6 entrega o vizinho de cima e não desliza para outro; fração 0,4 fica; tremor de 3 px
   rápidos antes de soltar não muda o valor; arrasto rápido até o fim mantém o valor final; regras antigas passam.

## Task 3 — quem abriu por último fica por cima (ficha × folha de status)

Arquivos prováveis: `src/pages/GameMasterPage.tsx`, `src/components/templates/MatchStageTemplate.*`,
`src/features/match/status/form/StatusLayer.tsx`, `sheetFrame.ts`, testes.

Hoje a ficha da mesa (`SheetZone`, `SHEET_Z_INDEX` 54) e a folha de status (`sheetFrame`, também 54, com o véu
`SheetScrim` em 53) dividem a mesma camada, e a de status ganha por vir depois no DOM. Regra nova: **a superfície
aberta por último fica na frente.**

1. Com a folha de status aberta, abrir a ficha (aba "Ficha" da navegação, ou qualquer caminho que abra a ficha) põe a
   ficha na frente da folha de status **e do véu dela**; a folha de status continua aberta por trás e volta à frente
   quando a ficha fecha. Abrir uma folha de status com a ficha aberta (o caso de hoje) segue com a status na frente.
2. Implemente pela ordem de abertura (ex.: a página guarda quem abriu por último e a status recebe "atrás" quando a
   ficha abriu depois dela), não por um z-index fixo trocado; atualize o comentário da pilha em
   `MatchStageTemplate.styles.ts`. Vale onde as duas são folhas (empilhado e celular deitado); a janela central do
   computador é modal e não muda.
3. Toque fora (no véu) com a ficha na frente segue o comportamento do véu da ficha, não fecha a folha de status.
4. Testes: ordem status → ficha deixa a ficha na frente; ficha fechada devolve a status à frente; ordem ficha →
   status deixa a status na frente. Suíte completa, tsc e lint.
