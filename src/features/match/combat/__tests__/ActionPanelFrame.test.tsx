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
});
