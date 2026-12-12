import { afterEach, describe, expect, it } from "vitest";
import { act, render, screen } from "@testing-library/react";
import MapEdgeGlow from "../MapEdgeGlow";
import type { StatusGain } from "../usePlayerStatusNotices";
import type { TableEvent } from "../../combat/combatReducer";
import type { StatusEffect } from "../../combat/combatMessages";
import { mockReducedMotion } from "../../../../test/reducedMotion";
import { colors } from "../../../../styles/tokens";

const MINE = new Set(["c1"]);
const effect = (kind: StatusEffect["kind"], extra: Partial<StatusEffect> = {}): StatusEffect => ({
  id: kind, kind, params: {}, appliedAt: "", ...extra,
});
const gain = (seq: number, effects: StatusEffect[]): StatusGain => ({ seq, characterId: "c1", effects });
const hit = (characterId: string, hpChange: number, receivedAt = Date.now() + 10): TableEvent => ({
  kind: "hp_changed", at: receivedAt, receivedAt, characterId, hp: 5, maxHp: 10, hpChange,
});

type Props = { gain: StatusGain | null; events: TableEvent[] };
function setup(initial: Props) {
  const view = render(<MapEdgeGlow myActorIds={MINE} {...initial} />);
  return {
    update: (next: Props) => view.rerender(<MapEdgeGlow myActorIds={MINE} {...next} />),
  };
}
const glow = () => screen.queryByTestId("map-edge-glow");

describe("MapEdgeGlow", () => {
  let restore: (() => void) | undefined;
  afterEach(() => { restore?.(); restore = undefined; });

  it("renders nothing until something triggers it", () => {
    setup({ gain: null, events: [] });
    expect(glow()).toBeNull();
  });

  it("flashes in the family color on a status gain", () => {
    const { update } = setup({ gain: null, events: [] });
    update({ gain: gain(1, [effect("bleeding")]), events: [] });
    expect(glow()).toHaveAttribute("data-color", colors.statusEffectLife);
    expect(glow()).toHaveAttribute("data-motion", "full");
  });

  it("uses the aptitude color for a weakened status", () => {
    const { update } = setup({ gain: null, events: [] });
    update({ gain: gain(1, [effect("weakened", { aptitude: "mental" })]), events: [] });
    expect(glow()).toHaveAttribute("data-color", colors.statusEffectWeakenedMental);
  });

  it("does not intercept touch and sits at the map layer", () => {
    const { update } = setup({ gain: null, events: [] });
    update({ gain: gain(1, [effect("prone")]), events: [] });
    expect(glow()).toHaveStyle({ pointerEvents: "none", zIndex: "25" });
  });

  it("restarts (new element) when a second gain arrives, with the new color", () => {
    const { update } = setup({ gain: null, events: [] });
    update({ gain: gain(1, [effect("prone")]), events: [] });
    const first = glow();
    update({ gain: gain(2, [effect("restrained")]), events: [] });
    expect(glow()).not.toBe(first);
    expect(glow()).toHaveAttribute("data-color", colors.statusEffectBody);
  });

  it("does not re-fire when nothing new arrived (same seq, rerender)", () => {
    const g = gain(1, [effect("prone")]);
    const { update } = setup({ gain: null, events: [] });
    update({ gain: g, events: [] });
    const first = glow();
    update({ gain: g, events: [] });
    expect(glow()).toBe(first);
  });

  it("does not fire for a gain that was already there at mount", () => {
    setup({ gain: gain(3, [effect("prone")]), events: [] });
    expect(glow()).toBeNull();
  });

  it("flashes red on damage to my character", () => {
    const { update } = setup({ gain: null, events: [] });
    update({ gain: null, events: [hit("c1", -3)] });
    expect(glow()).toHaveAttribute("data-color", colors.statusEffectLife);
  });

  it("ignores healing, zero change and other people's damage", () => {
    const { update } = setup({ gain: null, events: [] });
    update({ gain: null, events: [hit("c1", +4)] });
    expect(glow()).toBeNull();
    update({ gain: null, events: [hit("c1", +4), hit("c1", 0)] });
    expect(glow()).toBeNull();
    update({ gain: null, events: [hit("c1", +4), hit("c1", 0), hit("c2", -5)] });
    expect(glow()).toBeNull();
  });

  it("ignores damage events that were already in the list at mount or arrived before it", () => {
    const old = hit("c1", -3, Date.now() - 60_000);
    const { update } = setup({ gain: null, events: [old] });
    expect(glow()).toBeNull();
    update({ gain: null, events: [old, hit("c1", +1)] });
    expect(glow()).toBeNull();
    // lista cortada em 200 (o evento visto saiu): um evento antigo que ficou não dispara
    update({ gain: null, events: [hit("c1", -2, Date.now() - 60_000), hit("c1", +1)] });
    expect(glow()).toBeNull();
  });

  it("fires once per new damage event, not again on a rerender with the same list", () => {
    const events = [hit("c1", -3)];
    const { update } = setup({ gain: null, events: [] });
    update({ gain: null, events });
    const first = glow();
    update({ gain: null, events: [...events] });
    expect(glow()).toBe(first);
    update({ gain: null, events: [...events, hit("c1", -1)] });
    expect(glow()).not.toBe(first);
  });

  it("the last trigger wins: damage after a status gain turns it red, and the reverse", () => {
    const { update } = setup({ gain: null, events: [] });
    update({ gain: gain(1, [effect("restrained")]), events: [] });
    expect(glow()).toHaveAttribute("data-color", colors.statusEffectBody);
    const damage = [hit("c1", -3)];
    update({ gain: gain(1, [effect("restrained")]), events: damage });
    expect(glow()).toHaveAttribute("data-color", colors.statusEffectLife);
    update({ gain: gain(2, [effect("prone")]), events: damage });
    expect(glow()).toHaveAttribute("data-color", colors.statusEffectGuard);
  });

  it("uses the no-peak variant with reduced motion", () => {
    restore = mockReducedMotion(true);
    const { update } = setup({ gain: null, events: [] });
    act(() => update({ gain: gain(1, [effect("prone")]), events: [] }));
    expect(glow()).toHaveAttribute("data-motion", "reduced");
  });
});
