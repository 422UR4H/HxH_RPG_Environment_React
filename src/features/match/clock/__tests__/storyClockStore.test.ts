import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { CombatState } from "../../combat/combatReducer";
import type { ClockState } from "../clockMessages";
import { createStoryClockStore } from "../storyClockStore";

type Clock = CombatState["clock"];

const T0 = new Date("2026-01-01T12:00:00.000Z").getTime();

function value(over: Partial<ClockState> = {}): ClockState {
  return { storyAt: "2000-01-01T08:30:00", running: true, limitAt: null, limitReason: "", seq: 1, ...over };
}

function clock(over: Partial<Clock> = {}): Clock {
  return { value: value(), receivedAt: T0, lastChange: null, changeSeq: 0, ...over };
}

const playChange = { kind: "play" as const };

function setup(initial: Clock, escalate = true) {
  const store = createStoryClockStore(initial, { escalate });
  const listener = vi.fn();
  const unsubscribe = store.subscribe(listener);
  return { store, listener, unsubscribe };
}

describe("storyClockStore", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(T0);
  });
  afterEach(() => vi.useRealTimers());

  it("ticks once per second while running and stops when paused", () => {
    const { store, listener } = setup(clock({ lastChange: playChange, changeSeq: 1 }));
    expect(store.getSnapshot().now).toBe("2000-01-01T08:30:00");
    vi.advanceTimersByTime(1000);
    expect(store.getSnapshot().now).toBe("2000-01-01T08:30:01");
    expect(listener).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(2000);
    expect(store.getSnapshot().now).toBe("2000-01-01T08:30:03");
    expect(listener).toHaveBeenCalledTimes(3);

    store.sync(
      clock({ value: value({ storyAt: "2000-01-01T08:30:03", running: false, seq: 2 }), receivedAt: T0 + 3000, lastChange: { kind: "pause" }, changeSeq: 2 }),
      { escalate: true },
    );
    expect(store.getSnapshot().running).toBe(false);
    expect(store.getSnapshot().phase).toBe("idle");
    expect(vi.getTimerCount()).toBe(0);
    const calls = listener.mock.calls.length;
    vi.advanceTimersByTime(5000);
    expect(listener).toHaveBeenCalledTimes(calls);
    expect(store.getSnapshot().now).toBe("2000-01-01T08:30:03");
  });

  it("keeps the baseline across a full state that arrives already running", () => {
    const { store } = setup(clock({ lastChange: playChange, changeSeq: 1 }));
    vi.advanceTimersByTime(20000);
    expect(store.getSnapshot().realElapsedSeconds).toBe(20);
    expect(store.getSnapshot().now).toBe("2000-01-01T08:30:20");
    // reconexão: o estado cheio chega 2 s depois, com o valor do servidor já adiantado
    vi.advanceTimersByTime(2000);
    store.sync(
      clock({ value: value({ storyAt: "2000-01-01T08:30:22", seq: 2 }), receivedAt: T0 + 22000, lastChange: null, changeSeq: 1 }),
      { escalate: true },
    );
    expect(store.getSnapshot().now).toBe("2000-01-01T08:30:22");
    expect(store.getSnapshot().realElapsedSeconds).toBe(22);
    vi.advanceTimersByTime(1000);
    expect(store.getSnapshot().now).toBe("2000-01-01T08:30:23");
    expect(store.getSnapshot().phase).not.toBe("idle");
  });

  it("restarts the baseline on play", () => {
    const { store } = setup(clock({ lastChange: playChange, changeSeq: 1 }));
    vi.advanceTimersByTime(30000);
    store.sync(
      clock({ value: value({ running: false, seq: 2 }), receivedAt: T0 + 30000, lastChange: { kind: "pause" }, changeSeq: 2 }),
      { escalate: true },
    );
    expect(store.getSnapshot().phase).toBe("idle");
    expect(store.getSnapshot().realElapsedSeconds).toBe(0);
    store.sync(clock({ value: value({ seq: 3 }), receivedAt: T0 + 30000, lastChange: playChange, changeSeq: 3 }), { escalate: true });
    vi.advanceTimersByTime(3000);
    expect(store.getSnapshot().realElapsedSeconds).toBe(3);
    // Um play com o relógio já correndo também reinicia.
    vi.advanceTimersByTime(12000);
    store.sync(clock({ value: value({ seq: 4 }), receivedAt: T0 + 45000, lastChange: playChange, changeSeq: 4 }), { escalate: true });
    expect(store.getSnapshot().realElapsedSeconds).toBe(0);
  });

  it("keeps the same snapshot object while nothing changed", () => {
    const { store } = setup(clock({ value: value({ running: false }) }));
    const first = store.getSnapshot();
    store.sync(clock({ value: value({ running: false }) }), { escalate: true });
    expect(store.getSnapshot()).toBe(first);
  });

  it("stops the timer when the last listener leaves", () => {
    const { unsubscribe } = setup(clock());
    vi.advanceTimersByTime(1500);
    expect(vi.getTimerCount()).toBeGreaterThan(0);
    unsubscribe();
    expect(vi.getTimerCount()).toBe(0);
  });
});
