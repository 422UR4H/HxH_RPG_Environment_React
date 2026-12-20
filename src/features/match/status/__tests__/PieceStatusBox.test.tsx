import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { StatusEffect } from "../../combat/combatMessages";
import { PieceStatusBox } from "../PieceStatusBox";

function fx(kind: StatusEffect["kind"], over: Partial<StatusEffect> = {}): StatusEffect {
  return { id: `${kind}-${Math.random()}`, kind, params: {}, appliedAt: "2026-12-05T00:00:00Z", ...over };
}
const owner = { isNpc: true };
const names = (id: string) => id;

describe("PieceStatusBox", () => {
  it("refits after the camera moves an anchor without resizing the popover", async () => {
    const view = render(
      <div data-overlay-layer>
        <div data-anchor="piece"><div>
          <PieceStatusBox isMaster playerName={names} groups={[]} />
        </div></div>
      </div>,
    );
    const layer = view.container.querySelector<HTMLElement>("[data-overlay-layer]")!;
    const item = view.container.querySelector<HTMLElement>("[data-anchor]")!;
    const box = screen.getByRole("group", { name: "Status" });
    Object.defineProperty(box, "offsetWidth", { value: 318 });
    layer.getBoundingClientRect = () => new DOMRect(0, 0, 390, 372);
    box.parentElement!.getBoundingClientRect = () => new DOMRect(82, 175, 20, 20);
    item.style.left = "92px";
    await waitFor(() => expect(box.style.getPropertyValue("--shift")).toBe("71px"));
  });

  it("keeps the bars still as the editor opens unless the map edge forces a shift", () => {
    const popover = () => (
      <div data-overlay-layer>
        <div><PieceStatusBox isMaster playerName={names} groups={[]}><div>Vida</div></PieceStatusBox></div>
      </div>
    );
    const view = render(popover());
    const layer = view.container.querySelector<HTMLElement>("[data-overlay-layer]")!;
    const box = screen.getByRole("group", { name: "Status" });
    let height = 180;
    Object.defineProperty(box, "offsetHeight", { get: () => height });
    layer.getBoundingClientRect = () => new DOMRect(0, 0, 390, 600);
    box.parentElement!.getBoundingClientRect = () => new DOMRect(82, 240, 20, 20);
    const top = () => {
      view.rerender(popover());
      return 250 - height / 2 + parseFloat(box.style.getPropertyValue("--rise"));
    };
    expect(top()).toBe(160);
    height = 322;
    expect(top()).toBe(160);
    layer.getBoundingClientRect = () => new DOMRect(0, 0, 390, 440);
    expect(top()).toBe(114);
    height = 180;
    expect(top()).toBe(160);
  });

  it("sizes to its content, never over the layer, and keeps the status name on one line", () => {
    render(<PieceStatusBox isMaster={false} playerName={names}
      groups={[{ characterId: "a", name: "Gon", effects: [fx("prone")], owner }]} />);
    expect(screen.getByRole("group", { name: "Status" })).toHaveStyle({
      width: "max-content", minWidth: "190px", maxWidth: "calc(100vw - 16px)",
    });
    expect(screen.getByText("Caído")).toHaveStyle({ whiteSpace: "nowrap" });
  });

  it("has no character name with a single group", () => {
    render(<PieceStatusBox isMaster={false} playerName={names}
      groups={[{ characterId: "a", name: "Gon", effects: [fx("prone")], owner }]} />);
    expect(screen.getByText("Caído")).toBeInTheDocument();
    expect(screen.queryByText("Gon")).toBeNull();
  });

  it("names a lower piece when the top piece has bars but no effects", () => {
    render(<PieceStatusBox isMaster playerName={names} groups={[
      { characterId: "a", name: "Gon", effects: [], owner },
      { characterId: "b", name: "Killua", effects: [fx("prone")], owner },
    ]}><div>Vida</div></PieceStatusBox>);
    expect(screen.getByText("Killua")).toBeVisible();
  });

  it("names both groups, in order", () => {
    render(<PieceStatusBox isMaster={false} playerName={names} groups={[
      { characterId: "a", name: "Gon", effects: [fx("prone")], owner },
      { characterId: "b", name: "Killua", effects: [fx("hidden")], owner },
    ]} />);
    const found = screen.getAllByText(/^(Gon|Killua)$/).map((n) => n.textContent);
    expect(found).toEqual(["Gon", "Killua"]);
  });

  it("drops a group with no effects", () => {
    render(<PieceStatusBox isMaster={false} playerName={names} groups={[
      { characterId: "a", name: "Gon", effects: [fx("prone")], owner },
      { characterId: "b", name: "Killua", effects: [], owner },
    ]} />);
    expect(screen.queryByText("Killua")).toBeNull();
    expect(screen.queryByText("Gon")).toBeNull();
  });

  it("shows who sees it to the master only", () => {
    const groups = [{ characterId: "a", name: "Gon", owner,
      effects: [fx("prone", { public: true }), fx("hidden", { public: false })] }];
    const { unmount } = render(<PieceStatusBox isMaster playerName={names} groups={groups} />);
    expect(screen.getByText("público")).toBeInTheDocument();
    expect(screen.getByText("só o mestre")).toBeInTheDocument();
    unmount();
    render(<PieceStatusBox isMaster={false} playerName={names} groups={groups} />);
    expect(screen.queryByText("público")).toBeNull();
    expect(screen.queryByText("só o mestre")).toBeNull();
  });

  it("shows number and alias", () => {
    render(<PieceStatusBox isMaster={false} playerName={names}
      groups={[{ characterId: "a", name: "Gon", owner,
        effects: [fx("paralyzed", { params: { points: 5 }, alias: "Travado" })] }]} />);
    expect(screen.getByText("5")).toBeInTheDocument();
    expect(screen.getByText("Travado")).toBeInTheDocument();
  });

  it("gives the master a pencil per row and one apply button for the top character", () => {
    const onEdit = vi.fn();
    const onApply = vi.fn();
    render(<PieceStatusBox isMaster playerName={names} onEdit={onEdit} onApply={onApply} groups={[
      { characterId: "a", name: "Gon", effects: [], owner },
      { characterId: "b", name: "Killua", effects: [fx("prone", { id: "e1" })], owner },
    ]} />);
    fireEvent.click(screen.getByRole("button", { name: "Editar Caído" }));
    expect(onEdit).toHaveBeenCalledWith("b", "e1");
    const apply = screen.getAllByRole("button", { name: "＋ Aplicar status" });
    expect(apply).toHaveLength(1);
    fireEvent.click(apply[0]);
    expect(onApply).toHaveBeenCalledWith("a");
  });

  it("has no pencil nor apply button without the handlers (the player)", () => {
    render(<PieceStatusBox isMaster={false} playerName={names}
      groups={[{ characterId: "a", name: "Gon", effects: [fx("prone")], owner }]} />);
    expect(screen.queryByRole("button")).toBeNull();
  });
});
