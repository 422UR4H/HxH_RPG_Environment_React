import { describe, expect, it } from "vitest";
import type { StatusEffect } from "../../combat/combatMessages";
import {
  toEditPayload, alreadyHas, applyButtonLabel, confirmApplyLabel, defaultValues, describeItem, fromEffect, isPublicKind,
  PICKER_GROUPS, PICKER_ITEMS, aliasSuggestions, toParams, toVisibility, validate,
  type StatusFormValues, type StatusPickerItem,
} from "../statusForm";

const item = (key: string): StatusPickerItem => {
  const found = PICKER_ITEMS.find((i) => i.key === key);
  if (!found) throw new Error(`no item ${key}`);
  return found;
};
const vals = (key: string, over: Partial<StatusFormValues> = {}): StatusFormValues => ({ ...defaultValues(item(key)), ...over });
const mk = (e: Partial<StatusEffect> & Pick<StatusEffect, "kind">): StatusEffect => ({ id: "e1", params: {}, appliedAt: "", ...e });
const ownerOf = (id: string) => (id.startsWith("npc") ? { isNpc: true } : { isNpc: false, ownerUserId: `u-${id.slice(0, 2)}` });
const ctx = { mode: "apply" as const, recipientIds: ["pc1"], ownerOf };

describe("picker", () => {
  it("has 20 kinds without dead, sense x5 and weakened x3 (=26 items)", () => {
    expect(PICKER_ITEMS).toHaveLength(26);
    expect(PICKER_ITEMS.some((i) => i.kind === "dead")).toBe(false);
    expect(new Set(PICKER_ITEMS.map((i) => i.key)).size).toBe(26);
    expect(item("sense:vision").sense).toBe("vision");
    expect(item("weakened:physical").aptitude).toBe("physical");
  });
  it("groups follow the desktop grid order", () => {
    expect(PICKER_GROUPS.map((g) => g.label)).toEqual([
      "Consciência e corpo", "Sentidos", "Vida", "Testes", "Guarda", "Mente", "Parte do corpo", "Sobrevivência", "Presença",
    ]);
    const names = PICKER_GROUPS.map((g) => g.items.map((i) => i.name));
    expect(names[0]).toEqual(["Paralisado", "Atônito", "Atordoado", "Inconsciente", "Preso"]);
    expect(names[1]).toEqual(["Visão", "Audição", "Olfato", "Tato", "Paladar"]);
    expect(names[3]).toEqual(["Corpo debilitado", "Mente debilitada", "Espírito debilitado"]);
    expect(names[6]).toEqual(["Lesionado", "Lento"]);
    expect(PICKER_GROUPS.flatMap((g) => g.items)).toHaveLength(26);
  });
  it("items carry icon and color", () => {
    expect(item("paralyzed").icon).toBeTruthy();
    expect(item("paralyzed").color).toMatch(/\S/);
  });
  it("describes and suggests", () => {
    expect(describeItem(item("restrained"))).toBe("Não se desloca, mas age e reage normalmente.");
    expect(describeItem(item("sense:taste"))).toMatch(/^Prejudicado pesa/);
    expect(describeItem(item("weakened:mental"))).toBe("Desvantagem em todo teste da aptidão.");
    expect(aliasSuggestions(item("restrained"))).toEqual(["Agarrado", "Amarrado", "Soterrado", "Pendurado"]);
    expect(aliasSuggestions(item("sense:tact"))).toEqual(["Tonto", "Vertigem", "Dormente"]);
    expect(aliasSuggestions(item("injured"))).toEqual([]);
    expect(aliasSuggestions(item("weakened:spiritual"))).toEqual(["Aura abalada", "Desanimado"]);
  });
});

