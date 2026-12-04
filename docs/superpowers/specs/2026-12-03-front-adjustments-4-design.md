# Ajustes do front — 4ª rodada (2026-12-03, design curto)

Revisão do dono sobre a 3ª rodada do PR #122 (`fix/front-adjustments-2026-12`). Entra no mesmo PR. Nada muda no
back. Base: `2026-12-03-front-adjustments-3-design.md`.

## 1. Arrastar de lado na mesa vira "voltar" do navegador

Arrastando o dedo para o lado a partir dos avatares dos alvos (ou das pílulas de alvo do compositor, ou da faixa
na coluna da esquerda), o Chrome mostra a seta de navegação (voltar/avançar) no ponto do dedo. Causa: quando a
faixa não tem o que rolar ela não entra na cadeia de rolagem, e o gesto chega à página, onde o arraste lateral
além da borda é o gesto de histórico do navegador. O `overscroll-behavior-x: contain` da faixa só vale quando
ela rola.

**Correção:** enquanto a mesa está montada, `overscroll-behavior-x: none` em `html`, `body` e `#root` (um
`createGlobalStyle` montado pelo `MatchStageTemplate`, como o `SkyPageScrollbar`/`WorldScrollbar` fazem com a
barra). Fora da mesa nada muda. Nenhuma rolagem horizontal da mesa depende de passar o gesto adiante.

## 2. Avatares atrás do header na coluna da esquerda

Com colunas laterais, a folga acima do painel (`HeadRoom` em `ActionHead.styles.ts`) é a do círculo
(`--head-circle * CIRCLE_RISE + 8px`). Os avatares de alvo ficam acima das barras (`Medal`), e com barras a
pilha passa da altura do círculo: o topo dos avatares fica cortado sob o header. Regra do dono: a folga só cresce
quando a pilha passaria do header; sem barras (pilha menor que o círculo), fica como hoje.

**Correção:** `HeadRoom` = `max(folga do círculo de hoje, altura do Medal + 3px + 8px)`. A altura do `Medal`
pode ser medida (um `ResizeObserver` escrevendo uma variável CSS no `Root`, sem re-render por quadro) ou vir de
um arranjo de CSS que dê o mesmo resultado; fica com quem implementa. Só nas colunas laterais (no empilhado a
cabeça vaza sobre o mapa, como hoje).

## 3. Histórico: sem faixa marrom, e a largura também anima

**O que o dono viu:** ao abrir a coluna encaixada, uma faixa marrom aparece no ato e só depois o Histórico
desliza por cima dela; ao fechar, o Histórico sai e a faixa fica até o fim. O mesmo na abertura pela aba 👥. O
botão de ampliar/reduzir não anima.

**Causa:** a 3ª rodada fez a coluna ocupar o lugar no começo da abertura (o mapa encolhe já) e devolvê-lo no
fim do fechamento, para o mapa mudar de tamanho uma vez só. A célula vazia mostra o fundo da página (marrom)
enquanto o Histórico desliza. A alternância de largura ficou "no ato" por decisão do design da 3ª rodada, que o
dono agora corrige.

**Correção:** enquanto o Histórico entra ou sai em modo de coluna, ele **não ocupa a coluna**: desliza por
cima do mapa (a célula colapsa: margem negativa igual à largura, ou outro arranjo com o mesmo efeito, e camada
acima do que flutua no mapa). O mapa muda de tamanho **uma vez**: no **fim** da abertura (a coluna passa a ocupar
o lugar exatamente sob o Histórico já parado) e no **começo** do fechamento (o mapa cresce por baixo do
Histórico, que então sai). Como as peças não se movem quando o mapa muda de tamanho (regra da mesa), a troca não
se vê. Sem sombra durante o deslizar (a coluna não tem sombra; a gaveta do celular segue com a dela).

**Largura (200 ↔ 280), mesma curva e mesmos tempos:**
- Ampliar (`docked` → `expandedOverDocked`): a superfície já tem 280 e entra deslizando os 80 px a mais
  (de `translateX(80px)` a 0, curva e tempo de abrir). O botão de largura vai junto com a borda.
- Reduzir (`expandedOverDocked` → `docked`, pelo botão ou pelo toque fora): a superfície de 280 desliza 80 px
  para a direita (curva e tempo de fechar) e só então vira a coluna de 200.
