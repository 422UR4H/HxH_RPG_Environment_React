import { describe, it, vi, expect } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import MapCard from "../MapCard";
import { mapFixture, pieceFixture } from "../../../test/fixtures/map";

const map = {
  ...mapFixture,
  bg: { url: "/forest.jpg", x: 0, y: 0, width: 1500, height: 1500, rotation: 0, opacity: 1 },
  pieces: [{ ...pieceFixture, visible: false }],
};

describe("MapCard", () => {
  it("uses the background alone and falls back to the grid on error", () => {
    const { container, rerender } = render(<MapCard map={map} onClick={vi.fn()} />);
    const img = screen.getByAltText("");
    expect(img).toHaveAttribute("src", "/forest.jpg");
    expect(img).toHaveAttribute("loading", "lazy");
    expect(container.innerHTML).not.toContain(pieceFixture.characterId);
    fireEvent.error(img);
    expect(screen.queryByAltText("")).toBeNull();
    expect(container.querySelector("svg")).toBeTruthy();
    expect(screen.getByText(map.description!)).toBeVisible();
    rerender(<MapCard map={{ ...map, bg: { ...map.bg, url: "/other.jpg" } }} onClick={vi.fn()} />);
    expect(screen.getByAltText("")).toHaveAttribute("src", "/other.jpg");
  });

  it("distinguishes selected and unavailable choices, keeping the full name", () => {
    const onClick = vi.fn();
    const long = { ...mapFixture, name: "Árvore".repeat(40) };
    const { rerender } = render(<MapCard map={long} current tag="Mapa atual" onClick={onClick} />);
    const btn = screen.getByRole("button");
    expect(btn).toBeDisabled();
    expect(btn).toHaveTextContent(long.name);
    expect(btn).not.toHaveTextContent(mapFixture.description!);
    expect(btn.querySelector("svg")).toBeTruthy();
    fireEvent.click(btn);
    expect(onClick).not.toHaveBeenCalled();
    rerender(<MapCard map={long} selected tag="Visitado" onClick={onClick} />);
    expect(btn).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(btn);
    expect(onClick).toHaveBeenCalledOnce();
  });
});
