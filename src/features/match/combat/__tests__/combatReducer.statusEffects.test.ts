import { describe, it, expect } from "vitest";
import { combatReducer, initialCombatState, NO_STATUS_EFFECTS } from "../combatReducer";
import type { CombatState } from "../combatReducer";
import type { StatusEffect } from "../combatMessages";

const effect = (id: string, kind: StatusEffect["kind"] = "prone"): StatusEffect => ({
  id, kind, params: {}, appliedAt: "2026-11-17T14:03:22.123456Z",
});
const e1 = effect("e1");
const e2 = effect("e2", "bleeding");
const e3 = effect("e3", "burning");

const withEffects = (statusEffects: CombatState["statusEffects"]): CombatState => ({ ...initialCombatState, statusEffects });

describe("combatReducer — status effects", () => {
  it("starts with an empty map and exposes a frozen empty list", () => {
    expect(initialCombatState.statusEffects).toEqual({});
    expect(NO_STATUS_EFFECTS).toEqual([]);
    expect(Object.isFrozen(NO_STATUS_EFFECTS)).toBe(true);
  });

  it("replaces the whole map on match_full_state", () => {
    const s = combatReducer(withEffects({ a: [e1] }), {
      type: "match_full_state",
      payload: { roundMode: "", statusEffects: { b: [e2] } },
    });
    expect(s.statusEffects).toEqual({ b: [e2] });
  });

  it("clears the map when match_full_state has no statusEffects", () => {
    const s = combatReducer(withEffects({ a: [e1] }), {
      type: "match_full_state",
      payload: { roundMode: "" },
    });
    expect(s.statusEffects).toEqual({});
  });

  it("replaces one character's list on status_effects_updated", () => {
    const before = withEffects({ a: [e1], b: [e2] });
    const s = combatReducer(before, {
      type: "status_effects_updated",
      payload: { characterId: "a", statusEffects: [e3] },
    });
    expect(s.statusEffects).toEqual({ a: [e3], b: [e2] });
    expect(s.statusEffects.b).toBe(before.statusEffects.b);
  });

  it("removes the entry when the list arrives empty", () => {
    const s = combatReducer(withEffects({ a: [e1], b: [e2] }), {
      type: "status_effects_updated",
      payload: { characterId: "a", statusEffects: [] },
    });
    expect("a" in s.statusEffects).toBe(false);
    expect(s.statusEffects.b).toEqual([e2]);
  });
});
