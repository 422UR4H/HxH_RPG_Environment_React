import { describe, expect, it } from "vitest";
import { colors } from "../../../../styles/tokens";
import type { SenseKind, StatusEffect } from "../../combat/combatMessages";
import {
  CAN_ACT_AGAIN_TONE, actionBlock, canActAgainFrom, canActAgainNotice, cancelledNotice, diffStatuses, gainNotice, glowColor, isOutOfAction, joinPt,
  lockReason, partsText, statusState, type TextPart,
} from "../playerStatus";

const mk = (e: Partial<StatusEffect> & Pick<StatusEffect, "kind">): StatusEffect => ({
  id: e.kind + (e.sense ?? e.aptitude ?? ""), params: {}, appliedAt: "", ...e,
});

// Junta as partes marcando o negrito com ** (a mesma notação da cópia aprovada).
const flat = (parts: TextPart[]) => parts.map((p) => (p.bold ? `**${p.text}**` : p.text)).join("");
const ctx = { characterId: "me", nameOf: () => undefined as string | undefined };
const notice = (e: StatusEffect | StatusEffect[]) => gainNotice(Array.isArray(e) ? e : [e], ctx);
const text = (e: StatusEffect) => flat(notice(e).parts);

describe("joinPt", () => {
  it("joins with commas and a final 'e'", () => {
    expect(joinPt([])).toBe("");
    expect(joinPt(["a"])).toBe("a");
    expect(joinPt(["a", "b"])).toBe("a e b");
    expect(joinPt(["a", "b", "c"])).toBe("a, b e c");
    expect(joinPt(["a", "b", "c", "d"])).toBe("a, b, c e d");
  });
});

describe("statusState", () => {
  it.each([
    ["paralyzed", "paralisado"], ["stupefied", "atônito"], ["stunned", "atordoado"], ["unconscious", "inconsciente"],
    ["restrained", "preso"], ["injured", "lesionado"], ["slowed", "lento"], ["bleeding", "sangrando"],
    ["burning", "queimando"], ["freezing", "congelando"], ["poisoned", "envenenado"], ["asphyxiating", "sem ar"],
    ["prone", "caído"], ["airborne", "no ar"], ["openGuard", "com a guarda aberta"], ["compelled", "compelido"],
    ["controlled", "controlado"], ["hidden", "escondido"], ["dead", "morto"],
  ] as const)("%s -> %s", (kind, expected) => {
    expect(statusState(mk({ kind }))).toBe(expected);
  });
  it("senses by gender and level", () => {
    const s = (sense: SenseKind, level: "impaired" | "nullified") => statusState(mk({ kind: "sense", sense, params: { level } }));
    expect(s("vision", "nullified")).toBe("com a visão anulada");
    expect(s("vision", "impaired")).toBe("com a visão prejudicada");
    expect(s("hearing", "nullified")).toBe("com a audição anulada");
    expect(s("hearing", "impaired")).toBe("com a audição prejudicada");
    expect(s("smell", "nullified")).toBe("com o olfato anulado");
    expect(s("tact", "impaired")).toBe("com o tato prejudicado");
    expect(s("taste", "nullified")).toBe("com o paladar anulado");
  });
  it("weakened by aptitude", () => {
    expect(statusState(mk({ kind: "weakened", aptitude: "physical" }))).toBe("com o corpo debilitado");
    expect(statusState(mk({ kind: "weakened", aptitude: "mental" }))).toBe("com a mente debilitada");
    expect(statusState(mk({ kind: "weakened", aptitude: "spiritual" }))).toBe("com o espírito debilitado");
  });
});

