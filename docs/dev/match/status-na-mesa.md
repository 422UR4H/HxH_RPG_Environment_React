# Status na mesa (F3, só leitura)

Os efeitos de status aparecem para ler em três lugares: a peça no mapa, o painel de ação e a lista de
Personagens. Aplicar, editar e tirar é a F4 e já existe (`status-aplicar.md`);
avisos, luz, cadeado, bloqueio e status no histórico são a F5 e também já existem (`status-destaque.md`).
Regras e decisões: `docs/superpowers/specs/2026-11-29-status-effects-front-f3-notas.md`. Contrato do fio:
`System_X_System/docs/dev/api/match-status-effects.md`. Código: `src/features/match/status/`.

## De onde vêm

- **Fio → reducer:** `status_effects_updated` leva a lista de **um** personagem e **substitui** a entrada dele em
  `state.statusEffects` (`Record<characterId, StatusEffect[]>`, `combatReducer`). Lista vazia apaga a entrada.
  O Go pode mandar `null` no lugar de `[]`; `normalizeWire` converte.
- **Reconexão:** `match_full_state.statusEffects` troca o mapa **inteiro**. Personagem ausente = sem status.
- **Mensagem nova de combate tem de entrar em `COMBAT_TYPES`** (`hooks/useMatchWs.ts`). Sem isso ela nunca chega
  ao reducer, e a tela fica muda sem erro nenhum (bug real da F3, achado no navegador).
- Lista vazia é sempre a constante `NO_STATUS_EFFECTS` (nunca `[]` novo no render): as props dos memos ficam estáveis.

## O catálogo (`statusCatalog.ts`)

Uma tabela por `kind`: família, nome, ícone (`react-icons/gi`). A ordem das chaves é a ordem do diagrama.

- **Nome:** como no contrato §3. Sentido e Debilitado têm nome composto ("Visão anulada", "Audição prejudicada",
  "Corpo debilitado"); Visão e Audição concordam no feminino.
- **Cor** (`statusColor`, tokens `statusEffect*`, todos apontando para tons que já estavam na `palette`):
  uma por família. **Debilitado usa a cor da aptidão** (`statusEffectWeakened{Physical,Mental,Spiritual}`) em todo
  lugar, por isso a família "testes" não tem token. **Guarda (Caído, No ar, Guarda aberta) é `gold400`**
  (`statusEffectGuard`). Morto é `statusEffectDead` (o vermelho do selo "Morto" do card). `statusEffectPublic`
  (verde) é só o rótulo "público" da caixa do mestre.
- **Número** (`statusNumber`): `points` (Paralisado, Atônito, Atordoado), `hpPerRound` (Sangrando, Queimando,
  Congelando, Envenenado), `penalty` (Lento; Sentido e Debilitado só quando > 0). Os outros não têm número.
  Quem vê o status vê o número: o front não separa os dois.
- **Ordem** (`sortStatuses`): famílias do diagrama; Morto sempre primeiro; estável para o resto.
- `deadCharacterIds(map, seenIds?)`: quem está morto, para escurecer a peça. Devolve um `Set` constante quando não
  há mortos (a camada Pixi, memo, não redesenha). Com `seenIds` (jogador), quem saiu da vista não conta.

## Quem vê o quê

**O servidor já projeta a lista para cada destinatário.** O front não filtra status e não conta o que não recebeu.

- **Mestre:** vê todos e todos os status. O que a mesa não vê (`public: false`) fica **apagado** (etiqueta, ícone da
  faixa e linha da caixa). A caixa diz quem vê (`whoSeesLabel`): "público", "só o mestre", "mestre e dono",
  "mestre, dono e Killua". Os nomes vêm dos `participants` (`playerNameFromParticipants`: o
  apelido do **primeiro personagem** do jogador na partida, na ordem dos participantes); sem personagem, "um jogador"
  (`anonymousPlayerName` devolve o mesmo texto e é o equivalente do jogador, que nunca vê "quem vê").
