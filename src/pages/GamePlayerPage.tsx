// A tela do jogador. Orquestra: dados e socket vêm de `useGameTable`; aqui fica só o que é
// do jogador — o ator é o próprio personagem, e um toque no mapa compõe a ação dele.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { GiKnapsack } from "react-icons/gi";
import useUser from "../hooks/useUser";
import { useMatchParticipants } from "../hooks/useMatchParticipants";
import { useResizeObserver } from "../hooks/useResizeObserver";
import { useLatestCallback } from "../hooks/useLatestCallback";
import usePointerVerb from "../hooks/usePointerVerb";
import { useCombatCatalogue } from "../hooks/useCombatCatalogue";
import { useMatchHistory } from "../hooks/useMatchHistory";
import { useGameTable } from "../features/match/combat/useGameTable";
import { defaultMoveCategory } from "../features/match/combat/defaultMoveCategory";
import { useReactionControls } from "../features/match/combat/useReactionControls";
import { useMatchLayout } from "../features/match/combat/useMatchLayout";
import { playerPanelDismissible, useStageOverlays } from "../features/match/combat/useStageOverlays";
import MatchStageTemplate from "../components/templates/MatchStageTemplate";
import { PLAYER_COLUMN_WIDTH } from "../components/templates/MatchStageTemplate.styles";
import MatchTopBar from "../features/match/combat/MatchTopBar";
import RailNav from "../features/match/combat/RailNav";
import type { RailNavItem } from "../features/match/combat/RailNav";
import AsideTabs from "../features/match/combat/AsideTabs";
import GeneralBar from "../features/match/combat/GeneralBar";
import { LiveClockPill } from "../features/match/clock/ClockPill";
import { useStoryClockStore } from "../features/match/clock/storyClockStore";
import { isMatchOver } from "../features/match/clock/endMatch";
import { useMatchEndedRedirect } from "../features/match/clock/useMatchEndedRedirect";
import PlayerActionPanel from "../features/match/combat/PlayerActionPanel";
import { awaitsDestination, sendBlocked } from "../features/match/combat/actionDraft";
import type { ActionDraft } from "../features/match/combat/actionDraft";
import { useFocusedTarget } from "../features/match/combat/panelFocus";
import { pieceVitals, useFocusVitals, withLiveVitals } from "../features/match/combat/useFocusVitals";
import { NO_VITALS, anonymousPlayerName, usePieceStackItems } from "../features/match/status/usePieceStackItems";
import type { StatusOwner } from "../features/match/status/statusVisibility";
import { useCardDismiss } from "../features/match/combat/useCardDismiss";
import { useSendGuard } from "../features/match/combat/useSendGuard";
import HistoryTab from "../features/match/combat/HistoryTab";
import { historyRows } from "../features/match/combat/historyRows";
import { historyNameOf } from "../features/match/combat/historyLines";
import { composerUnavailableReason } from "../features/match/combat/composerAvailability";
import { NO_STATUS_EFFECTS } from "../features/match/combat/combatReducer";
import type { DeclaredAction } from "../features/match/combat/combatReducer";
import CancelDeclaredDialog from "../features/match/combat/CancelDeclaredDialog";
import { stackedAfter } from "../features/match/combat/moveChain";
import MatchErrorBanner from "../features/match/combat/MatchErrorBanner";
import ClockNotice from "../features/match/clock/ClockNotice";
import LostDeclaredNotice from "../features/match/combat/LostDeclaredNotice";
import MatchSheetPanel from "../features/match/combat/MatchSheetPanel";
import ReactionDialogHost from "../features/match/combat/ReactionDialogHost";
import { useCombatAnchoredItems } from "../features/match/combat/anchoredItems";
import PieceAnchoredLayer from "../features/match/combat/PieceAnchoredLayer";
import usePiecesOnScreen from "../features/match/combat/usePiecesOnScreen";
import type { PieceAnchoredItem } from "../features/match/combat/PieceAnchoredLayer";
import { deadCharacterIds } from "../features/match/status/statusCatalog";
import StageNotice from "../features/match/status/StageNotice";
import ActionLockBalloon from "../features/match/status/ActionLockBalloon";
import { actionBlock, partsText } from "../features/match/status/playerStatus";
import { usePlayerStatusNotices } from "../features/match/status/usePlayerStatusNotices";
import MapEdgeGlow from "../features/match/status/MapEdgeGlow";
import { describeDeclared } from "../features/match/combat/combatText";
import { useStableSet } from "../features/match/status/useStableSet";
import { visibleRoster } from "../features/match/status/visibleRoster";
import MatchCharactersSidebar from "../features/match/MatchCharactersSidebar";
import { BoardWaitNotice } from "../features/match/combat/BoardWaitNotice";
import { PanelMessage } from "../features/match/combat/panelStyles";
import TacticalMapViewer from "../features/tactical-map/TacticalMapViewer";
import {
  CanvasWrapper, MapHint, MapHintButton, MapLoadingMessage, NoMapMessage,
  StageNotices,
} from "../features/match/combat/mapCanvasStyles";
import { MapCornerStack, MapCornerStackButton } from "../features/tactical-map/stage/mapCornerStyles";
import type { SlotCoord, WallSegment } from "../types/tacticalMap";
import { actorWallVerbs } from "../features/match/combat/wallVerbs";

