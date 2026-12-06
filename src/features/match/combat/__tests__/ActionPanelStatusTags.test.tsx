import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import type { ComponentProps } from "react";
import PlayerActionPanel from "../PlayerActionPanel";
import MasterActPanel from "../MasterActPanel";
import { NO_STATUS_EFFECTS } from "../combatReducer";
import type { StatusEffect } from "../combatMessages";

vi.mock("../ActionComposer", () => ({ default: () => <div data-testid="composer" /> }));
vi.mock("../ActionHead", () => ({ default: () => <div data-testid="head" /> }));

const restrained: StatusEffect = { id: "s1", kind: "restrained", params: {}, appliedAt: "2026-12-01T00:00:00Z" };

const controls = (pick: boolean) =>
  ({
    targets: [{ actorId: "c2", status: "available" }],
    quick: vi.fn(),
    configure: vi.fn(),
    cancelPick: vi.fn(),
    pick: pick ? { actorId: "c2", kind: "escape" } : null,
  }) as unknown as ComponentProps<typeof PlayerActionPanel>["controls"];

function playerProps(over: Partial<ComponentProps<typeof PlayerActionPanel>>): ComponentProps<typeof PlayerActionPanel> {
  return {
    subject: undefined,
    subjectIsMine: true,
    vitals: {} as never,
    targetIds: [],
    subjectOf: vi.fn(),
    onFocus: vi.fn(),
    showFoot: false,
    onDeclare: vi.fn(),
    canDeclare: true,
    controls: controls(false),
    card: false,
    actorChoices: [],
    actorId: "c1",
    onChooseActor: vi.fn(),
    draft: {} as never,
    resolved: {} as never,
    verdict: {} as never,
    defaultCategory: "attack" as never,
    nameOf: () => "Gon",
    bars: null,
    onDraftChange: vi.fn(),
    subjectStatuses: NO_STATUS_EFFECTS,
    ...over,
  };
}

function masterProps(over: Partial<ComponentProps<typeof MasterActPanel>>): ComponentProps<typeof MasterActPanel> {
  return {
    subject: undefined,
    vitals: {} as never,
    actorId: "n1",
    npcIds: new Set(),
    targetIds: [],
    subjectOf: vi.fn(),
    onFocus: vi.fn(),
    npcs: [],
    onChooseActor: vi.fn(),
    onReleaseActor: vi.fn(),
    walls: [],
    onWallInteract: vi.fn(),
    onDismissWalls: vi.fn(),
    draft: {} as never,
    resolved: {} as never,
    verdict: {} as never,
    defaultCategory: "attack" as never,
    nameOf: () => "Gon",
    bars: null,
    onDraftChange: vi.fn(),
    onDeclare: vi.fn(),
    canDeclare: true,
    subjectStatuses: NO_STATUS_EFFECTS,
    ...over,
  };
}

const before = (a: HTMLElement, b: HTMLElement) =>
  expect(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

describe("status tags in the action panel", () => {
  it("player: tags come before the composer; none without status", () => {
    const { rerender } = render(<PlayerActionPanel {...playerProps({ subjectStatuses: [restrained] })} />);
    before(screen.getByText("Preso"), screen.getByTestId("composer"));
    rerender(<PlayerActionPanel {...playerProps({})} />);
    expect(screen.queryByRole("list", { name: "Status" })).toBeNull();
  });

  it("player card: the escape line stays first, the tags right after it", () => {
    render(
      <PlayerActionPanel {...playerProps({ card: true, controls: controls(true), subjectStatuses: [restrained] })} />,
    );
    const line = screen.getByRole("status");
    const tags = screen.getByRole("list", { name: "Status" });
    before(line, tags);
    before(tags, screen.getByText("Você é alvo"));
  });

  it("player card without a pick: tags still render, before the composer", () => {
    render(<PlayerActionPanel {...playerProps({ card: true, subjectStatuses: [restrained] })} />);
    expect(screen.getAllByRole("list", { name: "Status" })).toHaveLength(1);
    before(screen.getByText("Preso"), screen.getByTestId("composer"));
  });

  it("master: tags come before the composer; none without status", () => {
    const { rerender } = render(<MasterActPanel {...masterProps({ subjectStatuses: [restrained] })} />);
    before(screen.getByText("Preso"), screen.getByTestId("composer"));
    rerender(<MasterActPanel {...masterProps({})} />);
    expect(screen.queryByRole("list", { name: "Status" })).toBeNull();
  });

  it("top-level tags carry the section's 12px side padding; the in-section ones only vertical space", () => {
    const css = () => Array.from(document.querySelectorAll("style")).map((s) => s.textContent).join("\n");
    render(<MasterActPanel {...masterProps({ subjectStatuses: [restrained] })} />);
    expect(css()).toContain("padding:12px 12px 0;");
    expect(css()).not.toMatch(/margin-bottom:12px/);
    render(
      <PlayerActionPanel {...playerProps({ card: true, controls: controls(true), subjectStatuses: [restrained] })} />,
    );
    expect(css()).toContain("margin-top:8px;");
  });
});
