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
  it("shows the player the current and maximum values in one row, without editing controls", () => {
    render(<ResourceControls vitals={vitals} initiallyExpanded />);
    expect(bar("Vida").parentElement).toHaveTextContent("68 / 100");
    expect(bar("Vida").parentElement).toHaveStyle({ display: "grid", minHeight: "26px" });
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.getByRole("separator")).toHaveStyle({ background: alpha(colors.textPrimary, 0.14) });
  });

  it("uses just the three bars to open, switch and collapse the shared editor", () => {
    const send = vi.fn();
    render(<ResourceControls vitals={vitals} initiallyExpanded={false} onAdjust={send} />);
    expect(screen.getAllByRole("button")).toHaveLength(3);
    const life = screen.getByRole("button", { name: /Vida/ });
    const stamina = screen.getByRole("button", { name: /Stamina/ });
    const separator = screen.getByRole("separator");
    expect(separator).toHaveStyle({ marginTop: "9px", background: alpha(colors.textPrimary, 0.14) });
    expect(life).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(life);
    expect(life).toHaveAttribute("aria-expanded", "true");
    const editor = document.getElementById(life.getAttribute("aria-controls")!);
    expect(editor).toContainElement(amount());
    expect(screen.getByRole("status")).toHaveStyle({ paddingLeft: "6px" });
    expect(bar("Vida").parentElement).toHaveTextContent("68 / 100");
    expect(bar("Vida").parentElement).not.toHaveTextContent("→");
    expect(screen.getByRole("status")).toHaveTextContent("68 → 58");
    action("Somar");
    fireEvent.click(stamina);
    expect(life).toHaveAttribute("aria-expanded", "false");
    expect(stamina).toHaveAttribute("aria-expanded", "true");
    expect(editor).toContainElement(amount());
    expect(screen.getByRole("status")).toHaveTextContent("Stamina 34 → 44");
    fireEvent.click(stamina);
    expect(stamina).toHaveAttribute("aria-expanded", "false");
    expect(editor).toHaveAttribute("inert");
    expect(screen.queryByRole("spinbutton")).toBeNull();
    expect(screen.getByRole("separator")).toBe(separator);
    expect(send).not.toHaveBeenCalled();
  });

  it("collapses on the first tap of the active bar when opened from the map bars", () => {
    render(<ResourceControls vitals={vitals} initiallyExpanded onAdjust={vi.fn()} />);
    expect(amount()).toHaveAttribute("aria-label", "Vida");
    selectBar("Vida");
    expect(screen.queryByRole("spinbutton")).toBeNull();
    selectBar("Vida");
    expect(amount()).toHaveAttribute("aria-label", "Vida");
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

  it("moves the same preview edge across the live value for operations and typed targets", () => {
    restorePointer = mockPointer("mouse");
    render(<ResourceControls vitals={vitals} initiallyExpanded onAdjust={vi.fn()} />);
    const life = bar("Vida");
    const edge = life.querySelector(".preview");
    const expectTarget = (target: number) => {
      expect(edge).toHaveStyle({ clipPath: `inset(0 ${100 - target}% 0 0)` });
      expect(life.querySelector(".preview")).toBe(edge);
      expect(life).toHaveAttribute("aria-valuenow", "68");
    };
    expectTarget(58);
    action("Somar");
    expectTarget(78);
    action("Retirar");
    expectTarget(58);
    action("Definir");
    expectTarget(10);
    for (const value of [80, 35, 71]) {
      fireEvent.change(amount(), { target: { value: String(value) } });
      expectTarget(value);
    }
  });

  it("restores the chosen quantity after a temporary limit and sends only the displayed value", () => {
    restorePointer = mockPointer("mouse");
    const send = vi.fn();
    render(<ResourceControls vitals={{ hp: { current: 99, max: 100 } }} initiallyExpanded onAdjust={send} />);
    fireEvent.change(amount(), { target: { value: "30" } });
    action("Somar");
    expect(amount()).toHaveValue("1");
    expect(screen.getByRole("status")).toHaveTextContent("99 → 100 (+1)");
    action("Definir");
    expect(amount()).toHaveValue("30");
    expect(screen.getByRole("status")).toHaveTextContent("99 → 30 (−69)");
    action("Retirar");
    expect(amount()).toHaveValue("30");
    action("Somar");
    fireEvent.click(apply());
    expect(send).toHaveBeenCalledWith({ resource: "hp", operation: "add", value: 1, expectedCurrent: 99 });
  });

  it("remembers the latest explicit edit across operations but resets when switching bars", () => {
    restorePointer = mockPointer("touch");
    render(<ResourceControls vitals={vitals} initiallyExpanded onAdjust={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "Aumentar" }));
    action("Somar");
    expect(amount()).toHaveAttribute("aria-valuenow", "11");
    fireEvent.wheel(amount(), { deltaY: -100 });
    action("Definir");
    expect(amount()).toHaveAttribute("aria-valuenow", "12");
    selectBar("Stamina");
    expect(amount()).toHaveAttribute("aria-valuenow", "34");
  });

  it.each(["0", "-8"])("restores a set value of %s after an impossible addition", (value) => {
    restorePointer = mockPointer("mouse");
    const send = vi.fn();
    render(<ResourceControls vitals={{ hp: { current: 50, max: 50, min: -20 } }} initiallyExpanded onAdjust={send} />);
    action("Definir");
    fireEvent.change(amount(), { target: { value } });
    action("Somar");
    expect(amount()).toHaveValue("1");
    fireEvent.click(apply());
    expect(send).not.toHaveBeenCalled();
    action("Definir");
    expect(amount()).toHaveValue(value);
    fireEvent.click(apply());
    expect(send).toHaveBeenCalledWith({ resource: "hp", operation: "set", value: Number(value), expectedCurrent: 50 });
  });

  it("expands from a bar and previews without modifying the live value", () => {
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
    selectBar("Aura");
    expect(screen.queryByRole("spinbutton")).toBeNull();
    selectBar("Aura");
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
    fireEvent.change(amount(), { target: { value: "68" } });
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
    expect(screen.getByRole("status")).toHaveTextContent("Stamina 34 → 11 (−23)");
  });
});
