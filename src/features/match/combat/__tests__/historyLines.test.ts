import { describe, it, expect } from "vitest";
import { rowLine } from "../historyLines";
import type { HistoryRow } from "../historyRows";
import type { TableEvent } from "../combatReducer";
import type { HistoryTurn } from "../../../../types/matchHistory";

const nameOf = (id: string) => ({ c1: "Gon", c2: "Killua" })[id] ?? id;
const stamp = { at: 1, receivedAt: 1 };
const liveRow = (event: TableEvent): HistoryRow => ({ source: "live", key: "k", at: 1, event });
const restBase = { source: "rest", key: "k", at: 1 } as const;
const line = (row: HistoryRow) => rowLine(row, nameOf, "square");

const restTurn: HistoryTurn = {
  uuid: "t1", createdAt: "2026-01-01T00:00:00Z", finishedAt: "2026-01-01T00:01:00Z",
  action: { uuid: "a1", actorId: "c1", reactionKind: "" },
  statusEffects: [], masterActions: [{
    uuid: "m1", kind: "removePiece", happenedAt: "2026-01-01T00:00:30Z",
    content: { characterId: "c2", pieceId: "p2" },
  }],
};

describe("rowLine", () => {
  it("classifies a live hp loss as damage", () => {
    const l = line(liveRow({ kind: "hp_changed", ...stamp, characterId: "c1", hp: 8, maxHp: 20, hpChange: -12 }));
    expect(l.kind).toBe("damage");
    expect(l.text).toBe("Gon: 8/20 (−12)");
  });

  it("classifies a live hp gain as heal", () => {
    const l = line(liveRow({ kind: "hp_changed", ...stamp, characterId: "c1", hp: 15, maxHp: 20, hpChange: 7 }));
    expect(l).toEqual({ kind: "heal", text: "Gon: 15/20 (+7)" });
  });

  it("classifies a live zero hp change as hp", () => {
    const l = line(liveRow({ kind: "hp_changed", ...stamp, characterId: "c1", hp: 20, maxHp: 20, hpChange: 0 }));
    expect(l).toEqual({ kind: "hp", text: "Gon: 20/20" });
  });

  it("classifies a live turn_opened as turnOpened", () => {
    const l = line(liveRow({ kind: "turn_opened", ...stamp, turnId: "t1", actorId: "c1" }));
    expect(l).toEqual({ kind: "turnOpened", text: "Turno de Gon" });
  });

  it("classifies a live turn_closed as turn", () => {
    const l = line(liveRow({ kind: "turn_closed", ...stamp, turnId: "t1", actorId: "c1" }));
    expect(l).toEqual({ kind: "turn", text: "Fim do turno de Gon" });
  });

  it("classifies a REST turn as turn and keeps master actions as details", () => {
    const l = line({ ...restBase, kind: "turn", turn: restTurn });
    expect(l.kind).toBe("turn");
    expect(l.text).toBe("Turno de Gon");
    expect(l.details).toEqual(["Mestre tirou Killua do mapa"]);
  });

  it("classifies round, regime, scene and clock as system", () => {
    expect(line(liveRow({ kind: "round_closed", ...stamp, roundMode: "Race" }))).toEqual({ kind: "system", text: "Fim da rodada" });
    expect(line(liveRow({ kind: "round_mode_changed", ...stamp, mode: "Free" }))).toEqual({ kind: "system", text: "Regime: Livre" });
    expect(line({ ...restBase, kind: "round_closed" })).toEqual({ kind: "system", text: "Fim da rodada" });
    expect(line({ ...restBase, kind: "round_mode_changed", mode: "Race" })).toEqual({ kind: "system", text: "Regime: Disputado" });
    expect(line({ ...restBase, kind: "scene", scene: { uuid: "s1", category: "battle", briefDesc: "Floresta", createdAt: "", rounds: [] } }))
      .toEqual({ kind: "system", text: "Cena: Floresta" });
    expect(line({ ...restBase, kind: "clock", change: { kind: "start" } }).kind).toBe("system");
  });

  it("classifies a master_action as master", () => {
    const l = line({ ...restBase, kind: "master_action", masterAction: restTurn.masterActions[0] });
    expect(l).toEqual({ kind: "master", text: "Mestre tirou Killua do mapa" });
  });

  it("classifies an action_cancelled as cancelled", () => {
    const l = line({ ...restBase, kind: "action_cancelled", actorId: "c1" });
    expect(l).toEqual({ kind: "cancelled", text: "Ação de Gon cancelada" });
  });

  describe("action_cancelled with a status cause", () => {
    const cancelled = (blockedBy?: string[], byStatus: boolean | undefined = blockedBy && blockedBy.length > 0 ? true : undefined): Extract<HistoryRow, { kind: "action_cancelled" }> => ({ ...restBase, kind: "action_cancelled", actorId: "c1", byStatus, blockedBy });

    it("names one cause", () => {
      expect(line(cancelled(["stunned"]))).toEqual({ kind: "cancelled", text: "Cancelada por atordoamento" });
    });

    it("joins two causes", () => {
      expect(line(cancelled(["stunned", "paralyzed"])).text).toBe("Cancelada por atordoamento e paralisia");
    });

    it("adds the action when it can be described", () => {
      const l = line({ ...cancelled(["restrained"]), action: { uuid: "a1", actorId: "c1", reactionKind: "", targetId: ["c2"], attack: { weapon: "" } } as never });
      expect(l.text).toMatch(/^Cancelada por prisão: /);
    });

    it("says only 'um status' when byStatus has no visible kinds", () => {
      expect(line(cancelled(undefined, true))).toEqual({ kind: "cancelled", text: "Cancelada por um status" });
      expect(line(cancelled([], true)).text).toBe("Cancelada por um status");
    });

    it("joins three causes", () => {
      expect(line(cancelled(["stunned", "paralyzed", "restrained"])).text).toBe("Cancelada por atordoamento, paralisia e prisão");
    });

    it("names no one without a cause", () => {
      expect(line(cancelled(undefined)).text).toBe("Ação de Gon cancelada");
      expect(line(cancelled([])).text).toBe("Ação de Gon cancelada");
    });

    it("falls back to the lowercase status label for a kind outside the table", () => {
      expect(line(cancelled(["openGuard"])).text).toBe("Cancelada por guarda aberta");
      expect(line(cancelled(["prone"])).text).toBe("Cancelada por queda");
      expect(line(cancelled(["toString"])).text).toBe("Cancelada por toString");
    });
  });
});
