import { describe, expect, it } from "vitest";
import type { StatusEffect } from "../../combat/combatMessages";
import type { Participant } from "../../../../types/match";
import { UNKNOWN_PLAYER_NAME, isStatusDimmed, playerNameFromParticipants, whoSeesLabel } from "../statusVisibility";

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

describe("isStatusDimmed", () => {
  it("only when public is false", () => {
    expect(isStatusDimmed(mk({ public: false }), true)).toBe(true);
    expect(isStatusDimmed(mk({ public: true }), true)).toBe(false);
    expect(isStatusDimmed(mk({}), true)).toBe(false);
  });
});

describe("playerNameFromParticipants", () => {
  const part = (uuid: string, nickName: string, playerUuid?: string) =>
    ({ uuid: `p-${uuid}`, characterSheet: { uuid, nickName, playerUuid } }) as unknown as Participant;
  const list = [part("n", "Chefe"), part("a", "Gon", "u1"), part("b", "Killua", "u2"), part("c", "Leorio", "u1")];

  it("uses the nickname of the player's first character, in participants order", () => {
    expect(playerNameFromParticipants(list, "u1")).toBe("Gon");
    expect(playerNameFromParticipants(list, "u2")).toBe("Killua");
  });
  it("falls back when the player has no character", () => {
    expect(playerNameFromParticipants(list, "u9")).toBe(UNKNOWN_PLAYER_NAME);
    expect(playerNameFromParticipants([], "u1")).toBe("um jogador");
  });
});