describe("gainNotice copy", () => {
  it("restrained", () => {
    expect(text(mk({ kind: "restrained" }))).toBe("Você está **preso**. Não se desloca, mas age e reage normalmente.");
  });
  it("sense nullified", () => {
    const s = (sense: SenseKind) => text(mk({ kind: "sense", sense, params: { level: "nullified" } }));
    expect(s("vision")).toBe("Você **não consegue enxergar**. Seus ataques e defesas ficam mais difíceis.");
    expect(s("hearing")).toBe("Você **não consegue ouvir**. Seus testes de audição falham.");
    expect(s("smell")).toBe("Você **perdeu o olfato**. Seus testes de olfato falham.");
    expect(s("taste")).toBe("Você **perdeu o paladar**. Seus testes de paladar falham.");
    expect(s("tact")).toBe("Você **perdeu o tato**. Seus testes de tato falham.");
  });
  it("sense impaired", () => {
    const s = (sense: SenseKind) => text(mk({ kind: "sense", sense, params: { level: "impaired" } }));
    expect(s("vision")).toBe("Sua **visão está prejudicada**. Seus testes de visão ficam mais difíceis.");
    expect(s("hearing")).toBe("Sua **audição está prejudicada**. Seus testes de audição ficam mais difíceis.");
    expect(s("smell")).toBe("Seu **olfato está prejudicado**. Seus testes de olfato ficam mais difíceis.");
    expect(s("tact")).toBe("Seu **tato está prejudicado**. Seus testes de tato ficam mais difíceis.");
    expect(s("taste")).toBe("Seu **paladar está prejudicado**. Seus testes de paladar ficam mais difíceis.");
  });
  it("weakened", () => {
    expect(text(mk({ kind: "weakened", aptitude: "physical" })))
      .toBe("Seu **corpo está debilitado**. Seus testes físicos ficam mais difíceis.");
    expect(text(mk({ kind: "weakened", aptitude: "mental" })))
      .toBe("Sua **mente está debilitada**. Seus testes mentais ficam mais difíceis.");
    expect(text(mk({ kind: "weakened", aptitude: "spiritual" })))
      .toBe("Seu **espírito está debilitado**. Seus testes espirituais ficam mais difíceis.");
  });
  it("life drains", () => {
    expect(text(mk({ kind: "bleeding", params: { intensity: 20 } })))
      .toBe("Você está **sangrando**. Perde 2 de vida por segundo até ser socorrido.");
    expect(text(mk({ kind: "burning", params: { intensity: 30 } }))).toBe("Você está **queimando**. Perde 3 de vida por segundo.");
    expect(text(mk({ kind: "freezing" }))).toBe("Você está **congelando**. Quanto mais tempo no frio, pior.");
    expect(text(mk({ kind: "poisoned", params: { intensity: 14 } }))).toBe("Você está **envenenado**. Perde 14 de vida a cada 10 segundos.");
  });
  it("prone, airborne, open guard, asphyxiating, hidden", () => {
    expect(text(mk({ kind: "prone" })))
      .toBe("Você **caiu**. No chão, só rola ou desliza; esquivar por reflexo e repelir ficam mais difíceis.");
    expect(text(mk({ kind: "airborne" })))
      .toBe("Você está **no ar**. Não muda a trajetória; sem esquiva por reflexo e sem escapar.");
    expect(text(mk({ kind: "openGuard" })))
      .toBe("Sua **guarda está aberta**. Sem esquiva por reflexo e sem repelir até a batalha acabar.");
    expect(text(mk({ kind: "asphyxiating" }))).toBe("Você está **sem ar**.");
    expect(text(mk({ kind: "hidden" }))).toBe("Você está **escondido**. Quem não te percebeu não te vê.");
  });
  it("compelled, resistible and irresistible", () => {
    expect(text(mk({ kind: "compelled", params: { conduct: "atacar o Capanga" } })))
      .toBe("Você se sente **compelido** a: atacar o Capanga.");
    expect(text(mk({ kind: "compelled", params: { conduct: "atacar o Capanga", irresistible: true } })))
      .toBe("Você se sente **compelido** a: atacar o Capanga. Não dá para resistir.");
  });
  it("slowed", () => {
    expect(text(mk({ kind: "slowed", params: { disadvantage: 2 } }))).toBe("Você está **lento**. Seus testes de agilidade e celeridade ficam mais difíceis.");
  });
  it("paralyzed with 1 to 4 domains, in wire order", () => {
    const p = (domains: NonNullable<StatusEffect["params"]["domains"]>) => text(mk({ kind: "paralyzed", params: { domains } }));
    expect(p(["attack"])).toBe("Você está **paralisado**. Não consegue atacar.");
    expect(p(["attack", "defense"])).toBe("Você está **paralisado**. Não consegue atacar e defender.");
    expect(p(["attack", "defense", "movement"])).toBe("Você está **paralisado**. Não consegue atacar, defender e se mover.");
    expect(p(["attack", "defense", "movement", "dodge"]))
      .toBe("Você está **paralisado**. Não consegue atacar, defender, se mover e esquivar.");
    expect(p(["dodge", "movement"])).toBe("Você está **paralisado**. Não consegue esquivar e se mover.");
  });
  it("injured per domain", () => {
    expect(text(mk({ kind: "injured", params: { injuries: { attack: "disabled", defense: "hurt" } } })))
      .toBe("Você está **lesionado**. Ataque inutilizado; defesa machucada.");
    expect(text(mk({ kind: "injured", params: { injuries: { movement: "hurt", dodge: "disabled" } } })))
      .toBe("Você está **lesionado**. Movimento machucado; esquiva inutilizada.");
    expect(text(mk({ kind: "injured", params: { injuries: { dodge: "hurt" } } })))
      .toBe("Você está **lesionado**. Esquiva machucada.");
    expect(text(mk({ kind: "injured", params: { injuries: { attack: "hurt" } } })))
      .toBe("Você está **lesionado**. Ataque machucado.");
  });
  it("controlled with name, without name, and by oneself", () => {
    const e = mk({ kind: "controlled", params: { controllerId: "kurapika" } });
    const named = (id: string) => (id === "kurapika" ? "Kurapika" : undefined);
    expect(flat(gainNotice([e], { characterId: "me", nameOf: named }).parts)).toBe("Você está sendo **controlado** por Kurapika.");
    expect(flat(gainNotice([e], { characterId: "me", nameOf: () => undefined }).parts)).toBe("Você está sendo **controlado**.");
    expect(flat(gainNotice([mk({ kind: "controlled" })], { characterId: "me", nameOf: named }).parts))
      .toBe("Você está sendo **controlado**.");
    const self = mk({ kind: "controlled", params: { controllerId: "me" } });
    expect(flat(gainNotice([self], { characterId: "me", nameOf: () => "Gon" }).parts)).toBe("Você está sendo **controlado**.");
  });
  it("strong notices", () => {
    expect(text(mk({ kind: "stunned", params: { points: 6 } }))).toBe("Você está **atordoado**. Não pode agir nem reagir enquanto durar.");
    expect(text(mk({ kind: "stupefied" }))).toBe("Você está **atônito**. Não pode agir nem reagir enquanto durar.");
    expect(text(mk({ kind: "unconscious" }))).toBe("Você está **inconsciente**. Não pode agir nem reagir enquanto durar.");
    expect(text(mk({ kind: "dead" }))).toBe("Você **morreu**. Não pode agir nem reagir.");
  });
});

