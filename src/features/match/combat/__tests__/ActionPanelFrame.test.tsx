import type { ReactNode } from "react";
import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import ActionPanelFrame from "../ActionPanelFrame";

describe("ActionPanelFrame", () => {
  it("puts what is below the fold after the body, marked for the card to measure", () => {
    render(
      <ActionPanelFrame notched head={<p>head</p>} below={<p>skills</p>}>
        <p>body</p>
      </ActionPanelFrame>,
    );
    const below = screen.getByText("skills").parentElement!;
    expect(below).toHaveAttribute("data-panel-below");
    expect(screen.getByTestId("action-panel-scroll")).toContainElement(below);
    const order = screen.getByText("body").compareDocumentPosition(below);
    expect(order & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("has no fold without it", () => {
    const { container } = render(
      <ActionPanelFrame head={null}>
        <p>body</p>
      </ActionPanelFrame>,
    );
    expect(container.querySelector("[data-panel-below]")).toBeNull();
  });

  const belowOf = (below: ReactNode) => {
    const { container } = render(
      <ActionPanelFrame notched head={null} below={below}>
        <p style={{ marginBottom: 40 }}>body</p>
      </ActionPanelFrame>,
    );
    const slot = container.querySelector("[data-panel-below]")!;
    return { slot: getComputedStyle(slot), gap: getComputedStyle(slot.parentElement!) };
  };

  it("keeps the space above the fold with padding, which no margin of the body swallows", () => {
    const { slot, gap } = belowOf(<p>skills</p>);
    expect(gap.paddingTop).toBe("30px");
    expect(slot.paddingTop).toBe("31px");
    for (const box of [slot, gap]) expect(parseFloat(box.marginTop || "0")).toBe(0);
  });

  it("takes no space when what is below renders nothing", () => {
    const Nothing = () => null;
    const { slot, gap } = belowOf(<Nothing />);
    expect(gap.paddingTop).toBe("0px");
    expect(slot.paddingTop).toBe("0px");
  });
});
