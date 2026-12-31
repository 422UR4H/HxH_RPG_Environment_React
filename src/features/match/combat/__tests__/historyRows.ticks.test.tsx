import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { HistoryAutomaticTest, HistoryRoundEvent, HistoryStatusEvent, HistoryStatusTick, HistoryTurn } from "../../../../types/matchHistory";
import type { StatusEffect } from "../combatMessages";
import EventStream from "../EventStream";
import { rowLine } from "../historyLines";
import { historyRows } from "../historyRows";

const createdAt = "2026-01-01T00:01:00.123456Z";
const from = "2000-01-01T08:30:00";
const to = "2000-01-01T08:31:00";
const nameOf = (id: string) => id === "a" ? "Guarda" : "Capanga";
const loss = (hpLost: number, died = false) => ({ characterId: "a", hpLost, died });
const tick = (uuid: string, fields: Partial<HistoryStatusTick> = {}): HistoryRoundEvent => ({
  uuid, kind: "statusTick", createdAt,
  statusTick: { cause: "clock", from, to, characters: [], tests: [], ...fields },
});
const status = (uuid: string, change: HistoryStatusEvent["change"], effect: Partial<StatusEffect>, tickId?: string, at = createdAt): Extract<HistoryRoundEvent, { kind: "statusEffect" }> => ({
  uuid, kind: "statusEffect", createdAt: at,
  statusEffect: {
    uuid, change, characterId: "a", happenedAt: at, tickId,
    statusEffect: { id: "e", kind: "stunned", appliedAt: createdAt, params: {}, ...effect },
    ...(effect.public === false && { revealed: false }),
  },
});
const turnWith = (event: HistoryStatusEvent): HistoryTurn => ({
  uuid: "turn", createdAt, finishedAt: "2026-01-01T00:01:03Z", action: { uuid: "hit", actorId: "a", reactionKind: "" },
  masterActions: [], automaticTests: [], statusEffects: [{ ...event, turnId: "turn" }],
});
const recovery = (id: string, total: number): HistoryAutomaticTest => ({
  id, characterId: "a", state: "rolled", producer: "system", display: "afterRoll", origin: "automatic", cause: "clock",
  subject: { skill: "Tenacity" }, total, against: "e", noDifficulty: true,
});

function rows(events: HistoryRoundEvent[], turns: HistoryTurn[] = []) {
  return historyRows({ characters: {}, scenes: [{
    uuid: "s", category: "battle", briefDesc: "", createdAt,
    rounds: [{ uuid: "r", mode: "Free", createdAt, events, turns }],
  }] }, [], 0, undefined).slice(1);
}

function lines(...events: HistoryRoundEvent[]) {
  return rows(events).map((row) => rowLine(row, nameOf, "square"));
}

