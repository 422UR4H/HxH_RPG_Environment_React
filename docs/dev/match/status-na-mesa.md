# Efeitos e barras de status na mesa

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
- A etiqueta e a faixa da peça usam o mesmo número (`statusNumber`). Ele mostra os pontos para se recuperar
  ou a intensidade de Sangrando, Queimando e Envenenado. Em Sentido e Debilitado, se não houver pontos,
  a penalidade aparece com sinal, como em “Visão prejudicada −3”. A desvantagem fica fora da etiqueta.
- Preso mostra “· CD 25” na etiqueta e na caixa da peça só se o servidor enviar `difficulty.value`.
  A CD não entra na faixa de ícones.
- Congelando fica em Sobrevivência, junto de Asfixiando. Conforme o contrato atual, o padrão ainda é
  mestre e alvo. Em Todos (`public`) ou Escolher (`players`), o servidor ainda envia a terceiros
  incluídos a barra, a intensidade e os contadores do frio. O formulário omite a promessa de que
  os outros veem só o nome e a situação. Antes de incluir `freezing` em `PUBLIC_KINDS`, confirme
  no servidor o novo padrão e a projeção resumida para terceiros nos dois modos. Essa inclusão
  também habilita a orientação em `WhoSeesField`.
  A tela mostra os campos que o servidor mandar. Com
  `cold.bar` positivo, a etiqueta e a faixa mostram a barra. Com zero, o número some. Quem recebe só
  a situação vê “Congelando · no frio” ou “Congelando · se aquecendo”. A indicação de aquecimento
  aparece também ao lado da barra.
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
- `onlyYou: true` indica que só aquele jogador e o mestre veem o efeito, inclusive em outro personagem visível.
  O jogador vê a etiqueta e o ícone esmaecidos e a linha com o olho e “só você e o mestre”.
  A indicação vem do servidor e não depende da névoa momentânea. O jogador não recebe listas de leitores.
- **Morto:** o card (escurecido, selo "Morto") e a peça escurecida dependem do status **recebido por aquele
  leitor**, nunca do `deadAt` da ficha. Quem não recebeu o Morto não o vê em lugar nenhum.

## Os três lugares

### 1. A peça no mapa (camada HTML ancorada)

Mora em `PieceAnchoredLayer`/`MapPieceOverlay`, não no Pixi. `usePieceStackItems` gera **um item por casa**; o
`node` é uma função do raio da peça na tela (`node(radius)`), de onde saem o modo bolinha e as medidas das barras.
A pilha (`PieceStack`) mostra, de baixo para cima, a faixa, as barras disponíveis e o balão da ação.
Cada parte só ocupa espaço quando aparece.

- **Casa com várias peças** (`cellGroups`): só a faixa e as barras da peça de **cima** (a mesma regra do
  `stackOffsets`, com a `topPieceId` por último). O "×N" que o mapa já desenha avisa que há outras. Os status das
  outras somam no "+N"; se a de cima não tem status, a faixa mostra só o "+N". Peça de baixo com balão ganha um item
  próprio, só com o balão.
- **Faixa** (`PieceStatusStrip`). O raio da casa determina quantos ícones cabem, até quatro.
  Todas as faixas usam o mesmo limite no mesmo zoom. Quando sobrarem efeitos, o último espaço
  mostra “+N”. Se só couber um espaço com vários efeitos ou se a casa for menor que o ícone,
  aparece uma bolinha com o total. O ícone acompanha 20% do diâmetro da peça, com base de 20 px
  e redução adicional quando até um ícone com a moldura ultrapassaria a casa.
  Cada faixa fica acima da própria peça. Os balões desviam delas. Só os botões de reação que
  viram para cima na borda inferior do mapa podem deslocar uma faixa verticalmente.
- **Morto:** a faixa mostra a **caveira** (também no modo bolinha) e, se houver outras peças na casa, o "+N" ao lado
  (N = status das outras peças; os do morto ficam de fora). Os status do morto ficam guardados e aparecem na caixa.
- **Caixa** (`PieceStatusBox`). Tocar na faixa abre a caixa com os ajustes recolhidos. Tocar no
  conjunto de barras abre a mesma caixa com os ajustes já visíveis para o mestre, mesmo sem
  efeitos. O jogador só consulta. A caixa mostra as barras da peça superior e agrupa efeitos por
  personagem. Mostra o nome quando há mais de um grupo ou quando as barras são de uma peça e
  os únicos efeitos são de outra. O lápis e “＋ Aplicar status” abrem os formulários existentes.
  Só a pilha aberta fica acima do relógio e das dicas do mapa. A caixa acompanha a âncora
  quando a câmera reenquadra o mapa depois de uma mudança de tamanho.
