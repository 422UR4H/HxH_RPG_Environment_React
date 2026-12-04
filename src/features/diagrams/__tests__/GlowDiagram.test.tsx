import { act, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { colors } from "../../../styles/tokens";
import { mockReducedMotion } from "../../../test/reducedMotion";
import GlowDiagram from "../GlowDiagram";
import { NEN_PRINCIPLES_GEOMETRY, PHYSICAL_GEOMETRY } from "../geometry";
import { BEAD_BREATH_GROW, BEAD_BREATH_SECONDS, BEAD_REFERENCE_RADIUS, SWELL_DURATION_MS, SWELL_INTERVAL_MS } from "../glowLayers";
import { parsePaintSpec } from "../paint";

const STRENGTH = parsePaintSpec("RES,AGI,Str,AGI-Str,Str-RES", PHYSICAL_GEOMETRY)!;

const root = (container: HTMLElement) => container.firstElementChild as HTMLElement;
const uniqueAttr = (el: Element, attr: string) =>
  new Set(Array.from(el.querySelectorAll(`[${attr}]`)).map((e) => e.getAttribute(attr)));

describe("GlowDiagram", () => {
  let restore: (() => void) | undefined;

  afterEach(() => {
    restore?.();
    restore = undefined;
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("renders four glow layers holding every node and segment", () => {
    const { container } = render(<GlowDiagram geometry={PHYSICAL_GEOMETRY} color="physical" />);
    const layers = container.querySelectorAll("[data-glow-layer]");
    expect(layers).toHaveLength(4);
    layers.forEach((layer) => {
      expect(uniqueAttr(layer, "data-node")).toEqual(new Set(PHYSICAL_GEOMETRY.nodes.map((n) => n.id)));
      expect(uniqueAttr(layer, "data-segment")).toEqual(new Set(PHYSICAL_GEOMETRY.segments.map(([a, b]) => `${a}-${b}`)));
    });
  });

  it("gives every bead of every layer its own breathing", () => {
    const { container } = render(<GlowDiagram geometry={PHYSICAL_GEOMETRY} color="physical" />);
    const [minDur, maxDur] = BEAD_BREATH_SECONDS;
    const durations = new Set<string>();
    container.querySelectorAll("[data-glow-layer]").forEach((layer) => {
      const beads = layer.querySelectorAll<SVGCircleElement>("circle.bead");
      expect(beads).toHaveLength(PHYSICAL_GEOMETRY.nodes.length);
      beads.forEach((bead) => {
        const node = PHYSICAL_GEOMETRY.nodes.find((n) => n.id === bead.dataset.node)!;
        const dur = parseFloat(bead.style.getPropertyValue("--bdur"));
        expect(dur).toBeGreaterThanOrEqual(minDur);
        expect(dur).toBeLessThanOrEqual(maxDur);
        expect(parseFloat(bead.style.getPropertyValue("--bdelay"))).toBeLessThanOrEqual(0);
        expect(Number(bead.style.getPropertyValue("--bgrow"))).toBeCloseTo(
          1 + (BEAD_BREATH_GROW * node.r) / BEAD_REFERENCE_RADIUS,
        );
        durations.add(bead.style.getPropertyValue("--bdur"));
      });
    });
    // Cada bolinha tem o seu ritmo: nada de respiração única para o diagrama inteiro.
    expect(durations.size).toBe(4 * PHYSICAL_GEOMETRY.nodes.length);
  });

  it("draws each layer as one blurred group, and nothing else, when the sheet opens", () => {
    const { container } = render(<GlowDiagram geometry={NEN_PRINCIPLES_GEOMETRY} color="nen" />);
    container.querySelectorAll("[data-glow-layer]").forEach((layer) => {
      // A opacidade respira no grupo da camada (nunca por peça, senão aparecem emendas).
      expect(layer.hasAttribute("filter")).toBe(false);
      // Antes dos bitmaps: a luz de antes do corte, um desfoque só com todas as peças, e nenhuma
      // máscara (montar a ficha custa o mesmo que antes). Sem filtro e sem máscara depois: ver
      // GlowDiagramBitmaps.
      const blurred = layer.querySelectorAll("g[filter]");
      expect(blurred).toHaveLength(1);
      expect(blurred[0].querySelectorAll("circle.bead")).toHaveLength(NEN_PRINCIPLES_GEOMETRY.nodes.length);
      expect(layer.querySelector("mask")).toBeNull();
      // os pedaços das bolinhas só entram com a geração dos bitmaps (ver GlowDiagramBitmaps)
      expect(layer.querySelectorAll(".part")).toHaveLength(0);
    });
  });

  it("paints with the diagram colour and lights the rest white", () => {
    const { container } = render(
      <GlowDiagram geometry={PHYSICAL_GEOMETRY} color="physical" paint={STRENGTH} />,
    );
    const layer = container.querySelector("[data-glow-layer]")!;
    const painted = layer.querySelectorAll('circle[data-node="RES"]');
    const unpainted = layer.querySelectorAll('circle[data-node="SEN"]');
    expect(painted).not.toHaveLength(0);
    expect(unpainted).not.toHaveLength(0);
    painted.forEach((c) => {
      expect(c.getAttribute("fill")).toBe(colors.diagramPhysical);
    });
    unpainted.forEach((c) => {
      expect(c.getAttribute("fill")).toBe(colors.diagramLightHalo);
    });
  });

  it("draws one bleed gradient per bleed", () => {
    const { container } = render(
      <GlowDiagram geometry={PHYSICAL_GEOMETRY} color="physical" paint={STRENGTH} />,
    );
    const gradients = container.querySelectorAll('linearGradient[gradientUnits="userSpaceOnUse"]');
    expect(gradients).toHaveLength(2);
  });

  it("is decorative without a label and an img with one", () => {
    const { container, rerender } = render(<GlowDiagram geometry={PHYSICAL_GEOMETRY} color="physical" />);
    expect(root(container).getAttribute("aria-hidden")).toBe("true");
    expect(root(container).getAttribute("role")).toBeNull();

    rerender(<GlowDiagram geometry={PHYSICAL_GEOMETRY} color="physical" label="Losango físico" />);
    const labelled = root(container);
    expect(labelled.getAttribute("role")).toBe("img");
    expect(labelled.getAttribute("aria-label")).toBe("Losango físico");
    expect(labelled.getAttribute("aria-hidden")).toBeNull();
  });

  it("swells one node in every layer and lets it go", () => {
    vi.useFakeTimers();
    vi.spyOn(Math, "random").mockReturnValue(0); // primeiro nó: RES
    const { container } = render(<GlowDiagram geometry={PHYSICAL_GEOMETRY} color="physical" />);
    expect(root(container).getAttribute("data-motion")).toBe("on");
    act(() => {
      vi.advanceTimersByTime(SWELL_INTERVAL_MS);
    });
    const swelling = container.querySelectorAll(".bead.swell");
    expect(swelling).toHaveLength(4);
    swelling.forEach((b) => expect(b.getAttribute("data-node")).toBe("RES"));
    act(() => {
      vi.advanceTimersByTime(SWELL_DURATION_MS);
    });
    expect(container.querySelectorAll(".bead.swell")).toHaveLength(0);
  });

  it("turns motion off under prefers-reduced-motion", () => {
    restore = mockReducedMotion(true);
    vi.useFakeTimers();
    const { container } = render(<GlowDiagram geometry={PHYSICAL_GEOMETRY} color="physical" />);
    expect(root(container).getAttribute("data-motion")).toBe("off");
    act(() => {
      vi.advanceTimersByTime(5000);
    });
    expect(container.querySelectorAll(".swell")).toHaveLength(0);
  });

  it("keeps the glow out of the frame in which a hidden diagram reappears, then lets it in on time", () => {
    let report: (rect: { width: number; height: number }, intersecting: boolean) => void = () => {};
    vi.stubGlobal(
      "IntersectionObserver",
      class {
        constructor(callback: IntersectionObserverCallback) {
          report = (rect, isIntersecting) =>
            act(() => callback([{ boundingClientRect: rect, isIntersecting } as IntersectionObserverEntry], this as never));
        }
        observe() {}
        disconnect() {}
      },
    );
    const frames: FrameRequestCallback[] = [];
    vi.spyOn(window, "requestAnimationFrame").mockImplementation((cb) => frames.push(cb));
    const { container } = render(<GlowDiagram geometry={PHYSICAL_GEOMETRY} color="physical" />);
    const el = root(container);
    report({ width: 400, height: 400 }, true);
    expect(el.hasAttribute("data-held")).toBe(false);
    // a ficha fecha (display: none num ancestral: caixa zero)
    report({ width: 0, height: 0 }, false);
    expect(el.hasAttribute("data-held")).toBe(true);
    // reabre: o primeiro quadro ainda sem a luz, que entra no seguinte com o atraso descontado
    report({ width: 400, height: 400 }, true);
    expect(el.hasAttribute("data-held")).toBe(true);
    act(() => frames.splice(0).forEach((cb) => cb(performance.now() + 120)));
    expect(el.hasAttribute("data-held")).toBe(false);
    expect(parseFloat(el.style.getPropertyValue("--late"))).toBeGreaterThan(0);
    vi.unstubAllGlobals();
  });

  it("holds the glow back on the reappearing frame only when it animates", () => {
    // Sem movimento a luz já está acesa: segurá-la no primeiro quadro a faria aparecer um quadro depois
    // da ficha (no main ela vinha junto).
    const glowShown = (container: HTMLElement) => {
      root(container).setAttribute("data-held", "");
      return getComputedStyle(container.querySelector(".glow")!).display !== "none";
    };
    const moving = render(<GlowDiagram geometry={PHYSICAL_GEOMETRY} color="physical" />);
    expect(glowShown(moving.container)).toBe(false);
    moving.unmount();

    restore = mockReducedMotion(true);
    const still = render(<GlowDiagram geometry={PHYSICAL_GEOMETRY} color="physical" />);
    expect(root(still.container).getAttribute("data-motion")).toBe("off");
    expect(glowShown(still.container)).toBe(true);

    // Movimento desligado no sistema depois de montar (data-motion ainda "on"): a mídia desfaz o
    // segurar. O jsdom não avalia essa mídia, então o teste lê a regra na folha de estilo.
    const reducedRules = Array.from(document.styleSheets)
      .flatMap((sheet) => Array.from(sheet.cssRules))
      .filter((rule): rule is CSSMediaRule => rule instanceof CSSMediaRule && /prefers-reduced-motion:\s*reduce/.test(rule.conditionText))
      .flatMap((rule) => Array.from(rule.cssRules) as CSSStyleRule[]);
    const undo = reducedRules.filter(
      (rule) => /\[data-motion="on"\]\[data-held\]/.test(rule.selectorText) && /\.glow/.test(rule.selectorText),
    );
    expect(undo).not.toHaveLength(0);
    undo.forEach((rule) => expect(rule.style.display).toBe("block"));
  });
});
