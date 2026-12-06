import { describe, expect, it } from "vitest";
import type { StatusEffect } from "../../combat/combatMessages";
import { isDimmedForMaster, whoSeesLabel } from "../statusVisibility";

const mk = (e: Partial<StatusEffect>): StatusEffect => ({ id: "1", kind: "prone", params: {}, appliedAt: "", ...e });
const names = (id: string) => (id === "k" ? "Killua" : "um jogador");
const pc = { isNpc: false, ownerUserId: "o" };

describe("whoSeesLabel", () => {
  it("public", () => expect(whoSeesLabel(mk({ public: true }), pc, names)).toBe("público"));
  it("players with empty list", () => {
    expect(whoSeesLabel(mk({ visibility: { mode: "players" } }), pc, names)).toBe("só o mestre");
    expect(whoSeesLabel(mk({ visibility: { mode: "players", playerIds: [] } }), pc, names)).toBe("só o mestre");
  });
  it("players with ids", () => {
    expect(whoSeesLabel(mk({ visibility: { mode: "players", playerIds: ["o", "k"] } }), pc, names)).toBe("mestre, dono e Killua");
    expect(whoSeesLabel(mk({ visibility: { mode: "players", playerIds: ["k"] } }), pc, names)).toBe("mestre e Killua");
  });
  it("puts owner first regardless of order", () => {
    expect(whoSeesLabel(mk({ visibility: { mode: "players", playerIds: ["k", "o"] } }), pc, names)).toBe("mestre, dono e Killua");
  });
  it("NPC with players ids", () => {
    expect(whoSeesLabel(mk({ visibility: { mode: "players", playerIds: ["k"] } }), { isNpc: true }, names)).toBe("mestre e Killua");
  });
  it("default", () => {
    expect(whoSeesLabel(mk({ visibility: { mode: "default" }, public: false }), pc, names)).toBe("mestre e dono");
    expect(whoSeesLabel(mk({}), { isNpc: true }, names)).toBe("só o mestre");
  });
});

describe("isDimmedForMaster", () => {
  it("only when public is false", () => {
    expect(isDimmedForMaster(mk({ public: false }))).toBe(true);
    expect(isDimmedForMaster(mk({ public: true }))).toBe(false);
    expect(isDimmedForMaster(mk({}))).toBe(false);
  });
});
