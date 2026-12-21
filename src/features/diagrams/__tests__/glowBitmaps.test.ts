import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { encodeBmp, makeGlowImages, type LayerPlan } from "../glowBitmaps";

describe("encodeBmp", () => {
  it("writes a top-down 32-bit BMP with alpha, pixels as BGRA", () => {
    // 2×1: vermelho meio transparente, azul opaco
    const data = new Uint8ClampedArray([255, 0, 0, 128, 0, 0, 255, 255]);
    const view = new DataView(encodeBmp({ width: 2, height: 1, data }));
    expect(String.fromCharCode(view.getUint8(0), view.getUint8(1))).toBe("BM");
    expect(view.getUint32(2, true)).toBe(view.byteLength);
    const offset = view.getUint32(10, true);
    expect(view.getInt32(18, true)).toBe(2);
    expect(view.getInt32(22, true)).toBe(-1); // de cima para baixo
    expect(view.getUint16(28, true)).toBe(32);
    expect(view.getUint32(30, true)).toBe(3); // BI_BITFIELDS: o canal alfa vale
    expect(view.getUint32(66, true)).toBe(0xff000000);
    expect(Array.from(new Uint8Array(view.buffer, offset))).toEqual([0, 0, 255, 128, 255, 0, 0, 255]);
  });
});

// jsdom não tem canvas nem decodifica imagens: um contexto 2D falso basta para seguir o fluxo.
function fakeCanvasEnvironment() {
  const context = {
    globalCompositeOperation: "",
    fillStyle: "",
    drawImage: vi.fn(),
    fillRect: vi.fn(),
    beginPath: vi.fn(),
    arc: vi.fn(),
    fill: vi.fn(),
    createRadialGradient: () => ({ addColorStop: vi.fn() }),
    getImageData: (_x: number, _y: number, width: number, height: number) => ({
      width,
      height,
      data: new Uint8ClampedArray(width * height * 4),
    }),
  };
  const create = document.createElement.bind(document);
  vi.spyOn(document, "createElement").mockImplementation((tag: string) =>
    tag === "canvas" ? ({ width: 0, height: 0, getContext: () => context } as unknown as HTMLCanvasElement) : create(tag),
  );
  vi.stubGlobal(
    "Image",
    class {
      src = "";
      decode() {
        return Promise.resolve();
      }
    },
  );
  const created: string[] = [];
  const revoked = new Set<string>();
  vi.stubGlobal("URL", {
    createObjectURL: () => {
      created.push(`blob:${created.length}`);
      return created[created.length - 1];
    },
    revokeObjectURL: (url: string) => revoked.add(url),
  });
  return { created, revoked };
}

const box = { x: 0, y: 0, w: 100, h: 100 };
const spot = { cx: 50, cy: 50, radius: 10, sigma: 5 };
const plan: LayerPlan[] = [0, 1].map(() => ({
  box,
  blur: 5,
  parts: [{ box, hide: [spot] }, { box: { x: 30, y: 30, w: 40, h: 40 }, show: spot, hide: [] }],
}));

describe("makeGlowImages", () => {
  let env: ReturnType<typeof fakeCanvasEnvironment>;
  beforeEach(() => {
    env = fakeCanvasEnvironment();
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("returns one image per part and keeps them all", async () => {
    const made = await makeGlowImages(plan, ["", ""], "", 1, () => false);
    expect(made?.map((layer) => layer.length)).toEqual([2, 2]);
    expect(env.created).toHaveLength(4);
    expect(env.revoked.size).toBe(0);
  });

  it.each([1, 2, 3, 4])("revokes everything it created when cancelled after %i images", async (after) => {
    const made = await makeGlowImages(plan, ["", ""], "", 1, () => env.created.length >= after);
    expect(made).toBeUndefined();
    expect(env.created.length).toBeGreaterThan(0);
    expect([...env.revoked].sort()).toEqual([...env.created].sort());
  });

  it("does not draw another part if cancelled during a yield", async () => {
    let cancelled = false;
    const made = await makeGlowImages(plan, ["", ""], "", 1, () => cancelled, async () => {
      if (env.created.length === 1) cancelled = true;
    });
    expect(made).toBeUndefined();
    expect(env.created).toHaveLength(1);
    expect([...env.revoked]).toEqual(env.created);
  });

  it.each([
    ["idle before a part", 1],
    ["idle before a layer", 2],
    ["final decode", 4],
  ] as const)("never waits for visibility after cancellation during %s", async (phase, count) => {
    let cancelled = false;
    vi.stubGlobal("requestIdleCallback", (resume: () => void) => {
      if (env.created.length === count && phase !== "final decode") cancelled = true;
      resume();
    });
    vi.spyOn(Image.prototype, "decode").mockImplementation(async () => {
      if (env.created.length === count && phase === "final decode") cancelled = true;
    });
    let waitedAfterCancel = false;
    const made = await makeGlowImages(plan, ["", ""], "", 1, () => cancelled, async () => {
      if (cancelled) waitedAfterCancel = true;
    });
    expect(waitedAfterCancel).toBe(false);
    expect(made).toBeUndefined();
    expect(env.created).toHaveLength(count);
    expect([...env.revoked]).toEqual(env.created);
  });

  it("decodes the parts as they are created and yields with a deadline", async () => {
    const idle = vi.fn((resume: () => void) => setTimeout(resume, 0));
    vi.stubGlobal("requestIdleCallback", idle);
    const decodedAt: number[] = [];
    vi.spyOn(Image.prototype, "decode").mockImplementation(async () => { decodedAt.push(env.created.length); });
    await makeGlowImages(plan, ["", ""], "", 1, () => false);
    expect(idle).toHaveBeenCalledWith(expect.any(Function), { timeout: expect.any(Number) });
    expect(decodedAt).toEqual([0, 1, 2, 2, 3, 4]);
  });

  it("draws the wide layers with fewer pixels than the screen", async () => {
    const wide: LayerPlan[] = [{ box, blur: 40, parts: [{ box, hide: [] }] }];
    const sharp: LayerPlan[] = [{ box, blur: 1, parts: [{ box, hide: [] }] }];
    const sizes: number[] = [];
    const spy = vi.mocked(document.createElement);
    for (const layers of [wide, sharp]) {
      spy.mockClear();
      await makeGlowImages(layers, [""], "", 2, () => false);
      const canvas = spy.mock.results.find((r) => (r.value as HTMLCanvasElement).width > 0)?.value as HTMLCanvasElement;
      sizes.push(canvas.width);
    }
    // 100 unidades a 2 px/unidade = 200 px; com σ 40, no máximo 4 px por σ (10 px no total)
    expect(sizes).toEqual([10, 200]);
  });
});
