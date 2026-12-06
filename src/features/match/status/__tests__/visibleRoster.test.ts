import { describe, expect, it } from "vitest";
import type { Participant } from "../../../../types/match";
import { visibleRoster } from "../visibleRoster";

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
});
