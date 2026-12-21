import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { useEffect, useState } from "react";
import { act, createEvent, render, screen, fireEvent } from "@testing-library/react";
import MatchStageTemplate from "../MatchStageTemplate";
import { headOverhang } from "../matchHeadGeometry";
import { CARD_FLING_CLOSE_SPEED, flingDistance } from "../cardSheet";
import { scrollbarPalettes } from "../../../styles/scrollbar";
import { MASTER_COLUMN_WIDTH, PLAYER_COLUMN_WIDTH } from "../MatchStageTemplate.styles";
import { colors } from "../../../styles/tokens";
import { mockReducedMotion } from "../../../test/reducedMotion";
import {
  asideNarrowQuery,
  LANDSCAPE_TWO_COLUMN_QUERY,
  media,
  QUEUE_COLUMN_WIDTH,
} from "../../../styles/breakpoints";

const emittedCss = () => Array.from(document.querySelectorAll("style")).map((s) => s.textContent).join("\n");

/** O stylis tira o espaço depois da vírgula de uma lista de media queries ao emitir. */
const emitted = (atMedia: string) => atMedia.replace(/,\s+/g, ",");

/**
 * As declarações que o styled-components emitiu para o elemento, na ordem do CSS: sem
 * `atMedia`, as da regra de base; com ele, as dos blocos dessa media query.
 */
function declarationsOf(el: Element, atMedia?: string): string {
  const css = emittedCss();
  const escape = (t: string) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return Array.from(el.classList)
    .flatMap((cls) => {
      const rule = atMedia
        ? new RegExp(`${escape(emitted(atMedia))}\\{\\.${cls}\\{([^}]*)\\}`, "g")
        : new RegExp(`(?:^|\\})\\s*\\.${cls}\\{([^}]*)\\}`, "g");
      return Array.from(css.matchAll(rule), (m) => m[1]);
    })
    .join("");
}

/** O valor que vence de uma propriedade numa lista de declarações (a última). */
function lastValue(declarations: string, property: string): string | undefined {
  const found = Array.from(declarations.matchAll(new RegExp(`(?:^|;)${property}:([^;]*)`, "g")));
  return found[found.length - 1]?.[1];
}

/** Um ResizeObserver que dispara quando o teste manda. */
function stubResizeObserver() {
  const callbacks: (() => void)[] = [];
  const observed: Element[] = [];
  vi.stubGlobal(
    "ResizeObserver",
    class {
      constructor(callback: () => void) {
        callbacks.push(callback);
      }
      observe(el: Element) {
        observed.push(el);
      }
      unobserve() {}
      disconnect() {}
    },
  );
  return { notify: () => callbacks.forEach((callback) => callback()), observed };
}

// jsdom não avalia media query contra layout: a disposição por largura só se verifica no
// browser. Aqui fica o contrato das zonas.
/**
 * A inércia do Chrome (`ui::FlingCurve`, a mesma de `flingDistance`) saindo de `from` e parando em `to`: a altura a
 * cada quadro de 16 ms. `speed`: a velocidade inicial, px/ms.
 */
function nativeCoast(from: number, to: number): { tops: number[]; speed: number } {
  let lo = 0;
  let hi = 20;
  for (let i = 0; i < 60; i++) {
    const mid = (lo + hi) / 2;
    if (flingDistance(mid) < from - to) lo = mid;
    else hi = mid;
  }
  const tops: number[] = [];
  for (let t = 0.016; ; t += 0.016) {
    const v = (lo * 1000 + 172) * Math.exp(-3.7 * t) - 172;
    if (v <= 0) break;
    tops.push(from - (flingDistance(lo) - flingDistance(v / 1000)));
  }
  tops.push(to);
  return { tops, speed: lo };
}

