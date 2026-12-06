import { describe, expect, it } from "vitest";
import type { Participant } from "../../../../types/match";
import type { BarsPayload } from "../../combat/combatMessages";
import { visibleRoster } from "../visibleRoster";

const part = (id: string): Participant =>
  ({ uuid: `p-${id}`, joinedAt: "", characterSheet: { uuid: id, nickName: id } }) as unknown as Participant;
const bars = (...ids: string[]): BarsPayload =>
  ({ seq: 1, prices: {}, provisionalPrices: {}, characters: ids.map((characterId) => ({ characterId })) }) as unknown as BarsPayload;

const all = [part("a"), part("b"), part("c"), part("d")];

describe("visibleRoster", () => {
  it("keeps own characters always", () => {
    expect(visibleRoster(all, new Set(["a"]), bars()).map((p) => p.characterSheet.uuid)).toEqual(["a"]);
  });
  it("includes others listed in bars.characters and drops the rest", () => {
    expect(visibleRoster(all, new Set(["a"]), bars("c")).map((p) => p.characterSheet.uuid)).toEqual(["a", "c"]);
  });
  it("only own while bars is null", () => {
    expect(visibleRoster(all, new Set(["b"]), null).map((p) => p.characterSheet.uuid)).toEqual(["b"]);
  });
  it("follows the participants order", () => {
    expect(visibleRoster(all, new Set(["d"]), bars("b", "a")).map((p) => p.characterSheet.uuid)).toEqual(["a", "b", "d"]);
  });
});
