import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { StatusEffect } from "../../combat/combatMessages";
import StatusTagList from "../StatusTagList";

function fx(over: Partial<StatusEffect> & Pick<StatusEffect, "kind">): StatusEffect {
  return { id: over.kind, params: {}, appliedAt: "2026-12-05T00:00:00Z", ...over };
}

describe("StatusTagList", () => {
  it("dims an exclusive status for the chosen player", () => {
    render(<StatusTagList isMaster={false} effects={[fx({ kind: "prone", onlyYou: true })]} />);
    expect(screen.getByRole("listitem")).toHaveStyle({ opacity: "0.5" });
  });

  it("shows the name and the alias after a dot", () => {
    render(<StatusTagList isMaster={false} effects={[fx({ kind: "restrained", alias: "Amarrado" })]} />);
    expect(screen.getByText("Preso")).toBeInTheDocument();
    expect(screen.getByText("· Amarrado")).toBeInTheDocument();
  });

  it("shows the number when the status has one", () => {
    render(<StatusTagList isMaster={false} effects={[fx({ kind: "paralyzed", params: { points: 5 } })]} />);
    expect(screen.getByText("Paralisado")).toBeInTheDocument();
    expect(screen.getByText("5")).toBeInTheDocument();
  });

  it("orders the items with sortStatuses", () => {
    render(
      <StatusTagList
        isMaster={false}
        effects={[fx({ kind: "hidden" }), fx({ kind: "restrained" }), fx({ kind: "dead" })]}
      />,
    );
    const items = screen.getAllByRole("listitem").map((i) => i.textContent);
    expect(items).toEqual(["Morto", "Preso", "Escondido"]);
    expect(screen.getByRole("list", { name: "Status" })).toBeInTheDocument();
  });

  it("renders nothing for an empty list", () => {
    const { container } = render(<StatusTagList isMaster effects={[]} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("dims non-public items only for the master", () => {
    const e = fx({ kind: "restrained", public: false });
    const { rerender } = render(<StatusTagList isMaster effects={[e]} />);
    expect(screen.getByRole("listitem")).toHaveStyle({ opacity: "0.5" });
    rerender(<StatusTagList isMaster={false} effects={[e]} />);
    expect(screen.getByRole("listitem")).not.toHaveStyle({ opacity: "0.5" });
  });

  it("makes each tag a button when there is onSelect, without bubbling the click", () => {
    const onSelect = vi.fn();
    const outer = vi.fn();
    render(
      <div onClick={outer}>
        <StatusTagList isMaster effects={[fx({ kind: "prone", id: "e1" })]} onSelect={onSelect} after={<span>fim</span>} />
      </div>,
    );
    fireEvent.click(screen.getByRole("button", { name: /Caído/ }));
    expect(onSelect).toHaveBeenCalledWith("e1");
    expect(outer).not.toHaveBeenCalled();
    expect(screen.getByText("fim")).toBeInTheDocument();
  });

  it("renders the trailing content even with no effect", () => {
    render(<StatusTagList isMaster effects={[]} after={<button type="button">＋ status</button>} />);
    expect(screen.getByRole("button", { name: "＋ status" })).toBeInTheDocument();
  });

  it("tags are not buttons without onSelect", () => {
    render(<StatusTagList isMaster={false} effects={[fx({ kind: "prone" })]} />);
    expect(screen.queryByRole("button")).toBeNull();
  });
});
