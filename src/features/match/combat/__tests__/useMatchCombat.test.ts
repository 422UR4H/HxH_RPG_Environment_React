import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { pendingActionBarIds, pendingChainMoves, stackedAfter } from "../moveChain";
import { useMatchCombat } from "../useMatchCombat";
import { loadDeclared, saveDeclared } from "../declaredStorage";
import { flushConnect, installFakeWebSocket } from "../../../../test/fakeWebSocket";

beforeEach(() => {
  localStorage.clear();
  installFakeWebSocket();
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

const move = { category: "Dash" as const, from: [0, 0, 0] as [number, number, number], position: [1, 1, 0] as [number, number, number] };

function mount(extra: Partial<Parameters<typeof useMatchCombat>[0]> = {}) {
  const hook = renderHook(() =>
    useMatchCombat({ matchUuid: "m1", userUuid: "u1", token: "t", ...extra }),
  );
  const ws = flushConnect();
  act(() => { ws.onopen?.(); });
  return { ...hook, ws };
}

describe("useMatchCombat", () => {
  const hp = { current: 7, max: 10, min: -4 };
  const sp = { current: 2, max: 4, min: 0 };
  const aura = { current: 3, max: 9, min: 0 };
  const adjustment = { characterId: "a", operation: "add", resource: "sp", value: 1, expectedCurrent: 2 } as const;

  it("replaces private vitals on reconnect and keeps the other bars on combat damage", () => {
    const { result, ws } = mount();
    act(() => ws.emit("match_full_state", { roundMode: "Free", bars: { seq: 1 }, vitals: { a: { hp, sp, aura } } }));
    expect(result.current.state.vitals).toEqual({ a: { hp, sp, aura } });
    act(() => ws.emit("character_hp_changed", { characterId: "a", hp: -1, maxHp: 10, hpChange: -8 }));
    expect(result.current.state.vitals.a).toEqual({ hp: { ...hp, current: -1 }, sp, aura });
    act(() => ws.emit("match_full_state", { roundMode: "Free", bars: { seq: 2 } }));
    expect(result.current.state.vitals).toEqual({});
  });

  it("waits for the matching server update without optimistic edits", () => {
    const { result, ws } = mount();
    act(() => result.current.send.adjustStatusBar(adjustment));
    const requestId = result.current.state.adjustments.a.requestId;
    expect(ws.sent("adjust_status_bar")).toEqual([{ ...adjustment, requestId }]);
    expect(result.current.state.vitals.a).toBeUndefined();
    act(() => ws.emit("character_vitals_updated", { characterId: "a", vitals: { hp, sp } }));
    expect(result.current.state.adjustments.a.pending).toBe(true);
    const vitals = { hp, sp: { ...sp, current: 3 }, aura };
    act(() => ws.emit("character_vitals_updated", { characterId: "a", vitals, requestId }));
    expect(result.current.state.adjustments.a).toBeUndefined();
    expect(result.current.state.vitals.a).toEqual(vitals);
  });

  it("keeps untagged action errors attributed to the action while adjusting a bar", () => {
    const { result, ws } = mount();
    act(() => {
      result.current.send.enqueueAction({ actorId: "c1", move });
      result.current.send.adjustStatusBar(adjustment);
      ws.emit("error", { code: "invalid_action", message: "Ação recusada." });
    });
    expect(result.current.state.declared).toEqual([]);
    expect(result.current.state.adjustments.a.pending).toBe(true);
  });

  it("correlates adjustment errors even if another command was sent afterwards", () => {
    const { result, ws } = mount();
    act(() => result.current.send.adjustStatusBar(adjustment));
    const { requestId } = result.current.state.adjustments.a;
    act(() => result.current.send.pauseClock());
    act(() => ws.emit("error", { requestId, sentType: "adjust_status_bar", code: "invalid_action", message: "Valor alterado." }));
    expect(result.current.state.adjustments.a).toMatchObject({ pending: false, error: "Valor alterado." });
    act(() => result.current.send.adjustStatusBar(adjustment));
    expect(result.current.state.adjustments.a.pending).toBe(true);
    act(() => ws.emit("match_full_state", { roundMode: "Free", bars: { seq: 2 } }));
    expect(result.current.state.adjustments).toEqual({});
  });

  it("registra o que foi declarado, confirma no ack e avisa a página para limpar o rascunho", () => {
    const onComposerSendAccepted = vi.fn();
    const { result, ws } = mount({ onComposerSendAccepted });

    act(() => {
      result.current.send.enqueueAction({ actorId: "c1", targetId: ["c2"], attack: { weapon: "Sword" }, move });
    });
    expect(result.current.state.declared).toMatchObject([
      {
        status: "sending",
        actorId: "c1",
        move: { category: "Dash", from: [0, 0, 0], to: [1, 1, 0] },
        attack: { targets: ["c2"], weapon: "Sword" },
      },
    ]);
    expect(onComposerSendAccepted).not.toHaveBeenCalled();

    act(() => { ws.emit("action_enqueued", { actionId: "a9" }); });
    expect(result.current.state.declared).toMatchObject([{ id: "a9", status: "queued" }]);
    expect(onComposerSendAccepted).toHaveBeenCalledWith("c1");
  });

  it("o menu de parede não limpa o rascunho no ack", () => {
    const onComposerSendAccepted = vi.fn();
    const { result, ws } = mount({ onComposerSendAccepted });
    act(() => {
      result.current.send.enqueueAction(
        { actorId: "c1", targetId: ["w1"], interact: { kind: "open" } },
        { fromComposer: false },
      );
    });
    expect(result.current.state.declared[0].interact).toEqual({ kind: "open", targets: ["w1"] });
    act(() => { ws.emit("action_enqueued", { actionId: "a1" }); });
    expect(onComposerSendAccepted).not.toHaveBeenCalled();
  });

  it("nada é registrado quando o socket não está aberto", () => {
    const { result, ws } = mount();
    ws.readyState = 3; // CLOSED
    let ok = true;
    act(() => { ok = result.current.send.enqueueAction({ actorId: "c1", move }); });
    expect(ok).toBe(false);
    expect(result.current.state.declared).toEqual([]);
  });

  it("dois acks no mesmo lote reportam, cada um, o ator do envio certo", () => {
    const onComposerSendAccepted = vi.fn();
    const { result, ws } = mount({ onComposerSendAccepted });
    act(() => {
      result.current.send.enqueueAction({ actorId: "npcA", move });
      result.current.send.enqueueAction({ actorId: "npcB", move });
    });
    act(() => {
      ws.emit("action_enqueued", { actionId: "a1" });
      ws.emit("action_enqueued", { actionId: "a2" });
    });
    expect(onComposerSendAccepted.mock.calls).toEqual([["npcA"], ["npcB"]]);
    expect(result.current.state.declared.map((d) => [d.id, d.actorId])).toEqual([["a1", "npcA"], ["a2", "npcB"]]);
  });

  it("uma recusa seguida de um ack no mesmo lote: o ack é do SEGUNDO envio", () => {
    const onComposerSendAccepted = vi.fn();
    const { result, ws } = mount({ onComposerSendAccepted });
    act(() => {
      result.current.send.enqueueAction({ actorId: "npcA", move });
      result.current.send.enqueueAction({ actorId: "npcB", move });
    });
    act(() => {
      ws.emit("error", { code: "move_blocked", message: "movement blocked by a wall" });
      ws.emit("action_enqueued", { actionId: "a2" });
    });
    expect(onComposerSendAccepted.mock.calls).toEqual([["npcB"]]);
    expect(result.current.state.declared.map((d) => [d.id, d.actorId])).toEqual([["a2", "npcB"]]);
    expect(result.current.state.lastError?.code).toBe("move_blocked");
  });

  it("persiste as ações confirmadas por partida + usuário e as reidrata ao montar", () => {
    const { result, ws, unmount } = mount();
    act(() => { result.current.send.enqueueAction({ actorId: "c1", move }); });
    expect(loadDeclared("m1", "u1")).toEqual([]); // sem ack ainda: nada no disco
    act(() => { ws.emit("action_enqueued", { actionId: "a1" }); });
    expect(loadDeclared("m1", "u1").map((d) => d.id)).toEqual(["a1"]);
    unmount();

    const again = renderHook(() =>
      useMatchCombat({ matchUuid: "m1", userUuid: "u1", token: "t" }),
    );
    expect(again.result.current.state.declared.map((d) => d.id)).toEqual(["a1"]);
    const other = renderHook(() =>
      useMatchCombat({ matchUuid: "m1", userUuid: "u2", token: "t" }),
    );
    expect(other.result.current.state.declared).toEqual([]);
  });

  it("um localStorage que lança não derruba nada", () => {
    saveDeclared("m1", "u1", [{ id: "a1", actorId: "c1", status: "queued", fromComposer: true, at: 0 }]);
    const spy = vi.spyOn(localStorage, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    const { result } = renderHook(() =>
      useMatchCombat({ matchUuid: "m1", userUuid: "u1", token: "t" }),
    );
    expect(result.current.state.declared).toEqual([]);
    spy.mockRestore();
  });
});

describe("useMatchCombat — avisos para o REST", () => {
  it("carimba a hora do servidor e a local nos eventos", () => {
    vi.setSystemTime(new Date("2026-09-27T10:00:00Z"));
    const { result, ws } = mount();
    act(() => { ws.emit("round_closed", { roundMode: "Race" }, { timestamp: "2026-09-27T09:59:58Z" }); });
    expect(result.current.state.events[0]).toMatchObject({
      at: Date.parse("2026-09-27T09:59:58Z"),
      receivedAt: Date.parse("2026-09-27T10:00:00Z"),
    });
  });

  it("chama onHistoryChanged, onFullState e onNpcAdded", () => {
    const onHistoryChanged = vi.fn();
    const onFullState = vi.fn();
    const onNpcAdded = vi.fn();
    const { ws } = mount({ onHistoryChanged, onFullState, onNpcAdded });
    act(() => {
      ws.emit("turn_closed", { turnId: "t1" });
      ws.emit("match_full_state", { roundMode: "Race", bars: { seq: 1, prices: {}, characters: [], order: [] } });
      ws.emit("npc_added", { characterId: "npc-1" });
    });
    expect(onHistoryChanged).toHaveBeenCalledTimes(1);
    expect(onFullState).toHaveBeenCalledTimes(1);
    expect(onNpcAdded).toHaveBeenCalledWith("npc-1");
  });

  it("tudo o que o histórico guarda avisa onHistoryChanged (F4 parte 2)", () => {
    const onHistoryChanged = vi.fn();
    const { ws } = mount({ onHistoryChanged });
    const cases: Array<[string, unknown]> = [
      ["scene_changed", { sceneId: "s2", category: "battle", briefInitialDescription: "Arena" }],
      ["round_mode_changed", { mode: "Free" }],
      ["round_closed", { roundMode: "Race" }],
      ["master_action_enqueued", { targetIds: ["c1"], remove: {} }],
    ];
    for (const [type, payload] of cases) {
      onHistoryChanged.mockClear();
      act(() => { ws.emit(type, payload); });
      expect(onHistoryChanged, type).toHaveBeenCalledTimes(1);
    }
  });

  it("expõe addNpc e changeScene", () => {
    const { result, ws } = mount();
    act(() => {
      result.current.send.addNpc("npc-2");
      result.current.send.changeScene({ category: "roleplay", briefInitialDescription: "" });
    });
    expect(ws.sent("add_npc")).toEqual([{ characterSheetUuid: "npc-2" }]);
    expect(ws.sent("change_scene")).toEqual([{ category: "roleplay", briefInitialDescription: "" }]);
  });

  it("attachReaction só registra a sending se o envio saiu; openReaction envia o id", () => {
    const { result, ws } = mount();
    const payload = { actorId: "c2", reactToId: "a1", reactionKind: "dodge" as const, dodge: {} };
    act(() => { result.current.send.attachReaction(payload, "t1"); });
    expect(ws.sent("attach_reaction")).toEqual([payload]);
    expect(result.current.state.ownReactions).toEqual([
      { actorId: "c2", turnId: "t1", kind: "dodge", status: "sending", consumedActionIds: [] },
    ]);
    act(() => { result.current.send.openReaction("r1"); });
    expect(ws.sent("open_reaction")).toEqual([{ reactionId: "r1" }]);
  });

  it("attachReaction com o socket fechado não muda nada", () => {
    const { result, ws } = mount();
    ws.readyState = 3;
    let ok = true;
    act(() => { ok = result.current.send.attachReaction({ actorId: "c2", reactToId: "a1", reactionKind: "dodge" }, "t1"); });
    expect(ok).toBe(false);
    expect(result.current.state.ownReactions).toEqual([]);
  });
});

describe("useMatchCombat: story clock sends", () => {
  it("sends each clock verb with the contract payload and returns true", () => {
    const { result, ws } = mount();
    const sentOf = () => ws.send.mock.calls.map(([m]) => JSON.parse(m as string));
    const accepted = (kind: string, seq: number) => ws.emit("clock_changed", {
      clock: { storyAt: "2000-01-01T09:00:00", running: false, seq }, change: { kind },
    });
    act(() => {
      expect(result.current.send.setClockStart("08:30")).toBe(true);
      expect(result.current.send.adjustClock(600)).toBe(true);
      accepted("adjust", 1);
      expect(result.current.send.adjustClock(300000, true)).toBe(true);
      accepted("adjust", 2);
      expect(result.current.send.setClock("2000-01-02T08:00:00")).toBe(true);
      accepted("set", 3);
      expect(result.current.send.setClock("2000-01-05T08:00:00", true)).toBe(true);
      accepted("set", 4);
      expect(result.current.send.playClock()).toBe(true);
      expect(result.current.send.pauseClock()).toBe(true);
      expect(result.current.send.requestCombatSummary()).toBe(true);
      expect(result.current.send.endMatch({ storyAt: "2000-01-02T08:00:00", briefFinalDescription: "fim" })).toBe(true);
    });
    expect(sentOf()).toEqual([
      { type: "set_clock_start", payload: { time: "08:30" } },
      { type: "adjust_clock", payload: { deltaSeconds: 600 } },
      { type: "adjust_clock", payload: { deltaSeconds: 300000, confirmLongSkip: true } },
      { type: "set_clock", payload: { storyAt: "2000-01-02T08:00:00" } },
      { type: "set_clock", payload: { storyAt: "2000-01-05T08:00:00", confirmLongSkip: true } },
      { type: "play_clock", payload: {} },
      { type: "pause_clock", payload: {} },
      { type: "get_combat_summary", payload: {} },
      { type: "end_match", payload: { storyAt: "2000-01-02T08:00:00", briefFinalDescription: "fim" } },
    ]);
  });

  it("returns false with the socket closed", () => {
    const { result, ws } = mount();
    ws.readyState = 3;
    let ok = true;
    act(() => { ok = result.current.send.playClock(); });
    expect(ok).toBe(false);
  });

  it.each([false, true])("reads history once for HP, automatic tests and a turn closing in the same batch (status update: %s)", (status) => {
    const onHistoryChanged = vi.fn();
    const { ws } = mount({ onHistoryChanged });
    act(() => {
      ws.emit("character_hp_changed", { characterId: "a", hp: 9, maxHp: 10, hpChange: -1 });
      if (status) ws.emit("status_effects_updated", { characterId: "a", statusEffects: [] });
      ws.emit("automatic_tests", { tests: [] });
      ws.emit("turn_closed", { turnId: "turn" });
      vi.advanceTimersByTime(0);
    });
    expect(onHistoryChanged).toHaveBeenCalledTimes(1);
  });

  it("refreshes for isolated HP and automatic tests on the next tick while paused", () => {
    const onHistoryChanged = vi.fn();
    const { ws } = mount({ onHistoryChanged });
    act(() => {
      ws.emit("character_hp_changed", { characterId: "a", hp: 9, maxHp: 10, hpChange: -1 });
      vi.advanceTimersByTime(0);
    });
    expect(onHistoryChanged).toHaveBeenCalledTimes(1);
    act(() => {
      ws.emit("automatic_tests", { tests: [] });
      vi.advanceTimersByTime(0);
    });
    expect(onHistoryChanged).toHaveBeenCalledTimes(2);
  });

  it("batches real-time updates in five-second windows and flushes on pause", () => {
    const onHistoryChanged = vi.fn();
    const { ws } = mount({ onHistoryChanged });
    const clock = { storyAt: "2000-01-01T08:30:00", running: true, seq: 3 };
    act(() => {
      ws.emit("clock_changed", { clock, change: { kind: "play" } });
      for (let i = 0; i < 5; i++) {
        ws.emit("character_hp_changed", { characterId: "a", hp: 9 - i, maxHp: 10, hpChange: -1 });
        ws.emit("status_effects_updated", { characterId: "a", statusEffects: [] });
        ws.emit("automatic_tests", { tests: [] });
        if (i < 4) vi.advanceTimersByTime(1000);
      }
      vi.advanceTimersByTime(999);
    });
    expect(onHistoryChanged).not.toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(1));
    expect(onHistoryChanged).toHaveBeenCalledTimes(1);
    act(() => ws.emit("automatic_tests", { tests: [] }));
    expect(onHistoryChanged).toHaveBeenCalledTimes(1);
    act(() => ws.emit("clock_changed", {
      clock: { ...clock, running: false, seq: 4 }, change: { kind: "pause", reason: "dying" },
    }));
    expect(onHistoryChanged).toHaveBeenCalledTimes(2);
    act(() => vi.advanceTimersByTime(5000));
    expect(onHistoryChanged).toHaveBeenCalledTimes(2);
  });

  it.each(["disconnect", "unmount"])("batches from the full state and cancels the pending refresh on %s", (exit) => {
    const onHistoryChanged = vi.fn();
    const { ws, unmount } = mount({ onHistoryChanged });
    const clock = { storyAt: "2000-01-01T08:30:00", running: true, seq: 3 };
    act(() => {
      ws.emit("match_full_state", { roundMode: "Free", bars: { seq: 1 }, clock });
      ws.emit("status_effects_updated", { characterId: "a", statusEffects: [] });
    });
    expect(onHistoryChanged).not.toHaveBeenCalled();
    if (exit === "disconnect") act(() => ws.onclose?.({ code: 1000 } as CloseEvent));
    else unmount();
    act(() => vi.advanceTimersByTime(5000));
    expect(onHistoryChanged).not.toHaveBeenCalled();
  });

  it("routes clock_changed to the reducer; refetches history only for start/adjust/set/pause", () => {
    const onHistoryChanged = vi.fn();
    const { result, ws } = mount({ onHistoryChanged });
    const emit = (seq: number, kind: string) =>
      act(() => {
        ws.emit("clock_changed", {
          clock: { storyAt: "2000-01-01T08:00:00", running: true, limitAt: null, limitReason: "", seq },
          change: { kind },
        });
      });
    emit(1, "play");
    expect(result.current.state.clock.value?.running).toBe(true);
    ["round", "limit", "scene", "end"].forEach((k, i) => emit(i + 2, k));
    expect(onHistoryChanged).not.toHaveBeenCalled();
    ["start", "adjust", "set", "pause"].forEach((k, i) => emit(i + 10, k));
    expect(onHistoryChanged).toHaveBeenCalledTimes(4);
  });

  it("routes combat_summary and match_ended", () => {
    const { result, ws } = mount();
    act(() => {
      ws.emit("combat_summary", { sceneId: "s", countedRounds: 1, countedSeconds: 1, activeRoundCounts: true, minimumStoryAt: "2000-01-01T08:00:01", hiatuses: [] });
      ws.emit("match_ended", { matchId: "m1", storyAt: "2000-01-01T09:00:00", gameEndAt: "2026-11-08T10:00:00Z" });
    });
    expect(result.current.state.combatSummary?.sceneId).toBe("s");
    expect(result.current.state.matchEnded?.matchId).toBe("m1");
  });
});

describe("useMatchCombat — status effects (F4)", () => {
  it("exposes apply/edit/remove and puts the WS error with characterIds in lastError", () => {
    const { result, ws } = mount();
    act(() => { result.current.send.applyStatusEffect({ characterIds: ["c1"], kind: "prone", params: {} }); });
    expect(ws.sent("apply_status_effect")).toEqual([{ characterIds: ["c1"], kind: "prone", params: {} }]);
    act(() => { ws.emit("error", { code: "status_effect_exists", message: "m", characterIds: ["c1"] }); });
    expect(result.current.state.lastError).toMatchObject({
      code: "status_effect_exists", sentType: "apply_status_effect", characterIds: ["c1"],
    });
    act(() => {
      result.current.send.editStatusEffect({ statusEffectId: "s1", alias: "x" });
      result.current.send.removeStatusEffect({ statusEffectId: "s1", restoreCancelledActions: true });
    });
    expect(ws.sent("edit_status_effect")).toEqual([{ statusEffectId: "s1", alias: "x" }]);
    expect(ws.sent("remove_status_effect")).toEqual([{ statusEffectId: "s1", restoreCancelledActions: true }]);
  });

  const detail = { uuid: "x", actorId: "c1", reactionKind: "", targetId: ["c2"], attack: { weapon: "Sword" } };

  it("restores a cancelled action into the queue when declaredSource is queue (master)", () => {
    const { result, ws } = mount({ declaredSource: "queue" });
    act(() => { ws.emit("action_restored", { actionId: "x", action: detail }); });
    expect(result.current.state.queue.map((q) => q.actionId)).toEqual(["x"]);
    expect(result.current.state.declared).toEqual([]);
  });

  it("restores a cancelled action into declared when declaredSource is ownQueue (player)", () => {
    const { result, ws } = mount({ declaredSource: "ownQueue" });
    act(() => { ws.emit("action_restored", { actionId: "x", action: detail }); });
    expect(result.current.state.declared.map((d) => d.id)).toEqual(["x"]);
    expect(result.current.state.queue).toEqual([]);
  });

  const reactionPayload = { turnId: "t", reactionId: "r1", actorId: "c1", reactionKind: "dodge", consumedActionIds: [] };

  it("reaction_restored carries declaredSource: master (queue) does not get an own reaction", () => {
    const { result, ws } = mount({ declaredSource: "queue" });
    act(() => { ws.emit("reaction_restored", reactionPayload); });
    expect(result.current.state.ownReactions).toEqual([]);
  });

  it("reaction_restored carries declaredSource: player (ownQueue) gets the own reaction", () => {
    const { result, ws } = mount({ declaredSource: "ownQueue" });
    act(() => { ws.emit("reaction_restored", reactionPayload); });
    expect(result.current.state.ownReactions.map((r) => r.reactionId)).toEqual(["r1"]);
  });
});

describe("useMatchCombat — F5 status wire", () => {
  const card = { characterId: "n1", nickName: "Uvogin", masterUuid: "mu" };

  it("forwards npc_cards to onNpcCards without touching the reducer state", () => {
    const onNpcCards = vi.fn();
    const { result, ws } = mount({ onNpcCards });
    const before = result.current.state;
    act(() => { ws.emit("npc_cards", { cards: [card] }); });
    expect(onNpcCards).toHaveBeenCalledWith([card]);
    expect(result.current.state).toBe(before);
  });

  it("status_effects_updated asks the page to reread the history", () => {
    const onHistoryChanged = vi.fn();
    const { ws } = mount({ onHistoryChanged });
    act(() => { ws.emit("status_effects_updated", { characterId: "c1", statusEffects: [] }); });
    expect(onHistoryChanged).toHaveBeenCalledTimes(1);
  });

  it("cancelAction sends cancel_action and registers the id; the answering action_cancelled gives no notice", () => {
    const { result, ws } = mount();
    act(() => { result.current.send.enqueueAction({ actorId: "c1", move }); });
    act(() => { ws.emit("action_enqueued", { actionId: "a1" }); });
    act(() => { result.current.send.cancelAction("a1"); });
    expect(ws.sent("cancel_action")).toEqual([{ actionId: "a1" }]);
    expect(result.current.state.cancelRequested).toEqual(["a1"]);
    act(() => { ws.emit("action_cancelled", { actionId: "a1" }); });
    expect(result.current.state.cancelledOwn).toEqual([]);
    expect(result.current.state.cancelRequested).toEqual([]);
  });

  it("a cancel_action refused by the server drops the registration", () => {
    const { result, ws } = mount();
    act(() => { result.current.send.cancelAction("a1"); });
    act(() => { ws.emit("error", { code: "x", message: "m" }); });
    expect(result.current.state.cancelRequested).toEqual([]);
  });

  it("does not register when the socket could not send", () => {
    const { result } = renderHook(() => useMatchCombat({ matchUuid: "m1", userUuid: "u1", token: "t" }));
    act(() => { result.current.send.cancelAction("a1"); });
    expect(result.current.state.cancelRequested).toEqual([]);
  });

  it("a status cancelling an own action leaves a notice that dismissCancelledOwn removes", () => {
    const { result, ws } = mount();
    act(() => { result.current.send.enqueueAction({ actorId: "c1", move }); });
    act(() => { ws.emit("action_enqueued", { actionId: "a1" }); });
    act(() => { ws.emit("action_cancelled", { actionId: "a1", blockedBy: ["stunned"] }); });
    expect(result.current.state.cancelledOwn).toMatchObject([{ id: "a1", blockedBy: ["stunned"], declared: { actorId: "c1" } }]);
    act(() => { result.current.dismissCancelledOwn("a1"); });
    expect(result.current.state.cancelledOwn).toEqual([]);
  });

  it("keeps the same send object and dismiss callback across renders", () => {
    const { result, rerender } = mount();
    const { send, dismissCancelledOwn } = result.current;
    rerender();
    expect(result.current.send).toBe(send);
    expect(result.current.dismissCancelledOwn).toBe(dismissCancelledOwn);
  });
});


describe("troca de mapa na mesa", () => {
  it("envia uma troca atômica e só atualiza o histórico na nova revisão", () => {
    const history = vi.fn();
    const map = vi.fn();
    const { result, ws } = mount({ onHistoryChanged: history, onMapFullState: map });
    const change = { mapUuid: "b", expectedRevision: 0, category: "battle" as const, storyAt: "2000-01-01T12:00:00" };
    act(() => { result.current.send.changeMap(change); });
    expect(ws.sent("change_map")).toEqual([change]);
    expect(history).not.toHaveBeenCalled();
    act(() => {
      ws.emit("map_full_state", { mapUuid: "b", mapRevision: 1 });
      ws.emit("map_full_state", { mapUuid: "b", mapRevision: 1 });
    });
    expect(map).toHaveBeenCalledTimes(2);
    expect(history).toHaveBeenCalledTimes(1);
  });

  it("remove só o fantasma antigo e reprojeta o trecho próprio quando a peça reaparece", () => {
    const { result, ws } = mount();
    act(() => {
      result.current.send.enqueueAction({ actorId: "c1", move, attack: { weapon: "Sword" } });
      ws.emit("action_enqueued", { actionId: "a" });
      ws.emit("map_full_state", { mapUuid: "b", mapRevision: 1 });
    });
    expect(result.current.state.declared).toMatchObject([{ id: "a", attack: { weapon: "Sword" }, status: "queued" }]);
    expect(result.current.state.declared[0].move).toEqual({ category: "Dash" });
    const projected = { actionId: "a", actorId: "c1", category: "Dash", from: [20, 20, 0], position: [23, 20, 0] };
    act(() => ws.emit("pending_moves", { mapRevision: 0, moves: [projected] }));
    expect(result.current.state.declared[0].move).toEqual({ category: "Dash" });
    act(() => ws.emit("pending_moves", { mapRevision: 1, moves: [projected] }));
    expect(result.current.state.declared[0].move).toEqual({ from: projected.from, to: projected.position, category: "Dash" });
    act(() => ws.emit("pending_moves", { mapRevision: 1, moves: [{ actionId: "a", actorId: "c1", category: "Dash" }] }));
    expect(result.current.state.declared[0].move).toEqual({ category: "Dash" });
    expect(ws.sent("enqueue_action")).toHaveLength(1);
  });

  it("mantém a cascata e a barra do movimento puro sem peça", () => {
    const { result, ws } = mount();
    act(() => {
      for (const actionId of ["a", "b"]) {
        result.current.send.enqueueAction({ actorId: "c1", move });
        ws.emit("action_enqueued", { actionId });
      }
      ws.emit("map_full_state", { mapUuid: "b", mapRevision: 1 });
    });
    const check = () => {
      const { declared, queue } = result.current.state;
      const moves = pendingChainMoves(declared, queue);
      expect(stackedAfter("a", moves).map((m) => m.id)).toEqual(["b"]);
      expect(moves.every((m) => !m.to)).toBe(true);
      expect(pendingActionBarIds("c1", declared, queue)).toEqual([]);
    };
    check();
    act(() => ws.emit("pending_moves", {
      mapRevision: 1, moves: ["a", "b"].map((actionId) => ({ actionId, actorId: "c1", category: "Dash" })),
    }));
    check();
  });

  it("preserva a fila e o custo do mestre ao substituir as coordenadas", () => {
    const { result, ws } = mount({ declaredSource: "queue" });
    const q = { actionId: "a", actorId: "c1", bars: ["move"], action: { move: { ...move, finalSpeed: 18 } } };
    act(() => {
      ws.emit("action_queued", q);
      ws.emit("map_full_state", { mapUuid: "b", mapRevision: 1 });
    });
    expect(result.current.state.queue[0].action?.move?.position).toBeUndefined();
    expect(pendingChainMoves([], result.current.state.queue)).toMatchObject([{ id: "a" }]);
    act(() => ws.emit("pending_moves", { mapRevision: 1, moves: [{ actionId: "a", actorId: "c1", category: "Dash", from: [8, 9, 0], position: [9, 10, 0] }] }));
    expect(result.current.state.queue).toMatchObject([{ bars: ["move"], action: { move: { finalSpeed: 18, position: [9, 10, 0] } } }]);
  });

  it("usa o destino da própria fila após recarregar, mesmo sem armazenamento local", () => {
    const { result, ws } = mount();
    act(() => ws.emit("match_full_state", {
      roundMode: "Race", bars: { seq: 1 },
      ownQueue: [{ actionId: "a", action: { actorId: "c", move, targetId: ["npc"], attack: { weapon: "Sword" } } }],
    }));
    expect(result.current.state.declared).toMatchObject([
      { id: "a", actorId: "c", status: "queued", move: { to: move.position }, attack: { weapon: "Sword", targets: ["npc"] } },
    ]);
  });
});

it.each(["open_next_action", "pull_action"])("holds the mode switch across both halves of %s", (sentType) => {
  const { result, ws } = mount();
  act(() => ws.emit("match_full_state", { roundMode: "Free", bars: {seq:1}, openTurn:{turnId:"a",actorId:"c"} }));
  expect(result.current.roundModeBlocked).toBe(true);
  const advance = () => act(() => {
    if (sentType === "open_next_action") result.current.send.openNextAction();
    else result.current.send.pullAction("other");
  });
  advance();
  act(() => ws.emit("turn_closed", {turnId:"a"}));
  expect(result.current.roundModeBlocked).toBe(true);
  act(() => ws.emit("turn_opened",{turnId:"b",actorId:"d"}));
  expect(result.current.roundModeBlocked).toBe(true);
  act(() => ws.emit("turn_closed",{turnId:"b"}));
  expect(result.current.roundModeBlocked).toBe(false);
  advance();
  act(() => ws.emit("error",{code:"game_error",message:"Recusado",sentType}));
  expect(result.current.roundModeBlocked).toBe(false);
  advance();
  act(() => ws.emit("round_closed",{roundMode:"Free"}));
  expect(result.current.roundModeBlocked).toBe(false);
});

it.each(["other", "pulled"])("releases the switch only for a cancelled pull (cancelled %s)", (actionId) => {
  const { result, ws } = mount();
  act(() => ws.emit("match_full_state", { roundMode: "Free", bars: { seq: 1 }, openTurn: { turnId: "a", actorId: "c" } }));
  act(() => { result.current.send.pullAction("pulled"); });
  act(() => ws.emit("action_cancelled", { actionId }));
  expect(result.current.roundModeBlocked).toBe(true);
  act(() => ws.emit("turn_closed", { turnId: "a" }));
  expect(result.current.roundModeBlocked).toBe(actionId !== "pulled");
});

describe("clock account", () => {
  const from = "2000-01-01T08:30:00";
  const to = "2000-01-04T08:30:00";
  const scene = { category: "roleplay", briefInitialDescription: "Ponte", briefFinalDescription: "Fim", storyAt: to, confirmLongSkip: true } as const;
  const map = { ...scene, mapUuid: "c", expectedRevision: 4 };
  const preview = {
    from, to, previewId: "first",
    characters: [{ characterId: "c1", hpLost: 60, hp: -12, maxHp: 48, dies: true, endingEffects: [] }],
  };

  it.each([
    ["adjust_clock", { deltaSeconds: 259200, confirmLongSkip: true }, "clock_preview_stale"],
    ["set_clock", { storyAt: to, confirmLongSkip: true }, "invalid_payload"],
    ["change_scene", scene, "clock_preview_stale"],
    ["change_map", map, "invalid_payload"],
  ] as const)("replays %s with the original payload even after a stale preview", (type, original, code) => {
    const { result, ws } = mount();
    act(() => {
      ws.emit("map_full_state", { mapRevision: 4, mapUuid: "a", pieces: [] });
      const { send } = result.current;
      switch (type) {
        case "adjust_clock": send.adjustClock(259200, true); break;
        case "set_clock": send.setClock(to, true); break;
        case "change_scene": send.changeScene(scene); break;
        case "change_map": send.changeMap(map); break;
      }
      ws.emit("clock_jump_preview", preview);
      ws.emit("clock_changed", { clock: { storyAt: from, running: false, seq: 1 }, change: { kind: "pause", reason: "awaitingMaster" } });
    });
    expect(result.current.clockAccount?.message.payload).toEqual(preview);
    act(() => result.current.confirmClockAccount());
    expect(ws.sent(type)).toEqual([original, { ...original, confirmPreview: "first" }]);
    act(() => ws.emit("error", { sentType: type, code, message: "Prévia velha." }));
    expect(result.current.state.lastError).toBeNull();
    expect(ws.sent(type)[2]).toEqual(original);
    act(() => ws.emit("clock_jump_preview", { ...preview, previewId: "new" }));
    expect(result.current.clockAccount?.stale).toBe(true);
    act(() => result.current.confirmClockAccount());
    expect(ws.sent(type)[3]).toEqual({ ...original, confirmPreview: "new" });
  });

  it("refreshes a stale preview without sentType after an intervening round mode change", () => {
    const { result, ws } = mount();
    act(() => {
      result.current.send.adjustClock(259200, true);
      ws.emit("clock_jump_preview", preview);
    });
    act(() => {
      result.current.confirmClockAccount();
      result.current.send.changeRoundMode("Race");
      ws.emit("error", { code: "clock_preview_stale", message: "A situação mudou desde a prévia. Peça o salto de novo." });
    });
    expect(result.current.state.lastError).toBeNull();
    expect(ws.sent("adjust_clock")[2]).toEqual({ deltaSeconds: 259200, confirmLongSkip: true });
    act(() => ws.emit("clock_jump_preview", { ...preview, previewId: "new" }));
    expect(result.current.clockAccount?.stale).toBe(true);
  });

  it("does not retry a clock confirmation on an unrelated invalid payload", () => {
    const { result, ws } = mount();
    act(() => {
      result.current.send.adjustClock(60);
      ws.emit("clock_jump_preview", preview);
    });
    act(() => {
      result.current.confirmClockAccount();
      result.current.send.changeRoundMode("Race");
      ws.emit("error", { code: "invalid_payload", message: "Regime inválido." });
    });
    expect(result.current.state.lastError?.sentType).toBe("change_round_mode");
    expect(ws.sent("adjust_clock")).toHaveLength(2);
    expect(result.current.clockPending).toBe("adjust_clock");
  });

  it("serializes quick advances until the first succeeds and confirms the second preview with its own delta", () => {
    const { result, ws } = mount();
    act(() => {
      result.current.send.adjustClock(60);
      result.current.send.adjustClock(3600);
    });
    expect(ws.sent("adjust_clock")).toEqual([{ deltaSeconds: 60 }]);
    act(() => {
      ws.emit("clock_changed", { clock: { storyAt: from, seq: 2 }, change: { kind: "adjust", deltaSeconds: 60 } });
      ws.emit("clock_jump_preview", { ...preview, to: "2000-01-01T09:30:00" });
    });
    expect(ws.sent("adjust_clock")).toEqual([{ deltaSeconds: 60 }, { deltaSeconds: 3600 }]);
    expect(result.current.clockAccount?.command.payload).toEqual({ deltaSeconds: 3600 });
    act(() => result.current.confirmClockAccount());
    expect(ws.sent("adjust_clock")[2]).toEqual({ deltaSeconds: 3600, confirmPreview: "first" });
    expect(result.current.clockPending).toBe("adjust_clock");
    act(() => ws.emit("clock_changed", { clock: { storyAt: to, seq: 3 }, change: { kind: "adjust" } }));
    expect(result.current.clockPending).toBeNull();
  });

  it("only refunds the first rewind and drops queued steps once asked", () => {
    const { result, ws } = mount();
    const question = { from: to, to: from, characters: [{ characterId: "a", hpRefund: 60, hp: 48, maxHp: 48, revives: true }] };
    act(() => {
      result.current.send.adjustClock(-60);
      result.current.send.adjustClock(-3600);
      ws.emit("clock_changed", { clock: { storyAt: to, seq: 1 }, change: { kind: "pause", reason: "awaitingMaster" } });
      ws.emit("clock_rewind_question", question);
    });
    act(() => result.current.confirmClockAccount());
    expect(ws.sent("adjust_clock")).toEqual([{ deltaSeconds: -60 }, { deltaSeconds: -60, refundHp: true }]);
    act(() => ws.emit("clock_changed", { clock: { storyAt: from, seq: 2 }, change: { kind: "adjust", deltaSeconds: -60 } }));
    expect(result.current.clockPending).toBeNull();
    expect(ws.sent("adjust_clock")).toHaveLength(2);
  });

  it.each(["cancel", "error"])("drops quick steps on %s without moving the clock", (reason) => {
    const { result, ws } = mount();
    act(() => {
      result.current.send.adjustClock(60);
      result.current.send.adjustClock(3600);
      if (reason === "cancel") ws.emit("clock_jump_preview", preview);
      else ws.emit("error", { sentType: "adjust_clock", code: "game_error" });
    });
    if (reason === "cancel") act(() => result.current.cancelClockAccount());
    expect(ws.sent("adjust_clock")).toEqual([{ deltaSeconds: 60 }]);
    expect(result.current.clockPending).toBeNull();
  });

  it("unlocks on refusal, scene change, and plain map revision without waiting for clock changes", () => {
    const { result, ws } = mount();
    act(() => {
      result.current.send.setClock(to);
      expect(result.current.send.changeScene(scene)).toBe(false);
      ws.emit("error", { sentType: "set_clock", code: "clock_below_limit", message: "Limite" });
    });
    expect(result.current.clockPending).toBeNull();
    act(() => {
      expect(result.current.send.changeScene(scene)).toBe(true);
      ws.emit("scene_changed", { sceneId: "next", ...scene });
    });
    expect(result.current.clockPending).toBeNull();
    act(() => {
      expect(result.current.send.changeMap({ mapUuid: "other", expectedRevision: 0 })).toBe(true);
      ws.emit("map_full_state", { mapUuid: "current", mapRevision: 0, pieces: [] });
    });
    expect(result.current.clockPending).toBe("change_map");
    act(() => ws.emit("map_full_state", { mapUuid: "other", mapRevision: 1, pieces: [] }));
    expect(result.current.clockPending).toBeNull();
    act(() => { expect(result.current.send.adjustClock(60)).toBe(true); });
    expect(ws.sent("adjust_clock")).toHaveLength(1);
  });

  it.each(["before", "after"])("does not replay queued steps after a disconnect %s the preview", (when) => {
    const { result, ws } = mount();
    act(() => {
      result.current.send.adjustClock(60);
      expect(result.current.send.adjustClock(3600)).toBe(true);
      if (when === "after") ws.emit("clock_jump_preview", preview);
    });
    expect(result.current.clockPending).toBe("adjust_clock");
    act(() => ws.onclose?.({ code: 1000 } as CloseEvent));
    expect(result.current.clockAccount).toBeNull();
    expect(result.current.clockPending).toBeNull();
    expect(ws.sent("adjust_clock")).toEqual([{ deltaSeconds: 60 }]);
    act(() => result.current.reconnect());
    const next = flushConnect(1);
    act(() => {
      next.onopen?.();
      result.current.send.adjustClock(10);
      next.emit("clock_changed", { clock: { storyAt: to, seq: 1 }, change: { kind: "adjust" } });
    });
    expect(next.sent("adjust_clock")).toEqual([{ deltaSeconds: 10 }]);
  });

  it("cancels without sending, then only refunds on rewind confirmation", () => {
    const { result, ws } = mount();
    const question = { from: to, to: from, characters: [{ characterId: "a", hpRefund: 60, hp: 48, maxHp: 48, revives: true }] };
    act(() => {
      result.current.send.adjustClock(-259200);
      ws.emit("clock_rewind_question", question);
    });
    expect(result.current.clockAccount?.message.payload).toEqual(question);
    act(() => result.current.cancelClockAccount());
    expect(result.current.clockAccount).toBeNull();
    expect(ws.sent("adjust_clock")).toEqual([{ deltaSeconds: -259200 }]);
    act(() => {
      result.current.send.setClock(from);
      ws.emit("clock_rewind_question", question);
    });
    act(() => result.current.confirmClockAccount());
    expect(ws.sent("set_clock")).toEqual([{ storyAt: from }, { storyAt: from, refundHp: true }]);
    act(() => ws.emit("error", { sentType: "set_clock", code: "invalid_payload", message: "Recusa" }));
    expect(result.current.state.lastError?.code).toBe("invalid_payload");
    expect(ws.sent("set_clock")).toHaveLength(2);
  });

  it("finishes a stale retry without a second preview when there is no loss", () => {
    const { result, ws } = mount();
    act(() => {
      result.current.send.adjustClock(60);
      ws.emit("clock_jump_preview", preview);
    });
    expect(result.current.clockAccount).toBeTruthy();
    act(() => {
      result.current.confirmClockAccount();
      ws.emit("error", { sentType: "adjust_clock", code: "clock_preview_stale" });
      ws.emit("clock_changed", { clock: { storyAt: to, seq: 2 }, change: { kind: "adjust", to } });
    });
    expect(result.current.clockAccount).toBeNull();
    expect(result.current.state.lastError).toBeNull();
    expect(result.current.state.clock.value?.storyAt).toBe(to);
    act(() => ws.emit("error", { sentType: "adjust_clock", code: "invalid_payload", message: "Recusa" }));
    expect(result.current.state.lastError?.message).toBe("Recusa");
    expect(ws.sent("adjust_clock")).toHaveLength(3);
  });

  it.each(["adjust", "set", "play", "scene"])("keeps the warning through a late pause and clears on %s", (kind) => {
    const { result, ws } = mount();
    const warning = { at: to, characterIds: ["c1", "c2"] };
    const clock = { storyAt: from, seq: 2, running: false, limitAt: null, limitReason: "" };
    act(() => {
      ws.emit("dying_warning", warning);
      ws.emit("clock_changed", { clock, change: { kind: "pause", reason: "dying" } });
    });
    expect(result.current.state.dyingWarning).toEqual(warning);
    act(() => ws.emit("clock_changed", { clock: { ...clock, seq: 3 }, change: { kind } }));
    expect(result.current.state.dyingWarning).toBeNull();
    act(() => ws.emit("match_full_state", { roundMode: "Free", bars: { seq: 1 }, clock, dyingWarning: warning }));
    expect(result.current.state.dyingWarning).toBeNull();
    act(() => ws.emit("match_full_state", { roundMode: "Free", bars: { seq: 1 }, clock: { ...clock, seq: 4 }, dyingWarning: warning }));
    expect(result.current.state.dyingWarning).toEqual(warning);
    act(() => ws.emit("scene_changed", { sceneId: "b", category: "roleplay", briefInitialDescription: "" }));
    expect(result.current.state.dyingWarning).toBeNull();
  });
});
