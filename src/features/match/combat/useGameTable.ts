// Tudo o que as duas telas da partida têm em comum: os dados REST, o mapa ao vivo, o socket
// de combate e o rascunho de ação do ator escolhido. A página decide só o que difere entre
// os papéis — quem é o ator e o que um toque no mapa significa.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import useUser from "../../../hooks/useUser";
import { useMatchMap } from "../../../hooks/useMatchMap";
import { useMap } from "../../../hooks/useMap";
import { useMatchParticipants } from "../../../hooks/useMatchParticipants";
import { useCampaignDetails } from "../../../hooks/useCampaignDetails";
import { isSameSlot, slotToTriple, tripleToSlot } from "../../tactical-map/utils/coords";
import type { SlotTriple } from "../../tactical-map/utils/coords";
import type { Piece, PieceIdentity, PieceView } from "../../../types/tacticalMap";
import { tableMap } from "./tableMap";
import { useLiveMapSync } from "./useLiveMapSync";
import { useMatchCombat } from "./useMatchCombat";
import { useMatchHistory } from "../../../hooks/useMatchHistory";
import { useCombatCatalogue } from "../../../hooks/useCombatCatalogue";
import { defaultWeaponOf, draftFromDeclared } from "./actionDraft";
import { useActionComposerState } from "./useActionComposerState";
import { defaultMoveCategory } from "./defaultMoveCategory";
import { resolveLostCandidates } from "./combatReducer";
import type { DeclaredAction, DeclaredSource } from "./combatReducer";
import { arrivedMoves, chainTailOf, ghostOrigin, pendingChainMoves } from "./moveChain";
import { createViewportStore } from "./viewportStore";
import { wallName } from "./wallVerbs";
import { actionMechanicsText, actorResultText, reactionMechanicsText, targetResultText } from "./balloonText";
import type { BalloonTone } from "./balloonText";
import type { FocusSubject } from "./panelFocus";
import type { NpcCard } from "./combatMessages";
import { UNKNOWN_NAME } from "../status/visibleRoster";

export type TableBalloon = { characterId: string; text: string; tone: BalloonTone };

// Sem nenhum card: o `Map` vazio de antes do primeiro `npc_cards`, uma referência só.
const NO_NPC_CARDS: ReadonlyMap<string, NpcCard> = new Map();

// Antes do tabuleiro chegar, a mesma lista vazia a cada render: um `[]` novo refaria a cadeia toda do compositor
// (peças → contexto → rascunho resolvido) e derrubaria o memo do painel e do mapa.
const NO_PIECES: Piece[] = [];

function sameCard(a: NpcCard | undefined, b: NpcCard): boolean {
  return !!a && a.nickName === b.nickName && a.avatarUrl === b.avatarUrl && a.masterUuid === b.masterUuid;
}

