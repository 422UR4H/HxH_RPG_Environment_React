import { fireEvent, render, renderHook, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { usePieceStackItems } from "../usePieceStackItems";
import PieceAnchoredLayer from "../../combat/PieceAnchoredLayer";
import { createViewportStore } from "../../combat/viewportStore";
import { NO_STATUS_EFFECTS } from "../../combat/combatReducer";
import type { PieceAnchoredItem } from "../../combat/PieceAnchoredLayer";
import type { StatusEffect } from "../../combat/combatMessages";
import type { GridShape, Piece } from "../../../../types/tacticalMap";

const piece = (id: string, characterId: string, col: number, row: number): Piece => ({
  id, characterId, coord: { slot: { kind: "square", col, row }, z: 0 }, visible: true,
});
const effect = (id: string): StatusEffect =>
  ({ id, kind: "stunned", params: {}, appliedAt: "" }) as unknown as StatusEffect;

const grid: GridShape = {
  kind: "square", cols: 10, rows: 10, cellSize: 50, skewRatio: 1, rotation: 0,
  color: "grid", opacity: 1, lineStyle: "solid",
};

type Args = Parameters<typeof usePieceStackItems>[0];
const base = (over: Partial<Args> = {}): Args => ({
  pieces: [piece("p1", "c1", 1, 1)],
  statusEffects: { c1: [effect("e1")] },
  isMaster: true,
  barsOf: () => ({}),
  balloons: [],
  nameOf: (id) => id.toUpperCase(),
  ownerOf: () => ({ isNpc: true }),
  playerName: () => "um jogador",
  ...over,
});
const items = (over: Partial<Args> = {}) => renderHook(() => usePieceStackItems(base(over))).result.current;
const nodeOf = (item: PieceAnchoredItem, radius: number) =>
  typeof item.node === "function" ? item.node(radius) : item.node;

describe("usePieceStackItems", () => {
  const barsOf = () => ({ hp: { current: 20, min: -10, max: 30 } });

  it("opens adjustments and can apply the first status from the bars", () => {
    const onApplyStatus = vi.fn();
    const args = base({ barsOf, statusEffects: {}, onApplyStatus, onAdjust: vi.fn() });
    const { result } = renderHook(() => usePieceStackItems(args));
    const view = render(<>{nodeOf(result.current[0], 52)}</>);
    fireEvent.click(screen.getByRole("button", { name: /Barras de C1/ }));
    view.rerender(<>{nodeOf(result.current[0], 52)}</>);
    expect(screen.getByRole("spinbutton")).toBeInTheDocument();
    fireEvent.click(screen.getByText("＋ Aplicar status"));
    expect(onApplyStatus).toHaveBeenCalledWith("c1");
  });

  it("opens the effects with adjustments collapsed and ignores wheel inside the box", () => {
    const args = base({ barsOf, onAdjust: vi.fn() });
    const { result } = renderHook(() => usePieceStackItems(args));
    const view = render(<>{nodeOf(result.current[0], 52)}</>);
    fireEvent.click(screen.getByRole("button", { name: /Status de C1/ }));
    view.rerender(<>{nodeOf(result.current[0], 52)}</>);
    expect(screen.getByText("Vida")).toBeVisible();
    expect(screen.queryByRole("spinbutton")).toBeNull();
    fireEvent.wheel(screen.getByText("Vida"), { deltaY: 100 });
    expect(result.current[0].raised).toBe(true);
  });

  it("shows the exclusive hint to a player without giving them adjustment controls", () => {
    const args = base({ barsOf, isMaster: false, onAdjust: vi.fn(),
      statusEffects: { c1: [{ ...effect("e"), onlyYou: true }] } });
    const { result } = renderHook(() => usePieceStackItems(args));
    const view = render(<>{nodeOf(result.current[0], 52)}</>);
    fireEvent.click(screen.getByRole("button", { name: /Barras de C1/ }));
    view.rerender(<>{nodeOf(result.current[0], 52)}</>);
    expect(screen.getByText("só você e o mestre")).toBeVisible();
    expect(screen.getByText("Vida")).toBeVisible();
    expect(screen.queryByRole("spinbutton")).toBeNull();
  });

  it("one stack item for a character with status and no balloon", () => {
    const list = items();
    expect(list.map((i) => i.key)).toEqual(["stack-c1"]);
    expect(list[0]).toMatchObject({ characterId: "c1", placement: "above" });
  });

  it("a cell with two pieces yields one item, on the top piece, with the others' count in +N", () => {
    const list = items({
      pieces: [piece("p1", "c1", 1, 1), piece("p2", "c2", 1, 1)],
      topPieceId: "p1",
      statusEffects: { c1: [effect("a")], c2: [effect("b"), effect("c")] },
    });
    expect(list.map((i) => i.key)).toEqual(["stack-c1"]);
    render(<>{nodeOf(list[0], 30)}</>);
    expect(screen.getByRole("button", { name: /mais 2/ })).toBeInTheDocument();
    expect(screen.getByText("+2")).toBeInTheDocument();
  });

  it("opening the strip lists every piece of the cell, top first, and raises the item", () => {
    const args = base({
      pieces: [piece("p1", "c1", 1, 1), piece("p2", "c2", 1, 1)],
      topPieceId: "p1",
      statusEffects: { c1: [effect("a")], c2: [effect("b")] },
    });
    const { result, rerender } = renderHook(() => usePieceStackItems(args));
    expect(result.current[0].raised).toBeFalsy();
    const store = createViewportStore();
    store.set({ x: 0, y: 0, scale: 1 });
    const pieces = new Map(args.pieces.map((p) => [p.characterId, p]));
    const layer = () => (
      <PieceAnchoredLayer viewport={store} grid={grid} pieces={pieces} items={result.current} width={800} height={600} />
    );
    const { rerender: rerenderLayer } = render(layer());
    fireEvent.click(screen.getByRole("button", { name: /Status de C1/ }));
    rerender();
    rerenderLayer(layer());
    expect(result.current[0].raised).toBe(true);
    const box = screen.getByRole("group", { name: "Status" });
    const names = within(box).getAllByText(/^C[12]$/).map((n) => n.textContent);
    expect(names).toEqual(["C1", "C2"]);
  });

  it("closes the open box when its piece is no longer the top of any cell", () => {
    const args = base({ pieces: [piece("p1", "c1", 1, 1)] });
    const { result, rerender } = renderHook((a: Args) => usePieceStackItems(a), { initialProps: args });
    render(<>{nodeOf(result.current[0], 30)}</>);
    fireEvent.click(screen.getByRole("button", { name: /Status de C1/ }));
    rerender(args);
    expect(result.current[0].raised).toBe(true);
    rerender({ ...args, pieces: [piece("p9", "c9", 3, 3)], statusEffects: { c1: [effect("e1")], c9: [effect("e2")] } });
    // Sem dono, a caixa fecha: voltando a peça, ela não reabre sozinha.
    rerender(args);
    expect(result.current.find((i) => i.key === "stack-c1")?.raised).toBeFalsy();
  });

  it("the master's pencil and apply button close the box and open the right screen", () => {
    const onEditStatus = vi.fn();
    const onApplyStatus = vi.fn();
    const args = base({ onEditStatus, onApplyStatus });
    const { result, rerender } = renderHook((a: Args) => usePieceStackItems(a), { initialProps: args });
    const view = render(<>{nodeOf(result.current[0], 30)}</>);
    fireEvent.click(screen.getByRole("button", { name: /Status de C1/ }));
    rerender(args);
    view.rerender(<>{nodeOf(result.current[0], 30)}</>);
    fireEvent.click(screen.getByRole("button", { name: /^Editar / }));
    expect(onEditStatus).toHaveBeenCalledWith("c1", "e1");
    rerender(args);
    expect(result.current[0].raised).toBeFalsy();
    view.rerender(<>{nodeOf(result.current[0], 30)}</>);

    fireEvent.click(screen.getByRole("button", { name: /Status de C1/ }));
    rerender(args);
    view.rerender(<>{nodeOf(result.current[0], 30)}</>);
    fireEvent.click(screen.getByRole("button", { name: "＋ Aplicar status" }));
    expect(onApplyStatus).toHaveBeenCalledWith("c1");
    rerender(args);
    expect(result.current[0].raised).toBeFalsy();
  });

  it("a player's box has no pencil nor apply button even with the handlers", () => {
    const args = base({ isMaster: false, onEditStatus: vi.fn(), onApplyStatus: vi.fn() });
    const { result, rerender } = renderHook((a: Args) => usePieceStackItems(a), { initialProps: args });
    const view = render(<>{nodeOf(result.current[0], 30)}</>);
    fireEvent.click(screen.getByRole("button", { name: /Status de C1/ }));
    rerender(args);
    view.rerender(<>{nodeOf(result.current[0], 30)}</>);
    expect(screen.getByRole("group", { name: "Status" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Editar / })).toBeNull();
    expect(screen.queryByRole("button", { name: "＋ Aplicar status" })).toBeNull();
  });

  it("a player gets nothing for a character outside seenIds", () => {
    expect(items({ isMaster: false, seenIds: new Set(["other"]) })).toEqual([]);
  });

  it("the master has no seenIds and sees it", () => {
    expect(items({ isMaster: true })).toHaveLength(1);
  });

  it("a player sees own character when in seenIds, with bars", () => {
    const list = items({
      isMaster: false,
      seenIds: new Set(["c1"]),
      barsOf: () => ({ hp: { current: 5, max: 10 } }),
    });
    render(<>{nodeOf(list[0], 30)}</>);
    expect(screen.getByTestId("fill-hp")).toBeInTheDocument();
  });

  it("another piece of the cell with a balloon gets its own balloon-only item", () => {
    const list = items({
      pieces: [piece("p1", "c1", 1, 1), piece("p2", "c2", 1, 1)],
      topPieceId: "p1",
      balloons: [{ characterId: "c2", text: "−3", tone: "failure" }],
    });
    expect(list.map((i) => i.key).sort()).toEqual(["stack-c1", "stack-c2"]);
    render(<>{nodeOf(list.find((i) => i.key === "stack-c2")!, 30)}</>);
    expect(screen.getByRole("status")).toHaveTextContent("−3");
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("an item with no strip, bars nor balloon does not exist", () => {
    expect(items({ statusEffects: { c1: NO_STATUS_EFFECTS } })).toEqual([]);
  });

  it("a tiny radius renders the dot with the total", () => {
    const list = items({ statusEffects: { c1: [effect("a"), effect("b")] } });
    render(<>{nodeOf(list[0], 5)}</>);
    expect(screen.getByRole("button", { name: /Status de C1/ })).toHaveTextContent("2");
  });

  it("keeps the same array while nothing relevant changes", () => {
    const args = base();
    const { result, rerender } = renderHook(() => usePieceStackItems(args));
    const first = result.current;
    rerender();
    expect(result.current).toBe(first);
  });
});

describe("a touch on the strip never reaches the map", () => {
  it("stops pointerdown before the window bubble listener", () => {
    const { result } = renderHook(() => usePieceStackItems(base()));
    const store = createViewportStore();
    store.set({ x: 0, y: 0, scale: 1 });
    const onWindow = vi.fn();
    window.addEventListener("pointerdown", onWindow);
    render(
      <PieceAnchoredLayer viewport={store} grid={grid} pieces={new Map([["c1", piece("p1", "c1", 1, 1)]])}
        items={result.current} width={800} height={600} />,
    );
    fireEvent.pointerDown(screen.getByRole("button", { name: /Status de C1/ }));
    window.removeEventListener("pointerdown", onWindow);
    expect(onWindow).not.toHaveBeenCalled();
  });
});
