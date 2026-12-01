import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import MapPickConfirm from "../MapPickConfirm";

describe("MapPickConfirm", () => {
  it("stays above what covers the bottom of the map", () => {
    render(<MapPickConfirm prompt="Toque na casa." note="Nota." canConfirm onConfirm={() => {}} />);
    let el: Element | null = screen.getByText("Toque na casa.");
    const css = Array.from(document.querySelectorAll("style")).map((s) => s.textContent).join("");
    const lifted = (e: Element) =>
      Array.from(e.classList).some((cls) =>
        new RegExp(`\\.${cls}\\{[^}]*bottom:calc\\(10px \\+ var\\(--stage-bottom-inset`).test(css),
      );
    while (el && !lifted(el)) el = el.parentElement;
    expect(el).not.toBeNull();
  });
});
