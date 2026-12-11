import { describe, it, expect } from "vitest";
import { render, renderHook, screen } from "@testing-library/react";
import type { QueuedAction, StatusEffect } from "../../combat/combatMessages";
import QueuePanel from "../../combat/QueuePanel";
import { currentStatusNotes, queueStatusNotes } from "../statusNotes";
import { useQueueStatuses } from "../useQueueStatuses";

type Detail = NonNullable<QueuedAction["action"]>;
const detail = (over: Partial<Detail>): Detail => ({ ...over }) as Detail;
const eff = (over: Partial<StatusEffect> & Pick<StatusEffect, "kind">): StatusEffect => ({
  id: over.kind, params: {}, appliedAt: "2026-06-01T00:00:00Z", ...over,
});
const injured = eff({ kind: "injured", params: { injuries: { attack: "disabled", dodge: "hurt", movement: "disabled" } } });
const compelled = eff({ kind: "compelled", params: { conduct: "atacar o mais próximo", irresistible: true } });

describe("currentStatusNotes", () => {
  it("notes a disabled domain the action uses", () => {
    const lines = currentStatusNotes([injured], detail({ attack: {} }));
    expect(lines.map((l) => l.text)).toEqual(["Usa o ataque, que está inutilizado."]);
  });

  it("counts a feint as attack", () => {
    expect(currentStatusNotes([injured], detail({ feint: {} as never }))).toHaveLength(1);
  });

  it("ignores a disabled domain the action does not use, and a merely hurt one", () => {
    expect(currentStatusNotes([injured], detail({ dodge: {} as never }))).toEqual([]);
    expect(currentStatusNotes([injured], detail({}))).toEqual([]);
  });

  it("maps move to movement", () => {
    const lines = currentStatusNotes([injured], detail({ move: {} as never }));
    expect(lines.map((l) => l.text)).toEqual(["Usa o movimento, que está inutilizado."]);
  });

  it("always notes the conduct, with irresistible", () => {
    const lines = currentStatusNotes([compelled], detail({}));
    expect(lines.map((l) => l.text)).toEqual(["Compelido a: atacar o mais próximo · irresistível"]);
    const plain = eff({ kind: "compelled", params: { conduct: "fugir" } });
    expect(currentStatusNotes([plain], detail({}))[0].text).toBe("Compelido a: fugir");
  });
});

describe("queueStatusNotes", () => {
  const queued: QueuedAction = {
    actionId: "a1", actorId: "c1", bars: ["action"], action: detail({ attack: {} }),
    statusNotes: [{ kind: "compelled", conduct: "velho" }],
  };

  it("prefers the current statuses over the wire snapshot", () => {
    expect(queueStatusNotes(queued, { c1: [injured] })).toHaveLength(1);
    expect(queueStatusNotes(queued, { c1: [injured] })[0].text).toContain("ataque");
    expect(queueStatusNotes(queued, {})).toEqual([]);
  });

  it("falls back to the wire snapshot without the master's list", () => {
    expect(queueStatusNotes(queued, undefined).map((l) => l.text)).toEqual(["Compelido a: velho"]);
  });
});

describe("QueuePanel status notes", () => {
  const nameOf = (id: string) => id;
  const queue: QueuedAction[] = [{ actionId: "a1", actorId: "c1", bars: ["action"], action: detail({ attack: {} }) }];

  it("shows the notes with the status tag below the action line", () => {
    render(<QueuePanel queue={queue} order={[]} gridKind="square" nameOf={nameOf} onPull={() => {}}
      statusEffects={{ c1: [injured, compelled] }} />);
    const notes = screen.getByLabelText("Avisos de status");
    expect(notes).toHaveTextContent("Lesionado");
    expect(notes).toHaveTextContent("Usa o ataque, que está inutilizado.");
    expect(notes).toHaveTextContent("Compelido a: atacar o mais próximo · irresistível");
  });

  it("renders nothing without notes", () => {
    render(<QueuePanel queue={queue} order={[]} gridKind="square" nameOf={nameOf} onPull={() => {}}
      statusEffects={{}} />);
    expect(screen.queryByLabelText("Avisos de status")).toBeNull();
  });
});

describe("useQueueStatuses", () => {
  const q = (actorId: string): QueuedAction => ({ actionId: actorId, actorId, bars: ["action"] });
  it("keeps identity while the queue actors' lists are unchanged", () => {
    const c1 = [injured];
    const { result, rerender } = renderHook(({ all }) => useQueueStatuses(all, [q("c1")]), {
      initialProps: { all: { c1, c2: [compelled] } as Record<string, StatusEffect[]> },
    });
    const first = result.current;
    rerender({ all: { c1, c2: [] } });
    expect(result.current).toBe(first);
    rerender({ all: { c1: [compelled], c2: [] } });
    expect(result.current).not.toBe(first);
  });
});
