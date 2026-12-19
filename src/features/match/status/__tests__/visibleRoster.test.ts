import { describe, expect, it } from "vitest";
import type { Participant } from "../../../../types/match";
import type { NpcCard } from "../../combat/combatMessages";
import { npcCardParticipant, visibleRoster } from "../visibleRoster";

const part = (id: string): Participant =>
  ({ uuid: `p-${id}`, joinedAt: "", characterSheet: { uuid: id, nickName: id } }) as unknown as Participant;

const all = [part("a"), part("b"), part("c"), part("d")];

describe("visibleRoster", () => {
  it("keeps only the seen characters", () => {
    expect(visibleRoster(all, new Set(["a", "c"])).map((p) => p.characterSheet.uuid)).toEqual(["a", "c"]);
  });
  it("is empty when nothing is seen", () => {
    expect(visibleRoster(all, new Set())).toEqual([]);
  });
  it("follows the participants order, not the set order", () => {
    expect(visibleRoster(all, new Set(["d", "b", "a"])).map((p) => p.characterSheet.uuid)).toEqual(["a", "b", "d"]);
  });

  describe("with npc cards", () => {
    const card = (characterId: string, nickName: string, avatarUrl?: string): NpcCard => ({
      characterId, nickName, masterUuid: "mu", ...(avatarUrl ? { avatarUrl } : {}),
    });
    const cards = new Map([["n1", card("n1", "Uvogin", "https://x/a.png")]]);

    it("adds the seen ids that are not participants, after the participants, with the card name and face", () => {
      const list = visibleRoster(all, new Set(["n1", "b"]), cards);
      expect(list.map((p) => p.characterSheet.uuid)).toEqual(["b", "n1"]);
      expect(list[1].characterSheet).toMatchObject({ uuid: "n1", nickName: "Uvogin", avatarUrl: "https://x/a.png" });
      expect(list[1].characterSheet.playerUuid).toBeUndefined();
    });
    it("lists a seen id without a card as Desconhecido with no avatar", () => {
      const [npc] = visibleRoster([], new Set(["n9"]), cards);
      expect(npc.characterSheet).toMatchObject({ uuid: "n9", nickName: "Desconhecido" });
      expect(npc.characterSheet.avatarUrl).toBeUndefined();
    });
    it("does not duplicate a seen id that is already a participant, even if a card exists for it", () => {
      const both = new Map([["a", card("a", "Outro")]]);
      const list = visibleRoster(all, new Set(["a"]), both);
      expect(list).toHaveLength(1);
      expect(list[0].characterSheet.nickName).toBe("a");
    });
    it("without the cards argument keeps the old behaviour (no extra rows)", () => {
      expect(visibleRoster(all, new Set(["n1", "b"])).map((p) => p.characterSheet.uuid)).toEqual(["b"]);
    });
  });
});

describe("npcCardParticipant", () => {
  it("builds a participant with a stable key and no player owner", () => {
    const p = npcCardParticipant("n1", { characterId: "n1", nickName: "Uvogin", masterUuid: "mu" });
    expect(p.uuid).toBe("npc-card-n1");
    expect(p.characterSheet).toMatchObject({ uuid: "n1", nickName: "Uvogin", masterUuid: "mu" });
    expect(p.characterSheet.playerUuid).toBeUndefined();
  });
});
