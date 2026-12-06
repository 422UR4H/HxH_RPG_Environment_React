import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { StatusEffect } from "../../combat/combatMessages";
import StatusTagList from "../StatusTagList";

function fx(over: Partial<StatusEffect> & Pick<StatusEffect, "kind">): StatusEffect {
  return { id: over.kind, params: {}, appliedAt: "2026-12-05T00:00:00Z", ...over };
}

describe("StatusTagList", () => {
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
});