describe("MatchStageTemplate", () => {
  it("renders every zone it is given", () => {
    render(
      <MatchStageTemplate
        columnWidth={MASTER_COLUMN_WIDTH}
        topbar={<div>topbar-zone</div>}
        rail={<div>rail-zone</div>}
        panel={<div>panel-zone</div>}
        stage={<div>stage-zone</div>}
        aside={<div>aside-zone</div>}
      />,
    );
    ["topbar", "rail", "panel", "stage", "aside"].forEach((z) =>
      expect(screen.getByText(`${z}-zone`)).toBeInTheDocument(),
    );
  });

  it("omits the panel and the aside when they are not given", () => {
    render(
      <MatchStageTemplate
        columnWidth={MASTER_COLUMN_WIDTH}
        topbar={<div />}
        rail={<div />}
        stage={<div>stage-zone</div>}
      />,
    );
    expect(screen.getByText("stage-zone")).toBeInTheDocument();
    expect(screen.queryByTestId("match-panel")).toBeNull();
    expect(screen.queryByTestId("match-aside")).toBeNull();
  });

  it("defaults panelOpen/asideMode to true and reflects false", () => {
    const { rerender } = render(
      <MatchStageTemplate
        columnWidth={MASTER_COLUMN_WIDTH}
        topbar={<div />}
        rail={<div />}
        panel={<div>panel-zone</div>}
        stage={<div />}
        aside={<div>aside-zone</div>}
      />,
    );
    expect(screen.getByTestId("match-panel")).toHaveAttribute("data-open", "true");
    expect(screen.getByTestId("match-aside")).toHaveAttribute("data-open", "true");

    rerender(
      <MatchStageTemplate
        columnWidth={MASTER_COLUMN_WIDTH}
        topbar={<div />}
        rail={<div />}
        panel={<div>panel-zone</div>}
        stage={<div />}
        aside={<div>aside-zone</div>}
        panelOpen={false}
        asideMode="closed"
      />,
    );
    expect(screen.getByTestId("match-panel")).toHaveAttribute("data-open", "false");
    expect(screen.getByTestId("match-aside")).toHaveAttribute("data-open", "false");
  });

  describe("the Histórico motion", () => {
    const withAside = (mode: "docked" | "closed" | "expanded" | "expandedOverDocked", extra = {}) => (
      <MatchStageTemplate
        columnWidth={MASTER_COLUMN_WIDTH}
        topbar={<div />}
        rail={<div />}
        stage={<div />}
        aside={<div>aside-zone</div>}
        asideMode={mode}
        onDismissAside={() => {}}
        {...extra}
      />
    );
    const zone = () => screen.getByTestId("match-aside");

    it("stays in the layout, marked closing and off the drop zones, until the exit ends", () => {
      const { rerender } = render(withAside("docked"));
      expect(zone()).toHaveAttribute("data-aside-zone");
      rerender(withAside("closed"));
      expect(zone()).toHaveAttribute("data-closing", "true");
      expect(zone()).not.toHaveAttribute("data-aside-zone");
      expect(zone()).toHaveAttribute("data-open", "false");
      expect(lastValue(declarationsOf(zone()), "display")).toBe("block");
      expect(lastValue(declarationsOf(zone()), "pointer-events")).toBe("none");
      expect(zone()).toHaveAttribute("inert");
      fireEvent.animationEnd(zone());
      expect(zone()).not.toHaveAttribute("data-closing");
      expect(lastValue(declarationsOf(zone()), "display")).toBe("none");
    });

    it("keeps drawing the last open mode while it leaves, and reopening mid-exit cancels it", () => {
      const toggle = { onToggleAsideWidth: () => {} };
      const { rerender } = render(withAside("expanded", toggle));
      rerender(withAside("closed", toggle));
      // O modo ampliado ainda vale na saída: o botão de largura continua "Reduzir".
      expect(screen.getByRole("button", { name: "Reduzir o Histórico", hidden: true })).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "Ampliar o Histórico", hidden: true })).toBeNull();
      rerender(withAside("docked"));
      expect(zone()).not.toHaveAttribute("data-closing");
      expect(zone()).toHaveAttribute("data-aside-zone");
      expect(zone()).toHaveAttribute("data-open", "true");
    });

    it("fades the drawer veil with the exit and takes its touch away", () => {
      const { rerender } = render(withAside("docked"));
      rerender(withAside("closed"));
      const veil = screen.getByTestId("aside-scrim");
      expect(veil).toHaveAttribute("data-closing", "true");
      expect(lastValue(declarationsOf(veil), "pointer-events")).toBe("none");
      fireEvent.animationEnd(zone());
      expect(screen.queryByTestId("aside-scrim")).toBeNull();
    });

    it("does not replay the entrance when the mode changes while open", () => {
      const { rerender } = render(withAside("docked"));
      rerender(withAside("expandedOverDocked"));
      expect(declarationsOf(zone())).not.toContain("animation");
    });

    describe("a docked column slides over the map instead of holding its place", () => {
      const toggle = { onToggleAsideWidth: () => {} };
      const surface = () => zone().firstElementChild as HTMLElement;
      const surfaceWidth = () => lastValue(declarationsOf(surface()), "width");
      const surfaceAnimation = () => declarationsOf(surface());

      it("is marked sliding only while it enters or leaves", () => {
        const { rerender } = render(withAside("closed"));
        rerender(withAside("docked"));
        expect(zone()).toHaveAttribute("data-sliding", "true");
        fireEvent.animationEnd(zone());
        expect(zone()).not.toHaveAttribute("data-sliding");
        rerender(withAside("closed"));
        expect(zone()).toHaveAttribute("data-sliding", "true");
        fireEvent.animationEnd(zone());
      });

      it("leaves the grid track below the sheet and without shadow, in every column media, only while it exits", () => {
        const { rerender } = render(withAside("docked"));
        rerender(withAside("closed"));
        const cls = Array.from(zone().classList).find((c) => emittedCss().includes(`.${c}.${c}{position:absolute`));
        expect(cls).toBeDefined();
        for (const atMedia of [media.tabletPortrait, media.side, media.landscapePhone]) {
          const rule = new RegExp(`${emitted(atMedia).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\{[^@]*?\\.${cls}\\.${cls}\\{([^}]*)\\}`);
          const found = emittedCss().match(rule)?.[1] ?? "";
          expect(found).toContain("position:absolute");
          expect(found).toContain("z-index:53");
          expect(found).toContain("box-shadow:none");
        }
      });

      it("keeps its grid cell and normal layer while entering (the map is extended under it instead)", () => {
        const { rerender } = render(withAside("closed"));
        rerender(withAside("docked"));
        const entering = Array.from(zone().classList);
        const hasSliding = entering.some((c) => emittedCss().includes(`.${c}.${c}{position:absolute`));
        expect(hasSliding).toBe(false);
      });

      describe("the stage under an entering column", () => {
        const stage = () => screen.getByRole("main");
        afterEach(() => vi.restoreAllMocks());
        const asColumn = () => {
          vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockReturnValue(280);
          const real = window.getComputedStyle.bind(window);
          vi.spyOn(window, "getComputedStyle").mockImplementation((el, pseudo) => {
            const style = real(el, pseudo);
            return el.getAttribute("data-testid") === "match-aside"
              ? ({ ...style, position: "relative" } as CSSStyleDeclaration)
              : style;
          });
        };

        it("carries the cover while the entrance lasts and clears it at the end", () => {
          asColumn();
          const { rerender } = render(withAside("closed"));
          expect(stage()).not.toHaveAttribute("data-aside-cover");
          rerender(withAside("docked"));
          expect(stage()).toHaveAttribute("data-aside-cover");
          expect(stage().style.getPropertyValue("--aside-cover")).toBe("280px");
          fireEvent.animationEnd(zone());
          expect(stage()).not.toHaveAttribute("data-aside-cover");
          expect(stage().style.getPropertyValue("--aside-cover")).toBe("0px");
        });

        it("does not carry a cover when the zone is not a column (drawer) or on exit", () => {
          const { rerender } = render(withAside("closed"));
          rerender(withAside("docked"));
          expect(stage()).not.toHaveAttribute("data-aside-cover");
          fireEvent.animationEnd(zone());
          asColumn();
          rerender(withAside("closed"));
          expect(stage()).not.toHaveAttribute("data-aside-cover");
        });
      });

      /** Dona do modo, como a página: o botão de largura e o toque fora mudam o modo pelo próprio estado. */
      function Harness({ initial }: { initial: "docked" | "expanded" | "expandedOverDocked" }) {
        const [mode, setMode] = useState(initial);
        return withAside(mode, {
          onToggleAsideWidth: () => setMode((m) => (m === "docked" ? "expandedOverDocked" : "docked")),
          onDismissExpandedAside: () => setMode("docked"),
        });
      }
      const pressWidth = () =>
        fireEvent.click(screen.getByRole("button", { name: /(Ampliar|Reduzir) o Histórico/ }));

      it("slides the surface in when widening and keeps the 280 surface until the narrowing ends", () => {
        render(<Harness initial="docked" />);
        expect(surfaceWidth()).toBe("100%");
        pressWidth();
        expect(surfaceWidth()).toBe("280px");
        expect(surfaceAnimation()).toContain("animation:");
        fireEvent.animationEnd(surface());
        expect(surfaceAnimation()).not.toContain("animation:");

        pressWidth();
        // Reduzindo: a superfície segue de 280 e desliza; a coluna é de 200 desde o começo.
        expect(surfaceWidth()).toBe("280px");
        expect(surfaceAnimation()).toContain("animation:");
        expect(surfaceAnimation()).toContain("forwards");
        fireEvent.animationEnd(surface());
        expect(surfaceWidth()).toBe("100%");
        expect(surfaceAnimation()).not.toContain("animation:");
      });

      it("takes the 200 column in at the start when the expanded veil is tapped", () => {
        render(<Harness initial="expanded" />);
        fireEvent.click(screen.getByTestId("aside-expand-scrim"));
        expect(zone()).toHaveAttribute("data-aside-mode", "docked");
        expect(surfaceWidth()).toBe("280px");
        expect(surfaceAnimation()).toContain("animation:");
        fireEvent.animationEnd(surface());
        expect(surfaceWidth()).toBe("100%");
      });

      it("does not strand the surface when the width is toggled again mid-motion", () => {
        render(<Harness initial="expandedOverDocked" />);
        pressWidth();
        pressWidth();
        expect(surfaceWidth()).toBe("280px");
        expect(surfaceAnimation()).not.toContain("animation:");
        pressWidth();
        expect(surfaceAnimation()).toContain("animation:");
        fireEvent.animationEnd(surface());
        expect(surfaceWidth()).toBe("100%");
      });

      it("changes at once when the mode is normalised by rotating, not by the button", () => {
        const { rerender } = render(withAside("expandedOverDocked", toggle));
        rerender(withAside("docked", toggle));
        expect(surfaceWidth()).toBe("100%");
        expect(surfaceAnimation()).not.toContain("animation:");
      });

      it("has no width phase when it reopens in another mode after a change while closed", () => {
        const { rerender } = render(withAside("expanded", toggle));
        rerender(withAside("closed", toggle));
        fireEvent.animationEnd(zone());
        rerender(withAside("docked", toggle));
        expect(surfaceWidth()).toBe("100%");
        expect(surfaceAnimation()).not.toContain("animation:");
      });

      it("settles by the fallback when it closes during a narrowing, leaving the surface in place", () => {
        vi.useFakeTimers();
        try {
          render(<Harness initial="expandedOverDocked" />);
          pressWidth();
          expect(surfaceWidth()).toBe("280px");
          // Fecha no meio (o pai some com o Histórico): a coluna sai do layout e o animationend nunca chega.
          act(() => {
            vi.advanceTimersByTime(1000);
          });
          expect(surfaceWidth()).toBe("100%");
          expect(surfaceAnimation()).not.toContain("animation:");
        } finally {
          vi.useRealTimers();
        }
      });

      it("changes the width at once with reduced motion", () => {
        const restore = mockReducedMotion(true);
        render(<Harness initial="docked" />);
        pressWidth();
        expect(surfaceAnimation()).not.toContain("animation:");
        pressWidth();
        expect(surfaceWidth()).toBe("100%");
        expect(surfaceAnimation()).not.toContain("animation:");
        restore();
      });

      it("centres the width button without transform, so the slide can use it", () => {
        render(withAside("docked", toggle));
        const button = screen.getByRole("button", { name: "Ampliar o Histórico" });
        expect(declarationsOf(button)).not.toContain("transform:translateY");
        expect(lastValue(declarationsOf(button), "top")).toBe("calc(50% - 28px)");
      });
    });

    it.each(["expanded", "expandedOverDocked"] as const)(
      "drops the transparent expand veil the moment %s closes, so the map takes touch again",
      (mode) => {
        const { rerender } = render(withAside(mode, { onDismissExpandedAside: () => {} }));
        expect(screen.getByTestId("aside-expand-scrim")).toBeInTheDocument();
        rerender(withAside("closed", { onDismissExpandedAside: () => {} }));
        expect(screen.queryByTestId("aside-expand-scrim")).toBeNull();
        fireEvent.animationEnd(zone());
        expect(screen.queryByTestId("aside-expand-scrim")).toBeNull();
      },
    );

    it("closes at once, with no exit, when the close comes from rotating to the drawer", () => {
      const { rerender } = render(withAside("docked"));
      rerender(withAside("closed", { asideCloseInstant: true }));
      expect(zone()).not.toHaveAttribute("data-closing");
      expect(screen.queryByTestId("aside-scrim")).toBeNull();
      expect(lastValue(declarationsOf(zone()), "display")).toBe("none");
      // O próximo fechar comum volta a animar.
      rerender(withAside("docked"));
      rerender(withAside("closed"));
      expect(zone()).toHaveAttribute("data-closing", "true");
    });

    it("leaves at once with reduced motion", () => {
      const restore = mockReducedMotion(true);
      const { rerender } = render(withAside("docked"));
      rerender(withAside("closed"));
      expect(zone()).not.toHaveAttribute("data-closing");
      expect(lastValue(declarationsOf(zone()), "display")).toBe("none");
      restore();
    });
  });

  describe("the master's panel motion (no card)", () => {
    const withPanel = (open: boolean, card = false) => (
      <MatchStageTemplate
        columnWidth={MASTER_COLUMN_WIDTH}
        topbar={<div />}
        rail={<div />}
        stage={<div />}
        panel={<div>panel-zone</div>}
        panelOpen={open}
        panelCard={card}
      />
    );
    const zone = () => screen.getByTestId("match-panel");

    it("stays in the layout, inert and without touch, until the exit ends", () => {
      const { rerender } = render(withPanel(true));
      rerender(withPanel(false));
      expect(zone()).toHaveAttribute("data-closing", "true");
      expect(zone()).toHaveAttribute("inert");
      expect(lastValue(declarationsOf(zone()), "pointer-events")).toBe("none");
      expect(lastValue(declarationsOf(zone()), "animation")).toContain("240ms");
      expect(lastValue(declarationsOf(zone()), "display")).toBe("block");
      fireEvent.animationEnd(zone());
      expect(zone()).not.toHaveAttribute("data-closing");
      expect(lastValue(declarationsOf(zone()), "display")).toBe("none");
    });

    it("does not animate on mount already open", () => {
      render(withPanel(true));
      expect(zone()).not.toHaveAttribute("data-closing");
      expect(lastValue(declarationsOf(zone()), "animation")).toBeUndefined();
    });

    it("leaves the card path to useCardSheet", () => {
      const { rerender } = render(withPanel(true, true));
      rerender(withPanel(false, true));
      expect(zone()).not.toHaveAttribute("inert");
    });

    it("closes at once with reduced motion", () => {
      const restore = mockReducedMotion(true);
      const { rerender } = render(withPanel(true));
      rerender(withPanel(false));
      expect(zone()).not.toHaveAttribute("data-closing");
      expect(lastValue(declarationsOf(zone()), "display")).toBe("none");
      restore();
    });
  });

  // O painel nunca pode cobrir o mapa nem o rail no celular: é uma linha da grade entre os
  // dois, não uma camada fixa por cima.
  it("stacks stage, panel and rail as grid rows below railUp — the panel pushes, never covers", () => {
    render(
      <MatchStageTemplate
        columnWidth={MASTER_COLUMN_WIDTH}
        topbar={<div />}
        rail={<div />}
        panel={<div />}
        stage={<div />}
      />,
    );
    const css = Array.from(document.querySelectorAll("style")).map((s) => s.textContent).join("\n");
    expect(css).toContain('grid-template-areas:"stage" "panel" "rail";');
    expect(css).not.toMatch(/position:fixed/);
  });

  describe("véus em tela estreita", () => {
    const base = { topbar: <div />, rail: <div />, stage: <div />, panel: <div />, aside: <div />, columnWidth: MASTER_COLUMN_WIDTH };

    it("véu do painel: existe com panelOpen + panelDismissible e o click o dispensa", () => {
      const onDismissPanel = vi.fn();
      render(<MatchStageTemplate {...base} panelOpen panelDismissible onDismissPanel={onDismissPanel} />);
      fireEvent.click(screen.getByTestId("panel-scrim"));
      expect(onDismissPanel).toHaveBeenCalledTimes(1);
    });

    it("não há véu do painel sem panelDismissible (o painel pede toque no mapa) nem com ele fechado", () => {
      const { rerender } = render(<MatchStageTemplate {...base} panelOpen onDismissPanel={() => {}} />);
      expect(screen.queryByTestId("panel-scrim")).toBeNull();
      rerender(<MatchStageTemplate {...base} panelOpen={false} panelDismissible onDismissPanel={() => {}} />);
      expect(screen.queryByTestId("panel-scrim")).toBeNull();
    });

    it("véu da gaveta: existe com asideMode docked + onDismissAside e o click o dispensa", () => {
      const onDismissAside = vi.fn();
      render(<MatchStageTemplate {...base} asideMode="docked" onDismissAside={onDismissAside} />);
      fireEvent.click(screen.getByTestId("aside-scrim"));
      expect(onDismissAside).toHaveBeenCalledTimes(1);
    });

    it("não há véu da gaveta fechada", () => {
      render(<MatchStageTemplate {...base} asideMode="closed" onDismissAside={() => {}} />);
      expect(screen.queryByTestId("aside-scrim")).toBeNull();
    });

    it("pointerdown nos véus não chega à window (o pan do mapa escuta lá)", () => {
      const onWindowPointerDown = vi.fn();
      window.addEventListener("pointerdown", onWindowPointerDown);
      render(
        <MatchStageTemplate
          {...base}
          panelOpen
          panelDismissible
          onDismissPanel={() => {}}
          asideMode="docked"
          onDismissAside={() => {}}
        />,
      );
      fireEvent.pointerDown(screen.getByTestId("panel-scrim"));
      fireEvent.pointerDown(screen.getByTestId("aside-scrim"));
      window.removeEventListener("pointerdown", onWindowPointerDown);
      expect(onWindowPointerDown).not.toHaveBeenCalled();
    });
  });

  describe("modos do Histórico", () => {
    const base = { topbar: <div />, rail: <div />, stage: <div />, panel: <div />, aside: <div />, columnWidth: MASTER_COLUMN_WIDTH };

    it("exposes the mode on the aside cell and defaults to docked", () => {
      const { rerender } = render(<MatchStageTemplate {...base} />);
      expect(screen.getByTestId("match-aside")).toHaveAttribute("data-aside-mode", "docked");
      rerender(<MatchStageTemplate {...base} asideMode="expandedOverDocked" />);
      expect(screen.getByTestId("match-aside")).toHaveAttribute("data-aside-mode", "expandedOverDocked");
      rerender(<MatchStageTemplate {...base} asideMode="closed" />);
      expect(screen.getByTestId("match-aside")).toHaveAttribute("data-open", "false");
    });

    it("has the expand scrim only in the expanded modes, and clicking it dismisses", () => {
      const onDismissExpandedAside = vi.fn();
      const { rerender } = render(
        <MatchStageTemplate {...base} asideMode="docked" onDismissExpandedAside={onDismissExpandedAside} />,
      );
      expect(screen.queryByTestId("aside-expand-scrim")).toBeNull();
      rerender(<MatchStageTemplate {...base} asideMode="closed" onDismissExpandedAside={onDismissExpandedAside} />);
      expect(screen.queryByTestId("aside-expand-scrim")).toBeNull();
      rerender(<MatchStageTemplate {...base} asideMode="expanded" onDismissExpandedAside={onDismissExpandedAside} />);
      fireEvent.click(screen.getByTestId("aside-expand-scrim"));
      expect(onDismissExpandedAside).toHaveBeenCalledTimes(1);
      rerender(
        <MatchStageTemplate {...base} asideMode="expandedOverDocked" onDismissExpandedAside={onDismissExpandedAside} />,
      );
      expect(screen.getByTestId("aside-expand-scrim")).toBeInTheDocument();
    });

    it("keeps the pointerdown on the expand scrim away from the window", () => {
      const onWindowPointerDown = vi.fn();
      window.addEventListener("pointerdown", onWindowPointerDown);
      render(<MatchStageTemplate {...base} asideMode="expanded" onDismissExpandedAside={() => {}} />);
      fireEvent.pointerDown(screen.getByTestId("aside-expand-scrim"));
      window.removeEventListener("pointerdown", onWindowPointerDown);
      expect(onWindowPointerDown).not.toHaveBeenCalled();
    });

    it("renders the width button only with the handler, labelled by the current width", () => {
      const onToggleAsideWidth = vi.fn();
      const { rerender } = render(<MatchStageTemplate {...base} asideMode="docked" />);
      expect(screen.queryByRole("button", { name: /Histórico/ })).toBeNull();
      rerender(<MatchStageTemplate {...base} asideMode="docked" onToggleAsideWidth={onToggleAsideWidth} />);
      fireEvent.click(screen.getByRole("button", { name: "Ampliar o Histórico" }));
      expect(onToggleAsideWidth).toHaveBeenCalledTimes(1);
      rerender(<MatchStageTemplate {...base} asideMode="expanded" onToggleAsideWidth={onToggleAsideWidth} />);
      expect(screen.getByRole("button", { name: "Reduzir o Histórico" })).toBeInTheDocument();
      rerender(<MatchStageTemplate {...base} asideMode="expandedOverDocked" onToggleAsideWidth={onToggleAsideWidth} />);
      expect(screen.getByRole("button", { name: "Reduzir o Histórico" })).toBeInTheDocument();
    });

    it("has no width button while closed", () => {
      render(<MatchStageTemplate {...base} asideMode="closed" onToggleAsideWidth={() => {}} />);
      expect(screen.queryByRole("button", { name: /Histórico/ })).toBeNull();
    });
  });

  describe("queue, sheet and widths", () => {
    const base = { topbar: <div />, rail: <div />, stage: <div />, columnWidth: MASTER_COLUMN_WIDTH };

    it("renders the queue zone only when a queue is given", () => {
      const { rerender } = render(<MatchStageTemplate {...base} panel={<div />} />);
      expect(screen.queryByTestId("match-queue")).toBeNull();
      rerender(<MatchStageTemplate {...base} panel={<div />} queue={<div>queue-zone</div>} />);
      expect(screen.getByTestId("match-queue")).toHaveTextContent("queue-zone");
    });

    it("renders the sheet zone closed by default and reflects sheetOpen", () => {
      const { rerender } = render(<MatchStageTemplate {...base} sheet={<div>sheet-zone</div>} />);
      expect(screen.getByTestId("match-sheet-zone")).toHaveAttribute("data-open", "false");
      rerender(<MatchStageTemplate {...base} sheet={<div>sheet-zone</div>} sheetOpen />);
      expect(screen.getByTestId("match-sheet-zone")).toHaveAttribute("data-open", "true");
    });

    it("dismisses the sheet from the close button and from the transparent scrim", () => {
      const onDismissSheet = vi.fn();
      render(<MatchStageTemplate {...base} sheet={<div />} sheetOpen onDismissSheet={onDismissSheet} />);
      fireEvent.click(screen.getByRole("button", { name: "Fechar a ficha" }));
      fireEvent.click(screen.getByTestId("sheet-scrim"));
      expect(onDismissSheet).toHaveBeenCalledTimes(2);
    });

    it("has no sheet scrim while the sheet is closed", () => {
      render(<MatchStageTemplate {...base} sheet={<div />} onDismissSheet={() => {}} />);
      expect(screen.queryByTestId("sheet-scrim")).toBeNull();
    });

    it("stops pointerdown on the sheet scrim before it reaches the window", () => {
      const onWindowPointerDown = vi.fn();
      window.addEventListener("pointerdown", onWindowPointerDown);
      render(<MatchStageTemplate {...base} sheet={<div />} sheetOpen onDismissSheet={() => {}} />);
      fireEvent.pointerDown(screen.getByTestId("sheet-scrim"));
      window.removeEventListener("pointerdown", onWindowPointerDown);
      expect(onWindowPointerDown).not.toHaveBeenCalled();
    });

    it("splits the left column into panel and queue when a queue is given", () => {
      render(<MatchStageTemplate {...base} panel={<div />} queue={<div />} aside={<div />} />);
      expect(emittedCss()).toContain('"rail panel stage aside" "rail queue stage aside"');
    });

    it("gives the widescreen master a queue column left of the panel", () => {
      render(<MatchStageTemplate {...base} panel={<div />} queue={<div />} aside={<div />} />);
      expect(emittedCss()).toContain('"rail queue panel stage aside"');
      expect(emittedCss()).toContain("grid-template-columns:72px 240px 320px");
    });

    it("paints the master's queue with the recessed surface, without a shadow gradient", () => {
      render(<MatchStageTemplate {...base} panel={<div />} queue={<div />} />);
      expect(emittedCss()).toContain(`background:${colors.surfaceRecessed};`);
      expect(emittedCss()).not.toContain(`linear-gradient(${colors.shadowSoft},${colors.shadowSoft})`);
    });


    it("lets the bottom panel and the nav run under the aside column on a portrait tablet", () => {
      render(<MatchStageTemplate {...base} panel={<div />} aside={<div />} />);
      const middle = screen.getByTestId("match-panel").parentElement!;
      expect(declarationsOf(middle, media.tabletPortrait)).toContain('"stage aside" "panel panel" "rail rail"');
    });

    it("splits the portrait phone in equal halves with panelHalf", () => {
      render(<MatchStageTemplate {...base} panel={<div />} panelHalf />);
      expect(emittedCss()).toContain("minmax(0, 1fr) minmax(0, 1fr) 56px");
    });

    it("caps the sheet box at 420 px and leaves the map 300 px", () => {
      render(<MatchStageTemplate {...base} sheet={<div />} />);
      expect(emittedCss()).toContain("clamp(340px, calc(100% - 300px), 420px)");
    });

    it("never lets the sheet box exceed the stage width", () => {
      render(<MatchStageTemplate {...base} sheet={<div />} />);
      expect(emittedCss()).toContain("max-width:100%;");
    });
  });

  describe("stacked up to 1279 px in portrait, side columns otherwise", () => {
    const base = { topbar: <div />, rail: <div />, stage: <div />, columnWidth: MASTER_COLUMN_WIDTH };

    it("lays the side grids and the upright rail under media.side, never under tabletUp or railUp", () => {
      const { container } = render(
        <MatchStageTemplate {...base} panel={<div />} queue={<div />} aside={<div />} columnWidth={MASTER_COLUMN_WIDTH} />,
      );
      const middle = screen.getByTestId("match-panel").parentElement!;
      const rail = container.querySelector("nav")!;
      expect(declarationsOf(middle, media.side)).toContain('"rail panel stage aside" "rail queue stage aside"');
      expect(lastValue(declarationsOf(rail, media.side), "flex-direction")).toBe("column");
      for (const el of [middle, rail, screen.getByTestId("match-panel"), screen.getByTestId("match-queue")]) {
        expect(declarationsOf(el, media.tabletUp)).toBe("");
        expect(declarationsOf(el, media.railUp)).toBe("");
      }
    });

    it("uses the single-column grid for the player under media.side", () => {
      render(<MatchStageTemplate {...base} panel={<div />} aside={<div />} columnWidth={PLAYER_COLUMN_WIDTH} />);
      const middle = screen.getByTestId("match-panel").parentElement!;
      expect(declarationsOf(middle, media.side)).toContain('grid-template-areas:"rail panel stage aside";');
    });

    it("keeps the portrait tablet's panel at the bottom, without a column width", () => {
      render(<MatchStageTemplate {...base} panel={<div />} aside={<div />} columnWidth={PLAYER_COLUMN_WIDTH} />);
      expect(declarationsOf(screen.getByTestId("match-panel"), media.tabletPortrait)).toBe("");
    });

    it("shows the panel scrim only when stacked", () => {
      render(<MatchStageTemplate {...base} panel={<div />} panelOpen panelDismissible onDismissPanel={() => {}} />);
      const scrim = screen.getByTestId("panel-scrim");
      expect(lastValue(declarationsOf(scrim, media.side), "display")).toBe("none");
      expect(declarationsOf(scrim, media.tabletPortrait)).toBe("");
    });
  });

  describe("fixed column widths", () => {
    const base = { topbar: <div />, rail: <div />, stage: <div />, columnWidth: MASTER_COLUMN_WIDTH };

    it("gives the master's panel and queue the column width on side screens and the landscape phone", () => {
      render(<MatchStageTemplate {...base} panel={<div />} queue={<div />} columnWidth={MASTER_COLUMN_WIDTH} />);
      const panel = screen.getByTestId("match-panel");
      const queue = screen.getByTestId("match-queue");
      expect(lastValue(declarationsOf(panel, media.side), "width")).toBe("320px");
      expect(lastValue(declarationsOf(panel, media.landscapePhone), "width")).toBe("320px");
      expect(lastValue(declarationsOf(panel, media.asideUp), "width")).toBe("320px");
      expect(lastValue(declarationsOf(queue, media.side), "width")).toBe("320px");
      expect(lastValue(declarationsOf(queue, media.landscapePhone), "width")).toBe("320px");
      expect(lastValue(declarationsOf(queue, media.wideUp), "width")).toBe("240px");
    });

    it("gives the player's panel the column width on side screens and the landscape phone", () => {
      render(<MatchStageTemplate {...base} panel={<div />} columnWidth={PLAYER_COLUMN_WIDTH} />);
      const panel = screen.getByTestId("match-panel");
      expect(lastValue(declarationsOf(panel, media.side), "width")).toBe("340px");
      expect(lastValue(declarationsOf(panel, media.asideUp), "width")).toBe("340px");
      expect(lastValue(declarationsOf(panel, media.landscapePhone), "width")).toBe("340px");
    });

    it("widens the player's sheet tab to 420 px only from asideUp", () => {
      render(<MatchStageTemplate {...base} panel={<div />} panelWide columnWidth={PLAYER_COLUMN_WIDTH} />);
      const panel = screen.getByTestId("match-panel");
      expect(lastValue(declarationsOf(panel, media.side), "width")).toBe("340px");
      expect(lastValue(declarationsOf(panel, media.asideUp), "width")).toBe("420px");
    });

    it("makes the Histórico 280 px by default and 200 px only where the map would be left under 320 px", () => {
      render(<MatchStageTemplate {...base} panel={<div />} queue={<div />} aside={<div />} />);
      const aside = screen.getByTestId("match-aside");
      expect(lastValue(declarationsOf(aside, media.side), "width")).toBe("280px");
      expect(lastValue(declarationsOf(aside, media.landscapePhone), "width")).toBe("280px");
      expect(lastValue(declarationsOf(aside, media.tabletPortrait), "width")).toBe("280px");
      expect(lastValue(declarationsOf(aside, media.asideNarrow(MASTER_COLUMN_WIDTH)), "width")).toBe("200px");
    });

    it("counts the player's column for the narrow Histórico", () => {
      render(<MatchStageTemplate {...base} panel={<div />} aside={<div />} columnWidth={PLAYER_COLUMN_WIDTH} />);
      const aside = screen.getByTestId("match-aside");
      expect(lastValue(declarationsOf(aside, media.asideNarrow(PLAYER_COLUMN_WIDTH)), "width")).toBe("200px");
      expect(declarationsOf(aside, media.asideNarrow(MASTER_COLUMN_WIDTH))).toBe("");
    });

    it("narrows the Histórico by the queue column too in two columns, declared after", () => {
      render(<MatchStageTemplate {...base} panel={<div />} queue={<div />} aside={<div />} />);
      const at = `@media ${LANDSCAPE_TWO_COLUMN_QUERY} and ${asideNarrowQuery(QUEUE_COLUMN_WIDTH + MASTER_COLUMN_WIDTH)}`;
      expect(lastValue(declarationsOf(screen.getByTestId("match-aside"), at), "width")).toBe("200px");
    });

    it("lays fila and painel side by side on a low, wide landscape phone", () => {
      render(<MatchStageTemplate {...base} panel={<div />} queue={<div />} aside={<div />} sheet={<div />} sheetOpen />);
      const middle = screen.getByTestId("match-panel").parentElement!;
      const rules = declarationsOf(middle, media.landscapeTwoColumns);
      expect(rules).toContain('"rail queue panel stage aside"');
      // A coluna do painel é `auto`: a ficha de 340 a alarga em vez de vazar sobre o mapa.
      expect(lastValue(rules, "grid-template-columns")).toBe("72px 240px auto minmax(0, 1fr) auto");
      const queue = declarationsOf(screen.getByTestId("match-queue"), media.landscapeTwoColumns);
      expect(lastValue(queue, "width")).toBe("240px");
      expect(lastValue(queue, "display")).toBe("block");
      expect(lastValue(queue, "border-top")).toBe("none");
      // Com a ficha aberta o celular deitado esconde a fila; em duas colunas ela volta (declarada depois).
      expect(lastValue(declarationsOf(screen.getByTestId("match-queue"), media.landscapePhone), "display")).toBe("none");
    });

    it("lays a 200 px fila and a 280 px painel side by side in the compact two columns", () => {
      render(<MatchStageTemplate {...base} panel={<div />} queue={<div />} aside={<div />} sheet={<div />} sheetOpen />);
      const middle = screen.getByTestId("match-panel").parentElement!;
      const rules = declarationsOf(middle, media.landscapeTwoColumnsCompact);
      expect(rules).toContain('"rail queue panel stage aside"');
      expect(lastValue(rules, "grid-template-columns")).toBe("72px 200px auto minmax(0, 1fr) auto");
      const queue = declarationsOf(screen.getByTestId("match-queue"), media.landscapeTwoColumnsCompact);
      expect(lastValue(queue, "width")).toBe("200px");
      expect(lastValue(queue, "display")).toBe("block");
      expect(lastValue(queue, "border-top")).toBe("none");
      expect(lastValue(declarationsOf(screen.getByTestId("match-panel"), media.landscapeTwoColumnsCompact), "width")).toBe("280px");
    });

    it("keeps the width button rendered and visible for the player (no queue) at the compact size", () => {
      render(<MatchStageTemplate {...base} panel={<div />} aside={<div />} asideMode="expanded" onToggleAsideWidth={() => {}} columnWidth={PLAYER_COLUMN_WIDTH} />);
      const button = screen.getByRole("button", { name: "Reduzir o Histórico" });
      expect(declarationsOf(button, media.landscapeTwoColumnsCompact)).toBe("");
    });

    it("keeps the player's grid out of the two-column rule", () => {
      render(<MatchStageTemplate {...base} panel={<div />} aside={<div />} columnWidth={PLAYER_COLUMN_WIDTH} />);
      const middle = screen.getByTestId("match-panel").parentElement!;
      expect(declarationsOf(middle, media.landscapeTwoColumns)).toBe("");
      expect(declarationsOf(middle, media.stackedWide)).toBe("");
    });

    it("puts the master's queue left of the bottom panel in the wide stack", () => {
      render(<MatchStageTemplate {...base} panel={<div />} queue={<div />} aside={<div />} panelHalf />);
      const middle = screen.getByTestId("match-panel").parentElement!;
      const rules = declarationsOf(middle, media.stackedWide);
      expect(rules).toContain('"stage stage aside" "queue panel panel" "rail rail rail"');
      expect(rules).toContain("grid-template-columns:320px minmax(0, 1fr) auto");
      expect(rules).toContain("minmax(0, 1fr) minmax(0, 1fr) 56px");
      const queue = declarationsOf(screen.getByTestId("match-queue"), media.stackedWide);
      expect(lastValue(queue, "display")).toBe("block");
      expect(lastValue(queue, "width")).toBe("320px");
    });

    it("docks the Histórico as a 280 px column without a shadow on a portrait tablet", () => {
      render(<MatchStageTemplate {...base} panel={<div />} aside={<div />} />);
      const rules = declarationsOf(screen.getByTestId("match-aside"), media.tabletPortrait);
      expect(lastValue(rules, "width")).toBe("280px");
      expect(lastValue(rules, "position")).toBe("relative");
      expect(lastValue(rules, "grid-area")).toBe("aside");
      expect(lastValue(rules, "box-shadow")).toBe("none");
    });

    it("hides the Histórico scrim on a portrait tablet and with side columns", () => {
      render(<MatchStageTemplate {...base} aside={<div />} asideMode="docked" onDismissAside={() => {}} />);
      const scrim = screen.getByTestId("aside-scrim");
      expect(lastValue(declarationsOf(scrim, media.tabletPortrait), "display")).toBe("none");
      expect(lastValue(declarationsOf(scrim, media.side), "display")).toBe("none");
    });

    it("keeps the portrait-phone Histórico a drawer of at most 280 px, with a shadow only there", () => {
      render(<MatchStageTemplate {...base} aside={<div />} />);
      const aside = screen.getByTestId("match-aside");
      expect(lastValue(declarationsOf(aside), "width")).toBe("min(86%, 280px)");
      expect(lastValue(declarationsOf(aside), "box-shadow")).not.toBe("none");
      expect(lastValue(declarationsOf(aside, media.side), "box-shadow")).toBe("none");
      expect(lastValue(declarationsOf(aside, media.landscapePhone), "box-shadow")).toBe("none");
    });
  });

  describe("the sheet in place of the column", () => {
    const base = {
      topbar: <div />,
      rail: <div />,
      stage: <div />,
      panel: <div />,
      queue: <div />,
      sheet: <div />,
      columnWidth: MASTER_COLUMN_WIDTH,
    };

    it("docks the open sheet in the left column below asideUp and on the landscape phone", () => {
      render(<MatchStageTemplate {...base} sheetOpen />);
      const sheet = screen.getByTestId("match-sheet-zone");
      for (const at of [media.sideBelowAsideUp, media.landscapePhone]) {
        const rules = declarationsOf(sheet, at);
        expect(lastValue(rules, "grid-column")).toBe("2");
        // O stylis compacta `1 / -1` ao emitir.
        expect(lastValue(rules, "grid-row")).toBe("1/-1");
        expect(lastValue(rules, "width")).toBe("340px");
        expect(lastValue(rules, "position")).toBe("relative");
        expect(lastValue(rules, "inset")).toBe("auto");
        expect(lastValue(rules, "border-radius")).toBe("0");
        expect(lastValue(rules, "box-shadow")).toBe("none");
        expect(lastValue(rules, "border-right")).toBe(`1px solid ${colors.surfaceInput}`);
        expect(lastValue(rules, "padding-bottom")).toBe("0");
      }
    });

    it("hides the panel and the queue while the docked sheet is open", () => {
      render(<MatchStageTemplate {...base} sheetOpen />);
      for (const zone of [screen.getByTestId("match-panel"), screen.getByTestId("match-queue")]) {
        expect(lastValue(declarationsOf(zone, media.sideBelowAsideUp), "display")).toBe("none");
        expect(lastValue(declarationsOf(zone, media.landscapePhone), "display")).toBe("none");
      }
    });

    it("keeps the panel and the queue while the sheet is closed", () => {
      render(<MatchStageTemplate {...base} />);
      expect(declarationsOf(screen.getByTestId("match-panel"), media.sideBelowAsideUp)).not.toContain("display:none");
      expect(lastValue(declarationsOf(screen.getByTestId("match-queue"), media.landscapePhone), "display")).toBe("block");
    });

    it("takes only the panel column (3) in the compact two columns too", () => {
      render(<MatchStageTemplate {...base} sheetOpen />);
      const rules = declarationsOf(screen.getByTestId("match-sheet-zone"), media.landscapeTwoColumnsCompact);
      expect(lastValue(rules, "grid-column")).toBe("3");
      expect(lastValue(rules, "width")).toBe("340px");
    });

    it("takes only the panel column (3) in two columns, keeping the queue", () => {
      render(<MatchStageTemplate {...base} sheetOpen />);
      const rules = declarationsOf(screen.getByTestId("match-sheet-zone"), media.landscapeTwoColumns);
      expect(lastValue(rules, "grid-column")).toBe("3");
      expect(lastValue(rules, "width")).toBe("340px");
    });

    it("keeps the sheet a sheet (with its close X) on a portrait tablet", () => {
      render(<MatchStageTemplate {...base} sheetOpen onDismissSheet={() => {}} />);
      expect(declarationsOf(screen.getByTestId("match-sheet-zone"), media.tabletPortrait)).toBe("");
      expect(declarationsOf(screen.getByTestId("match-panel"), media.tabletPortrait)).not.toContain("display:none");
      const closeX = screen.getByRole("button", { name: "Fechar a ficha" });
      expect(declarationsOf(closeX, media.tabletPortrait)).toBe("");
      expect(lastValue(declarationsOf(closeX, media.side), "display")).toBe("none");
    });

    it("keeps the sheet box beside the column from asideUp", () => {
      render(<MatchStageTemplate {...base} sheetOpen />);
      const rules = declarationsOf(screen.getByTestId("match-sheet-zone"), media.asideUp);
      expect(lastValue(rules, "grid-area")).toBe("stage");
      expect(lastValue(rules, "width")).toBe("clamp(340px, calc(100% - 300px), 420px)");
      expect(lastValue(rules, "box-shadow")).not.toBe("none");
      expect(lastValue(declarationsOf(screen.getByTestId("match-panel"), media.asideUp), "display")).toBeUndefined();
    });

    it("keeps the map tap that closes the docked sheet", () => {
      const onDismissSheet = vi.fn();
      render(<MatchStageTemplate {...base} sheetOpen onDismissSheet={onDismissSheet} />);
      fireEvent.click(screen.getByTestId("sheet-scrim"));
      expect(onDismissSheet).toHaveBeenCalledTimes(1);
    });
  });

  describe("scrollbars", () => {
    const base = { topbar: <div />, rail: <div />, stage: <div />, columnWidth: MASTER_COLUMN_WIDTH };
    const earthThumb = (el: Element, scope = "") =>
      Array.from(el.classList).some((cls) =>
        new RegExp(`\\.${cls}${scope}::-webkit-scrollbar-thumb[^{]*\\{background:${scrollbarPalettes.earth.thumb}`).test(emittedCss()),
      );

    it("uses the earth palette in the panel, the queue and the Histórico", () => {
      render(<MatchStageTemplate {...base} panel={<div />} queue={<div />} aside={<div data-testid="aside-content" />} />);
      expect(earthThumb(screen.getByTestId("match-panel"))).toBe(true);
      expect(earthThumb(screen.getByTestId("match-queue"))).toBe(true);
      expect(earthThumb(screen.getByTestId("aside-content").parentElement!)).toBe(true);
    });

    it("leaves the sheet (box or column) with the dark palette", () => {
      render(<MatchStageTemplate {...base} panel={<div />} panelWide sheet={<div />} sheetOpen />);
      expect(earthThumb(screen.getByTestId("match-panel"))).toBe(false);
      expect(earthThumb(screen.getByTestId("match-sheet-zone"))).toBe(false);
    });
  });

  describe("the panel as a card over the map", () => {
    const base = {
      topbar: <div />,
      rail: <div />,
      stage: <div data-testid="stage-content" />,
      panel: <div />,
      columnWidth: PLAYER_COLUMN_WIDTH,
    };
    const stageZone = () => screen.getByTestId("stage-content").parentElement!;

    const zone = () => screen.getByTestId("match-panel");
    const spacer = () => zone().children[0];
    const surface = () => zone().children[1];

    // O jsdom mede tudo 0, e o ResizeObserver falso nunca dispara: as medidas saem daqui, na
    // fase de layout do próprio commit.
    let content = 300;
    let stage = 600;
    let width = 350;
    let restoreMotion = () => {};
    /** Onde começa o que fica abaixo da dobra, em px do topo do conteúdo. */
    let fold = 0;
    beforeEach(() => {
      content = 300;
      fold = 0;
      stage = 600;
      width = 350;
      vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockImplementation(function (this: HTMLElement) {
        return this === spacer() ? stage : content;
      });
      vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockImplementation(() => width);
      // O jsdom não tem quadros: fora do bloco de movimento, o cartão abre e fecha de uma vez.
      restoreMotion = mockReducedMotion(true);
    });
    afterEach(() => {
      restoreMotion();
      vi.useRealTimers();
      vi.restoreAllMocks();
      vi.unstubAllGlobals();
    });

    it("scrolls the player's panel as a card over the map when stacked", () => {
      render(<MatchStageTemplate {...base} panelCard />);
      const rules = declarationsOf(zone());
      expect(lastValue(rules, "position")).toBe("absolute");
      expect(lastValue(rules, "inset")).toBe("0");
      expect(lastValue(rules, "z-index")).toBe("45");
      expect(lastValue(rules, "max-height")).toBe("none");
      expect(lastValue(rules, "overflow-y")).toBe("auto");
      expect(lastValue(rules, "overflow-x")).toBe("hidden");
      expect(lastValue(rules, "overscroll-behavior")).toBe("contain");
      expect(lastValue(rules, "display")).toBe("flex");
      expect(lastValue(rules, "flex-direction")).toBe("column");
      // A janela da rolagem é transparente e o mapa por baixo dela continua do mapa; o cartão, não.
      expect(lastValue(rules, "pointer-events")).toBe("none");
      expect(lastValue(rules, "background")).toBe("transparent");
      expect(lastValue(rules, "border-top")).toBe("none");

      expect(lastValue(declarationsOf(spacer()), "flex")).toBe("0 0 calc(100% - 56px)");
      const card = declarationsOf(surface());
      expect(lastValue(card, "display")).toBe("block");
      // Nunca abaixo da mínima (96) e nunca além do fim do conteúdo + 24.
      expect(lastValue(card, "min-height")).toBe("152px");
      expect(lastValue(card, "pointer-events")).toBe("auto");
      expect(lastValue(card, "margin")).toBe("0 12px");
      expect(lastValue(card, "padding-bottom")).toBe("80px");
      expect(lastValue(card, "background")).toBe(colors.surfaceSidebar);
      expect(lastValue(card, "border-radius")).toBe("22px 22px 0 0");
      expect(lastValue(card, "box-shadow")).toBe(`0 -6px 24px ${colors.shadowStrong}`);
    });

    it("spans the sheet area even beside the docked history on a portrait tablet", () => {
      render(<MatchStageTemplate {...base} panelCard aside={<div />} sheet={<div />} />);
      const sheet = screen.getByTestId("match-sheet-zone");
      for (const window of [zone(), sheet]) {
        expect(lastValue(declarationsOf(window), "position")).toBe("absolute");
        expect(lastValue(declarationsOf(window), "inset")).toBe("0");
        expect(lastValue(declarationsOf(window), "grid-area")).not.toBe("stage");
        expect(lastValue(declarationsOf(window, media.tabletPortrait), "grid-area")).toBeUndefined();
        const paper = window.children[1];
        expect(lastValue(declarationsOf(paper), "margin")).toBe("0 12px");
        expect(lastValue(declarationsOf(paper, media.tabletPortrait), "margin")).toBe("0 16px");
      }
    });

    it("counts a bigger circle on a wide card", () => {
      width = 713;
      const onPanelCover = vi.fn();
      render(<MatchStageTemplate {...base} panelCard onPanelCover={onPanelCover} />);
      expect(onPanelCover).toHaveBeenLastCalledWith(300 + headOverhang(713));
      expect(headOverhang(713)).toBeGreaterThan(headOverhang(350));
    });

    it("hides the closed card everywhere", () => {
      render(<MatchStageTemplate {...base} panelCard panelOpen={false} />);
      const panel = screen.getByTestId("match-panel");
      expect(lastValue(declarationsOf(panel), "display")).toBe("none");
      expect(lastValue(declarationsOf(panel, media.side), "display")).toBe("none");
      expect(lastValue(declarationsOf(panel, media.landscapePhone), "display")).toBe("none");
    });

    it("panel zone is hidden right after closing when nothing is measured", () => {
      // O jsdom sem medida (`offsetHeight` 0) e com movimento permitido: não há o que animar.
      vi.restoreAllMocks();
      const restore = mockReducedMotion(false);
      const { rerender } = render(<MatchStageTemplate {...base} panelCard panelOpen />);
      expect(screen.getByTestId("match-panel")).toHaveAttribute("data-open", "true");
      rerender(<MatchStageTemplate {...base} panelCard panelOpen={false} />);
      const panel = screen.getByTestId("match-panel");
      expect(panel).toHaveAttribute("data-open", "false");
      expect(panel).not.toHaveAttribute("data-closing");
      restore();
    });

    it("puts the card panel back in its column under media.side", () => {
      render(<MatchStageTemplate {...base} panelCard />);
      const panel = screen.getByTestId("match-panel");
      for (const at of [media.side, media.landscapePhone]) {
        const rules = declarationsOf(panel, at);
        expect(lastValue(rules, "grid-area")).toBe("panel");
        expect(lastValue(rules, "position")).toBe("static");
        expect(lastValue(rules, "z-index")).toBe("auto");
        expect(lastValue(rules, "inset")).toBe("auto");
        expect(lastValue(rules, "max-height")).toBe("none");
        expect(lastValue(rules, "pointer-events")).toBe("auto");
        expect(lastValue(rules, "background")).toBe(colors.surfaceSidebar);
        expect(lastValue(rules, "display")).toBe("block");
        expect(lastValue(rules, "border-right")).toBe(`1px solid ${colors.surfaceInput}`);
        expect(lastValue(rules, "width")).toBe("340px");
      }
      // O cartão some da árvore de caixas: a coluna rola como sempre.
      expect(lastValue(declarationsOf(spacer(), media.side), "display")).toBe("none");
      expect(lastValue(declarationsOf(surface(), media.side), "display")).toBe("contents");
      expect(lastValue(declarationsOf(surface().children[0], media.side), "display")).toBe("contents");
    });

    it("never remounts the panel when the card becomes a column", () => {
      const { rerender } = render(<MatchStageTemplate {...base} panel={<input data-testid="field" />} panelCard />);
      const field = screen.getByTestId("field");
      rerender(<MatchStageTemplate {...base} panel={<input data-testid="field" />} />);
      expect(screen.getByTestId("field")).toBe(field);
    });

    it("gives the head (circle and bars) to the card only where the card drags", () => {
      const { rerender } = render(<MatchStageTemplate {...base} panelCard />);
      const head = (at?: string) => lastValue(declarationsOf(surface(), at), "--head-events");
      expect(head()).toBe("auto");
      expect(head(media.side)).toBe("none");
      rerender(<MatchStageTemplate {...base} />);
      expect(head()).toBe("none");
    });

    it("still gives its column to the docked sheet", () => {
      render(<MatchStageTemplate {...base} panelCard sheet={<div />} sheetOpen />);
      const panel = screen.getByTestId("match-panel");
      expect(lastValue(declarationsOf(panel, media.sideBelowAsideUp), "display")).toBe("none");
      expect(lastValue(declarationsOf(panel, media.landscapePhone), "display")).toBe("none");
    });

    it("keeps the pushed panel without panelCard", () => {
      const { container } = render(<MatchStageTemplate {...base} />);
      const rules = declarationsOf(screen.getByTestId("match-panel"));
      expect(lastValue(rules, "grid-area")).toBe("panel");
      expect(lastValue(rules, "display")).toBe("block");
      expect(lastValue(rules, "height")).toBeUndefined();
      expect(lastValue(rules, "pointer-events")).toBeUndefined();
      expect(lastValue(declarationsOf(spacer()), "display")).toBe("none");
      expect(lastValue(declarationsOf(surface()), "display")).toBe("contents");
      expect(lastValue(declarationsOf(surface().children[0]), "display")).toBe("contents");
      expect(lastValue(declarationsOf(screen.getByTestId("match-panel"), media.side), "grid-area")).toBeUndefined();
      const nav = declarationsOf(container.querySelector("nav")!);
      expect(lastValue(nav, "background")).toBe(colors.surfaceSidebar);
      expect(lastValue(nav, "border-top")).toBe(`1px solid ${colors.surfaceInput}`);
      expect(stageZone().style.getPropertyValue("--panel-cover")).toBe("");
    });

    it("paints the notched nav transparent only while the card is open", () => {
      const { container, rerender } = render(<MatchStageTemplate {...base} panelCard />);
      const nav = container.querySelector("nav")!;
      const background = (at?: string) => lastValue(declarationsOf(nav, at), "background");
      expect(background()).toBe("transparent");
      expect(lastValue(declarationsOf(nav), "border-top")).toBe("none");
      rerender(<MatchStageTemplate {...base} panelCard panelOpen={false} />);
      expect(background()).toBe(colors.surfaceNav);
      for (const open of [true, false]) {
        rerender(<MatchStageTemplate {...base} panelCard panelOpen={open} />);
        expect(background(media.side)).toBe(colors.surfaceSidebar);
        expect(background(media.landscapePhone)).toBe(colors.surfaceSidebar);
        // Sem cartão, a transição de cor global (ResetStyle) volta.
        for (const at of [media.side, media.landscapePhone]) {
          expect(lastValue(declarationsOf(nav, at), "transition")).toBe("color 200ms,background-color 200ms");
        }
      }
    });

    it("reports the visible card height and lifts what sits at the bottom of the map", () => {
      const onPanelCover = vi.fn();
      render(<MatchStageTemplate {...base} panelCard onPanelCover={onPanelCover} />);
      expect(onPanelCover).toHaveBeenLastCalledWith(300 + headOverhang(350));
      expect(stageZone().style.getPropertyValue("--panel-cover")).toBe(`${300 + headOverhang(350)}px`);
      expect(lastValue(declarationsOf(stageZone()), "--stage-bottom-inset")).toBe("var(--panel-cover, 0px)");
      expect(lastValue(declarationsOf(stageZone(), media.side), "--stage-bottom-inset")).toBe("0px");
    });

    it("reports the height in the layout phase, before the passive effects of the map", () => {
      const order: string[] = [];
      function Stage() {
        useEffect(() => {
          order.push("map effect");
        }, []);
        return null;
      }
      render(
        <MatchStageTemplate
          {...base}
          stage={<Stage />}
          panelCard
          onPanelCover={(px) => order.push(`card ${px}`)}
        />,
      );
      expect(order).toEqual([`card ${300 + headOverhang(350)}`, "map effect"]);
    });

    it("reports a new height on the next commit, without calling back when it is the same", () => {
      const onPanelCover = vi.fn();
      const { rerender } = render(<MatchStageTemplate {...base} panelCard onPanelCover={onPanelCover} />);
      const before = onPanelCover.mock.calls.length;
      rerender(<MatchStageTemplate {...base} panelCard onPanelCover={onPanelCover} />);
      expect(onPanelCover).toHaveBeenCalledTimes(before);
      content = 220;
      rerender(<MatchStageTemplate {...base} panelCard onPanelCover={onPanelCover} />);
      expect(onPanelCover).toHaveBeenLastCalledWith(220 + headOverhang(350));
    });

    it.each([
      { panelCard: true, panelOpen: true },
      { panelCard: true, panelOpen: false },
      { panelCard: false, panelOpen: false },
    ])("reserves the same player footer with $panelCard card mode and panelOpen=$panelOpen", (state) => {
      render(<MatchStageTemplate {...base} {...state} playerRail aside={<div data-testid="history" />} />);
      const middle = zone().parentElement!;
      expect(lastValue(declarationsOf(middle), "grid-template-rows")).toBe("minmax(0, 1fr) auto 66px");
      expect(lastValue(declarationsOf(screen.getByTestId("match-aside")), "bottom")).toBe("66px");
      const history = screen.getByTestId("history").parentElement!;
      expect(lastValue(declarationsOf(history, media.tabletPortrait), "padding-bottom")).toBeUndefined();
    });

    it("reports zero card height while closed", () => {
      const onPanelCover = vi.fn();
      const { rerender } = render(
        <MatchStageTemplate {...base} panelCard panelOpen={false} onPanelCover={onPanelCover} />,
      );
      expect(onPanelCover).toHaveBeenLastCalledWith(0);
      expect(lastValue(declarationsOf(stageZone()), "--stage-bottom-inset")).toBe("0px");
      rerender(<MatchStageTemplate {...base} panelCard onPanelCover={onPanelCover} />);
      expect(onPanelCover).toHaveBeenLastCalledWith(300 + headOverhang(350));
      rerender(<MatchStageTemplate {...base} onPanelCover={onPanelCover} />);
      expect(onPanelCover).toHaveBeenLastCalledWith(0);
    });

    /** Um quadro de rolagem feito pela pessoa (ou pelo navegador, sem `touch`). */
    const scrollTo = (top: number, touch = true) => {
      if (touch) fireEvent.pointerDown(surface());
      zone().scrollTop = top;
      act(() => {
        fireEvent.scroll(zone());
        vi.advanceTimersByTime(20);
      });
    };
    const settle = () => act(() => vi.advanceTimersByTime(200));
    const fakeTimers = () => vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "requestAnimationFrame", "cancelAnimationFrame"] });

    describe("open and close motion", () => {
      const frame = (ms = 16) => act(() => vi.advanceTimersByTime(ms));
      const play = (ms: number) => {
        for (let t = 0; t < ms; t += 16) frame();
      };
      beforeEach(() => {
        fakeTimers();
        restoreMotion();
        restoreMotion = mockReducedMotion(false);
      });

      it("slides up from the footer, decelerating, to the initial height", () => {
        render(<MatchStageTemplate {...base} panelCard />);
        expect(zone().scrollTop).toBe(0);
        const seen = [0];
        for (let i = 0; i < 12; i++) {
          frame();
          seen.push(zone().scrollTop);
        }
        expect(seen.every((v, i) => i === 0 || v >= seen[i - 1])).toBe(true);
        // Rápida no começo: o primeiro passo é maior que o último antes de parar.
        expect(seen[2] - seen[1]).toBeGreaterThan(seen[10] - seen[9]);
        play(400);
        expect(zone().scrollTop).toBe(300);
      });

      it("keeps the zone shown while it slides down and hides it at the end", () => {
        const { rerender } = render(<MatchStageTemplate {...base} panelCard />);
        play(400);
        rerender(<MatchStageTemplate {...base} panelCard panelOpen={false} />);
        expect(zone()).toHaveAttribute("data-open", "true");
        expect(zone()).toHaveAttribute("data-closing", "true");
        play(112);
        expect(zone().scrollTop).toBeGreaterThan(0);
        expect(zone().scrollTop).toBeLessThan(300);
        play(300);
        expect(zone()).toHaveAttribute("data-open", "false");
        expect(zone()).not.toHaveAttribute("data-closing");
        expect(zone().scrollTop).toBe(0);
      });

      it("keeps the raised footer notched until the card finishes sliding down", () => {
        const onCardShownChange = vi.fn();
        const { container, rerender } = render(
          <MatchStageTemplate {...base} panelCard onCardShownChange={onCardShownChange} />,
        );
        play(400);
        const nav = container.querySelector("nav")!;
        const background = () => lastValue(declarationsOf(nav), "background");
        expect(background()).toBe("transparent");
        expect(onCardShownChange).toHaveBeenLastCalledWith(true);
        rerender(<MatchStageTemplate {...base} panelCard panelOpen={false} onCardShownChange={onCardShownChange} />);
        play(112);
        expect(zone().scrollTop).toBeGreaterThan(0);
        expect(background()).toBe("transparent");
        expect(onCardShownChange).toHaveBeenLastCalledWith(true);
        play(300);
        expect(zone().scrollTop).toBe(0);
        expect(background()).toBe(colors.surfaceNav);
        expect(onCardShownChange).toHaveBeenLastCalledWith(false);
      });

      it("continues a drag collapse from where the finger left the card, strictly going down", () => {
        const onCollapseCard = vi.fn();
        const { rerender } = render(<MatchStageTemplate {...base} panelCard onCollapseCard={onCollapseCard} />);
        play(400);
        scrollTo(40);
        // A página fecha já, no começo da descida (as travas dela valem desde aqui).
        expect(onCollapseCard).toHaveBeenCalledTimes(1);
        rerender(<MatchStageTemplate {...base} panelCard panelOpen={false} onCollapseCard={onCollapseCard} />);
        // O dedo ainda na tela levou a rolagem nativa para baixo do ponto em que a descida começou.
        zone().scrollTop = 30;
        const seen: number[] = [];
        for (let i = 0; i < 6; i++) {
          act(() => vi.advanceTimersByTime(16));
          seen.push(zone().scrollTop);
        }
        expect(seen[0]).toBeLessThan(30);
        // Desce sempre até sumir; no fim, ainda andando (sem rabo parado).
        expect(seen.every((v, i) => i === 0 || v < seen[i - 1] || v === 0)).toBe(true);
        expect(seen[seen.length - 1]).toBe(0);
        expect(onCollapseCard).toHaveBeenCalledTimes(1);
      });

      it("goes on sliding a card dragged under the minimum in that same frame, at the finger's speed, without a pause", () => {
        // O relógio da página também: a velocidade sai dos quadros da rolagem.
        vi.useFakeTimers({
          toFake: ["setTimeout", "clearTimeout", "requestAnimationFrame", "cancelAnimationFrame", "performance"],
        });
        const onCollapseCard = vi.fn();
        const { rerender } = render(<MatchStageTemplate {...base} panelCard onCollapseCard={onCollapseCard} />);
        play(400);
        fireEvent.pointerDown(surface());
        // O dedo desce a ~1 px/ms: 16 px por quadro.
        const dragFrame = (top: number) => {
          zone().scrollTop = top;
          act(() => {
            fireEvent.scroll(zone());
            vi.advanceTimersByTime(16);
          });
        };
        for (let top = 292; top >= 100; top -= 16) dragFrame(top);
        expect(onCollapseCard).not.toHaveBeenCalled();
        dragFrame(84);
        // No mesmo quadro já continua o passo do dedo, e a página fecha já (as travas dela valem desde aqui).
        expect(onCollapseCard).toHaveBeenCalledTimes(1);
        expect(84 - zone().scrollTop).toBeGreaterThan(10);
        expect(84 - zone().scrollTop).toBeLessThanOrEqual(17);
        const handed = zone().scrollTop;
        rerender(<MatchStageTemplate {...base} panelCard panelOpen={false} onCollapseCard={onCollapseCard} />);
        // O commit que fecha não recomeça nem salta: a descida segue de onde está.
        expect(zone().scrollTop).toBe(handed);
        expect(zone()).toHaveAttribute("data-closing");
        const seen = [84, handed];
        for (let i = 0; i < 30; i++) {
          frame();
          seen.push(zone().scrollTop);
        }
        const steps = seen.slice(1).map((v, i) => seen[i] - v);
        // Segue no passo do dedo: nenhum maior que ele, nenhum parado antes de sumir.
        const moving = steps.slice(0, seen.indexOf(0) - 1);
        expect(moving.every((d) => d > 0 && d <= 17)).toBe(true);
        expect(seen.slice(seen.indexOf(0)).every((v) => v === 0)).toBe(true);
        expect(zone()).toHaveAttribute("data-open", "false");
        expect(zone()).not.toHaveAttribute("data-closing");
        expect(onCollapseCard).toHaveBeenCalledTimes(1);
      });

      describe("released by a finger going down", () => {
        beforeEach(() => {
          vi.useFakeTimers({
            toFake: ["setTimeout", "clearTimeout", "requestAnimationFrame", "cancelAnimationFrame", "performance"],
          });
        });
        /** O dedo no cartão, com o instante do evento: a velocidade ao soltar sai dos últimos movimentos. */
        const finger = (type: "touchStart" | "touchMove" | "touchEnd", y: number, t: number) => {
          const el = surface();
          const touches = type === "touchEnd" ? [] : [{ identifier: 0, target: el, clientY: y }];
          const e = createEvent[type](el, { touches });
          Object.defineProperty(e, "timeStamp", { value: t });
          act(() => void fireEvent(el, e));
        };
        /** Arrasta o cartão até `lifted` e solta com o dedo a `speed` px/ms (positiva descendo). */
        const release = (lifted: number, speed: number) => {
          fireEvent.pointerDown(surface());
          finger("touchStart", 0, 0);
          zone().scrollTop = lifted;
          act(() => {
            fireEvent.scroll(zone());
            vi.advanceTimersByTime(16);
          });
          finger("touchMove", 300, 900);
          finger("touchMove", 300 + speed * 100, 1000);
          finger("touchEnd", 0, 1005);
        };

        it("names the speed from which a release closes the card", () => {
          expect(CARD_FLING_CLOSE_SPEED).toBe(0.5);
        });

        it("closes a card released going down at the flick speed, continuing from the finger, without a pause", () => {
          const onCollapseCard = vi.fn();
          render(<MatchStageTemplate {...base} panelCard onCollapseCard={onCollapseCard} />);
          play(400);
          release(250, 0.7);
          // Já no soltar: o passo do dedo (~11 px), sem esperar a inércia se arrastar até 96; a página fecha já.
          expect(onCollapseCard).toHaveBeenCalledTimes(1);
          expect(zone().style.overflowY).toBe("hidden");
          expect(250 - zone().scrollTop).toBeGreaterThan(8);
          expect(250 - zone().scrollTop).toBeLessThan(14);
          const seen = [250, zone().scrollTop];
          while (zone().scrollTop > 0 && seen.length < 40) {
            frame();
            seen.push(zone().scrollTop);
          }
          const steps = seen.slice(1).map((v, i) => seen[i] - v);
          // Nunca para nem se arrasta: cada passo anda ao menos o primeiro, até sumir.
          expect(steps.slice(0, -1).every((d) => d >= steps[0] - 0.5)).toBe(true);
          expect(seen[seen.length - 1]).toBe(0);
          expect(onCollapseCard).toHaveBeenCalledTimes(1);
        });

        it("never arms the flick when the release did not scroll the card", () => {
          const onCollapseCard = vi.fn();
          render(<MatchStageTemplate {...base} panelCard onCollapseCard={onCollapseCard} />);
          play(400);
          const rest = zone().scrollTop;
          // O dedo desce rápido num controle que come o gesto: a zona não rola.
          fireEvent.pointerDown(surface());
          finger("touchStart", 0, 0);
          finger("touchMove", 300, 900);
          finger("touchMove", 370, 1000);
          finger("touchEnd", 0, 1005);
          // Logo depois, a zona desce um pouco por outra causa: não é um arremesso.
          zone().scrollTop = rest - 12;
          act(() => {
            fireEvent.scroll(zone());
            vi.advanceTimersByTime(16);
          });
          play(200);
          expect(onCollapseCard).not.toHaveBeenCalled();
          expect(zone().scrollTop).toBe(rest - 12);
        });

        it("leaves to the browser a slow release and one going up", () => {
          const onCollapseCard = vi.fn();
          render(<MatchStageTemplate {...base} panelCard onCollapseCard={onCollapseCard} />);
          play(400);
          release(250, 0.4);
          play(200);
          expect(zone().scrollTop).toBe(250);
          expect(zone()).not.toHaveAttribute("data-closing");
          release(200, -1.5);
          play(200);
          expect(zone().scrollTop).toBe(200);
          expect(onCollapseCard).not.toHaveBeenCalled();
        });
      });

      it("never closes a card on a swipe that did not scroll it", () => {
        const onCollapseCard = vi.fn();
        render(<MatchStageTemplate {...base} panelCard onCollapseCard={onCollapseCard} />);
        play(400);
        const rest = zone().scrollTop;
        // O dedo desce rápido num controle que come o gesto: a zona não rola.
        fireEvent.pointerDown(surface());
        fireEvent.touchStart(surface(), { touches: [{ identifier: 0, target: surface(), clientY: 0 }] });
        fireEvent.touchMove(surface(), { touches: [{ identifier: 0, target: surface(), clientY: 200 }] });
        fireEvent.touchEnd(surface(), { touches: [] });
        play(400);
        expect(onCollapseCard).not.toHaveBeenCalled();
        expect(zone().scrollTop).toBe(rest);
      });

      it("writes nothing after being unmounted mid gesture close", () => {
        vi.useFakeTimers({
          toFake: ["setTimeout", "clearTimeout", "requestAnimationFrame", "cancelAnimationFrame", "performance"],
        });
        const onCollapseCard = vi.fn();
        const { unmount } = render(<MatchStageTemplate {...base} panelCard onCollapseCard={onCollapseCard} />);
        play(400);
        fireEvent.pointerDown(surface());
        for (const top of [200, 150, 100, 84]) {
          zone().scrollTop = top;
          act(() => {
            fireEvent.scroll(zone());
            vi.advanceTimersByTime(16);
          });
        }
        const z = zone();
        expect(z.scrollTop).toBeGreaterThan(0);
        expect(onCollapseCard).toHaveBeenCalledTimes(1);
        unmount();
        const left = z.scrollTop;
        play(400);
        expect(z.scrollTop).toBe(left);
        expect(onCollapseCard).toHaveBeenCalledTimes(1);
      });

      it("stops where it is when the person touches the card on the way up", () => {
        render(<MatchStageTemplate {...base} panelCard />);
        play(64);
        const reached = zone().scrollTop;
        expect(reached).toBeGreaterThan(0);
        expect(reached).toBeLessThan(300);
        fireEvent.pointerDown(surface());
        play(400);
        expect(zone().scrollTop).toBe(reached);
      });

      it("keeps rising to the minimum when touched below it, and does not collapse the card", () => {
        const onCollapseCard = vi.fn();
        render(<MatchStageTemplate {...base} panelCard onCollapseCard={onCollapseCard} />);
        frame();
        frame();
        expect(zone().scrollTop).toBeLessThan(96);
        fireEvent.pointerDown(surface());
        act(() => {
          fireEvent.scroll(zone());
        });
        play(400);
        expect(zone().scrollTop).toBeGreaterThanOrEqual(96);
        expect(onCollapseCard).not.toHaveBeenCalled();
        // Dali é da pessoa: a animação não segue até a altura inicial.
        expect(zone().scrollTop).toBeLessThan(300);
        expect(zone().style.overflowY).toBe("");
      });

      it("does not report a cover or lose focus on a page that unmounts while open", () => {
        const onPanelCover = vi.fn();
        const { unmount } = render(<MatchStageTemplate {...base} panelCard onPanelCover={onPanelCover} />);
        play(400);
        onPanelCover.mockClear();
        unmount();
        play(400);
        expect(onPanelCover).not.toHaveBeenCalled();
      });

      it("climbs again from the current height when reopened on the way down", () => {
        const { rerender } = render(<MatchStageTemplate {...base} panelCard />);
        play(400);
        rerender(<MatchStageTemplate {...base} panelCard panelOpen={false} />);
        play(112);
        const reached = zone().scrollTop;
        rerender(<MatchStageTemplate {...base} panelCard />);
        expect(zone()).not.toHaveAttribute("data-closing");
        frame();
        expect(zone().scrollTop).toBeGreaterThanOrEqual(reached);
        play(400);
        // `place` só escreve a rolagem com mais de 1 px de diferença.
        expect(zone().scrollTop).toBeGreaterThan(299);
      });

      it("does not animate with prefers-reduced-motion", () => {
        restoreMotion();
        restoreMotion = mockReducedMotion(true);
        const { rerender } = render(<MatchStageTemplate {...base} panelCard />);
        expect(zone().scrollTop).toBe(300);
        rerender(<MatchStageTemplate {...base} panelCard panelOpen={false} />);
        expect(zone()).toHaveAttribute("data-open", "false");
      });
    });

    it("opens at the content height, up to 46% of the window, and follows it until the person moves it", () => {
      fakeTimers();
      const { rerender } = render(<MatchStageTemplate {...base} panelCard />);
      expect(zone().scrollTop).toBe(300);
      content = 900;
      rerender(<MatchStageTemplate {...base} panelCard />);
      expect(zone().scrollTop).toBe(Math.round(window.innerHeight * 0.46));
      scrollTo(500);
      settle();
      content = 1100;
      rerender(<MatchStageTemplate {...base} panelCard />);
      expect(zone().scrollTop).toBe(500);
      content = 200;
      // Cada abertura começa na inicial.
      rerender(<MatchStageTemplate {...base} panelCard panelOpen={false} />);
      rerender(<MatchStageTemplate {...base} panelCard />);
      expect(zone().scrollTop).toBe(200);
    });

    it("moves the corner of the map at every frame and tells the page only when the card stops", () => {
      fakeTimers();
      content = 900;
      const onPanelCover = vi.fn();
      render(<MatchStageTemplate {...base} panelCard onPanelCover={onPanelCover} />);
      onPanelCover.mockClear();
      scrollTo(320);
      scrollTo(340);
      expect(stageZone().style.getPropertyValue("--panel-cover")).toBe(`${340 + headOverhang(350)}px`);
      expect(onPanelCover).not.toHaveBeenCalled();
      settle();
      expect(onPanelCover.mock.calls).toEqual([[340 + headOverhang(350)]]);
      // Acima de 60% do palco as dicas ficam atrás do cartão.
      scrollTo(600);
      expect(stageZone().style.getPropertyValue("--panel-cover")).toBe(`${360 + headOverhang(350)}px`);
    });

    it("keeps docked tablet history above the settled card even beyond the map inset limit", () => {
      fakeTimers();
      width = 720;
      const props = { ...base, panelCard: true, aside: <div data-testid="history" /> };
      const { rerender } = render(<MatchStageTemplate {...props} />);
      const history = screen.getByTestId("history").parentElement!;
      const bottom = (at?: string) => lastValue(declarationsOf(history, at), "bottom");
      const covered = () => screen.getByTestId("match-aside").style.getPropertyValue("--card-cover");
      expect(bottom(media.tabletPortrait)).toBe("var(--card-cover, 0px)");
      expect(bottom()).toBe("0");
      expect(bottom(media.side)).toBeUndefined();
      // O rodapé já separa os 10 px acima da linha do envio.
      expect(covered()).toBe(`${300 + headOverhang(width) - 10}px`);
      content = 900;
      scrollTo(385);
      expect(covered()).toBe(`${300 + headOverhang(width) - 10}px`);
      settle();
      expect(covered()).toBe(`${385 + headOverhang(width) - 10}px`);
      scrollTo(410);
      settle();
      expect(covered()).toBe(`${410 + headOverhang(width) - 10}px`);
      scrollTo(770);
      settle();
      expect(covered()).toBe("590px"); // O cartão passou do topo, a coluna está toda coberta.
      rerender(<MatchStageTemplate {...props} asideMode="expandedOverDocked" />);
      expect(bottom(media.tabletPortrait)).toBeUndefined();
      rerender(<MatchStageTemplate {...props} panelOpen={false} />);
      expect(bottom(media.tabletPortrait)).toBeUndefined();
    });

    it("collapses when dragged under 96 px", () => {
      fakeTimers();
      const onCollapseCard = vi.fn();
      render(<MatchStageTemplate {...base} panelCard onCollapseCard={onCollapseCard} />);
      scrollTo(96);
      expect(onCollapseCard).not.toHaveBeenCalled();
      scrollTo(90);
      expect(onCollapseCard).toHaveBeenCalledTimes(1);
    });

    it("collapses even when a commit reads the scroll before its frame", () => {
      fakeTimers();
      const onCollapseCard = vi.fn();
      const { rerender } = render(<MatchStageTemplate {...base} panelCard onCollapseCard={onCollapseCard} />);
      fireEvent.pointerDown(surface());
      zone().scrollTop = 40;
      fireEvent.scroll(zone());
      rerender(<MatchStageTemplate {...base} panelCard onCollapseCard={onCollapseCard} />);
      expect(onCollapseCard).not.toHaveBeenCalled();
      act(() => vi.advanceTimersByTime(20));
      expect(onCollapseCard).toHaveBeenCalledTimes(1);
    });

    it("never collapses by itself", () => {
      fakeTimers();
      const onCollapseCard = vi.fn();
      render(<MatchStageTemplate {...base} panelCard onCollapseCard={onCollapseCard} />);
      scrollTo(0, false);
      expect(onCollapseCard).not.toHaveBeenCalled();
    });

    it("collapses by a scroll without pointer, wheel or key that the code did not set", () => {
      fakeTimers();
      const onCollapseCard = vi.fn();
      render(<MatchStageTemplate {...base} panelCard onCollapseCard={onCollapseCard} />);
      scrollTo(200, false);
      expect(onCollapseCard).not.toHaveBeenCalled();
      scrollTo(60, false);
      expect(onCollapseCard).toHaveBeenCalledTimes(1);
    });

    it("still collapses the card by inertia", () => {
      fakeTimers();
      content = 900;
      const onCollapseCard = vi.fn();
      render(<MatchStageTemplate {...base} panelCard onCollapseCard={onCollapseCard} />);
      scrollTo(900);
      fireEvent.touchStart(surface(), { touches: [{ identifier: 0, target: surface() }] });
      scrollTo(700);
      fireEvent.touchEnd(surface(), { touches: [] });
      scrollTo(60, false);
      expect(onCollapseCard).toHaveBeenCalledTimes(1);
    });

    it("tells who closed with the focus inside, and only then", () => {
      const onCardFocusLost = vi.fn();
      const panel = <button>react</button>;
      const props = { ...base, panel, panelCard: true, onCardFocusLost };
      const { rerender } = render(<MatchStageTemplate {...props} />);
      rerender(<MatchStageTemplate {...props} panelOpen={false} />);
      expect(onCardFocusLost).not.toHaveBeenCalled();
      rerender(<MatchStageTemplate {...props} />);
      screen.getByText("react").focus();
      // Virou coluna: o foco continua à vista.
      rerender(<MatchStageTemplate {...props} panelCard={false} />);
      expect(onCardFocusLost).not.toHaveBeenCalled();
      rerender(<MatchStageTemplate {...props} />);
      rerender(<MatchStageTemplate {...props} panelOpen={false} />);
      expect(onCardFocusLost).toHaveBeenCalledTimes(1);
    });

    it("scrolls only what the Tab key needs to show the focus", () => {
      fakeTimers();
      render(<MatchStageTemplate {...base} panel={<button>below</button>} panelCard />);
      const button = screen.getByText("below");
      vi.spyOn(zone(), "clientHeight", "get").mockReturnValue(656);
      vi.spyOn(zone(), "getBoundingClientRect").mockReturnValue({ top: 44 } as DOMRect);
      vi.spyOn(button, "getBoundingClientRect").mockImplementation(
        () => ({ top: 44 + 1100 - zone().scrollTop, bottom: 44 + 1140 - zone().scrollTop }) as DOMRect,
      );
      const focusByBrowser = () => {
        act(() => button.focus());
        // O navegador centraliza quem ganha o foco.
        zone().scrollTop = 800;
        act(() => {
          fireEvent.scroll(zone());
          vi.advanceTimersByTime(20);
        });
      };
      fireEvent.keyDown(document.body, { key: "Tab" });
      focusByBrowser();
      expect(zone().scrollTop).toBe(1140 - (656 - 86));
      // Sem Tab (toque, código) quem manda é o navegador.
      act(() => button.blur());
      focusByBrowser();
      expect(zone().scrollTop).toBe(800);
    });

    it("leaves the circle alone when the content ends before the header", () => {
      fakeTimers();
      content = 570;
      render(<MatchStageTemplate {...base} panel={<div data-panel-head="" data-testid="head" />} panelCard />);
      scrollTo(594);
      settle();
      expect(zone().scrollTop).toBe(594);
      expect(screen.getByTestId("head").style.getPropertyValue("--head-tuck")).toBe("");
    });

    it("goes down with a content that shrinks, and stays put when it grows", () => {
      fakeTimers();
      content = 500;
      const onPanelCover = vi.fn();
      const props = { ...base, panelCard: true, onPanelCover };
      const { rerender } = render(<MatchStageTemplate {...props} />);
      scrollTo(524);
      settle();
      content = 300;
      rerender(<MatchStageTemplate {...props} />);
      expect(zone().scrollTop).toBe(324);
      expect(onPanelCover).toHaveBeenLastCalledWith(324 + headOverhang(350));
      content = 900;
      rerender(<MatchStageTemplate {...props} />);
      expect(zone().scrollTop).toBe(324);
    });

    it("keeps following the content of an untouched card that the browser clamped", () => {
      const { rerender } = render(<MatchStageTemplate {...base} panelCard />);
      content = 120;
      // O navegador prende a rolagem no conteúdo novo: não é a pessoa.
      zone().scrollTop = 144;
      rerender(<MatchStageTemplate {...base} panelCard />);
      expect(zone().scrollTop).toBe(120);
      content = 250;
      rerender(<MatchStageTemplate {...base} panelCard />);
      expect(zone().scrollTop).toBe(250);
    });

    it("goes down with a content that shrinks without a commit", () => {
      fakeTimers();
      const { notify, observed } = stubResizeObserver();
      content = 500;
      render(<MatchStageTemplate {...base} panelCard />);
      expect(observed).toContain(surface().children[0]);
      scrollTo(524);
      settle();
      content = 300;
      act(notify);
      expect(zone().scrollTop).toBe(324);
    });

    it("opens without what is below the fold and reaches it by dragging", () => {
      fakeTimers();
      content = 700;
      fold = 280;
      vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
        return { top: this.hasAttribute("data-panel-below") ? 1000 + fold : 1000 } as DOMRect;
      });
      const panel = <div data-panel-below="">skills</div>;
      const { rerender } = render(<MatchStageTemplate {...base} panel={panel} panelCard />);
      expect(zone().scrollTop).toBe(280);
      // Enquanto ninguém mexe, a altura segue só o que está acima da dobra.
      content = 900;
      fold = 240;
      rerender(<MatchStageTemplate {...base} panel={panel} panelCard />);
      expect(zone().scrollTop).toBe(240);
      scrollTo(924);
      settle();
      expect(zone().scrollTop).toBe(924);
    });

    it("ignores the fold of a slot that renders nothing", () => {
      fold = 280;
      vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
        return { top: this.hasAttribute("data-panel-below") ? 1000 + fold : 1000 } as DOMRect;
      });
      render(<MatchStageTemplate {...base} panel={<div data-panel-below="" />} panelCard />);
      expect(zone().scrollTop).toBe(300);
    });

    it("slides the circle behind the header at the maximum, and puts it back", () => {
      fakeTimers();
      content = 900;
      const props = { ...base, panel: <div data-panel-head="" data-testid="head" /> };
      const { rerender } = render(<MatchStageTemplate {...props} panelCard />);
      const head = screen.getByTestId("head");
      const tuck = () => parseFloat(head.style.getPropertyValue("--head-tuck") || "0");
      expect(tuck()).toBe(0);
      scrollTo(600);
      expect(tuck()).toBeGreaterThanOrEqual(46);
      expect(zone().style.getPropertyValue("--head-tuck")).toBe("");
      scrollTo(400);
      expect(tuck()).toBe(0);
      scrollTo(600);
      rerender(<MatchStageTemplate {...props} />);
      expect(tuck()).toBe(0);
    });

    it("writes the circle's slide only when it changes", () => {
      fakeTimers();
      content = 900;
      render(<MatchStageTemplate {...base} panel={<div data-panel-head="" data-testid="head" />} panelCard />);
      const write = vi.spyOn(screen.getByTestId("head").style, "setProperty");
      scrollTo(300);
      scrollTo(400);
      expect(write).not.toHaveBeenCalled();
      scrollTo(600);
      expect(write).toHaveBeenCalledTimes(1);
      scrollTo(601);
      scrollTo(602);
      expect(write).toHaveBeenCalledTimes(1);
    });

    it("reports what is covered when the card stops, not what was when it last moved", () => {
      fakeTimers();
      content = 900;
      const onPanelCover = vi.fn();
      render(<MatchStageTemplate {...base} panelCard onPanelCover={onPanelCover} />);
      scrollTo(340);
      width = 713;
      settle();
      expect(onPanelCover).toHaveBeenLastCalledWith(340 + headOverhang(713));
    });

    it("never collapses without a layout (jsdom, side columns)", () => {
      fakeTimers();
      stage = 0;
      const onCollapseCard = vi.fn();
      const onPanelCover = vi.fn();
      render(<MatchStageTemplate {...base} panelCard onCollapseCard={onCollapseCard} onPanelCover={onPanelCover} />);
      scrollTo(0);
      expect(onCollapseCard).not.toHaveBeenCalled();
      expect(onPanelCover.mock.calls).toEqual([[0]]);
    });

    it("shrinks during the pick on the map and goes back to the height of before", () => {
      fakeTimers();
      content = 600;
      const { rerender } = render(<MatchStageTemplate {...base} panelCard />);
      scrollTo(500);
      settle();
      rerender(<MatchStageTemplate {...base} panelCard cardCompact />);
      expect(zone().scrollTop).toBe(150);
      content = 700;
      rerender(<MatchStageTemplate {...base} panelCard cardCompact />);
      expect(zone().scrollTop).toBe(150);
      rerender(<MatchStageTemplate {...base} panelCard />);
      expect(zone().scrollTop).toBe(500);
    });

    it("keeps the height of who moves the card during the pick", () => {
      fakeTimers();
      const { rerender } = render(<MatchStageTemplate {...base} panelCard />);
      rerender(<MatchStageTemplate {...base} panelCard cardCompact />);
      scrollTo(220);
      settle();
      rerender(<MatchStageTemplate {...base} panelCard />);
      expect(zone().scrollTop).toBe(220);
    });

    it("does not click on what slides under the finger when the card shrinks", () => {
      const onStage = vi.fn();
      render(
        <MatchStageTemplate
          {...base}
          stage={<button onClick={onStage}>corner</button>}
          panel={<button>react</button>}
          panelCard
        />,
      );
      fireEvent.pointerDown(screen.getByText("react"));
      fireEvent.click(screen.getByText("corner"), { detail: 1 });
      expect(onStage).not.toHaveBeenCalled();
      fireEvent.pointerDown(screen.getByText("corner"));
      fireEvent.click(screen.getByText("corner"), { detail: 1 });
      expect(onStage).toHaveBeenCalledTimes(1);
    });

    it("does not click on the card that grows under the finger that tapped the map", () => {
      const onPanel = vi.fn();
      const onMouseDown = vi.fn();
      const props = {
        ...base,
        stage: <button>square</button>,
        panel: <button onClick={onPanel} onMouseDown={onMouseDown}>react</button>,
        panelCard: true,
      };
      const { rerender } = render(<MatchStageTemplate {...props} panelOpen={false} />);
      // O toque na peça abre o cartão debaixo do dedo.
      fireEvent.pointerDown(screen.getByText("square"));
      rerender(<MatchStageTemplate {...props} />);
      fireEvent.mouseDown(screen.getByText("react"), { detail: 1 });
      fireEvent.click(screen.getByText("react"), { detail: 1 });
      expect(onMouseDown).not.toHaveBeenCalled();
      expect(onPanel).not.toHaveBeenCalled();
      // Com ele já aberto (a escolha da fuga o devolve à altura).
      fireEvent.pointerDown(screen.getByText("square"));
      fireEvent.click(screen.getByText("react"), { detail: 1 });
      expect(onPanel).not.toHaveBeenCalled();
      fireEvent.pointerDown(screen.getByText("react"));
      fireEvent.click(screen.getByText("react"), { detail: 1 });
      expect(onPanel).toHaveBeenCalledTimes(1);
      // Teclado e leitor de tela não têm ponteiro.
      fireEvent.pointerDown(screen.getByText("square"));
      fireEvent.click(screen.getByText("react"), { detail: 0 });
      expect(onPanel).toHaveBeenCalledTimes(2);
    });

    const wheel = (el: Element, timeStamp: number, init: WheelEventInit = {}) => {
      const e = new WheelEvent("wheel", { deltaY: -50, bubbles: true, cancelable: true, ...init });
      Object.defineProperty(e, "timeStamp", { value: timeStamp });
      act(() => void el.dispatchEvent(e));
      return e;
    };

    it("keeps the wheel gesture that began on the card away from the map", () => {
      const onStage = vi.fn();
      const { container } = render(<MatchStageTemplate {...base} panelCard />);
      const stageEl = container.querySelector("main")!;
      stageEl.addEventListener("wheel", onStage);
      wheel(surface(), 1000);
      expect(wheel(stageEl, 1100).defaultPrevented).toBe(true);
      expect(onStage).not.toHaveBeenCalled();
      expect(zone().scrollTop).toBe(250);
      wheel(stageEl, 2000);
      expect(onStage).toHaveBeenCalledTimes(1);
    });

    it("scrolls by lines or pages when the wheel counts in them", () => {
      const { container } = render(<MatchStageTemplate {...base} panelCard />);
      const stageEl = container.querySelector("main")!;
      vi.spyOn(zone(), "clientHeight", "get").mockReturnValue(200);
      wheel(surface(), 1000);
      wheel(stageEl, 1050, { deltaY: 3, deltaMode: WheelEvent.DOM_DELTA_LINE });
      expect(zone().scrollTop).toBe(348);
      wheel(stageEl, 1100, { deltaY: -1, deltaMode: WheelEvent.DOM_DELTA_PAGE });
      expect(zone().scrollTop).toBe(148);
    });

    it("never takes the wheel of the Histórico or of a dialog", () => {
      render(<MatchStageTemplate {...base} aside={<div data-testid="history" />} panelCard />);
      wheel(surface(), 1000);
      expect(wheel(screen.getByTestId("history"), 1050).defaultPrevented).toBe(false);
      expect(wheel(document.body, 1100).defaultPrevented).toBe(false);
    });

    it("gives the wheel back to the map when it keeps turning", () => {
      const { container } = render(<MatchStageTemplate {...base} panelCard />);
      const stageEl = container.querySelector("main")!;
      wheel(surface(), 1000);
      for (let t = 1100; t <= 1700; t += 100) expect(wheel(stageEl, t).defaultPrevented).toBe(true);
      for (let t = 1900; t <= 2500; t += 100) expect(wheel(stageEl, t, { deltaY: -80 }).defaultPrevented).toBe(false);
    });

    it("swallows the rest of the wheel gesture that collapsed the card, only over the map", () => {
      fakeTimers();
      const onCollapseCard = vi.fn();
      const props = { ...base, aside: <div data-testid="history" />, panelCard: true, onCollapseCard };
      const { container, rerender } = render(<MatchStageTemplate {...props} />);
      const stageEl = container.querySelector("main")!;
      wheel(surface(), 1000);
      scrollTo(60, false);
      expect(onCollapseCard).toHaveBeenCalledTimes(1);
      rerender(<MatchStageTemplate {...props} panelOpen={false} />);
      expect(wheel(stageEl, 1100).defaultPrevented).toBe(true);
      expect(wheel(screen.getByTestId("history"), 1150).defaultPrevented).toBe(false);
      act(() => vi.advanceTimersByTime(1000));
      expect(wheel(stageEl, 1200).defaultPrevented).toBe(true);
      expect(wheel(stageEl, 1500).defaultPrevented).toBe(false);
      act(() => vi.advanceTimersByTime(2000));
      expect(wheel(stageEl, 1550).defaultPrevented).toBe(false);
    });

    it("stays compact when the stage changes during the pick, and goes back to a height that fits", () => {
      fakeTimers();
      const onCollapseCard = vi.fn();
      content = 600;
      const props = { ...base, panelCard: true, onCollapseCard };
      const { rerender } = render(<MatchStageTemplate {...props} />);
      scrollTo(500);
      settle();
      rerender(<MatchStageTemplate {...props} cardCompact />);
      stage = 400;
      // O navegador prende a rolagem no palco novo: não é a pessoa.
      zone().scrollTop = 120;
      rerender(<MatchStageTemplate {...props} cardCompact />);
      expect(zone().scrollTop).toBe(100);
      rerender(<MatchStageTemplate {...props} />);
      expect(zone().scrollTop).toBe(400);
      expect(onCollapseCard).not.toHaveBeenCalled();
    });

    it("stays open in a valid height when the screen turns", () => {
      fakeTimers();
      content = 600;
      const onCollapseCard = vi.fn();
      const { rerender } = render(<MatchStageTemplate {...base} panelCard onCollapseCard={onCollapseCard} />);
      scrollTo(580);
      settle();
      stage = 400;
      rerender(<MatchStageTemplate {...base} panelCard onCollapseCard={onCollapseCard} />);
      expect(zone().scrollTop).toBe(400);
      expect(onCollapseCard).not.toHaveBeenCalled();
    });
  });

  describe("the sheet that drags as a whole", () => {
    const base = {
      topbar: <div />,
      rail: <div />,
      stage: <div />,
      panel: <div />,
      sheet: <button>section</button>,
      sheetOpen: true,
      columnWidth: MASTER_COLUMN_WIDTH,
    };
    const zone = () => screen.getByTestId("match-sheet-zone");
    const spacer = () => zone().children[0];
    const surface = () => zone().children[1];
    const body = () => screen.getByText("section").parentElement!;

    let content = 300;
    let stage = 744;
    let restoreMotion = () => {};
    beforeEach(() => {
      content = 300;
      stage = 744;
      // `performance` também: a velocidade da inércia sai do relógio dos quadros.
      vi.useFakeTimers({
        toFake: ["setTimeout", "clearTimeout", "requestAnimationFrame", "cancelAnimationFrame", "performance"],
      });
      vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockImplementation(function (this: HTMLElement) {
        return this === spacer() ? stage : this === body() ? content : 0;
      });
      restoreMotion = mockReducedMotion(true);
    });
    afterEach(() => {
      restoreMotion();
      vi.useRealTimers();
      vi.restoreAllMocks();
      vi.unstubAllGlobals();
    });

    const scrollTo = (top: number, touch = true) => {
      if (touch) fireEvent.pointerDown(body());
      zone().scrollTop = top;
      act(() => {
        fireEvent.scroll(zone());
        vi.advanceTimersByTime(400);
      });
    };

    it("is a window over the map and the nav when stacked, and the sheet inside it takes the touch", () => {
      render(<MatchStageTemplate {...base} onDismissSheet={() => {}} />);
      const rules = declarationsOf(zone());
      expect(lastValue(rules, "position")).toBe("absolute");
      expect(lastValue(rules, "inset")).toBe("0");
      expect(lastValue(rules, "z-index")).toBe("54");
      expect(lastValue(rules, "display")).toBe("flex");
      expect(lastValue(rules, "overflow")).toBe("hidden auto");
      expect(lastValue(rules, "overscroll-behavior")).toBe("contain");
      expect(lastValue(rules, "pointer-events")).toBe("none");
      expect(lastValue(rules, "background")).toBe("transparent");
      expect(lastValue(declarationsOf(spacer()), "flex")).toBe("0 0 calc(100% - 56px)");

      const card = declarationsOf(surface());
      expect(lastValue(card, "position")).toBe("relative");
      expect(lastValue(card, "margin")).toBe("0 12px");
      expect(lastValue(card, "min-height")).toBe("80%");
      expect(lastValue(card, "padding-bottom")).toBe("80px");
      expect(lastValue(card, "pointer-events")).toBe("auto");
      expect(lastValue(card, "background")).toBe(colors.surfaceSidebar);
      expect(lastValue(card, "border-radius")).toBe("22px 22px 0 0");
      expect(lastValue(declarationsOf(body()), "overflow")).toBe("hidden");
      expect(lastValue(declarationsOf(body()), "height")).toBeUndefined();
      // O X vai junto com a folha.
      expect(surface()).toContainElement(screen.getByRole("button", { name: "Fechar a ficha" }));
    });

    it("stays a column or a box that scrolls inside with side columns", () => {
      render(<MatchStageTemplate {...base} />);
      const rules = declarationsOf(zone(), media.side);
      expect(lastValue(rules, "display")).toBe("block");
      expect(lastValue(rules, "overflow")).toBe("visible");
      expect(lastValue(rules, "pointer-events")).toBe("auto");
      expect(lastValue(rules, "background")).toBe(colors.surfaceSidebar);
      expect(lastValue(declarationsOf(spacer(), media.side), "display")).toBe("none");
      expect(lastValue(declarationsOf(surface(), media.side), "display")).toBe("contents");
      const inner = declarationsOf(body(), media.side);
      expect(lastValue(inner, "height")).toBe("100%");
      expect(lastValue(inner, "overflow")).toBe("hidden auto");
      expect(lastValue(inner, "overscroll-behavior")).toBe("contain");
      expect(lastValue(inner, "border-radius")).toBe("0");
    });

    it("hides the closed sheet everywhere", () => {
      render(<MatchStageTemplate {...base} sheetOpen={false} />);
      expect(lastValue(declarationsOf(zone()), "display")).toBe("none");
      expect(lastValue(declarationsOf(zone(), media.side), "display")).toBe("none");
    });

    it("opens with the top at 20%, loading or not, and goes up to the end of the content", () => {
      const { rerender } = render(<MatchStageTemplate {...base} />);
      expect(zone().scrollTop).toBe(584);
      content = 2000;
      rerender(<MatchStageTemplate {...base} />);
      expect(zone().scrollTop).toBe(584);
      scrollTo(2024);
      expect(zone().scrollTop).toBe(2024);
      // Uma seção que fecha com a ficha no limite.
      content = 1500;
      rerender(<MatchStageTemplate {...base} />);
      expect(zone().scrollTop).toBe(1524);
      content = 2000;
      rerender(<MatchStageTemplate {...base} />);
      expect(zone().scrollTop).toBe(1524);
      // Cada abertura começa na inicial.
      rerender(<MatchStageTemplate {...base} sheetOpen={false} />);
      rerender(<MatchStageTemplate {...base} />);
      expect(zone().scrollTop).toBe(584);
    });

    it("closes when dragged under 96 px, and never by itself", () => {
      const onDismissSheet = vi.fn();
      render(<MatchStageTemplate {...base} onDismissSheet={onDismissSheet} />);
      scrollTo(0, false);
      expect(onDismissSheet).not.toHaveBeenCalled();
      scrollTo(96);
      expect(onDismissSheet).not.toHaveBeenCalled();
      scrollTo(90);
      expect(onDismissSheet).toHaveBeenCalledTimes(1);
    });

    it("goes down with a section that changes without a commit", () => {
      const { notify, observed } = stubResizeObserver();
      content = 2000;
      render(<MatchStageTemplate {...base} />);
      expect(observed).toContain(body());
      scrollTo(2024);
      content = 1500;
      act(notify);
      expect(zone().scrollTop).toBe(1524);
      content = 2000;
      act(notify);
      expect(zone().scrollTop).toBe(1524);
    });

    const touch = (type: "touchStart" | "touchEnd" | "touchCancel", el: Element = body()) =>
      fireEvent[type](el, { touches: type === "touchStart" ? [{ identifier: 0, target: el }] : [] });

    /** O dedo, com o instante do evento: a velocidade ao soltar sai dos últimos movimentos. */
    const finger = (type: "touchStart" | "touchMove" | "touchEnd" | "touchCancel", y: number, t: number, el: Element = body()) => {
      const touches = type === "touchStart" || type === "touchMove" ? [{ identifier: 0, target: el, clientY: y }] : [];
      const e = createEvent[type](el, { touches });
      Object.defineProperty(e, "timeStamp", { value: t });
      act(() => void fireEvent(el, e));
    };
    /** Arrasta de `from` até `lifted` e solta com o dedo descendo a `speed` px/ms (a ficha desce junto). */
    const fling = (from: number, lifted: number, speed: number) => {
      scrollTo(from);
      finger("touchStart", 0, 0);
      scrollTo(lifted);
      finger("touchMove", 500, 900);
      finger("touchMove", 500 + speed * 100, 1000);
      finger("touchEnd", 0, 1005);
    };
    const frame = () => act(() => vi.advanceTimersByTime(16));

    /** Um quadro da inércia nativa: a rolagem anda e o quadro seguinte (16 ms) a vê. */
    const coastFrame = (top: number) => {
      zone().scrollTop = top;
      act(() => {
        fireEvent.scroll(zone());
        vi.advanceTimersByTime(16);
      });
    };
    const coastFrames = (...tops: number[]) => tops.forEach(coastFrame);
    /** Arrasta até 700 (acima da faixa do ímã, 584–664) e solta; a inércia chega à faixa a ~0,69 px/ms. */
    const flingIntoBand = () => {
      fling(2000, 700, 0.8);
      coastFrames(688, 677, 666);
    };

    it("leaves to the browser a fling that goes well past the opening height, and it stops wherever it stops", () => {
      const onDismissSheet = vi.fn();
      content = 2000;
      render(<MatchStageTemplate {...base} onDismissSheet={onDismissSheet} />);
      fling(2000, 1000, 2.2);
      expect(zone().scrollTop).toBe(1000);
      expect(zone().style.overflowY).toBe("");
      // Entra na faixa rápido: passaria muito da inicial, então segue nativa e para abaixo dela (acima do ímã do fechar).
      coastFrames(...nativeCoast(1000, 450).tops);
      act(() => vi.advanceTimersByTime(1000));
      expect(zone().scrollTop).toBe(450);
      expect(zone().style.overflowY).toBe("");
      expect(onDismissSheet).not.toHaveBeenCalled();
    });

    it("ends on the opening height a fling that would stop a little above it", () => {
      const onDismissSheet = vi.fn();
      content = 2000;
      render(<MatchStageTemplate {...base} onDismissSheet={onDismissSheet} />);
      fling(2000, 700, 0.6);
      // Acima da faixa: o navegador.
      coastFrames(690, 681, 673, 666);
      expect(zone().scrollTop).toBe(666);
      expect(zone().style.overflowY).toBe("");
      // Na faixa a ~0,4 px/ms, pararia em ~607: o ímã a leva à inicial e a inércia nativa para.
      coastFrame(660);
      expect(zone().scrollTop).toBe(584);
      expect(zone().style.overflowY).toBe("hidden");
      act(() => vi.advanceTimersByTime(150));
      expect(zone().style.overflowY).toBe("");
      expect(onDismissSheet).not.toHaveBeenCalled();
    });

    it("stops on the opening height a fling that would pass it by a little, before it passes", () => {
      const onDismissSheet = vi.fn();
      content = 2000;
      render(<MatchStageTemplate {...base} onDismissSheet={onDismissSheet} />);
      flingIntoBand();
      // Na faixa a ~0,69 px/ms, pararia ~40 px abaixo da inicial.
      coastFrame(655);
      expect(zone().scrollTop).toBe(584);
      expect(zone().style.overflowY).toBe("hidden");
      expect(onDismissSheet).not.toHaveBeenCalled();
    });

    it("uses the finger's speed until the inertia has two frames of its own", () => {
      const onDismissSheet = vi.fn();
      content = 2000;
      render(<MatchStageTemplate {...base} onDismissSheet={onDismissSheet} />);
      fling(2000, 700, 1);
      // O primeiro quadro da inércia chega tarde e já na faixa: a 1 px/ms ela passaria muito da inicial.
      act(() => vi.advanceTimersByTime(50));
      coastFrame(655);
      expect(zone().scrollTop).toBe(655);
      expect(zone().style.overflowY).toBe("");
      expect(onDismissSheet).not.toHaveBeenCalled();
    });

    it("never closes a fling just because it passed the opening height", () => {
      const onDismissSheet = vi.fn();
      content = 2000;
      render(<MatchStageTemplate {...base} onDismissSheet={onDismissSheet} />);
      fling(2000, 1000, 2.2);
      // Pararia 84 px abaixo da inicial: fora da faixa do ímã e longe do fechar.
      coastFrames(...nativeCoast(1000, 500).tops);
      act(() => vi.advanceTimersByTime(1000));
      expect(zone().scrollTop).toBe(500);
      expect(onDismissSheet).not.toHaveBeenCalled();
    });

    it("takes over at the frame the coast crosses the closing magnet, never before", () => {
      const onDismissSheet = vi.fn();
      content = 2000;
      render(<MatchStageTemplate {...base} onDismissSheet={onDismissSheet} />);
      fling(2000, 1000, 2.2);
      const seen: number[] = [];
      for (const top of nativeCoast(1000, 100).tops) {
        coastFrame(top);
        seen.push(top);
        if (onDismissSheet.mock.calls.length > 0) break;
      }
      // Fecha no primeiro quadro abaixo de 160, e não antes: a inércia que pararia abaixo dele anda até lá sozinha.
      expect(onDismissSheet).toHaveBeenCalledTimes(1);
      expect(seen[seen.length - 1]).toBeLessThan(160);
      expect(seen[seen.length - 2]).toBeGreaterThanOrEqual(160);
      expect(zone().style.overflowY).toBe("hidden");
    });

    it("lets a fling that stops at 227 px stop there, natively", () => {
      const onDismissSheet = vi.fn();
      content = 2000;
      render(<MatchStageTemplate {...base} onDismissSheet={onDismissSheet} />);
      fling(2000, 1000, 2.2);
      coastFrames(...nativeCoast(1000, 227).tops);
      act(() => vi.advanceTimersByTime(1000));
      expect(onDismissSheet).not.toHaveBeenCalled();
      expect(zone().scrollTop).toBe(227);
      expect(zone().style.overflowY).toBe("");
    });

    it("never closes a jittery coast through the band above the closing magnet", () => {
      const onDismissSheet = vi.fn();
      content = 2000;
      render(<MatchStageTemplate {...base} onDismissSheet={onDismissSheet} />);
      fling(2000, 1000, 2.2);
      // Quadros irregulares (uma tarefa longa, 120 Hz): passos que saltam e quase param entre 240 e 160.
      const { tops } = nativeCoast(1000, 300);
      coastFrames(...tops.slice(0, -1), 290, 252, 250, 214, 213, 212, 175, 174, 172);
      act(() => vi.advanceTimersByTime(1000));
      expect(onDismissSheet).not.toHaveBeenCalled();
      expect(zone().scrollTop).toBe(172);
    });

    it("never closes nor snaps the sheet on a swipe that did not scroll it", () => {
      const onDismissSheet = vi.fn();
      content = 2000;
      render(<MatchStageTemplate {...base} onDismissSheet={onDismissSheet} />);
      for (const rest of [200, 634]) {
        scrollTo(rest);
        act(() => vi.advanceTimersByTime(1000));
        // O dedo desce a 1 px/ms (de 200) ou 0,3 px/ms (de 634) num elemento que come o gesto: a zona não rola.
        finger("touchStart", 0, 0);
        finger("touchMove", 300, 900);
        finger("touchMove", rest === 200 ? 400 : 330, 1000);
        finger("touchEnd", 0, 1005);
        for (let i = 0; i < 30; i++) frame();
        expect(onDismissSheet).not.toHaveBeenCalled();
        expect(zone().scrollTop).toBe(rest);
        expect(zone().style.overflowY).toBe("");
      }
    });

    it("leaves open a sheet the finger was raising back when it let go under the closing magnet", () => {
      const onDismissSheet = vi.fn();
      content = 2000;
      render(<MatchStageTemplate {...base} onDismissSheet={onDismissSheet} />);
      scrollTo(2000);
      finger("touchStart", 0, 0);
      scrollTo(120);
      finger("touchMove", 500, 900);
      scrollTo(150);
      finger("touchMove", 470, 1000);
      finger("touchMove", 470, 1100);
      finger("touchEnd", 0, 1150);
      act(() => vi.advanceTimersByTime(1000));
      expect(onDismissSheet).not.toHaveBeenCalled();
      expect(zone().scrollTop).toBe(150);
    });

    it("closes a coast that gets under the closing magnet", () => {
      const onDismissSheet = vi.fn();
      content = 2000;
      render(<MatchStageTemplate {...base} onDismissSheet={onDismissSheet} />);
      // Solta parado em 300, abaixo da inicial: nada a decidir; a ficha só desce depois (o leitor de tela, por exemplo).
      scrollTo(2000);
      finger("touchStart", 0, 0);
      scrollTo(300);
      finger("touchMove", 500, 900);
      finger("touchMove", 500, 1000);
      finger("touchEnd", 0, 1100);
      expect(onDismissSheet).not.toHaveBeenCalled();
      coastFrame(150);
      expect(onDismissSheet).toHaveBeenCalledTimes(1);
      expect(zone().scrollTop).toBe(150);
    });

    it("closes a sheet released under the closing magnet, and only once released", () => {
      const onDismissSheet = vi.fn();
      content = 2000;
      render(<MatchStageTemplate {...base} onDismissSheet={onDismissSheet} />);
      scrollTo(2000);
      finger("touchStart", 0, 0);
      scrollTo(150);
      finger("touchMove", 500, 900);
      finger("touchMove", 500, 1000);
      // Com o dedo na tela, só abaixo de 96.
      expect(onDismissSheet).not.toHaveBeenCalled();
      finger("touchEnd", 0, 1100);
      expect(onDismissSheet).toHaveBeenCalledTimes(1);
    });

    it("lets the inertia run when the finger already took the sheet below the opening height", () => {
      const onDismissSheet = vi.fn();
      content = 2000;
      render(<MatchStageTemplate {...base} onDismissSheet={onDismissSheet} />);
      // 0,5 px/ms de 400 pararia em ~328: segue nativa.
      fling(2000, 400, 0.5);
      scrollTo(300, false);
      expect(zone().scrollTop).toBe(300);
      expect(onDismissSheet).not.toHaveBeenCalled();
      scrollTo(90, false);
      expect(onDismissSheet).toHaveBeenCalledTimes(1);
    });

    it("rules the inertia of a gesture that the browser cancels", () => {
      const onDismissSheet = vi.fn();
      content = 2000;
      render(<MatchStageTemplate {...base} onDismissSheet={onDismissSheet} />);
      scrollTo(2000);
      touch("touchStart");
      touch("touchCancel");
      scrollTo(400, false);
      expect(onDismissSheet).not.toHaveBeenCalled();
      coastFrame(150);
      expect(onDismissSheet).toHaveBeenCalledTimes(1);
      expect(zone().scrollTop).toBe(150);
    });

    it("rules the inertia of a gesture whose touched node is gone", () => {
      const onDismissSheet = vi.fn();
      const props = { ...base, onDismissSheet };
      content = 2000;
      const sheet = (row: boolean) => (
        <>
          <button>section</button>
          {row && <p>row</p>}
        </>
      );
      const { rerender } = render(<MatchStageTemplate {...props} sheet={sheet(true)} />);
      scrollTo(2000);
      const row = screen.getByText("row");
      touch("touchStart", row);
      rerender(<MatchStageTemplate {...props} sheet={sheet(false)} />);
      touch("touchEnd", row);
      // Com o dedo ainda na tela ela ficaria aqui; solta, a inércia chegou ao ímã do fechar.
      scrollTo(400, false);
      coastFrame(150);
      expect(onDismissSheet).toHaveBeenCalledTimes(1);
    });

    it("forgets the gesture when a key is pressed", () => {
      const onDismissSheet = vi.fn();
      content = 2000;
      render(<MatchStageTemplate {...base} onDismissSheet={onDismissSheet} />);
      scrollTo(2000);
      touch("touchStart");
      touch("touchEnd");
      fireEvent.keyDown(document.body, { key: "Enter" });
      scrollTo(400, false);
      coastFrame(150);
      expect(onDismissSheet).not.toHaveBeenCalled();
      scrollTo(20, false);
      expect(onDismissSheet).toHaveBeenCalledTimes(1);
    });

    it("lets go of the magnet as soon as a finger touches it again", () => {
      content = 2000;
      render(<MatchStageTemplate {...base} />);
      flingIntoBand();
      coastFrame(655);
      expect(zone().style.overflowY).toBe("hidden");
      touch("touchStart");
      expect(zone().style.overflowY).toBe("");
    });

    describe("with motion", () => {
      beforeEach(() => {
        restoreMotion();
        restoreMotion = mockReducedMotion(false);
      });
      const openSheet = (props = {}) => {
        content = 2000;
        const view = render(<MatchStageTemplate {...base} {...props} />);
        for (let t = 0; t < 400; t += 16) frame();
        return view;
      };

      it("glides from where the coast entered the band into the opening height, at its speed, from that same frame", () => {
        const onDismissSheet = vi.fn();
        openSheet({ onDismissSheet });
        flingIntoBand();
        coastFrame(655);
        // O quadro que viu a ficha na faixa já a moveu: o passo da inércia (~11 px), sem um quadro parado.
        const seen = [655, zone().scrollTop];
        expect(zone().style.overflowY).toBe("hidden");
        for (let i = 0; i < 30; i++) {
          frame();
          seen.push(zone().scrollTop);
        }
        const steps = seen.slice(1).map((v, i) => seen[i] - v);
        expect(steps[0]).toBeGreaterThan(8);
        expect(steps[0]).toBeLessThan(12);
        // Freia: nenhum passo maior que o da inércia, nunca sobe, nunca abaixo da inicial.
        expect(steps.every((d) => d >= 0 && d < 12)).toBe(true);
        expect(Math.min(...seen)).toBeGreaterThanOrEqual(584);
        expect(seen[seen.length - 1]).toBeCloseTo(584, 0);
        expect(zone().style.overflowY).toBe("");
        expect(onDismissSheet).not.toHaveBeenCalled();
      });

      it("never pulls back up what the browser's inertia already took further", () => {
        openSheet();
        flingIntoBand();
        coastFrame(655);
        // A inércia nativa ainda andou antes de parar.
        zone().scrollTop = 620;
        frame();
        expect(zone().scrollTop).toBeLessThanOrEqual(620);
      });

      it("stops where it is, without closing nor pulling it back, when the inertia passed the line before the magnet held it", () => {
        const onDismissSheet = vi.fn();
        openSheet({ onDismissSheet });
        flingIntoBand();
        coastFrame(655);
        zone().scrollTop = 570;
        for (let i = 0; i < 10; i++) frame();
        expect(zone().scrollTop).toBe(570);
        expect(onDismissSheet).not.toHaveBeenCalled();
        act(() => vi.advanceTimersByTime(200));
        expect(zone().style.overflowY).toBe("");
      });

      it("lets go at once a finger that stopped just under the opening height", () => {
        const onDismissSheet = vi.fn();
        openSheet({ onDismissSheet });
        scrollTo(2000);
        finger("touchStart", 0, 0);
        scrollTo(583);
        finger("touchMove", 500, 900);
        finger("touchMove", 500, 1000);
        finger("touchEnd", 0, 1100);
        for (let i = 0; i < 10; i++) frame();
        expect(zone().scrollTop).toBe(583);
        expect(zone().style.overflowY).toBe("");
        expect(onDismissSheet).not.toHaveBeenCalled();
      });

      it("leaves where it is a sheet released without motion a little above the opening height", () => {
        const onDismissSheet = vi.fn();
        openSheet({ onDismissSheet });
        scrollTo(2000);
        finger("touchStart", 0, 0);
        scrollTo(630);
        finger("touchMove", 500, 900);
        finger("touchMove", 500, 1000);
        finger("touchEnd", 0, 1100);
        for (let i = 0; i < 40; i++) frame();
        expect(zone().scrollTop).toBe(630);
        expect(zone().style.overflowY).toBe("");
        // Um toque, idem.
        touch("touchStart");
        touch("touchEnd");
        for (let i = 0; i < 40; i++) frame();
        expect(zone().scrollTop).toBe(630);
        expect(onDismissSheet).not.toHaveBeenCalled();
      });

      it("rules a later scroll by its own frames, not by the finger of a release that did not scroll", () => {
        const onDismissSheet = vi.fn();
        openSheet({ onDismissSheet });
        scrollTo(650);
        act(() => vi.advanceTimersByTime(1000));
        // O dedo desce a 0,5 px/ms num controle que come o gesto: a zona não rola.
        finger("touchStart", 0, 0);
        finger("touchMove", 300, 900);
        finger("touchMove", 350, 1000);
        finger("touchEnd", 0, 1005);
        // Uma rolagem de outra causa: um quadro só, sem velocidade própria. Nada de ímã.
        coastFrame(640);
        for (let i = 0; i < 30; i++) frame();
        expect(zone().scrollTop).toBe(640);
        expect(zone().style.overflowY).toBe("");
      });

      it("lets go of the glide when a finger grabs the sheet mid-way", () => {
        openSheet({ onDismissSheet: vi.fn() });
        flingIntoBand();
        coastFrame(655);
        frame();
        frame();
        expect(zone().style.overflowY).toBe("hidden");
        const held = zone().scrollTop;
        expect(held).toBeGreaterThan(584);
        touch("touchStart");
        expect(zone().style.overflowY).toBe("");
        for (let i = 0; i < 20; i++) frame();
        expect(zone().scrollTop).toBe(held);
      });

      it("writes nothing after being unmounted mid-glide", () => {
        const { unmount } = openSheet({ onDismissSheet: vi.fn() });
        flingIntoBand();
        coastFrame(655);
        frame();
        const z = zone();
        expect(z.scrollTop).toBeGreaterThan(584);
        unmount();
        // A limpeza zera a zona que sai; depois dela, nenhum quadro escreve.
        const left = z.scrollTop;
        for (let i = 0; i < 30; i++) frame();
        expect(z.scrollTop).toBe(left);
      });

      it("writes nothing after being unmounted mid gesture close", () => {
        const onDismissSheet = vi.fn();
        const { unmount } = coastToCloseMagnet(onDismissSheet);
        frame();
        const z = zone();
        expect(z.scrollTop).toBeGreaterThan(0);
        unmount();
        const left = z.scrollTop;
        for (let i = 0; i < 30; i++) frame();
        expect(z.scrollTop).toBe(left);
        expect(onDismissSheet).toHaveBeenCalledTimes(1);
      });

      it("ends the glide where it is when the inertia stopped less than a pixel under the opening height", () => {
        const onDismissSheet = vi.fn();
        openSheet({ onDismissSheet });
        flingIntoBand();
        coastFrame(655);
        zone().scrollTop = 583.5;
        for (let i = 0; i < 10; i++) frame();
        expect(zone().scrollTop).toBe(583.5);
        act(() => vi.advanceTimersByTime(200));
        expect(zone().style.overflowY).toBe("");
        expect(onDismissSheet).not.toHaveBeenCalled();
      });

      /** Arrasta até 150, abaixo do ímã do fechar, e solta descendo a 1 px/ms. */
      const coastToCloseMagnet = (onDismissSheet: () => void) => {
        const view = openSheet({ onDismissSheet });
        scrollTo(2000);
        finger("touchStart", 0, 0);
        scrollTo(150);
        finger("touchMove", 500, 900);
        finger("touchMove", 600, 1000);
        finger("touchEnd", 0, 1005);
        return view;
      };

      it("goes on closing from the gesture that reaches the magnet, at its speed, without crawling at the end", () => {
        const onDismissSheet = vi.fn();
        const { rerender } = coastToCloseMagnet(onDismissSheet);
        expect(onDismissSheet).toHaveBeenCalledTimes(1);
        expect(zone().style.overflowY).toBe("hidden");
        // Já no soltar: o passo do dedo (~16 px), sem esperar a página fechar.
        expect(150 - zone().scrollTop).toBeGreaterThan(12);
        expect(150 - zone().scrollTop).toBeLessThanOrEqual(17);
        const handed = zone().scrollTop;
        rerender(<MatchStageTemplate {...base} onDismissSheet={onDismissSheet} sheetOpen={false} />);
        // O commit que fecha não recomeça nem salta.
        expect(zone().scrollTop).toBe(handed);
        const seen = [150, handed];
        while (zone().scrollTop > 0 && seen.length < 40) {
          frame();
          seen.push(zone().scrollTop);
        }
        // A 1 px/ms, o mesmo passo até sumir: nem acelera do nada, nem se arrasta no fim (a curva antiga parava em 240 ms).
        const steps = seen.slice(1).map((v, i) => seen[i] - v);
        expect(steps.slice(0, -1).every((d) => d > 14 && d <= 17)).toBe(true);
        expect(seen.length).toBeGreaterThan(8);
        expect(zone()).toHaveAttribute("data-open", "false");
        expect(zone()).not.toHaveAttribute("data-closing");
        expect(onDismissSheet).toHaveBeenCalledTimes(1);
      });

      it("never goes back up while closing, even when the browser's inertia got ahead of it", () => {
        const onDismissSheet = vi.fn();
        const { rerender } = coastToCloseMagnet(onDismissSheet);
        rerender(<MatchStageTemplate {...base} onDismissSheet={onDismissSheet} sheetOpen={false} />);
        frame();
        const planned = zone().scrollTop;
        zone().scrollTop = planned - 50;
        frame();
        expect(zone().scrollTop).toBeLessThanOrEqual(planned - 50);
      });

      it("goes on closing at the speed of a strong fling, all the way down", () => {
        const onDismissSheet = vi.fn();
        const { rerender } = openSheet({ onDismissSheet });
        fling(2000, 1000, 3);
        // ~3 px/ms (48 px por quadro).
        let handed = 0;
        for (let top = 952; top >= 136 && !handed; top -= 48) {
          coastFrame(top);
          if (onDismissSheet.mock.calls.length > 0) handed = top;
        }
        // Só o quadro que passa de 160 entrega: nenhum antes.
        expect(handed).toBe(136);
        rerender(<MatchStageTemplate {...base} onDismissSheet={onDismissSheet} sheetOpen={false} />);
        const seen = [handed, zone().scrollTop];
        for (let i = 0; i < 20; i++) {
          frame();
          seen.push(zone().scrollTop);
        }
        // Nem para, nem salta: o primeiro passo é o da inércia, já freando; sai de vista ainda rápida.
        expect(seen[0] - seen[1]).toBeGreaterThan(40);
        expect(seen[0] - seen[1]).toBeLessThanOrEqual(48);
        expect(seen.every((v, i) => i === 0 || v < seen[i - 1] || v === 0)).toBe(true);
        expect(zone()).toHaveAttribute("data-open", "false");
        expect(zone()).not.toHaveAttribute("data-closing");
      });
    });

    it("never goes below the opening height by the keyboard, scrolling it itself", () => {
      const onDismissSheet = vi.fn();
      content = 2000;
      vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockImplementation(function (this: HTMLElement) {
        return this === zone() ? 800 : 0;
      });
      render(<MatchStageTemplate {...base} onDismissSheet={onDismissSheet} />);
      const press = (key: KeyboardEventInit, el: Element = body()) => !fireEvent.keyDown(el, key);
      // O navegador rolaria no compositor e só depois o JS veria: a tecla é tratada aqui.
      for (const [from, key, to] of [
        [2000, { key: "Home" }, 584],
        [2000, { key: "PageUp" }, 1300],
        [700, { key: "PageUp" }, 584],
        [600, { key: "ArrowUp" }, 584],
        [2000, { key: " ", shiftKey: true }, 1300],
        [584, { key: "Home" }, 584],
      ] as const) {
        scrollTo(from);
        expect(press(key)).toBe(true);
        expect(zone().scrollTop).toBe(to);
      }
      // Arrastada mais abaixo, fica onde está. O foco no body: o navegador rolaria a ficha mesmo assim.
      touch("touchStart");
      scrollTo(300);
      expect(press({ key: "Home" }, document.body)).toBe(true);
      expect(zone().scrollTop).toBe(300);
      expect(onDismissSheet).not.toHaveBeenCalled();
    });

    it("leaves alone the keys that raise it, that type in a field or that scroll something else", () => {
      content = 2000;
      render(
        <MatchStageTemplate
          {...base}
          panel={<p tabIndex={-1}>queue</p>}
          sheet={
            <>
              <button>section</button>
              <input aria-label="field" />
            </>
          }
        />,
      );
      scrollTo(2000);
      expect(fireEvent.keyDown(body(), { key: "PageDown" })).toBe(true);
      expect(fireEvent.keyDown(screen.getByLabelText("field"), { key: "Home" })).toBe(true);
      expect(fireEvent.keyDown(screen.getByText("queue"), { key: "Home" })).toBe(true);
      expect(fireEvent.keyDown(screen.getByText("section"), { key: " ", shiftKey: true })).toBe(true);
      expect(zone().scrollTop).toBe(2000);
      expect(zone().style.overflowY).toBe("");
    });

    it("tells who closed with the focus inside, and only then", () => {
      const onSheetFocusLost = vi.fn();
      const props = { ...base, onSheetFocusLost };
      const { rerender } = render(<MatchStageTemplate {...props} />);
      rerender(<MatchStageTemplate {...props} sheetOpen={false} />);
      expect(onSheetFocusLost).not.toHaveBeenCalled();
      rerender(<MatchStageTemplate {...props} />);
      screen.getByText("section").focus();
      rerender(<MatchStageTemplate {...props} sheetOpen={false} />);
      expect(onSheetFocusLost).toHaveBeenCalledTimes(1);
    });

    it("closes with the finger on the glass wherever the gesture began", () => {
      const onDismissSheet = vi.fn();
      content = 2000;
      render(<MatchStageTemplate {...base} onDismissSheet={onDismissSheet} />);
      scrollTo(900);
      touch("touchStart");
      scrollTo(90);
      expect(onDismissSheet).toHaveBeenCalledTimes(1);
    });

    it("stops at the opening height a wheel burst that began above it", () => {
      const onDismissSheet = vi.fn();
      content = 2000;
      render(<MatchStageTemplate {...base} onDismissSheet={onDismissSheet} />);
      const turn = (timeStamp: number) => {
        const e = new WheelEvent("wheel", { deltaY: -100, bubbles: true, cancelable: true });
        Object.defineProperty(e, "timeStamp", { value: timeStamp });
        act(() => void body().dispatchEvent(e));
        return e.defaultPrevented;
      };
      scrollTo(900);
      turn(1000);
      scrollTo(60, false);
      expect(zone().scrollTop).toBe(584);
      expect(turn(1200)).toBe(true);
      // Depois da pausa é outro gesto.
      expect(turn(1500)).toBe(false);
      scrollTo(60, false);
      expect(onDismissSheet).toHaveBeenCalledTimes(1);
    });

    const wheel = (el: Element, timeStamp: number, init: WheelEventInit = {}) => {
      const e = new WheelEvent("wheel", { deltaY: -100, bubbles: true, cancelable: true, ...init });
      Object.defineProperty(e, "timeStamp", { value: timeStamp });
      act(() => void el.dispatchEvent(e));
      return e.defaultPrevented;
    };

    it("stays held while a burst that cannot be canceled keeps coming", () => {
      content = 2000;
      render(<MatchStageTemplate {...base} />);
      scrollTo(900);
      wheel(body(), 1000, { cancelable: false });
      zone().scrollTop = 60;
      act(() => {
        fireEvent.scroll(zone());
        vi.advanceTimersByTime(20);
      });
      for (let t = 1200; t <= 2000; t += 200) {
        act(() => vi.advanceTimersByTime(200));
        expect(zone().style.overflowY).toBe("hidden");
        wheel(body(), t, { cancelable: false });
      }
      expect(zone().scrollTop).toBe(584);
      // Virou para cima no meio da rajada: sobe na hora.
      wheel(body(), 2100, { deltaY: 100, cancelable: false });
      expect(zone().style.overflowY).toBe("");
      wheel(body(), 2200, { cancelable: false });
      expect(zone().style.overflowY).toBe("hidden");
      act(() => vi.advanceTimersByTime(260));
      expect(zone().style.overflowY).toBe("");
    });

    it("keeps the wheel gesture that began on it away from the master's panel", () => {
      const onPanelWheel = vi.fn();
      render(<MatchStageTemplate {...base} panel={<p onWheel={onPanelWheel}>queue</p>} />);
      wheel(body(), 1000);
      expect(wheel(screen.getByText("queue"), 1100)).toBe(true);
      expect(onPanelWheel).not.toHaveBeenCalled();
    });

    it("is not closed by the ghost click of the tap that opened it", () => {
      const onDismissSheet = vi.fn();
      const props = { ...base, stage: <button>piece</button>, onDismissSheet };
      const { rerender } = render(<MatchStageTemplate {...props} sheetOpen={false} />);
      fireEvent.pointerDown(screen.getByText("piece"));
      rerender(<MatchStageTemplate {...props} />);
      const scrim = screen.getByTestId("sheet-scrim");
      fireEvent.mouseDown(scrim, { detail: 1 });
      fireEvent.click(scrim, { detail: 1 });
      expect(onDismissSheet).not.toHaveBeenCalled();
      fireEvent.pointerDown(scrim);
      fireEvent.click(scrim, { detail: 1 });
      expect(onDismissSheet).toHaveBeenCalledTimes(1);
    });

    it("leaves what the map shows alone", () => {
      const onPanelCover = vi.fn();
      const { container } = render(<MatchStageTemplate {...base} onPanelCover={onPanelCover} />);
      scrollTo(400);
      expect(onPanelCover.mock.calls.every(([px]) => px === 0)).toBe(true);
      expect(container.querySelector("main")!.style.getPropertyValue("--panel-cover")).toBe("");
    });

    it("opens again at its height when it turns from a column back into a sheet", () => {
      const onDismissSheet = vi.fn();
      const props = { ...base, onDismissSheet };
      const { rerender } = render(<MatchStageTemplate {...props} />);
      scrollTo(700);
      stage = 0;
      zone().scrollTop = 0;
      rerender(<MatchStageTemplate {...props} />);
      stage = 744;
      act(() => void fireEvent.scroll(zone()));
      rerender(<MatchStageTemplate {...props} />);
      act(() => vi.advanceTimersByTime(400));
      expect(zone().scrollTop).toBe(584);
      expect(onDismissSheet).not.toHaveBeenCalled();
    });

    it("never takes clicks nor the wheel as a column or a box", () => {
      stage = 0;
      const onSection = vi.fn();
      const { container } = render(<MatchStageTemplate {...base} sheet={<button onClick={onSection}>section</button>} />);
      fireEvent.pointerDown(container.querySelector("main")!);
      fireEvent.click(screen.getByText("section"), { detail: 1 });
      expect(onSection).toHaveBeenCalledTimes(1);
      const wheel = (el: Element) => {
        const e = new WheelEvent("wheel", { deltaY: -50, bubbles: true, cancelable: true });
        act(() => void el.dispatchEvent(e));
        return e.defaultPrevented;
      };
      wheel(screen.getByText("section"));
      expect(wheel(container.querySelector("main")!)).toBe(false);
    });

    it("never remounts the sheet when it opens or closes", () => {
      const { rerender } = render(<MatchStageTemplate {...base} sheetOpen={false} />);
      const section = screen.getByText("section");
      rerender(<MatchStageTemplate {...base} />);
      expect(screen.getByText("section")).toBe(section);
    });
  });

  describe("the head on top of the pushed panel", () => {
    const base = {
      topbar: <div />,
      rail: <div />,
      stage: <div data-testid="stage-content" />,
      panel: <div />,
      panelHalf: true,
      columnWidth: MASTER_COLUMN_WIDTH,
    };
    const stageZone = () => screen.getByTestId("stage-content").parentElement!;

    beforeEach(() => {
      vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(
        () => ({ height: 300, width: 753 }) as DOMRect,
      );
    });
    afterEach(() => vi.restoreAllMocks());

    it("lets the head overflow the panel, which stays in its own row", () => {
      render(<MatchStageTemplate {...base} panelHead />);
      const rules = declarationsOf(screen.getByTestId("match-panel"));
      expect(lastValue(rules, "grid-area")).toBe("panel");
      expect(lastValue(rules, "position")).toBe("relative");
      expect(lastValue(rules, "z-index")).toBe("45");
      expect(lastValue(rules, "display")).toBe("flex");
      expect(lastValue(rules, "flex-direction")).toBe("column");
      expect(lastValue(rules, "overflow")).toBe("visible");
      expect(lastValue(rules, "max-height")).toBe("none");
      expect(lastValue(rules, "margin")).toBeUndefined();
      expect(lastValue(rules, "border-radius")).toBeUndefined();
      expect(lastValue(rules, "box-shadow")).toBeUndefined();
    });

    it("scrolls inside with or without the head, which only raises the panel over the map", () => {
      const { rerender } = render(<MatchStageTemplate {...base} panelInnerScroll />);
      const rule = (p: string) => lastValue(declarationsOf(screen.getByTestId("match-panel")), p);
      expect(rule("display")).toBe("flex");
      expect(rule("overflow")).toBe("visible");
      expect(rule("z-index")).toBe("auto");
      expect(rule("grid-area")).toBe("panel");
      rerender(<MatchStageTemplate {...base} panelInnerScroll panelHead />);
      expect(rule("z-index")).toBe("45");
      rerender(<MatchStageTemplate {...base} />);
      expect(rule("display")).toBe("block");
      expect(rule("overflow-y")).toBe("auto");
    });

    it("scrolls the whole column again with side columns", () => {
      render(<MatchStageTemplate {...base} panelHead />);
      const panel = screen.getByTestId("match-panel");
      for (const at of [media.side, media.landscapePhone]) {
        const rules = declarationsOf(panel, at);
        expect(lastValue(rules, "position")).toBe("static");
        expect(lastValue(rules, "z-index")).toBe("auto");
        expect(lastValue(rules, "display")).toBe("block");
        expect(lastValue(rules, "overflow-x")).toBe("hidden");
        expect(lastValue(rules, "overflow-y")).toBe("auto");
      }
    });

    it("never touches the grid of the map when the head comes and goes", () => {
      const { rerender } = render(<MatchStageTemplate {...base} />);
      const grid = () => declarationsOf(stageZone().parentElement!);
      const before = grid();
      rerender(<MatchStageTemplate {...base} panelHead />);
      expect(grid()).toBe(before);
    });

    it("reports and lifts only the height of the head", () => {
      const onPanelCover = vi.fn();
      const { rerender } = render(<MatchStageTemplate {...base} panelHead onPanelCover={onPanelCover} />);
      expect(onPanelCover).toHaveBeenLastCalledWith(headOverhang(753));
      expect(stageZone().style.getPropertyValue("--panel-cover")).toBe(`${headOverhang(753)}px`);
      expect(lastValue(declarationsOf(stageZone()), "--stage-bottom-inset")).toBe("var(--panel-cover, 0px)");
      expect(lastValue(declarationsOf(stageZone(), media.side), "--stage-bottom-inset")).toBe("0px");
      rerender(<MatchStageTemplate {...base} onPanelCover={onPanelCover} />);
      expect(onPanelCover).toHaveBeenLastCalledWith(0);
      expect(lastValue(declarationsOf(stageZone()), "--stage-bottom-inset")).toBe("0px");
    });

    it("leaves the room under the head to the end of the scrolling lists, not as padding", () => {
      const surface = () => screen.getByTestId("aside-content").parentElement!;
      const room = (at?: string) => lastValue(declarationsOf(surface(), at), "--aside-end-room");
      const padding = (at?: string) => lastValue(declarationsOf(surface(), at), "padding-bottom");
      const aside = <div data-testid="aside-content" />;
      const { rerender } = render(<MatchStageTemplate {...base} panelHead aside={aside} />);
      expect(room(media.tabletPortrait)).toBe("var(--panel-cover, 0px)");
      expect(padding(media.tabletPortrait)).toBeUndefined();
      expect(surface().style.getPropertyValue("--panel-cover")).toBe(`${headOverhang(753)}px`);
      expect(room()).toBeUndefined();
      expect(room(media.side)).toBeUndefined();
      rerender(<MatchStageTemplate {...base} aside={aside} />);
      expect(room(media.tabletPortrait)).toBeUndefined();
    });
  });
});