- `expanded` (280 por cima, sem coluna) → `docked`: a coluna de 200 entra por baixo no começo (escondida sob a
  superfície), e a superfície reduz como acima.
- Com `prefers-reduced-motion`, tudo no ato, como hoje.

Vale para todos os caminhos que abrem e fecham o Histórico: o botão, a aba 👥 durante o arraste, o toque fora
do ampliado. As regras da 3ª rodada continuam: o que sai não recebe toque nem é alvo de soltura; trocar de modo
por girar a tela não repete a entrada; fechar por girar é no ato.

## 4. Aba 👥: a aba restaurada e a reabertura rápida

Os dois casos raros deixados na 3ª rodada são simples e entram agora:
- **Re-peek durante a volta da aba:** a volta para a aba de antes espera o fim da saída (~340 ms). Abrir de novo
  pela aba nesse tempo cancela a volta e guarda "Personagens" como a aba de antes. Correção: a volta pendente vale
  como a aba de antes (`tabBeforePeek` recebe a aba que ia voltar, não a atual).
- **Segunda abertura no mesmo arraste:** o temporizador da carência não é limpo antes de rearmar; o antigo encerra a
  carência nova antes da hora. Correção: limpar antes de rearmar.

## 5. Cartão do jogador "volta um pouco para cima" no fim da descida

Arrastado até recolher, o cartão desce, e perto do fim parece subir de novo antes de terminar. Causa: com o
cartão aberto o rodapé fica 10 px mais alto (`RAIL_RAISE`, o recorte do botão de enviar). No instante em que o
cartão recolhe, o rodapé volta a 56 px e o botão redondo some, enquanto o cartão ainda está descendo: aparecem
10 px a mais do cartão de uma vez.

**Correção:** o rodapé levantado, o recorte e o botão redondo ficam até o fim da descida do cartão (o template
sabe quando ela acaba, `card.shown`), e só então voltam à barra plana. Durante a descida o botão redondo não
envia. **Regra geral:** em tudo o que desliza por trás do rodapé (o cartão e a ficha), a altura visível acima do
rodapé só diminui ao fechar e só aumenta ao abrir: nada em volta muda de tamanho no meio do movimento. Conferir a
ficha (folha) com a mesma medida.

## Fica com quem implementa

O arranjo de CSS do Histórico por cima durante o movimento, a forma de medir o `Medal`, como a página fica
sabendo que o cartão ainda desce. **Verificação no navegador com os olhos, não só com números:** capturas no meio
do movimento (animação desacelerada ou pausada pelo DevTools Protocol) em cada modo do Histórico (coluna do tablet
em pé, coluna das colunas laterais, celular deitado 200/280/ampliado, abertura pela aba 👥), procurando qualquer
faixa vazia ou fundo à mostra; e a descida do cartão quadro a quadro (altura visível acima do rodapé).

## Emenda (revisão final, 2026-12-03)

A primeira versão do §3 deixava o mapa e **tudo o que flutua sobre ele** com o tamanho antigo até o fim da abertura.
O mapa não se mexe, mas a pílula do relógio, as dicas, "Arrumar/Enquadrar" e, no tablet em pé, o cartão do jogador
pulavam para o lugar novo **depois** de o Histórico parar, num segundo tempo. Além disso, por cima do mapa (z 60)
o Histórico passava na frente da ficha e da cabeça do painel, que ficam na frente dele quando parado.

**Abrir (revisado):** a coluna ocupa o lugar **no clique**, como antes da 3ª rodada: o palco encolhe e tudo o que
flutua nele vai para o lugar final já ali. Só o **canvas do mapa** não encolhe ainda: durante a entrada ele se
estende por baixo da célula do Histórico (o palco deixa vazar para a direita só nesse tempo), então a célula mostra
o mapa, nunca o fundo marrom, e o Histórico desliza por cima dele na própria célula, na camada de sempre (a ficha e a
cabeça continuam na frente). No fim da entrada o canvas encolhe para o palco, escondido sob o Histórico parado: um
redimensionamento só. **Fechar:** como já está (a célula se solta no clique, o palco e o canvas crescem por baixo do
Histórico, que sai deslizando por cima), mas numa camada abaixo da ficha (53), para ela não ficar atrás dele no
meio da saída.
