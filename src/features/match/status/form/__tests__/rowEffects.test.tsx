import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { selfIconFx } from "../../../../../styles/iconButtonFx";
import { gradients } from "../../../../../styles/tokens";
import CharacterRowCard from "../CharacterRowCard";
import type { CharacterRow } from "../characterRow";

const allCss = () =>
  Array.from(document.styleSheets)
    .flatMap((sheet) => Array.from(sheet.cssRules).map((r) => r.cssText))
    .join("\n")
    .replace(/\s+/g, "");

const squash = (s: string) => s.replace(/\s+/g, "");

const row = (coverUrl: string | null): CharacterRow =>
  ({ characterId: "c1", name: "Gon", className: "Hunter", avatarUrl: null, coverUrl }) as unknown as CharacterRow;

describe("CharacterRowCard scrim", () => {
  it("lays the dark side scrim over the cover", () => {
    render(<CharacterRowCard row={row("http://x/cover.png")} />);
    expect(screen.getByTestId("status-row-c1")).toBeInTheDocument();
    expect(allCss()).toContain(squash(gradients.cardScrimSide));
  });

  it("builds the side scrim from the card scrim colors", () => {
    expect(gradients.cardScrimSide).toMatch(/^linear-gradient\(to right, .+ 0, .+ 165px, transparent 225px\)$/);
  });
});

describe("selfIconFx", () => {
  const css = selfIconFx(1.15).join("").replace(/\s+/g, " ");
  it("grows and glows only under any-hover, never when disabled", () => {
    expect(css).toContain("@media (any-hover: hover)");
    expect(css).toContain("&:hover:not(:disabled)");
    expect(css).toContain("scale: 1.15;");
    expect(css).toContain("drop-shadow(");
  });
  it("presses to 0.98 on active", () => {
    expect(css).toContain("&:active:not(:disabled)");
    expect(css).toContain("scale: 0.98;");
  });
});
