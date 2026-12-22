# Fechamento da Fase 6 do combate — o que mudou no front

> Spec: `docs/superpowers/specs/2026-09-27-front-combat-phase-6-closure-design.md`.
> Plano: `docs/superpowers/plans/2026-09-27-front-combat-phase-6-closure.md`.
> Ledger (linhas `Ruling:`): `.superpowers/sdd/2026-09-27-front-combat-phase-6-closure/progress.md` (local, não versionado; as rulings que valem estão descritas aqui).
> Contrato: `System_X_System/docs/dev/api/match-combat-ws.md`, `match-history.md`, `match-maps.md`
> (PR #82 do back).

Este documento vem **depois** de `combate-fase-6.md`. Onde os dois discordam, vale este; as
seções que ficaram velhas lá apontam para cá.

## O que cada item entregou

| Item | O que o usuário vê |
|---|---|
| F1 | A fila do mestre tem "Detalhes" por linha: alvos, arma, movimento e destino, perícias, as duas velocidades com os dados, a chave da ordem geral e o que a ação cobra. |
| F2 | O mestre age por qualquer NPC da partida; um NPC que está no mapa e não é participante entra por "Adicionar à partida" (botão que abre os NPCs da campanha como cards arrastáveis) (`add_npc`). `npc_already_in_match` não é erro para o usuário. |
| F3 | Tocar num card de Personagens abre a ficha **no painel**, que alarga só para ela. Não navega. |
| F4 | O Histórico vem do REST (`GET /matches/{id}/history`): turnos, cenas, regime, fim de round e master actions, com o ao vivo por cima até o REST cobrir. |
| F5 | Os cards de Personagens usam o dado público da ficha (avatar, capa, etiqueta de NPC). |
| F6 | A faixa de barras por personagem, no topo do mapa: saldo, velocidades que agiram, média e preço (no Disputado). *Revisto em 2026-11: por destinatário (o mestre vê também pendentes, adiadas e preço provisório), escondida no Livre, uma média por barra — ver `combate-polimento-mesa.md`, "Barras ao vivo, por destinatário".* |
| F7 | O card "em andamento" da Fila mostra o cálculo do turno aberto e, com I1, a declaração da ação. |
| F8 | "Nova cena" (categoria + descrição), bloqueada com turno aberto. |
| F10 | A lista de declaradas segue o servidor: o que ele não tem sai **com aviso** e o rascunho volta. |
| F11 | Selecionar uma peça não troca a aba da direita. |
| F12 | O mestre arrasta, põe e tira peças diretamente no modo Arrumar. |
| F13 | O tabuleiro (peças, paredes, fog) é do servidor, para os dois papéis. |
| F14 | O mestre escolhe onde cai a peça cujo escape falhou. |
| F15 | Uma partida pode começar do tabuleiro final de outra. |
| F16 | Iniciar a partida não grava mais no mapa da campanha. |

As decisões que valem estão nas seções abaixo (o porquê de cada uma: spec §10 e os rulings do
ledger).

## O WS avisa, o REST busca

Mensagens que dizem "o dado de referência mudou" viram **invalidação de query**, não estado
no reducer. O reducer não guarda cópia de histórico, participante nem ficha.

| Mensagem | O que rebusca |
|---|---|
| `turn_closed`, `scene_changed`, `round_mode_changed`, `round_closed` | histórico (`HISTORY_TYPES` em `useMatchCombat`) |
| `master_action_enqueued` | histórico |
| `map_full_state` com nova `mapRevision` | histórico da chegada ao mapa |
| `piece_moved`, `piece_removed`, `wall_state_changed`, `wall_revealed` **sem turno aberto** | histórico (`onBoardChange` em `useGameTable`) |
| `npc_added` | participantes |
| `match_full_state` (toda conexão e reconexão) | participantes, histórico e a ficha aberta; zera o HP ao vivo |

**Por que o tabuleiro entre turnos rebusca.** Peça e parede mexidas entre turnos são master
actions já gravadas, e o jogador não recebe `master_action_enqueued` de peça (nem ninguém
recebe o de parede). O tabuleiro é o único aviso. Com turno aberto nada é gravado até o
fechamento, e o `turn_closed` já rebusca.

**Por que não vira uma enxurrada de GETs.** `invalidateQueries` cancela o fetch que já estava
em voo (`cancelRefetch`), e só uma requisição por chave fica de pé. Três mensagens no mesmo
tick viram um GET só.

## O Histórico: REST por baixo, ao vivo por cima

`historyRows` (`src/features/match/combat/historyRows.ts`) junta as linhas do REST com os
eventos ao vivo. Uma linha ao vivo de um tipo que o REST cobre sai quando
**`fetchStartedAt >= receivedAt`**: o fetch começou depois de a mensagem chegar.

É exato porque:

- o servidor grava **antes** de emitir, então um fetch que começou depois da mensagem já
  enxerga o que ela anunciou;
- o refetch roda no mesmo stack síncrono que carimbou o `receivedAt` (dispatch →
  `invalidateQueries` → `queryFn`), quase sempre no mesmo milissegundo. Por isso é `>=` e
  não `>` (Ruling 5: com `>` o turno fechado saía duplicado);
- um fetch que já estava em voo é cancelado pela invalidação, e os dados dele nunca aparecem.

Os dois relógios não se misturam. A ordenação usa a hora do **servidor** (o `timestamp` do
envelope, no `at`); o corte usa a hora **local** dos dois lados (`fetchStartedAt` e
`receivedAt`).

As linhas do REST são de cena, turno, troca de regime, fim de round e master action. As ao
vivo são as que o REST ainda não cobre (o turno aberto, o HP que chegou antes do
`turn_closed` e o que chegou depois do último fetch). Se o GET falha depois da nova tentativa,
a aba avisa "Não foi possível carregar o histórico." por cima das linhas ao vivo.

## Reconciliação das declaradas (F10)

Uma declarada é conhecida pelo servidor se e só se está na fila ou é a ação do `openTurn`
(regra B12 do contrato). A fila é `ownQueue` para o jogador e `queue` para o mestre, que
declara pelos NPCs (Ruling 13). A página escolhe qual via `declaredSource`.

A troca de mapa preserva a fila. Ao mudar `mapRevision`, o cliente apaga as coordenadas
antigas, inclusive as dos NPCs do mestre. O servidor envia `pending_moves` ao mestre e a cada
dono com os próprios trechos, já projetados na grade vigente. O reducer os aplica por `actionId`
sem recriar a ação. Se faltar `position`, o fantasma some até a peça voltar a ter um destino.
A categoria, a barra cobrada e a cascata de cancelamento continuam válidas sem coordenadas.
Uma nova declaração usa a ponta atualizada da cadeia.

Na reconexão, `reconcileMoves` usa as coordenadas da fila do servidor. O jogador recupera
os movimentos da própria fila mesmo em outro navegador. O mestre vê todas as ações em `queue`,
mas só as ações que declarou neste navegador entram em `declared`.

Uma declarada que sumiu da fila pode ter sido **perdida** (o servidor reiniciou) ou **fechada
enquanto eu estava fora**. As duas parecem iguais no `match_full_state`. Por isso ela vira
*candidata*, e só é dada como perdida depois de um fetch do histórico que começou depois
daquele `match_full_state`. Se a ação (ou a reação) estiver no histórico, a candidata some em
silêncio; se não estiver, sai com aviso e o rascunho volta, mas só se o rascunho daquele ator
estiver vazio (Ruling 12, I7).

**Duas limitações conhecidas:**

1. As candidatas vivem só em memória. Recarregar a página durante a janela de decisão perde o
   aviso e o rascunho que voltaria.
2. Se o fetch do histórico depois da reconexão falha, as candidatas ficam sem decisão até um
   fetch seguinte dar certo.

## Os três modos do tabuleiro do mestre

`BoardMode` em `GameMasterPage`: `play` (o normal), `arrange` (Arrumar, F12) e `fallPick`
(escolher onde cai, F14).

- **Exclusivos.** Entrar em um sai do outro. Sair de um é sair de todos (`exitBoardMode`
  limpa as confirmações pendentes, a peça escolhida, o chip armado e a fuga escolhida).
  Entrar em qualquer um solta o ator e a inspeção.
- **Arrumar ocupa o painel** no lugar da Fila. Por isso não há como escolher onde cai
  enquanto se arruma: o botão "Escolher onde cai" mora no card em andamento da Fila.
- **Saídas.** Esc sai do modo, menos quando é de outra coisa (outro diálogo aberto, ou um
  campo de texto com foco). Escolher uma aba do rail sai do Arrumar. Tocar num card de
  Personagens sai de qualquer modo, porque abre a ficha.
- **Reconexão.** Todo `match_full_state` derruba o pedido ainda não confirmado (a colocação pendente
  fora do Arrumar, o chip armado, o slot de queda): o tabuleiro que ele mirava pode já não ser o
  do servidor. O **modo** continua. O `fallPick` sobrevive enquanto a reação de escape ainda
  está no cálculo do snapshot; se ela sumir (o turno fechou), o modo cai sozinho.
- **Soltura sobre os controles.** O placer do Pixi trata como "pôr" qualquer `pointerup`
  dentro da caixa do canvas, inclusive um toque no Enquadrar, na barra geral ou num aviso,
  que flutuam por cima dele. Com o chip armado, um ouvinte de captura anota se a soltura caiu
  no mapa mesmo, e uma que não caiu é descartada. Isso tudo sem mexer na zona Pixi.

### F12 — Arrumar

O mestre ativa o modo pelo botão **Arrumar** ou ao concluir uma [troca de mapa](troca-de-mapa.md).
Com a lateral aberta ou o tabuleiro vazio, a mesa mostra a aba **Personagens**.
Arrastar, pôr e tirar enviam `enqueue_master_action` sem confirmação. O tabuleiro muda
quando recebe a resposta do servidor. Pôr o personagem de um jogador que não participa
é recusado pelo servidor (`not_participant`, "Esse personagem não está na partida.").

### Arrastar para pôr e para tirar (card ↔ mapa)

- **Card → mapa (em qualquer modo, só o mestre).** Na aba Personagens, quem participa, não saiu
  e não tem peça ganha o selo "Fora do mapa" e o card vira arrastável. Com mouse/caneta, andar
  mais que `TAP_TOLERANCE_PX` começa o arraste; um clique sem andar continua abrindo a ficha, e
  o clique que segue um arraste é engolido. No toque, começa depois de segurar `HOLD_MS` sem
  andar **ou na hora, puxando o card para o lado** (passou da tolerância com |dx| > |dy|);
  para cima/baixo é rolar a lista (`touch-action: pan-y` no wrapper). O `pointerdown` de toque
  solta a captura implícita do navegador (senão `pointermove`/`pointerup` não chegam ao canvas
  do mapa). Um `touchmove` não passivo vive no wrapper desde a montagem e só previne com o
  arraste começado (um ouvinte ligado só depois do segurar chega tarde: o Chrome já mandou os
  `touchmove` não canceláveis e a lista rola); o do `document` segue como rede de segurança
  se o card desmontar no meio do gesto. O menu de contexto do toque longo é suprimido. O gesto vive em
  `cardDragGesture.ts` (puro) + `useCardDragGesture.ts`. Ao começar, a gaveta fecha em tela
  estreita e o ghost (`usePointerGhost`) segue o ponteiro a partir de onde o arraste começou.
  Soltar sobre um controle por cima do mapa, fora do canvas ou numa casa ocupada descarta o
  pedido. O Arrumar envia direto. Fora dele, a página guarda o destino em `arrangePending` e abre "Pôr X em…?".
  Enquanto o card está na mão, nenhuma peça arrasta.
- **Peça → lista de Personagens (só no Arrumar).** Em jogo, mover peça é declarado ao servidor,
  então o arraste de peças continua exclusivo do Arrumar. Soltar uma peça fora do canvas,
  sobre a lista de Personagens, envia a remoção. A lista acende (`dropTarget.ts`, o mesmo
  realce do roster do lobby) enquanto a peça é arrastada. A [aba de soltura](layout-da-mesa.md) também aceita a peça.
- **Onde a soltura caiu = o elemento debaixo do ponto** (`releasedInside` em `GameMasterPage`,
  via `document.elementFromPoint`), nunca o `e.target`. No toque o navegador prende o ponteiro ao
  elemento do `pointerdown` (captura implícita): o `pointerup` de um card arrastado chega com
  target = o card mesmo com o dedo sobre o mapa, e o de uma peça chega com target = o canvas.
  Com `e.target`, os dois gestos funcionavam no mouse e morriam calados no tablet.
- **Limite conhecido:** fora do canvas a peça arrastada some (o Pixi não a desenha fora dele);
  o retorno visual até a lista é só o realce dela. O lobby tem um ghost para isso
  (`canvasDragGhostRef` do `useRosterDrag`), não ligado na mesa.

### I1 — a declaração no card em andamento

`turn_opened.action` e `match_full_state.openTurn.action` (B2, nível Full para o mestre)
chegam ao card com o mesmo bloco de detalhes das linhas da fila. Depois de uma reconexão a
linha da fila não volta (`openQueued` fica nulo), então o card perde as barras, e com elas a
chave da ordem e o "Cobra".

### F14 — onde cai

**Alcançável pela UI desde a Fase 7.** O escape que falha nasce de um `open_reaction`, que o
mestre agora dá pelo "Dar a palavra" do card em andamento (ver `combate-fase-7.md`). Na Fase 6
ele só era enviado pelo socket da página.

## O tabuleiro é do servidor (F13, F16)

- As duas páginas da partida desenham peças, grade e fundo do `map_full_state` (`boardGrid`/`boardBg`
  em `useLiveMapSync`, aplicados por `tableMap`). O mapa da campanha (REST) não dá geometria
  nenhuma — só o nome. Até o primeiro `map_full_state` com grade a área do mapa mostra um de
  quatro textos (`boardWaitMessage`, usado pela mesa e pelo lobby), por prioridade:
  1. falha do tabuleiro (`board_unavailable`): "Não foi possível carregar o tabuleiro da partida.
     Atualize a página para tentar de novo." — **só vale com o socket `connected`** (todo novo
     registro numa sala que ainda falha reenvia o erro, então nada se perde); some no próximo
     `map_full_state`. Contrato: `System_X_System/docs/dev/api/match-combat-ws.md` § `board_unavailable`;
  2. `waiting` (mestre ainda não abriu a sala, `lobby_not_open`): "O tabuleiro aparece quando o
     mestre abrir a sala.";
  3. sem conexão (`disconnected`, `error`, `throttled`, `replaced`, `kicked`, `lobby_closed`):
     "Sem conexão com a sala. O tabuleiro aparece quando a conexão voltar.";
  4. caso contrário, "Carregando o tabuleiro…" (`useGameTable().boardPending`, separado de
     "nenhum mapa anexado").
  A mesa usa o `mapUuid` de `map_full_state` e sua revisão. Antes dele, `useMatchMap` informa
  `activeMapUuid` ou, na ausência desse campo, o vínculo inicial `mapUuid`. O tabuleiro que chegou
  desenha mesmo que o REST do mapa tenha falhado. Editar o mapa da campanha não muda a mesa. O
  `fogMode` também vem só do `map_full_state`.
