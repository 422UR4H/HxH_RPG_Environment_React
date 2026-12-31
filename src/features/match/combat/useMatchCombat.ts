import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from "react";
import type { ClockState } from "../clock/clockMessages";
import { useClockAccount } from "../clock/useClockAccount";
import { useMatchWs } from "../../../hooks/useMatchWs";
import { combatReducer, initialCombatState } from "./combatReducer";
import type { CombatAction, DeclaredAction, DeclaredSource } from "./combatReducer";
import { loadDeclared, saveDeclared } from "./declaredStorage";
import type { AdjustStatusBarPayload, AttachReactionPayload, ChangeMapPayload, ChangeScenePayload, EnqueueActionPayload, MasterActionPayload } from "./combatMessages";

type Options = {
  matchUuid: string | undefined;
  /** Separa as ações declaradas por usuário no `localStorage`. */
  userUuid: string | undefined;
  token: string;
  /**
   * Contra o que o `match_full_state` reconcilia as declaradas (B12): o jogador pela
   * `ownQueue`, o mestre pela `queue`. Escolha da PÁGINA (I2), via `useGameTable`. O padrão
   * é o seguro: sem `ownQueue` no payload, não reconcilia.
   */
  declaredSource?: DeclaredSource;
  /** O servidor aceitou um envio do compositor: a página limpa o rascunho DAQUELE ator. */
  onComposerSendAccepted?: (actorId: string) => void;
  /**
   * O WS avisa, o REST busca: a página (useGameTable) invalida as queries. Toda mensagem cujo
   * efeito o histórico guarda — turno fechado, cena, regime, round fechado, master action.
   */
  onHistoryChanged?: () => void;
  onFullState?: () => void;
  onNpcAdded?: (characterId: string) => void;
} & Pick<
  Parameters<typeof useMatchWs>[0],
  | "onWallStateChanged" | "onWallHpChanged" | "onMapFullState" | "onVisibilityUpdated"
  | "onPieceView"
  | "onWallRevealed" | "onPieceMoved" | "onPieceRemoved" | "onBoardUnavailable" | "onNpcCards"
>;

type SendOptions = {
  /** `false` para o menu de parede: o ack dele não pode limpar o rascunho do compositor. */
  fromComposer?: boolean;
};

let localSeq = 0;

/**
 * As mensagens que o servidor só emite depois de gravar o que o histórico mostra. Inclui
 * `status_effects_updated`: um status mudado fora de turno entra em `rounds[].events` na hora.
 */
const TICK_TYPES = new Set(["status_effects_updated", "character_hp_changed", "automatic_tests"]);
const HISTORY_TYPES = new Set([
  "turn_closed", "scene_changed", "round_mode_changed", "round_closed", ...TICK_TYPES,
]);
// Só estas mudanças do relógio viram linha no histórico; play/round/limit/scene/end não.
const HISTORY_CLOCK_KINDS = new Set(["start", "adjust", "set", "pause"]);

/**
 * Liga o socket ao reducer. Todo o estado de combate sai daqui; nenhuma página guarda
 * pedaço dele em useState.
 */
