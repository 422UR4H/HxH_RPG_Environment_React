import { describe, it, expect } from "vitest";
import { combatReducer, initialCombatState } from "../combatReducer";
import type { CombatAction, CombatState, DeclaredAction } from "../combatReducer";

const declaredOf = (id: string, extra: Partial<DeclaredAction> = {}): DeclaredAction => ({
  id, actorId: "c1", status: "queued", fromComposer: true, at: 0,
  move: { category: "Dash", from: [1, 1, 0], to: [3, 1, 0] },
  ...extra,
});
const withDeclared = (...list: DeclaredAction[]): CombatState => ({ ...initialCombatState, declared: list });
const cancelled = (actionId: string, blockedBy?: string[]): CombatAction => ({
  type: "action_cancelled",
  payload: { actionId, ...(blockedBy ? { blockedBy: blockedBy as never } : {}) },
});

describe("combatReducer — cancelledOwn", () => {
  it("starts with a stable empty list and no cancel requests", () => {
    expect(initialCombatState.cancelledOwn).toEqual([]);
    expect(initialCombatState.cancelRequested).toEqual([]);
  });

  it("records an own declared action cancelled by a status, with blockedBy", () => {
    const d = declaredOf("a1");
    const s = combatReducer(withDeclared(d), cancelled("a1", ["stunned", "restrained"]));
    expect(s.cancelledOwn).toEqual([{ id: "a1", declared: d, blockedBy: ["stunned", "restrained"] }]);
    expect(s.declared).toEqual([]);
  });

  it("records the notice without blockedBy when the server did not send it", () => {
    const d = declaredOf("a1");
    const s = combatReducer(withDeclared(d), cancelled("a1"));
    expect(s.cancelledOwn).toEqual([{ id: "a1", declared: d }]);
    expect(s.cancelledOwn[0]).not.toHaveProperty("blockedBy");
  });

  it("ignores an action that is not mine (queue only)", () => {
    const before: CombatState = {
      ...initialCombatState,
      queue: [{ actionId: "q1", actorId: "n1", bars: ["action"] }],
    };
    const s = combatReducer(before, cancelled("q1", ["stunned"]));
    expect(s.cancelledOwn).toBe(initialCombatState.cancelledOwn);
    expect(s.queue).toEqual([]);
  });

  it("an unknown id changes nothing", () => {
    const before = withDeclared(declaredOf("a1"));
    expect(combatReducer(before, cancelled("zzz", ["stunned"]))).toBe(before);
  });

  it("keeps the notices in arrival order", () => {
    const s = [cancelled("a1", ["stunned"]), cancelled("a2")].reduce(
      combatReducer, withDeclared(declaredOf("a1"), declaredOf("a2")),
    );
    expect(s.cancelledOwn.map((c) => c.id)).toEqual(["a1", "a2"]);
  });

  it("CANCELLED_OWN_DISMISSED removes by id and returns the stable empty list at the end", () => {
    const s1 = [cancelled("a1"), cancelled("a2")].reduce(combatReducer, withDeclared(declaredOf("a1"), declaredOf("a2")));
    const s2 = combatReducer(s1, { type: "CANCELLED_OWN_DISMISSED", payload: { id: "a1" } });
    expect(s2.cancelledOwn.map((c) => c.id)).toEqual(["a2"]);
    const s3 = combatReducer(s2, { type: "CANCELLED_OWN_DISMISSED", payload: { id: "a2" } });
    expect(s3.cancelledOwn).toBe(initialCombatState.cancelledOwn);
  });

  it("dismissing an unknown id keeps the same state", () => {
    expect(combatReducer(initialCombatState, { type: "CANCELLED_OWN_DISMISSED", payload: { id: "x" } })).toBe(initialCombatState);
  });
});