- **Fechamento** (`useStatusBoxOpen`). Toque fora, Escape, zoom do mapa ou troca da peça superior.
  O contêiner `data-status-anchor` impede que o mapa selecione uma peça ao tocar na caixa, na faixa
  ou nas barras. A roda sobre a caixa não altera o zoom nem fecha a caixa. Se faltar altura, a caixa
  rola por dentro. No seletor a roda muda o valor.
- **Barras** (`PieceVitalBars`). O mestre recebe todas e o jogador apenas as de seus personagens.
  Vida e Stamina aparecem normalmente. Aura só aparece na peça e no popover quando a sala
  a envia após a liberação do Nen da Consciência. `pieceVitals` descarta o 0/0 de sessões antigas.
  Uma barra liberada com saldo zero e máximo positivo continua visível.
  A largura permanece em 80% da casa. A altura é 8% do diâmetro desenhado, com mínimo de 5 px.
  O vão entre as barras e até a faixa usa o mesmo cálculo, 40% da altura arredondados, mínimo de 2 px.
- **Anéis** (`pieceRings`). De dentro para fora ficam seleção, inspeção, alvo e turno. Só os ativos
  ocupam espaço. São concêntricos, encostados ao gungi e contidos na casa, inclusive no alvo próprio.

#### Ajustes pelo mestre

O `ResourceControls` usa uma linha de 26 px com nome, barra arredondada de 10 px e valor atual/máximo.
Para o mestre, a linha inteira funciona como botão. Tocar em outra barra troca o recurso no mesmo
editor. Tocar na selecionada recolhe os ajustes e mantém a caixa e os efeitos visíveis.
O `Collapse` anima a abertura e o fechamento em 280 ms e tira o editor recolhido da navegação por
teclado. O topo fica estável para o segundo toque sempre que houver espaço no mapa.
A divisória mantém as mesmas margens nos dois estados. O seletor segmentado e o `NumberStepper`
usam o tema neutro neste popover. A prévia mostra o resultado e a diferença, clareia ganhos em 45%
e escurece perdas em 35%. Um único recorte anima a prévia em 190 ms. Ao inverter o sentido,
inclusive ao digitar em Definir, a faixa anterior encolhe até o valor atual e a outra cresce
logo em seguida, sem pausa nem sobreposição. A aplicação leva 320 ms. Ambas as transições
respeitam a preferência por movimento reduzido.

`adjust_status_bar` envia o recurso, a operação, o valor, o atual visto pelo mestre e um `requestId`.
Retirar e Somar usam quantidades positivas. Definir aceita o intervalo da ficha, inclusive Vida
negativa quando permitida. Na mesma barra, as três operações lembram a última quantidade
escolhida pelo mestre. Cada operação limita o valor visível, a prévia e o envio. Se o mestre
escolher 30 em Retirar e só puder somar 1, Somar mostra e aplica 1. Ao trocar para Definir,
30 reaparece se estiver dentro dos limites. Editar a quantidade substitui a escolha anterior.
Trocar de barra reinicia a escolha. Para mudar a Vida de um Morto, o mestre precisa tirar o efeito.
O cliente espera a resposta antes de confirmar. Cada erro fica junto da respectiva ficha.
O botão não repete o envio enquanto aguarda ou mostra a confirmação anterior.

`match_full_state.vitals` substitui as barras da sessão e limpa pedidos antigos ao reconectar.
`character_vitals_updated` substitui as barras de um personagem. `character_hp_changed` preserva
Stamina, Aura e o mínimo de Vida. Na ausência de Vida ou Stamina ao vivo, `pieceVitals` consulta
o dado privado já recebido. A lista, a ficha e o painel usam a mesma atualização de Vida e Stamina.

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
- O servidor aplica **Morto**. Isso pode acontecer ao fechar o turno, quando uma cobrança de status leva a Vida
  abaixo do mínimo ou quando o personagem morre de frio. O mestre não aplica Morto à mão.
- **F4 entregue** (`status-aplicar.md`): o mestre aplica, edita e tira. Para o jogador nada mudou: tocar numa etiqueta
  não faz nada e a faixa só abre a caixa.
- **F5 entregue** (`status-destaque.md`): avisos, luz na borda, cadeado, bloqueio parcial, status no histórico e
  Revelar. A leitura (as três telas acima) não mudou; o nome de NPC no jogador agora vem do `npc_cards` e, sem card,
  é "Desconhecido" (no lugar do "?").
- **A caixa aberta mora em `usePieceStackItems`:** abrir ou fechar uma caixa re-renderiza o corpo da página (a
  lista de itens muda); os filhos `memo` ficam parados.
- Também fora: a pilha que se abre ao tocar, carregar personagens e barras dos outros para o jogador.
