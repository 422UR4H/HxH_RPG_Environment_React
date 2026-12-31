// A tela do mestre. Mesma mesa do jogador (`useGameTable`), com o que é do mestre: a fila,
// a regência (abrir, fechar, regime), agir por um NPC — que ele escolhe tocando no NPC ou
// na lista do painel "Agir" —, o modo Arrumar, em que arrasta, põe e tira peças (F12), a
// escolha de onde cai a fuga que falhou (F14) e as reações (Fase 7): reagir pelo NPC alvo e
// dar a palavra a cada reação esperando, na ordem que o mestre quiser.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { usePresence } from "../hooks/usePresence";
import { useResizeObserver } from "../hooks/useResizeObserver";
import { useLatestCallback } from "../hooks/useLatestCallback";
import usePointerVerb from "../hooks/usePointerVerb";
import { useCombatCatalogue } from "../hooks/useCombatCatalogue";
import { useMatchHistory } from "../hooks/useMatchHistory";
import { useGameTable } from "../features/match/combat/useGameTable";
import { defaultMoveCategory } from "../features/match/combat/defaultMoveCategory";
import { useReactionControls } from "../features/match/combat/useReactionControls";
import { usePiecePerspective } from "../features/match/combat/usePiecePerspective";
import { boardThroughPiece } from "../features/match/combat/piecePerspective";
import { useStageOverlays } from "../features/match/combat/useStageOverlays";
import { queueIsSplit, useMatchLayout } from "../features/match/combat/useMatchLayout";
import MatchStageTemplate from "../components/templates/MatchStageTemplate";
import { MOTION_CLOSE_MS, MOTION_FALLBACK_MS } from "../styles/motion";
import { prefersReducedMotion } from "../utils/prefersReducedMotion";
import { useShownAsideMode } from "../components/templates/useShownAsideMode";
import { MASTER_COLUMN_WIDTH } from "../components/templates/MatchStageTemplate.styles";
import MatchTopBar from "../features/match/combat/MatchTopBar";
import { ArrangePanel, HeaderRound } from "../features/match/combat/MasterControls";
import type { WsError } from "../features/match/combat/combatErrorMessages";
import { actorWallVerbs } from "../features/match/combat/wallVerbs";
import type { MasterWallKind } from "../features/match/combat/wallVerbs";
import RailNav from "../features/match/combat/RailNav";
import type { RailNavItem } from "../features/match/combat/RailNav";
import AsideTabs, { type AsideTab } from "../features/match/combat/AsideTabs";
import { useDeferredRestore } from "../features/match/combat/useDeferredRestore";
import AsideDropTab from "../features/match/combat/AsideDropTab";
import { releasedOnDropTab, useAsideDropPeek } from "../features/match/combat/useAsideDropPeek";
import GeneralBar from "../features/match/combat/GeneralBar";
import { LiveClockPanel } from "../features/match/clock/ClockPanel";
import { LiveClockPill } from "../features/match/clock/ClockPill";
import ClockAccount from "../features/match/clock/ClockAccount";
import { dyingParts } from "../features/match/clock/accountModel";
import { DyingNotice, RealTimeAlertNotice } from "../features/match/clock/ClockNotice";
import StartTimeDialog from "../features/match/clock/StartTimeDialog";
import { LiveEndMatchDialog } from "../features/match/clock/EndMatchDialog";
import { endMatchBlockReason, isMatchOver } from "../features/match/clock/endMatch";
import { useMatchEndedRedirect } from "../features/match/clock/useMatchEndedRedirect";
import { useMatchDetails } from "../hooks/useMatchDetails";
import { useStoryClockStore } from "../features/match/clock/storyClockStore";
import MasterActPanel from "../features/match/combat/MasterActPanel";
import { useFocusedTarget } from "../features/match/combat/panelFocus";
import { pieceVitals, useFocusVitals, withLiveVitals } from "../features/match/combat/useFocusVitals";
import { deadCharacterIds } from "../features/match/status/statusCatalog";
import { useStableSet } from "../features/match/status/useStableSet";
import { usePieceStackItems } from "../features/match/status/usePieceStackItems";
import { playerNameFromParticipants } from "../features/match/status/statusVisibility";
import type { StatusOwner } from "../features/match/status/statusVisibility";
import ReleaseNotices from "../features/match/status/ReleaseNotices";
import { needsRemoveDialog } from "../features/match/status/form/removeStatus";
import MasterStatusEditor from "../features/match/status/form/MasterStatusEditor";
import type { StatusScreen } from "../features/match/status/form/MasterStatusEditor";
import HistoryTab from "../features/match/combat/HistoryTab";
import { historyRows } from "../features/match/combat/historyRows";
import { historyNameOf } from "../features/match/combat/historyLines";
import RevealDialog, { REVEAL_FOR_ALL_TITLE } from "../features/match/status/RevealDialog";
import type { RevealTarget } from "../features/match/status/RevealDialog";
import { NO_STATUS_EFFECTS } from "../features/match/combat/combatReducer";
import type { DeclaredAction } from "../features/match/combat/combatReducer";
import CancelDeclaredDialog from "../features/match/combat/CancelDeclaredDialog";
import { stackedAfter } from "../features/match/combat/moveChain";
import { useQueueStatuses } from "../features/match/status/useQueueStatuses";
import MasterQueuePanel from "../features/match/combat/MasterQueuePanel";
import CloseTurnRefusedDialog from "../features/match/combat/CloseTurnRefusedDialog";
import MapChangeDialog from "../features/match/combat/MapChangeDialog";
import SceneChangeDialog from "../features/match/combat/SceneChangeDialog";
import { useSceneChangeFlow } from "../features/match/combat/useSceneChangeFlow";
import ArrangeConfirmDialog from "../features/match/combat/ArrangeConfirmDialog";
import type { Participant } from "../types/match";
import type { ArrangePending } from "../features/match/combat/ArrangeConfirmDialog";
import MapPickConfirm from "../features/match/combat/MapPickConfirm";
import type { MasterActionPayload, StatusEffect } from "../features/match/combat/combatMessages";
import { sceneTitle } from "../features/match/combat/sceneLabels";
import MatchTabPanel from "../features/match/combat/MatchTabPanel";
import MatchErrorBanner from "../features/match/combat/MatchErrorBanner";
import LostDeclaredNotice from "../features/match/combat/LostDeclaredNotice";
import MatchSheetPanel from "../features/match/combat/MatchSheetPanel";
import ReactionDialogHost from "../features/match/combat/ReactionDialogHost";
import { useCombatAnchoredItems } from "../features/match/combat/anchoredItems";
import PieceAnchoredLayer from "../features/match/combat/PieceAnchoredLayer";
import usePiecesOnScreen from "../features/match/combat/usePiecesOnScreen";
import type { PieceAnchoredItem } from "../features/match/combat/PieceAnchoredLayer";
import MasterCharactersTab from "../features/match/combat/MasterCharactersTab";
import { BoardWaitNotice } from "../features/match/combat/BoardWaitNotice";
import TacticalMapViewer from "../features/tactical-map/TacticalMapViewer";
import {
  CanvasWrapper, MapHint, MapHintButton, MapLoadingMessage, NoMapMessage,
  StageNotices,
} from "../features/match/combat/mapCanvasStyles";
import { MapCornerStack, MapCornerStackButton } from "../features/tactical-map/stage/mapCornerStyles";
import { isSameSlot, slotScreenInradius, slotToTriple, tripleToSlot } from "../features/tactical-map/utils/coords";
import { PieceDragGhostPortal } from "../features/tactical-map/PieceDragGhost";
import { usePointerGhost } from "../features/match/usePointerGhost";
import type { SlotTriple } from "../features/tactical-map/utils/coords";
import type { IntentPreview } from "../features/tactical-map/utils/intentGeometry";
import type { SlotCoord, WallSegment } from "../types/tacticalMap";

type Props = {
  token: string;
  campaignId?: string;
  matchId?: string;
};

// As seções do painel do mestre. A "Ficha" não é uma delas: ela é a folha/caixa, fora do painel.
// Com a fila fixa (`queueIsSplit`) a "fila" sai da navegação. A lista de personagens só mora no Histórico.
type MasterSection = "fila" | "agir" | "partida";

// Só o Arrumar permite arrastar peças. A soltura envia a ação e a peça anda com `piece_moved`.
const NO_DRAG = new Set<string>();

// Onde a soltura caiu: o elemento debaixo do ponto, não o `target` do evento. No toque o
// navegador prende o ponteiro ao elemento do pointerdown (captura implícita), então o
// pointerup de um card arrastado chega com target = o card, mesmo com o dedo sobre o mapa.
// A peça fantasma tem pointer-events: none e não atrapalha o teste de ponto.
function releasedInside(el: HTMLElement | null, e: PointerEvent): boolean {
  if (!el) return false;
  const hit = document.elementFromPoint?.(e.clientX, e.clientY) ?? (e.target as Node | null);
  return !!hit && el.contains(hit);
}

// Soltar sobre a lista de Personagens ou sobre a aba de soltura da borda do palco é soltar na lista.
// Com o Histórico aberto na aba Personagens (`listShown`), a soltura em qualquer ponto dele vale também:
// o dedo que acabou de abri-lo pela aba fica na borda, fora da lista propriamente dita (barra de rolagem, abas).
function releasedOnList(list: HTMLElement | null, e: PointerEvent, listShown: boolean): boolean {
  if (releasedInside(list, e) || releasedOnDropTab(e)) return true;
  const hit = document.elementFromPoint?.(e.clientX, e.clientY) ?? (e.target as Element | null);
  return listShown && !!hit?.closest("[data-aside-zone]");
}

