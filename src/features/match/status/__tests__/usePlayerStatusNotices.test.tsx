import { describe, expect, it, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { usePlayerStatusNotices } from "../usePlayerStatusNotices";
import type { PlayerStatusNoticesInput } from "../usePlayerStatusNotices";
import type { CancelledOwnAction, DeclaredAction } from "../../combat/combatReducer";
import type { StatusEffect } from "../../combat/combatMessages";
import type { TextPart } from "../playerStatus";
import { colors } from "../../../../styles/tokens";

const mk = (e: Partial<StatusEffect> & Pick<StatusEffect, "kind">): StatusEffect => ({
  id: e.kind, params: {}, appliedAt: "", ...e,
});
const flat = (parts: readonly TextPart[]) => parts.map((p) => (p.bold ? `**${p.text}**` : p.text)).join("");

const GON = { id: "c1", name: "Gon" };
const KILLUA = { id: "c2", name: "Killua" };
const declared = (id: string): DeclaredAction => ({
  id, actorId: "c1", status: "queued", fromComposer: true, at: 0,
  attack: { targets: ["n1"], weapon: "Sword" },
});

const base = (over: Partial<PlayerStatusNoticesInput> = {}): PlayerStatusNoticesInput => ({
  statusEffects: {},
  fullStateSeq: 1,
  cancelledOwn: [],
  characters: [GON],
  knownNameOf: (id) => ({ c1: "Gon", c2: "Killua", boss: "Hisoka" } as Record<string, string>)[id],
  describeDeclared: () => "Atacar o Capanga",
  dismissCancelledOwn: vi.fn(),
  ...over,
});

function setup(first: Partial<PlayerStatusNoticesInput> = {}) {
  const dismissCancelledOwn = vi.fn();
  let input = base({ dismissCancelledOwn, ...first });
  const hook = renderHook((p: PlayerStatusNoticesInput) => usePlayerStatusNotices(p), { initialProps: input });
  const push = (over: Partial<PlayerStatusNoticesInput>) => {
    input = { ...input, ...over };
    hook.rerender(input);
  };
  return { ...hook, push, dismissCancelledOwn, get input() { return input; } };
}

describe("usePlayerStatusNotices — status gains", () => {
  it("starts with no notice, even when the base already has statuses", () => {
    const { result } = setup({ statusEffects: { c1: [mk({ kind: "stunned" })] } });
    expect(result.current.notices).toEqual([]);
    expect(result.current.lastGain).toBeNull();
  });

  it("notices a gain with its text, tag, tone and 10 s duration", () => {
    const h = setup();
    const restrained = mk({ kind: "restrained" });
    h.push({ statusEffects: { c1: [restrained] } });
    const [n] = h.result.current.notices;
    expect(flat(n.parts)).toBe("Você está **preso**. Não se desloca, mas age e reage normalmente.");
    expect(n.effects).toEqual([restrained]);
    expect(n.strong).toBe(false);
    expect(n.tone).toBe(colors.statusEffectBody);
    expect(n.durationMs).toBe(10_000);
  });

  it("a gain that stops acting is strong and uses the danger border", () => {
    const h = setup();
    h.push({ statusEffects: { c1: [mk({ kind: "stunned", params: { points: 6 } })] } });
    const [n] = h.result.current.notices;
    expect(n.strong).toBe(true);
    expect(n.tone).toBe(colors.feedbackDanger);
    expect(flat(n.parts)).toContain("**atordoado**");
  });

  it("an edit (same id) does not notice", () => {
    const h = setup({ statusEffects: { c1: [mk({ kind: "bleeding", params: { intensity: 2 } })] } });
    h.push({ statusEffects: { c1: [mk({ kind: "bleeding", params: { intensity: 3 }, alias: "Fundo" })] } });
    expect(h.result.current.notices).toEqual([]);
    expect(h.result.current.lastGain).toBeNull();
  });

  it("only the gained effects get a tag when others were already there", () => {
    const bleeding = mk({ kind: "bleeding", params: { intensity: 2 } });
    const prone = mk({ kind: "prone" });
    const h = setup({ statusEffects: { c1: [bleeding] } });
    h.push({ statusEffects: { c1: [bleeding, prone] } });
    expect(h.result.current.notices[0].effects).toEqual([prone]);
  });

  it("ignores other players' characters", () => {
    const h = setup();
    h.push({ statusEffects: { other: [mk({ kind: "stunned" })] } });
    expect(h.result.current.notices).toEqual([]);
  });

  it("match_full_state swaps the base without a notice, and later changes diff against it", () => {
    const h = setup();
    h.push({ statusEffects: { c1: [mk({ kind: "stunned" })] }, fullStateSeq: 2 });
    expect(h.result.current.notices).toEqual([]);
    expect(h.result.current.lastGain).toBeNull();
    h.push({ statusEffects: { c1: [mk({ kind: "stunned" }), mk({ kind: "prone" })] } });
    expect(h.result.current.notices).toHaveLength(1);
    expect(h.result.current.notices[0].effects.map((e) => e.kind)).toEqual(["prone"]);
  });

  it("several gains in one message make ONE notice with the most important sentence and every tag (R3)", () => {
    const h = setup();
    const unconscious = mk({ kind: "unconscious" });
    const prone = mk({ kind: "prone" });
    h.push({ statusEffects: { c1: [prone, unconscious] } });
    expect(h.result.current.notices).toHaveLength(1);
    const [n] = h.result.current.notices;
    expect(flat(n.parts)).toBe("Você está **inconsciente**. Não pode agir nem reagir enquanto durar.");
    expect(n.effects.map((e) => e.kind).sort()).toEqual(["prone", "unconscious"]);
    expect(n.strong).toBe(true);
  });

  it("prefixes the name only with more than one character (R1)", () => {
    const one = setup();
    one.push({ statusEffects: { c1: [mk({ kind: "prone" })] } });
    expect(flat(one.result.current.notices[0].parts)).toMatch(/^Você /);

    const two = setup({ characters: [GON, KILLUA] });
    two.push({ statusEffects: { c2: [mk({ kind: "prone" })] } });
    expect(flat(two.result.current.notices[0].parts)).toMatch(/^\*\*Killua:\*\* Você \*\*caiu\*\*/);
  });

  it("names the controller only when it is a known participant or card (R15)", () => {
    const controlled = (controllerId: string) => mk({ kind: "controlled", params: { controllerId } });
    const known = setup();
    known.push({ statusEffects: { c1: [controlled("boss")] } });
    expect(flat(known.result.current.notices[0].parts)).toBe("Você está sendo **controlado** por Hisoka.");
    const unknown = setup();
    unknown.push({ statusEffects: { c1: [controlled("ghost")] } });
    expect(flat(unknown.result.current.notices[0].parts)).toBe("Você está sendo **controlado**.");
  });

  it("stacks notices in arrival order (oldest first)", () => {
    const h = setup();
    h.push({ statusEffects: { c1: [mk({ kind: "prone" })] } });
    h.push({ statusEffects: { c1: [mk({ kind: "prone" }), mk({ kind: "bleeding", params: { intensity: 1 } })] } });
    expect(h.result.current.notices.map((n) => n.effects[0].kind)).toEqual(["prone", "bleeding"]);
    expect(new Set(h.result.current.notices.map((n) => n.key)).size).toBe(2);
  });

  it("exposes each gain as an event for the edge glow, with a growing sequence", () => {
    const h = setup();
    const prone = mk({ kind: "prone" });
    h.push({ statusEffects: { c1: [prone] } });
    const first = h.result.current.lastGain;
    expect(first).toMatchObject({ characterId: "c1", effects: [prone], seq: 1 });
    const bleeding = mk({ kind: "bleeding", params: { intensity: 1 } });
    h.push({ statusEffects: { c1: [prone, bleeding] } });
    expect(h.result.current.lastGain).toMatchObject({ characterId: "c1", effects: [bleeding], seq: 2 });
  });

  it("keeps the notice list reference when nothing relevant changed", () => {
    const h = setup();
    h.push({ statusEffects: { c1: [mk({ kind: "prone" })] } });
    const before = h.result.current.notices;
    h.push({ characters: [GON] });
    expect(h.result.current.notices).toBe(before);
  });
});

describe("usePlayerStatusNotices — can act again", () => {
  const stunned = mk({ kind: "stunned" });

  it("notices when the last blocker leaves, for 6 s, in green", () => {
    const h = setup({ statusEffects: { c1: [stunned] } });
    h.push({ statusEffects: {} });
    const [n] = h.result.current.notices;
    expect(flat(n.parts)).toBe("Você não está mais atordoado. **Já pode agir.**");
    expect(n.durationMs).toBe(6_000);
    expect(n.tone).toBe(colors.actionConfirm);
    expect(n.strong).toBe(false);
    expect(n.effects).toEqual([]);
  });

  it("does not notice while another blocker remains, nor for a non-blocker leaving", () => {
    const prone = mk({ kind: "prone" });
    const h = setup({ statusEffects: { c1: [stunned, mk({ kind: "unconscious" }), prone] } });
    h.push({ statusEffects: { c1: [mk({ kind: "unconscious" }), prone] } });
    expect(h.result.current.notices).toEqual([]);
    h.push({ statusEffects: { c1: [mk({ kind: "unconscious" })] } });
    expect(h.result.current.notices).toEqual([]);
  });

  it("does not notice on a full state that clears the blocker", () => {
    const h = setup({ statusEffects: { c1: [stunned] } });
    h.push({ statusEffects: {}, fullStateSeq: 2 });
    expect(h.result.current.notices).toEqual([]);
  });

  it("prefixes the name with more than one character", () => {
    const h = setup({ characters: [GON, KILLUA], statusEffects: { c2: [stunned] } });
    h.push({ statusEffects: {} });
    expect(flat(h.result.current.notices[0].parts)).toBe("**Killua:** Você não está mais atordoado. **Já pode agir.**");
  });

  it("a swap (one blocker out, another in) gives the gain and no 'can act again'", () => {
    const h = setup({ statusEffects: { c1: [stunned] } });
    h.push({ statusEffects: { c1: [mk({ kind: "unconscious" })] } });
    expect(h.result.current.notices).toHaveLength(1);
    expect(flat(h.result.current.notices[0].parts)).toContain("**inconsciente**");
  });
});

describe("usePlayerStatusNotices — action left the queue", () => {
  const cancelled = (id: string, blockedBy?: CancelledOwnAction["blockedBy"]): CancelledOwnAction => ({
    id, declared: declared(id), ...(blockedBy ? { blockedBy } : {}),
  });

  it("raises a notice that stays until closed, with the status as the border", () => {
    const h = setup();
    h.push({ cancelledOwn: [cancelled("a1", ["stunned"])] });
    const [n] = h.result.current.notices;
    expect(flat(n.parts)).toBe("Sua ação **Atacar o Capanga** foi perdida porque você ficou atordoado.");
    expect(n.durationMs).toBeNull();
    expect(n.strong).toBe(false);
    expect(n.effects).toEqual([]);
    expect(n.tone).not.toBe(colors.feedbackWarningBorder);
  });

  it("without blockedBy it uses the warning border and the short sentence", () => {
    const h = setup();
    h.push({ cancelledOwn: [cancelled("a1")] });
    const [n] = h.result.current.notices;
    expect(flat(n.parts)).toBe("Sua ação **Atacar o Capanga** foi perdida.");
    expect(n.tone).toBe(colors.feedbackWarningBorder);
  });

  it("one entry makes one notice, and dismissing clears the state's entry too", () => {
    const h = setup();
    const list = [cancelled("a1", ["stunned"])];
    h.push({ cancelledOwn: list });
    h.push({ cancelledOwn: [...list] });
    expect(h.result.current.notices).toHaveLength(1);
    act(() => h.result.current.dismiss(h.result.current.notices[0].key));
    expect(h.dismissCancelledOwn).toHaveBeenCalledWith("a1");
    expect(h.result.current.notices).toEqual([]);
  });

  it("an entry that disappears from the state takes its notice with it", () => {
    const h = setup();
    h.push({ cancelledOwn: [cancelled("a1")] });
    h.push({ cancelledOwn: [] });
    expect(h.result.current.notices).toEqual([]);
  });

  it("is in arrival order with the status notices", () => {
    const h = setup();
    h.push({ statusEffects: { c1: [mk({ kind: "stunned" })] } });
    h.push({ cancelledOwn: [cancelled("a1", ["stunned"])] });
    expect(h.result.current.notices.map((n) => n.strong)).toEqual([true, false]);
    expect(h.result.current.notices[1].durationMs).toBeNull();
  });
});

describe("usePlayerStatusNotices — dismiss and limit", () => {
  const gain = (h: ReturnType<typeof setup>, kinds: Parameters<typeof mk>[0]["kind"][]) =>
    h.push({ statusEffects: { c1: kinds.map((kind) => mk({ kind, id: `${kind}-id` })) } });

  it("dismiss removes only that notice", () => {
    const h = setup();
    gain(h, ["prone"]);
    gain(h, ["prone", "airborne"]);
    const [first, second] = h.result.current.notices;
    act(() => h.result.current.dismiss(first.key));
    expect(h.result.current.notices.map((n) => n.key)).toEqual([second.key]);
  });

  it("keeps at most 4: the fifth pushes the oldest self-closing one out (R6)", () => {
    const h = setup();
    const kinds: Parameters<typeof mk>[0]["kind"][] = [];
    for (const k of ["prone", "airborne", "asphyxiating", "openGuard", "hidden"] as const) {
      kinds.push(k);
      gain(h, [...kinds]);
    }
    const shown = h.result.current.notices.map((n) => n.effects[0].kind);
    expect(shown).toEqual(["airborne", "asphyxiating", "openGuard", "hidden"]);
  });

  it("never pushes a stay-until-closed notice out", () => {
    const h = setup();
    h.push({ cancelledOwn: [{ id: "a1", declared: declared("a1") }] });
    const kinds: Parameters<typeof mk>[0]["kind"][] = [];
    for (const k of ["prone", "airborne", "asphyxiating", "openGuard"] as const) {
      kinds.push(k);
      gain(h, [...kinds]);
    }
    const list = h.result.current.notices;
    expect(list).toHaveLength(4);
    expect(list[0].durationMs).toBeNull();
    expect(list.slice(1).map((n) => n.effects[0].kind)).toEqual(["airborne", "asphyxiating", "openGuard"]);
  });

  it("with only stay-until-closed notices, nothing is evicted", () => {
    const h = setup();
    h.push({ cancelledOwn: ["a1", "a2", "a3", "a4", "a5"].map((id) => ({ id, declared: declared(id) })) });
    expect(h.result.current.notices).toHaveLength(5);
  });
});

it("notices warming once on edit without flashing a new gain", () => {
  const h = setup({statusEffects: {c1:[mk({kind:"freezing",params:{cold:{mode:"cold",bar:19}}})]}});
  for (const mode of ["sheltered","warmed"] as const) {
    h.push({ statusEffects:{c1:[mk({kind:"freezing",params:{cold:{mode,bar:18}}})]} });
  }
  expect(h.result.current.notices).toHaveLength(1);
  expect(flat(h.result.current.notices[0].parts)).toBe("Você está **se aquecendo**. Os efeitos do frio saem aos poucos.");
  expect(h.result.current.lastGain).toBeNull();
});
