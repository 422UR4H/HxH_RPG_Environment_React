# Ajustes do front — 2ª rodada (2026-12-02, design curto)

Revisão do dono sobre o PR #122 (`fix/front-adjustments-2026-12`). Entra no mesmo PR, como commits a
mais. Nada muda no back. Base: `2026-12-01-front-adjustments-design.md`.

## 1. Login e cadastro: espaço interno da caixa branca

"Margem" era o **padding do cartão** (dos campos às bordas), não a margem da página.
- **Computador (> 580 px):** hoje os campos têm 429 px num cartão de 535 (≈ 53 px de cada lado). Os campos
  passam a ocupar a coluna interna, com **36 px** em cima e dos lados (campos ≈ 463 px); embaixo fica 30.
- **Celular em pé (≤ 480):** padding de cima de 20 para **28 px** (lados 20, embaixo 24 ficam).
- **Celular deitado (`landscape` e altura ≤ 520):** padding de cima de 12 para **22 px**; os outros ficam. Para
  o login continuar sem rolar a 907×303 e 950×303, aperte primeiro o gap entre campos, depois a altura de
  campos/botão (dono autorizou).

## 2. Barra de rolagem branca no céu

Login, cadastro e home (`HomePage`, fundo `signBg`): o polegar da barra da página vira **branco**, com
trilho transparente. Paleta nova em `scrollbar.ts` só com tokens que já existem (sem cor nova). A página
rola no `html`/`#root`, então a paleta vale para eles enquanto essas páginas estão montadas (estilo global
montado pela página), sem vazar para as outras.

## 3. Ficha: as regras encostam na ficha

Com o painel de regras encaixado, a ficha (máx. 940) hoje fica centrada no espaço que sobra, e aparece
cinza entre ela e o painel. Encaixado, a ficha **encosta no painel** (margem direita 0); o cinza que sobrar
em tela grande fica todo à esquerda. Os botões flutuantes (Gerenciar/Procurar) seguem a coluna, como já fazem.

## 4. Mestre: uma lista de personagens só

O item **Personagens sai da navegação do mestre** em todo layout (era `Fila · Ficha · Agir · Personagens ·
Partida` sem fila fixa). A lista mora só na lateral (aba Personagens do Histórico), alcançável pelo botão
Histórico em todo tamanho. A duplicação veio do doc do PO da F1 (§4.3), que pôs "Personagens" no rodapé e
manteve a aba "como hoje"; ninguém reconciliou. Some também o alvo de soltura da seção do painel
(`panelListRef`).

## 5. "Adicionar à partida": a lista sai do botão

Padrão do site: o card "N armas" das Proficiências (`JointProficiencyCard`): seta logo depois do rótulo,
que gira ao abrir. O botão ganha essa seta; **aberto, o botão é o topo de uma moldura** que envolve a dica e
os cards (borda e fundo dos tokens das colunas marrons), para ler como "a lista saiu daqui". Fechado, só o
botão com a seta.

## 6. Histórico ao girar a tela

Quando o Histórico **passa a ser gaveta** (`asideIsDrawer` de falso para verdadeiro: girou para em pé no
celular) e estava aberto, ele **fecha**. Gaveta aberta → girou para deitado: segue como hoje (vira coluna
aberta).

## 7. Arrastar sem perder a lista: a aba da gaveta

Durante **qualquer arraste** do mestre (card "Fora do mapa", card de "Adicionar à partida", peça no Arrumar)
em que a lista de Personagens não está na tela (Histórico fechado, gaveta recolhida), aparece uma **aba
estreita na borda direita do palco** (ícone 👥, altura de toque ≥ 48). Regras:
- O arraste que começa dentro da gaveta **recolhe a gaveta para a aba** (hoje ela fecha inteira).
- Passar o dedo/mouse sobre a aba por ~250 ms **abre o Histórico na aba Personagens**. Com o Histórico já
  aberto na aba Histórico, parar sobre ele ~250 ms troca para Personagens.
