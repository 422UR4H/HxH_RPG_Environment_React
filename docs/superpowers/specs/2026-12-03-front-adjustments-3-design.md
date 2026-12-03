# Ajustes do front — 3ª rodada (2026-12-03, design curto)

Revisão do dono sobre o PR #122 (`fix/front-adjustments-2026-12`), depois da 2ª rodada. Entra no mesmo
PR. Nada muda no back. Base: `2026-12-02-front-adjustments-2-design.md`.

## 1. Telas do céu: nuvens e barra branca

- **As nuvens passam por cima da barra de rolagem** (login, cadastro, home). Causa: a camada das nuvens
  (`RisingClouds`, `position: fixed; inset: 0`) cobre a janela inteira, e quem rola é o `#root`, cuja
  barra é só um pedaço do `#root` (não da janela): o fixo pinta por cima dela. As nuvens passam a ocupar
  só a área do conteúdo (sem a faixa da barra), sem mudar o movimento: continuam presas à janela ao rolar
  o cadastro, mesma velocidade e mesma disposição. Caminho sugerido: um invólucro `position: absolute;
  inset: 0; overflow: clip` no contêiner da página (que já tem `isolation`) com a camada `position:
  sticky; top: 0; height: 100dvh` dentro; o `overflow: clip` não cria rolagem, então o sticky segue o
  `#root`, e a largura é a do conteúdo, que não inclui a barra. Quem implementa pode escolher outro
  caminho com o mesmo resultado.
- **A barra branca parece maior que as outras.** Causa: todas as barras têm polegar de 12 px com um anel de
  2 px pintado na cor do trilho (o polegar visível tem 8 px). Na paleta `sky` o anel é transparente e o
  fundo do polegar pinta por baixo dele (`background-clip` padrão), então o polegar branco aparece com
  12 px. Correção no `webkitRules`: `background-clip: padding-box` no polegar, para todas as paletas. Nas
  de anel colorido nada muda (o anel cobre a mesma faixa); na `sky` o polegar visível passa a 8 px, como
  os outros. A `pill` (lista do PillSelect), que também tem anel transparente, ganha a mesma correção.

## 2. Faixa de avatares dos alvos: sem rolagem vertical

Com vários alvos, a caixa invisível dos avatares (`QueueSide` em `ActionHead.styles.ts`) rola na vertical
sem barra. Causa: `overflow-x: auto` sozinho faz o `overflow-y` valer `auto` também (o mesmo caso do BF2
na `CharacterBarsStrip`). Os avatares ficam **parados** na vertical, em qualquer tamanho de tela e com
qualquer número de alvos; quando não cabem, a faixa **desliza para o lado** (dedo, roda), sem barra
visível. Varrer `src/features/match` pelo mesmo par (`overflow-x: auto` sem `overflow-y` definido) em
faixas que não deveriam rolar na vertical, e corrigir onde houver.

## 3. Mesa (`/game`): abrir e fechar com movimento, como padrão

O dono gostou da aba 👥 deslizando para dentro e quer o mesmo **abrir e fechar com movimento** em tudo o
que abre e fecha na mesa, como **padrão** da página daqui em diante. Hoje só o cartão da ação e a ficha (a
folha, `useCardSheet`) e a entrada da aba têm movimento; o resto aparece e some num quadro.

**Movimento:** o elemento desliza da borda de onde vem, com a curva da folha. Abrir: 320 ms, desaceleração
cúbica (`cubic-bezier(0.33, 1, 0.68, 1)`). Fechar: 240 ms, aceleração cúbica (`cubic-bezier(0.32, 0, 0.67,
0)`). São os mesmos números de `SHEET_OPEN_MS`/`SHEET_CLOSE_MS` e das curvas de `sheetMotionAt`. Ficam
num lugar só (`src/styles/motion.ts`), que a folha também passa a usar para os números.
`prefers-reduced-motion`: sem movimento, abre e fecha no ato.

**Leve:** só `transform` e `opacity` (o compositor faz, sem refazer o layout a cada quadro), sem React a
cada quadro, sem redimensionar o mapa (Pixi) durante a animação. O elemento que fecha fica montado e no
layout até o fim da saída e então some (padrão do `EdgeDrawer`: `animationend` + `useClosingFallback`).
Enquanto sai, não recebe toque/clique.

**O que ganha movimento:**
- **Histórico (lateral direita), em todo modo:** gaveta do celular, por cima do mapa (`expanded`), coluna
  encaixada e a abertura pela aba 👥 durante o arraste. Desliza da borda direita; o véu, quando há,
  aparece e some junto (opacidade). A coluna encaixada ocupa o lugar no começo da abertura e o devolve no
  fim do fechamento: o mapa muda de tamanho uma vez, nunca durante o movimento, e as peças não se movem
  (regra da mesa). Trocar de modo com o Histórico aberto (largura 200/280, girar a tela) **não** repete a
  entrada; a alternância de largura continua no ato. O fechamento ao girar para em pé pode ser no ato.
- **A aba 👥:** além de entrar, **sai** deslizando para a direita ao fim do arraste.
- **Painel do mestre no empilhado** (em pé, abaixo das colunas): abrir/fechar pelo rodapé desliza de baixo,
  como a folha. Trocar de seção com o painel aberto não anima. O painel ocupa o lugar no começo e o
  devolve no fim, como a coluna.
- **Painel do relógio** (abre da pílula): desce um pouco da pílula e aparece (translate curto + opacidade);
  fecha no sentido contrário.
- **"Adicionar à partida":** a moldura com os cards abre e fecha com o `Collapse` (altura), o mesmo do card
  "N armas" de onde veio a seta.

**Fora desta rodada:** os diálogos centrais (confirmações, Nova cena, Encerrar partida). Não vêm de uma
borda; ficam como estão.

**Regra registrada:** `docs/dev/match/layout-da-mesa.md` ganha uma seção "Movimento": tudo o que abre e
fecha na mesa usa `motion.ts`, só `transform`/`opacity`, sai antes de desmontar e respeita o
`prefers-reduced-motion`.

## Abordagens consideradas

- Nuvens: medir a largura da barra com JS e recuar a camada fixa. Descartada: um ouvinte a mais, e o
  sticky resolve só com CSS.
- Movimento: animar `width`/`height` (a coluna crescendo). Descartada: refaz o layout e redimensiona o
  mapa a cada quadro, o oposto de leve, e move as peças.
- Movimento: `@starting-style`/`transition-behavior: allow-discrete`. Descartada: suporte recente; as
  animações por `keyframes` + saída montada já são o padrão do `EdgeDrawer`.

## Fica com quem implementa

O caminho exato das nuvens (desde que a barra fique livre e o movimento igual), o desenho do hook de
presença (montado durante a saída), o deslocamento curto do painel do relógio, a divisão em commits.
Verificação no navegador obrigatória (nuvens, barra, faixa de avatares, movimentos).
