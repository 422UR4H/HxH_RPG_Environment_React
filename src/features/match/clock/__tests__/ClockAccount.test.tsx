import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import ClockAccount from "../ClockAccount";

describe("ClockAccount keyboard navigation", () => {
  it("includes an overflowing list in both directions and skips it once the list fits", () => {
    render(
      <ClockAccount
        account={{
          stale: false,
          command: { type: "adjust_clock", payload: { deltaSeconds: -60 } },
          message: {
            type: "clock_rewind_question",
            payload: {
              from: "2000-01-01T08:31:00",
              to: "2000-01-01T08:30:00",
              characters: [{ characterId: "c", hp: 12, maxHp: 48, hpRefund: 8, revives: false }],
            },
          },
        }}
        subjectOf={(id) => ({ kind: "character", id, name: "Guarda" })}
        onCancel={vi.fn()}
        onConfirm={vi.fn()}
      />,
    );
    const list = screen.getByRole("list");
    const cancel = screen.getByRole("button", { name: "Cancelar" });
    const confirm = screen.getByRole("button", { name: "Voltar 1 min" });
    let height = 80;
    Object.defineProperties(list, { scrollHeight: { value: 120 }, clientHeight: { get: () => height } });
    const tab = (shiftKey = false) => fireEvent.keyDown(document, { key: "Tab", shiftKey });
    expect(document.activeElement).toBe(cancel);
    tab(true);
    expect(document.activeElement).toBe(list);
    tab(true);
    expect(document.activeElement).toBe(confirm);
    tab();
    expect(document.activeElement).toBe(list);
    tab();
    expect(document.activeElement).toBe(cancel);
    height = 120;
    tab(true);
    expect(document.activeElement).toBe(confirm);
  });
});