- Sair de cima do Histórico aberto por essa via, de volta ao mapa, **recolhe para a aba** de novo.
- **Soltar sobre a aba ou sobre a lista = soltar na lista** (card de candidato: `add_npc`; peça: tirar do
  mapa com a confirmação de hoje; card "Fora do mapa": nada).
- Ao fim do arraste a aba some; o Histórico fica aberto se a soltura foi dentro dele, fechado se não.
- Onde o Histórico é coluna encaixada à mostra com a aba Personagens, nada muda.
- A trava de 400 ms contra toque duplo fica como está.

## 8. Arrastar card por toque (bug do tablet/celular)

Sintoma (dono, Tab S9, site online, lista da aba Personagens do Histórico): o mouse funciona; no toque não
aparece a peça fantasma nem a casa destacada. Causas prováveis vistas no código (confirmar com toque real
via CDP `Input.dispatchTouchEvent` antes de corrigir):
1. **Captura implícita do toque:** no toque o Chrome prende o ponteiro ao elemento tocado (o card), então
   `pointermove`/`pointerup` nunca chegam ao canvas do Pixi: sem casa destacada, sem soltura no mapa. Soltar
   a captura (`releasePointerCapture`) no início do gesto.
2. **Ouvinte "não role" tarde demais:** o `touchmove` não passivo é ligado no `document` só depois do segurar;
   o Chrome decide no toque inicial se o gesto pode virar rolagem e manda os `touchmove` como não canceláveis
   → a lista rola e o gesto é cancelado (`pointercancel`). O ouvinte não passivo passa a existir no próprio
   card desde a montagem e só chama `preventDefault` com o arraste começado.

Além disso, **puxar o card para o lado começa o arraste na hora** (sem esperar o segurar): movimento além da
tolerância com |dx| > |dy| começa; vertical continua sendo rolar a lista. O card ganha `touch-action: pan-y`.
Segurar 450 ms parado continua valendo. Vale para todo `DraggableCard` (Fora do mapa e candidatos).

## 9. Celular deitado: colunas do mestre

O dono não gostou da coluna dividida (Agir em cima, fila embaixo) no celular dele (Moto Edge 50 Neo,
907×427 em tela cheia, 907×303 no navegador): pequena demais. Fica:
- **Dividir só com altura ≥ 500** (`LANDSCAPE_SPLIT_MIN_HEIGHT` 400 → 500). Tablet deitado (> 540) não muda.
- **Duas colunas compactas** (experimento do dono) no celular deitado abaixo de 500 de altura, de **872** a
  1151 px de largura: fila **200** + painel **280** (Agir, Ficha, Partida), lado a lado, a fila sempre à
  mostra. 872 = navegação 72 + 200 + 280 + mapa mínimo 320. Navegação: `Agir · Ficha · Partida`.
- Nesse modo o Histórico **só abre por cima do mapa** (280, o modo `expanded` de hoje, tocar fora fecha),
  sem coluna encaixada e sem o botão de largura: encaixado, o mapa ficaria abaixo do mínimo.
- A partir de 1152 continua o duas-colunas de hoje (240 + 320). Abaixo de 872, uma seção por vez, como hoje.
- A ficha do mestre continua tomando o lugar da coluna (alarga a coluna, como no duas-colunas de hoje).

## Abordagens consideradas

- Aba da gaveta: alternativa "deixar uma fatia da gaveta aberta (≈ 60 px) com a lista visível" — descartada,
  a fatia não mostra card legível e cobre o mapa. A aba estreita só abre quando o dedo pede.
- Toque: alternativa "alça de arrastar em cada card" — descartada, o card inteiro já é a alça no mouse; puxar
  para o lado dá o mesmo sem peça nova.
- Celular deitado: alternativa "só subir o limite da divisão" — sozinha deixaria a fila escondida numa aba; o
  dono quer a fila sempre à mostra.

## Fica com quem implementa

Duração da animação da aba e o desenho dela (respeitando os tokens e a regra de botões só de ícone); o
`dwell` exato (~250 ms); as medidas finas da moldura do "Adicionar à partida"; a divisão em commits.
Verificação no navegador obrigatória (Pixi e layout sem teste), incluindo toque real via CDP.
