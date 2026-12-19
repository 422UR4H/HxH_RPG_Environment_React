import { describe, expect, it, vi } from "vitest";
import { createRef } from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import ActionLockBalloon from "../ActionLockBalloon";
import { placeBalloon } from "../balloonPlacement";
import type { StatusEffect } from "../../combat/combatMessages";
import { colors } from "../../../../styles/tokens";

const stunned: StatusEffect = { id: "e1", kind: "stunned", params: { points: 6 }, appliedAt: "" };
const rect = (left: number, top: number, width: number, height: number) =>
  ({ left, top, width, height, right: left + width, bottom: top + height }) as DOMRect;

describe("placeBalloon", () => {
  it("above the item: 20 px from the sides, as wide as the screen allows up to 440, arrow under the item", () => {
    const narrow = placeBalloon(rect(150, 700, 90, 56), "above", 390, 800);
    expect(narrow.width).toBe(350);
    expect(narrow.left).toBe(20);
    expect(narrow.bottom).toBe(800 - 700 + 14);
    // Centro do item (195) menos a borda esquerda do balão (20).
    expect(narrow.arrow).toBe(175);

    const wide = placeBalloon(rect(400, 700, 100, 56), "above", 1000, 800);
    expect(wide.width).toBe(440);
    expect(wide.left).toBe(450 - 220);
    expect(wide.arrow).toBe(220);
  });

  it("above the item: an item near the edge keeps the balloon inside and the arrow off the corner", () => {
    const p = placeBalloon(rect(0, 700, 60, 56), "above", 1000, 800);
    expect(p.left).toBe(20);
    // Perto demais do canto: a seta para 16 px da borda do balão, longe do raio.
    expect(p.arrow).toBe(16);
  });

  it("beside the item: to its right, vertically centred on it", () => {
    const p = placeBalloon(rect(0, 100, 64, 64), "beside", 1280, 800);
    expect(p.left).toBe(64 + 14);
    expect(p.top).toBe(132);
    expect(p.width).toBe(440);
  });

  it("beside the item: pushed down so its top (and the X) stays below the item top, arrow still on the item centre", () => {
    // Item no topo da coluna (top 44, 64 de altura): centrado, um balão de 120 subiria até y = 16.
    const p = placeBalloon(rect(0, 44, 64, 64), "beside", 1280, 800, 120);
    // Topo do balão = topo do item + 10 (o X vaza 10 para cima); o centro vertical é o topo mais metade da altura.
    expect(p.top).toBe(54 + 60);
    // Centro do item (76) menos o topo do balão (54).
    expect(p.arrow).toBe(22);
  });

  it("beside the item: a balloon that fits keeps the centred spot and needs no arrow offset", () => {
    const p = placeBalloon(rect(0, 300, 64, 64), "beside", 1280, 800, 40);
    expect(p.top).toBe(332);
    expect(p.arrow).toBeUndefined();
  });

  it("beside the item: the pushed arrow stays off the balloon corner", () => {
    const p = placeBalloon(rect(0, 44, 64, 10), "beside", 1280, 800, 120);
    expect(p.arrow).toBe(16);
  });

  it("beside the item: never wider than the room left on the screen", () => {
    const p = placeBalloon(rect(0, 100, 64, 64), "beside", 400, 800);
    expect(p.width).toBe(400 - 78 - 20);
  });
});

describe("ActionLockBalloon", () => {
  function setup(placement: "above" | "beside" = "above") {
    const anchor = document.createElement("button");
    document.body.appendChild(anchor);
    anchor.getBoundingClientRect = () => rect(150, 700, 90, 56);
    const anchorRef = createRef<HTMLButtonElement>() as { current: HTMLButtonElement | null };
    anchorRef.current = anchor;
    const onClose = vi.fn();
    render(<ActionLockBalloon anchorRef={anchorRef} effect={stunned} placement={placement} onClose={onClose} />);
    return { anchor, onClose };
  }

  it("shows the reason (strong, red) with the tag of the locking status, outside the stage tree", () => {
    setup();
    const balloon = screen.getByTestId("lock-balloon");
    expect(balloon.parentElement).toBe(document.body);
    const box = within(balloon).getByRole("status");
    expect(box).toHaveTextContent("Você está atordoado e não pode agir nem reagir enquanto durar.");
    expect(box).toHaveStyle({ borderWidth: "2px" });
    expect(within(box).getByText("atordoado")).toHaveStyle({ color: colors.feedbackDanger });
    expect(within(box).getByText("Atordoado")).toBeInTheDocument();
  });

  it("closes on the X", () => {
    const { onClose } = setup();
    fireEvent.click(screen.getByRole("button", { name: "Fechar aviso" }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("closes on a tap outside, but not on a tap inside it nor on the item (the page toggles that one)", () => {
    const { anchor, onClose } = setup();
    fireEvent.pointerDown(screen.getByRole("status"));
    fireEvent.pointerDown(anchor);
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.pointerDown(document.body);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("closes on Escape", () => {
    const { onClose } = setup();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("renders nothing without an anchor", () => {
    const onClose = vi.fn();
    render(<ActionLockBalloon anchorRef={{ current: null }} effect={stunned} placement="above" onClose={onClose} />);
    expect(screen.queryByTestId("lock-balloon")).toBeNull();
  });

  it("places itself from the item on screen and again when the window resizes", () => {
    const { anchor } = setup();
    const balloon = screen.getByTestId("lock-balloon");
    expect(balloon).toHaveStyle({ position: "fixed", left: "20px", width: "440px" });
    anchor.getBoundingClientRect = () => rect(150, 500, 90, 56);
    fireEvent(window, new Event("resize"));
    expect(balloon).toHaveStyle({ bottom: `${window.innerHeight - 500 + 14}px` });
  });
});
