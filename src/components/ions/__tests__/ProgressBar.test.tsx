import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import ProgressBar from "../ProgressBar";
import HpBar from "../../atoms/HpBar";
import SpBar from "../../atoms/SpBar";
import { alpha, colors } from "../../../styles/tokens";

// O jsdom descarta gradientes com calc(); confere a regra gerada pelo styled-components.
function fillRule() {
  const el = screen.getByTestId("progress-fill");
  return (
    Array.from(document.querySelectorAll("style"))
      .map((st) => st.textContent ?? "")
      .join("")
      .split("}")
      .find((rule) => el.className.split(" ").some((c) => c && rule.includes(`.${c}{`) && rule.includes("clip-path"))) ?? ""
  );
}

describe("ProgressBar", () => {
  it("renders a single label with current/max", () => {
    render(<ProgressBar current={7} max={20} color="red" />);
    expect(screen.getAllByText("7/20")).toHaveLength(1);
  });

  it("keeps the label at the right regardless of the fill", () => {
    const { rerender } = render(<ProgressBar current={2} max={20} color="red" />);
    const low = getComputedStyle(screen.getByText("2/20"));
    expect(low.left).toBe("auto");
    expect(low.width).not.toMatch(/%/);
    expect(low.transform).toBe("none");
    rerender(<ProgressBar current={18} max={20} color="red" />);
    const high = getComputedStyle(screen.getByText("18/20"));
    expect(high.left).toBe("auto");
    expect(high.textAlign).toBe(low.textAlign);
    expect(low.textAlign).toBe("right");
  });

  it("has no clipping layers", () => {
    const { container } = render(<ProgressBar current={7} max={20} color="red" />);
    expect(container.querySelector("[aria-hidden]")).toBeNull();
  });

  it("keeps progressbar semantics", () => {
    render(<ProgressBar current={7} max={20} min={0} color="red" />);
    const bar = screen.getByRole("progressbar");
    expect(bar).toHaveAttribute("aria-valuenow", "7");
    expect(bar).toHaveAttribute("aria-valuemin", "0");
    expect(bar).toHaveAttribute("aria-valuemax", "20");
  });

  it("clips the fill at the value", () => {
    render(<ProgressBar current={10} max={20} color="red" />);
    expect(screen.getByTestId("progress-fill")).toHaveStyle({ clipPath: "inset(0 50% 0 0)" });
  });

  it.each([
    [<HpBar current={10} max={20} />, colors.vitalHp, 0.1, "right"],
    [<HpBar current={10} max={20} mirrored />, colors.vitalHp, 0.1, "left"],
    [<SpBar current={10} max={20} />, colors.vitalSp, 0.3, "right"],
  ] as const)("shades only the label end of the resource fill (case %#)", (bar, color, opacity, side) => {
    render(bar);
    const fill = fillRule();
    expect(fill).toContain(`background-color:${color}`);
    expect(fill).toContain(
      `linear-gradient(to ${side}, transparent calc(100% - 10em), ${alpha(colors.shade, opacity)} calc(100% - 4.6em))`,
    );
  });

  it("keeps a flat fill when no shading is requested", () => {
    render(<ProgressBar current={10} max={20} color="red" />);
    expect(fillRule()).toContain("background-color:red");
    expect(fillRule()).not.toContain("linear-gradient");
  });

  it("centers the label in whole pixels with Roboto inside small containers", () => {
    render(<ProgressBar current={7} max={20} color="red" />);
    const css = Array.from(document.querySelectorAll("style"))
      .map((st) => st.textContent ?? "")
      .join("");
    expect(css).toContain("@container (max-width: 315px)");
    expect(css).toContain("font-variant-numeric:tabular-nums");
    expect(css).toContain("round(");
    expect(css).toContain("min-resolution: 1.45dppx");
  });

  it("fills from the right and keeps the number on the left when mirrored", () => {
    render(<ProgressBar current={25} max={100} color="red" mirrored />);
    expect(getComputedStyle(screen.getByTestId("progress-fill")).clipPath).toBe("inset(0 0 0 75%)");
    expect(getComputedStyle(screen.getByText("25/100")).textAlign).toBe("left");
  });

  it("is unchanged without mirrored", () => {
    render(<ProgressBar current={25} max={100} color="red" />);
    expect(getComputedStyle(screen.getByTestId("progress-fill")).clipPath).toBe("inset(0 75% 0 0)");
  });

  it("takes its font size from --progress-font-size, 3.8cqi by default", () => {
    render(<ProgressBar current={7} max={20} color="red" />);
    const css = Array.from(document.querySelectorAll("style")).map((st) => st.textContent ?? "").join("");
    expect(css).toContain("--fs:var(--progress-font-size, 3.8cqi)");
    expect(css).not.toMatch(/font-size:3\.8cqi/);
  });
});