export function useMatchCombat({
  matchUuid, userUuid, token, declaredSource = "ownQueue", onComposerSendAccepted,
  onHistoryChanged, onFullState, onNpcAdded, ...mapHandlers
}: Options) {
  const [state, dispatch] = useReducer(
    combatReducer,
    initialCombatState,
    (s) => ({ ...s, declared: matchUuid && userUuid ? loadDeclared(matchUuid, userUuid) : [] }),
  );

  const onAcceptedRef = useRef(onComposerSendAccepted);
  onAcceptedRef.current = onComposerSendAccepted;
  const onHistoryChangedRef = useRef(onHistoryChanged);
  onHistoryChangedRef.current = onHistoryChanged;
  // O relógio e a primeira cobrança podem chegar antes do próximo render.
  const historyClock = useRef<ClockState | undefined>(undefined);
  const historyTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const cancelHistoryTimer = useCallback(() => {
    clearTimeout(historyTimer.current);
    historyTimer.current = undefined;
  }, []);
  const refreshHistory = useCallback(() => {
    cancelHistoryTimer();
    onHistoryChangedRef.current?.();
  }, [cancelHistoryTimer]);

  const onFullStateRef = useRef(onFullState);
  onFullStateRef.current = onFullState;
  const onNpcAddedRef = useRef(onNpcAdded);
  onNpcAddedRef.current = onNpcAdded;

  // Espelho SÍNCRONO dos envios ainda sem ack, na ordem de envio. O reducer tem a mesma fila
  // (`declared` com status `sending`), mas o `state` que esta closure enxerga é o do último
  // render: dois acks no mesmo tick leriam a mesma cabeça. O ref anda junto com o socket.
  const unackedRef = useRef<Array<{ actorId: string; fromComposer: boolean }>>([]);

  // O fechamento pode cancelar a ação antecipada sem abrir outro turno nem terminar o round.
  const [advance, setAdvance] = useState<{ pulledId?: string }>();
  const mapRevision = useRef(0);
  const ws = useMatchWs({
    matchUuid,
    token,
    ...mapHandlers,
    onMapFullState: (board) => {
      const revision = board.mapRevision ?? 0;
      // A sala também envia retratos na mesma revisão ao mudar a visão.
      if (revision !== mapRevision.current) {
        mapRevision.current = revision;
        clock.changedMap();
        dispatch({ type: "MAP_CHANGED" });
        refreshHistory();
      }
      mapHandlers.onMapFullState?.(board);
    },
    onCombatMessage: (msg, serverAt) => {
      clock.receive(msg);
      if (msg.type === "clock_jump_preview" || msg.type === "clock_rewind_question") return;
      if (msg.type === "turn_opened" || msg.type === "round_closed" || msg.type === "match_full_state") {
        setAdvance(undefined);
      } else if (msg.type === "action_cancelled") {
        setAdvance((pending) => pending?.pulledId === msg.payload.actionId ? undefined : pending);
      }
      if (msg.type === "match_full_state") unackedRef.current = [];
      const acked = msg.type === "action_enqueued" ? unackedRef.current.shift() : undefined;
      if (msg.type !== "automatic_tests") dispatch({
        ...msg,
        at: serverAt,
        receivedAt: Date.now(),
        ...(msg.type === "match_full_state" || msg.type === "action_restored" || msg.type === "reaction_restored" ? { declaredSource } : {}),
      } as CombatAction);
      if (acked?.fromComposer) onAcceptedRef.current?.(acked.actorId);
      if (msg.type === "clock_changed" || msg.type === "match_full_state") {
        const next = msg.payload.clock;
        if (next && (!historyClock.current || next.seq >= historyClock.current.seq)) historyClock.current = next;
      }
      if (msg.type === "match_full_state") {
        cancelHistoryTimer(); // A própria reconexão já relê o histórico.
        onFullStateRef.current?.();
      } else if (TICK_TYPES.has(msg.type)) {
        // Janela fixa desde a primeira mudança. Os segundos seguintes não adiam a leitura.
        if (historyTimer.current !== undefined) return;
        if (historyClock.current?.running) historyTimer.current = setTimeout(refreshHistory, 5000);
        else if (msg.type === "status_effects_updated") refreshHistory();
        // Se o turno fechar nesta leva, sua leitura imediata cobre também o dano e os testes.
        else historyTimer.current = setTimeout(refreshHistory, 0);
      } else if (HISTORY_TYPES.has(msg.type) ||
        (msg.type === "clock_changed" && HISTORY_CLOCK_KINDS.has(msg.payload.change.kind))) {
        refreshHistory();
      }
    },
    onNpcAdded: (id) => onNpcAddedRef.current?.(id),
    onMasterActionEnqueued: refreshHistory,
    onMasterActionRecorded: refreshHistory,
    onWsError: (e) => {
      if (clock.retryStale(e)) return;
      if (e.sentType === "open_next_action" || e.sentType === "pull_action") setAdvance(undefined);
      if (e.sentType === "enqueue_action") unackedRef.current.shift();
      dispatch({ type: "WS_ERROR", payload: { ...e, at: Date.now() } });
    },
  });
  useEffect(() => {
    if (ws.status !== "connected") cancelHistoryTimer();
    return cancelHistoryTimer;
  }, [matchUuid, token, ws.status, cancelHistoryTimer]);
  const clock = useClockAccount(ws.sendClockCommand, ws.status === "connected");
  const { request } = clock;
  const {
    sendEnqueueAction, sendMasterAction, sendAttachReaction, sendOpenNextAction, sendPullAction, sendCancelAction,
    sendCloseTurn, sendChangeRoundMode, sendAddNpc, sendEditAction, sendOpenReaction,
    sendWatchPieceView, sendSetClockStart, sendPlayClock, sendPauseClock,
    sendGetCombatSummary, sendEndMatch, sendAdjustStatusBar, sendApplyStatusEffect, sendEditStatusEffect, sendRemoveStatusEffect,
  } = ws;

  useEffect(() => {
    if (!matchUuid || !userUuid) return;
    saveDeclared(matchUuid, userUuid, state.declared);
  }, [matchUuid, userUuid, state.declared]);

  const adjustStatusBar = useCallback((payload: AdjustStatusBarPayload) => {
    const requestId = `ajuste-${Date.now()}-${++localSeq}`;
    const sent = sendAdjustStatusBar({ ...payload, requestId });
    dispatch({ type: "ADJUSTMENT_SENT", payload: { characterId: payload.characterId, requestId, sent } });
  }, [sendAdjustStatusBar]);

  const enqueueAction = useCallback(
    (payload: EnqueueActionPayload, options?: SendOptions): boolean => {
      // Só nasce a entrada (e o fantasma) quando o envio saiu de verdade: com o socket caído
      // ela nunca ganharia ack nem erro.
      if (!sendEnqueueAction(payload)) return false;
      const fromComposer = options?.fromComposer ?? true;
      localSeq += 1;
      const declared: DeclaredAction = {
        id: `local-${localSeq}`,
        actorId: payload.actorId,
        status: "sending",
        fromComposer,
        at: Date.now(),
        ...(payload.move
          ? { move: { category: payload.move.category, from: payload.move.from, to: payload.move.position } }
          : {}),
        ...(payload.attack ? { attack: { targets: payload.targetId ?? [], weapon: payload.attack.weapon } } : {}),
        ...(payload.interact ? { interact: { kind: payload.interact.kind, targets: payload.targetId ?? [] } } : {}),
      };
      unackedRef.current.push({ actorId: payload.actorId, fromComposer });
      dispatch({ type: "ACTION_SENT", payload: declared });
      return true;
    },
    [sendEnqueueAction],
  );

  // O `cancel_action` do próprio jogador volta como `action_cancelled` igual ao de um status que
  // ele não vê: o registro do id é o que separa um do outro (só nasce quando o envio saiu).
  const cancelAction = useCallback(
    (actionId: string): boolean => {
      if (!sendCancelAction(actionId)) return false;
      dispatch({ type: "CANCEL_REQUESTED", payload: { actionId } });
      return true;
    },
    [sendCancelAction],
  );

  const masterAction = useCallback(
    (payload: MasterActionPayload) => sendMasterAction(payload),
    [sendMasterAction],
  );

  const attachReaction = useCallback(
    (payload: AttachReactionPayload, turnId: string): boolean => {
      // Como no enqueue: só nasce a `sending` quando o envio saiu de verdade.
      if (!sendAttachReaction(payload)) return false;
      dispatch({
        type: "REACTION_SENT",
        payload: { actorId: payload.actorId, turnId, kind: payload.reactionKind, to: payload.move?.position },
      });
      return true;
    },
    [sendAttachReaction],
  );

  // Estável: o objeto `ws` é novo a cada render, as funções dele não (useCallback). Sem isto cada render
  // da página daria um `send` novo, e todo filho memorizado que recebe um envio re-renderizaria junto.
  const send = useMemo(
    () => ({
      enqueueAction,
      openNextAction: () => {
        const sent = sendOpenNextAction();
        if (sent) setAdvance({});
        return sent;
      },
      pullAction: (id: string) => {
        const sent = sendPullAction(id);
        if (sent) setAdvance({ pulledId: id });
        return sent;
      },
      cancelAction,
      closeTurn: sendCloseTurn,
      changeRoundMode: sendChangeRoundMode,
      masterAction,
      addNpc: sendAddNpc,
      changeScene: (payload: ChangeScenePayload) => request({ type: "change_scene", payload }),
      changeMap: (payload: ChangeMapPayload) => request({ type: "change_map", payload }),
      editAction: sendEditAction,
      attachReaction,
      openReaction: sendOpenReaction,
      watchPieceView: sendWatchPieceView,
      setClockStart: sendSetClockStart,
      adjustClock: (deltaSeconds: number, confirmLongSkip?: boolean) =>
        request({ type: "adjust_clock", payload: confirmLongSkip ? { deltaSeconds, confirmLongSkip } : { deltaSeconds } }),
      setClock: (storyAt: string, confirmLongSkip?: boolean) =>
        request({ type: "set_clock", payload: confirmLongSkip ? { storyAt, confirmLongSkip } : { storyAt } }),
      playClock: sendPlayClock,
      pauseClock: sendPauseClock,
      requestCombatSummary: sendGetCombatSummary,
      endMatch: sendEndMatch,
      adjustStatusBar,
      applyStatusEffect: sendApplyStatusEffect,
      editStatusEffect: sendEditStatusEffect,
      removeStatusEffect: sendRemoveStatusEffect,
    }),
    [
      request, enqueueAction, masterAction, attachReaction, sendOpenNextAction, sendPullAction, cancelAction, sendCloseTurn,
      sendChangeRoundMode, sendAddNpc, sendEditAction, sendOpenReaction, sendWatchPieceView,
      sendSetClockStart, sendPlayClock, sendPauseClock, sendGetCombatSummary, sendEndMatch,
      adjustStatusBar, sendApplyStatusEffect, sendEditStatusEffect, sendRemoveStatusEffect,
    ],
  );

  return {
    state,
    clockAccount: clock.account,
    clockPending: clock.active,
    clockCancelSeq: clock.cancelSeq,
    confirmClockAccount: clock.confirm,
    cancelClockAccount: clock.cancel,
    roundModeBlocked: state.openTurn != null || advance !== undefined,
    status: ws.status,
    reconnect: ws.reconnect,
    send,
    dismissError: useCallback(() => dispatch({ type: "ERROR_DISMISSED" }), []),
    dismissCloseTurnDialog: useCallback(() => dispatch({ type: "CLOSE_TURN_DIALOG_DISMISSED" }), []),
    dismissLostDeclared: useCallback(() => dispatch({ type: "LOST_DECLARED_DISMISSED" }), []),
    resolveLostCandidates: useCallback(
      (payload: { ran: string[]; lost: string[]; restored: string[] }) =>
        dispatch({ type: "LOST_CANDIDATES_RESOLVED", payload }),
      [],
    ),
    dismissCancelledOwn: useCallback((id: string) => dispatch({ type: "CANCELLED_OWN_DISMISSED", payload: { id } }), []),
    dismissDeclared: useCallback(
      (ids: string[]) => { if (ids.length) dispatch({ type: "DECLARED_DISMISSED", payload: { ids } }); },
      [],
    ),
  };
}
