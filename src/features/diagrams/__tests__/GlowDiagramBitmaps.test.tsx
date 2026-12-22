import { act, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import GlowDiagram from "../GlowDiagram";
import { PHYSICAL_GEOMETRY } from "../geometry";
import { makeGlowImages, type GlowImages, type LayerPlan } from "../glowBitmaps";
import { SWELL_DURATION_MS, SWELL_INTERVAL_MS } from "../glowLayers";
import { parsePaintSpec } from "../paint";

// jsdom não desenha em canvas: o gerador de bitmaps é trocado por um que devolve URLs falsas, e o
// teste confere o que o componente faz com elas.
vi.mock("../glowBitmaps", () => ({ makeGlowImages: vi.fn() }));
const make = vi.mocked(makeGlowImages);

const fakeImages = (plan: LayerPlan[], tag: string): GlowImages =>
  plan.map((layer, li) => layer.parts.map((part, pi) => ({ url: `blob:${tag}-${li}-${pi}`, box: part.box })));

// os bitmaps só saem com o desenho parado um tempo
const settle = () => act(async () => void (await vi.advanceTimersByTimeAsync(1500)));

const parts = (container: HTMLElement) => Array.from(container.querySelectorAll(".part"));

describe("GlowDiagram bitmaps", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    // tamanho na tela, para o componente saber em quantos pixels desenhar
    vi.stubGlobal(
      "ResizeObserver",
      class {
        private readonly callback: ResizeObserverCallback;
        constructor(callback: ResizeObserverCallback) {
          this.callback = callback;
        }
        observe(target: Element) {
          this.callback([{ target, contentRect: { width: 300, height: 300 } } as ResizeObserverEntry], this as never);
        }
        unobserve() {}
        disconnect() {}
      },
    );
    make.mockImplementation(async (plan) => fakeImages(plan, "a"));
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    make.mockReset();
  });

  it("plans one part per bead plus the rest in every layer, from the drawing in the page", async () => {
    render(<GlowDiagram geometry={PHYSICAL_GEOMETRY} color="physical" />);
    await settle();
    expect(make).toHaveBeenCalledTimes(1);
    const [plan, markup, defs, unitPx] = make.mock.calls[0];
    expect(plan).toHaveLength(4);
    plan.forEach((layer) => {
      expect(layer.parts).toHaveLength(PHYSICAL_GEOMETRY.nodes.length + 1);
      // o resto mostra tudo e esconde cada bolinha; cada bolinha mostra o seu disco
      expect(layer.parts[0].show).toBeUndefined();
      expect(layer.parts[0].hide).toHaveLength(PHYSICAL_GEOMETRY.nodes.length);
      layer.parts.slice(1).forEach((part) => expect(part.show).toBeDefined());
    });
    expect(markup).toHaveLength(4);
    markup.forEach((m) => expect(m).toContain("<circle"));
    expect(defs).toContain("Gradient");
    expect(unitPx).toBeGreaterThan(0);
  });

  it("swaps every part for its bitmap, with no blur or mask left in the glow", async () => {
    const { container } = render(<GlowDiagram geometry={PHYSICAL_GEOMETRY} color="physical" />);
    await settle();
    const after = parts(container);
    expect(after).toHaveLength(4 * (PHYSICAL_GEOMETRY.nodes.length + 1));
    // cada pedaço mostra o seu bitmap no fundo, sem <svg> dentro
    after.forEach((part) => {
      expect((part as HTMLElement).style.backgroundImage).toMatch(/^url\("?blob:a-/);
      expect(part.children).toHaveLength(0);
    });
    container.querySelectorAll<HTMLElement>(".glow .bead").forEach((bead) => {
      expect(bead.style.transformOrigin).toMatch(/%/);
      expect(bead.style.getPropertyValue("--bdur")).not.toBe("");
    });
    expect(container.querySelector(".glow [filter], .glow mask")).toBeNull();
    // as bolinhas continuam respirando nos seus pedaços
    expect(container.querySelectorAll(".glow .bead")).toHaveLength(4 * PHYSICAL_GEOMETRY.nodes.length);
  });

  it("keeps every bead element (and its swell) through the swap, so the breathing does not restart", async () => {
    let resolve: () => void = () => {};
    make.mockImplementation((plan) => new Promise((r) => (resolve = () => r(fakeImages(plan, "a")))));
    const { container } = render(<GlowDiagram geometry={PHYSICAL_GEOMETRY} color="physical" />);
    // os pedaços das bolinhas entram (vazios, com a luz vetorial à vista) quando a geração começa,
    // com o mesmo ritmo das bolinhas da luz vetorial
    await settle();
    const before = Array.from(container.querySelectorAll<HTMLElement>(".glow .part.bead"));
    expect(before).toHaveLength(4 * PHYSICAL_GEOMETRY.nodes.length);
    expect(container.querySelector(".glow [data-image]")).toBeNull();
    before.forEach((part) => {
      const circle = part.parentElement!.querySelector<SVGCircleElement>(`circle.bead[data-node="${part.dataset.node}"]`)!;
      expect(part.style.getPropertyValue("--bdur")).toBe(circle.style.getPropertyValue("--bdur"));
      expect(part.style.getPropertyValue("--bdelay")).toBe(circle.style.getPropertyValue("--bdelay"));
    });
    before[0].classList.add("swell");
    await act(async () => resolve());
    expect(container.querySelector(".glow [data-image]")).not.toBeNull();
    const after = Array.from(container.querySelectorAll(".glow .part.bead"));
    expect(after).toHaveLength(before.length);
    after.forEach((bead, i) => expect(bead).toBe(before[i]));
    expect(after[0].classList.contains("swell")).toBe(true);
  });

  it("starts the bead parts, and the vector light of a new paint, in step with the layer breathing", async () => {
    // jsdom não anima: cada elemento ganha uma animação falsa; a da camada começou em 1234
    type Fake = { startTime: number | null; playState: string };
    const fakes = new WeakMap<Element, Fake[]>();
    const original = Element.prototype.getAnimations;
    Element.prototype.getAnimations = function (this: Element) {
      if (!fakes.has(this))
        fakes.set(this, [{ startTime: this.classList.contains("layer") ? 1234 : 99, playState: "running" }]);
      return fakes.get(this) as unknown as Animation[];
    };
    try {
      const { container, rerender } = render(<GlowDiagram geometry={PHYSICAL_GEOMETRY} color="physical" />);
      await settle();
      const beadParts = container.querySelectorAll(".glow .part.bead[data-image]");
      expect(beadParts).toHaveLength(4 * PHYSICAL_GEOMETRY.nodes.length);
      beadParts.forEach((part) => expect(part.getAnimations()[0].startTime).toBe(1234));
      // pintura nova: a luz vetorial volta, e as bolinhas dela seguem o mesmo passo
      rerender(<GlowDiagram geometry={PHYSICAL_GEOMETRY} color="physical" paint={parsePaintSpec("Str", PHYSICAL_GEOMETRY)!} />);
      const circles = container.querySelectorAll(".glow circle.bead");
      expect(circles).toHaveLength(4 * PHYSICAL_GEOMETRY.nodes.length);
      circles.forEach((circle) => expect(circle.getAnimations()[0].startTime).toBe(1234));
    } finally {
      Element.prototype.getAnimations = original;
    }
  });

  it("keeps a bead that swelled in step at the swap after the diagram was paused offscreen", async () => {
    // Relógio da página (document.timeline) e animações falsas: a respiração da camada começou em 100;
    // pausada fora da tela, o navegador empurra o início de toda animação pelo tempo da pausa.
    let clock = 0;
    Object.defineProperty(document, "timeline", { configurable: true, get: () => ({ currentTime: clock }) });
    type Fake = { startTime: number | null; playState: string; readonly currentTime: number | null };
    const fakes = new WeakMap<Element, Fake[]>();
    const original = Element.prototype.getAnimations;
    Element.prototype.getAnimations = function (this: Element) {
      if (!fakes.has(this))
        fakes.set(this, [
          {
            startTime: this.classList.contains("layer") ? 100 : 99,
            playState: "running",
            get currentTime() {
              return this.startTime === null ? null : clock - this.startTime;
            },
          },
        ]);
      return fakes.get(this) as unknown as Animation[];
    };
    const frames: FrameRequestCallback[] = [];
    vi.spyOn(window, "requestAnimationFrame").mockImplementation((cb) => frames.push(cb));
    let report: (visible: boolean) => void = () => {};
    vi.stubGlobal(
      "IntersectionObserver",
      class {
        constructor(callback: IntersectionObserverCallback) {
          // rolado para fora da tela: caixa de verdade, sem interseção
          report = (visible) =>
            act(() =>
              callback(
                [{ isIntersecting: visible, boundingClientRect: { width: 300, height: 300 } } as IntersectionObserverEntry],
                this as never,
              ),
            );
        }
        observe() {}
        disconnect() {}
      },
    );
    // inchaços: RES (o primeiro nó), RES de novo (ainda inchado, pula) e o último nó
    const last = PHYSICAL_GEOMETRY.nodes[PHYSICAL_GEOMETRY.nodes.length - 1].id;
    vi.spyOn(Math, "random").mockReturnValueOnce(0).mockReturnValueOnce(0).mockReturnValue(0.99);
    vi.useRealTimers();
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval"] });
    const at = async (time: number) => {
      const step = time - clock;
      clock = time;
      await act(async () => void (await vi.advanceTimersByTimeAsync(step)));
      act(() => frames.splice(0).forEach((cb) => cb(clock)));
    };
    let resolve: () => void = () => {};
    make.mockImplementation((plan) => new Promise((r) => (resolve = () => r(fakeImages(plan, "a")))));
    try {
      const { container } = render(<GlowDiagram geometry={PHYSICAL_GEOMETRY} color="physical" />);
      report(true);
      await at(1500); // a geração começa (pedaços montados), e espera
      await at(SWELL_INTERVAL_MS); // RES incha
      await at(SWELL_INTERVAL_MS + SWELL_DURATION_MS); // RES volta a respirar em 4200
      await at(3 * SWELL_INTERVAL_MS); // o último nó incha em 5400
      const paused = 6000;
      await at(paused);
      report(false); // sai da tela no meio do inchaço: ele para e a respiração recomeça
      const pause = 10_000;
      clock += pause;
      container.querySelectorAll(".layer").forEach((layer) => {
        const [breath] = layer.getAnimations();
        breath.startTime = Number(breath.startTime) + pause;
      });
      report(true);
      await act(async () => resolve());

      const startOf = (node: string) =>
        new Set(Array.from(container.querySelectorAll(`.part.bead[data-node="${node}"]`), (b) => b.getAnimations()[0].startTime));
      expect(startOf(PHYSICAL_GEOMETRY.nodes[1].id)).toEqual(new Set([100 + pause]));
      expect(startOf("RES")).toEqual(new Set([SWELL_INTERVAL_MS + SWELL_DURATION_MS + pause]));
      expect(startOf(last)).toEqual(new Set([paused + pause]));
    } finally {
      Element.prototype.getAnimations = original;
      Reflect.deleteProperty(document, "timeline");
    }
  });

  it("lets clicks and text selection go through the glow to what is around the diagram", async () => {
    const { container } = render(<GlowDiagram geometry={PHYSICAL_GEOMETRY} color="physical" />);
    await settle();
    // a caixa do pedaço do resto passa ~3σ dos discos: sem isto ela roubaria cliques dos vizinhos
    const glow = container.querySelector<HTMLElement>(".glow")!;
    expect(getComputedStyle(glow).pointerEvents).toBe("none");
    expect(getComputedStyle(glow).userSelect).toBe("none");
  });

  it("never shows the bitmaps of an older drawing", async () => {
    const { container, rerender } = render(<GlowDiagram geometry={PHYSICAL_GEOMETRY} color="physical" />);
    await settle();
    let resolve: (images: GlowImages) => void = () => {};
    make.mockImplementation((plan) => new Promise((r) => (resolve = () => r(fakeImages(plan, "b")))));
    const strength = parsePaintSpec("Str", PHYSICAL_GEOMETRY)!;
    rerender(<GlowDiagram geometry={PHYSICAL_GEOMETRY} color="physical" paint={strength} />);
    // pintura nova: volta ao desenho vetorial até os bitmaps dela ficarem prontos
    expect(container.querySelector(".glow [data-image]")).toBeNull();
    expect(container.querySelector(".glow [filter]")).not.toBeNull();
    await settle();
    await act(async () => resolve([]));
    container
      .querySelectorAll<HTMLElement>(".glow [data-image]")
      .forEach((part) => expect(part.style.backgroundImage).toMatch(/blob:b-/));
    expect(container.querySelectorAll(".glow [data-image]").length).toBe(parts(container).length);
  });

  it("waits for the drawing to stay still before making bitmaps", async () => {
    const { rerender } = render(<GlowDiagram geometry={PHYSICAL_GEOMETRY} color="physical" />);
    await act(async () => void (await vi.advanceTimersByTimeAsync(1000)));
    // a pintura muda antes do tempo (edição da ficha): recomeça a espera, nada é feito à toa
    const strength = parsePaintSpec("Str", PHYSICAL_GEOMETRY)!;
    rerender(<GlowDiagram geometry={PHYSICAL_GEOMETRY} color="physical" paint={strength} />);
    await act(async () => void (await vi.advanceTimersByTimeAsync(1000)));
    expect(make).not.toHaveBeenCalled();
    await settle();
    expect(make).toHaveBeenCalledTimes(1);
  });

  it("stops making bitmaps while the diagram is hidden and resumes when it shows again", async () => {
    let report: (visible: boolean) => void = () => {};
    vi.stubGlobal(
      "IntersectionObserver",
      class {
        constructor(callback: IntersectionObserverCallback) {
          report = (visible) =>
            act(() =>
              callback(
                [{ isIntersecting: visible, boundingClientRect: { width: visible ? 300 : 0, height: visible ? 300 : 0 } } as IntersectionObserverEntry],
                this as never,
              ),
            );
        }
        observe() {}
        disconnect() {}
      },
    );
    render(<GlowDiagram geometry={PHYSICAL_GEOMETRY} color="physical" />);
    report(true);
    await settle();
    const whenShown = make.mock.calls[0][5]!;
    let resumed = false;
    report(false); // a ficha fecha
    void whenShown().then(() => (resumed = true));
    await act(async () => {});
    expect(resumed).toBe(false);
    report(true);
    await act(async () => {});
    expect(resumed).toBe(true);
  });

  it("shows the first traced layer before the next is ready and releases both after unmount", async () => {
    const revoke = vi.fn();
    vi.stubGlobal("URL", { revokeObjectURL: revoke });
    let finish: () => void = () => {};
    make.mockImplementationOnce(async (plan) => fakeImages(plan, "first"));
    make.mockImplementationOnce((plan) => new Promise((resolve) => {
      finish = () => resolve(fakeImages(plan, "second"));
    }));
    const { container, unmount } = render(<GlowDiagram geometry={PHYSICAL_GEOMETRY} color="physical" />);
    container.firstElementChild!.setAttribute("data-traced", "");
    await settle();
    expect(make).toHaveBeenCalledTimes(2);
    expect(container.querySelectorAll(".glow .vector")).toHaveLength(3);
    expect(container.querySelectorAll(".glow [data-image]")).toHaveLength(9);
    unmount();
    await act(async () => finish());
    expect(revoke).toHaveBeenCalledTimes(18);
    expect(make).toHaveBeenCalledTimes(2);
  });

  it("keeps the vector drawing when the bitmaps cannot be made", async () => {
    make.mockResolvedValue(undefined);
    const { container } = render(<GlowDiagram geometry={PHYSICAL_GEOMETRY} color="physical" />);
    await settle();
    expect(container.querySelector(".glow [data-image]")).toBeNull();
    expect(container.querySelectorAll(".glow [filter]").length).toBeGreaterThan(0);
  });
});