describe("defaultValues", () => {
  it("per kind", () => {
    expect(vals("paralyzed").domains).toEqual(["attack", "defense", "movement", "dodge"]);
    expect(vals("paralyzed").points).toBeUndefined();
    expect(vals("stupefied").points).toBeUndefined();
    expect(vals("bleeding").intensity).toBe(10);
    expect(vals("slowed").disadvantage).toBe(1);
    expect(vals("sense:vision")).toMatchObject({ exit: "cause", level: "impaired", disadvantage: 1, penalty: 0 });
    expect(vals("sense:tact").faces).toEqual([]);
    expect(vals("weakened:mental")).toMatchObject({ disadvantage: 1, penalty: 0 });
    expect(vals("injured").injuries).toEqual({ attack: "none", defense: "none", movement: "none", dodge: "none" });
    expect(vals("compelled")).toMatchObject({ conduct: "", irresistible: false });
    expect(vals("controlled").controllerId).toBeUndefined();
    expect(vals("hidden")).toMatchObject({ alias: "", seers: [] });
  });
  it("whoSees default is the kind default", () => {
    expect(vals("paralyzed").whoSees).toBe("ownerAndMaster");
    expect(vals("burning").whoSees).toBe("everyone");
    expect(isPublicKind("restrained")).toBe(true);
    expect(isPublicKind("hidden")).toBe(false);
  });
});

describe("toParams", () => {
  it("paralyzed always sends domains in order, points only when defined", () => {
    expect(toParams(vals("paralyzed"))).toEqual({ domains: ["attack", "defense", "movement", "dodge"] });
    expect(toParams(vals("paralyzed", { domains: ["dodge", "attack"], points: 3 }))).toEqual({ domains: ["attack", "dodge"], points: 3 });
  });
  it("stupefied/stunned points optional", () => {
    expect(toParams(vals("stunned"))).toEqual({});
    expect(toParams(vals("stupefied", { points: 2 }))).toEqual({ points: 2 });
  });
  it("life and slowed", () => {
    expect(toParams(vals("burning", { intensity: 4 }))).toEqual({ intensity: 4 });
    expect(toParams(vals("slowed", { disadvantage: 2 }))).toEqual({ disadvantage: 2 });
  });
  it("sense impaired sends disadvantage and penalty; nullified sends neither", () => {
    expect(toParams(vals("sense:vision"))).toEqual({ exit: "cause", level: "impaired", disadvantage: 1, penalty: 0 });
    expect(toParams(vals("sense:vision", { level: "nullified" }))).toEqual({ exit: "cause", level: "nullified" });
    expect(toParams(vals("sense:vision", { level: "nullified", disadvantage: 0, penalty: 3 }))).toEqual({ exit: "cause", level: "nullified" });
  });
  it("tact sends faces in order; others never", () => {
    expect(toParams(vals("sense:tact", { faces: ["preemption", "touch"] }))).toEqual({
      exit: "cause", level: "impaired", disadvantage: 1, penalty: 0, faces: ["touch", "preemption"],
    });
    expect(toParams(vals("sense:smell", { faces: ["touch"] }))).not.toHaveProperty("faces");
  });
  it("tact nullified still sends faces", () => {
    expect(toParams(vals("sense:tact", { level: "nullified", faces: ["balance"] }))).toEqual({ exit: "cause", level: "nullified", faces: ["balance"] });
  });
  it("weakened", () => {
    expect(toParams(vals("weakened:physical", { disadvantage: 0, penalty: 2 }))).toEqual({ disadvantage: 0, penalty: 2, exit: "cause" });
  });
  it("injured only sends parts different from none", () => {
    expect(toParams(vals("injured", { injuries: { attack: "hurt", defense: "none", movement: "disabled", dodge: "none" } }))).toEqual({
      injuries: { attack: "hurt", movement: "disabled" }, injuryLevels: { attack: 1, movement: 1 },
    });
  });
  it("compelled trims conduct; controlled sends id only when set", () => {
    expect(toParams(vals("compelled", { conduct: "  fugir  ", irresistible: true }))).toEqual({ conduct: "fugir", irresistible: true });
    expect(toParams(vals("controlled"))).toEqual({});
    expect(toParams(vals("controlled", { controllerId: "c9" }))).toEqual({ controllerId: "c9" });
  });
  it("no-param kinds send {}", () => {
    for (const k of ["unconscious", "prone", "airborne", "openGuard", "asphyxiating", "hidden"]) {
      expect(toParams(vals(k))).toEqual({});
    }
  });
});

