import { describe, expect, it } from "vitest";
import { pieceVitals } from "../useFocusVitals";
import type { Participant } from "../../../../types/match";

const participant = (priv?: object) =>
  ({ uuid: "x", joinedAt: "", characterSheet: { uuid: "c1", private: priv } }) as unknown as Participant;

describe("pieceVitals", () => {
  it("prefers the live HP over the private sheet", () => {
    const v = pieceVitals("c1", [participant({ health: { current: 9, max: 10 }, stamina: { current: 3, max: 5 } })], {
      c1: { hp: { current: 4, max: 10 } },
    });
    expect(v).toEqual({ hp: { current: 4, max: 10 }, sp: { current: 3, max: 5 } });
  });

  it("keeps the live stamina and aura over stale REST values", () => {
    const live = { sp: { current: 1, max: 4 }, aura: { current: 0, max: 9 } };
    expect(pieceVitals("c1", [participant({ stamina: { current: 4, max: 4 } })], { c1: live })).toEqual(live);
  });

  it("omits the legacy 0/0 aura from the piece and its popover", () => {
    const hp = { current: 18, max: 24 };
    const sp = { current: 0, max: 8 };
    const aura = { min: 0, current: 0, max: 0 };
    expect(pieceVitals("c1", [], { c1: { hp, sp, aura } })).toEqual({ hp, sp });
    expect(pieceVitals("c1", [], { c1: { aura } })).toEqual({});
  });

  it("falls back to the private health", () => {
    expect(pieceVitals("c1", [participant({ health: { current: 9, max: 10 } })], {})).toEqual({
      hp: { current: 9, max: 10 },
    });
  });

  it("is empty without private data nor live HP", () => {
    expect(pieceVitals("c1", [participant()], {})).toEqual({});
    expect(pieceVitals("zz", [], {})).toEqual({});
  });
});