describe("gainNotice strength, tone and prefix", () => {
  it("strong only for the ones that stop acting, in the errorBox red", () => {
    for (const kind of ["dead", "unconscious", "stunned", "stupefied"] as const) {
      const n = notice(mk({ kind }));
      expect(n.strong).toBe(true);
      expect(n.tone).toBe(colors.feedbackDanger);
    }
    const ordinary = notice(mk({ kind: "paralyzed", params: { domains: ["attack"] } }));
    expect(ordinary.strong).toBe(false);
    expect(ordinary.tone).toBe(colors.statusEffectBody);
    expect(notice(mk({ kind: "weakened", aptitude: "mental" })).tone).toBe(colors.statusEffectWeakenedMental);
    expect(notice(mk({ kind: "prone" })).tone).toBe(colors.statusEffectGuard);
  });
  it("Unconscious + Prone: one notice, the sentence of the unconscious", () => {
    const n = notice([mk({ kind: "prone" }), mk({ kind: "unconscious" })]);
    expect(flat(n.parts)).toBe("Você está **inconsciente**. Não pode agir nem reagir enquanto durar.");
    expect(n.strong).toBe(true);
  });
  it("stops acting wins over the diagram order (Paralyzed + Stunned)", () => {
    const n = notice([mk({ kind: "paralyzed", params: { domains: ["attack"] } }), mk({ kind: "stunned" })]);
    expect(flat(n.parts)).toContain("atordoado");
  });
  it("without a blocker, the first by diagram order", () => {
    const n = notice([mk({ kind: "prone" }), mk({ kind: "restrained" })]);
    expect(flat(n.parts)).toContain("preso");
    expect(n.strong).toBe(false);
  });
  it("name prefix in bold only when given", () => {
    const withName = gainNotice([mk({ kind: "restrained" })], { ...ctx, characterName: "Gon" });
    expect(flat(withName.parts)).toBe("**Gon:** Você está **preso**. Não se desloca, mas age e reage normalmente.");
    expect(withName.parts.slice(0, 2)).toEqual([{ text: "Gon:", bold: true }, { text: " " }]);
    expect(notice(mk({ kind: "restrained" })).parts[0].text).toBe("Você está ");
  });
  it("refuses an empty list", () => {
    expect(() => notice([])).toThrow();
  });
});

