import { describe, it, expect } from "vitest";
import { rowLine } from "../historyLines";
import type { HistoryRow } from "../historyRows";
import type { TableEvent } from "../combatReducer";
import type { HistoryStatusEvent, HistoryTurn } from "../../../../types/matchHistory";
import type { StatusEffect } from "../combatMessages";
import { historyNameOf } from "../historyLines";

const nameOf = (id: string) => ({ c1: "Gon", c2: "Killua" })[id] ?? id;
const stamp = { at: 1, receivedAt: 1 };
const liveRow = (event: TableEvent): HistoryRow => ({ source: "live", key: "k", at: 1, event });
const restBase = { source: "rest", key: "k", at: 1 } as const;
const line = (row: HistoryRow) => rowLine(row, nameOf, "square");

const restTurn: HistoryTurn = {
  uuid: "t1", createdAt: "2026-01-01T00:00:00Z", finishedAt: "2026-01-01T00:01:00Z",
  action: { uuid: "a1", actorId: "c1", reactionKind: "" },
  statusEffects: [], automaticTests: [], masterActions: [{
    uuid: "m1", kind: "removePiece", happenedAt: "2026-01-01T00:00:30Z",
    content: { characterId: "c2", pieceId: "p2" },
  }],
};

describe("rowLine", () => {
  it("uses the passage label when a previous map's door is absent from the live board", () => {
    const row: HistoryRow = { ...restBase, kind: "master_action", masterAction: {
      uuid: "door", happenedAt: "2026-01-01T00:00:30Z", kind: "wallInteract",
      content: { wallIds: ["w1"], interact: "open" },
    } };
    expect(rowLine(row, () => "Desconhecido", "square").text).toBe("Mestre: abrir a passagem");
    expect(rowLine(row, () => "Porta de madeira", "square").text).toBe("Mestre: abrir Porta de madeira");
  });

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
    expect(l.details).toEqual([{ text: "Mestre tirou Killua do mapa" }]);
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

  it("uses the projected reason for pauses and never assumes a manual pause", () => {
    expect(line({ ...restBase, kind: "clock", change: { kind: "pause", reason: "dying" } }).text)
      .toBe("O tempo real parou antes de uma morte");
    expect(line({ ...restBase, kind: "clock", change: { kind: "pause", reason: "awaitingMaster" } }).text)
      .toBe("O tempo real parou, esperando o mestre");
    expect(line({ ...restBase, kind: "clock", change: { kind: "pause" } }).text).toBe("O tempo real pausou");
  });

  it("shows a clock adjustment to the minute unless it includes seconds", () => {
    const adjust = (to: string, deltaSeconds: number) => line({ ...restBase, kind: "clock", change: { kind: "adjust", to, deltaSeconds } });
    expect(adjust("2000-01-01T08:31:00", 60).text).toBe("O mestre avançou o tempo 1 min — agora 01/01/2000 08:31");
    expect(adjust("2000-01-01T08:31:01", 1).text).toContain("08:31:01");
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
      expect(line(cancelled(["stunned"]))).toEqual({ kind: "cancelled", text: "Perdida por atordoamento" });
    });

    it("joins two causes", () => {
      expect(line(cancelled(["stunned", "paralyzed"])).text).toBe("Perdida por atordoamento e paralisia");
    });

    it("adds the action when it can be described", () => {
      const l = line({ ...cancelled(["restrained"]), action: { uuid: "a1", actorId: "c1", reactionKind: "", targetId: ["c2"], attack: { weapon: "" } } as never });
      expect(l.text).toMatch(/^Perdida por prisão: /);
    });

    it("says only 'um status' when byStatus has no visible kinds", () => {
      expect(line(cancelled(undefined, true))).toEqual({ kind: "cancelled", text: "Perdida por um status" });
      expect(line(cancelled([], true)).text).toBe("Perdida por um status");
    });

    it("joins three causes", () => {
      expect(line(cancelled(["stunned", "paralyzed", "restrained"])).text).toBe("Perdida por atordoamento, paralisia e prisão");
    });

    it("names no one without a cause", () => {
      expect(line(cancelled(undefined)).text).toBe("Ação de Gon cancelada");
      expect(line(cancelled([])).text).toBe("Ação de Gon cancelada");
    });

    it("falls back to the lowercase status label for a kind outside the table", () => {
      expect(line(cancelled(["openGuard"])).text).toBe("Perdida por guarda aberta");
      expect(line(cancelled(["prone"])).text).toBe("Perdida por queda");
      expect(line(cancelled(["toString"])).text).toBe("Perdida por toString");
    });
  });
  describe("status events", () => {
    const effect = (over: Partial<StatusEffect> = {}): StatusEffect => ({
      id: "e1", kind: "stunned", params: {}, appliedAt: "2026-01-01T00:00:00Z", ...over,
    });
    const ev = (over: Partial<HistoryStatusEvent> = {}): HistoryStatusEvent => ({
      uuid: "u1", change: "applied", characterId: "c1", happenedAt: "2026-01-01T00:00:10Z", statusEffect: effect(), ...over,
    });
    const statusLine = (e: HistoryStatusEvent) => line({ ...restBase, kind: "status", event: e });

    it("round event becomes a status card with the applied text", () => {
      expect(statusLine(ev())).toEqual({ kind: "status", text: "Gon ficou atordoado." });
    });

    it("writes the three changes (R17)", () => {
      expect(statusLine(ev({ change: "edited" })).text).toBe("Atordoado de Gon mudou.");
      expect(statusLine(ev({ change: "removed" })).text).toBe("Gon não está mais atordoado.");
    });

    it("uses the state form and label of senses and weakened", () => {
      const sense = effect({ kind: "sense", sense: "vision", params: { level: "nullified" } });
      expect(statusLine(ev({ statusEffect: sense })).text).toBe("Gon ficou com a visão anulada.");
      expect(statusLine(ev({ change: "edited", statusEffect: sense })).text).toBe("Visão anulada de Gon mudou.");
      const weak = effect({ kind: "weakened", aptitude: "mental" });
      expect(statusLine(ev({ change: "removed", statusEffect: weak })).text).toBe("Gon não está mais com a mente debilitada.");
    });

    it("appends the label, number and alias when the effect has them", () => {
      const e = effect({ params: { points: 2 }, alias: "Em choque" });
      expect(statusLine(ev({ statusEffect: e })).text).toBe("Gon ficou atordoado (Atordoado 2 · Em choque).");
      expect(statusLine(ev({ change: "edited", statusEffect: e })).text).toBe("Atordoado de Gon mudou (Atordoado 2 · Em choque).");
      expect(statusLine(ev({ statusEffect: effect({ params: { points: 3 } }) })).text).toBe("Gon ficou atordoado (Atordoado 3).");
      expect(statusLine(ev({ statusEffect: effect({ alias: "Em choque" }) })).text).toBe("Gon ficou atordoado (Atordoado · Em choque).");
    });

    it("Morto reads as died / came back to life and never offers reveal", () => {
      const dead = effect({ kind: "dead", public: false });
      expect(statusLine(ev({ statusEffect: dead, revealed: false }))).toEqual({ kind: "status", text: "Gon morreu." });
      expect(statusLine(ev({ change: "removed", statusEffect: dead, revealed: false })).text).toBe("Gon voltou à vida.");
    });

    it("offers reveal only on a non-public, not yet revealed event (R18)", () => {
      const hidden = effect({ id: "h1", kind: "hidden", public: false });
      expect(statusLine(ev({ statusEffect: hidden, revealed: false })).reveal).toEqual([{ effectId: "h1", label: "Revelar" }]);
      expect(statusLine(ev({ statusEffect: effect({ public: true }), revealed: false })).reveal).toBeUndefined();
      expect(statusLine(ev({ statusEffect: hidden })).reveal).toBeUndefined();
    });

    it("an already revealed event says so, without the button", () => {
      const l = statusLine(ev({ statusEffect: effect({ public: false }), revealed: true }));
      expect(l.revealed).toBe(true);
      expect(l.reveal).toBeUndefined();
    });

    it("turn card lists the status events after the master actions, in happenedAt order, with their reveal data", () => {
      const late = ev({ uuid: "u2", characterId: "c2", happenedAt: "2026-01-01T00:00:50Z", change: "removed" });
      const early = ev({ uuid: "u1", happenedAt: "2026-01-01T00:00:40Z", statusEffect: effect({ id: "e9", public: false }), revealed: false });
      const turn = { ...restTurn, statusEffects: [late, early] };
      const l = line({ ...restBase, kind: "turn", turn });
      expect(l.details).toEqual([
        { text: "Mestre tirou Killua do mapa" },
        { text: "Gon ficou atordoado.", reveal: [{ effectId: "e9", label: "Revelar" }] },
        { text: "Killua não está mais atordoado." },
      ]);
    });

    it("a turn with concealedBy gets the Escondido mark and one Revelar per effect", () => {
      const one = line({ ...restBase, kind: "turn", turn: { ...restTurn, concealedBy: ["h1"] }, concealed: [{ effectId: "h1", characterId: "c2" }] });
      expect(one.concealed).toBe(true);
      expect(one.reveal).toEqual([{ effectId: "h1", label: "Revelar" }]);
      const two = line({
        ...restBase, kind: "turn", turn: { ...restTurn, concealedBy: ["h1", "h2"] },
        concealed: [{ effectId: "h1", characterId: "c2" }, { effectId: "h2" }],
      });
      expect(two.reveal).toEqual([{ effectId: "h1", label: "Revelar Killua" }, { effectId: "h2", label: "Revelar" }]);
    });

    it("a turn without concealed has neither the mark nor reveal", () => {
      const l = line({ ...restBase, kind: "turn", turn: restTurn });
      expect(l.concealed).toBeUndefined();
      expect(l.reveal).toBeUndefined();
    });
  });

  it("historyNameOf reads the history characters first, then the page nameOf", () => {
    const names = historyNameOf({ c3: { nickName: "Gon do histórico" }, c1: { nickName: "Gon H" } }, nameOf);
    expect(names("c3")).toBe("Gon do histórico");
    expect(names("c1")).toBe("Gon H");
    expect(names("c2")).toBe("Killua");
    expect(historyNameOf(undefined, nameOf)).toBe(nameOf);
  });
});
