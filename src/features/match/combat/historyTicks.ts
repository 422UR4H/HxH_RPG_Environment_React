import type { HistoryAutomaticTest, HistoryStatusEvent } from "../../../types/matchHistory";
import { diffSeconds, formatDelta } from "../clock/storyTime";
import { subjectLabel } from "../skills/skillSubjects";
import { statusNumber } from "../status/statusCatalog";
import type { StatusEffect } from "./combatMessages";
import type { HistoryRow } from "./historyRows";
import type { Revealable } from "./historyLines";

type TickRow = Extract<HistoryRow, { kind: "statusTick" }>;
type TickChange = Revealable & { effect: StatusEffect; text: string; note?: string };
type TickPerson = {
  characterId: string;
  name: string;
  hpLost?: number;
  died?: boolean;
  deathReversed?: boolean;
  changes: TickChange[];
  tests: string[];
};

export type TickLine = { kind: "statusTick"; text: string; refunded: boolean; people: TickPerson[] };

function title(ticks: TickRow["ticks"]): string {
  const { cause } = ticks[0];
  if (cause === "round") return "Status no fim da rodada";
  const seconds = ticks.reduce((sum, t) => sum + diffSeconds(t.to, t.from), 0);
  return `Status em ${formatDelta(seconds).replace(/^\+/, "")}${cause === "realTime" ? " de tempo real" : ""}`;
}

const totalOf = (test: HistoryAutomaticTest) => test.outcome?.total ?? test.total;

export function automaticTestText(test: HistoryAutomaticTest): string {
  const total = totalOf(test);
  const cd = typeof test.difficulty === "number" ? test.difficulty : test.difficulty?.value;
  let text = subjectLabel(test.subject);
  if (total !== undefined) text += ` ${total}`;
  if (!test.noDifficulty && cd !== undefined) {
    text += ` contra ${cd}`;
    if (test.cause !== "hit" && test.passed !== undefined) text += test.passed ? ": passou" : ": falhou";
  }
  if (test.leftover) text += `. Próximo ato: +${test.leftover} de velocidade`;
  return text;
}

function changeText(event: HistoryStatusEvent, before: StatusEffect | undefined, edited: boolean, tests: HistoryAutomaticTest[]): string {
  if (event.change === "applied") return "entrou";
  const effect = event.statusEffect;
  const from = before && statusNumber(before);
  if (event.change === "removed") {
    // Uma saída simples já é contada pelo teste da rodada. No salto, resuma o percurso todo.
    const amount = before?.params.points ?? before?.params.intensity;
    return effect.kind !== "freezing" && amount !== undefined && (edited || tests.length > 1)
      ? `${amount} → 0, saiu` : "saiu";
  }
  const to = statusNumber(effect);
  if (to === undefined) return "mudou";
  if (from !== undefined) return from === to ? String(to) : `${from} → ${to}`;
  const points = effect.params.points;
  if (points !== undefined && tests.length && tests.every((t) => totalOf(t) !== undefined)) {
    const spent = tests.reduce((sum, t) => sum + totalOf(t)!, 0);
    if (spent) return `${points + spent} → ${points}`;
  }
  return String(to);
}

export function tickLine(
  row: TickRow,
  nameOf: (id: string) => string,
  reveal: (event: HistoryStatusEvent) => Revealable,
): TickLine {
  const people = new Map<string, TickPerson>();
  function person(characterId: string): TickPerson {
    let entry = people.get(characterId);
    if (!entry) {
      entry = { characterId, name: nameOf(characterId), changes: [], tests: [] };
      people.set(characterId, entry);
    }
    return entry;
  }

  const byEffect = new Map<string, HistoryAutomaticTest[]>();
  for (const tick of row.ticks) {
    for (const { characterId, hpLost, died } of tick.characters) {
      if (!hpLost && !died) continue;
      const who = person(characterId);
      who.hpLost = (who.hpLost ?? 0) + hpLost;
      who.died ||= died;
    }
    for (const test of tick.tests) {
      person(test.characterId).tests.push(automaticTestText(test));
      if (test.against) {
        const tests = byEffect.get(test.against) ?? [];
        tests.push(test);
        byEffect.set(test.against, tests);
      }
    }
  }
  for (const [id, { event, before, edited, deathReversed }] of row.changes) {
    const who = person(event.characterId);
    const effect = event.statusEffect;
    if (effect.kind === "dead" && event.change === "applied") {
      who.died = true;
      who.deathReversed = deathReversed;
      continue;
    }
    const tests = byEffect.get(id) ?? [];
    const text = changeText(event, before, edited, tests);
    const note = tests.length && who.tests.length === 1 ? who.tests.pop() : undefined;
    who.changes.push({ effect, text, note, ...reveal(event) });
  }
  return { kind: "statusTick", text: title(row.ticks), refunded: !!row.ticks[0].refundedAt, people: [...people.values()] };
}