export function useGameTable({
  token,
  campaignId,
  matchId,
  declaredSource,
  actorId,
}: {
  token: string;
  campaignId?: string;
  matchId?: string;
  /** Contra o que as declaradas se reconciliam na reconexão (B12) — ver `useMatchCombat`. */
  declaredSource: DeclaredSource;
  actorId: string | undefined;
}) {
  const { user } = useUser();
  const { data: matchMap, isPending: matchMapPending } = useMatchMap(token, matchId);
  const { data: participants = [], isSuccess: participantsLoaded } = useMatchParticipants(token, matchId, true);
  const { data: campaign } = useCampaignDetails(token, campaignId);

  const queryClient = useQueryClient();
  const refetchParticipants = useCallback(
    () => queryClient.invalidateQueries({ queryKey: ["matchParticipants", token, matchId] }),
    [queryClient, token, matchId],
  );

  // O tabuleiro (grade, fundo, peças, paredes, fog) é do servidor, para os dois papéis (F13):
  // do REST vem só o que não é geometria (o nome). Nada do mapa da campanha é desenhado.
  const live = useLiveMapSync({ campaign });
  const { boardGrid, boardBg } = live;
  // `undefined` até o primeiro `map_full_state` com grade — a mesa espera em vez de desenhar
  // o mapa da campanha. `boardPending` separa isso de "nenhum mapa anexado" (sem `mapUuid` no `useMatchMap`).
  // O tabuleiro que chegou sempre desenha, mesmo que o REST do mapa tenha falhado: "há mapa
  // anexado" vem do `useMatchMap` (`mapUuid`), não do `useMap`.
  const attachedMapId = live.mapUuid ?? matchMap?.activeMapUuid ?? matchMap?.mapUuid;
  const { data: restMap } = useMap(token, attachedMapId);
  const mapRevision = live.mapRevision ?? 0;
  const [seenRevision, setSeenRevision] = useState(mapRevision);
  const map = useMemo(
    () => tableMap(restMap, boardGrid, boardBg, attachedMapId),
    [restMap, boardGrid, boardBg, attachedMapId],
  );
  const boardPending = !!attachedMapId && !map;
  // `board_unavailable`: a sala não carregou o tabuleiro. Vale até o próximo `map_full_state`.
  const [boardUnavailable, setBoardUnavailable] = useState(false);
  const { handleMapFullState } = live;
  const onMapFullState = useCallback(
    (s: Parameters<typeof handleMapFullState>[0]) => {
      setBoardUnavailable(false);
      handleMapFullState(s);
    },
    [handleMapFullState],
  );
  const onBoardUnavailable = useCallback(() => setBoardUnavailable(true), []);
  // Peças só do servidor — é também o que mantém fora da vista do jogador as peças que o fog esconde.
  const boardPieces = live.livePieces ?? NO_PIECES;

  // O ack de um envio precisa limpar o rascunho, que só existe depois do socket: um ref
  // quebra o ciclo, atribuído no corpo do render antes de qualquer ack poder chegar.
  const clearDraftForRef = useRef<(actorId: string) => void>(() => {});
  const invalidateHistory = useCallback(
    () => queryClient.invalidateQueries({ queryKey: ["matchHistory", token, matchId] }),
    [queryClient, token, matchId],
  );
  // Peça e parede mexidas ENTRE turnos são master actions: o histórico rebusca no
  // `master_action_recorded` (useMatchCombat), que sai depois da gravação. A notícia do
  // tabuleiro sai antes dela — rebuscar ali voltava sem a ação.

  // Conta os `match_full_state`: a página zera por ele o que não sobrevive a uma reconexão
  // (a colocação pendente fora do modo Arrumar, F12).
  const [fullStateSeq, setFullStateSeq] = useState(0);
  // Mestre: o último `piece_view` recebido; some a cada `match_full_state` (reconexão).
  const [pieceView, setPieceView] = useState<PieceView | undefined>(undefined);
  if (seenRevision !== mapRevision) {
    setSeenRevision(mapRevision);
    setPieceView(undefined);
  }
  useEffect(() => {
    if (mapRevision) void queryClient.invalidateQueries({ queryKey: ["match-map", matchId, token] });
  }, [mapRevision, queryClient, matchId, token]);
  // Nome e rosto dos NPCs que o jogador percebe (`npc_cards`). Chegam por conexão, antes da primeira
  // mensagem que cita o NPC, e valem até o fim da partida: reconectar não os apaga (o servidor os
  // manda de novo, e um card novo do mesmo id substitui o antigo). Só substitui o `Map` quando algo mudou.
  const [npcCards, setNpcCards] = useState<ReadonlyMap<string, NpcCard>>(NO_NPC_CARDS);
  const onNpcCards = useCallback((cards: NpcCard[]) => {
    setNpcCards((prev) => {
      if (cards.every((c) => sameCard(prev.get(c.characterId), c))) return prev;
      const next = new Map(prev);
      for (const c of cards) next.set(c.characterId, c);
      return next;
    });
  }, []);
  const combat = useMatchCombat({
    matchUuid: matchId,
    userUuid: user?.uuid,
    token,
    declaredSource,
    onWallStateChanged: live.handleWallStateChanged,
    onWallHpChanged: live.handleWallHpChanged,
    onMapFullState,
    onBoardUnavailable,
    onNpcCards,
    onVisibilityUpdated: live.handleVisibilityUpdated,
    onPieceView: setPieceView,
    onWallRevealed: live.handleWallRevealed,
    onPieceMoved: live.handlePieceMoved,
    onPieceRemoved: live.handlePieceRemoved,
    onComposerSendAccepted: (a) => clearDraftForRef.current(a),
    onHistoryChanged: invalidateHistory,
    onNpcAdded: () => { void refetchParticipants(); },
    // Toda (re)conexão: o que mudou enquanto a conexão estava caída só volta pelo REST.
    onFullState: () => {
      setFullStateSeq((n) => n + 1);
      setPieceView(undefined);
      void refetchParticipants();
      void invalidateHistory();
      void queryClient.invalidateQueries({ queryKey: ["characterSheet", token] });
    },
  });
  const { state } = combat;
  // Os movimentos ainda pendentes, em ordem de chegada — a cadeia dos empilhados (D3) sai daqui:
  // as declaradas deste navegador e, para o mestre, a fila inteira.
  const chainMoves = useMemo(() => pendingChainMoves(state.declared, state.queue), [state.declared, state.queue]);

  // A mesma query das páginas (React Query reaproveita): daqui sai a arma padrão do ataque.
  const { data: catalogue } = useCombatCatalogue(token, actorId);
  const composer = useActionComposerState({
    matchId: matchId && mapRevision ? `${matchId}:map:${mapRevision}` : matchId,
    actorId,
    boardPieces,
    walls: live.liveWalls,
    grid: map?.grid,
    defaultCategory: defaultMoveCategory(state),
    defaultWeapon: defaultWeaponOf(catalogue?.weapons.map((w) => w.name) ?? []),
    // O próximo movimento do ator se empilha no último pendente dele e parte do destino dele.
    moveOrigin: actorId ? chainTailOf(actorId, chainMoves)?.to : undefined,
  });
  clearDraftForRef.current = composer.clearDraftFor;
  const { pieceByCharacter } = composer;

  // ─── Declaradas que o servidor não conhecia (F10/B12) ──────────────────────
  // Uma candidata só vira perda depois do histórico buscado DEPOIS do match_full_state (o
  // `onFullState` acima o invalida): se ela abriu e fechou durante a queda, está lá, e
  // dizer "declare de novo" seria pedir uma re-rolagem. A perdida de verdade devolve o
  // rascunho — várias do mesmo ator, a mais recente (inclusive a de parede: abrir, fechar,
  // arrombar). O ref garante uma vez por id. Daqui NÃO sai envio nenhum (I7).
  const { data: historyData } = useMatchHistory(token, matchId);
  const decidedLostIds = useRef(new Set<string>());
  const { restoreDraftFor } = composer;
  const { resolveLostCandidates: resolveLost } = combat;
  useEffect(() => {
    const pending = state.lostCandidates.filter((d) => !decidedLostIds.current.has(d.id));
    const decision = resolveLostCandidates(pending, historyData);
    if (!decision) return;
    [...decision.ran, ...decision.lost].forEach((id) => decidedLostIds.current.add(id));
    const lostIds = new Set(decision.lost);
    const latestByActor = new Map<string, DeclaredAction>();
    for (const d of pending) {
      if (!lostIds.has(d.id) || (!d.move && !d.attack && !d.interact)) continue;
      const prev = latestByActor.get(d.actorId);
      if (!prev || d.at > prev.at) latestByActor.set(d.actorId, d);
    }
    const restored: string[] = [];
    latestByActor.forEach((d, actor) => {
      if (restoreDraftFor(actor, draftFromDeclared(d))) restored.push(d.id);
    });
    resolveLost({ ...decision, restored });
  }, [state.lostCandidates, historyData, restoreDraftFor, resolveLost]);

  // ─── Movimentos declarados ainda por acontecer (o fantasma) ───────────────
  // O servidor reprojeta os trechos da posição real. Até o novo destino chegar o
  // movimento continua na fila e só o fantasma sai do mapa.
  // A cabeça cuja peça já chegou ao destino cumpriu o pedido — inclusive quando o `turn_opened`
  // daquela ação se perdeu numa queda de conexão. Um empilhado nunca "chega" assim: a peça no
  // destino dele, com o anterior pendente, é só onde ela está agora (`arrivedMoves`).
  const arrivedIds = arrivedMoves(chainMoves, (actor, to) => {
    const piece = pieceByCharacter.get(actor);
    return !!piece && !!map && isSameSlot(piece.coord.slot, tripleToSlot(to, map.grid.kind));
  }).map((m) => m.id);
  const arrivedKey = arrivedIds.join(",");
  const { dismissDeclared } = combat;
  useEffect(() => {
    if (live.mapRevision == null && arrivedKey) dismissDeclared(arrivedKey.split(","));
  }, [arrivedKey, dismissDeclared, live.mapRevision]);

  // T13/F1: o fantasma do MESTRE — toda ação na fila com `move` vira um fantasma, contada uma vez
  // só mesmo quando o NPC que o mestre declara está em `state.queue` E em `state.declared` com o
  // MESMO actionId (`pendingChainMoves`). Some no `turn_opened`, que tira a ação das duas listas.
  const openTurnId = state.openTurn?.turnId;
  const ghosts = useMemo<Array<{ from?: SlotTriple; to: SlotTriple }>>(() => {
    const arrived = new Set(arrivedKey ? arrivedKey.split(",") : []);
    const pieceAt = (actor: string) => {
      const piece = pieceByCharacter.get(actor);
      return piece ? slotToTriple(piece.coord.slot, piece.coord.z) : undefined;
    };
    const intentGhosts = chainMoves.flatMap((m) =>
      m.to && !arrived.has(m.id) ? [{ from: ghostOrigin(m, chainMoves, pieceAt(m.actorId)), to: m.to }] : [],
    );
    // §10.2: a fuga aberta tem o mesmo desenho do fantasma de intenção, só a vida é outra —
    // vive entre a abertura da reação e o fechamento do turno (o reducer zera `openReactions`).
    // Sem `position` (fog) não há para onde apontar.
    // Mestre: a queda que ele escolheu já é um fantasma próprio (na página dele) e toma o lugar
    // da casa que a fuga queria.
    const fallen = new Set(
      (state.openResolution?.targets ?? []).filter((t) => t.escape?.landing && !t.escape.escaped).map((t) => t.targetId),
    );
    const reactionGhosts = state.openReactions
      .filter((r) => r.move?.position && !fallen.has(r.actorId))
      .map((r) => ({ from: pieceAt(r.actorId) ?? r.move?.from, to: r.move!.position! }));
    // A fuga que esta página enviou já marca a casa; aberta com casa, quem manda é a reação aberta.
    const openActors = new Set(state.openReactions.filter((r) => r.move?.position).map((r) => r.actorId));
    const ownLatest = new Map(
      state.ownReactions.filter((r) => r.turnId === openTurnId).map((r) => [r.actorId, r]),
    );
    const ownEscapeGhosts = [...ownLatest.values()].flatMap((r) => {
      const from = pieceAt(r.actorId);
      return r.to && from && !openActors.has(r.actorId) && !fallen.has(r.actorId) ? [{ from, to: r.to }] : [];
    });
    return [...intentGhosts, ...reactionGhosts, ...ownEscapeGhosts];
  }, [chainMoves, state.openReactions, state.ownReactions, state.openResolution, openTurnId, pieceByCharacter, arrivedKey]);

  // Personagens e paredes: uma parede é alvo como uma peça, e a fila, o histórico, as
  // declaradas e os balões a nomeiam pelo tipo e material ("Porta de madeira").
  // Ordem: participantes → cards de NPC (`npc_cards`, só o jogador os recebe) → fichas da campanha →
  // parede → "Desconhecido" (um NPC Escondido não tem card: o jogador não sabe quem é).
  const nameOf = useCallback(
    (id: string) => {
      const p = participants.find((x) => x.characterSheet.uuid === id);
      if (p) return p.characterSheet.nickName;
      const card = npcCards.get(id)?.nickName;
      if (card) return card;
      const npc = live.npcMap.get(id)?.nickName;
      if (npc) return npc;
      const wall = live.liveWalls.find((w) => w.id === id);
      return wall ? wallName(wall) : UNKNOWN_NAME;
    },
    [participants, npcCards, live.npcMap, live.liveWalls],
  );

  // Nome e rosto que o Pixi desenha em cada peça: as fichas da campanha mais os cards de NPC. Sem card
  // (o mestre nunca os recebe) é o próprio mapa da campanha, a mesma referência.
  const pieceIdentities = useMemo<ReadonlyMap<string, PieceIdentity>>(() => {
    if (npcCards.size === 0) return live.npcMap;
    const m = new Map<string, PieceIdentity>(live.npcMap);
    npcCards.forEach((c) => m.set(c.characterId, { nickName: c.nickName, avatarUrl: c.avatarUrl }));
    return m;
  }, [live.npcMap, npcCards]);

  // Quem o painel de ação mostra no círculo: parede (com a vida ao vivo) ou personagem.
  const subjectOf = useCallback(
    (id: string): FocusSubject => {
      const wall = live.liveWalls.find((w) => w.id === id);
      if (wall) {
        return { kind: "wall", id, name: wallName(wall), wallType: wall.wallType, hp: wall.hp, maxHp: wall.maxHp };
      }
      const p = participants.find((x) => x.characterSheet.uuid === id);
      return {
        kind: "character",
        id,
        name: nameOf(id),
        avatarUrl: p?.characterSheet.avatarUrl ?? npcCards.get(id)?.avatarUrl ?? live.npcMap.get(id)?.avatarUrl,
      };
    },
    [participants, npcCards, live.npcMap, live.liveWalls, nameOf],
  );

  // ─── Balões (spec §4.9) ────────────────────────────────────────────────────
  // Cinza enquanto há turno aberto: a mecânica da ação (no ator) e de cada reação aberta
  // (no reator). Liquidado e sem turno aberto: o resultado em cada alvo e no ator, até o
  // próximo `turn_opened` (o reducer limpa `lastSettled`). Movimento puro não tem alvo, logo
  // nem balão de resultado.
  const gridKind = map?.grid.kind ?? "square";
  const balloons = useMemo<TableBalloon[]>(() => {
    const out: TableBalloon[] = [];
    if (state.openTurn) {
      const { action, actorId: turnActor } = state.openTurn;
      const text = action ? actionMechanicsText(action, nameOf, gridKind) : "";
      if (text) out.push({ characterId: turnActor, text, tone: "neutral" });
      for (const r of state.openReactions) {
        out.push({ characterId: r.actorId, text: reactionMechanicsText(r, gridKind), tone: "neutral" });
      }
    } else if (state.lastSettled) {
      const { actorId: settledActor, resolution } = state.lastSettled;
      for (const t of resolution.targets) out.push({ characterId: t.targetId, ...targetResultText(t) });
      if (settledActor && resolution.targets.length > 0) {
        out.push({ characterId: settledActor, ...actorResultText(resolution) });
      }
    }
    return out;
  }, [state.openTurn, state.openReactions, state.lastSettled, nameOf, gridKind]);

  const sendingForActor = !!actorId && state.declared.some(
    (d) => d.status === "sending" && d.actorId === actorId && d.fromComposer,
  );
  const canDeclare = combat.status === "connected" && !sendingForActor;
  const blockedReason =
    combat.status !== "connected"
      ? "Sem conexão com a mesa — a ação não pode ser enviada agora."
      : sendingForActor
        ? "Enviando a ação anterior…"
        : undefined;

  const declare = useCallback(() => {
    if (composer.payload) combat.send.enqueueAction(composer.payload);
  }, [composer.payload, combat.send]);

  // Enquadra o mapa ao montar e sempre que alguém pedir.
  const [fitRequest, setFitRequest] = useState(1);
  const refit = useCallback(() => setFitRequest((n) => n + 1), []);

  const openTurnPieceId = state.openTurn ? pieceByCharacter.get(state.openTurn.actorId)?.id : undefined;

  // ─── Âncora de peça na tela (spec §4.4) ────────────────────────────────────
  // O Pixi reporta o enquadramento a cada pan/zoom; a camada HTML do palco
  // (`PieceAnchoredLayer`) põe botões e balões ao lado das peças com ele. Fica num store
  // fora do estado do React, criado uma vez: só a camada assina, a página não re-renderiza
  // a cada quadro. `setViewport` é estável — vai direto como `onViewportTransform`.
  const [view, setView] = useState(() => ({ mapRevision, viewport: createViewportStore() }));
  if (view.mapRevision !== mapRevision) setView({ mapRevision, viewport: createViewportStore() });
  const { viewport } = view;

  return {
    user,
    map,
    // O REST do mapa só segura a tela enquanto o tabuleiro não chegou (e o `useMatchMap` não respondeu).
    isLoading: matchMapPending && !map,
    boardPending,
    boardUnavailable,
    participants,
    participantsLoaded,
    refetchParticipants,
    campaign,
    live,
    boardPieces,
    combat,
    composer,
    ghosts,
    chainMoves,
    balloons,
    nameOf,
    subjectOf,
    npcCards,
    pieceIdentities,
    canDeclare,
    blockedReason,
    declare,
    fitRequest,
    refit,
    openTurnPieceId,
    mapRevision,
    fullStateSeq: fullStateSeq + mapRevision,
    pieceView,
    viewport,
    setViewport: viewport.set,
    pieceByCharacter,
  };
}
