import { describe, it, expect, vi, afterEach } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import MapPieceOverlay from "../MapPieceOverlay";
import type { MapPieceAnchor } from "../MapPieceOverlay";
import { PieceStack } from "../../status/PieceStack";

const anchor = (over: Partial<MapPieceAnchor> = {}): MapPieceAnchor => ({
  key: "a", x: 100, y: 100, radius: 10, placement: "below", node: <span />, ...over,
});

describe("MapPieceOverlay", () => {
  const listeners: Array<() => void> = [];
  afterEach(() => {
    listeners.splice(0).forEach((off) => off());
    vi.restoreAllMocks();
  });

  it("raises only the open popover above the clock and map hints on small screens", () => {
    const { container } = render(<MapPieceOverlay width={390} height={372} anchors={[
      anchor({ key: "open", placement: "above", raised: true }),
      anchor({ key: "closed", placement: "above" }),
    ]} />);
    expect(container.querySelector("[data-anchor=open]")).toHaveStyle({ zIndex: "51" });
    expect(container.querySelector("[data-anchor=closed]")).not.toHaveStyle({ zIndex: "51" });
  });

  it("apertar um item não chega ao window (o pan do mapa), e o handler do próprio botão roda", () => {
    const onButtonDown = vi.fn();
    const onWindowDown = vi.fn();
    window.addEventListener("pointerdown", onWindowDown);
    listeners.push(() => window.removeEventListener("pointerdown", onWindowDown));
    render(
      <MapPieceOverlay
        width={800}
        height={600}
        anchors={[anchor({ node: <button onPointerDown={onButtonDown}>Esquivar</button> })]}
      />,
    );

    fireEvent.pointerDown(screen.getByRole("button", { name: "Esquivar" }));
    expect(onButtonDown).toHaveBeenCalledTimes(1);
    expect(onWindowDown).not.toHaveBeenCalled();
  });

  // Balão é só leitura: o toque sobre ele é do mapa (casa, peça, pan) — nada o corta no caminho.
  it("apertar um balão chega ao window, e o balão não recebe ponteiro", () => {
    const onWindowDown = vi.fn();
    window.addEventListener("pointerdown", onWindowDown);
    listeners.push(() => window.removeEventListener("pointerdown", onWindowDown));
    render(
      <MapPieceOverlay
        width={800}
        height={600}
        anchors={[anchor({ placement: "above", node: <span>balão</span> })]}
      />,
    );

    const balloon = screen.getByText("balão");
    fireEvent.pointerDown(balloon);
    expect(onWindowDown).toHaveBeenCalledTimes(1);
    expect(getComputedStyle(balloon.parentElement as HTMLElement).pointerEvents).toBe("none");
  });

  it("os botões de baixo recebem ponteiro", () => {
    render(
      <MapPieceOverlay
        width={800}
        height={600}
        anchors={[anchor({ placement: "below", node: <span>botões</span> })]}
      />,
    );
    expect(getComputedStyle(screen.getByText("botões").parentElement as HTMLElement).pointerEvents).toBe("auto");
  });

  // O jsdom não tem layout: a caixa de cada item vem de uma tabela, pelo `data-anchor` dele.
  function mockRects(rects: Record<string, { x: number; y: number; w: number; h: number }>) {
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
      const key = this.dataset.anchor ?? this.dataset.statusAnchor ??
        (this.hasAttribute("data-stack-balloon") ? "bubble" : "");
      const r = rects[key] ?? { x: 0, y: 0, w: 0, h: 0 };
      return { x: r.x, y: r.y, left: r.x, top: r.y, width: r.w, height: r.h, right: r.x + r.w, bottom: r.y + r.h, toJSON: () => r } as DOMRect;
    });
  }
  const shiftOf = (text: string) => screen.getByText(text).parentElement as HTMLElement;

  it("keeps each status above its own token when neighboring balloons overlap", () => {
    mockRects({
      a: { x: 50, y: 32, w: 100, h: 54 }, b: { x: 90, y: 32, w: 100, h: 54 },
      bubble: { x: 0, y: 0, w: 100, h: 20 },
      first: { x: 84, y: 56, w: 32, h: 30 }, second: { x: 124, y: 56, w: 32, h: 30 },
    });
    const { container } = render(<MapPieceOverlay width={800} height={600} anchors={[
      anchor({ key: "a", placement: "above", node: <PieceStack anchorKey="first" strip={<button>A</button>} balloon={<span>um</span>} /> }),
      anchor({ key: "b", placement: "above", x: 140, node: <PieceStack anchorKey="second" strip={<button>B</button>} balloon={<span>dois</span>} /> }),
    ]} />);
    const second = container.querySelector<HTMLElement>("[data-anchor=b] > div")!;
    expect(second.style.transform).toBe("");
    expect(second.style.getPropertyValue("--balloon-y")).toBe("-24px");
  });

  it("keeps the balloon above its own status when a neighboring reaction flips at the edge", () => {
    mockRects({
      a: { x: 10, y: 516, w: 80, h: 54 }, r: { x: 76, y: 590, w: 80, h: 60 },
      bubble: { x: 30, y: 516, w: 40, h: 20 },
      first: { x: 10, y: 540, w: 80, h: 30 },
    });
    const { container } = render(<MapPieceOverlay width={800} height={600} anchors={[
      anchor({ key: "a", x: 50, y: 580, placement: "above", node: <PieceStack anchorKey="first" strip={<button>A</button>} balloon={<span>um</span>} /> }),
      anchor({ key: "r", x: 116, y: 580, placement: "below", node: <span>reação</span> }),
    ]} />);
    const content = container.querySelector<HTMLElement>("[data-anchor=a] > div")!;
    expect(content.style.transform).toBe("translateY(-64px)");
    expect(content.style.getPropertyValue("--balloon-y")).toBe("0px");
  });

  it("balões que se sobrepõem empilham: o primeiro fica, o outro sobe o bastante", () => {
    mockRects({ a: { x: 90, y: 60, w: 40, h: 20 }, b: { x: 90, y: 60, w: 40, h: 20 } });
    render(
      <MapPieceOverlay
        width={800}
        height={600}
        anchors={[
          anchor({ key: "a", placement: "above", node: <span>balão A</span> }),
          anchor({ key: "b", placement: "above", node: <span>balão B</span> }),
        ]}
      />,
    );
    expect(shiftOf("balão A").style.transform).toBe("");
    expect(shiftOf("balão B").style.transform).toBe("translateY(-24px)");
  });

  it("balões que não se tocam ficam onde estão", () => {
    mockRects({ a: { x: 0, y: 60, w: 40, h: 20 }, b: { x: 200, y: 60, w: 40, h: 20 } });
    render(
      <MapPieceOverlay
        width={800}
        height={600}
        anchors={[
          anchor({ key: "a", placement: "above", node: <span>balão A</span> }),
          anchor({ key: "b", placement: "above", node: <span>balão B</span> }),
        ]}
      />,
    );
    expect(shiftOf("balão A").style.transform).toBe("");
    expect(shiftOf("balão B").style.transform).toBe("");
  });

  it("os botões de baixo não entram na pilha, nem se sobrepostos a um balão", () => {
    mockRects({ a: { x: 90, y: 60, w: 40, h: 20 }, r: { x: 90, y: 60, w: 40, h: 20 } });
    render(
      <MapPieceOverlay
        width={800}
        height={600}
        anchors={[
          anchor({ key: "a", placement: "above", node: <span>balão A</span> }),
          anchor({ key: "r", placement: "below", node: <span>botões</span> }),
        ]}
      />,
    );
    expect(shiftOf("balão A").style.transform).toBe("");
    expect(shiftOf("botões").style.transform).toBe("");
  });

  it("buttons that do not fit below the piece go above it, and its balloon stays on top of them", () => {
    // Peça em y 580 com raio 10: os botões (60 de altura) sairiam de 600.
    mockRects({ r: { x: 60, y: 590, w: 80, h: 60 }, a: { x: 80, y: 550, w: 40, h: 20 } });
    render(
      <MapPieceOverlay
        width={800}
        height={600}
        anchors={[
          anchor({ key: "r", y: 580, placement: "below", node: <span>botões</span> }),
          anchor({ key: "a", y: 580, placement: "above", node: <span>balão</span> }),
        ]}
      />,
    );
    expect(shiftOf("botões").style.transform).toBe("translateY(-80px)");
    // O balão (550..570) bateria nos botões (510..570): sobe para 486, 4 px acima deles.
    expect(shiftOf("balão").style.transform).toBe("translateY(-64px)");
  });
});
