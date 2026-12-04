# Ajustes do front — rodada de 2026-12-01 (design curto)

Pedido do dono, depois do merge da F2 (#121). Correções e ajustes de uso; nada muda no back.

## 1. Cartão da ação (jogador, empilhado)

- **Abrir e fechar com movimento:** o cartão sobe de trás do rodapé até a altura inicial ao abrir e desce
  até sumir ao fechar, por qualquer caminho de fechar (Ação, enviar, Mover, toque fora da grade, Ficha,
  Histórico-gaveta). Hoje ele aparece e some num quadro. A ficha (folha) usa o mesmo hook e ganha o
  mesmo movimento. Como a altura visível É o `scrollTop` da zona, o movimento é a rolagem animada dela:
  o que já acompanha a altura (dicas e botões de canto, `--panel-cover`) sobe e desce junto. Fechar
  só desmonta depois de descer. Respeitar `prefers-reduced-motion` (sem animação). O dono pediu
  **capricho** no movimento: curva de desaceleração de folha nativa (rápida no começo, assentando no
  fim), sem tranco no primeiro quadro, sem piscar a sombra/círculo, e um gesto da pessoa no meio da
  animação (dedo, roda) a interrompe e assume dali.
- **Tocar numa casa com o cartão aberto escolhe a casa** (ex.: trocar o destino do Mover num toque só),
  como já acontece ao tocar em outra peça. Sai o recolher de `handleSlotTap`. **Tocar fora da grade
  continua recolhendo** (`useCardDismiss`): é o jeito de fechar pelo mapa (decisão minha, o dono pode
  rever). A seção "O que recolhe o cartão" de `docs/dev/match/painel-de-acao.md` é atualizada.
- **Avatares da fila de alvos maiores e proporcionais:** mínimo 48 px, crescendo na mesma proporção do
  círculo (`calc(var(--head-circle) * 48 / 104)`, de 48 a ~68 px). A ordem esquerda/direita **não muda
  agora**: o dono vê com o designer (critério atual: marcados antes do que está no círculo à esquerda,
  depois à direita).

## 2. Login e cadastro (`SignPagesTemplate`)

- Margem da página no celular (≤ 480 px): **24 px** (meio termo entre 16 e os 30 do tablet).
- Posição vertical: o meio termo entre "só a caixa centralizada" (hoje) e "logo + caixa centralizados"
  (antes): a caixa desce metade da diferença entre os dois.
- **Fundo nunca cinza:** sai o `max-height` que corta o fundo quando a página rola.
- **Celular deitado (pouca altura): logo ao lado da caixa**, sem rolagem no login. O navegador não trava
  a orientação de uma página só (só em tela cheia, e para o app inteiro, mesa incluída), então a saída
  é de layout. O cadastro tem mais campos: se não couber nem assim, rola sem o fundo cinza. A logo pode
  encolher para caber.
- Medir no aparelho do dono (Moto Edge 50 Neo deitado) e no tablet; o tablet (≥ 600 px de altura
  deitado) não muda.

## 3. Ficha: os dois botões flutuantes não se mexem ao abrir as regras

`SheetBottomActions` prende o grupo fixo às bordas da coluna medindo só no `resize` da janela; abrir o
painel de regras encaixado estreita a coluna sem disparar a medida. Corrigir para os botões ficarem no
mesmo lugar (confirmar no navegador quais são os dois e qual é o "mesmo lugar" esperado antes de mexer).

## 4. Mestre: NPC fora do mapa

- **Bug:** arrastar o card de um NPC "Fora do mapa" (aba Personagens) até o mapa não funciona. Achar a
  causa no navegador antes de corrigir.
- **Adicionar à partida vira cards:** o seletor dá lugar a um botão "Adicionar à partida" que, aberto,
  mostra os NPCs da campanha que ainda não estão na partida como cards (o mesmo card da lista de
  Personagens). O mestre arrasta o card **para o mapa** (põe a peça; o servidor já inscreve o NPC ao
  pôr) ou **para a lista de Personagens** (só adiciona à partida, `add_npc`, fica "Fora do mapa").

## 5. Mestre: faixa marrom no pé do Histórico/Personagens

No tablet em pé, com alguém no círculo do painel do mestre, a coluna do Histórico ganha um
`padding-bottom` da altura da cabeça (`AsideSurface` `$headOut`), uma faixa marrom que esconde o fim da
lista. Foi deliberado na F2 (a cabeça passaria por cima do pé da coluna), mas o dono não quer a faixa:
sai. **O espaço vai para o fim das listas** (Histórico e Personagens), dentro do que rola: a coluna mostra
conteúdo até o fim da tela, e quem quiser ver o que a cabeça cobre rola até lá (dono: "basta o usuário
rolar"). A cabeça cobrir algo enquanto a lista não chegou ao fim é aceito.

## Abordagens consideradas

- Animação do cartão por `transform` na zona em vez da rolagem: descartada, porque a altura, a cobertura
  do mapa e as dicas já seguem o `scrollTop`; com `transform` elas pulariam no começo/fim.
- Travar a orientação nas telas de login: impossível por página no navegador; layout deitado no lugar.

## Fica com quem implementa

Duração e curva da animação (curta, ~250 ms); a medida exata de "pouca altura" no login deitado; a
divisão em commits. Verificação no navegador obrigatória para tudo (Pixi e layout não têm teste).
Um PR no React; nada no back.
