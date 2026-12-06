import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { PieceStack } from "../PieceStack";
import { PieceVitalBars, vitalBarsLayout } from "../PieceVitalBars";

describe("vitalBarsLayout", () => {
  it.each([
    [20, 32, 5, 2],
    [70, 112, 13, 4],
    [180, 288, 32, 10],
  ])("radius %i gives width %i, thickness %i, gap %i", (radius, width, thickness, gap) => {
    expect(vitalBarsLayout(radius)).toMatchObject({ width, thickness, gap });
  });
});

describe("PieceVitalBars", () => {
  it("empties a negative life bar and has no SP bar", () => {
    render(<PieceVitalBars radius={30} vitals={{ hp: { current: -40, max: 50 } }} />);
    expect(screen.getByTestId("fill-hp")).toHaveStyle({ width: "0%" });
    expect(screen.queryByTestId("fill-sp")).toBeNull();
  });

  it("fills proportionally and clamps at full", () => {
    render(<PieceVitalBars radius={30} vitals={{ hp: { current: 25, max: 50 }, sp: { current: 90, max: 30 } }} />);
    expect(screen.getByTestId("fill-hp")).toHaveStyle({ width: "50%" });
    expect(screen.getByTestId("fill-sp")).toHaveStyle({ width: "100%" });
  });

  it("renders nothing without vitals", () => {
    const { container } = render(<PieceVitalBars radius={30} vitals={{}} />);
    expect(container).toBeEmptyDOMElement();
  });
});

describe("PieceStack", () => {
  it("renders only the balloon when the other floors are missing", () => {
    render(<PieceStack balloon={<p>balão</p>} />);
    expect(screen.getByText("balão")).toBeInTheDocument();
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("does not bubble pointerdown from the strip or the box", () => {
    const onParent = vi.fn();
    render(
      <div onPointerDown={onParent}>
        <PieceStack strip={<button>faixa</button>} box={<span>caixa</span>} />
      </div>,
    );
    fireEvent.pointerDown(screen.getByText("faixa"));
    fireEvent.pointerDown(screen.getByText("caixa"));
    expect(onParent).not.toHaveBeenCalled();
  });

  it("does not reach window listeners (what the map listens to)", () => {
    const onWindow = vi.fn();
    window.addEventListener("pointerdown", onWindow);
    try {
      render(<PieceStack strip={<button>faixa</button>} box={<span>caixa</span>} />);
      fireEvent.pointerDown(screen.getByText("faixa"));
      fireEvent.pointerDown(screen.getByText("caixa"));
      expect(onWindow).not.toHaveBeenCalled();
    } finally {
      window.removeEventListener("pointerdown", onWindow);
    }
  });
});
