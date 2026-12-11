import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import OverhangClose from "../OverhangClose";

describe("OverhangClose", () => {
  it("is labeled 'Fechar' by default and calls onClose", () => {
    const onClose = vi.fn();
    render(<OverhangClose onClose={onClose} />);
    fireEvent.click(screen.getByRole("button", { name: "Fechar" }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("accepts a custom label", () => {
    render(<OverhangClose onClose={() => {}} label="Fechar aviso" />);
    expect(screen.getByRole("button", { name: "Fechar aviso" })).toBeInTheDocument();
  });
});