- O lobby (mestre e jogador) desenha o mesmo tabuleiro: `useLobbyWs` lê grade, fundo e paredes do
  `map_full_state` e o `LobbyPage` monta o mapa pelo mesmo `tableMap`, com a mesma espera. O
  jogador recebe as paredes mascaradas (porta secreta não revelada vira parede comum). O lobby parou de mandar `map_state_sync` (Ruling 15).
- Iniciar a partida não grava mais no mapa da campanha.

## Mapas da campanha e da partida

O mestre usa a mesma grade responsiva e o mesmo `MapCard` nas duas abas Mapas.
A miniatura usa a imagem do cadastro com carregamento sob demanda. Sem fundo ou em
caso de erro de imagem, a prévia mostra a grade e as paredes em coordenadas locais.
Não há peças nem instância do Pixi na miniatura. O seletor da mesa troca a descrição
pelo estado da visita e distingue o atual desabilitado da escolha marcada.

## Continuar os mapas de outra partida (F15)

- A aba Mapas pede `GET /matches/{id}/map` das demais partidas já iniciadas da campanha.
  `useInheritableBoards` agrupa cada origem exclusivamente pelo último `activeMapUuid`,
  mesmo quando ela começou sem anexo. Para respostas antigas usa `mapUuid`.
- O mestre escolhe a origem sob o último mapa ativo. O anexo do lobby passa a ser esse
  mapa, com cópias independentes de todos os ambientes visitados e suas explorações.
  Desanexar ou anexar outro mapa antes do início limpa os retratos. Reanexar o mesmo
  mapa sem nova origem mantém os retratos.
