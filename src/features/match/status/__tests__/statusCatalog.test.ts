import { describe, expect, it } from "vitest";
import { GiBodyBalance } from "react-icons/gi";
import { colors } from "../../../../styles/tokens";
import type { StatusEffect } from "../../combat/combatMessages";
import { deadCharacterIds, isDead, statusFamily, sortStatuses, statusColor, statusDetail, statusIcon, statusLabel, statusNumber } from "../statusCatalog";

const mk = (e: Partial<StatusEffect> & Pick<StatusEffect, "kind">): StatusEffect => ({
  id: e.kind + (e.sense ?? e.aptitude ?? ""), params: {}, appliedAt: "", ...e,
});

describe("statusCatalog", () => {
  it("labels", () => {
    expect(statusLabel(mk({ kind: "paralyzed" }))).toBe("Paralisado");
    expect(statusLabel(mk({ kind: "sense", sense: "vision", params: { level: "nullified" } }))).toBe("Visão anulada");
    expect(statusLabel(mk({ kind: "sense", sense: "smell", params: { level: "impaired" } }))).toBe("Olfato prejudicado");
    expect(statusLabel(mk({ kind: "weakened", aptitude: "mental" }))).toBe("Mente debilitada");
    expect(statusLabel(mk({ kind: "openGuard" }))).toBe("Guarda aberta");
  });
  it("families", () => {
    expect(statusFamily(mk({ kind: "dead" }))).toBe("dead");
    expect(statusFamily(mk({ kind: "prone" }))).toBe("guard");
    expect(statusFamily(mk({ kind: "weakened", aptitude: "mental" }))).toBe("test");
  });
  it("sense penalty number", () => {
    expect(statusNumber(mk({ kind: "sense", sense: "vision", params: { penalty: 3 } }))).toBe("−3");
    expect(statusNumber(mk({ kind: "sense", sense: "vision", params: { penalty: 0 } }))).toBeUndefined();
  });
  it("numbers", () => {
    expect(statusNumber(mk({ kind: "paralyzed", params: { points: 5 } }))).toBe(5);
    expect(statusNumber(mk({ kind: "bleeding", params: { intensity: 2 } }))).toBe(2);
    expect(statusNumber(mk({ kind: "weakened", aptitude: "physical", params: { penalty: 0 } }))).toBeUndefined();
    expect(statusNumber(mk({ kind: "prone" }))).toBeUndefined();
  });
  it("colors", () => {
    expect(statusColor(mk({ kind: "weakened", aptitude: "physical" }))).toBe(colors.statusEffectWeakenedPhysical);
    expect(statusColor(mk({ kind: "prone" }))).toBe(colors.statusEffectGuard);
    expect(statusColor(mk({ kind: "dead" }))).toBe(colors.statusEffectDead);
  });
  it("icon of balance-only tact", () => {
    expect(statusIcon(mk({ kind: "sense", sense: "tact", params: { faces: ["balance"] } }))).toBe(GiBodyBalance);
    expect(statusIcon(mk({ kind: "sense", sense: "tact", params: { faces: ["touch", "balance"] } }))).not.toBe(GiBodyBalance);
  });
  it("sorts by diagram order with dead first", () => {
    const list = [mk({ kind: "prone" }), mk({ kind: "bleeding" }), mk({ kind: "sense", sense: "vision" }), mk({ kind: "paralyzed" })];
    expect(sortStatuses(list).map((e) => e.kind)).toEqual(["paralyzed", "sense", "bleeding", "prone"]);
    expect(sortStatuses([...list, mk({ kind: "dead" })])[0].kind).toBe("dead");
    expect(sortStatuses([mk({ kind: "sense", sense: "taste" }), mk({ kind: "sense", sense: "hearing" })]).map((e) => e.sense))
      .toEqual(["hearing", "taste"]);
  });
  it("isDead", () => {
    expect(isDead([mk({ kind: "prone" })])).toBe(false);
    expect(isDead([mk({ kind: "prone" }), mk({ kind: "dead" })])).toBe(true);
  });
  it("deadCharacterIds", () => {
    const dead = deadCharacterIds({ a: [mk({ kind: "dead" })], b: [mk({ kind: "prone" })] });
    expect([...dead]).toEqual(["a"]);
    expect(deadCharacterIds({ b: [mk({ kind: "prone" })] })).toBe(deadCharacterIds({}));
    expect(deadCharacterIds({ b: [] }).size).toBe(0);
  });
  it("deadCharacterIds ignores characters outside the seen set", () => {
    const map = { a: [mk({ kind: "dead" })], c: [mk({ kind: "dead" })] };
    expect([...deadCharacterIds(map, new Set(["a"]))]).toEqual(["a"]);
  });
});

it("prefers points, hides disadvantage and never infers a private number", () => {
  expect(statusNumber(mk({ kind: "sense", params: { penalty: 3, points: 12 } }))).toBe(12);
  expect(statusNumber(mk({ kind: "slowed", params: { disadvantage: 2 } }))).toBeUndefined();
  expect(statusNumber(mk({ kind: "restrained", params: { difficulty: { value: 25 } } }))).toBeUndefined();
  for (const bar of [undefined, 0, 19]) {
    expect(statusNumber(mk({kind:"freezing", params: { cold: { mode: "cold", bar } }}))).toBe(bar || undefined);
  }
});

it("only displays the disclosed difficulty or cold state", () => {
  expect(statusDetail(mk({ kind: "restrained" }))).toBeUndefined();
  expect(statusDetail(mk({ kind: "restrained", params: { difficulty: { value: 0 } } }))).toBe("· CD 0");
  const detail = (mode: "warmed" | "cold", bar?: number) =>
    statusDetail(mk({ kind: "freezing", params: { cold: { mode, bar } } }));
  expect(detail("cold")).toBe("· no frio");
  expect(detail("cold", 0)).toBeUndefined();
  expect(detail("warmed", 12)).toBe("· se aquecendo");
  expect(detail("warmed")).toBe("· se aquecendo");
  expect(statusDetail(mk({ kind: "freezing" }))).toBeUndefined();
});
