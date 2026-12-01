import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent, within } from "@testing-library/react";
import ActionHead from "../ActionHead";
import type { FocusSubject } from "../panelFocus";

const ch = (id: string, name: string): FocusSubject => ({ kind: "character", id, name });
const gon = ch("a", "Gon");

describe("ActionHead", () => {
  it("shows the nick, the tag and both bars", () => {
    render(
      <ActionHead
        subject={gon}
        tag={{ label: "Você", tone: "self" }}
        vitals={{ hp: { current: 30, max: 100 }, sp: { current: 5, max: 10 } }}
        targets={[]}
        onFocus={() => {}}
      />,
    );
    expect(screen.getByText("Gon")).toBeInTheDocument();
    expect(screen.getByText("Você")).toBeInTheDocument();
    expect(within(screen.getByRole("group", { name: "Vida" })).getByRole("progressbar")).toHaveAttribute("aria-valuenow", "30");
    expect(within(screen.getByRole("group", { name: "Stamina" })).getByRole("progressbar")).toHaveAttribute("aria-valuenow", "5");
  });

  it("renders no bar without vitals", () => {
    render(<ActionHead subject={gon} vitals={{}} targets={[]} onFocus={() => {}} />);
    expect(screen.queryByRole("progressbar")).toBeNull();
  });

  it("shows a negative hp as an empty bar with the real number", () => {
    render(<ActionHead subject={gon} vitals={{ hp: { current: -40, max: 100 } }} targets={[]} onFocus={() => {}} />);
    expect(screen.getByText("-40/100")).toBeInTheDocument();
    expect(getComputedStyle(screen.getByTestId("progress-fill")).clipPath).toBe("inset(0 0 0 100%)");
  });

  it("shows only the life bar for a wall", () => {
    const wall: FocusSubject = { kind: "wall", id: "w", name: "Porta de madeira", wallType: "door", hp: 8, maxHp: 10 };
    render(<ActionHead subject={wall} vitals={{ hp: { current: 8, max: 10 } }} targets={[]} onFocus={() => {}} />);
    expect(screen.getByRole("group", { name: "Vida" })).toBeInTheDocument();
    expect(screen.queryByRole("group", { name: "Stamina" })).toBeNull();
  });

  it("lets a long name wrap instead of cutting it on one line", () => {
    render(<ActionHead subject={ch("w", "Porta de madeira")} vitals={{}} targets={[]} onFocus={() => {}} />);
    const style = getComputedStyle(screen.getByText("Porta de madeira"));
    expect(style.whiteSpace).not.toBe("nowrap");
    expect(style.lineHeight).toBe("1.15");
  });

  it("lists the other targets and switches the focus on tap", () => {
    const onFocus = vi.fn();
    render(
      <ActionHead
        subject={ch("b", "B")}
        vitals={{}}
        targets={[ch("a", "A"), ch("b", "B"), ch("c", "C")]}
        onFocus={onFocus}
      />,
    );
    expect(screen.getByRole("button", { name: "Ver A" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Ver B" })).toBeNull();
    // A faixa não engole o toque do mapa; só os avatares respondem.
    const button = screen.getByRole("button", { name: "Ver C" });
    expect(button.parentElement).toHaveStyle({ pointerEvents: "none" });
    expect(button).toHaveStyle({ pointerEvents: "auto" });
    fireEvent.click(button);
    expect(onFocus).toHaveBeenCalledWith("c");
  });

  it("has no target row with a single target", () => {
    render(<ActionHead subject={gon} vitals={{}} targets={[gon]} onFocus={() => {}} />);
    expect(screen.queryByRole("group", { name: "Alvos da ação" })).toBeNull();
  });

  it("toggles the tag when it is a button", () => {
    const onToggle = vi.fn();
    render(
      <ActionHead
        subject={gon}
        tag={{ label: "Alvo", tone: "target", pressed: false, onToggle }}
        vitals={{}}
        targets={[]}
        onFocus={() => {}}
      />,
    );
    const tag = screen.getByRole("button", { name: "Alvo" });
    expect(tag).toHaveAttribute("aria-pressed", "false");
    fireEvent.click(tag);
    expect(onToggle).toHaveBeenCalled();
  });

  describe("geometry", () => {
    const cssOf = (el: Element) => {
      const css = Array.from(document.querySelectorAll("style")).map((st) => st.textContent ?? "").join("");
      return Array.from(el.classList)
        .flatMap((cls) => Array.from(css.matchAll(new RegExp(`\\.${cls}\\{([^}]*)\\}`, "g")), (m) => m[1]))
        .join(";");
    };

    it("runs each bar from the side of the card to behind the circle, 3 px above the line", () => {
      render(<ActionHead subject={gon} vitals={{ hp: { current: 1, max: 2 }, sp: { current: 1, max: 2 } }} targets={[]} onFocus={() => {}} />);
      const medal = screen.getByRole("group", { name: "Vida" }).parentElement!;
      expect(cssOf(medal)).toMatch(/left:12px/);
      expect(cssOf(medal)).toMatch(/right:12px/);
      expect(cssOf(medal)).toMatch(/column-gap:52px/);
      expect(cssOf(medal)).toMatch(/bottom:calc\(100% \+ 3px\)/);
      expect(cssOf(medal.parentElement!.parentElement!)).toMatch(/--progress-font-size:clamp\(13px, ?3\.8cqi, ?20px\)/);
    });

    it("takes the touch on the bars and the circle only where the card says so", () => {
      const { container } = render(
        <ActionHead subject={gon} vitals={{ hp: { current: 1, max: 2 }, sp: { current: 1, max: 2 } }} targets={[]} onFocus={() => {}} />,
      );
      const circle = container.querySelector("[data-testid=piece-relief]")!.parentElement!.parentElement!;
      for (const el of [screen.getByRole("group", { name: "Vida" }), screen.getByRole("group", { name: "Stamina" }), circle]) {
        expect(cssOf(el)).toMatch(/pointer-events:var\(--head-events, ?none\)/);
      }
    });

    it("keeps no room for the circle inside the panel when stacked", () => {
      render(<ActionHead subject={gon} vitals={{}} targets={[]} onFocus={() => {}} />);
      expect(screen.getByTestId("head-room")).toHaveStyle({ display: "none" });
    });
  });
});
