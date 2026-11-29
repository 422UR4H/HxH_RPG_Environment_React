# F3 do front (status para ler) — notas do refinamento do PO

> Notas de trabalho, iniciadas em 2026-11-29. Não é spec: quando fechar, vira uma seção de
> `2026-11-25-match-front-status-effects-po.md`. O dono prefere demorar e desenhar bem.

## Decidido

- **Números** [dono, 2026-11-29]: quem vê o status vê o número.

## A fechar antes de despachar

0. **F2, urgente:** o "Agir" do mestre. O PD tinha fechado o recorte e o botão redondo também para o
   mestre (prompt do PD, seção "Aba Partida", e `partida-v6.html`). O PO perguntou como se estivesse
   em aberto, e a §8 saiu ao contrário. Confirmar com o dono.
1. **Morto:** entrou na fase 2 do back, depois do PD. Não tem ícone nem cor de família; falta dizer
   como aparece na peça. O card já tem o selo "Morto" e fica apagado, mas lê `deadAt`, que só é
   preenchido ao encerrar a partida.
2. **Personagem fora da vista:** o servidor não avisa que o jogador deixou de ver; a lista de status
   dele fica com o último estado visto. O que a lista de personagens e o painel mostram?
3. **Peças na mesma casa:** a camada ancorada usa o centro da casa, então as faixas se sobrepõem
   (`PieceAnchoredLayer.tsx`).
4. **Muitos status na faixa** (e mapa com zoom afastado): sem limite definido.
5. **Barras na peça:** a pilha do PD tem vida e stamina, mas a stamina não chega ao vivo (L1). Entram
   na F3 ou depois?
6. **Grupo de tokens `status`:** prefixo novo é decisão do dono (`src/styles/CLAUDE.md`).
7. **NPC Escondido na lista de personagens:** o REST de participantes ainda o lista para o jogador
   (contrato do back, §10). Esconder só na tela não basta: candidato ao PR pequeno do back.
