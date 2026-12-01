import { describe, expect, it } from "vitest";
import {
  afterPick,
  CARD_MIN_VISIBLE,
  cardCover,
  compactVisible,
  initialVisible,
  isUserMove,
  nextHeight,
  shouldCollapse,
} from "../cardSheet";
import { headOverhang } from "../matchHeadGeometry";

const measures = { content: 300, stage: 740, windowHeight: 844 };
const untouched = { visible: 300, stage: 740, moved: false, beforePick: null };

describe("initialVisible", () => {
  it("follows a short content", () => {
    expect(initialVisible(measures)).toBe(300);
  });

  it("stops at 46% of the window", () => {
    expect(initialVisible({ ...measures, content: 900 })).toBe(388);
  });

  it("never opens under the collapse height nor over the stage", () => {
    expect(initialVisible({ ...measures, content: 40 })).toBe(CARD_MIN_VISIBLE);
    expect(initialVisible({ content: 900, stage: 200, windowHeight: 844 })).toBe(200);
  });
});

describe("compactVisible", () => {
  it("shrinks to 150 px, or a quarter of a short stage", () => {
    expect(compactVisible(388, 740)).toBe(150);
    expect(compactVisible(388, 500)).toBe(125);
  });

  it("never grows the card and never gets to the collapse height", () => {
    expect(compactVisible(120, 740)).toBe(120);
    expect(compactVisible(388, 300)).toBe(CARD_MIN_VISIBLE);
  });
});

describe("shouldCollapse", () => {
  it("collapses under 96 px, only by the person's hand", () => {
    expect(shouldCollapse({ visible: 95, interacted: true })).toBe(true);
    expect(shouldCollapse({ visible: 96, interacted: true })).toBe(false);
    expect(shouldCollapse({ visible: 0, interacted: false })).toBe(false);
  });
});

describe("isUserMove", () => {
  it("ignores the height the code itself set, rounding included", () => {
    expect(isUserMove(untouched, { top: 300, stage: 740 })).toBe(false);
    expect(isUserMove(untouched, { top: 300.6, stage: 740 })).toBe(false);
  });

  it("sees a scroll", () => {
    expect(isUserMove(untouched, { top: 330, stage: 740 })).toBe(true);
  });

  it("does not mistake the clamp of a resize for a scroll", () => {
    expect(isUserMove(untouched, { top: 200, stage: 200 })).toBe(false);
  });
});

describe("nextHeight", () => {
  it("keeps following the content while untouched", () => {
    expect(nextHeight(untouched, { ...measures, content: 360 })).toBe(360);
    expect(nextHeight(untouched, { ...measures, content: 250 })).toBe(250);
  });

  it("does not jump with new content once the person moved it", () => {
    const moved = { ...untouched, visible: 600, moved: true };
    expect(nextHeight(moved, { ...measures, content: 900 })).toBe(600);
  });

  it("fits a raised card in a smaller stage, keeping the height otherwise", () => {
    const moved = { ...untouched, visible: 600, moved: true };
    expect(nextHeight(moved, { ...measures, stage: 400 })).toBe(400);
    expect(nextHeight(moved, { ...measures, stage: 1000 })).toBe(600);
  });

  it("leaves alone a card scrolled past the top of the stage", () => {
    const past = { ...untouched, visible: 900, moved: true };
    expect(nextHeight(past, { ...measures, content: 1200 })).toBe(900);
  });

  it("stays compact during the pick, whatever the content", () => {
    const picking = { ...untouched, visible: 150, beforePick: 388 };
    expect(nextHeight(picking, { ...measures, content: 900 })).toBe(150);
    expect(nextHeight(picking, { ...measures, stage: 500 })).toBe(125);
  });
});

describe("afterPick", () => {
  it("goes back to the person's height, or to the initial one", () => {
    const picking = { ...untouched, visible: 150, beforePick: 600 };
    expect(afterPick({ ...picking, moved: true }, measures)).toBe(600);
    expect(afterPick(picking, { ...measures, content: 360 })).toBe(360);
  });

  it("keeps the height of who moved the card during the pick", () => {
    expect(afterPick({ ...untouched, visible: 200, moved: true, beforePick: null }, measures)).toBe(200);
  });
});

describe("cardCover", () => {
  it("is the visible height plus the circle, up to 60% of the stage", () => {
    expect(cardCover(300, 740, 350)).toBe(300 + headOverhang(350));
    expect(cardCover(700, 740, 350)).toBe(444 + headOverhang(350));
  });
});
