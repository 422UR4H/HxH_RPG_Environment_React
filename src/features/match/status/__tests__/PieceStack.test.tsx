import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { PieceStack } from "../PieceStack";
import { PieceVitalBars } from "../PieceVitalBars";

describe("PieceVitalBars", () => {
  const trigger = { label: "Gon", expanded: false, onToggle: () => {} };
  it("empties a negative life bar and has no SP bar", () => {
    render(<PieceVitalBars {...trigger} radius={30} vitals={{ hp: { current: -40, max: 50 } }} />);
    expect(screen.getByTestId("fill-hp")).toHaveStyle({ width: "0%" });
    expect(screen.queryByTestId("fill-sp")).toBeNull();
  });

  it("fills proportionally and clamps at full", () => {
    render(<PieceVitalBars {...trigger} radius={30} vitals={{ hp: { current: 25, max: 50 }, sp: { current: 90, max: 30 } }} />);
    expect(screen.getByTestId("fill-hp")).toHaveStyle({ width: "50%" });
    expect(screen.getByTestId("fill-sp")).toHaveStyle({ width: "100%" });
  });

  it("renders nothing without vitals", () => {
    const { container } = render(<PieceVitalBars {...trigger} radius={30} vitals={{}} />);
    expect(container).toBeEmptyDOMElement();
  });
});

describe("PieceStack", () => {
  it("makes the three bars one trigger and leaves the map out of the gesture", () => {
    const onMap = vi.fn();
    const onToggle = vi.fn();
    const vitals = { hp: { current: 5, max: 10 }, sp: { current: 10, max: 10 }, aura: { current: 3, max: 12 } };
    render(
      <div onPointerDown={onMap}>
        <PieceStack radius={70} anchorKey="c1" strip={<button>faixa</button>}
          bars={<PieceVitalBars radius={70} vitals={vitals} label="Gon" expanded={false} onToggle={onToggle} />} />
      </div>,
    );
    const trigger = screen.getByRole("button", { name: "Barras de Gon" });
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    expect(trigger).toHaveStyle({ width: "112px", gap: "4px" });
    expect(trigger.closest("[data-status-anchor=c1]")).toHaveStyle({ gap: "4px" });
    const aura = screen.getByTestId("fill-aura");
    expect(trigger).toContainElement(aura);
    expect(aura).toHaveStyle({ width: "25%" });
    fireEvent.pointerDown(aura);
    fireEvent.click(aura);
    expect(onMap).not.toHaveBeenCalled();
    expect(onToggle).toHaveBeenCalledOnce();
  });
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
