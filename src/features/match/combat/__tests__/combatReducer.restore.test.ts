import { describe, it, expect } from "vitest";
import { combatReducer, initialCombatState } from "../combatReducer";
import type { CombatState, DeclaredAction } from "../combatReducer";
import type { QueuedAction, PendingReaction, ResolutionPayload } from "../combatMessages";

const queued = (actionId: string, extra: Partial<QueuedAction> = {}): QueuedAction => ({
  actionId, actorId: "a1", bars: ["action"], ...extra,
});
const withQueue = (...q: QueuedAction[]): CombatState => ({ ...initialCombatState, queue: q });
const declaredOf = (id: string): DeclaredAction => ({
  id, actorId: "a1", status: "queued", fromComposer: true, at: 1,
});
const pending = (reactionId: string, actorId = "t1", kind = "dodge"): PendingReaction => ({ reactionId, actorId, kind });
const resolution = (pendingReactions?: PendingReaction[], turnId = "t"): ResolutionPayload => ({
  turnId, isSettled: false, targets: [], pendingReactions,
});

describe("combatReducer — action_restored (master)", () => {
  const detail = { uuid: "x", actorId: "a1", reactionKind: "", attack: { weapon: "Sword" } };

  it("puts the action at the end when there is no beforeActionId", () => {
    const s = combatReducer(withQueue(queued("q1")), {
      type: "action_restored", declaredSource: "queue",
      payload: { actionId: "x", action: detail },
    });
    expect(s.queue.map((q) => q.actionId)).toEqual(["q1", "x"]);
    expect(s.queue[1]).toMatchObject({ actorId: "a1", action: detail });
  });

  it("puts the action before beforeActionId", () => {
    const s = combatReducer(withQueue(queued("q1"), queued("q2")), {
      type: "action_restored", declaredSource: "queue",
      payload: { actionId: "x", action: detail, beforeActionId: "q2" },
    });
    expect(s.queue.map((q) => q.actionId)).toEqual(["q1", "x", "q2"]);
  });

  it("goes to the end when beforeActionId is unknown", () => {
    const s = combatReducer(withQueue(queued("q1")), {
      type: "action_restored", declaredSource: "queue",
      payload: { actionId: "x", action: detail, beforeActionId: "nope" },
    });
    expect(s.queue.map((q) => q.actionId)).toEqual(["q1", "x"]);
  });

  it("keeps the place when the following action_queued redescribes it", () => {
    let s = combatReducer(withQueue(queued("q1"), queued("q2")), {
      type: "action_restored", declaredSource: "queue",
      payload: { actionId: "x", action: detail, beforeActionId: "q2" },
    });
    s = combatReducer(s, { type: "action_queued", payload: queued("x", { bars: ["action", "move"] }) });
    expect(s.queue.map((q) => q.actionId)).toEqual(["q1", "x", "q2"]);
    expect(s.queue[1].bars).toEqual(["action", "move"]);
  });

  it("does not duplicate an action already in the queue", () => {
    const s = combatReducer(withQueue(queued("x")), {
      type: "action_restored", declaredSource: "queue", payload: { actionId: "x", action: detail },
    });
    expect(s.queue).toHaveLength(1);
  });

  it("forgets the remembered cancellation", () => {
    const cancelled = combatReducer(withQueue(queued("x", { action: detail })), {
      type: "action_cancelled", payload: { actionId: "x" },
    });
    expect(cancelled.cancelledActions.x).toBeDefined();
    const s = combatReducer(cancelled, {
      type: "action_restored", declaredSource: "queue", payload: { actionId: "x", action: detail },
    });
    expect(s.cancelledActions).toEqual({});
  });
});