- O servidor revalida a origem ao anexar. `MatchPage` exibe o detalhe da recusa e,
  se o status for 422, consulta a partida novamente para sincronizar o início do jogo.
  Contrato em `System_X_System/docs/dev/api/match-maps.md`.

## Detalhes que confundem

- **BF3 — a resolução pode chegar antes ou depois do `turn_opened`.** O reducer aceita uma
  resolução não liquidada sem turno aberto e, no `turn_opened`, só a guarda se o `turnId` bate
  (Ruling 8).
- **"Esquivou", "fugiu", "aparou".** `avoided` vale por qualquer meio. O verbo vem de
  `reaction.kind`: sem reação ou `dodge` → esquivou, `escape*` → fugiu, `repel` → aparou
  (Ruling 7, `avoidedVerb`).
- **NPC criado duas vezes.** Se a criação do NPC dá certo e o upload da imagem falha,
  "Criar" de novo não cria outra ficha: refaz só o upload na ficha que já existe, e a mensagem
  diz que as outras mudanças ficam para a edição (Ruling 10).

## O que não tem teste

A camada Pixi não tem teste nenhum: arrastar, pôr e tirar peça, os fantasmas, o toque no slot
de queda e os gestos no celular. Ali o browser é a única evidência.

**O que o browser verificou** (headless, contra o back do PR #82; detalhes em
`browser-findings.md` no ledger):

- F1, F2, F3, F4 (incluindo master actions, regime e cena depois de recarregar), F5, F6, F7
  (ao vivo e depois de recarregar, nas duas ordens do BF3), F8, F11, F12 (pôr, tirar,
  arrastar), F13, F14, F15, F16;
- a página não rola na horizontal em 390, 768, 1024 e 1440 px.

**O que não verificou:** F10 com o servidor reiniciando enquanto uma ação está na fila. Os
servidores eram da sessão do back. Fica para a validação manual.