describe("historyRows status ticks", () => {
  it("uses in-turn status times without moving the turn card ahead of an intervening clock charge", () => {
    const during = "2026-01-01T00:01:00.1235Z";
    const after = "2026-01-01T00:01:05Z";
    const turn = turnWith(status("start", "applied", { params: { points: 34 } }).statusEffect);
    const cards = rows([
      { ...tick("first"), createdAt: during },
      status("one", "edited", { params: { points: 20 } }, "first", during),
      { ...tick("second"), createdAt: after },
      status("two", "edited", { params: { points: 4 } }, "second", after),
    ], [turn]);
    expect(cards).toMatchObject([{ tickId: "first" }, { kind: "turn" }, { tickId: "second" }]);
    expect(rowLine(cards[0], nameOf, "square")).toMatchObject({ people: [{ changes: [{ text: "34 → 20" }] }] });
    expect(rowLine(cards[2], nameOf, "square")).toMatchObject({ people: [{ changes: [{ text: "20 → 4" }] }] });
  });

  it("keeps the refunded charge and its partial replacement at the same instant", () => {
    const cards = lines(
      tick("original", { cause: "realTime", characters: [loss(60, true)], refundedAt: createdAt, tests: [recovery("t", 4)] }),
      tick("kept", { cause: "realTime", to: "2000-01-01T08:30:20", characters: [loss(20)] }),
      status("s", "edited", { params: { points: 6 } }, "original"),
    );
    expect(cards).toHaveLength(2);
    expect(cards).toMatchObject([
      { refunded: true, people: [{ hpLost: 60, died: true, changes: [{ text: "10 → 6", note: "Tenacidade 4" }] }] },
      { refunded: false, people: [{ hpLost: 20, changes: [], tests: [] }] },
    ]);
  });

  it("adds consecutive real-time losses, seconds and changes by character", () => {
    const halfway = "2000-01-01T08:30:39";
    const cards = lines(
      tick("a", { cause: "realTime", to: halfway, characters: [loss(41)] }),
      status("s1", "edited", { params: { points: 4 } }, "a"),
      tick("b", { cause: "realTime", from: halfway, to: "2000-01-01T08:30:42", characters: [loss(6), { ...loss(5), characterId: "b" }] }),
      status("s2", "edited", { params: { points: 2 } }, "b"),
    );
    expect(cards).toHaveLength(1);
    const card = cards[0];
    expect(card.kind).toBe("statusTick");
    if (card.kind !== "statusTick") return;
    const total = card.people[0].hpLost;
    expect(total).toBe(47);
    expect(card.text).toBe("Status em 42 s de tempo real");
    expect(card.people).toMatchObject([{ name: "Guarda", changes: [{ text: "2" }] }, { name: "Capanga", hpLost: 5 }]);
  });

  it("breaks real-time runs at an intervening row and skips empty charges", () => {
    const charge: Partial<HistoryStatusTick> = { cause: "realTime", characters: [loss(1)] };
    const cards = lines(
      tick("a", charge), status("s", "applied", { kind: "prone" }),
      tick("b", { ...charge, from: to, to: "2000-01-01T08:31:01" }), tick("empty"),
    );
    expect(cards.map((c) => c.kind)).toEqual(["statusTick", "status", "statusTick"]);
  });

  it("reports death by cold once without displaying a zero loss", () => {
    const events = [tick("t", { characters: [loss(0, true)] }), status("s", "applied", { kind: "dead" }, "t")];
    render(<EventStream rows={rows(events)} nameOf={nameOf} gridKind="square" />);
    expect(screen.getByText("Morreu")).toBeInTheDocument();
    expect(screen.queryByText(/de Vida|morreu\./)).toBeNull();
    expect(screen.getAllByTestId("event-row")).toHaveLength(1);
  });

  it.each([
    { description: "cold death", visible: [loss(0, true)] },
    { description: "public death only", visible: [] },
    { description: "loss without a confirmed revival", visible: [loss(2, true)] },
  ])("does not strike through a $description on a mixed refund", ({ visible }) => {
    const events = [
      tick("t", { refundedAt: createdAt, characters: [...visible, { ...loss(5), characterId: "b" }] }),
      status("s", "applied", { id: "dead-a", kind: "dead" }, "t"),
      status("other", "removed", { id: "another-death", kind: "dead" }),
    ];
    render(<EventStream rows={rows(events)} nameOf={nameOf} gridKind="square" />);
    expect(screen.getByText("−5 de Vida")).toHaveStyle({ textDecoration: "line-through" });
    expect(screen.getByText("Morreu")).not.toHaveStyle({ textDecoration: "line-through" });
  });

  it("does not count a later manual removal in a turn as a refund revival", () => {
    const dead = { id: "dead-a", kind: "dead" } as const;
    const events = [
      tick("t", { refundedAt: "2026-01-01T00:01:01Z", characters: [loss(2, true)] }),
      status("s", "applied", dead, "t"),
    ];
    const turn = turnWith(status("manual", "removed", dead, undefined, "2026-01-01T00:01:02Z").statusEffect);
    expect(rowLine(rows(events, [turn])[0], nameOf, "square"))
      .toMatchObject({ people: [{ hpLost: 2, died: true, deathReversed: false }] });
  });

  it("keeps a lethal cold rise despite HP loss and a subsequent removal outside a turn", () => {
    const dead = { id: "dead-a", kind: "dead" } as const;
    const cards = lines(
      tick("t", { refundedAt: "2026-01-01T00:01:01Z", characters: [loss(2, true)] }),
      status("cold", "edited", { id: "freezing", kind: "freezing", params: {
        cold: { mode: "cold", bar: 95, step: 5, unconsciousRises: 30 },
      } }, "t"),
      status("s", "applied", dead, "t"),
      status("manual", "removed", dead, undefined, "2026-01-01T00:01:02Z"),
    );
    expect(cards[0]).toMatchObject({ people: [{ hpLost: 2, died: true, deathReversed: false }] });
  });

  it("does not count a manual removal just before the refund within the same millisecond", () => {
    const dead = { id: "dead-a", kind: "dead" } as const;
    const cards = lines(
      tick("t", { refundedAt: "2026-01-01T00:01:01.000055Z", characters: [loss(2, true)] }),
      status("s", "applied", dead, "t"),
      status("manual", "removed", dead, undefined, "2026-01-01T00:01:01.000054Z"),
    );
    expect(cards[0]).toMatchObject({ people: [{ died: true, deathReversed: false }] });
  });

  it("strikes through a death when the same Morto effect was removed after the refund", () => {
    const events = [
      tick("t", { refundedAt: createdAt, characters: [loss(60, true)] }),
      status("s", "applied", { id: "dead-a", kind: "dead" }, "t"),
      status("revived", "removed", { id: "dead-a", kind: "dead" }),
    ];
    render(<EventStream rows={rows(events)} nameOf={nameOf} gridKind="square" />);
    expect(screen.getByText("Morreu")).toHaveStyle({ textDecoration: "line-through" });
    expect(screen.getByText("Guarda voltou à vida.")).toBeInTheDocument();
  });

  it("collapses all edits into one transition and keeps reveal and the test order", () => {
    const events = [
      status("old", "applied", { params: { points: 34 } }),
      tick("t", { characters: [loss(8)], tests: [recovery("1", 14), recovery("2", 9), recovery("3", 17)] }),
      status("s1", "edited", { params: { points: 20 }, public: false }, "t"),
      status("s2", "edited", { params: { points: 11 }, public: false }, "t"),
      status("s3", "removed", { public: false }, "t"),
    ];
    const onReveal = vi.fn();
    render(<EventStream rows={rows(events)} nameOf={nameOf} gridKind="square" onReveal={onReveal} />);
    expect(screen.getAllByTestId("event-row")).toHaveLength(2);
    expect(screen.getByText("Status em 1 min").parentElement).toHaveTextContent("Atordoado 34 → 0, saiu");
    fireEvent.click(screen.getByRole("button", { name: "Revelar" }));
    expect(onReveal).toHaveBeenCalledWith("e");
    const more = screen.getByRole("button", { name: "3 testes", expanded: false });
    expect(screen.queryByText("Tenacidade 9")).toBeNull();
    fireEvent.click(more);
    expect(more).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText("Tenacidade 9").parentElement).toHaveTextContent("Tenacidade 14Tenacidade 9Tenacidade 17");
  });

  it("shows the round leftover inline without inventing a previous value or a CD", () => {
    const test = { ...recovery("1", 21), cause: "round" as const, leftover: 13 };
    expect(lines(tick("t", { cause: "round", tests: [test] }), status("s", "removed", {}, "t")))
      .toMatchObject([{ text: "Status no fim da rodada", people: [{
        changes: [{ text: "saiu", note: "Tenacidade 21. Próximo ato: +13 de velocidade" }], tests: [],
      }] }]);
  });

  it("keeps visible cold changes without inferring the bar or HP", () => {
    const cold = { kind: "freezing", params: { cold: { mode: "cold" } } } as const;
    const cards = lines(tick("t"), status("s", "edited", cold, "t"));
    expect(cards).toHaveLength(1);
    expect(cards[0]).toMatchObject({ kind: "statusTick", people: [{ changes: [{ text: "mudou" }] }] });
    if (cards[0].kind === "statusTick") expect(cards[0].people[0].hpLost).toBeUndefined();
  });

  it("uses the previous visible bar and both wire formats for automatic tests", () => {
    const cold = (bar: number) => ({ kind: "freezing", params: { cold: { mode: "cold", bar } } } as const);
    const test = { ...recovery("t", 8), noDifficulty: undefined, difficulty: 10, passed: false };
    const master = { ...test, id: "t2", subject: { attribute: "Resilience" as const }, total: undefined,
      outcome: { total: 11 }, difficulty: { value: 11 }, passed: true };
    expect(lines(
      status("old", "applied", cold(6)), tick("t", { tests: [test, master] }),
      status("s1", "edited", cold(7), "t"), status("s2", "edited", cold(8), "t"),
      status("s3", "applied", { id: "slow", kind: "slowed" }, "t"),
    )[1]).toMatchObject({ people: [{
      changes: [{ text: "6 → 8" }, { text: "entrou" }],
      tests: ["Tenacidade 8 contra 10: falhou", "Resiliência 11 contra 11: passou"],
    }] });
  });

  it("keeps the starting points for a series of edits even when the tests are absent", () => {
    expect(lines(
      status("old", "applied", { params: { points: 34 } }), tick("t"),
      status("1", "edited", { params: { points: 20 } }, "t"),
      status("2", "edited", { params: { points: 2 } }, "t"),
      status("3", "removed", {}, "t"),
    )[1]).toMatchObject({ people: [{ changes: [{ text: "34 → 0, saiu" }] }] });
  });

  it("shows tests without a linked event and the refund note", () => {
    const events = [tick("t", { refundedAt: createdAt, characters: [loss(60)], tests: [recovery("x", 12)] })];
    render(<EventStream rows={rows(events)} nameOf={nameOf} gridKind="square" />);
    expect(screen.getByText("O mestre devolveu a Vida.")).toBeInTheDocument();
    expect(screen.getByText("−60 de Vida")).toBeInTheDocument();
    expect(screen.getByText("Tenacidade 12")).toBeInTheDocument();
    expect(screen.queryByRole("button")).toBeNull();
  });

  it.each([
    ["counter1", "counter2"],
    ["hit", "counter1"],
    ["counter1", "hit"],
  ])("pairs repeated stuns with %s then %s in resolution order after a manual application", (first, second) => {
    const test = { ...recovery("t1", 12), cause: "hit" as const, turnId: "turn", noDifficulty: undefined, difficulty: 20, passed: false };
    const turn: HistoryTurn = {
      uuid: "turn", createdAt, action: { uuid: "hit", actorId: "a", reactionKind: "" }, masterActions: [],
      reactions: ["counter1", "counter2"].map((uuid) => ({ uuid, actorId: "b", reactionKind: "counterattack", reactToId: "hit" })),
      statusEffects: [
        { uuid: "manual", characterId: "a", change: "applied", happenedAt: createdAt, actionId: "hit",
          statusEffect: { id: "e", kind: "stunned", params: { points: 2 }, appliedAt: createdAt } },
        { uuid: "s1", characterId: "a", change: "edited", happenedAt: createdAt, actionId: first, revealed: true,
          statusEffect: { id: "e", kind: "stunned", params: { points: 10 }, appliedAt: createdAt, public: false } },
        { uuid: "s2", characterId: "a", change: "edited", happenedAt: createdAt, actionId: second, revealed: false,
          statusEffect: { id: "e", kind: "stunned", params: { points: 14 }, appliedAt: createdAt, public: false } },
        { uuid: "unlinked", characterId: "a", change: "edited", happenedAt: createdAt,
          statusEffect: { id: "e", kind: "stunned", params: { points: 15 }, appliedAt: createdAt } },
      ],
      automaticTests: [test, { ...test, id: "t2", total: 7, difficulty: 11 }],
    };
    expect(rowLine(rows([], [turn])[0], nameOf, "square").details).toEqual([
      { text: "Guarda ficou atordoado (Atordoado 2)." },
      { text: "Guarda ficou atordoado: Tenacidade 12 contra 20 (Atordoado 10).", revealed: true },
      { text: "Guarda ficou atordoado: Tenacidade 7 contra 11 (Atordoado 14).", reveal: [{ effectId: "e", label: "Revelar" }] },
      { text: "Atordoado de Guarda mudou (Atordoado 15)." },
    ]);
  });

  it.each([undefined, "hit", "reaction"])("replaces only the closing hit effect after an earlier change linked to %s", (actionId) => {
    const test = { ...recovery("t", 12), cause: "hit" as const, turnId: "turn", noDifficulty: undefined, difficulty: 20, passed: false };
    const turn: HistoryTurn = {
      uuid: "turn", createdAt, action: { uuid: "hit", actorId: "a", reactionKind: "" }, masterActions: [],
      statusEffects: [
        { uuid: "s1", characterId: "a", change: "applied", happenedAt: createdAt, actionId,
          statusEffect: { id: "e", kind: "stunned", params: { points: 2 }, appliedAt: createdAt } },
        { uuid: "s2", characterId: "a", change: "edited", happenedAt: createdAt, actionId: "hit", revealed: false,
          statusEffect: { id: "e", kind: "stunned", params: { points: 8 }, appliedAt: createdAt, public: false } },
      ],
      automaticTests: [test, { ...test, id: "t2", against: undefined, characterId: "b", total: 15, difficulty: 9, passed: true }],
    };
    expect(rowLine(rows([], [turn])[0], nameOf, "square").details).toEqual([
      { text: "Guarda ficou atordoado (Atordoado 2)." },
      { text: "Guarda ficou atordoado: Tenacidade 12 contra 20 (Atordoado 8).", reveal: [{ effectId: "e", label: "Revelar" }] },
      { text: "Capanga aguentou: Tenacidade 15 contra 9." },
    ]);
  });
});

it("places the round charge after the end marker even when persisted just before it", () => {
  const finishedAt = "2026-01-01T00:01:00.123900Z";
  const records = historyRows({ characters: {}, scenes: [{
    uuid: "s", category: "battle", briefDesc: "", createdAt,
    rounds: [
      { uuid: "r", mode: "Race", createdAt, finishedAt, turns: [], events: [tick("t", { cause: "round", characters: [loss(3)] })] },
      { uuid: "r2", mode: "Race", createdAt: finishedAt, turns: [], events: [] },
    ],
  }] }, [], 0, undefined);
  expect(records.map((r) => r.source === "rest" && r.kind)).toEqual(["scene", "round_closed", "statusTick"]);
});
