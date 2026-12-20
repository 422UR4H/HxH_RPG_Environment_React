import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { mockPointer } from "../../../../test/mockPointer";
import { alpha, colors } from "../../../../styles/tokens";
import { ResourceControls } from "../ResourceControls";

const vitals = {
  hp: { current: 68, max: 100, min: -20 },
  sp: { current: 34, max: 60, min: 0 },
  aura: { current: 72, max: 90, min: 0 },
};
const bar = (name: string) => screen.getByRole("progressbar", { name });
const selectBar = (name: string) => fireEvent.click(screen.getByRole("button", { name: new RegExp(name) }));
const action = (name: string) => fireEvent.click(screen.getByRole("radio", { name }));
const apply = () => screen.getByRole("button", { name: "Aplicar" });
const amount = () => screen.getByRole("spinbutton");

let restorePointer = () => {};
afterEach(() => restorePointer());

describe("ResourceControls", () => {
  it("shows the player the current and maximum values in one row, without the master's arrow", () => {
    render(<ResourceControls vitals={vitals} initiallyExpanded />);
    expect(bar("Vida").parentElement).toHaveTextContent("68 / 100");
    expect(bar("Vida").parentElement).toHaveStyle({ display: "grid", minHeight: "26px" });
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.getByRole("separator")).toHaveStyle({ background: alpha(colors.textPrimary, 0.14) });
  });

  it("keeps the arrow on the divider below all bars and the projected value in the summary", () => {
    render(<ResourceControls vitals={vitals} initiallyExpanded={false} onAdjust={vi.fn()} />);
    const toggle = screen.getByRole("button", { name: "Expandir ajustes" });
    expect(toggle.parentElement).toHaveStyle({ marginTop: "18px", background: alpha(colors.textPrimary, 0.14) });
    expect(screen.queryByRole("separator")).toBeNull();
    fireEvent.click(toggle);
    expect(screen.queryByRole("separator")).toBeNull();
    expect(toggle.parentElement).toHaveStyle({ marginTop: "24px", background: alpha(colors.textPrimary, 0.14) });
    expect(apply().compareDocumentPosition(toggle) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.getByRole("status")).toHaveStyle({ paddingLeft: "6px" });
    expect(bar("Vida").parentElement).toHaveTextContent("68 / 100");
    expect(bar("Vida").parentElement).not.toHaveTextContent("→");
    expect(screen.getByRole("status")).toHaveTextContent("68 → 58");
    fireEvent.click(toggle);
    expect(screen.queryByRole("separator")).toBeNull();
  });

  it("keeps player bars read-only and omits the divider if there are no effects", () => {
    render(<ResourceControls vitals={vitals} initiallyExpanded showDivider={false} />);
    expect(bar("Vida")).toHaveAttribute("aria-valuemax", "100");
    expect(bar("Stamina")).toHaveAttribute("aria-valuenow", "34");
    expect(bar("Aura")).toHaveAttribute("aria-valuenow", "72");
    expect(screen.queryByRole("separator")).toBeNull();
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.queryByRole("spinbutton")).toBeNull();
  });

  it("expands from a bar or arrow and previews without modifying the live value", () => {
    const send = vi.fn();
    render(<ResourceControls vitals={vitals} initiallyExpanded={false} onAdjust={send} />);
    expect(screen.queryByRole("spinbutton")).toBeNull();
    selectBar("Aura");
    expect(screen.getByRole("status")).toHaveTextContent("Aura 72 → 62 (−10)");
    expect(bar("Aura")).toHaveAttribute("aria-valuenow", "72");
    fireEvent.click(apply());
    expect(send).toHaveBeenCalledWith({ resource: "aura", operation: "subtract", value: 10, expectedCurrent: 72 });
    expect(bar("Aura")).toHaveAttribute("aria-valuenow", "72");
    expect(screen.getByRole("status")).not.toHaveTextContent("Aplicado");
    selectBar("Recolher ajustes");
    expect(screen.queryByRole("spinbutton")).toBeNull();
    selectBar("Expandir ajustes");
    expect(amount()).toHaveAttribute("aria-label", "Aura");
  });

  it("does not repeat a confirmed adjustment until the next preview", () => {
    const send = vi.fn();
    const { rerender } = render(<ResourceControls vitals={vitals} initiallyExpanded onAdjust={send} />);
    fireEvent.click(apply());
    rerender(<ResourceControls vitals={{ hp: { current: 58, max: 100 } }} initiallyExpanded onAdjust={send} />);
    fireEvent.click(apply());
    expect(send).toHaveBeenCalledTimes(1);
    action("Somar");
    fireEvent.click(apply());
    expect(send).toHaveBeenCalledTimes(2);
  });

  it("caps additions to the remaining capacity and waits for server confirmation", () => {
    const send = vi.fn();
    const before = { sp: { current: 58, max: 60 } };
    const { rerender } = render(<ResourceControls vitals={before} initiallyExpanded onAdjust={send} />);
    expect(screen.queryByRole("progressbar", { name: "Vida" })).toBeNull();
    action("Somar");
    fireEvent.wheel(amount(), { deltaY: -100 });
    expect(amount()).toHaveAttribute("aria-valuemax", "2");
    expect(amount()).toHaveAttribute("aria-valuenow", "2");
    expect(screen.getByRole("status")).toHaveTextContent("Stamina 58 → 60 (+2)");
    fireEvent.click(apply());
    expect(send).toHaveBeenCalledWith({ resource: "sp", operation: "add", value: 2, expectedCurrent: 58 });
    rerender(<ResourceControls vitals={before} initiallyExpanded onAdjust={send} pending />);
    fireEvent.click(apply());
    expect(send).toHaveBeenCalledTimes(1);
    rerender(<ResourceControls vitals={{ sp: { current: 60, max: 60 } }} initiallyExpanded onAdjust={send} />);
    expect(screen.getByRole("status")).toHaveTextContent("Aplicado · +2 de Stamina");
    expect(bar("Stamina")).toHaveAttribute("aria-valuenow", "60");
    fireEvent.click(apply());
    expect(send).toHaveBeenCalledTimes(1);
  });

  it("sets negative HP down to the character floor and shows rejections without confirming", () => {
    restorePointer = mockPointer("mouse");
    const send = vi.fn();
    const { rerender } = render(<ResourceControls vitals={vitals} initiallyExpanded onAdjust={send} />);
    action("Definir");
    expect(apply()).toHaveAttribute("aria-disabled", "true");
    fireEvent.change(amount(), { target: { value: "-25" } });
    expect(amount()).toHaveValue("-20");
    expect(screen.getByRole("status")).toHaveTextContent("Vida 68 → -20 (−88)");
    fireEvent.click(apply());
    expect(send).toHaveBeenCalledWith({ resource: "hp", operation: "set", value: -20, expectedCurrent: 68 });
    rerender(<ResourceControls vitals={vitals} initiallyExpanded onAdjust={send} error="Valor mudou." />);
    expect(screen.getByRole("alert")).toHaveTextContent("Valor mudou.");
    expect(screen.getByRole("status")).not.toHaveTextContent("Aplicado");
    expect(bar("Vida")).toHaveAttribute("aria-valuenow", "68");
  });

  it("blocks direct HP changes on dead characters", () => {
    const send = vi.fn();
    render(<ResourceControls vitals={{ hp: { current: -40, max: 55, min: -20 } }} initiallyExpanded dead onAdjust={send} />);
    action("Somar");
    fireEvent.click(apply());
    expect(send).not.toHaveBeenCalled();
    expect(apply()).toHaveAttribute("aria-disabled", "true");
  });

  it("keeps the visible number and the preview in sync when the live capacity shrinks", () => {
    restorePointer = mockPointer("mouse");
    const send = vi.fn();
    const { rerender } = render(<ResourceControls vitals={vitals} initiallyExpanded onAdjust={send} />);
    action("Somar");
    fireEvent.change(amount(), { target: { value: "25" } });
    rerender(<ResourceControls vitals={{ hp: { current: 97, max: 100 } }} initiallyExpanded onAdjust={send} />);
    expect(amount()).toHaveValue("3");
    expect(screen.getByRole("status")).toHaveTextContent("Vida 97 → 100 (+3)");
    fireEvent.click(apply());
    expect(send).toHaveBeenCalledWith({ resource: "hp", operation: "add", value: 3, expectedCurrent: 97 });
  });

  it.each(["mouse", "touch"] as const)("consumes wheel over the %s selector, respecting bounds", (kind) => {
    restorePointer = mockPointer(kind);
    const wheel = vi.fn();
    render(<div onWheel={wheel}><ResourceControls vitals={vitals} initiallyExpanded onAdjust={vi.fn()} /></div>);
    expect(fireEvent.wheel(amount(), { deltaY: -100 })).toBe(false);
    expect(amount()).toHaveAttribute("aria-valuenow", "11");
    expect(screen.getByRole("status")).toHaveTextContent("Vida 68 → 57 (−11)");
    fireEvent.wheel(screen.getByRole("button", { name: "Aumentar" }), { deltaY: 100 });
    expect(amount()).toHaveAttribute("aria-valuenow", "10");
    expect(wheel).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Aumentar" })).toHaveStyle({ background: colors.surfaceMuted });
    if (kind === "mouse") expect(amount()).toHaveStyle({ color: colors.textPrimary });
    selectBar("Stamina");
    action("Definir");
    fireEvent.keyDown(amount(), { key: "ArrowUp" });
    expect(screen.getByRole("status")).toHaveTextContent("Stamina 34 → 35 (+1)");
  });
});
