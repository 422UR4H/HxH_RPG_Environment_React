import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { StatusEffect } from "../../combat/combatMessages";
import { PieceStatusStrip } from "../PieceStatusStrip";

function fx(kind: StatusEffect["kind"], over: Partial<StatusEffect> = {}): StatusEffect {
  return { id: `${kind}-${Math.random()}`, kind, params: {}, appliedAt: "2026-12-05T00:00:00Z", ...over };
}

function strip(over: Partial<React.ComponentProps<typeof PieceStatusStrip>> = {}) {
  return (
    <PieceStatusStrip
      effects={[]} extraCount={0} compact={false} isMaster={false} label="Gon" scale={1} expanded={false}
      onToggle={() => {}} {...over}
    />
  );
}

const SIX = [fx("paralyzed"), fx("restrained"), fx("slowed"), fx("bleeding"), fx("prone"), fx("hidden")];

describe("PieceStatusStrip", () => {
  it("scales the strip with the piece through the --s variable", () => {
    render(strip({ effects: [fx("hidden")], scale: 1.8 }));
    expect(screen.getByRole("button").style.getPropertyValue("--s")).toBe("1.8");
  });

  it("shows every icon and no +N with two effects", () => {
    const { container } = render(strip({ effects: [fx("restrained"), fx("hidden")] }));
    expect(container.querySelectorAll("svg")).toHaveLength(2);
    expect(screen.queryByText(/^\+/)).toBeNull();
  });

  it("shows three icons and +3 with six effects", () => {
    const { container } = render(strip({ effects: SIX }));
    expect(container.querySelectorAll("svg")).toHaveLength(3);
    expect(screen.getByText("+3")).toBeInTheDocument();
  });

  it("shares the available slots with effects on other pieces in this cell", () => {
    const { container, rerender } = render(strip({ effects: SIX, extraCount: 2, limit: 3 }));
    expect(container.querySelectorAll("svg")).toHaveLength(2);
    expect(screen.getByText("+6")).toBeInTheDocument();
    rerender(strip({ effects: SIX, extraCount: 2, limit: 1 }));
    expect(container.querySelectorAll("svg")).toHaveLength(0);
    expect(screen.getByText("8")).toBeInTheDocument();
    rerender(strip({ effects: [fx("dead")], extraCount: 2, limit: 1 }));
    expect(container.querySelectorAll("svg")).toHaveLength(1);
    expect(screen.getByText("+2")).toBeInTheDocument();
  });

  it("dims an exclusive effect for its player, leaving the public icon intact", () => {
    const { container } = render(strip({ effects: [fx("stunned", { onlyYou: true }), fx("prone")] }));
    const [exclusive, shared] = container.querySelectorAll("svg");
    expect(exclusive.parentElement).toHaveStyle({ opacity: "0.45" });
    expect(shared.parentElement).toHaveStyle({ opacity: "1" });
  });

  it("folds the extra count into the +N", () => {
    const { container } = render(strip({ effects: SIX.slice(0, 4), extraCount: 2 }));
    expect(container.querySelectorAll("svg")).toHaveLength(3);
    expect(screen.getByText("+3")).toBeInTheDocument();
  });

  it("shows +x after all icons when the effects fit in three", () => {
    const { container } = render(strip({ effects: SIX.slice(0, 2), extraCount: 2 }));
    expect(container.querySelectorAll("svg")).toHaveLength(2);
    expect(screen.getByText("+2")).toBeInTheDocument();
  });

  it("is only the +x chip with no effects", () => {
    const { container } = render(strip({ extraCount: 2 }));
    expect(container.querySelectorAll("svg")).toHaveLength(0);
    expect(screen.getByText("+2")).toBeInTheDocument();
  });

  it("shows the skull and the +N of the other pieces when dead", () => {
    const { container } = render(strip({ effects: [fx("dead"), fx("prone"), fx("bleeding", { params: { hpPerRound: 3 } })], extraCount: 1 }));
    expect(container.querySelectorAll("svg")).toHaveLength(1);
    expect(screen.getByText("+1")).toBeInTheDocument();
    expect(screen.queryByText("3")).toBeNull();
    expect(screen.getByRole("button")).toHaveAttribute("aria-label", "Status de Gon: Morto, mais 1");
  });

  it("shows only the skull when dead and alone in the square", () => {
    const { container } = render(strip({ effects: [fx("dead")] }));
    expect(container.querySelectorAll("svg")).toHaveLength(1);
    expect(screen.queryByText(/^\+/)).toBeNull();
    expect(screen.getByRole("button")).toHaveAttribute("aria-label", "Status de Gon: Morto");
  });

  it("compact shows the total, and the skull (with +N) when dead", () => {
    const { unmount } = render(strip({ compact: true, effects: [fx("prone"), fx("hidden"), fx("slowed")] }));
    expect(screen.getByText("3")).toBeInTheDocument();
    unmount();
    const { container } = render(strip({ compact: true, effects: [fx("dead"), fx("prone")], extraCount: 2 }));
    expect(container.querySelectorAll("svg")).toHaveLength(1);
    expect(screen.getByText("+2")).toBeInTheDocument();
    expect(screen.queryByText("2")).toBeNull();
  });

  it("dims non-public chips only for the master", () => {
    const effects = [fx("prone", { public: false })];
    const { container, rerender } = render(strip({ effects, isMaster: true }));
    expect(container.querySelector("svg")!.parentElement).toHaveStyle({ opacity: "0.45" });
    rerender(strip({ effects, isMaster: false }));
    expect(container.querySelector("svg")!.parentElement).not.toHaveStyle({ opacity: "0.45" });
  });

  it("follows expanded and calls onToggle", () => {
    const onToggle = vi.fn();
    render(strip({ effects: [fx("prone")], expanded: true, onToggle }));
    const btn = screen.getByLabelText("Status de Gon: Caído");
    expect(btn).toHaveAttribute("aria-expanded", "true");
    fireEvent.click(btn);
    expect(onToggle).toHaveBeenCalledTimes(1);
  });
});