describe("canActAgainNotice", () => {
  it("names the state that left and ends with 'Já pode agir.'", () => {
    const parts = canActAgainNotice([mk({ kind: "stunned" })]);
    expect(flat(parts)).toBe("Você não está mais atordoado. **Já pode agir.**");
  });
  it("several: the first by importance", () => {
    expect(flat(canActAgainNotice([mk({ kind: "prone" }), mk({ kind: "unconscious" })])))
      .toBe("Você não está mais inconsciente. **Já pode agir.**");
  });
  it("tone is the site green", () => {
    expect(CAN_ACT_AGAIN_TONE).toBe(colors.actionConfirm);
  });
  it("name prefix", () => {
    const parts = canActAgainNotice([mk({ kind: "stunned" })], "Gon");
    expect(parts.slice(0, 2)).toEqual([{ text: "Gon:", bold: true }, { text: " " }]);
    expect(flat(parts)).toBe("**Gon:** Você não está mais atordoado. **Já pode agir.**");
  });
});

describe("cancelledNotice", () => {
  it("with blockedBy", () => {
    expect(flat(cancelledNotice("Atacar o Capanga", ["stunned"])))
      .toBe("Sua ação **Atacar o Capanga** foi perdida porque você ficou atordoado.");
    expect(flat(cancelledNotice("Mover", ["stunned", "restrained", "dead"])))
      .toBe("Sua ação **Mover** foi perdida porque você ficou atordoado, preso e morto.");
  });
  it("without blockedBy", () => {
    expect(flat(cancelledNotice("Atacar o Capanga"))).toBe("Sua ação **Atacar o Capanga** foi perdida.");
    expect(flat(cancelledNotice("Atacar o Capanga", []))).toBe("Sua ação **Atacar o Capanga** foi perdida.");
  });
});

describe("diffStatuses", () => {
  it("compares by id: new = gained, gone = lost, same id (edited) = nothing", () => {
    const a = mk({ id: "a", kind: "stunned", params: { points: 6 } });
    const aEdited = mk({ id: "a", kind: "stunned", params: { points: 3 }, alias: "x" });
    const b = mk({ id: "b", kind: "prone" });
    const c = mk({ id: "c", kind: "hidden" });
    expect(diffStatuses([a, b], [aEdited, c])).toEqual({ gained: [c], lost: [b] });
    expect(diffStatuses([a], [aEdited])).toEqual({ gained: [], lost: [] });
    expect(diffStatuses(undefined, [a])).toEqual({ gained: [a], lost: [] });
  });
});