describe("combatReducer — cancelledOwn and action_restored", () => {
  const restoredOf = (actionId: string): CombatAction => ({
    type: "action_restored",
    payload: {
      actionId,
      action: { actorId: "c1", move: { category: "Dash", from: [1, 1, 0], position: [3, 1, 0] } },
    },
  } as unknown as CombatAction);

  it("action_restored of my own action removes its notice and puts the action back in declared", () => {
    const cancelledState = combatReducer(withDeclared(declaredOf("a1"), declaredOf("a2")), cancelled("a1", ["stunned"]));
    const s = combatReducer(cancelledState, restoredOf("a1"));
    expect(s.cancelledOwn).toEqual([]);
    expect(s.declared.map((d) => d.id)).toContain("a1");
  });

  it("returns the stable empty list when the restored notice was the last one", () => {
    const cancelledState = combatReducer(withDeclared(declaredOf("a1")), cancelled("a1", ["stunned"]));
    expect(combatReducer(cancelledState, restoredOf("a1")).cancelledOwn).toBe(initialCombatState.cancelledOwn);
  });

  it("keeps the notices of the other actions", () => {
    const cancelledState = [cancelled("a1", ["stunned"]), cancelled("a2")].reduce(
      combatReducer, withDeclared(declaredOf("a1"), declaredOf("a2")),
    );
    const s = combatReducer(cancelledState, restoredOf("a1"));
    expect(s.cancelledOwn.map((c) => c.id)).toEqual(["a2"]);
  });

  it("match_full_state drops the notices whose action is back in declared", () => {
    const a1 = declaredOf("a1");
    const before: CombatState = {
      ...withDeclared(a1),
      cancelledOwn: [{ id: "a1", declared: a1 }, { id: "a2", declared: declaredOf("a2") }],
    };
    const full = {
      type: "match_full_state",
      payload: { scene: "battle", roundMode: "free", ownQueue: [{ actionId: "a1", actorId: "c1" }] },
    } as unknown as CombatAction;
    const s = combatReducer(before, full);
    expect(s.declared.map((d) => d.id)).toEqual(["a1"]);
    expect(s.cancelledOwn.map((c) => c.id)).toEqual(["a2"]);
  });
});

describe("combatReducer — own cancel request", () => {
  it("a cancel the player asked for gives no notice and clears the registration", () => {
    const s = [
      { type: "CANCEL_REQUESTED", payload: { actionId: "a1" } } as CombatAction,
      cancelled("a1"),
    ].reduce(combatReducer, withDeclared(declaredOf("a1")));
    expect(s.cancelledOwn).toEqual([]);
    expect(s.cancelRequested).toEqual([]);
    expect(s.declared).toEqual([]);
  });

  it("another own action cancelled meanwhile still gives a notice", () => {
    const s = [
      { type: "CANCEL_REQUESTED", payload: { actionId: "a1" } } as CombatAction,
      cancelled("a2", ["stunned"]),
    ].reduce(combatReducer, withDeclared(declaredOf("a1"), declaredOf("a2")));
    expect(s.cancelledOwn.map((c) => c.id)).toEqual(["a2"]);
    expect(s.cancelRequested).toEqual(["a1"]);
  });

  it("registers each id once", () => {
    const req: CombatAction = { type: "CANCEL_REQUESTED", payload: { actionId: "a1" } };
    expect([req, req].reduce(combatReducer, initialCombatState).cancelRequested).toEqual(["a1"]);
  });

  it("a refused cancel_action drops the oldest registration", () => {
    const s = [
      { type: "CANCEL_REQUESTED", payload: { actionId: "a1" } } as CombatAction,
      { type: "CANCEL_REQUESTED", payload: { actionId: "a2" } } as CombatAction,
      { type: "WS_ERROR", payload: { code: "x", message: "m", sentType: "cancel_action", at: 1 } } as CombatAction,
    ].reduce(combatReducer, initialCombatState);
    expect(s.cancelRequested).toEqual(["a2"]);
    expect(s.lastError?.sentType).toBe("cancel_action");
  });

  it("an error from another send leaves the registrations alone", () => {
    const s = [
      { type: "CANCEL_REQUESTED", payload: { actionId: "a1" } } as CombatAction,
      { type: "WS_ERROR", payload: { code: "x", message: "m", sentType: "close_turn", at: 1 } } as CombatAction,
    ].reduce(combatReducer, initialCombatState);
    expect(s.cancelRequested).toEqual(["a1"]);
  });

  it("match_full_state drops pending registrations (new socket, the ack never comes)", () => {
    const s = [
      { type: "CANCEL_REQUESTED", payload: { actionId: "a1" } } as CombatAction,
      { type: "match_full_state", payload: { roundMode: "" } } as CombatAction,
    ].reduce(combatReducer, initialCombatState);
    expect(s.cancelRequested).toEqual([]);
  });
});

describe("combatReducer — fullStateSeq", () => {
  it("counts each match_full_state and nothing else", () => {
    expect(initialCombatState.fullStateSeq).toBe(0);
    const full = { type: "match_full_state", payload: { scene: "battle", roundMode: "free" } } as unknown as CombatAction;
    const once = combatReducer(initialCombatState, full);
    expect(once.fullStateSeq).toBe(1);
    expect(combatReducer(once, full).fullStateSeq).toBe(2);
    const other = combatReducer(once, { type: "ERROR_DISMISSED" } as CombatAction);
    expect(other.fullStateSeq).toBe(1);
  });
});
