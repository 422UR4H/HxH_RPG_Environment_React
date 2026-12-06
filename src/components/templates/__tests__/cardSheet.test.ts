import { describe, expect, it } from "vitest";
import {
  afterPick,
  CARD_MIN_VISIBLE,
  cardCover,
  compactVisible,
  createWheelBurst,
  headTuck,
  cardLimits,
  coastFloor,
  coastLands,
  coastAction,
  closeSpeedAt,
  coastVelocity,
  flingDistance,
  glideAt,
  glideDuration,
  releaseVelocity,
  isUserMove,
  nearestScroll,
  nextHeight,
  sheetInitial,
  SHEET_TAIL,
  sheetMotionAt,
  SHEET_CLOSE_MS,
  SHEET_OPEN_MS,
  shouldCollapse,
  SHEET_CLOSE_EXIT_SPEED,
  SHEET_CLOSE_SNAP,
  SHEET_SNAP_MIN_SPEED,
  SHEET_GLIDE_MAX_MS,
  SHEET_SNAP_ABOVE,
  SHEET_SNAP_BELOW,
} from "../cardSheet";
import { CIRCLE_RISE, headCircleSize, headOverhang } from "../matchHeadGeometry";

const measures = { content: 300, fold: 300, stage: 740, windowHeight: 844 };
const limits = { stage: 740, initial: 300, max: 1200 };
const untouched = { visible: 300, stage: 740, moved: false, beforePick: null };

describe("cardLimits", () => {
  it("opens at the height of a short content and stops a little past its end", () => {
    expect(SHEET_TAIL).toBe(24);
    expect(cardLimits(measures)).toEqual({ stage: 740, initial: 300, max: 324 });
  });

  it("opens at most at 46% of the window and still reaches the end of a taller content", () => {
    expect(cardLimits({ ...measures, content: 900, fold: 900 })).toEqual({ stage: 740, initial: 388, max: 924 });
  });

  it("opens without what is below the fold, which only counts for the end", () => {
    expect(cardLimits({ ...measures, content: 700, fold: 300 })).toEqual({ stage: 740, initial: 300, max: 724 });
  });

  it("never opens under the collapse height nor over the stage, and never ends under the opening", () => {
    expect(cardLimits({ ...measures, content: 40, fold: 40 })).toMatchObject({
      initial: CARD_MIN_VISIBLE,
      max: CARD_MIN_VISIBLE,
    });
    expect(cardLimits({ content: 900, fold: 900, stage: 200, windowHeight: 844 }).initial).toBe(200);
  });
});

describe("sheetInitial", () => {
  const sheet = { content: 300, fold: 300, stage: 744, windowHeight: 844 };

  it("opens with the top at 20% of what is between the header and the bottom, whatever the content", () => {
    expect(cardLimits(sheet, sheetInitial)).toEqual({ stage: 744, initial: 584, max: 584 });
    expect(cardLimits({ ...sheet, content: 2000, fold: 2000 }, sheetInitial)).toEqual({
      stage: 744,
      initial: 584,
      max: 2024,
    });
  });
});

describe("coastFloor", () => {
  it("holds at the opening height the inertia of a gesture that began above it", () => {
    expect(coastFloor({ start: 2000, lifted: 1500, initial: 584 })).toBe(584);
    expect(coastFloor({ start: 2000, lifted: Infinity, initial: 584 })).toBe(584);
  });

  it("holds it where the finger left, when the finger itself went lower", () => {
    expect(coastFloor({ start: 2000, lifted: 300, initial: 584 })).toBe(300);
    expect(coastFloor({ start: 2000, lifted: 40, initial: 584 })).toBe(CARD_MIN_VISIBLE);
  });

  it("holds nothing while the finger is on the glass, nor for a gesture that began at or below it", () => {
    expect(coastFloor({ start: 2000, lifted: null, initial: 584 })).toBeNull();
    expect(coastFloor({ start: 584.5, lifted: 580, initial: 584 })).toBeNull();
    expect(coastFloor({ start: 300, lifted: 280, initial: 584 })).toBeNull();
  });
});

