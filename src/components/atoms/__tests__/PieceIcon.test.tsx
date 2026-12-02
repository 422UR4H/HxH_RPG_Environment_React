import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import PieceIcon from "../PieceIcon";

describe("PieceIcon", () => {
  it("carries the board piece's relief over an avatar and over custom content", () => {
    const { rerender } = render(<PieceIcon />);
    const css = () => Array.from(document.querySelectorAll("style")).map((s) => s.textContent ?? "").join("");
    expect(screen.getByTestId("piece-relief")).toBeInTheDocument();
    expect(css()).toContain("radial-gradient(57.75% 57.75% at 50% 55.25%");
    expect(css()).toContain("radial-gradient(63% 63% at 50% 44.75%");
    rerender(<PieceIcon><span>x</span></PieceIcon>);
    expect(screen.getByTestId("piece-relief")).toBeInTheDocument();
  });

  it("casts a shadow on the board, unless told not to", () => {
    const { rerender } = render(<PieceIcon />);
    expect(screen.getByTestId("piece-shadow")).toBeInTheDocument();
    rerender(<PieceIcon shadow={false} />);
    expect(screen.queryByTestId("piece-shadow")).toBeNull();
    expect(screen.getByTestId("piece-relief")).toBeInTheDocument();
  });
});