describe("combatReducer — action_restored (owner)", () => {
  const declaration = {
    uuid: "x", actorId: "a1", reactionKind: "", targetId: ["m1"], attack: { weapon: "Sword" },
  };

  it("brings the declared action back at the end", () => {
    const base = { ...initialCombatState, declared: [declaredOf("d1")] };
    const s = combatReducer(base, {
      type: "action_restored", declaredSource: "ownQueue", receivedAt: 50,
      payload: { actionId: "x", action: declaration },
    });
    expect(s.declared.map((d) => d.id)).toEqual(["d1", "x"]);
    expect(s.declared[1]).toMatchObject({
      id: "x", actorId: "a1", status: "queued", fromComposer: false,
      attack: { targets: ["m1"], weapon: "Sword" },
    });
    expect(s.queue).toEqual([]);
  });

  it("brings it back before beforeActionId", () => {
    const base = { ...initialCombatState, declared: [declaredOf("d1"), declaredOf("d2")] };
    const s = combatReducer(base, {
      type: "action_restored", declaredSource: "ownQueue",
      payload: { actionId: "x", action: declaration, beforeActionId: "d2" },
    });
    expect(s.declared.map((d) => d.id)).toEqual(["d1", "x", "d2"]);
  });

  it("restores a move with its squares", () => {
    const s = combatReducer(initialCombatState, {
      type: "action_restored", declaredSource: "ownQueue",
      payload: {
        actionId: "x",
        action: { uuid: "x", actorId: "a1", reactionKind: "", move: { category: "Dash", from: [1, 1, 0], position: [3, 1, 0] } },
      },
    });
    expect(s.declared[0].move).toEqual({ category: "Dash", from: [1, 1, 0], to: [3, 1, 0] });
  });

  it("restores an interaction", () => {
    const s = combatReducer(initialCombatState, {
      type: "action_restored", declaredSource: "ownQueue",
      payload: { actionId: "x", action: { uuid: "x", actorId: "a1", targetId: ["w1"], interact: { kind: "open" } } },
    });
    expect(s.declared[0].interact).toEqual({ kind: "open", targets: ["w1"] });
  });

  it("does not duplicate a declared action already there", () => {
    const base = { ...initialCombatState, declared: [declaredOf("x")] };
    const s = combatReducer(base, {
      type: "action_restored", declaredSource: "ownQueue", payload: { actionId: "x", action: declaration },
    });
    expect(s.declared).toHaveLength(1);
  });

  it("is the default when declaredSource is missing", () => {
    const s = combatReducer(initialCombatState, { type: "action_restored", payload: { actionId: "x", action: declaration } });
    expect(s.declared.map((d) => d.id)).toEqual(["x"]);
  });
});

describe("combatReducer — reaction_restored", () => {
  const payload = { turnId: "t", reactionId: "r1", actorId: "t1", reactionKind: "dodge", consumedActionIds: ["c1"] };

  it("owner: puts the reaction in ownReactions as attached", () => {
    const s = combatReducer(initialCombatState, { type: "reaction_restored", payload });
    expect(s.ownReactions).toEqual([
      { reactionId: "r1", actorId: "t1", turnId: "t", kind: "dodge", status: "attached", consumedActionIds: ["c1"] },
    ]);
  });

  it("does not touch a sending reaction of the same actor", () => {
    const base = combatReducer(initialCombatState, {
      type: "REACTION_SENT", payload: { actorId: "t1", turnId: "t", kind: "escape" },
    });
    const s = combatReducer(base, { type: "reaction_restored", payload });
    expect(s.ownReactions.map((r) => r.status)).toEqual(["sending", "attached"]);
  });

  it("keeps (does not duplicate) an entry with the same reactionId", () => {
    const once = combatReducer(initialCombatState, { type: "reaction_restored", payload });
    const twice = combatReducer(once, { type: "reaction_restored", payload });
    expect(twice.ownReactions).toHaveLength(1);
  });

  it("keeps an already opened one as opened", () => {
    const base: CombatState = {
      ...initialCombatState,
      ownReactions: [{ reactionId: "r1", actorId: "t1", turnId: "t", kind: "dodge", status: "opened", consumedActionIds: [] }],
    };
    const s = combatReducer(base, { type: "reaction_restored", payload });
    expect(s.ownReactions[0].status).toBe("opened");
  });

  it("master (declaredSource queue) without replacedReactionId: does not invent an own reaction", () => {
    const s = combatReducer(initialCombatState, {
      type: "reaction_restored", payload, declaredSource: "queue",
    });
    expect(s.ownReactions).toEqual([]);
  });

  it("master (declaredSource queue) with replacedReactionId: does not invent an own reaction", () => {
    const s = combatReducer(initialCombatState, {
      type: "reaction_restored", payload: { ...payload, replacedReactionId: "seated" }, declaredSource: "queue",
    });
    expect(s.ownReactions).toEqual([]);
  });

  it("master (declaredSource queue): still forgets the remembered reaction", () => {
    const base: CombatState = { ...initialCombatState, knownReactions: { r1: pending("r1") } };
    const s = combatReducer(base, { type: "reaction_restored", payload, declaredSource: "queue" });
    expect(s.knownReactions).toEqual({});
  });

  it("removes the reaction from the remembered ones", () => {
    const base: CombatState = { ...initialCombatState, knownReactions: { r1: pending("r1") } };
    const s = combatReducer(base, { type: "reaction_restored", payload });
    expect(s.knownReactions).toEqual({});
  });
});