describe("coastLands", () => {
  it("lands when the next step would go past the floor, so the sheet never dips under it", () => {
    expect(coastLands({ visible: 700, previous: 760, floor: 584 })).toBe(false);
    expect(coastLands({ visible: 640, previous: 700, floor: 584 })).toBe(true);
    expect(coastLands({ visible: 500, previous: 700, floor: 584 })).toBe(true);
  });

  it("never lands what is going up or standing at the floor", () => {
    expect(coastLands({ visible: 700, previous: 600, floor: 584 })).toBe(false);
    expect(coastLands({ visible: 584, previous: 584, floor: 584 })).toBe(false);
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
  const at = { stage: 740, max: 1200 };

  it("ignores the height the code itself set, rounding included", () => {
    expect(isUserMove(untouched, { ...at, top: 300 })).toBe(false);
    expect(isUserMove(untouched, { ...at, top: 300.6 })).toBe(false);
  });

  it("sees a scroll", () => {
    expect(isUserMove(untouched, { ...at, top: 330 })).toBe(true);
  });

  it("does not mistake the clamp of a resize for a scroll", () => {
    expect(isUserMove(untouched, { ...at, top: 200, stage: 200 })).toBe(false);
  });

  it("does not mistake the clamp of a content that shrank for a scroll", () => {
    expect(isUserMove(untouched, { ...at, top: 224, max: 224 })).toBe(false);
    expect(isUserMove(untouched, { ...at, top: 180, max: 224 })).toBe(true);
    expect(isUserMove({ ...untouched, visible: 224 }, { ...at, top: 250, max: 224 })).toBe(false);
  });
});

describe("nextHeight", () => {
  it("keeps following the content while untouched", () => {
    expect(nextHeight(untouched, { ...limits, initial: 360 })).toBe(360);
    expect(nextHeight(untouched, { ...limits, initial: 250 })).toBe(250);
  });

  it("does not jump with new content once the person moved it", () => {
    const moved = { ...untouched, visible: 600, moved: true };
    expect(nextHeight(moved, { ...limits, initial: 388 })).toBe(600);
  });

  it("goes down to the end of a content that shrank, and only then", () => {
    const moved = { ...untouched, visible: 600, moved: true };
    expect(nextHeight(moved, { ...limits, max: 324 })).toBe(324);
    expect(nextHeight(moved, { ...limits, max: 601 })).toBe(600);
  });

  it("fits a raised card in a smaller stage, keeping the height otherwise", () => {
    const moved = { ...untouched, visible: 600, moved: true };
    expect(nextHeight(moved, { ...limits, stage: 400 })).toBe(400);
    expect(nextHeight(moved, { ...limits, stage: 1000 })).toBe(600);
  });

  it("leaves alone a card scrolled past the top of the stage, up to the end of the content", () => {
    const past = { ...untouched, visible: 900, moved: true };
    expect(nextHeight(past, limits)).toBe(900);
    expect(nextHeight(past, { ...limits, max: 824 })).toBe(824);
  });

  it("stays compact during the pick, whatever the content", () => {
    const picking = { ...untouched, visible: 150, beforePick: 388 };
    expect(nextHeight(picking, limits)).toBe(150);
    expect(nextHeight(picking, { ...limits, stage: 500 })).toBe(125);
    expect(nextHeight(picking, { ...limits, max: 110 })).toBe(110);
  });
});

describe("afterPick", () => {
  const picking = { ...untouched, visible: 150, beforePick: 600 };

  it("goes back to the person's height, or to the initial one", () => {
    expect(afterPick({ ...picking, moved: true }, limits)).toBe(600);
    expect(afterPick(picking, { ...limits, initial: 360 })).toBe(360);
  });

  it("goes back no further than the end of the content", () => {
    expect(afterPick({ ...picking, moved: true }, { ...limits, max: 324 })).toBe(324);
  });

  it("keeps the height of who moved the card during the pick", () => {
    expect(afterPick({ ...untouched, visible: 200, moved: true, beforePick: null }, limits)).toBe(200);
  });
});

describe("cardCover", () => {
  it("is the visible height plus the circle, up to 60% of the stage", () => {
    expect(cardCover(300, 740, 350)).toBe(300 + headOverhang(350));
    expect(cardCover(700, 740, 350)).toBe(444 + headOverhang(350));
  });
});

describe("headTuck", () => {
  const size = headCircleSize(350);
  const rise = size * CIRCLE_RISE;

  it("starts only when the circle reaches the header", () => {
    expect(headTuck(740 - rise, limits, 350)).toBe(0);
    expect(headTuck(740 - rise + 10, limits, 350)).toBeGreaterThan(0);
  });

  it("hides the whole circle, shadow included, with the card on the top of the stage", () => {
    expect(headTuck(740, limits, 350)).toBeGreaterThanOrEqual(size - rise + size * 0.1);
    expect(headTuck(900, limits, 350)).toBe(headTuck(740, limits, 350));
  });

  it("leaves the circle alone when the card ends before the header", () => {
    expect(headTuck(720, { ...limits, max: 720 }, 350)).toBe(0);
  });
});

describe("nearestScroll", () => {
  const view = { top: 388, height: 800, paddingBottom: 86 };

  it("stays when the element is in sight", () => {
    expect(nearestScroll(view, { top: 400, bottom: 440 })).toBe(388);
  });

  it("goes only as far as the element, above the footer", () => {
    expect(nearestScroll(view, { top: 1200, bottom: 1240 })).toBe(1240 - 714);
    expect(nearestScroll(view, { top: 300, bottom: 340 })).toBe(300);
  });

  it("shows the start of an element taller than what is in sight", () => {
    expect(nearestScroll(view, { top: 900, bottom: 1900 })).toBe(900);
  });
});

describe("createWheelBurst", () => {
  it("belongs to the card while the turns are close together", () => {
    const burst = createWheelBurst();
    expect(burst.follows(0, 50)).toBe(false);
    burst.onCard(1000, 50);
    expect(burst.follows(1200, 50)).toBe(true);
    expect(burst.follows(1440, 50)).toBe(true);
    expect(burst.follows(1700, 50)).toBe(false);
  });

  it("follows the inertia of a trackpad while it slows down", () => {
    const burst = createWheelBurst();
    burst.onCard(1000, -60);
    let delta = -60;
    for (let t = 1100; t <= 2400; t += 100) {
      expect(burst.follows(t, delta)).toBe(true);
      delta += 4;
    }
  });

  it("ends when the wheel speeds up again after the first moments: it is a new gesture", () => {
    const burst = createWheelBurst();
    burst.onCard(1000, -20);
    expect(burst.follows(1100, -40)).toBe(true);
    for (let t = 1200; t <= 1900; t += 100) expect(burst.follows(t, -10)).toBe(true);
    expect(burst.follows(2000, 30)).toBe(false);
    expect(burst.follows(2050, 5)).toBe(false);
  });

  it("ends after 2 s even without a pause", () => {
    const burst = createWheelBurst();
    burst.onCard(1000, 50);
    for (let t = 1100; t <= 3000; t += 100) expect(burst.follows(t, 50)).toBe(true);
    expect(burst.follows(3100, 50)).toBe(false);
    expect(burst.follows(3150, 50)).toBe(false);
  });
});

describe("sheetMotionAt", () => {
  it("open motion starts at 0, ends at the target and decelerates", () => {
    expect(sheetMotionAt(0, 400, 0, "open")).toBe(0);
    expect(sheetMotionAt(0, 400, SHEET_OPEN_MS, "open")).toBe(400);
    expect(sheetMotionAt(0, 400, SHEET_OPEN_MS / 2, "open")).toBeGreaterThan(300);
  });

  it("close motion accelerates down to 0", () => {
    expect(sheetMotionAt(300, 0, 0, "close")).toBe(300);
    expect(sheetMotionAt(300, 0, SHEET_CLOSE_MS, "close")).toBe(0);
    expect(sheetMotionAt(300, 0, SHEET_CLOSE_MS / 2, "close")).toBeGreaterThan(150);
  });

  it("motion past the duration holds the target", () => {
    expect(sheetMotionAt(0, 400, 9999, "open")).toBe(400);
  });
  it("decelerates a close that continues the gesture, and does not hold the card at the start", () => {
    // Ease-in solta devagar (o começo mal sai do lugar); a continuação já desce logo.
    expect(sheetMotionAt(300, 0, SHEET_CLOSE_MS / 5, "close")).toBeGreaterThan(290);
    expect(sheetMotionAt(300, 0, SHEET_CLOSE_MS / 5, "close", true)).toBeLessThan(160);
    expect(sheetMotionAt(300, 0, 0, "close", true)).toBe(300);
    expect(sheetMotionAt(300, 0, SHEET_CLOSE_MS, "close", true)).toBe(0);
    let last = 300;
    for (let ms = 16; ms < SHEET_CLOSE_MS; ms += 16) {
      const v = sheetMotionAt(300, 0, ms, "close", true);
      expect(v).toBeLessThan(last);
      last = v;
    }
  });
});

describe("flingDistance", () => {
  it("follows the inertia curve of Chrome (ui::FlingCurve)", () => {
    expect(flingDistance(0)).toBe(0);
    // Medido no Chrome headless: 1 px/ms anda ~180 px depois de soltar.
    expect(flingDistance(1)).toBeGreaterThan(170);
    expect(flingDistance(1)).toBeLessThan(190);
    expect(flingDistance(2)).toBeGreaterThan(flingDistance(1) * 2);
  });

  it("does not care about the direction", () => {
    expect(flingDistance(-1)).toBe(flingDistance(1));
  });
});

describe("releaseVelocity", () => {
  it("is the speed of the last 100 ms of the finger, positive when it goes down", () => {
    const samples = [
      { t: 0, y: 0 },
      { t: 100, y: 10 },
      { t: 150, y: 60 },
      { t: 200, y: 110 },
    ];
    expect(releaseVelocity(samples, 210)).toBe(1);
    expect(releaseVelocity(samples.map((p) => ({ t: p.t, y: -p.y })), 210)).toBe(-1);
  });

  it("is zero when the finger stopped before lifting or never moved", () => {
    expect(releaseVelocity([{ t: 0, y: 0 }, { t: 16, y: 20 }], 80)).toBe(0);
    expect(releaseVelocity([{ t: 0, y: 0 }], 10)).toBe(0);
    expect(releaseVelocity([], 10)).toBe(0);
  });
});

describe("coastVelocity", () => {
  it("is the speed of the last frames of the inertia, positive going down", () => {
    // O salto do primeiro quadro (o dedo ainda chegando) fica fora da janela.
    const frames = [
      { t: 0, top: 950 },
      { t: 16, top: 884 },
      { t: 32, top: 868 },
      { t: 48, top: 852 },
    ];
    expect(coastVelocity(frames)).toBe(1);
  });

  it("spans at least the last two frames, however far apart", () => {
    expect(coastVelocity([{ t: 0, top: 900 }, { t: 100, top: 850 }])).toBe(0.5);
  });

  it("is unknown with fewer than two frames", () => {
    expect(coastVelocity([{ t: 0, top: 900 }])).toBeNull();
    expect(coastVelocity([])).toBeNull();
  });
});

describe("coastAction", () => {
  // A inércia solta, vista a cada quadro: onde a ficha está agora e a que velocidade desce (px/ms).
  const coast = { start: 1500, initial: 584 };

  it("names the bands the owner tunes: a magnet around the opening height and one that closes", () => {
    expect(SHEET_SNAP_ABOVE).toBe(80);
    expect(SHEET_SNAP_BELOW).toBe(60);
    expect(SHEET_CLOSE_SNAP).toBe(160);
    expect(SHEET_CLOSE_SNAP).toBeGreaterThanOrEqual(CARD_MIN_VISIBLE);
  });

  it("leaves the inertia to the browser until the sheet enters the magnet band", () => {
    // Pararia na inicial, mas ainda está acima da faixa: nada a fazer por enquanto.
    expect(coastAction({ ...coast, top: 700, velocity: 0.6 })).toBe("native");
  });

  it("ends on the opening height an inertia that would stop a little above it", () => {
    // 0,1 px/ms anda ~6 px: pararia em ~644.
    expect(coastAction({ ...coast, top: 650, velocity: 0.1 })).toBe("settle");
  });

  it("leaves where it is a sheet released without motion a little above the opening height (a tap is not a fling)", () => {
    expect(SHEET_SNAP_MIN_SPEED).toBe(0.05);
    expect(coastAction({ ...coast, top: 620, velocity: 0 })).toBe("native");
    expect(coastAction({ ...coast, top: 634, velocity: 0.04 })).toBe("native");
    expect(coastAction({ ...coast, top: 634, velocity: 0.05 })).toBe("settle");
  });

  it("stops on the opening height an inertia that would pass it by a little", () => {
    // 0,7 px/ms anda ~114 px: pararia ~48 px abaixo da inicial.
    expect(coastAction({ ...coast, top: 650, velocity: 0.7 })).toBe("settle");
  });

  it("lets a fling that would go well past the opening height stop wherever it stops", () => {
    // 1 px/ms anda ~180 px: pararia ~110 px abaixo, longe da faixa.
    expect(coastAction({ ...coast, top: 650, velocity: 1 })).toBe("native");
  });

  it("does not brake harder than the inertia would: too close to the line for what is left, it lets it go", () => {
    // 0,4 px/ms anda ~52 px: passaria ~36 px, mais do que os 16 px que faltam até a linha.
    expect(coastAction({ ...coast, top: 600, velocity: 0.4 })).toBe("native");
  });

  it("never pulls up what is already under the opening height, nor rules a gesture that began at or below it", () => {
    expect(coastAction({ ...coast, top: 583.5, velocity: 0 })).toBe("native");
    expect(coastAction({ ...coast, top: 560, velocity: 0.1 })).toBe("native");
    expect(coastAction({ start: 585, initial: 584, top: 584, velocity: 0 })).toBe("native");
  });

  it("closes a sheet under the closing magnet only while it goes down, or released there by a finger coming down", () => {
    // `going`: o último movimento visto (do dedo, no soltar; da ficha, num quadro da inércia).
    expect(coastAction({ start: 300, initial: 584, top: 150, velocity: 2 })).toBe("close");
    expect(coastAction({ ...coast, top: 159, velocity: 0.01 })).toBe("close");
    expect(coastAction({ ...coast, top: 159, velocity: 0, going: "down" })).toBe("close");
    // Parada abaixo dele num quadro sem movimento, ou solta por um dedo que a subia de volta: fica.
    expect(coastAction({ ...coast, top: 159, velocity: 0 })).toBe("native");
    expect(coastAction({ ...coast, top: 150, velocity: 0, going: "up" })).toBe("native");
    expect(coastAction({ ...coast, top: 160, velocity: 0.5 })).toBe("native");
  });

  it("never closes by a prediction: an inertia that would stop under the magnet goes on natively until it crosses it", () => {
    // 0,6 px/ms de 170 pararia em ~78, 3 px/ms de 241 muito abaixo: segue nativa até passar de 160 de verdade.
    expect(coastAction({ ...coast, top: 170, velocity: 0.6 })).toBe("native");
    expect(coastAction({ ...coast, top: 241, velocity: 3 })).toBe("native");
    expect(coastAction({ ...coast, top: 500, velocity: 2 })).toBe("native");
  });

  it("does not rule an inertia going up", () => {
    expect(coastAction({ ...coast, top: 620, velocity: -0.5 })).toBe("native");
    expect(coastAction({ ...coast, top: 150, velocity: -0.5 })).toBe("native");
  });
});

describe("glideAt", () => {
  it("starts at the given speed, never passes the target and ends exactly on it", () => {
    const duration = glideDuration(400, 2);
    expect(duration).toBe(400);
    expect(glideAt(1000, 600, 0, 2, duration)).toBe(1000);
    // O primeiro quadro anda o que o dedo andava.
    expect(1000 - glideAt(1000, 600, 16, 2, duration)).toBeGreaterThan(30);
    expect(1000 - glideAt(1000, 600, 16, 2, duration)).toBeLessThan(32);
    let last = 1000;
    for (let ms = 16; ms < duration; ms += 16) {
      const v = glideAt(1000, 600, ms, 2, duration);
      expect(v).toBeLessThan(last);
      expect(v).toBeGreaterThanOrEqual(600);
      last = v;
    }
    expect(glideAt(1000, 600, duration, 2, duration)).toBe(600);
    expect(glideAt(1000, 600, duration * 2, 2, duration)).toBe(600);
  });

  it("decelerates to a stop when the duration is the glide one", () => {
    const duration = glideDuration(400, 2);
    const step = (ms: number) => glideAt(1000, 600, ms, 2, duration) - glideAt(1000, 600, ms + 16, 2, duration);
    expect(step(0)).toBeGreaterThan(step(200));
    expect(step(200)).toBeGreaterThan(step(380));
  });
});

describe("glideDuration", () => {
  it("brakes evenly from the speed it had to a stop at the target", () => {
    expect(glideDuration(80, 0.8)).toBe(200);
  });

  it("takes at most the longest glide, from a slow speed or from rest", () => {
    expect(SHEET_GLIDE_MAX_MS).toBe(450);
    expect(glideDuration(80, 0.1)).toBe(SHEET_GLIDE_MAX_MS);
    expect(glideDuration(80, 0)).toBe(SHEET_GLIDE_MAX_MS);
  });
});

describe("sheetMotionAt with the speed of the gesture", () => {
  it("names the speed at which a close always leaves the screen", () => {
    expect(SHEET_CLOSE_EXIT_SPEED).toBe(1);
  });

  it("continues a slow close at the speed it had and speeds up evenly, never crawling at the end", () => {
    // 0,1 px/ms a 90 px do fim: parte do passo do gesto e chega a 1 px/ms, em ~164 ms.
    const at = (ms: number) => sheetMotionAt(90, 0, ms, "close", true, 0.1);
    expect(90 - at(16)).toBeGreaterThan(1.5);
    expect(90 - at(16)).toBeLessThan(4);
    expect(at(160)).toBeGreaterThan(0);
    expect(at(165)).toBe(0);
    let last = 90;
    let step = 0;
    for (let ms = 16; ms < 165; ms += 16) {
      const v = at(ms);
      // Cada quadro anda mais que o anterior: nenhum rabo parado antes de sumir.
      expect(last - v).toBeGreaterThan(step);
      step = last - v;
      last = v;
    }
  });

  it("tells the speed of a close along the way, from the gesture's to the exit one", () => {
    // 0 px/ms a 90 px do fim: acelera por igual até 1 px/ms, em 180 ms.
    expect(closeSpeedAt(90, 0, 0, 0)).toBe(0);
    expect(closeSpeedAt(90, 0, 90, 0)).toBeCloseTo(0.5);
    expect(closeSpeedAt(90, 0, 500, 0)).toBe(1);
    expect(closeSpeedAt(150, 0, 0, 3)).toBe(3);
  });

  it("brakes a fast close like the inertia, but leaves the screen still moving", () => {
    // 3 px/ms a 150 px do fim: freia por igual até 70% da velocidade (2,1 px/ms) e some em ~59 ms.
    const at = (ms: number) => sheetMotionAt(150, 0, ms, "close", true, 3);
    const first = 150 - at(16);
    expect(first).toBeGreaterThan(40);
    expect(first).toBeLessThanOrEqual(48);
    expect(at(58)).toBeGreaterThan(0);
    expect(at(59)).toBe(0);
    // O último quadro ainda anda mais de 2 px/ms.
    expect(at(57) - at(58)).toBeGreaterThan(2);
  });
});