/**
 * O que um gesto no mapa do mestre significa. "play" é o da Fase 6 (tocar escolhe ator/alvo,
 * segurar marca alvos). "fallPick" (F14): um toque num slot vazio escolhe onde cai a fuga que
 * falhou. "reactionPick" (Fase 7): um toque num slot vazio é a casa para onde o NPC escapa — e
 * envia a reação. Um modo por vez: arrastar e segurar na mesma peça brigam no toque.
 */
type BoardMode = "play" | "arrange" | "fallPick" | "reactionPick";

// Sem alvo, a mesma lista vazia a cada render: o painel (memo) não re-renderiza por causa dela.
const NO_TARGETS: string[] = [];

/** O `enqueue_master_action` de peça do contrato (B9/B14): um id só, o da ficha. */
function arrangePayload(p: ArrangePending): MasterActionPayload {
  return p.kind === "remove"
    ? { targetIds: [p.characterId], remove: {} }
    : { targetIds: [p.characterId], move: { position: p.to } };
}

// Estado de um arraste com fantasma: quem, o diâmetro na tela e onde o ponteiro estava.
type GhostDrag = { id: string; avatarUrl?: string | null; size: number; x: number; y: number };

// Os comandos de status das telas da F4: a recusa deles é mostrada na própria tela, não no aviso do palco.
const STATUS_SENT_TYPES: ReadonlySet<string> = new Set(["apply_status_effect", "edit_status_effect", "remove_status_effect"]);