describe("fromEffect", () => {
  it("paralyzed without points round-trips with domains and no points", () => {
    const v = fromEffect(mk({ kind: "paralyzed", params: { domains: ["attack", "defense", "movement", "dodge"] } }));
    expect(v.points).toBeUndefined();
    expect(toParams(v)).toEqual({ domains: ["attack", "defense", "movement", "dodge"] });
  });
  it("reads every field back", () => {
    expect(fromEffect(mk({ kind: "paralyzed", params: { domains: ["movement"], points: 5 } }))).toMatchObject({ domains: ["movement"], points: 5 });
    const s = fromEffect(mk({ kind: "sense", sense: "tact", params: { level: "impaired", disadvantage: 0, penalty: 2, faces: ["balance"] } }));
    expect(s).toMatchObject({ sense: "tact", level: "impaired", disadvantage: 0, penalty: 2, faces: ["balance"] });
    expect(fromEffect(mk({ kind: "weakened", aptitude: "mental", params: { disadvantage: 1, penalty: 1 } }))).toMatchObject({ aptitude: "mental", penalty: 1 });
    expect(fromEffect(mk({ kind: "injured", params: { injuries: { attack: "disabled" } } })).injuries).toEqual({
      attack: "disabled", defense: "none", movement: "none", dodge: "none",
    });
    expect(fromEffect(mk({ kind: "compelled", alias: "Em fúria", params: { conduct: "x", irresistible: true } }))).toMatchObject({ alias: "Em fúria", conduct: "x", irresistible: true });
    expect(fromEffect(mk({ kind: "controlled", params: { controllerId: "c1" } })).controllerId).toBe("c1");
    expect(fromEffect(mk({ kind: "bleeding", params: { intensity: 3 } })).intensity).toBe(3);
  });
  it("whoSees from visibility (R4)", () => {
    const w = (kind: StatusEffect["kind"], visibility?: StatusEffect["visibility"]) => fromEffect(mk({ kind, visibility }));
    expect(w("burning", { mode: "default" }).whoSees).toBe("everyone");
    expect(w("paralyzed", { mode: "default" }).whoSees).toBe("ownerAndMaster");
    expect(w("paralyzed", { mode: "public" }).whoSees).toBe("everyone");
    expect(w("burning", { mode: "owner" }).whoSees).toBe("ownerAndMaster");
    expect(w("paralyzed", { mode: "players" }).whoSees).toBe("masterOnly");
    expect(w("paralyzed", { mode: "players", playerIds: [] }).whoSees).toBe("masterOnly");
    const c = w("paralyzed", { mode: "players", playerIds: ["u1", "u2"] });
    expect(c.whoSees).toBe("choose");
    expect(c.seerPlayerIds).toEqual(["u1", "u2"]);
    expect(w("paralyzed", undefined).whoSees).toBe("ownerAndMaster");
  });
});

describe("toVisibility", () => {
  const v = (key: string, whoSees: StatusFormValues["whoSees"], seers: string[] = []) => vals(key, { whoSees, seers });
  it("hidden kind", () => {
    expect(toVisibility(v("paralyzed", "ownerAndMaster"), ownerOf)).toEqual({ mode: "default" });
    expect(toVisibility(v("paralyzed", "everyone"), ownerOf)).toEqual({ mode: "public" });
    expect(toVisibility(v("paralyzed", "masterOnly"), ownerOf)).toEqual({ mode: "players", playerIds: [] });
  });
  it("public kind", () => {
    expect(toVisibility(v("burning", "everyone"), ownerOf)).toEqual({ mode: "default" });
    expect(toVisibility(v("burning", "ownerAndMaster"), ownerOf)).toEqual({ mode: "owner" });
    expect(toVisibility(v("burning", "masterOnly"), ownerOf)).toEqual({ mode: "players", playerIds: [] });
  });
  it("choose sends distinct owner user ids and skips NPCs", () => {
    expect(toVisibility(v("paralyzed", "choose", ["pc1", "pc2", "npc1"]), ownerOf)).toEqual({ mode: "players", playerIds: ["u-pc"] });
    expect(toVisibility(v("paralyzed", "choose", ["ab1", "cd1", "ab2"]), ownerOf)).toEqual({ mode: "players", playerIds: ["u-ab", "u-cd"] });
  });
});

