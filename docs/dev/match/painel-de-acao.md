# Painel de ação (F2)

O painel onde se monta e se envia a ação, para mestre e jogador. Vem depois de `layout-da-mesa.md`
(onde ele fica em cada tamanho). Código: `src/features/match/combat/` (`ActionHead`, `panelFocus`,
`useFocusVitals`, `ActionPanelFrame`, `ActionComposer`, `RailNav`, `railNotch`, `useCardDismiss`,
`useSendGuard`), `MatchStageTemplate(.styles)` e as duas páginas.

## Quem está no círculo, quem vê barras

O círculo (`ActionHead`) mostra **um** personagem ou parede: o alvo em foco; sem alvo, quem age
(`useFocusedTarget`: o alvo recém-marcado vira o foco; com vários, a fila de avatares no topo troca
o foco). Trocar o foco muda só o que está acima do cartão, não a ação nem o alvo da ação.

As barras (`useFocusVitals`) só aparecem para quem pode vê-las, porque o dado nem chega ao
navegador de quem não pode: o jogador vê as dele; o mestre vê as de todos; **parede** mostra a vida
dela para todos (indestrutível, `maxHp` 0, fica sem barra). Quem não pode ver não ganha barra
vazia nem "?". A vida usa o valor ao vivo do WS quando existe; a ficha só é buscada para quem tem
acesso (`allowed`).

## O mestre e o "agindo"

O painel do mestre não muda de formato (envia de dentro dele); ganha só o miolo novo. A etiqueta do
círculo (`headTag` em `GameMasterPage`): "agindo" ligada em quem age (tocar desliga e a peça passa a
ser só vista), "alvo" nos alvos, "agindo" desligada num NPC visto (tocar liga). Personagem de jogador
**nunca** recebe a etiqueta de ligar: o mestre só o vê.

## O que recolhe o cartão (jogador, empilhado)

Com colunas laterais o painel é sempre coluna e nada disto vale. Empilhado, o painel é um cartão por
cima do mapa e:

- **Recolhe:** tocar no mapa **fora da grade** (`useCardDismiss`, ouve na `window`, depois do canvas);
  tocar numa casa vazia com o cartão aberto, a menos que a ação espere um destino; ligar Mover sem
  destino (o mapa pede a casa e a casa tocada reabre o cartão); enviar a ação.
- **Não recolhe:** tocar em peça ou parede (escolhem alvo); a escolha da casa de queda/fuga (o toque é
  dela); ficha aberta. O rascunho da ação fica guardado ao recolher.
- **Toque duplo** (`useSendGuard`): o botão redondo e o item "Ação" ocupam o mesmo lugar. Por 400 ms
  depois de o cartão abrir o envio é ignorado; por 400 ms depois de um envio o "Ação" não reabre.

## O recorte do rodapé

Rodapé empilhado do jogador: **Ficha · Ação · Inventário** (Inventário desabilitado, "em breve").
Com o cartão aberto, "Ação" vira o botão redondo "Enviar ação" (verde; cinza se não dá para enviar)
e o `RailNav` pinta a barra por um SVG (`notchPath`) com um recorte em "U" por onde o cartão aparece.
Números em `railNotch.ts`: botão de 48 (`ORB_SIZE`), raio do U 31 (24 + 7 de folga igual em toda a
volta), concordância de 12, e a barra aberta **sobe 10 px** (`NAV_RAISE`) acima dos 56. Sobe porque
o centro do botão fica na linha de cima da barra e o U precisa de parede dos dois lados; sem essa
altura extra o botão sairia do cartão pela barra plana. Por isso o `ActionPanelFrame` guarda 30 px
de `padding-bottom` no miolo (10 da barra levantada + 24 do botão, com folga). Sem largura medida (1º
quadro) a barra fica plana em vez de piscar. Com colunas, o "Enviar ação" é um botão grande no pé da
coluna (`FootSendButton`), sem recorte.

## O mapa não se mexe

O cartão mora na área do palco, por cima do mapa (z-index 45, atrás da navegação; o recorte da barra
deixa ver o cartão). O mapa não muda de tamanho nem se mexe ao abrir e fechar.
O que muda é o que fica **visível**: `fitInsetBottom` (`ViewportInner`) diz quanto do pé do canvas
está coberto (`cardHeight + HEAD_OVERHANG`, 64 para o círculo que vaza), e o enquadramento
(abertura, "Enquadrar", novo foco) usa só a parte de cima. Dicas e botões de canto sobem
`--stage-bottom-inset`.

## Limites conhecidos

- **Mestre agindo por personagem de jogador espera o back:** o servidor ainda recusa
  (`System_X_System/docs/dev/api/match-combat-ws.md` §2, ficha de jogador negada ao mestre). Até lá
  o personagem de jogador só é visto.
- **Stamina não é ao vivo:** vem da ficha (ou do dado privado do participante), não do WS como a
  vida; a barra de SP pode ficar atrás até a ficha ser rebuscada.
- **Sem mapa na tela** (o jogador sem grade) não há toque fora para recolher: o cartão fecha só
  por Ficha/Histórico.
- **Grade hexagonal:** uma peça de borda levantada/empilhada tocada fora da própria casa pode também
  recolher o cartão (o teste "fora da grade" é geométrico).
- **Mestre inspecionando** um personagem enxerga pela névoa dele (comportamento anterior à F2):
  outras peças podem sumir do mapa até ele escolher alguém no "Agir por".

## Onde a F3 e a F5 entram

- **F3 (etiquetas de status):** no topo do conteúdo que rola em `ActionPanelFrame` (primeiro filho do
  `Scroll`, acima dos saldos), para o alvo e para si mesmo. Não há espaço reservado hoje de
  propósito: espaço vazio parece faltar algo.
- **F5 (aviso de bloqueio, cadeado):** no `ActionComposer` e no botão de enviar. Hoje o bloqueio é o
  de antes (`sendBlocked`, `BlockableButton`/Tooltip, e a cor cinza do botão redondo e do
  `FootSendButton`); o aviso e o cadeado se ligam nesses mesmos pontos.