export default function GameMasterPage({ token, campaignId, matchId }: Props) {
  const canvasRef = useRef<HTMLDivElement | null>(null);
  const sheetItemRef = useRef<HTMLButtonElement>(null);
  const focusSheetItem = useCallback(() => sheetItemRef.current?.focus({ preventScroll: true }), []);
  const { width, height } = useResizeObserver(canvasRef);
  const verb = usePointerVerb();

  const [actorId, setActorId] = useState<string | undefined>(undefined);
  const [inspectedId, setInspectedId] = useState<string | undefined>(undefined);
  const [sheetId, setSheetId] = useState<string | undefined>(undefined);

  const game = useGameTable({ token, campaignId, matchId, declaredSource: "queue", actorId });
  const { combat, composer, live, map, nameOf, participants, subjectOf } = game;
  const { state } = combat;
  // Relógio da história: só o mestre escala a atenção; a pílula abre e fecha o painel. O tique
  // vive no store: só os widgets que o assinam re-renderizam, não a página.
  const clockStore = useStoryClockStore(state.clock, { escalate: true });
  const [changingMap, setChangingMap] = useState(false);
  if (changingMap && (combat.status !== "connected" || state.openTurn != null)) setChangingMap(false);
  const [clockOpen, setClockOpen] = useState(false);
  const clockPresence = usePresence(clockOpen);
  const dying = useMemo(() => state.dyingWarning?.characterIds.length
    ? dyingParts(state.dyingWarning.characterIds, nameOf)
    : null, [state.dyingWarning, nameOf]);
  const clockAnchorRef = useRef<HTMLDivElement | null>(null);
  // Sem hora inicial a partida não anda: o diálogo é obrigatório e só some quando o servidor
  // manda um `storyAt` (estado completo ou clock_changed) — por isso não há flag local.
  const { data: matchDetails } = useMatchDetails(token, matchId);
  const startTimePending = state.clock.value?.storyAt === null;
  const startTimeError = startTimePending && state.lastError?.sentType === "set_clock_start" ? state.lastError : null;
  // Duplo clique em "Começar": o 2º envio recusa com clock_already_set depois de o 1º ter dado
  // certo — não é erro para o mestre.
  const staleClockStartError =
    !startTimePending && state.lastError?.sentType === "set_clock_start" && state.lastError.code === "clock_already_set";
  const gridKind = map?.grid.kind ?? "square";

  const { data: catalogue } = useCombatCatalogue(token, actorId);

  // A aba Histórico: o REST (a query que useGameTable invalida a cada mensagem que muda o
  // histórico — turno fechado, cena, regime, round, master action — a cada mexida no tabuleiro
  // entre turnos e a cada match_full_state), com os eventos ao vivo que ele ainda não cobre por cima.
  const { data: historyData, isError: historyFailed } = useMatchHistory(token, matchId);
  const rows = useMemo(
    () => historyRows(historyData?.history, state.events, historyData?.fetchStartedAt, state.openTurn?.turnId, state.cancelCauses, state.statusEffects),
    [historyData, state.events, state.openTurn, state.cancelCauses, state.statusEffects],
  );
  // Os nomes do histórico: primeiro o `characters` que o servidor mandou, depois o da página.
  const historyCharacters = historyData?.history.characters;
  const historyNames = useMemo(() => historyNameOf(historyCharacters, nameOf), [historyCharacters, nameOf]);
  // "Revelar" (R19): o alvo do diálogo; `setRevealTarget` é estável, então o EventStream (memo) não refaz.
  const [revealTarget, setRevealTarget] = useState<RevealTarget | null>(null);
  const openReveal = useCallback(
    (effectId: string) => setRevealTarget({ effectId, title: REVEAL_FOR_ALL_TITLE }),
    [],
  );
  const closeReveal = useCallback(() => setRevealTarget(null), []);
  // R20: tirar o Escondido pergunta se revela o que o personagem fez escondido (o editor só avisa o que saiu).
  const onStatusRemoved = useLatestCallback((effect: StatusEffect, characterId: string) => {
    if (effect.kind !== "hidden") return;
    setRevealTarget({
      effectId: effect.id, title: `Revelar o que ${nameOf(characterId)} fez escondido?`, cancelLabel: "Agora não",
    });
  });

  // Só NPC (sem jogador) na partida pode ser ator do mestre — o servidor recusa o resto.
  const npcs = useMemo(
    () => participants.filter((p) => !p.characterSheet.playerUuid),
    [participants],
  );
  const npcIds = useMemo(() => new Set(npcs.map((p) => p.characterSheet.uuid)), [npcs]);

  // ─── Reações (spec §4.5–§4.7) ──────────────────────────────────────────────
  // O mestre reage pelos NPCs que são alvo da ação aberta: os mesmos botões do jogador, ao
  // lado da peça e no topo da Fila; a fuga arma a escolha da casa (o modo "reactionPick").
  const controls = useReactionControls({
    state,
    mine: npcIds,
    boardPieces: game.boardPieces,
    send: combat.send,
    fullStateSeq: game.fullStateSeq,
  });
  const { onSlotForPick, cancelPick } = controls;

  const layout = useMatchLayout({ columnWidth: MASTER_COLUMN_WIDTH, queue: true });
  const split = queueIsSplit(layout);
  // Quanto do pé do mapa a cabeça do painel cobre (empilhado, com alguém no círculo).
  const [mapCover, setMapCover] = useState(0);
  const [section, setSection] = useState<MasterSection>("fila");
  // Com a fila fixa só Agir e Partida moram no painel; qualquer outra seção cai em Agir.
  const shownSection: MasterSection = split ? (section === "partida" ? "partida" : "agir") : section;
  // A ficha: a folha (empilhado), no lugar da coluna ou a caixa sobre o mapa. Do mestre é a do último personagem
  // que ele tocou, escolheu ou abriu pelo card; sem nenhum, "Ficha" espera uma peça.
  const [sheetWaiting, setSheetWaiting] = useState(false);
  const [lastCharacterId, setLastCharacterId] = useState<string | undefined>(undefined);
  // Cancelar uma ação declarada: o pedido espera a confirmação; se a linha deixa de estar
  // "na fila" com o diálogo aberto (abriu no meio-tempo), o diálogo fecha sozinho.
  const [cancelling, setCancelling] = useState<DeclaredAction | null>(null);
  const cancelPending =
    state.declared.find((d) => d.id === cancelling?.id && d.status === "queued") ?? null;
  const {
    asideOpen, asideCloseInstant, asideMode, setAsideOpen, toggleAsideWidth, dismissExpandedAside, sheetOpen, setSheetOpen, closeAsideIfDrawer, peekAside,
  } = useStageOverlays({
    columnWidth: MASTER_COLUMN_WIDTH,
    queue: true,
    panelFixed: true,
  });
  const shownAsideMode = useShownAsideMode(asideMode);
  // As paredes que o mestre tocou SEM NPC escolhido: o card "Ação do Mestre" no Agir. Tocar
  // troca a seleção; segurar junta (o terremoto). Guarda ids — o card lê as paredes ao vivo.
  const [masterWallIds, setMasterWallIds] = useState<string[]>([]);
  // Nova cena: em combate pede o resumo ao abrir; fecha quando a cena troca (a recusa fica nele).
  const sceneFlow = useSceneChangeFlow({
    scene: state.scene,
    combatSummary: state.combatSummary,
    lastError: state.lastError,
    requestCombatSummary: combat.send.requestCombatSummary,
    changeScene: combat.send.changeScene,
  });
  const sceneDialog = sceneFlow.open;

  // ─── Encerrar partida (spec 2026-11-08 §5) ─────────────────────────────────
  // Guarda o erro que já estava no estado ao abrir: só a recusa do `end_match` desta abertura
  // aparece no diálogo. O diálogo não fecha sozinho: o fim tira o mestre da mesa.
  const [endMatchOpened, setEndMatchOpened] = useState<{ error: WsError | null } | null>(null);
  const endMatchError =
    endMatchOpened && state.lastError !== endMatchOpened.error && state.lastError?.sentType === "end_match"
      ? state.lastError
      : null;
  const endMatchBlocked = endMatchBlockReason({
    sceneCategory: state.scene?.category,
    openTurn: state.openTurn != null,
    storyAt: state.clock.value?.storyAt,
  });
  const openEndMatch = useLatestCallback(() => setEndMatchOpened({ error: state.lastError }));
  useMatchEndedRedirect({
    token,
    campaignId,
    matchId,
    matchEnded: state.matchEnded,
    ended: isMatchOver({ matchEnded: state.matchEnded, status: combat.status, lastError: state.lastError }),
  });

  // ─── Arrumar (F12) ─────────────────────────────────────────────────────────
  const [boardMode, setBoardMode] = useState<BoardMode>("play");
  const arranging = boardMode === "arrange";
  const [arrangePending, setArrangePending] = useState<ArrangePending | null>(null);
  const [arrangePieceId, setArrangePieceId] = useState<string | undefined>(undefined);
  const [placingId, setPlacingId] = useState<string | undefined>(undefined);
  // O arraste do card também funciona fora do Arrumar. Só nesse caso pede confirmação.
  const [cardDrag, setCardDrag] = useState<GhostDrag | null>(null);
  const clearCardDrag = useCallback(() => setCardDrag(null), []);
  const cardGhostRef = usePointerGhost(cardDrag);
  // Arrumar: uma peça está sendo arrastada para fora do mapa (acende a lista de Personagens).
  const [draggingPieceId, setDraggingPieceId] = useState<string | null>(null);
  // O fantasma da peça arrastada no Arrumar: o PiecesLayer a esconde da cena e conta conosco para desenhá-la.
  const [pieceDrag, setPieceDrag] = useState<GhostDrag | null>(null);
  const pieceGhostRef = usePointerGhost(pieceDrag);
  // Os dois handlers do arraste de peça são estáveis: o PiecesLayer reassina os ouvintes a cada
  // troca de identidade deles, e um estado ao vivo mudando no meio do arraste não pode fazer isso.
  const handlePieceDragEnd = useCallback(() => {
    setDraggingPieceId(null);
    setPieceDrag(null);
  }, []);
  const asideListRef = useRef<HTMLDivElement | null>(null);

  // ─── Onde cai a fuga que falhou (F14) ──────────────────────────────────────
  const fallPicking = boardMode === "fallPick";
  // O alvo (a ficha) cuja fuga está falhando, e o slot tocado que espera confirmação.
  const [choosingFall, setChoosingFall] = useState<string | null>(null);
  const [fallPending, setFallPending] = useState<SlotTriple | null>(null);

  // O que os modos guardam, largado. A escolha da casa da fuga mora em `useReactionControls`
  // e é limpa à parte: armá-la passa por aqui sem se derrubar.
  const clearModeState = useCallback(() => {
    setArrangePending(null);
    setArrangePieceId(undefined);
    setPlacingId(undefined);
    setChoosingFall(null);
    setFallPending(null);
    // Um arraste de peça em curso morre com o modo: o fantasma não pode sobrar na tela.
    setDraggingPieceId(null);
    setPieceDrag(null);
  }, []);
  // Sair de um modo é sair de todos: dois nunca estão ligados juntos.
  const exitBoardMode = useCallback(() => {
    setBoardMode("play");
    clearModeState();
    cancelPick();
  }, [clearModeState, cancelPick]);
  const [asideTab, setAsideTab] = useState<AsideTab>("historico");
  const enterArrange = useLatestCallback(() => {
    exitBoardMode();
    setActorId(undefined);
    setInspectedId(undefined);
    setBoardMode("arrange");
    // O Arrumar ocupa o mapa e o painel: a ficha e a espera por uma peça ficam para depois.
    setSheetOpen(false);
    setSheetWaiting(false);
    if (asideOpen || game.boardPieces.length === 0) {
      setAsideTab("personagens");
      if (!asideOpen) setAsideOpen(true);
    }
  });
  const toggleArrange = arranging ? exitBoardMode : enterArrange;

  // Uma conexão pode começar em qualquer revisão, inclusive sem mapa. Só a mudança
  // de revisão depois do primeiro estado da sala ativa o Arrumar.
  const revision = live.livePieces !== null || game.fullStateSeq > 0 ? game.mapRevision : undefined;
  const previousRevision = useRef(revision);
  useLayoutEffect(() => {
    const previous = previousRevision.current;
    previousRevision.current = revision;
    if (previous != null && revision != null && revision > previous) enterArrange();
  }, [revision, enterArrange]);
  const chooseFallSlot = useCallback(
    (targetId: string) => {
      exitBoardMode();
      setActorId(undefined);
      setInspectedId(undefined);
      setChoosingFall(targetId);
      setBoardMode("fallPick");
    },
    [exitBoardMode],
  );

  // O `edit_action` nomeia a REAÇÃO de fuga, não o alvo: o id dela vem do cálculo do turno
  // aberto. Sem ele — o turno fechou, a reação sumiu — não há o que escolher, e o modo cai.
  const fallReactionId = choosingFall
    ? state.openResolution?.targets.find((t) => t.targetId === choosingFall)?.reaction?.reactionId
    : undefined;
  if (fallPicking && !fallReactionId) exitBoardMode();

  // ─── Para onde o NPC escapa (Fase 7, §4.6) ─────────────────────────────────
  // A escolha mora em `useReactionControls`; o modo do tabuleiro a segue. Armá-la sai dos
  // outros modos; ela cair sozinha (o turno mudou, a reconexão) volta a jogar.
  const reactionPick = controls.pick;
  const reactionPicking = boardMode === "reactionPick";
  if (reactionPick && !reactionPicking) {
    clearModeState();
    setBoardMode("reactionPick");
  } else if (!reactionPick && reactionPicking) {
    setBoardMode("play");
  }
  // Esperando uma peça para a ficha: entrar na escolha da casa (queda ou fuga) desiste da espera,
  // senão a dica some e "Ficha" fica marcada sem nada acontecendo.
  if ((fallPicking || reactionPicking) && sheetWaiting) setSheetWaiting(false);
  const reactionPiece = reactionPick ? game.pieceByCharacter.get(reactionPick.actorId) : undefined;
  // O toque envia: sem preview nem confirmação (decisão 6). O modo cai quando o `pick` some.
  const handleReactionSlot = useCallback((slot: SlotCoord) => { onSlotForPick(slot); }, [onSlotForPick]);

  // O Esc é do modo só quando não é de outra coisa: outro diálogo aberto ou um campo de texto
  // com foco ficam com ele. Os diálogos de confirmação do próprio modo não contam.
  const otherDialogOpen =
    changingMap || sceneDialog || state.pendingCloseTurn != null || controls.dialog != null;
  useEffect(() => {
    if (boardMode === "play" || otherDialogOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      const t = e.target;
      if (t instanceof HTMLInputElement || t instanceof HTMLTextAreaElement || t instanceof HTMLSelectElement) return;
      if (t instanceof HTMLElement && t.isContentEditable) return;
      exitBoardMode();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [boardMode, otherDialogOpen, exitBoardMode]);

  // O placer do Pixi trata como "pôr" qualquer pointerup dentro da CAIXA do canvas — inclusive
  // um toque no Enquadrar, na barra geral ou num aviso, que flutuam por cima dele. Sem mexer na
  // zona Pixi: com o chip armado, um ouvinte de captura (roda antes do da janela, que o placer
  // usa) anota se a soltura caiu no mapa mesmo; o `onNpcPlaced` de uma que não caiu é descartado.
  const releaseOnMapRef = useRef(false);
  // O Histórico mostra a lista de Personagens (lido pelos ouvintes de soltura sem reassiná-los).
  const listShownRef = useRef(false);
  const cardDragging = cardDrag != null;
  useEffect(() => {
    if (!(arranging && placingId) && !cardDragging) return;
    const onUp = (e: PointerEvent) => {
      releaseOnMapRef.current = releasedInside(canvasRef.current, e);
    };
    window.addEventListener("pointerup", onUp, { capture: true });
    return () => {
      window.removeEventListener("pointerup", onUp, { capture: true });
      releaseOnMapRef.current = false;
    };
  }, [arranging, placingId, cardDragging]);

  // Arrumar, peça → lista de Personagens: o Pixi só diz "soltou fora do canvas"; quem diz se foi
  // sobre a lista é este ouvinte de captura (roda antes do da janela, onde o Pixi decide).
  const releaseOnListRef = useRef(false);
  const pieceDragging = draggingPieceId != null;
  const sendArrangement = useLatestCallback((action: ArrangePending) => {
    if (combat.status !== "connected") return;
    if (combat.send.masterAction(arrangePayload(action)) && action.kind === "remove") {
      setArrangePieceId(undefined);
    }
  });
  const removeDraggedPiece = useLatestCallback((id: string) => {
    const piece = game.boardPieces.find((p) => p.id === id);
    if (piece?.characterId) sendArrangement({ kind: "remove", characterId: piece.characterId });
  });
  useEffect(() => {
    if (!arranging || !draggingPieceId) return;
    const onUp = (e: PointerEvent) => {
      releaseOnListRef.current = releasedOnList(asideListRef.current, e, listShownRef.current);
      // A captura é a única origem da remoção. O Pixi pode interpretar a mesma
      // soltura como movimento ou como saída do canvas.
      if (releaseOnListRef.current) removeDraggedPiece(draggingPieceId);
    };
    window.addEventListener("pointerup", onUp, { capture: true });
    return () => {
      window.removeEventListener("pointerup", onUp, { capture: true });
      releaseOnListRef.current = false;
    };
  }, [arranging, draggingPieceId, removeDraggedPiece]);

  const dropDragging = cardDragging || (arranging && pieceDragging);
  const listShown = asideOpen && asideTab === "personagens";
  useEffect(() => {
    listShownRef.current = listShown;
  }, [listShown]);
  const tabBeforePeek = useRef<AsideTab>("historico");
  // Fechando o que a aba abriu, o Histórico sai deslizando ainda mostrando Personagens: a aba de antes só
  // volta quando a saída acaba (sem animação, no ato). Reabrir pela aba nesse tempo cancela a volta, e a aba
  // que ia voltar vale como a "de antes" (não a que está à mostra).
  const tabRestore = useDeferredRestore<AsideTab>(setAsideTab);
  useAsideDropPeek({
    active: dropDragging,
    asideOpen,
    listShown,
    onOpen: () => {
      tabBeforePeek.current = tabRestore.cancel() ?? asideTab;
      setAsideTab("personagens");
      peekAside(true);
    },
    onSwitch: () => {
      tabBeforePeek.current = asideTab;
      setAsideTab("personagens");
    },
    onLeave: (via) => {
      if (via !== "opened") {
        setAsideTab(tabBeforePeek.current);
        return;
      }
      peekAside(false);
      const back = tabBeforePeek.current;
      tabRestore.schedule(back, prefersReducedMotion() ? 0 : MOTION_CLOSE_MS + MOTION_FALLBACK_MS);
    },
  });

  // Toda (re)conexão derruba o pedido ainda não confirmado: o tabuleiro que ele mirava pode
  // não ser mais o que o servidor tem.
  const [seenFullState, setSeenFullState] = useState(game.fullStateSeq);
  if (seenFullState !== game.fullStateSeq) {
    setSeenFullState(game.fullStateSeq);
    setArrangePending(null);
    setPlacingId(undefined);
    setFallPending(null);
    setChangingMap(false);
  }
  const [seenMap, setSeenMap] = useState(game.mapRevision);
  if (seenMap !== game.mapRevision) {
    setSeenMap(game.mapRevision);
    setMasterWallIds([]);
    setChoosingFall(null);
    setArrangePieceId(undefined);
    setCardDrag(null);
    setPieceDrag(null);
    setDraggingPieceId(null);
    setBoardMode("play");
  }

  const toggleSheet = useCallback(() => {
    if (sheetOpen) {
      setSheetOpen(false);
    } else if (sheetWaiting) {
      setSheetWaiting(false);
    } else if (lastCharacterId && participants.some((p) => p.characterSheet.uuid === lastCharacterId)) {
      // O último personagem pode ter saído da partida: sem ele, "Ficha" espera uma peça.
      setSheetId(lastCharacterId);
      setSheetOpen(true);
    } else {
      setSheetWaiting(true);
    }
  }, [sheetOpen, sheetWaiting, lastCharacterId, participants, setSheetOpen]);

  // No celular em pé abrir a gaveta cobre o mapa: abrir o Histórico também desiste da espera da ficha.
  const toggleAside = useCallback(() => {
    if (!asideOpen && layout.asideIsDrawer) setSheetWaiting(false);
    setAsideOpen((o) => !o);
  }, [asideOpen, layout.asideIsDrawer, setAsideOpen]);

  const handleRailSelect = useCallback(
    (id: string) => {
      // O Arrumar ocupa o painel: escolher outro item sai dele.
      if (arranging) exitBoardMode();
      if (id === "ficha") {
        toggleSheet();
        return;
      }
      setSheetWaiting(false);
      // Empilhado (celular ou tablet em pé), a folha cobre o painel; com colunas abaixo de 1280 px
      // e no celular deitado, a ficha ocupa o lugar da seção. Escolher outra seção fecha a ficha, senão nada mudaria na tela.
      if (layout.stacked || layout.sheetReplacesColumn) setSheetOpen(false);
      setSection(id as MasterSection);
    },
    [arranging, exitBoardMode, toggleSheet, layout.stacked, layout.sheetReplacesColumn, setSheetOpen],
  );

  const chooseActor = useCallback((id: string | undefined) => {
    setActorId(id);
    setInspectedId(undefined);
    setMasterWallIds([]);
    if (id) {
      setLastCharacterId(id);
      // Escolher um ator (pela lista do Agir) é voltar a jogar: sai da escolha de onde cai e
      // da casa da fuga (esta volta a "play" sozinha quando o `pick` some).
      setBoardMode((m) => (m === "fallPick" ? "play" : m));
      setChoosingFall(null);
      setFallPending(null);
      cancelPick();
      setSection("agir");
    }
  }, [cancelPick]);

  const pieceCharacter = useCallback(
    (pieceId: string) => game.boardPieces.find((p) => p.id === pieceId)?.characterId,
    [game.boardPieces],
  );

  // Sem ator: tocar num NPC da partida o escolhe; tocar em outro personagem o inspeciona
  // (destaca a peça e mostra-o no círculo do "Agir").
  // Com ator: tocar em alguém marca o alvo — inclusive o próprio ator, que é um alvo legítimo;
  // soltar o ator é desligar a etiqueta "agindo" ou tocar de novo nele em "Agir por".
  const handlePieceTap = useLatestCallback(
    (pieceId: string) => {
      const charId = pieceCharacter(pieceId);
      if (!charId) return;
      setLastCharacterId(charId);
      // Ficha aberta: todo toque no mapa só a fecha (na prática o véu já pega o toque).
      if (sheetOpen) {
        setSheetOpen(false);
        return;
      }
      // Esperando uma peça: este toque abre a ficha dela, e só isso.
      if (sheetWaiting) {
        setSheetId(charId);
        setSheetOpen(true);
        setSheetWaiting(false);
        return;
      }
      if (actorId) {
        composer.onCharacterTap(charId);
        return;
      }
      if (npcIds.has(charId)) {
        chooseActor(charId);
        return;
      }
      setInspectedId(charId);
      // Quem ele inspeciona aparece na seção "agir".
      setSection("agir");
    },
  );
  const handlePieceHold = useLatestCallback(
    (pieceId: string) => {
      // Ficha aberta: o véu já pega o toque, e o segurar só a fecharia (como o toque). Filtrar aqui, e
      // não tirar o handler, poupa o mapa de re-renderizar ao abrir e fechar a ficha.
      if (sheetOpen) {
        setSheetOpen(false);
        return;
      }
      const charId = pieceCharacter(pieceId);
      if (sheetWaiting) {
        setSheetWaiting(false);
        return;
      }
      if (charId && actorId) composer.onCharacterHold(charId);
    },
  );
  const handleSlotTap = useLatestCallback(
    (slot: SlotCoord) => {
      // Ficha aberta: o véu já pega o toque; filtrar aqui (e não tirar o handler) poupa o mapa de re-renderizar.
      if (sheetOpen) return;
      // Esperando uma peça, tocar fora de uma peça desiste.
      if (sheetWaiting) {
        setSheetWaiting(false);
        return;
      }
      if (actorId) composer.onSlotTap(slot);
    },
  );
  // Com NPC, o mestre age só pelo NPC: a parede é alvo do compositor, como para o jogador. Sem NPC,
  // é a mão do mestre: o card "Ação do Mestre" no Agir (nada de modal). Os dois nunca juntos.
  const handleWallTap = useLatestCallback(
    (wall: WallSegment) => {
      if (sheetOpen) {
        setSheetOpen(false);
        return;
      }
      if (sheetWaiting) {
        setSheetWaiting(false);
        return;
      }
      if (actorId) composer.onWallTap(wall);
      else setMasterWallIds([wall.id]);
      setSection("agir");
    },
  );
  const handleWallHold = useLatestCallback(
    (wall: WallSegment) => {
      if (sheetOpen) {
        setSheetOpen(false);
        return;
      }
      if (sheetWaiting) {
        setSheetWaiting(false);
        return;
      }
      if (actorId) {
        composer.onWallHold(wall);
        return;
      }
      setMasterWallIds((ids) => (ids.includes(wall.id) ? ids.filter((id) => id !== wall.id) : [...ids, wall.id]));
      setSection("agir");
    },
  );
  // Com NPC: o que o NPC faz com ela. Sem NPC: toda parede — o mestre lê a vida até da destruída.
  const isWallTappable = useCallback(
    (w: WallSegment) => (actorId ? actorWallVerbs(w).length > 0 : true),
    [actorId],
  );
  const masterWalls = useMemo(
    () => (actorId
      ? []
      : masterWallIds.map((id) => live.liveWalls.find((w) => w.id === id)).filter((w): w is WallSegment => !!w)),
    [actorId, masterWallIds, live.liveWalls],
  );
  // As paredes do card destacadas no mapa, como a parede-alvo do compositor.
  const masterWallPreview = useMemo<IntentPreview | undefined>(
    () => (masterWalls.length
      ? { auto: false, targets: [], targetWalls: masterWalls.map((w) => ({ p1: w.p1, p2: w.p2 })) }
      : undefined),
    [masterWalls],
  );

  useEffect(() => {
    if (!inspectedId) return;
    document.querySelector(`[data-testid="character-row-${inspectedId}"]`)?.scrollIntoView?.({ block: "nearest" });
  }, [inspectedId]);

  const liveParticipants = useMemo(
    () => withLiveVitals(participants, state.vitals),
    [participants, state.vitals],
  );

  // Quem está no círculo do painel: com ator, o alvo em foco (ou ele mesmo); sem ator, o inspecionado.
  const actTargets = composer.resolved.act?.targets ?? NO_TARGETS;
  const [focusedTarget, focusTarget] = useFocusedTarget(actTargets);
  const headId = actorId ? (focusedTarget ?? actorId) : inspectedId;
  const headSubject = useMemo(() => (headId ? subjectOf(headId) : undefined), [headId, subjectOf]);
  const headStatuses = (headSubject?.kind === "character" && state.statusEffects[headSubject.id]) || NO_STATUS_EFFECTS;
  const headVitals = useFocusVitals({
    token,
    subject: headSubject,
    allowed: true,
    participants,
    liveVitals: state.vitals,
  });
  // Desligar "agindo": solta o NPC e o deixa inspecionado.
  const releaseActor = useLatestCallback(() => {
    const id = actorId;
    chooseActor(undefined);
    setInspectedId(id);
  });

  // F2: NPCs da campanha (sem jogador) que ainda não são participantes — candidatos a
  // "pôr na partida" (`add_npc`).
  const participantIds = useMemo(() => new Set(participants.map((p) => p.characterSheet.uuid)), [participants]);
  const npcCandidates = useMemo(
    () =>
      [...live.npcMap.values()]
        .filter((cs) => !cs.playerUuid && !participantIds.has(cs.uuid))
        .map((cs) => ({ id: cs.uuid, sheet: cs })),
    [live.npcMap, participantIds],
  );

  // Peça no tabuleiro de quem não é participante: o servidor inscreve (B11) e avisa com
  // npc_added; se o aviso se perder, rebusca — uma vez por personagem, para não virar laço.
  const refetchedFor = useRef(new Set<string>());
  useEffect(() => {
    if (!game.participantsLoaded) return;
    const orphan = game.boardPieces.find(
      (p) => p.characterId && !participantIds.has(p.characterId) && !refetchedFor.current.has(p.characterId),
    );
    if (!orphan?.characterId) return;
    refetchedFor.current.add(orphan.characterId);
    void game.refetchParticipants();
  }, [game.boardPieces, game.participantsLoaded, participantIds, game]);

  // npc_already_in_match quer dizer "o NPC está na partida" (contrato, add_npc): só rebusca.
  useEffect(() => {
    if (state.lastError?.code !== "npc_already_in_match") return;
    void game.refetchParticipants();
    combat.dismissError();
  }, [state.lastError, game, combat]);

  const allPieceIds = useMemo(() => new Set(game.boardPieces.map((p) => p.id)), [game.boardPieces]);
  const arrangeSelected = arranging ? game.boardPieces.find((p) => p.id === arrangePieceId) : undefined;

  // Pôr: quem participa e não tem peça, e o NPC da campanha que ainda não participa (o
  // servidor o inscreve antes). Personagem de jogador fora da partida nunca — `not_participant`.
  const placeable = useMemo(() => {
    const onBoard = new Set(game.boardPieces.map((p) => p.characterId));
    return [
      ...participants
        .filter((p) => !onBoard.has(p.characterSheet.uuid))
        .map((p) => ({ id: p.characterSheet.uuid, name: p.characterSheet.nickName })),
      ...npcCandidates.filter((c) => !onBoard.has(c.id)).map((c) => ({ id: c.id, name: c.sheet.nickName })),
    ];
  }, [participants, npcCandidates, game.boardPieces]);

  const handleArrangeMove = useCallback(
    (pieceId: string, slot: SlotCoord) => {
      // A peça solta sobre a lista (aba de soltura ou Histórico por cima do mapa) pode chegar aqui como
      // "mover": quem a trata é o ouvinte de captura da soltura, que já enviou a remoção.
      if (releaseOnListRef.current) return;
      const piece = game.boardPieces.find((p) => p.id === pieceId);
      if (!piece?.characterId || isSameSlot(piece.coord.slot, slot)) return;
      sendArrangement({ kind: "move", characterId: piece.characterId, to: slotToTriple(slot, piece.coord.z) });
    },
    [game.boardPieces, sendArrangement],
  );
  const handleArrangeSelect = useCallback(
    (pieceId: string) => setArrangePieceId((cur) => (cur === pieceId ? undefined : pieceId)),
    [],
  );
  const handleArrangePlaced = useCallback(
    (slot: SlotCoord) => {
      if (!placingId) return;
      // Soltura num controle por cima do mapa: não é um pôr, e desarma o chip.
      if (!releaseOnMapRef.current) {
        setPlacingId(undefined);
        return;
      }
      // O placer só avisa "soltou aqui"; quem não deixa pôr em cima de outra peça somos nós,
      // como o PiecesLayer faz no arrastar.
      if (game.boardPieces.some((p) => isSameSlot(p.coord.slot, slot))) return;
      setPlacingId(undefined);
      sendArrangement({ kind: "place", characterId: placingId, to: slotToTriple(slot, 0) });
    },
    [placingId, game.boardPieces, sendArrangement],
  );
  // Fantasma de arraste (card ou peça): o diâmetro da peça na tela, como o ghost do lobby;
  // não encolhe abaixo do que se agarra. Um só lugar para a fórmula.
  const buildGhostDrag = useCallback(
    (characterId: string, point: { x: number; y: number }): GhostDrag => {
      const scale = game.viewport.getSnapshot()?.scale ?? 1;
      const sheet =
        participants.find((p) => p.characterSheet.uuid === characterId)?.characterSheet ??
        live.npcMap.get(characterId);
      return {
        id: characterId,
        avatarUrl: sheet?.avatarUrl,
        size: map ? Math.max(44, slotScreenInradius(map.grid) * 2 * 0.9 * scale) : 44,
        x: point.x,
        y: point.y,
      };
    },
    [game.viewport, map, participants, live.npcMap],
  );
  // Começa o arraste de um card (participante fora do mapa ou NPC candidato). A gaveta do
  // Histórico fecha, pois cobre o mapa: em modo gaveta ela recolhe até a aba de soltura.
  const startCardDrag = useCallback(
    (characterId: string, point: { x: number; y: number }) => {
      setCardDrag(buildGhostDrag(characterId, point));
      closeAsideIfDrawer();
    },
    [buildGhostDrag, closeAsideIfDrawer],
  );
  const handleCardDragStart = useCallback(
    (participant: Participant, point: { x: number; y: number }) =>
      startCardDrag(participant.characterSheet.uuid, point),
    [startCardDrag],
  );
  // Card de candidato → lista de Personagens: só adiciona à partida (`add_npc`). Ouvinte de
  // captura, antes do placer do Pixi (que cancela o arraste ao soltar fora do mapa).
  // Há palco de mapa montado (o mesmo critério que monta o `TacticalMapViewer`)? Sem ele não existe placer
  // que encerre o arraste de card: quem encerra é o ouvinte abaixo.
  const mapStageMounted = !game.isLoading && !game.boardPending && !!map && width > 0 && height > 0;
  const candidateDragId = cardDrag && npcCandidates.some((c) => c.id === cardDrag.id) ? cardDrag.id : null;
  const candidateDragging = candidateDragId != null;
  const addNpc = combat.send.addNpc;
  useEffect(() => {
    if (!candidateDragId) return;
    const onUp = (e: PointerEvent) => {
      const onList = releasedOnList(asideListRef.current, e, listShownRef.current);
      // Um clique tremido no próprio bloco "Adicionar à partida" não é soltar na lista.
      const hit = document.elementFromPoint?.(e.clientX, e.clientY) ?? (e.target as Element | null);
      const onAddBlock = !!hit?.closest("[data-add-npc]");
      if (onList && !onAddBlock) addNpc(candidateDragId);
      // Fora do mapa (ou sem mapa na tela) o arraste acaba aqui; sobre o mapa quem o encerra é o placer.
      if (!mapStageMounted || !releasedInside(canvasRef.current, e)) setCardDrag(null);
    };
    // Toque cancelado pelo sistema: não há soltura, mas o arraste acabou.
    const onCancel = () => setCardDrag(null);
    window.addEventListener("pointerup", onUp, { capture: true });
    window.addEventListener("pointercancel", onCancel, { capture: true });
    return () => {
      window.removeEventListener("pointerup", onUp, { capture: true });
      window.removeEventListener("pointercancel", onCancel, { capture: true });
    };
  }, [candidateDragId, addNpc, mapStageMounted]);

  // Arraste de participante ("Fora do mapa") sem palco de mapa ou cancelado: ninguém mais o encerra.
  const participantDragging = cardDrag != null && candidateDragId == null;
  useEffect(() => {
    if (!participantDragging) return;
    const onUp = (e: PointerEvent) => {
      if (!mapStageMounted || !releasedInside(canvasRef.current, e)) setCardDrag(null);
    };
    const onCancel = () => setCardDrag(null);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onCancel);
    return () => {
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onCancel);
    };
  }, [participantDragging, mapStageMounted]);

  // O que o início do arraste lê do estado ao vivo fica num ref, para o handler não mudar de identidade.
  const pieceGhostSourceRef = useRef({ boardPieces: game.boardPieces, buildGhostDrag });
  useEffect(() => {
    pieceGhostSourceRef.current = { boardPieces: game.boardPieces, buildGhostDrag };
  }, [game.boardPieces, buildGhostDrag]);
  const handlePieceDragStart = useCallback(
    (pieceId: string, _npc: unknown, point: { x: number; y: number }) => {
      setDraggingPieceId(pieceId);
      const { boardPieces, buildGhostDrag: build } = pieceGhostSourceRef.current;
      const characterId = boardPieces.find((p) => p.id === pieceId)?.characterId;
      if (characterId) setPieceDrag(build(characterId, point));
    },
    [],
  );
  const handleCardPlaced = useCallback(
    (slot: SlotCoord) => {
      if (!cardDrag) return;
      setCardDrag(null);
      // Soltura num controle por cima do mapa: não é um pôr.
      if (!releaseOnMapRef.current) return;
      if (game.boardPieces.some((p) => isSameSlot(p.coord.slot, slot))) return;
      const placement = { kind: "place" as const, characterId: cardDrag.id, to: slotToTriple(slot, 0) };
      if (arranging) sendArrangement(placement);
      else setArrangePending(placement);
    },
    [cardDrag, game.boardPieces, arranging, sendArrangement],
  );
  // Quem participa, não saiu e não tem peça: o card vira arrastável e ganha o selo.
  const offBoardIds = useMemo(() => {
    const onBoard = new Set(game.boardPieces.map((p) => p.characterId));
    return new Set(
      participants.filter((p) => !p.leftAt && !onBoard.has(p.characterSheet.uuid)).map((p) => p.characterSheet.uuid),
    );
  }, [participants, game.boardPieces]);
  const confirmArrange = () => {
    if (!arrangePending) return;
    if (!combat.send.masterAction(arrangePayload(arrangePending))) return;
    if (arrangePending.kind === "remove") setArrangePieceId(undefined);
    setArrangePending(null);
  };

  // O destino pedido, desenhado como o pré-visualizar do compositor, enquanto se confirma.
  const arrangePreview = useMemo<IntentPreview | undefined>(() => {
    if (!arrangePending || arrangePending.kind === "remove") return undefined;
    const from = game.boardPieces.find((p) => p.characterId === arrangePending.characterId)?.coord.slot;
    return {
      ...(from ? { from } : {}),
      to: tripleToSlot(arrangePending.to, gridKind),
      auto: false,
      targets: [],
    };
  }, [arrangePending, game.boardPieces, gridKind]);

  const fallPiece = choosingFall ? game.boardPieces.find((p) => p.characterId === choosingFall) : undefined;
  const handleFallSlot = useCallback(
    (slot: SlotCoord) => setFallPending(slotToTriple(slot, fallPiece?.coord.z ?? 0)),
    [fallPiece],
  );
  const confirmFall = () => {
    if (!fallPending || !fallReactionId) return;
    if (!combat.send.editAction({ actionId: fallReactionId, escapeLanding: { position: fallPending } })) return;
    exitBoardMode();
  };
  // O slot tocado, desenhado como o pré-visualizar do compositor, enquanto se confirma.
  const fallPreview = useMemo<IntentPreview | undefined>(() => {
    if (!fallPending) return undefined;
    return {
      ...(fallPiece ? { from: fallPiece.coord.slot } : {}),
      to: tripleToSlot(fallPending, gridKind),
      auto: false,
      targets: [],
    };
  }, [fallPending, fallPiece, gridKind]);

  // Onde cai cada fuga que está falhando, já escolhido: marcado no mapa como o destino de um
  // movimento (o mestre vê onde a peça vai parar), até o turno fechar. Na própria escolha, a
  // casa nova é o pré-visualizar — a antiga sai para não confundir.
  const intentGhosts = useMemo(() => {
    const landings = (state.openResolution?.targets ?? [])
      .filter((t) => t.escape && !t.escape.escaped && t.escape.landing && !(fallPicking && t.targetId === choosingFall))
      .map((t) => {
        const piece = game.pieceByCharacter.get(t.targetId);
        return {
          ...(piece ? { from: slotToTriple(piece.coord.slot, piece.coord.z) } : {}),
          to: t.escape!.landing as SlotTriple,
        };
      });
    return landings.length ? [...game.ghosts, ...landings] : game.ghosts;
  }, [state.openResolution, game.ghosts, game.pieceByCharacter, fallPicking, choosingFall]);

  const inspectedPieceId = inspectedId
    ? game.boardPieces.find((p) => p.characterId === inspectedId)?.id
    : undefined;

  // O tabuleiro pelos olhos da peça selecionada (o NPC ator, senão a peça inspecionada): fog
  // fora da visão dela, só as paredes e peças que ela vê. Sem peça, e sempre no Arrumar, o
  // tabuleiro inteiro, sem fog. Na escolha da casa (onde cai, fuga) a peça que já estava ativa fica.
  const perspectivePieceId = arranging ? undefined : (composer.actorPiece?.id ?? inspectedPieceId);
  const pieceView = usePiecePerspective(
    perspectivePieceId, game.pieceView, combat.status, combat.send.watchPieceView, game.fullStateSeq,
  );
  const board = useMemo(
    () =>
      pieceView
        ? boardThroughPiece(live.liveWalls, game.boardPieces, pieceView, live.fog.fogMode)
        : { walls: live.liveWalls, pieces: game.boardPieces, fog: undefined },
    [pieceView, live.liveWalls, game.boardPieces, live.fog.fogMode],
  );
  // O mapa (memo) só re-renderiza quando o tabuleiro muda: um objeto novo a cada render o derrubaria.
  const boardMap = useMemo(() => map && { ...map, walls: board.walls, pieces: board.pieces }, [map, board.walls, board.pieces]);

  // As peças ancoradas (faixa, barras, balões, botões de reação) só ficam sobre o que o mapa desenha: no
  // "agindo" por um NPC o tabuleiro é o dele (`board`), não o inteiro.
  const drawnPieceByCharacter = useMemo(() => new Map(board.pieces.map((p) => [p.characterId, p])), [board.pieces]);

  // A peça que o mapa desenha por cima: a pilha de status fica nela.
  const selectedPieceId = reactionPicking
    ? reactionPiece?.id
    : fallPicking
    ? fallPiece?.id
    : arranging ? arrangeSelected?.id : actorId ? composer.actorPiece?.id : undefined;

  // O nome do jogador que pode ver um status: o apelido do primeiro personagem dele na partida.
  const playerName = useCallback((userId: string) => playerNameFromParticipants(participants, userId), [participants]);
  const ownerOf = useCallback(
    (id: string): StatusOwner => {
      const owner = participants.find((p) => p.characterSheet.uuid === id)?.characterSheet.playerUuid;
      return { isNpc: !owner, ownerUserId: owner };
    },
    [participants],
  );
  // O mestre vê as barras de todos.
  const barsOf = useCallback((id: string) => pieceVitals(id, participants, state.vitals), [participants, state.vitals]);
  const deadIds = useStableSet(useMemo(() => deadCharacterIds(state.statusEffects), [state.statusEffects]));
  // F4: a tela de status aberta (aplicar/editar). As portas (caixa da peça, lista de Personagens) recebem
  // abridores estáveis: abrir não re-renderiza o mapa, o painel nem a lista.
  const [statusScreen, setStatusScreen] = useState<StatusScreen | null>(null);
  // O erro que já estava no aviso quando a tela abriu: é de antes dela, então continua no aviso.
  const [statusOpenedError, setStatusOpenedError] = useState<WsError | null>(null);
  // Ficha × folha de status: quem abriu por último fica na frente. A ficha abre por muitos caminhos (navegação, peça,
  // teclas); em vez de marcar cada um, a página nota a virada de `sheetOpen` no render (sem efeito, sem um quadro com
  // a ordem errada): abriu com uma tela de status aberta, a status vai para trás; fechou, a status volta à frente.
  // Abrir uma tela de status a põe na frente.
  const [statusBehind, setStatusBehind] = useState(false);
  const [seenSheetOpen, setSeenSheetOpen] = useState(sheetOpen);
  if (seenSheetOpen !== sheetOpen) {
    setSeenSheetOpen(sheetOpen);
    setStatusBehind(sheetOpen && statusScreen !== null);
  }
  const openStatus = useLatestCallback((screen: StatusScreen) => {
    closeAsideIfDrawer();
    setStatusOpenedError(state.lastError);
    setStatusScreen(screen);
    setStatusBehind(false);
  });
  const releaseStatus = useLatestCallback((characterId: string, effect: StatusEffect) => {
    if (needsRemoveDialog(effect)) openStatus({ mode: "remove", characterId, effectId: effect.id });
    else combat.send.removeStatusEffect({ statusEffectId: effect.id });
  });
  const openStatusEdit = useLatestCallback((characterId: string, effectId: string) =>
    openStatus({ mode: "edit", characterId, effectId }));
  const openStatusApply = useLatestCallback((characterId: string) =>
    openStatus({ mode: "apply", characterId }));
  // O erro que a tela já mostrava ao fechar: não reaparece no aviso do palco (o hook da tela o segura).
  const [statusClosedError, setStatusClosedError] = useState<WsError | null>(null);
  const closeStatusScreen = useLatestCallback(() => {
    if (state.lastError !== statusOpenedError) setStatusClosedError(state.lastError);
    setStatusScreen(null);
    setStatusBehind(false);
  });
  const stackItems = usePieceStackItems({
    pieces: board.pieces,
    topPieceId: selectedPieceId,
    statusEffects: state.statusEffects,
    isMaster: true,
    barsOf,
    balloons: game.balloons,
    nameOf,
    ownerOf,
    playerName,
    onEditStatus: openStatusEdit,
    onApplyStatus: openStatusApply,
    onAdjust: combat.send.adjustStatusBar,
    adjustments: state.adjustments,
  });
  // Botões de reação (abaixo da peça) e a pilha (acima): a mesma camada, os mesmos helpers nas duas telas.
  const anchoredItems: PieceAnchoredItem[] = useCombatAnchoredItems(controls, nameOf, stackItems);

  // Um NPC pode reagir e nem os botões junto à peça (ela está fora da vista) nem a seção "Reagir
  // pelo NPC" (topo da Fila) estão na tela: sem isto o mestre não saberia que há o que reagir. A dica leva
  // à Fila. Fica abaixo das dicas dos modos (casa da fuga, onde cai, Arrumar) — o toque, ali,
  // é do modo, e sair dele devolve a dica. No empilhado o Histórico, a ficha ou a cabeça do painel
  // cobrem peças que estão no canvas: basta a seção não estar na tela.
  const waitingIds = controls.targets.filter((t) => t.status === "available").map((t) => t.actorId);
  const reactionPiecesOnScreen = usePiecesOnScreen({
    viewport: game.viewport,
    grid: map?.grid,
    pieces: drawnPieceByCharacter,
    characterIds: waitingIds,
    width,
    height,
  });
  // Com a fila fixa ela está sempre na tela; sem ela, só na seção Fila.
  const reactionSectionShown = split || (!arranging && section === "fila");
  const showReactionHint =
    !!map && waitingIds.length > 0 && !reactionSectionShown && (layout.stacked || !reactionPiecesOnScreen);
  const showReactionSection = useCallback(() => {
    if (!split) setSection("fila");
  }, [split]);
  // O onde cai tem a barra dele (MapPickConfirm); a casa da fuga, só a dica — o toque já envia.
  const mapHint = pickMapHint();
  function pickMapHint(): string | undefined {
    if (!map || (fallPicking && choosingFall)) return undefined;
    if (reactionPicking && reactionPick) return `${verb} na casa para onde ${nameOf(reactionPick.actorId)} escapa.`;
    if (arranging) return placingId ? `${verb} num slot vazio para pôr ${nameOf(placingId)}.` : "Arraste uma peça para movê-la.";
    if (sheetWaiting) return `${verb} numa peça para ver a ficha.`;
    if (showReactionHint) return undefined;
    return actorId ? undefined : `${verb} num NPC para agir por ele.`;
  }

  // A lista de Personagens mora só na aba do Histórico. Encaixado a 200, o seletor de NPC usa os textos curtos.
  // Pelo modo desenhado, não pelo real: a coluna de 200 que sai deslizando não muda o rótulo no meio da saída.
  const asideCompact = layout.asideNarrow && shownAsideMode === "docked";
  const selectCharacterSheet = useLatestCallback((sheetUuid: string) => {
    // Abrir a ficha é largar o tabuleiro: o Arrumar não convive com ela.
    exitBoardMode();
    setSheetId(sheetUuid);
    setLastCharacterId(sheetUuid);
    setSheetWaiting(false);
    setSheetOpen(true);
    closeAsideIfDrawer();
  });
  const cancelDeclared = useLatestCallback((id: string) => setCancelling(state.declared.find((d) => d.id === id) ?? null));
  const removeArrangeSelected = useLatestCallback(() => {
    if (arrangeSelected?.characterId) sendArrangement({ kind: "remove", characterId: arrangeSelected.characterId });
  });
  const interactWalls = useCallback(
    (kind: MasterWallKind, targetIds: string[]) => combat.send.masterAction({ targetIds, interact: { kind } }),
    [combat.send],
  );
  const dismissWalls = useCallback(() => setMasterWallIds([]), []);
  const toggleClock = useCallback(() => setClockOpen((o) => !o), []);
  const closeClock = useCallback(() => setClockOpen(false), []);

  const modeBlockedReason = combat.roundModeBlocked ? "Feche o turno antes de trocar o regime." : undefined;
  const queueStatuses = useQueueStatuses(state.statusEffects, state.queue);

  // A Fila: aba do painel, ou a zona própria quando há espaço (`split`). Nunca nos dois.
  const queueContent = (
    <MasterQueuePanel
      controls={controls}
      nameOf={nameOf}
      gridKind={gridKind}
      roundMode={state.roundMode}
      modeBlockedReason={modeBlockedReason}
      queue={state.queue}
      openTurn={state.openTurn}
      openQueued={state.openQueued}
      openResolution={state.openResolution}
      bars={state.bars}
      passiveValue={state.passiveValue}
      statusEffects={queueStatuses}
      send={combat.send}
      onChooseFallSlot={chooseFallSlot}
    />
  );

  const agirContent = (
    <MasterActPanel
      subject={headSubject}
      subjectStatuses={headStatuses}
      vitals={headVitals}
      actorId={actorId}
      npcIds={npcIds}
      targetIds={actTargets}
      subjectOf={subjectOf}
      onFocus={focusTarget}
      npcs={npcs}
      onChooseActor={chooseActor}
      onReleaseActor={releaseActor}
      walls={masterWalls}
      onWallInteract={interactWalls}
      onDismissWalls={dismissWalls}
      draft={composer.draft}
      resolved={composer.resolved}
      verdict={composer.verdict}
      catalogue={catalogue}
      defaultCategory={defaultMoveCategory(state)}
      nameOf={nameOf}
      bars={state.bars}
      onDraftChange={composer.updateDraft}
      onDeclare={game.declare}
      canDeclare={game.canDeclare}
      blockedReason={game.blockedReason}
    />
  );

  const inAgir = shownSection === "agir" && !arranging;
  const panelContent = arranging ? (
    <ArrangePanel
      placeable={placeable}
      placingId={placingId}
      onChoosePlace={setPlacingId}
      selectedName={arrangeSelected?.characterId ? nameOf(arrangeSelected.characterId) : undefined}
      onRemove={removeArrangeSelected}
    />
  ) : shownSection === "partida" ? (
    <MatchTabPanel
      mapLabel={map ? map.name || "Mapa atual" : "Sem mapa"}
      mapBlockedReason={combat.status === "replaced" ? "A mesa está em outra aba ou dispositivo. Selecione Usar aqui."
        : combat.status !== "connected" ? "Aguarde a conexão com a mesa."
        : startTimePending ? "Defina a hora inicial antes de trocar de mapa." : undefined}
      onChangeMap={() => setChangingMap(true)}
      sceneLabel={sceneTitle(state.scene)}
      onNewScene={sceneFlow.openDialog}
      canChangeScene={state.openTurn == null}
      endMatchBlockedReason={endMatchBlocked}
      onEndMatch={openEndMatch}
    />
  ) : shownSection === "fila" ? (
    queueContent
  ) : (
    agirContent
  );

  const sheetItem: RailNavItem = {
    id: "ficha", label: "Ficha", icon: "📜", pressed: sheetOpen || sheetWaiting, ref: sheetItemRef,
  };
  const railItems: RailNavItem[] = split
    ? [
        { id: "agir", label: "Agir", icon: "⚔" },
        sheetItem,
        { id: "partida", label: "Partida", icon: "🎲" },
      ]
    : [
        { id: "fila", label: "Fila", icon: "☰", badge: state.queue.length },
        sheetItem,
        { id: "agir", label: "Agir", icon: "⚔" },
        { id: "partida", label: "Partida", icon: "🎲" },
      ];

  return (
    <>
      <MatchStageTemplate
        // O painel do mestre é fixo: sempre aberto, na metade de baixo do empilhado, sem véu nem X.
        panelOpen
        panelHalf
        panelInnerScroll={inAgir}
        panelHead={inAgir && !!headSubject}
        onPanelCover={setMapCover}
        panelDismissible={false}
        columnWidth={MASTER_COLUMN_WIDTH}
        queue={split ? queueContent : undefined}
        sheet={
          <MatchSheetPanel
            token={token}
            sheetUuid={sheetId}
            liveVitals={sheetId ? state.vitals[sheetId] : undefined}
            emptyHint={`${verb} numa peça ou num personagem para abrir a ficha.`}
          />
        }
        sheetOpen={sheetOpen}
        onDismissSheet={() => setSheetOpen(false)}
        onSheetFocusLost={focusSheetItem}
        asideMode={asideMode}
        asideCloseInstant={asideCloseInstant}
        onDismissAside={() => setAsideOpen(false)}
        onToggleAsideWidth={layout.asideNarrow && !layout.twoColumnsCompact ? toggleAsideWidth : undefined}
        onDismissExpandedAside={dismissExpandedAside}
        asideDropTab={<AsideDropTab open={dropDragging && !listShown} />}
        topbar={
          <MatchTopBar
            scene={state.scene}
            roundMode={state.roundMode}
            status={combat.status}
            onReconnect={combat.reconnect}
            asideOpen={asideOpen}
            onToggleAside={toggleAside}
            actions={<HeaderRound blockedReason={modeBlockedReason} mode={state.roundMode} onModeChange={combat.send.changeRoundMode} />}
          />
        }
        rail={<RailNav items={railItems} active={shownSection} panelOpen onSelect={handleRailSelect} />}
        panel={panelContent}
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
                  cameraRole="master"
                  map={boardMap}
                  fog={board.fog}
                  width={width}
                  height={height}
                  npcMap={live.npcMap}
                  // Só no modo de jogo: no Arrumar e nas escolhas de casa o toque é do modo.
                  onWallClick={boardMode === "play" ? handleWallTap : undefined}
                  onWallLongPress={boardMode === "play" ? handleWallHold : undefined}
                  isWallTappable={isWallTappable}
                  piecesInteractive
                  // Com um chip armado nada arrasta: a mesma soltura arrastaria E poria.
                  draggablePieceIds={arranging && !placingId && !cardDrag ? allPieceIds : NO_DRAG}
                  suppressPanOnPiecePress
                  onPieceSelect={
                    fallPicking || reactionPicking ? undefined : arranging ? handleArrangeSelect : handlePieceTap
                  }
                  onPieceLongPress={boardMode === "play" && actorId ? handlePieceHold : undefined}
                  selectedPieceId={selectedPieceId}
                  inspectedPieceId={boardMode === "play" ? inspectedPieceId : undefined}
                  // Os anéis de alvo do compositor leriam como parte da fuga: some com a escolha, como a intenção.
                  targetPieceIds={reactionPicking ? undefined : composer.targetPieceIds}
                  dimmedCharacterIds={deadIds}
                  activePieceId={game.openTurnPieceId}
                  intentPreview={
                    reactionPicking ? undefined : fallPicking ? fallPreview : arranging || arrangePending ? arrangePreview : composer.preview ?? masterWallPreview
                  }
                  intentGhosts={intentGhosts}
                  // Com a ficha aberta o ponteiro está no véu, nunca no mapa: a casa sob ele já some sozinha.
                  highlightHoverSlot={fallPicking || reactionPicking || (!arranging && !!actorId)}
                  fitRequest={game.fitRequest}
                  fitInsetBottom={mapCover}
                  onEmptySlotClick={
                    reactionPicking
                      ? handleReactionSlot
                      : fallPicking ? handleFallSlot : boardMode === "play" && (actorId || sheetWaiting) ? handleSlotTap : undefined
                  }
                  onPieceMove={arranging ? handleArrangeMove : undefined}
                  placingNpcId={cardDrag?.id ?? (arranging ? (placingId ?? null) : null)}
                  onNpcPlaced={cardDrag ? handleCardPlaced : arranging ? handleArrangePlaced : undefined}
                  // Só o arraste do card desarma sozinho; o chip do Arrumar segue como era.
                  onNpcPlacementCancel={cardDrag ? clearCardDrag : undefined}
                  onPieceDragStart={arranging ? handlePieceDragStart : undefined}
                  onPieceDragEnd={handlePieceDragEnd}
                  onViewportTransform={game.setViewport}
                />
              ) : !map ? (
                <NoMapMessage>Nenhum mapa anexado a esta partida.</NoMapMessage>
              ) : null}
            </CanvasWrapper>
            <PieceAnchoredLayer
              viewport={game.viewport}
              grid={map?.grid}
              pieces={drawnPieceByCharacter}
              items={anchoredItems}
              width={width}
              height={height}
            />
            {/* display: contents — o invólucro só marca a pílula para o painel (clique fora e foco). */}
            <div ref={clockAnchorRef} style={{ display: "contents" }}>
              <LiveClockPill store={clockStore} interactive open={clockOpen} onToggle={toggleClock} />
            </div>
            {clockPresence.mounted && (
              <LiveClockPanel
                phase={clockPresence.phase}
                onAnimationEnd={clockPresence.onAnimationEnd}
                store={clockStore}
                roundMode={state.roundMode}
                anchorRef={clockAnchorRef}
                dying={dying}
                lastChange={state.clock.lastChange}
                pending={combat.clockPending}
                onAdjust={combat.send.adjustClock}
                onSet={combat.send.setClock}
                onPlay={combat.send.playClock}
                onPause={combat.send.pauseClock}
                onClose={closeClock}
              />
            )}
            <GeneralBar
              showOrder
              bars={state.bars}
              roundMode={state.roundMode}
              openTurnActorId={state.openTurn?.actorId}
              nameOf={nameOf}
              highlightActorIds={npcIds}
            />
            <StageNotices>
              <MatchErrorBanner
                error={
                  state.lastError?.code === "npc_already_in_match" ||
                  startTimeError ||
                  staleClockStartError ||
                  // O resumo do combate só é pedido pelo diálogo, que cai no layout de roleplay.
                  state.lastError?.sentType === "get_combat_summary" ||
                  // A recusa do encerrar aparece no próprio diálogo.
                  state.lastError?.sentType === "end_match" ||
                  (changingMap && state.lastError?.sentType === "change_map") ||
                  // A recusa do trocar de cena também, enquanto o diálogo está aberto.
                  (sceneFlow.error !== null && state.lastError === sceneFlow.error) ||
                  // A recusa de aplicar/editar/tirar status aparece na própria tela enquanto ela está aberta (ou já
                  // apareceu nela antes de fechar). Chegou com a tela fechada: só o aviso a mostra, mesmo depois que
                  // outra tela abre (a recusa de antes dela fica aqui). `restore_refused` chega depois de a remoção
                  // dar certo, então fica sempre aqui.
                  (STATUS_SENT_TYPES.has(state.lastError?.sentType ?? "") &&
                    state.lastError?.code !== "restore_refused" &&
                    ((statusScreen !== null && state.lastError !== statusOpenedError) ||
                      state.lastError === statusClosedError))
                    ? null
                    : state.lastError
                }
                onDismiss={combat.dismissError}
              />
              {state.dyingWarning && dying
                ? <DyingNotice warning={state.dyingWarning} parts={dying} panelOpen={clockOpen} />
                : <RealTimeAlertNotice store={clockStore} />}
              <LostDeclaredNotice
                count={state.lostDeclared.length}
                restoredCount={state.lostDeclared.filter((d) => d.draftRestored).length}
                onDismiss={combat.dismissLostDeclared}
              />
              <ReleaseNotices statusEffects={state.statusEffects} nameOf={nameOf} onRelease={releaseStatus} />
            </StageNotices>
            {startTimePending && (
              <StartTimeDialog
                status={combat.status}
                onReconnect={combat.reconnect}
                storyStartAt={matchDetails?.storyStartAt}
                error={startTimeError}
                onStart={(time) => combat.send.setClockStart(time)}
              />
            )}
            {map && fallPicking && choosingFall && (
              <MapPickConfirm
                prompt={`${verb} na casa onde ${nameOf(choosingFall)} cai.`}
                chosen={fallPending ? `${nameOf(choosingFall)} cai na casa marcada.` : undefined}
                note="Vale se a fuga ainda falhar quando o turno fechar."
                canConfirm={combat.status === "connected"}
                onConfirm={confirmFall}
              />
            )}
            {mapHint ? (
              <MapHint>{mapHint}</MapHint>
            ) : (
              showReactionHint && (
                <MapHintButton type="button" onClick={showReactionSection}>
                  Um NPC seu é alvo — reaja no painel.
                </MapHintButton>
              )
            )}
            {map && (
              <MapCornerStack>
                {fallPicking && (
                  <MapCornerStackButton type="button" aria-label="Cancelar a escolha de onde cai" onClick={exitBoardMode}>
                    × Cancelar
                  </MapCornerStackButton>
                )}
                {reactionPicking && (
                  <MapCornerStackButton type="button" aria-label="Cancelar a escolha da casa da fuga" onClick={exitBoardMode}>
                    × Cancelar
                  </MapCornerStackButton>
                )}
                <MapCornerStackButton type="button" aria-pressed={arranging} onClick={toggleArrange}>
                  Arrumar
                </MapCornerStackButton>
                <MapCornerStackButton type="button" onClick={game.refit}>Enquadrar</MapCornerStackButton>
              </MapCornerStack>
            )}
          </>
        }
        aside={
          <AsideTabs
            defaultTab="historico"
            tab={asideTab}
            onTabChange={setAsideTab}
            historico={
              <HistoryTab
                rows={rows}
                nameOf={historyNames}
                gridKind={gridKind}
                loadFailed={historyFailed}
                declared={state.declared}
                showActor
                onCancel={cancelDeclared}
                onReveal={openReveal}
              />
            }
            personagens={
              <MasterCharactersTab
                participants={liveParticipants}
                offBoardIds={offBoardIds}
                onCardDragStart={handleCardDragStart}
                listRef={asideListRef}
                isDropTarget={(arranging && draggingPieceId != null) || candidateDragging}
                onSelectCharacterSheet={selectCharacterSheet}
                candidates={npcCandidates}
                onCandidateDragStart={startCardDrag}
                compact={asideCompact}
                mapOnScreen={mapStageMounted}
                statusEffects={state.statusEffects}
                onEditStatus={openStatusEdit}
                onApplyStatus={openStatusApply}
              />
            }
          />
        }
      />
      <ReactionDialogHost token={token} matchId={matchId} controls={controls} nameOf={nameOf} />
      <CloseTurnRefusedDialog
        payload={state.pendingCloseTurn}
        nameOf={nameOf}
        onConfirm={() => {
          combat.send.closeTurn(true);
          combat.dismissCloseTurnDialog();
        }}
        onCancel={combat.dismissCloseTurnDialog}
      />
      <CancelDeclaredDialog
        pending={cancelPending}
        nameOf={nameOf}
        gridKind={gridKind}
        showActor
        showSwapCost={state.roundMode === "Race"}
        stacked={cancelPending ? stackedAfter(cancelPending.id, game.chainMoves).map((m) => m.summary) : []}
        canConfirm={combat.status === "connected"}
        onConfirm={() => {
          if (cancelPending) combat.send.cancelAction(cancelPending.id);
          setCancelling(null);
        }}
        onKeep={() => setCancelling(null)}
      />
      {arranging && pieceDrag && <PieceDragGhostPortal ghostRef={pieceGhostRef} size={pieceDrag.size} avatarUrl={pieceDrag.avatarUrl} />}
      {cardDrag && <PieceDragGhostPortal ghostRef={cardGhostRef} size={cardDrag.size} avatarUrl={cardDrag.avatarUrl} />}
      <ArrangeConfirmDialog
        pending={arrangePending}
        nameOf={nameOf}
        gridKind={gridKind}
        canConfirm={combat.status === "connected"}
        onConfirm={confirmArrange}
        onCancel={() => setArrangePending(null)}
      />
      {changingMap && (
        <MapChangeDialog
          clockCancelSeq={combat.clockCancelSeq}
          clockBusy={!!combat.clockPending}
          token={token} campaignId={campaignId} mapUuid={map?.id}
          mapRevision={game.mapRevision} visitedMapUuids={live.visitedMapUuids ?? []}
          store={clockStore} roundMode={state.roundMode} scene={state.scene}
          combatSummary={state.combatSummary} lastError={state.lastError}
          requestCombatSummary={combat.send.requestCombatSummary} nameOf={nameOf}
          onConfirm={combat.send.changeMap} onCancel={() => { setChangingMap(false); if (state.lastError?.sentType === "change_map") combat.dismissError(); }}
        />
      )}
      <SceneChangeDialog
        clockCancelSeq={combat.clockCancelSeq}
        clockBusy={!!combat.clockPending}
        open={sceneDialog}
        currentCategory={sceneFlow.currentCategory}
        summary={sceneFlow.summary}
        summaryFailed={sceneFlow.summaryFailed}
        summaryError={sceneFlow.summaryError}
        nameOf={nameOf}
        error={sceneFlow.error}
        onCancel={sceneFlow.closeDialog}
        onConfirm={sceneFlow.confirm}
      />
      <LiveEndMatchDialog
        open={endMatchOpened != null}
        store={clockStore}
        error={endMatchError}
        onCancel={() => setEndMatchOpened(null)}
        onConfirm={(p) => combat.send.endMatch(p)}
      />
      <RevealDialog target={revealTarget} token={token} matchId={matchId} onClose={closeReveal} />
      <MasterStatusEditor
        screen={statusScreen}
        behind={statusBehind}
        onClose={closeStatusScreen}
        onRemoved={onStatusRemoved}
        participants={participants}
        statusEffects={state.statusEffects}
        lastError={state.lastError}
        cancelledActions={state.cancelledActions}
        knownReactions={state.knownReactions}
        ownerOf={ownerOf}
        nameOf={nameOf}
        gridKind={gridKind}
        applyStatusEffect={combat.send.applyStatusEffect}
        editStatusEffect={combat.send.editStatusEffect}
        removeStatusEffect={combat.send.removeStatusEffect}
      />
      {combat.clockAccount && (
        <ClockAccount
          account={combat.clockAccount}
          subjectOf={subjectOf}
          onConfirm={combat.confirmClockAccount}
          onCancel={combat.cancelClockAccount}
        />
      )}
    </>
  );
}