describe("isOutOfAction and actionBlock", () => {
  it("first blocker by importance", () => {
    expect(isOutOfAction([])).toBeNull();
    expect(isOutOfAction([mk({ kind: "prone" }), mk({ kind: "paralyzed" })])).toBeNull();
    const stunned = mk({ kind: "stunned" });
    expect(isOutOfAction([mk({ kind: "prone" }), stunned])).toBe(stunned);
    const dead = mk({ kind: "dead" });
    expect(isOutOfAction([stunned, dead])).toBe(dead);
  });
  it("lock reasons", () => {
    expect(flat(lockReason(mk({ kind: "stunned" })))).toBe("Você está **atordoado** e não pode agir nem reagir enquanto durar.");
    expect(flat(lockReason(mk({ kind: "stupefied" })))).toBe("Você está **atônito** e não pode agir nem reagir enquanto durar.");
    expect(flat(lockReason(mk({ kind: "unconscious" })))).toBe("Você está **inconsciente** e não pode agir nem reagir enquanto durar.");
    expect(flat(lockReason(mk({ kind: "dead" })))).toBe("Você está **morto** e não pode agir nem reagir.");
  });
  it("partsText joins the parts as plain text, without the bold", () => {
    expect(partsText(lockReason(mk({ kind: "stunned" })))).toBe("Você está atordoado e não pode agir nem reagir enquanto durar.");
    expect(partsText(actionBlock([mk({ kind: "restrained" })]).move!)).toBe("Você está preso e não pode se deslocar.");
  });
  it("nothing blocked on an empty or harmless list", () => {
    const none = { locked: null, move: null, hold: { move: null, attack: null } };
    expect(actionBlock([])).toEqual(none);
    expect(actionBlock([mk({ kind: "prone" })])).toEqual(none);
  });
  it("restrained greys out only Mover and holds nothing", () => {
    const b = actionBlock([mk({ kind: "restrained" })]);
    expect(b.locked).toBeNull();
    expect(flat(b.move!)).toBe("Você está **preso** e não pode se deslocar.");
    expect(b.hold).toEqual({ move: null, attack: null });
  });
  it("paralyzed greys out nothing; it holds the send by domain", () => {
    const move = actionBlock([mk({ kind: "paralyzed", params: { domains: ["movement", "dodge"] } })]);
    expect(move.move).toBeNull();
    expect(flat(move.hold.move!)).toBe("Você está **paralisado** e não pode se mover.");
    expect(move.hold.attack).toBeNull();
    const attack = actionBlock([mk({ kind: "paralyzed", params: { domains: ["attack", "defense"] } })]);
    expect(attack.move).toBeNull();
    expect(flat(attack.hold.attack!)).toBe("Você está **paralisado** e não pode atacar.");
    expect(attack.hold.move).toBeNull();
    const both = actionBlock([mk({ kind: "paralyzed", params: { domains: ["attack", "movement"] } })]);
    expect(both.hold.move).not.toBeNull();
    expect(both.hold.attack).not.toBeNull();
    expect(actionBlock([mk({ kind: "paralyzed", params: { domains: ["defense", "dodge"] } })]))
      .toEqual({ locked: null, move: null, hold: { move: null, attack: null } });
  });
  it("restrained and paralyzed together: Mover greyed and the attack held", () => {
    const b = actionBlock([mk({ kind: "restrained" }), mk({ kind: "paralyzed", params: { domains: ["attack"] } })]);
    expect(b.move).not.toBeNull();
    expect(b.hold.attack).not.toBeNull();
    expect(b.hold.move).toBeNull();
  });
  it("locked comes with the effect that locks", () => {
    const stunned = mk({ kind: "stunned" });
    expect(actionBlock([stunned]).locked).toBe(stunned);
  });
});

describe("glowColor", () => {
  it("uses the main effect color", () => {
    expect(glowColor([mk({ kind: "prone" }), mk({ kind: "unconscious" })])).toBe(colors.statusEffectBody);
    expect(glowColor([mk({ kind: "weakened", aptitude: "spiritual" })])).toBe(colors.statusEffectWeakenedSpiritual);
    expect(glowColor([mk({ kind: "dead" })])).toBe(colors.statusEffectDead);
  });
});

describe("canActAgainFrom", () => {
  const stunned = mk({ kind: "stunned" });
  const prone = mk({ kind: "prone" });
  const unconscious = mk({ kind: "unconscious" });

  it("returns the removed blockers when the last one is gone", () => {
    expect(canActAgainFrom([stunned, prone], [prone])).toEqual([stunned]);
    expect(canActAgainFrom([stunned], [])).toEqual([stunned]);
  });
  it("returns all the blockers that left together, most important first", () => {
    expect(canActAgainFrom([unconscious, stunned, prone], [prone])).toEqual([stunned, unconscious]);
  });
  it("is null while another blocker remains", () => {
    expect(canActAgainFrom([stunned, unconscious], [unconscious])).toBeNull();
  });
  it("is null when there was no blocker before", () => {
    expect(canActAgainFrom([prone], [])).toBeNull();
    expect(canActAgainFrom(undefined, [])).toBeNull();
    expect(canActAgainFrom([], [])).toBeNull();
  });
  it("is null when the blocker only changed (same id)", () => {
    expect(canActAgainFrom([stunned], [{ ...stunned, params: { points: 3 } }])).toBeNull();
  });
});

it("keeps an undisclosed drain generic", () => {
  expect(text(mk({ kind: "bleeding" }))).toBe("Você está **sangrando**. Perde vida por segundo até ser socorrido.");
});