describe("validate", () => {
  const bad = (v: StatusFormValues, c = ctx) => {
    const r = validate(v, c);
    return r.ok ? null : r.reason;
  };
  it("accepts defaults of simple kinds", () => {
    expect(validate(vals("restrained"), ctx)).toEqual({ ok: true });
    expect(validate(vals("paralyzed"), ctx)).toEqual({ ok: true });
  });
  it("blocks", () => {
    expect(bad(vals("paralyzed", { domains: [] }))).toBe("Marque ao menos uma parte que não obedece.");
    expect(bad(vals("injured"))).toBe("Marque ao menos uma parte.");
    expect(bad(vals("sense:vision", { disadvantage: 0, penalty: 0 }))).toBe("Escolha uma desvantagem ou uma penalidade.");
    expect(bad(vals("weakened:mental", { disadvantage: 0, penalty: 0 }))).toBe("Escolha uma desvantagem ou uma penalidade.");
    expect(validate(vals("sense:vision", { level: "nullified", disadvantage: 0, penalty: 0 }), ctx)).toEqual({ ok: true });
    expect(bad(vals("sense:tact"))).toBe("Marque ao menos uma face do Tato.");
    expect(bad(vals("compelled"))).toBe("Escreva a conduta.");
    expect(bad(vals("compelled", { conduct: "   " }))).toBe("Escreva a conduta.");
    expect(bad(vals("compelled", { conduct: "x".repeat(256) }))).toBe("A conduta passa de 255 caracteres.");
    expect(validate(vals("compelled", { conduct: "x".repeat(255) }), ctx)).toEqual({ ok: true });
    expect(bad(vals("hidden", { alias: "a".repeat(61) }))).toBe("O apelido passa de 60 caracteres.");
    expect(validate(vals("hidden", { alias: ` ${"a".repeat(60)} ` }), ctx)).toEqual({ ok: true });
    expect(bad(vals("hidden"), { ...ctx, recipientIds: [] })).toBe("Escolha ao menos um personagem.");
  });
  it("edit mode does not need recipients", () => {
    expect(validate(vals("hidden"), { ...ctx, mode: "edit", recipientIds: [] })).toEqual({ ok: true });
  });
  it("choose without seers is blocked, also when only NPCs are marked", () => {
    expect(bad(vals("hidden", { whoSees: "choose" }))).toBe("Marque quem vê, ou escolha Só o mestre.");
    expect(bad(vals("hidden", { whoSees: "choose", seers: ["npc1"] }))).toBe("Marque quem vê, ou escolha Só o mestre.");
    expect(validate(vals("hidden", { whoSees: "choose", seers: ["pc1"] }), ctx)).toEqual({ ok: true });
  });
});

describe("alreadyHas", () => {
  const map = {
    c1: [mk({ kind: "sense", sense: "vision" }), mk({ kind: "weakened", aptitude: "mental" }), mk({ kind: "hidden" })],
  };
  it("matches kind and variant", () => {
    expect(alreadyHas(map, "c1", item("sense:vision"))).toBe(true);
    expect(alreadyHas(map, "c1", item("sense:hearing"))).toBe(false);
    expect(alreadyHas(map, "c1", item("weakened:mental"))).toBe(true);
    expect(alreadyHas(map, "c1", item("weakened:physical"))).toBe(false);
    expect(alreadyHas(map, "c1", item("hidden"))).toBe(true);
    expect(alreadyHas(map, "c2", item("hidden"))).toBe(false);
  });
});

describe("labels", () => {
  it("applyButtonLabel", () => {
    expect(applyButtonLabel(["Gon"])).toBe("Aplicar em Gon");
    expect(applyButtonLabel(["Gon", "Kil", "Leo"])).toBe("Aplicar nos 3 personagens");
    expect(confirmApplyLabel(3)).toBe("Aplicar nos 3");
  });
});