- **Jogador:** vê os próprios personagens (`myActorIds`) mais os que o servidor manda em `bars.characters`. Esse
  conjunto é o `seenIds` da `GamePlayerPage`; o `visibleRoster` monta a lista de Personagens com ele. Quem sai da
  vista **sai da lista e não ganha faixa**, mesmo que o reducer ainda guarde a última lista recebida; ao voltar,
  volta com os status atuais. Sem tabuleiro vale igual (há o Escondido).
- **Morto:** o card (escurecido, selo "Morto") e a peça escurecida dependem do status **recebido por aquele
  leitor**, nunca do `deadAt` da ficha. Quem não recebeu o Morto não o vê em lugar nenhum.

## Os três lugares

### 1. A peça no mapa (camada HTML ancorada)

Mora em `PieceAnchoredLayer`/`MapPieceOverlay`, não no Pixi. `usePieceStackItems` gera **um item por casa**; o
`node` é uma função do raio da peça na tela (`node(radius)`), de onde saem o modo bolinha e as medidas das barras.
A pilha (`PieceStack`), de baixo para cima: **faixa → barras de Vida/Stamina → balão da ação**. Andar vazio não existe.

- **Casa com várias peças** (`cellGroups`): só a faixa e as barras da peça de **cima** (a mesma regra do
  `stackOffsets`, com a `topPieceId` por último). O "×N" que o mapa já desenha avisa que há outras. Os status das
  outras somam no "+N"; se a de cima não tem status, a faixa mostra só o "+N". Peça de baixo com balão ganha um item
  próprio, só com o balão.
- **Faixa** (`PieceStatusStrip`): até **4 ícones** (`STRIP_MAX_ICONS`), cada um na cor da família, com o número em
  selo. Passou disso, o 4º lugar vira **"+N"**. Tamanho: mínimo de 20 px (`STRIP_ICON_SIZE`) e, de perto, 20% da peça (`statusStripLayout(radius)`: `chip = max(20, round(0,2 × 1,8 × radius))`); com 4 itens a faixa fica da largura das barras. A escala (`chip / 20`) vai por variável CSS inline `--s` no botão, e toda medida em px da faixa é `calc(<n>px * var(--s))` (bordas de 1px e sombra ficam fixas).
- **Modo bolinha:** com `2 * radius < chip` (o `chip` de `statusStripLayout`, na prática 20 px) (mapa muito afastado) a faixa vira uma bolinha com o total.
- **Morto:** a faixa mostra a **caveira** (também no modo bolinha) e, se houver outras peças na casa, o "+N" ao lado
  (N = status das outras peças; os do morto ficam de fora). Os status do morto ficam guardados e aparecem na caixa.
- **Caixa** (`PieceStatusBox`): cresce do centro da faixa, por cima das barras e da peça. Um grupo por personagem da
  casa, o de cima primeiro (o nome do personagem só aparece com mais de um grupo). Cada linha: ícone, nome, apelido,
  número e, no mestre, "quem vê". A casa em `raised` sobe um nível de `z-index` na camada para a caixa passar por cima
  das peças vizinhas.
- **Como fecha** (`useStatusBoxOpen`): um toque fora (ouvido em captura na `window`), Escape, girar a roda/trackpad (o zoom do mapa move as peças e não dispara `pointerdown`), ou tocar em outra faixa
  (fecha esta e abre aquela). Tocar **dentro** não fecha. A chave é a peça de cima da casa; se ela muda ou sai da
  casa, `usePieceStackItems` fecha a caixa.
- **O toque na faixa nunca chega ao mapa:** o embrulho (`StripWrap`, marcado com `data-status-anchor`) dá
  `stopPropagation` no `pointerdown`. Sem isso o toque selecionaria a peça de baixo, marcaria alvo, começaria pan e
  recolheria o cartão do jogador (`useCardDismiss` ouve na `window`). O resto da pilha (barras, balão) deixa o toque passar.
