import { describe, it, expect } from "vitest";
import {
  normalizeBars,
  normalizeCloseTurnRefused,
  normalizeCombatMessage,
  normalizeMatchFullState,
  normalizeQueuedAction,
  normalizeResolution,
} from "../normalizeWire";

describe("normalizeWire — R33", () => {
  it("normaliza order/characters/prices null (bars_updated cru do Go)", () => {
    const out = normalizeBars({ seq: 1, prices: null, characters: null, order: null });
    expect(out).toEqual({ seq: 1, prices: {}, provisionalPrices: {}, characters: [], order: [] });
  });

  it("normaliza actionSpeeds/moveSpeeds null de um personagem", () => {
    const out = normalizeBars({
      seq: 2,
      prices: {},
      characters: [
        { characterId: "c1", actionBalance: 1, moveBalance: 0, actionSpeeds: null, moveSpeeds: null },
      ],
      order: null,
    });
    expect(out.characters).toEqual([
      { characterId: "c1", actionCarry: 1, moveCarry: 0, actionBalance: 1, moveBalance: 0, actionSpeeds: [], moveSpeeds: [], pendingActionSpeeds: [], pendingMoveSpeeds: [], deferredActionSpeeds: [], deferredMoveSpeeds: [] },
    ]);
  });

  it("normaliza bars null dentro de um slot de order", () => {
    const out = normalizeBars({
      seq: 3,
      prices: {},
      characters: [],
      order: [{ actorId: "c1", key: 5, bars: null } as unknown as never],
    });
    expect(out.order).toEqual([{ actorId: "c1", key: 5, bars: [] }]);
  });

  it("mantém valores já presentes intactos", () => {
    const out = normalizeBars({
      seq: 9,
      prices: { action: 14 },
      characters: [
        { characterId: "c1", actionBalance: 1, moveBalance: 0, actionSpeeds: [1, 2], moveSpeeds: [3] },
      ],
      order: [{ actorId: "c1", key: 5, bars: ["action"] }],
    });
    expect(out).toEqual({
      seq: 9,
      prices: { action: 14 },
      provisionalPrices: {},
      characters: [
        { characterId: "c1", actionCarry: 1, moveCarry: 0, actionBalance: 1, moveBalance: 0, actionSpeeds: [1, 2], moveSpeeds: [3], pendingActionSpeeds: [], pendingMoveSpeeds: [], deferredActionSpeeds: [], deferredMoveSpeeds: [] },
      ],
      order: [{ actorId: "c1", key: 5, bars: ["action"] }],
    });
  });

  it("normalizeBars fills master-only fields absent from a player payload", () => {
    const out = normalizeBars({
      seq: 4,
      prices: {},
      characters: [
        { characterId: "c1", actionCarry: -1.5, moveCarry: 0, actionBalance: -1.5, moveBalance: 0, actionSpeeds: [], moveSpeeds: [] },
      ],
      order: [],
    });
    expect(out.provisionalPrices).toEqual({});
    expect(out.characters[0]).toEqual({
      characterId: "c1",
      actionCarry: -1.5,
      moveCarry: 0,
      actionBalance: -1.5,
      moveBalance: 0,
      actionSpeeds: [],
      moveSpeeds: [],
      pendingActionSpeeds: [],
      pendingMoveSpeeds: [],
      deferredActionSpeeds: [],
      deferredMoveSpeeds: [],
    });
  });

  it("normalizeBars defaults carries to the balance when absent (old server)", () => {
    const out = normalizeBars({
      seq: 5,
      prices: {},
      characters: [{ characterId: "c1", actionBalance: 3, moveBalance: 2, actionSpeeds: [], moveSpeeds: [] }],
      order: [],
    });
    expect(out.characters[0]).toMatchObject({ actionCarry: 3, moveCarry: 2 });
  });

  it("normalizeBars passes master values through", () => {
    const out = normalizeBars({
      seq: 7,
      prices: {},
      provisionalPrices: { action: 11 },
      characters: [
        {
          characterId: "c2",
          actionCarry: 0,
          moveCarry: 0,
          actionBalance: 12,
          moveBalance: 0,
          actionSpeeds: [],
          moveSpeeds: [],
          pendingActionSpeeds: [23],
          deferredActionSpeeds: [9],
        },
      ],
      order: [],
    });
    expect(out.provisionalPrices).toEqual({ action: 11 });
    expect(out.characters[0]).toMatchObject({
      pendingActionSpeeds: [23],
      pendingMoveSpeeds: [],
      deferredActionSpeeds: [9],
      deferredMoveSpeeds: [],
    });
  });

  it("normaliza targets e action.diceRolled null de resolution_updated", () => {
    const out = normalizeResolution({
      turnId: "t1",
      isSettled: true,
      targets: null,
      action: {
        skillName: "Force",
        skillValue: 3,
        diceRolled: null,
        total: 10,
        isCritical: false,
        isCriticalFailure: false,
      },
    });
    expect(out.targets).toEqual([]);
    expect(out.action?.diceRolled).toEqual([]);
  });

  it("mantém action ausente como undefined", () => {
    const out = normalizeResolution({ turnId: "t1", isSettled: false, targets: [] });
    expect(out.action).toBeUndefined();
  });

  it("normaliza pendingReactions null de close_turn_refused", () => {
    const out = normalizeCloseTurnRefused({ turnId: "t1", pendingReactions: null });
    expect(out.pendingReactions).toEqual([]);
  });

  it("normaliza bars null de action_queued/queue", () => {
    const out = normalizeQueuedAction({ actionId: "a1", actorId: "c1", bars: null });
    expect(out.bars).toEqual([]);
  });

  // T13/B1: `action` (actionwire.Full) não tem lista nil-ável nenhuma (toda `omitempty`) —
  // passa intacto, byte a byte, enquanto `bars` continua normalizado como sempre.
  it("action_queued keeps move.stackedOn", () => {
    const action = {
      uuid: "a2", actorId: "c1", reactionKind: "",
      move: { category: "Dash", position: [6, 4, 0] as [number, number, number], stackedOn: "a1", finalSpeed: 12 },
    };
    const out = normalizeQueuedAction({ actionId: "a2", actorId: "c1", bars: ["move"], action });
    expect(out.action?.move?.stackedOn).toBe("a1");
  });

  it("action_queued com a action completa e bars null: action intacta, bars vira []", () => {
    const action = {
      uuid: "a1",
      actorId: "c1",
      reactionKind: "",
      targetId: ["c2"],
      speed: { bar: 0, rollCheck: { skillName: "Legerity", skillValue: 14, attempts: { primary: [6, 8] }, result: 14 } },
      move: {
        category: "Dash",
        from: [4, 4, 0] as [number, number, number],
        position: [6, 4, 0] as [number, number, number],
        speed: { skillName: "Accelerate", skillValue: 0, attempts: { primary: [5, 7] }, result: 12 },
        finalSpeed: 12,
      },
      attack: {
        weapon: "Sword",
        hit: { skillName: "Accuracy", skillValue: 0, attempts: { primary: [6, 8] }, result: 14 },
        damage: { skillName: "Force", skillValue: 0, attempts: { primary: [4] }, result: 4 },
        relativeVelocity: 0,
      },
    };
    const out = normalizeQueuedAction({ actionId: "a1", actorId: "c1", bars: null, action });
    expect(out.bars).toEqual([]);
    expect(out.action).toEqual(action);
  });

  it("normaliza match_full_state.bars, .resolution e .queue", () => {
    const out = normalizeMatchFullState({
      roundMode: "Free",
      bars: { seq: 1, prices: null, characters: null, order: null },
      resolution: { turnId: "t1", isSettled: true, targets: null },
      queue: [{ actionId: "a1", actorId: "c1", bars: null }],
    });
    expect(out.bars).toEqual({ seq: 1, prices: {}, provisionalPrices: {}, characters: [], order: [] });
    expect(out.resolution?.targets).toEqual([]);
    expect(out.queue).toEqual([{ actionId: "a1", actorId: "c1", bars: [] }]);
  });

  it("match_full_state sem resolution/queue mantém undefined", () => {
    const out = normalizeMatchFullState({
      roundMode: "",
      bars: { seq: 0, prices: null, characters: null, order: null },
    });
    expect(out.resolution).toBeUndefined();
    expect(out.queue).toBeUndefined();
  });

  it("match_full_state.ownQueue: [] fica [], ausente fica ausente, null vira ausente (B12)", () => {
    const bars = { seq: 0, prices: null, characters: null, order: null };
    expect(normalizeMatchFullState({ roundMode: "", bars, ownQueue: [] }).ownQueue).toEqual([]);
    expect(normalizeMatchFullState({ roundMode: "", bars }).ownQueue).toBeUndefined();
    // Um `null` não é "nada seu na fila": lido como [], descartaria declaradas que o
    // servidor talvez tenha. Sem a lista, não se reconcilia.
    expect(normalizeMatchFullState({ roundMode: "", bars, ownQueue: null }).ownQueue).toBeUndefined();
  });

  it("normalizeCombatMessage roteia bars_updated pelo normalizador certo", () => {
    const out = normalizeCombatMessage({
      type: "bars_updated",
      payload: { seq: 1, prices: null, characters: null, order: null },
    });
    expect(out).toEqual({
      type: "bars_updated",
      payload: { seq: 1, prices: {}, provisionalPrices: {}, characters: [], order: [] },
    });
  });

  it("normalizeCombatMessage deixa passar tipos sem slice/map nil-ável", () => {
    const out = normalizeCombatMessage({ type: "turn_closed", payload: { turnId: "t1" } });
    expect(out).toEqual({ type: "turn_closed", payload: { turnId: "t1" } });
  });

  it("status_effects_updated: null vira [] e a lista cheia passa intacta", () => {
    expect(
      normalizeCombatMessage({ type: "status_effects_updated", payload: { characterId: "c1", statusEffects: null } }),
    ).toEqual({ type: "status_effects_updated", payload: { characterId: "c1", statusEffects: [] } });
    const list = [{ id: "s1", kind: "restrained", params: {}, appliedAt: "2026-12-01T00:00:00Z" }];
    expect(
      normalizeCombatMessage({ type: "status_effects_updated", payload: { characterId: "c1", statusEffects: list } }),
    ).toEqual({ type: "status_effects_updated", payload: { characterId: "c1", statusEffects: list } });
  });

  it("status effects: keeps the master's turnActionId/cancelledActionIds/swappedReactionIds and drops null or empty lists", () => {
    const base = { kind: "stunned", params: {}, appliedAt: "2026-12-01T00:00:00Z" };
    const out = normalizeCombatMessage({
      type: "status_effects_updated",
      payload: {
        characterId: "c1",
        statusEffects: [
          { ...base, id: "s1", turnActionId: "t1", cancelledActionIds: ["a1"], swappedReactionIds: ["r1"] },
          { ...base, id: "s2", cancelledActionIds: null, swappedReactionIds: [] },
        ],
      },
    });
    expect(out).toEqual({
      type: "status_effects_updated",
      payload: {
        characterId: "c1",
        statusEffects: [
          { ...base, id: "s1", turnActionId: "t1", cancelledActionIds: ["a1"], swappedReactionIds: ["r1"] },
          { ...base, id: "s2" },
        ],
      },
    });
  });

  it("match_full_state normalizes the statusEffects map the same way", () => {
    const base = { kind: "stunned", params: {}, appliedAt: "2026-12-01T00:00:00Z" };
    const out = normalizeCombatMessage({
      type: "match_full_state",
      payload: {
        roundMode: "Free",
        bars: { seq: 1, prices: {}, characters: [], order: [] },
        statusEffects: { c1: [{ ...base, id: "s1", cancelledActionIds: ["a1"], swappedReactionIds: null }] },
      },
    });
    expect(out.type === "match_full_state" && out.payload.statusEffects).toEqual({
      c1: [{ ...base, id: "s1", cancelledActionIds: ["a1"] }],
    });
  });

  it("action_queued keeps statusNotes", () => {
    const notes = [{ kind: "injured", domain: "attack" }, { kind: "compelled", conduct: "fugir", irresistible: true }];
    const out = normalizeCombatMessage({
      type: "action_queued",
      payload: { actionId: "a1", actorId: "x", bars: ["action"], statusNotes: notes },
    });
    expect(out.type === "action_queued" && out.payload.statusNotes).toEqual(notes);
  });

  it("action_restored and reaction_restored pass through", () => {
    const restored = { actionId: "a1", action: { uuid: "a1" }, beforeActionId: "b" };
    expect(normalizeCombatMessage({ type: "action_restored", payload: restored })).toEqual({
      type: "action_restored", payload: restored,
    });
  });
});

describe("normalizeCombatMessage — action_cancelled blockedBy", () => {
  it("turns a null or empty blockedBy into an absent key", () => {
    expect(normalizeCombatMessage({ type: "action_cancelled", payload: { actionId: "a1", blockedBy: null } }))
      .toEqual({ type: "action_cancelled", payload: { actionId: "a1" } });
    expect(normalizeCombatMessage({ type: "action_cancelled", payload: { actionId: "a1", blockedBy: [] } }))
      .toEqual({ type: "action_cancelled", payload: { actionId: "a1" } });
  });

  it("keeps a filled blockedBy", () => {
    expect(normalizeCombatMessage({ type: "action_cancelled", payload: { actionId: "a1", blockedBy: ["stunned"] } }))
      .toEqual({ type: "action_cancelled", payload: { actionId: "a1", blockedBy: ["stunned"] } });
  });
});