describe("round trips status parameters", () => {
  const cases: Array<Pick<StatusEffect, "kind" | "params" | "sense" | "aptitude">> = [
    { kind: "paralyzed", params: { domains: ["movement"], points: 33 } },
    { kind: "stupefied", params: { points: 4 } },
    { kind: "stunned", params: {} },
    { kind: "unconscious", params: {} },
    { kind: "restrained", params: { by: "character", holderId: "c1" } },
    { kind: "restrained", params: { by: "thing", difficulty: { value: 0 }, difficultyDisplayMode: "hidden" } },
    { kind: "injured", params: { injuries: { attack: "disabled" }, injuryLevels: { attack: 5 } } },
    { kind: "slowed", params: { disadvantage: 3 } },
    { kind: "sense", sense: "vision", params: { level: "nullified", exit: "cause" } },
    { kind: "sense", sense: "tact", params: { level: "impaired", faces: ["balance"], disadvantage: 0,
      penalty: 2, exit: "recovery", recoveryTest: { skill: "Tact", face: "touch" } } },
    { kind: "weakened", aptitude: "physical", params: { disadvantage: 1, penalty: 0, exit: "recovery",
      points: 12, recoveryTest: { attribute: "Resilience" } } },
    { kind: "bleeding", params: { intensity: 14 } },
    { kind: "burning", params: { intensity: 7 } },
    { kind: "poisoned", params: { intensity: 22 } },
    { kind: "freezing", params: { intensity: 2, cold: { mode: "cold", bar: 0, step: 0 } } },
    { kind: "freezing", params: { cold: { mode: "warmed", bar: 10, step: 2 } } },
    { kind: "freezing", params: { cold: { mode: "cold", intervalSeconds: 3, bar: 0, step: 0 } } },
    { kind: "asphyxiating", params: {} },
    { kind: "prone", params: {} },
    { kind: "airborne", params: {} },
    { kind: "openGuard", params: {} },
    { kind: "compelled", params: { conduct: "Pare", irresistible: true } },
    { kind: "controlled", params: { controllerId: "c5" } },
    { kind: "hidden", params: {} },
    { kind: "dead", params: {} },
  ];
  it.each(cases)("preserves $kind $params", (effect) => {
    expect(toParams(fromEffect(mk(effect)))).toStrictEqual(effect.params);
  });

  it("saves only changed fields over the live parameters", () => {
    const live = mk({ kind: "stunned", params: { points: 12 } });
    const payload = toEditPayload(live, { ...fromEffect(live), alias: "Novo" }, ownerOf);
    expect(payload).not.toHaveProperty("params");
    expect(payload).toEqual({ statusEffectId: "e1", alias: "Novo" });
    const cold = mk({ kind: "freezing", params: { intensity: 5, cold: { mode: "cold", bar: 12, step: 2, elapsed: 7 } } });
    expect(toEditPayload(cold, { ...fromEffect(cold), coldMode: "treated" }, ownerOf).params)
      .toEqual({ cold: { mode: "treated" } });
  });

  it("keeps a rolled difficulty without requesting a second roll", () => {
    const dice = Array(10).fill(10);
    const effect = mk({ kind: "restrained", params: { by: "thing", difficultyDisplayMode: "explicit",
      difficulty: { value: 57, dice, rolled: [7, 3, 5, 6, 9, 4, 8, 1, 5, 9] } } });
    const saved = toParams(fromEffect(effect));
    expect(saved.difficulty).toEqual({ value: 57 });
  });

  it("allows adding to an existing effect and rejects invalid numbers and targets", () => {
    for (const kind of ["stunned", "poisoned", "burning", "bleeding"] as const) {
      expect(alreadyHas({ pc1: [mk({ kind })] }, "pc1", item(kind))).toBe(false);
    }
    for (const form of [
      vals("slowed", { disadvantage: 0 }), vals("sense:vision", { disadvantage: 11 }),
      vals("bleeding", { intensity: 0 }), vals("freezing", { coldMode: "treated", coldBar: 0 }),
      vals("restrained", { by: "character", holderId: "pc1" }), vals("restrained", { by: "character" }),
    ]) expect(validate(form, ctx).ok).toBe(false);
    expect(validate(vals("bleeding", { intensity: 0 }), { ...ctx, mode: "edit" }).ok).toBe(true);
  });
});
