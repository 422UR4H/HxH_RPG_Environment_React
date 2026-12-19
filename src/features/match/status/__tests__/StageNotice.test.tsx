import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import StageNotice, { StageNoticeBox } from "../StageNotice";
import type { StatusEffect } from "../../combat/combatMessages";
import { colors } from "../../../../styles/tokens";

const stunned: StatusEffect = { id: "e1", kind: "stunned", params: { points: 6 }, appliedAt: "" };
const parts = [{ text: "Você está " }, { text: "atordoado", bold: true }, { text: "." }];

describe("StageNoticeBox", () => {
  it("renders the text with bold parts, a status tag per effect and a close button", () => {
    const onClose = vi.fn();
    render(<StageNoticeBox parts={parts} tone={colors.feedbackDanger} effects={[stunned]} onClose={onClose} />);
    const notice = screen.getByRole("status");
    expect(notice).toHaveTextContent("Você está atordoado.");
    expect(screen.getByText("atordoado").tagName).toBe("B");
    expect(screen.getByText("Atordoado")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Fechar aviso" }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("has no tag row without effects", () => {
    render(<StageNoticeBox parts={parts} tone={colors.feedbackDanger} onClose={() => {}} />);
    expect(screen.queryByRole("list")).toBeNull();
  });

  it("strong variant: 2 px border and red bold", () => {
    render(<StageNoticeBox parts={parts} tone={colors.feedbackDanger} strong onClose={() => {}} />);
    expect(screen.getByRole("status")).toHaveStyle({ borderWidth: "2px" });
    expect(screen.getByText("atordoado")).toHaveStyle({ color: colors.feedbackDanger });
  });

  it("bold parts carry their own font weight (the global reset zeroes b)", () => {
    render(<StageNoticeBox parts={parts} tone={colors.statusEffectBody} onClose={() => {}} />);
    expect(screen.getByText("atordoado")).toHaveStyle({ fontWeight: "bold" });
  });

  it("cancels the browser menu of a touch long press, but not the mouse right click", () => {
    render(<StageNoticeBox parts={parts} tone={colors.statusEffectBody} onClose={() => {}} />);
    const notice = screen.getByRole("status");
    fireEvent.pointerDown(notice, { pointerType: "touch" });
    expect(fireEvent.contextMenu(notice)).toBe(false);
    fireEvent.pointerDown(notice, { pointerType: "mouse" });
    expect(fireEvent.contextMenu(notice)).toBe(true);
  });

  it("composes the caller's pointerdown and contextmenu handlers", () => {
    const onPointerDown = vi.fn();
    const onContextMenu = vi.fn();
    render(
      <StageNoticeBox
        parts={parts}
        tone={colors.statusEffectBody}
        onClose={() => {}}
        onPointerDown={onPointerDown}
        onContextMenu={onContextMenu}
      />,
    );
    const notice = screen.getByRole("status");
    fireEvent.pointerDown(notice, { pointerType: "touch" });
    expect(fireEvent.contextMenu(notice)).toBe(false);
    expect(onPointerDown).toHaveBeenCalledTimes(1);
    expect(onContextMenu).toHaveBeenCalledTimes(1);
  });

  it("the X image cannot be dragged", () => {
    render(<StageNoticeBox parts={parts} tone={colors.statusEffectBody} onClose={() => {}} />);
    const img = screen.getByRole("button", { name: "Fechar aviso" }).querySelector("img")!;
    expect(img).toHaveAttribute("draggable", "false");
  });

  it("common variant: 1 px border and plain bold", () => {
    render(<StageNoticeBox parts={parts} tone={colors.statusEffectBody} onClose={() => {}} />);
    expect(screen.getByRole("status")).toHaveStyle({ borderWidth: "1px" });
    expect(screen.getByText("atordoado")).not.toHaveStyle({ color: colors.feedbackDanger });
  });
});

describe("StageNotice timer", () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });

  const setup = (durationMs: number | null = 10_000) => {
    const onClose = vi.fn();
    render(<StageNotice parts={parts} tone={colors.statusEffectBody} durationMs={durationMs} onClose={onClose} />);
    return { onClose, notice: screen.getByRole("status") };
  };

  it("closes by itself after the duration", () => {
    const { onClose } = setup();
    act(() => { vi.advanceTimersByTime(9_999); });
    expect(onClose).not.toHaveBeenCalled();
    act(() => { vi.advanceTimersByTime(1); });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("stays until closed with a null duration", () => {
    const { onClose } = setup(null);
    act(() => { vi.advanceTimersByTime(600_000); });
    expect(onClose).not.toHaveBeenCalled();
  });

  it("pauses while the mouse is over and resumes the time left on leave", () => {
    const { onClose, notice } = setup();
    act(() => { vi.advanceTimersByTime(8_000); });
    fireEvent.pointerEnter(notice, { pointerType: "mouse" });
    act(() => { vi.advanceTimersByTime(60_000); });
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.pointerLeave(notice, { pointerType: "mouse" });
    act(() => { vi.advanceTimersByTime(1_999); });
    expect(onClose).not.toHaveBeenCalled();
    act(() => { vi.advanceTimersByTime(1); });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("pauses while a finger is down and resumes the time left on release", () => {
    const { onClose, notice } = setup(6_000);
    act(() => { vi.advanceTimersByTime(1_000); });
    fireEvent.pointerDown(notice, { pointerType: "touch" });
    act(() => { vi.advanceTimersByTime(30_000); });
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.pointerUp(notice, { pointerType: "touch" });
    act(() => { vi.advanceTimersByTime(4_999); });
    expect(onClose).not.toHaveBeenCalled();
    act(() => { vi.advanceTimersByTime(1); });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("a mouse button release while still over the notice keeps it held", () => {
    const { onClose, notice } = setup();
    fireEvent.pointerEnter(notice, { pointerType: "mouse" });
    fireEvent.pointerDown(notice, { pointerType: "mouse" });
    fireEvent.pointerUp(notice, { pointerType: "mouse" });
    act(() => { vi.advanceTimersByTime(60_000); });
    expect(onClose).not.toHaveBeenCalled();
  });

  it("several holds add up: each release resumes what was left", () => {
    const { onClose, notice } = setup();
    for (let i = 0; i < 3; i++) {
      act(() => { vi.advanceTimersByTime(3_000); });
      fireEvent.pointerDown(notice, { pointerType: "touch" });
      act(() => { vi.advanceTimersByTime(20_000); });
      fireEvent.pointerUp(notice, { pointerType: "touch" });
    }
    act(() => { vi.advanceTimersByTime(999); });
    expect(onClose).not.toHaveBeenCalled();
    act(() => { vi.advanceTimersByTime(1); });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("a touch long press on the notice does not open the browser menu and still holds", () => {
    const { onClose, notice } = setup();
    fireEvent.pointerDown(notice, { pointerType: "touch" });
    expect(fireEvent.contextMenu(notice)).toBe(false);
    act(() => { vi.advanceTimersByTime(60_000); });
    expect(onClose).not.toHaveBeenCalled();
  });

  it("a finger dragged off the notice stays held until the finger is lifted", () => {
    const { onClose, notice } = setup(6_000);
    fireEvent.pointerDown(notice, { pointerType: "touch" });
    fireEvent.pointerLeave(notice, { pointerType: "touch" });
    expect(screen.getByTestId("notice-timer")).toHaveAttribute("data-state", "held");
    act(() => { vi.advanceTimersByTime(60_000); });
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.pointerUp(notice, { pointerType: "touch" });
    expect(screen.getByTestId("notice-timer")).toHaveAttribute("data-state", "running");
    act(() => { vi.advanceTimersByTime(6_000); });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("the mouse holds on enter and releases on leave", () => {
    const { notice } = setup();
    fireEvent.pointerEnter(notice, { pointerType: "mouse" });
    expect(screen.getByTestId("notice-timer")).toHaveAttribute("data-state", "held");
    fireEvent.pointerLeave(notice, { pointerType: "mouse" });
    expect(screen.getByTestId("notice-timer")).toHaveAttribute("data-state", "running");
  });

  it("the notice box blocks browser touch gestures", () => {
    const { notice } = setup();
    expect(notice).toHaveStyle({ touchAction: "none" });
  });

  it("a cancelled touch releases the hold", () => {
    const { onClose, notice } = setup();
    fireEvent.pointerDown(notice, { pointerType: "touch" });
    fireEvent.pointerCancel(notice, { pointerType: "touch" });
    act(() => { vi.advanceTimersByTime(10_000); });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("a new onClose identity does not restart the clock", () => {
    const first = vi.fn();
    const second = vi.fn();
    const { rerender } = render(<StageNotice parts={parts} tone={colors.statusEffectBody} durationMs={10_000} onClose={first} />);
    act(() => { vi.advanceTimersByTime(6_000); });
    rerender(<StageNotice parts={parts} tone={colors.statusEffectBody} durationMs={10_000} onClose={second} />);
    act(() => { vi.advanceTimersByTime(4_000); });
    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledTimes(1);
  });
});

describe("StageNotice time ring", () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });
  const ring = () => screen.queryByTestId("notice-timer");
  const renderNotice = (durationMs: number | null) => {
    render(<StageNotice parts={parts} tone={colors.statusEffectBody} durationMs={durationMs} onClose={() => {}} />);
    return screen.getByRole("status");
  };

  it("shows a hidden-from-a11y ring only with a numeric duration", () => {
    renderNotice(10_000);
    expect(ring()).toHaveAttribute("aria-hidden", "true");
    expect(ring()).toHaveAttribute("data-state", "running");
  });

  it("has no ring with a null duration nor in the bare box", () => {
    renderNotice(null);
    expect(ring()).toBeNull();
    render(<StageNoticeBox parts={parts} tone={colors.feedbackDanger} onClose={() => {}} />);
    expect(ring()).toBeNull();
  });

  it("without tags the ring sits right after the text; with tags it stays out of the text, in the corner", () => {
    renderNotice(6_000);
    const text = screen.getByRole("status").firstElementChild!;
    expect(text).toHaveTextContent("Você está atordoado.");
    expect(text).toContainElement(ring());
    cleanup();
    render(<StageNotice parts={parts} tone={colors.statusEffectBody} effects={[stunned]} durationMs={10_000} onClose={() => {}} />);
    const withTags = screen.getByRole("status");
    expect(withTags).toContainElement(ring());
    expect(withTags.firstElementChild).not.toContainElement(ring());
  });

  it("pauses the same animation while held and resumes it on release, without remounting", () => {
    const notice = renderNotice(10_000);
    const before = ring()!;
    fireEvent.pointerEnter(notice, { pointerType: "mouse" });
    expect(ring()).toHaveAttribute("data-state", "held");
    expect(ring()).toBe(before);
    fireEvent.pointerLeave(notice, { pointerType: "mouse" });
    expect(ring()).toHaveAttribute("data-state", "running");
    // O mesmo anel: a animação continua do ponto em que parou.
    expect(ring()).toBe(before);
  });
});