describe("combatReducer — memory of cancelled actions and swapped reactions", () => {
  it("remembers the queued action when action_cancelled arrives", () => {
    const q = queued("x", { actorId: "a9" });
    const s = combatReducer(withQueue(q, queued("y")), { type: "action_cancelled", payload: { actionId: "x" } });
    expect(s.cancelledActions).toEqual({ x: q });
    expect(s.queue.map((i) => i.actionId)).toEqual(["y"]);
  });

  it("remembers nothing for an action that was not in the queue", () => {
    const s = combatReducer({ ...initialCombatState, declared: [declaredOf("d1")] }, {
      type: "action_cancelled", payload: { actionId: "d1" },
    });
    expect(s.cancelledActions).toEqual({});
  });

  it("remembers the reactions of every unsettled resolution", () => {
    const r1 = pending("r1");
    const r2 = pending("r2", "t2", "escape");
    let s = combatReducer(initialCombatState, { type: "resolution_updated", payload: resolution([r1, r2]) });
    expect(s.knownReactions).toEqual({ r1, r2 });
    // r1 sai das pendentes (trocada ou aberta): a descrição continua.
    s = combatReducer(s, { type: "resolution_updated", payload: resolution([r2]) });
    expect(s.knownReactions).toEqual({ r1, r2 });
  });

  it("learns reactions from match_full_state.resolution", () => {
    const r1 = pending("r1");
    const s = combatReducer(initialCombatState, {
      type: "match_full_state", payload: { roundMode: "Free", resolution: resolution([r1]) },
    });
    expect(s.knownReactions).toEqual({ r1 });
  });

  it("clears both memories on turn_closed", () => {
    const base: CombatState = {
      ...initialCombatState,
      cancelledActions: { x: queued("x") },
      knownReactions: { r1: pending("r1") },
    };
    const s = combatReducer(base, { type: "turn_closed", payload: { turnId: "t" } });
    expect(s.cancelledActions).toEqual({});
    expect(s.knownReactions).toEqual({});
  });

  it("restore_refused is an ordinary error", () => {
    const s = combatReducer(initialCombatState, {
      type: "WS_ERROR",
      payload: { code: "restore_refused", message: "A ação não voltou: x.", sentType: "remove_status_effect", at: 1 },
    });
    expect(s.lastError?.code).toBe("restore_refused");
  });

  it("carries characterIds of status_effect_exists in lastError", () => {
    const s = combatReducer(initialCombatState, {
      type: "WS_ERROR",
      payload: { code: "status_effect_exists", message: "m", sentType: "apply_status_effect", at: 1, characterIds: ["c1"] },
    });
    expect(s.lastError?.characterIds).toEqual(["c1"]);
  });
});