- **Barras** (`PieceVitalBars` + `pieceVitals` em `useFocusVitals`): a mesma regra do painel da F2. O jogador vê as
  dos próprios personagens (os outros esperam o "revelar barras" do back); o mestre, as de todos. Vida ao vivo do WS,
  Stamina da ficha. Sem dado, sem barra (nunca vazia, nunca "?"). Usa o que a mesa já recebe, sem uma busca por peça.
  Medidas, em `vitalBarsLayout(radius)` (`vitalBarsLayout.ts`): largura 0,8 da casa (`1.6 * radius`); espessura 10 % do diâmetro da peça
  desenhada (`1.8 * radius`), mínimo 5 px; vão entre as barras proporcional (mínimo 2 px).

### 2. O painel de ação

`PanelStatusTags` no topo do miolo do `ActionPanelFrame` (primeiro filho do `Scroll`, acima dos saldos), no
`MasterActPanel` e no `PlayerActionPanel`. Mostra os status de quem está no círculo (`headStatuses` nas páginas), então
trocar de alvo troca as etiquetas. Cada `StatusTag` leva ícone, nome, número e " · apelido". As etiquetas quebram linha
e não ocupam a linha inteira. Lista vazia não ocupa espaço. Exceção: na escolha da casa da fuga (cartão encolhido do
jogador) a linha "Escapar…" continua **primeiro** (precisa caber nos 150 px) e `InlinePanelStatusTags` vem logo depois.

### 3. A lista de Personagens

`MatchCharactersSidebar` (o mestre entra por `MasterCharactersTab`): o card de sempre, com a faixa de etiquetas
(`StatusTagList`) presa embaixo. Com Morto, o card fica escurecido com o selo "Morto" (`isDead(lista)` do leitor).
Mestre: todos; jogador: `visibleRoster`.

## O escurecer no Pixi

As páginas passam `dimmedCharacterIds` (`deadCharacterIds` dentro de `useStableSet`) até o `PieceSprite`, que desenha por cima do
avatar (só ele) um véu `shade` com alpha 0,4 (escurece 40 %, sem filtro); o aro de gungi fica intacto e o relevo do avatar (sombra em cima, brilho embaixo) vai por cima do véu. A identidade do `Set` só muda quando o conteúdo muda.

## Desempenho

`PieceAnchoredLayer`, o painel e a lista são `memo`. O mapa de status vem do reducer por referência; `seenIds` e
`deadIds` passam por `useStableSet`/`useMemo`. O `onToggle` de cada faixa nasce no `useMemo` do
`usePieceStackItems`, fora do `node(radius)` (que a camada chama a cada quadro de pan/zoom), para não derrubar o
`memo` da faixa. Os testes "panel and aside isolation" das duas páginas cobrem: um status de **outro** personagem
(que não é o do círculo) não re-renderiza o painel (`ActionPanelFrame`) nem o mapa.

No mestre "agindo" por um NPC, a pilha e a camada ancorada usam as peças que o mapa desenha (`board.pieces`, o tabuleiro
pelos olhos da peça), não o tabuleiro inteiro: faixas e barras nunca flutuam sobre peça que o mapa não mostra.

## Limites conhecidos

- **Sem teste de Pixi:** o escurecer da peça e a camada ancorada sobre o mapa só têm o navegador como evidência.
- **O Morto só nasce pela regra de fechar turno do servidor** (não há aplicar à mão), então ver o caso na mesa
  depende de levar o personagem a 0 de vida e fechar o turno.
- **F4 entregue** (`status-aplicar.md`): o mestre aplica, edita e tira. Para o jogador nada mudou: tocar numa etiqueta
  não faz nada e a faixa só abre a caixa.
- **F5 entregue** (`status-destaque.md`): avisos, luz na borda, cadeado, bloqueio parcial, status no histórico e
  Revelar. A leitura (as três telas acima) não mudou; o nome de NPC no jogador agora vem do `npc_cards` e, sem card,
  é "Desconhecido" (no lugar do "?").
- **A caixa aberta mora em `usePieceStackItems`:** abrir ou fechar uma caixa re-renderiza o corpo da página (a
  lista de itens muda); os filhos `memo` ficam parados.
- Também fora: a pilha que se abre ao tocar, carregar personagens e barras dos outros para o jogador.