type Props = {
  token: string;
  campaignId?: string;
  matchId?: string;
};

// No jogo nenhuma peça é arrastável: quem decide onde a peça para é o servidor. Um Set
// vazio (e não `undefined`, que o PiecesLayer lê como "tudo arrastável", o modo editor).
const NO_DRAG = new Set<string>();

type RailTab = "acao" | "ficha";

// Sem alvo, a mesma lista vazia a cada render: o painel (memo) não re-renderiza por causa dela.
const NO_TARGETS: string[] = [];

/** Só a parede com o que fazer é tocável — terreno e parede destruída deixam o toque cair no slot. */
const isActorWallTappable = (w: WallSegment) => actorWallVerbs(w).length > 0;

export default function GamePlayerPage({ token, campaignId, matchId }: Props) {
  const canvasRef = useRef<HTMLDivElement | null>(null);
  const { width, height } = useResizeObserver(canvasRef);
  const verb = usePointerVerb();

  // O ator: um dos personagens do jogador nesta partida (o primeiro, até ele trocar). A
  // query de participantes é a mesma que `useGameTable` usa — o React Query a compartilha.
  const { user } = useUser();
  const { data: participants = [] } = useMatchParticipants(token, matchId, true);
  const [chosenActor, setChosenActor] = useState<string | undefined>(undefined);
  const myCharacters = useMemo(
    () => participants.filter((p) => !!user && p.characterSheet.playerUuid === user.uuid),
    [participants, user],
  );
  const actorId =
    chosenActor && myCharacters.some((p) => p.characterSheet.uuid === chosenActor)
      ? chosenActor
      : myCharacters[0]?.characterSheet.uuid;

  const game = useGameTable({ token, campaignId, matchId, declaredSource: "ownQueue", actorId });
  const { combat, composer, live, map, nameOf, subjectOf } = game;
  const { state } = combat;
  const clockStore = useStoryClockStore(state.clock, { escalate: false }); // tique fora da página
  // O que os status do ator impedem (F5): só o que o servidor mandou dele. Fora de ação = cadeado no "Ação";
  // preso = o painel abre com o Mover apagado; paralisado = monta normalmente e o Enviar trava enquanto o rascunho
  // tiver a parte paralisada. Os motivos são texto simples e estáveis (o painel é `memo`).
  const actorStatuses = (actorId && state.statusEffects[actorId]) || NO_STATUS_EFFECTS;
  const block = useMemo(() => actionBlock(actorStatuses), [actorStatuses]);
  const locked = block.locked;
  const moveBlockedReason = block.move ? partsText(block.move) : undefined;
  // Paralisado não apaga botão nem muda o mapa: só trava o envio (decisão do dono, 2026-12-11).
  const moveHoldReason = block.hold.move ? partsText(block.hold.move) : undefined;
  const attackHoldReason = block.hold.attack ? partsText(block.hold.attack) : undefined;
  const statusBlock = { locked: !!locked, move: !!moveBlockedReason || !!moveHoldReason, attack: !!attackHoldReason };
  // O balão do motivo (o cadeado tocado). Só vale enquanto há cadeado: ao sair o status ele some e não volta sozinho.
  const [lockBalloon, setLockBalloon] = useState(false);
  const showLockBalloon = lockBalloon && !!locked;
  useEffect(() => {
    if (!locked) setLockBalloon(false);
  }, [locked]);
  const toggleLockBalloon = useCallback(() => setLockBalloon((o) => !o), []);
  const closeLockBalloon = useCallback(() => setLockBalloon(false), []);
  // O toque fora que fecha o balão não pode, ao soltar no mapa, reabri-lo (piscava): liga no fechamento por fora
  // e desliga ao fim daquele gesto: no `click` dele (depois do `pointerup`, onde o mapa e o Pixi reconhecem o toque,
  // e de todos os handlers de `click`, como o do aviso de reação — no Android ele chega numa tarefa separada) ou no
  // `pointercancel`. Gesto que vira arraste não gera `click`: o `pointerdown` do próximo zera.
  const swallowLockTap = useRef(false);
  const dismissLockBalloonOutside = useCallback(() => {
    swallowLockTap.current = true;
    setLockBalloon(false);
  }, []);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    // Um gesto novo começa limpo, mesmo se o fim do anterior se perdeu (o fechamento por fora vem depois, no document).
    const onDown = () => {
      swallowLockTap.current = false;
    };
    const onEnd = () => {
      if (!swallowLockTap.current) return;
      clearTimeout(timer);
      timer = setTimeout(() => {
        swallowLockTap.current = false;
      }, 0);
    };
    window.addEventListener("pointerdown", onDown, true);
    window.addEventListener("click", onEnd, true);
    window.addEventListener("pointercancel", onEnd, true);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("pointerdown", onDown, true);
      window.removeEventListener("click", onEnd, true);
      window.removeEventListener("pointercancel", onEnd, true);
    };
  }, []);
  /** O mapa (ou o aviso de reação) pedindo o motivo fora de ação: reabre o balão, salvo no gesto que o fechou. */
  const openLockBalloonFromMap = useCallback(() => {
    if (!swallowLockTap.current) setLockBalloon(true);
  }, []);
  // O mestre encerrou a partida: a mesa sai do histórico e o jogador vai para a página dela.
  useMatchEndedRedirect({
    token,
    campaignId,
    matchId,
    matchEnded: state.matchEnded,
    ended: isMatchOver({ matchEnded: state.matchEnded, status: combat.status, lastError: state.lastError }),
  });

  const { data: catalogue } = useCombatCatalogue(token, actorId);

  // A aba Histórico: o REST (a query que useGameTable invalida a cada mensagem que muda o
  // histórico — turno fechado, cena, regime, round, master action — a cada mexida no tabuleiro
  // entre turnos e a cada match_full_state), com os eventos ao vivo que ele ainda não cobre por cima.
  const { data: historyData, isError: historyFailed } = useMatchHistory(token, matchId);
  const rows = useMemo(
    () => historyRows(historyData?.history, state.events, historyData?.fetchStartedAt, state.openTurn?.turnId, state.cancelCauses),
    [historyData, state.events, state.openTurn, state.cancelCauses],
  );
  // Os nomes do histórico: primeiro o `characters` que o servidor mandou, depois o da página.
  const historyCharacters = historyData?.history.characters;
  const historyNames = useMemo(() => historyNameOf(historyCharacters, nameOf), [historyCharacters, nameOf]);

  // ─── Reações (spec §4.5, §4.6) ─────────────────────────────────────────────
  // O jogador reage pelos personagens dele que são alvo da ação aberta: botões ao lado da
  // peça e na seção "Você é alvo" do painel; a fuga arma a escolha da casa no mapa.
  const myActorIds = useMemo(() => new Set(myCharacters.map((p) => p.characterSheet.uuid)), [myCharacters]);
  const controls = useReactionControls({
    state,
    mine: myActorIds,
    boardPieces: game.boardPieces,
    send: combat.send,
    fullStateSeq: game.fullStateSeq,
  });
  const { onSlotForPick, cancelPick } = controls;
  const [railActive, setRailActive] = useState<RailTab>("acao");
  // Cancelar uma ação declarada: o pedido espera a confirmação; se a linha deixa de estar
  // "na fila" com o diálogo aberto (abriu no meio-tempo), o diálogo fecha sozinho.
  const [cancelling, setCancelling] = useState<DeclaredAction | null>(null);
  const cancelPending =
    state.declared.find((d) => d.id === cancelling?.id && d.status === "queued") ?? null;
  const {
    panelOpen, setPanelOpen, asideOpen, asideCloseInstant, asideMode, setAsideOpen, toggleAsideWidth, dismissExpandedAside, sheetOpen, setSheetOpen,
    closeAsideIfDrawer,
  } =
    useStageOverlays({ columnWidth: PLAYER_COLUMN_WIDTH, queue: false });

  // Empilhado (celular ou tablet em pé): a ficha é uma folha por cima do mapa; widescreen: uma
  // caixa ao lado do painel.
  // Nos outros tamanhos ela continua no painel (aba "Ficha"). A ficha é sempre a do próprio personagem.
  const layout = useMatchLayout({ columnWidth: PLAYER_COLUMN_WIDTH, queue: false });
  const sheetAsZone = layout.stacked || layout.wide;
  // Empilhado, o painel de ação é um cartão por cima do mapa; com colunas, o painel lateral de sempre.
  const card = layout.stacked && !!actorId;
  const cardOpen = card && panelOpen;
  // O cartão ainda aparece descendo: o recorte e o botão redondo ficam até ele sumir.
  const [cardShown, setCardShown] = useState(false);
  const [mapCover, setMapCover] = useState(0);
  const { sendHeld, markClosed, reopenHeld } = useSendGuard(cardOpen);
  const closePanel = useCallback(() => setPanelOpen(false), [setPanelOpen]);
  // O dedo que fechou o cartão (o arraste até o rodapé, o toque em Mover) ainda está na tela: o que vier
  // logo depois não é um toque novo.
  const collapseCard = useCallback(() => {
    markClosed();
    setPanelOpen(false);
  }, [markClosed, setPanelOpen]);
  const actionItemRef = useRef<HTMLButtonElement>(null);
  // O cartão fecha com o foco dentro no mesmo commit em que o botão redondo ainda ocupa o lugar do item "Ação":
  // o foco espera o item voltar (o template avisa por `onCardShownChange`).
  const focusPending = useRef(false);
  const focusActionItem = useCallback(() => {
    focusPending.current = !actionItemRef.current;
    actionItemRef.current?.focus({ preventScroll: true });
  }, []);
  useLayoutEffect(() => {
    if (!focusPending.current || !actionItemRef.current) return;
    focusPending.current = false;
    actionItemRef.current.focus({ preventScroll: true });
  });
  const sheetItemRef = useRef<HTMLButtonElement>(null);
  const focusSheetItem = useCallback(() => sheetItemRef.current?.focus({ preventScroll: true }), []);

  // Trocar de tamanho com a ficha aberta não a fecha: ela muda de lugar (painel <-> zona).
  const wasZone = useRef(sheetAsZone);
  useEffect(() => {
    if (wasZone.current === sheetAsZone) return;
    wasZone.current = sheetAsZone;
    if (sheetAsZone) {
      if (railActive === "ficha") {
        setRailActive("acao");
        if (panelOpen) {
          setSheetOpen(true);
          if (layout.stacked) setPanelOpen(false);
        }
      }
    } else if (sheetOpen) {
      setSheetOpen(false);
      setRailActive("ficha");
      setPanelOpen(true);
    }
  }, [sheetAsZone, sheetOpen, railActive, panelOpen, layout.stacked, setPanelOpen, setSheetOpen]);

  // Do widescreen para o empilhado com a ficha e o painel abertos: a folha fica, o cartão não.
  const wasStacked = useRef(layout.stacked);
  useEffect(() => {
    if (wasStacked.current === layout.stacked) return;
    wasStacked.current = layout.stacked;
    if (layout.stacked && sheetOpen && panelOpen) setPanelOpen(false);
  }, [layout.stacked, sheetOpen, panelOpen, setPanelOpen]);

  // Abre a ficha do próprio personagem onde ela mora no tamanho atual.
  const openSheet = useCallback(() => {
    if (sheetAsZone) {
      setSheetOpen(true);
      // A folha cobre o painel no empilhado (celular ou tablet em pé): abrir uma fecha a outra.
      if (layout.stacked) setPanelOpen(false);
    } else {
      setRailActive("ficha");
      setPanelOpen(true);
    }
  }, [sheetAsZone, layout.stacked, setPanelOpen, setSheetOpen]);

  const handleRailSelect = useCallback(
    (id: string) => {
      // Fora de ação: o "Ação" não abre o painel, mostra o motivo.
      if (id === "acao" && locked) {
        toggleLockBalloon();
        return;
      }
      // O 2º toque de um toque duplo em "Enviar ação" ou Mover: o mapa fica à mostra.
      if (id === "acao" && reopenHeld()) return;
      if (sheetAsZone) {
        if (id === "ficha") {
          if (sheetOpen) setSheetOpen(false);
          else openSheet();
          return;
        }
        if (layout.stacked) setSheetOpen(false);
        setPanelOpen((o) => !o);
        return;
      }
      if (id === railActive) {
        setPanelOpen((o) => !o);
        return;
      }
      setRailActive(id as RailTab);
      setPanelOpen(true);
    },
    [locked, toggleLockBalloon, sheetAsZone, sheetOpen, openSheet, layout.stacked, railActive, setPanelOpen, setSheetOpen, reopenHeld],
  );

  const pieceCharacter = useCallback(
    (pieceId: string) => game.boardPieces.find((p) => p.id === pieceId)?.characterId,
    [game.boardPieces],
  );

  // Sem conexão viva ou sem tabuleiro não há onde tocar: o compositor espera a sala.
  const composerUnavailable = composerUnavailableReason(combat.status, !!map);
  // Com a sala fechada o mapa segue na tela, mas toque nele não pode editar o rascunho.
  const composerClosed = composerUnavailable != null;

  // Todo toque no mapa que compõe a ação passa por aqui e abre o painel na aba Ação. Logo depois de
  // um envio ou de Mover fechar o cartão é ignorado: o 2º toque de um toque duplo cai no mapa, que
  // estava por baixo do controle.
  const composeFromMap = useCallback(
    (compose: () => void) => {
      if (!actorId || composerClosed) return;
      // Fora de ação o toque no mapa não compõe nada: mostra o motivo no lugar do painel.
      if (locked) {
        openLockBalloonFromMap();
        return;
      }
      if (card && reopenHeld()) return;
      compose();
      setRailActive("acao");
      setPanelOpen(true);
    },
    [actorId, composerClosed, locked, openLockBalloonFromMap, card, reopenHeld, setPanelOpen],
  );

  const handlePieceTap = useLatestCallback(
    (pieceId: string) => {
      if (sheetOpen) {
        setSheetOpen(false);
        return;
      }
      const charId = pieceCharacter(pieceId);
      if (charId) composeFromMap(() => composer.onCharacterTap(charId));
    },
  );
  const handlePieceHold = useLatestCallback(
    (pieceId: string) => {
      if (sheetOpen) {
        setSheetOpen(false);
        return;
      }
      const charId = pieceCharacter(pieceId);
      if (charId) composeFromMap(() => composer.onCharacterHold(charId));
    },
  );
  // A parede é alvo como uma peça: o toque vai ao compositor (aproximação, verbo, arma).
  const handleWallTap = useLatestCallback(
    (wall: WallSegment) => {
      if (sheetOpen) {
        setSheetOpen(false);
        return;
      }
      composeFromMap(() => composer.onWallTap(wall));
    },
  );
  // Segurar numa parede a junta aos alvos (com personagens e outras paredes: golpe em área).
  const handleWallHold = useLatestCallback(
    (wall: WallSegment) => {
      if (sheetOpen) {
        setSheetOpen(false);
        return;
      }
      composeFromMap(() => composer.onWallHold(wall));
    },
  );
  const awaiting = awaitsDestination(composer.draft);
  const handleSlotTap = useLatestCallback(
    (slot: SlotCoord) => {
      // Ficha aberta: o véu já pega o toque; filtrar aqui (e não tirar o handler) poupa o mapa de re-renderizar.
      if (sheetOpen) return;
      // A escolha da casa da fuga vem antes do compositor: o toque é dela.
      if (onSlotForPick(slot)) return;
      // Com o cartão aberto o toque também escolhe a casa (o cartão segue aberto); tocar fora da
      // grade é que o recolhe (useCardDismiss).
      // Com o Mover apagado a casa vazia não é destino: o painel abre (a dica diz por quê), o rascunho não muda.
      composeFromMap(() => {
        if (!moveBlockedReason) composer.onSlotTap(slot);
      });
    },
  );
  // Ligar Mover sem destino recolhe o cartão: a casa se escolhe no mapa.
  const handleDraftChange = useLatestCallback((next: ActionDraft) => {
    composer.updateDraft(next);
    if (card && !awaiting && awaitsDestination(next)) collapseCard();
  });

  // O bloqueio chegou com o painel de ação aberto: ele fecha (o rascunho fica guardado). Com a ficha no
  // painel (colunas, aba "Ficha") não há o que fechar.
  useEffect(() => {
    if (locked && panelOpen && (sheetAsZone || railActive === "acao")) setPanelOpen(false);
  }, [locked, panelOpen, sheetAsZone, railActive, setPanelOpen]);

  // Com o Mover apagado nada se aproxima: tocar num alvo longe liga a aproximação, e ela não poderia sair
  // (nem se desligar, o botão está apagado). Vira "ataca de onde está", como quem desliga Mover com alvo.
  const draft = composer.draft;
  const updateDraft = composer.updateDraft;
  useEffect(() => {
    if (moveBlockedReason && draft.moveMode === "approach") updateDraft({ ...draft, moveMode: "stay" });
  }, [moveBlockedReason, draft, updateDraft]);

  // O Esc é da escolha da casa só quando não é de outra coisa: um diálogo aberto ou um campo
  // de texto com foco ficam com ele (o mesmo filtro do mestre).
  const otherDialogOpen = controls.dialog != null;
  const picking = controls.pick != null;
  useCardDismiss({
    ref: canvasRef,
    enabled: cardOpen && !picking && !sheetOpen,
    grid: map?.grid,
    viewport: game.viewport,
    onDismiss: closePanel,
  });
  useEffect(() => {
    if (!picking || otherDialogOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      const t = e.target;
      if (t instanceof HTMLInputElement || t instanceof HTMLTextAreaElement || t instanceof HTMLSelectElement) return;
      if (t instanceof HTMLElement && t.isContentEditable) return;
      cancelPick();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [picking, otherDialogOpen, cancelPick]);

  // Um personagem meu pode reagir e nem os botões junto à peça (ela está fora da vista) nem a seção
  // "Você é alvo" (aba Ação) estão na tela: sem isto o jogador não saberia que é alvo. A dica leva
  // à aba. A da escolha da casa vence: o toque, ali, é da fuga. No empilhado o Histórico, a ficha ou o
  // cartão cobrem peças que estão no canvas: basta a seção não estar na tela.
  const waitingIds = controls.targets.filter((t) => t.status === "available").map((t) => t.actorId);
  const reactionPiecesOnScreen = usePiecesOnScreen({
    viewport: game.viewport,
    grid: map?.grid,
    pieces: game.pieceByCharacter,
    characterIds: waitingIds,
    width,
    height,
  });
  const reactionSectionShown = panelOpen && railActive === "acao";
  const showReactionHint =
    !!map && !picking && waitingIds.length > 0 && !reactionSectionShown && (layout.stacked || !reactionPiecesOnScreen);
  const showReactionSection = useCallback(() => {
    if (locked) {
      openLockBalloonFromMap();
      return;
    }
    if (card && reopenHeld()) return;
    setSheetOpen(false);
    setRailActive("acao");
    setPanelOpen(true);
  }, [locked, openLockBalloonFromMap, card, reopenHeld, setPanelOpen, setSheetOpen]);

  // A pilha sobre as peças (faixa de status, barras e balão). O jogador só vê o que o servidor manda nas
  // barras e os próprios: o reducer pode ainda guardar a última lista de quem saiu da vista.
  const seenIds = useStableSet(
    useMemo(() => {
      const ids = new Set(myActorIds);
      state.bars?.characters.forEach((c) => ids.add(c.characterId));
      return ids;
    }, [myActorIds, state.bars]),
  );
  const deadIds = useStableSet(useMemo(() => deadCharacterIds(state.statusEffects, seenIds), [state.statusEffects, seenIds]));
  const barsOf = useCallback(
    (id: string) => (myActorIds.has(id) ? pieceVitals(id, game.participants, state.vitals) : NO_VITALS),
    [myActorIds, game.participants, state.vitals],
  );
  const ownerOf = useCallback(
    (id: string): StatusOwner => ({
      // O NPC do jogador é o id que tem card (`npc_cards`); os personagens de jogador vêm dos participantes.
      isNpc: game.npcCards.has(id),
      ownerUserId: game.participants.find((p) => p.characterSheet.uuid === id)?.characterSheet.playerUuid,
    }),
    [game.participants, game.npcCards],
  );
  const stackItems = usePieceStackItems({
    pieces: game.boardPieces,
    topPieceId: composer.actorPiece?.id,
    statusEffects: state.statusEffects,
    isMaster: false,
    seenIds,
    barsOf,
    balloons: game.balloons,
    nameOf,
    ownerOf,
    playerName: anonymousPlayerName,
  });
  // Botões de reação (abaixo da peça) e a pilha (acima): a mesma camada, os mesmos helpers nas duas telas.
  const anchoredItems: PieceAnchoredItem[] = useCombatAnchoredItems(controls, nameOf, stackItems);

  // O mapa (memo) só re-renderiza quando o tabuleiro muda: um objeto novo a cada render o derrubaria.
  const boardMap = useMemo(() => map && { ...map, walls: live.liveWalls, pieces: game.boardPieces }, [map, live.liveWalls, game.boardPieces]);
  // Personagens: quem o mapa deste jogador mostra (o fog do servidor já recortou), mais os
  // próprios personagens mesmo antes da peça chegar.
  // Casas das peças próprias, para o enquadramento (o stage só reage à presença, não ao movimento).
  const myPieceSlots = useMemo(
    () => game.boardPieces.filter((p) => myActorIds.has(p.characterId)).map((p) => p.coord.slot),
    [game.boardPieces, myActorIds],
  );
  // A lista do jogador segue a visão: os dele e os que o servidor manda nas barras (com ou sem peça no mapa).
  // Os NPCs das barras entram com o card (o REST não os manda ao jogador) — só depois da lista de participantes,
  // para um personagem de jogador ainda não carregado não aparecer como NPC "Desconhecido".
  const visibleParticipants = useMemo(
    () => withLiveVitals(
      visibleRoster(game.participants, seenIds, game.participantsLoaded ? game.npcCards : undefined),
      state.vitals,
    ),
    [game.participants, game.participantsLoaded, game.npcCards, seenIds, state.vitals],
  );

  // Quem está no círculo do painel: o alvo em foco; sem alvo, quem age.
  const actTargets = composer.resolved.act?.targets ?? NO_TARGETS;
  const [focusedTarget, focusTarget] = useFocusedTarget(actTargets);
  const headId = focusedTarget ?? actorId;
  const headSubject = useMemo(() => (headId ? subjectOf(headId) : undefined), [headId, subjectOf]);
  // Quem saiu da vista não mostra a última lista que o reducer ainda guarda.
  const headStatuses =
    (headSubject?.kind === "character" && seenIds.has(headSubject.id) && state.statusEffects[headSubject.id]) || NO_STATUS_EFFECTS;
  const headIsMine = !!headId && myActorIds.has(headId);
  const headVitals = useFocusVitals({
    token,
    subject: headSubject,
    allowed: headIsMine,
    participants: game.participants,
    liveVitals: state.vitals,
  });

  const blockedInput = { verdict: composer.verdict, canDeclare: game.canDeclare, statusBlock };
  const actionItem: RailNavItem = {
    id: "acao",
    label: "Ação",
    icon: "⚔",
    // Bloqueado, "pressionado" é o balão do motivo aberto.
    pressed: locked ? showLockBalloon : sheetAsZone ? panelOpen : undefined,
    locked: !!locked,
    ref: actionItemRef,
  };
  const sheetItem: RailNavItem = {
    id: "ficha", label: "Ficha", icon: "📜", pressed: sheetAsZone ? sheetOpen : undefined, ref: sheetItemRef,
  };
  // Três itens no rodapé do cartão: o do meio vira o botão redondo de enviar.
  const railItems: RailNavItem[] = card
    ? [sheetItem, actionItem, { id: "inventario", label: "Inventário", icon: <GiKnapsack />, comingSoon: true }]
    : [actionItem, sheetItem];

  const cancelDeclared = useLatestCallback((id: string) => setCancelling(state.declared.find((d) => d.id === id) ?? null));
  const selectCharacterSheet = useLatestCallback((sheetUuid: string) => {
    setChosenActor(sheetUuid);
    openSheet();
    closeAsideIfDrawer();
  });

  const actorChoices = useMemo(
    () => myCharacters.map((p) => ({ id: p.characterSheet.uuid, name: p.characterSheet.nickName })),
    [myCharacters],
  );

  // Avisos do jogador sobre os próprios status e ações (F5): na pilha do palco, depois dos de sempre.
  const gridKind = map?.grid.kind ?? "square";
  // O `nameOf` da página devolve "Desconhecido" para quem não conhece; o aviso precisa saber a diferença.
  const knownNameOf = useCallback(
    (id: string) =>
      game.participants.find((p) => p.characterSheet.uuid === id)?.characterSheet.nickName ?? game.npcCards.get(id)?.nickName,
    [game.participants, game.npcCards],
  );
  const describeOwnDeclared = useCallback((d: DeclaredAction) => describeDeclared(d, nameOf, gridKind), [nameOf, gridKind]);
  const { notices: statusNotices, dismiss: dismissStatusNotice, lastGain } = usePlayerStatusNotices({
    statusEffects: state.statusEffects,
    fullStateSeq: state.fullStateSeq,
    cancelledOwn: state.cancelledOwn,
    characters: actorChoices,
    knownNameOf,
    describeDeclared: describeOwnDeclared,
    dismissCancelledOwn: combat.dismissCancelledOwn,
  });

  return (
    <>
      <MatchStageTemplate
        panelOpen={panelOpen}
        asideMode={asideMode}
        asideCloseInstant={asideCloseInstant}
        panelWide={!sheetAsZone && railActive === "ficha" && !!actorId}
        columnWidth={PLAYER_COLUMN_WIDTH}
        // Spec §4: véu só quando o painel não pede toque no mapa (regra em playerPanelDismissible).
        // O cartão não tem véu: peça e parede continuam tocáveis com ele aberto.
        panelDismissible={!card && playerPanelDismissible({ railActive, hasActor: !!actorId, picking })}
        onDismissPanel={closePanel}
        playerRail
        panelCard={card}
        cardCompact={picking}
        onCollapseCard={collapseCard}
        onCardFocusLost={focusActionItem}
        onCardShownChange={setCardShown}
        onPanelCover={setMapCover}
        sheet={
          sheetAsZone ? (
            <MatchSheetPanel token={token} sheetUuid={actorId} liveVitals={actorId ? state.vitals[actorId] : undefined} />
          ) : undefined
        }
        sheetOpen={sheetOpen}
        onDismissSheet={() => setSheetOpen(false)}
        onSheetFocusLost={focusSheetItem}
        onDismissAside={() => setAsideOpen(false)}
        onToggleAsideWidth={layout.asideNarrow ? toggleAsideWidth : undefined}
        onDismissExpandedAside={dismissExpandedAside}
        topbar={
          <MatchTopBar
            scene={state.scene}
            roundMode={state.roundMode}
            status={combat.status}
            onReconnect={combat.reconnect}
            asideOpen={asideOpen}
            onToggleAside={() => setAsideOpen((o) => !o)}
          />
        }
        rail={
          <RailNav
            items={railItems}
            active={railActive}
            panelOpen={panelOpen}
            onSelect={handleRailSelect}
            send={
              cardOpen || (card && cardShown)
                ? {
                    itemId: "acao",
                    label: "Enviar ação",
                    // Descendo, o botão mantém o aspecto normal (a pessoa não o tocou); só o envio é ignorado (`onSend`).
                    // Fora de ação o botão fica cinza também na descida do cartão (o bloqueio chegou com ele aberto).
                    disabled: (cardOpen || !!locked) && sendBlocked({ ...blockedInput, unavailableReason: composerUnavailable }),
                    onSend: () => {
                      if (!cardOpen || sendHeld()) return;
                      game.declare();
                      markClosed();
                      setPanelOpen(false);
                    },
                  }
                : undefined
            }
          />
        }
        panel={
          !sheetAsZone && railActive === "ficha" ? (
            <MatchSheetPanel token={token} sheetUuid={actorId} liveVitals={actorId ? state.vitals[actorId] : undefined} />
          ) : actorId ? (
            <PlayerActionPanel
              subject={headSubject}
              subjectStatuses={headStatuses}
              subjectIsMine={headIsMine}
              vitals={headVitals}
              targetIds={actTargets}
              subjectOf={subjectOf}
              onFocus={focusTarget}
              showFoot={!layout.stacked}
              unavailableReason={composerUnavailable}
              moveBlockedReason={moveBlockedReason}
              moveHoldReason={moveHoldReason}
              attackHoldReason={attackHoldReason}
              onDeclare={game.declare}
              canDeclare={game.canDeclare}
              blockedReason={game.blockedReason}
              controls={controls}
              card={card}
              actorChoices={actorChoices}
              actorId={actorId}
              onChooseActor={setChosenActor}
              draft={composer.draft}
              resolved={composer.resolved}
              verdict={composer.verdict}
              catalogue={catalogue}
              defaultCategory={defaultMoveCategory(state)}
              nameOf={nameOf}
              bars={state.bars}
              onDraftChange={handleDraftChange}
            />
          ) : (
            <PanelMessage>Você não tem personagem nesta partida.</PanelMessage>
          )
        }
        stage={
          <>
            <CanvasWrapper ref={canvasRef}>
              {game.isLoading ? (
                <MapLoadingMessage>Carregando mapa…</MapLoadingMessage>
              ) : game.boardPending ? (
                // O mapa está anexado, mas o tabuleiro da partida ainda não chegou: diz o porquê,
                // sem desenhar o mapa da campanha no lugar.
                <BoardWaitNotice boardUnavailable={game.boardUnavailable} status={combat.status} />
              ) : boardMap && width > 0 && height > 0 ? (
                <TacticalMapViewer
                  key={game.mapRevision}
                  cameraRole="player"
                  map={boardMap}
                  fog={live.fog}
                  width={width}
                  height={height}
                  npcMap={game.pieceIdentities}
                  // Na escolha da casa da fuga a parede não é tocável: o toque é da fuga.
                  onWallClick={actorId && !picking ? handleWallTap : undefined}
                  onWallLongPress={actorId && !picking ? handleWallHold : undefined}
                  isWallTappable={isActorWallTappable}
                  piecesInteractive
                  draggablePieceIds={NO_DRAG}
                  suppressPanOnPiecePress
                  // Na escolha da casa da fuga o toque na peça não marca alvo, e os anéis e a
                  // intenção do compositor leriam como parte da fuga: somem com ela (como no mestre).
                  onPieceSelect={picking ? undefined : handlePieceTap}
                  onPieceLongPress={picking ? undefined : handlePieceHold}
                  selectedPieceId={composer.actorPiece?.id}
                  targetPieceIds={picking ? undefined : composer.targetPieceIds}
                  dimmedCharacterIds={deadIds}
                  activePieceId={game.openTurnPieceId}
                  intentPreview={picking ? undefined : composer.preview}
                  intentGhosts={game.ghosts}
                  highlightHoverSlot={!!actorId}
                  fitRequest={game.fitRequest}
                  fitFocusSlots={myPieceSlots}
                  fitInsetBottom={mapCover}
                  onEmptySlotClick={handleSlotTap}
                  onViewportTransform={game.setViewport}
                />
              ) : !map ? (
                <NoMapMessage>Nenhum mapa anexado a esta partida.</NoMapMessage>
              ) : null}
            </CanvasWrapper>
            <MapEdgeGlow gain={lastGain} events={state.events} myActorIds={myActorIds} />
            <PieceAnchoredLayer
              viewport={game.viewport}
              grid={map?.grid}
              pieces={game.pieceByCharacter}
              items={anchoredItems}
              width={width}
              height={height}
            />
            <LiveClockPill store={clockStore} interactive={false} />
            <GeneralBar
              bars={state.bars}
              roundMode={state.roundMode}
              openTurnActorId={state.openTurn?.actorId}
              nameOf={nameOf}
              highlightActorIds={myActorIds}
            />
            <StageNotices>
              <MatchErrorBanner error={state.lastError} onDismiss={combat.dismissError} />
              <ClockNotice change={state.clock.lastChange} changeSeq={state.clock.changeSeq} />
              <LostDeclaredNotice
                count={state.lostDeclared.length}
                restoredCount={state.lostDeclared.filter((d) => d.draftRestored).length}
                onDismiss={combat.dismissLostDeclared}
              />
              {statusNotices.map((n) => (
                <StageNotice
                  key={n.key}
                  parts={n.parts}
                  tone={n.tone}
                  strong={n.strong}
                  effects={n.effects}
                  durationMs={n.durationMs}
                  onClose={() => dismissStatusNotice(n.key)}
                />
              ))}
            </StageNotices>
            {map && controls.pick && (
              <MapHint>{verb} na casa para onde {nameOf(controls.pick.actorId)} escapa.</MapHint>
            )}
            {card && !panelOpen && !sheetOpen && !picking && !showReactionHint && !composerClosed && awaiting && (
              <MapHint>{verb} num espaço do mapa para escolher o destino.</MapHint>
            )}
            {showReactionHint && (
              <MapHintButton type="button" onClick={showReactionSection}>
                Você é alvo — reaja no painel.
              </MapHintButton>
            )}
            {map && (
              <MapCornerStack>
                {controls.pick && (
                  <MapCornerStackButton type="button" aria-label="Cancelar a escolha da casa da fuga" onClick={cancelPick}>
                    × Cancelar
                  </MapCornerStackButton>
                )}
                <MapCornerStackButton type="button" onClick={game.refit}>Enquadrar</MapCornerStackButton>
              </MapCornerStack>
            )}
          </>
        }
        aside={
          <AsideTabs
            defaultTab="historico"
            historico={
              <HistoryTab
                rows={rows}
                nameOf={historyNames}
                gridKind={map?.grid.kind ?? "square"}
                loadFailed={historyFailed}
                declared={state.declared}
                onCancel={cancelDeclared}
              />
            }
            personagens={
              <MatchCharactersSidebar
                fluid
                gameStarted
                participants={visibleParticipants}
                isMaster={false}
                ownPlayerUuid={user?.uuid}
                statusEffects={state.statusEffects}
                onSelectCharacterSheet={selectCharacterSheet}
              />
            }
          />
        }
      />
      {showLockBalloon && locked && (
        <ActionLockBalloon
          anchorRef={actionItemRef}
          effect={locked}
          placement={layout.stacked ? "above" : "beside"}
          onClose={closeLockBalloon}
          onDismissOutside={dismissLockBalloonOutside}
        />
      )}
      <ReactionDialogHost token={token} matchId={matchId} controls={controls} nameOf={nameOf} />
      <CancelDeclaredDialog
        pending={cancelPending}
        nameOf={nameOf}
        gridKind={map?.grid.kind ?? "square"}
        showSwapCost={state.roundMode === "Race"}
        stacked={cancelPending ? stackedAfter(cancelPending.id, game.chainMoves).map((m) => m.summary) : []}
        canConfirm={combat.status === "connected"}
        onConfirm={() => {
          if (cancelPending) combat.send.cancelAction(cancelPending.id);
          setCancelling(null);
        }}
        onKeep={() => setCancelling(null)}
      />
    </>
  );
}

