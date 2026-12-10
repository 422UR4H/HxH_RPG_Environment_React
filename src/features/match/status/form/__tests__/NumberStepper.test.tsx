import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { mockPointer } from "../../../../../test/mockPointer";
import { mockReducedMotion } from "../../../../../test/reducedMotion";
import { colors } from "../../../../../styles/tokens";
import NumberStepper from "../NumberStepper";
import {
  fromPosition, gainForSpeed, MAX_GAIN, MAX_DIGITS, NARROW_WHEEL, sanitizeDigits, settleStep, stepValue, wheelLayout,
} from "../numberStepperMath";

let restorePointer = () => {};
afterEach(() => {
  restorePointer();
  vi.restoreAllMocks();
});

const usePointer = (kind: "mouse" | "touch") => { restorePointer = mockPointer(kind); };

type Opts = { min?: number; max?: number; allowUndefined?: boolean; initial?: number | undefined };

function Harness({ min, max, allowUndefined, initial, onValue }: Opts & { onValue: (v: number | undefined) => void }) {
  const [value, setValue] = useState<number | undefined>(initial);
  return (
    <NumberStepper
      ariaLabel="Campo" value={value} min={min} max={max} allowUndefined={allowUndefined}
      onChange={(v) => { setValue(v); onValue(v); }}
    />
  );
}

function setup(opts: Opts = {}) {
  const onValue = vi.fn();
  render(<Harness initial={opts.initial ?? 5} {...opts} onValue={onValue} />);
  return onValue;
}

/** Relógio controlado: `performance.now()` anda só quando o teste manda. */
function clock() {
  let now = 1000;
  vi.spyOn(performance, "now").mockImplementation(() => now);
  return (ms: number) => { now += ms; };
}

const touch = { pointerId: 1, pointerType: "touch", button: 0 };

/** Rótulos da roda, da esquerda para a direita na régua (ordem do DOM). */
const wheelLabels = (strip: HTMLElement) => Array.from(strip.querySelectorAll<HTMLElement>("[data-wheel-label]"));
const centerLabel = (strip: HTMLElement) => strip.querySelector<HTMLElement>("[data-center]");

/** Largura medida da faixa (o jsdom dá 0): o assentamento só anima com a roda visível. */
function mockWidth(width: number) {
  const spy = vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(width);
  return () => spy.mockRestore();
}

describe("numberStepperMath", () => {
  it("gain is 1 when slow, the max when fast, and grows in between", () => {
    expect(gainForSpeed(0)).toBe(1);
    expect(gainForSpeed(0.1)).toBe(1);
    expect(gainForSpeed(5)).toBe(MAX_GAIN);
    const mid = gainForSpeed(0.7);
    expect(mid).toBeGreaterThan(1);
    expect(mid).toBeLessThan(MAX_GAIN);
  });

  it("maps 'not defined' to the step below the minimum", () => {
    const b = { min: 1, allowUndefined: true };
    expect(stepValue(undefined, 1, b)).toBe(1);
    expect(stepValue(1, -1, b)).toBeUndefined();
    expect(stepValue(undefined, -1, b)).toBeUndefined();
    expect(fromPosition(-7, b)).toBeUndefined();
    expect(stepValue(1, -1, { min: 1 })).toBe(1);
    expect(stepValue(9, 1, { min: 1, max: 9 })).toBe(9);
  });

  it("from 'not defined' the first step up lands on clamp(1, min, max), and down stays empty", () => {
    const b = { min: -10, max: 30, allowUndefined: true };
    expect(stepValue(undefined, 1, b)).toBe(1);
    expect(stepValue(undefined, -1, b)).toBeUndefined();
    expect(stepValue(undefined, 1, { ...b, min: 5 })).toBe(5);
    expect(stepValue(undefined, 1, { ...b, min: -20, max: -5 })).toBe(-5);
    expect(stepValue(undefined, 3, b)).toBe(3);
  });

  it("wheel: the label on the phase sits at the center, full size and opacity", () => {
    const labels = wheelLayout(300, 5, { min: 1 });
    const center = labels.find((l) => l.center)!;
    expect(center).toMatchObject({ n: 5, text: "5", x: 150, scaleX: 1, scaleY: 1, opacity: 1 });
    // Os vizinhos encolhem e esmaecem para as pontas, simétricos em volta do centro.
    const right = labels.find((l) => l.n === 6)!;
    const left = labels.find((l) => l.n === 4)!;
    expect(right.x - 150).toBeCloseTo(150 - left.x);
    expect(right.scaleX).toBeLessThan(1);
    expect(right.opacity).toBeLessThan(1);
    expect(labels.length).toBeLessThanOrEqual(15);
  });

  it("wheel: follows a fractional phase and clips at the bounds, with a dash below the minimum", () => {
    const half = wheelLayout(300, 5.4, { min: 1 });
    expect(half.find((l) => l.center)?.n).toBe(5);
    expect(half.find((l) => l.n === 5)!.x).toBeLessThan(150);
    const low = wheelLayout(300, 0, { min: 1, max: 3, allowUndefined: true });
    expect(low.map((l) => l.text)).toEqual(["—", "1", "2", "3"]);
    expect(low[0].center).toBe(true);
  });

  it("wheel: neighbors sit closer on the narrow strip, and the step grows with the digits", () => {
    const gap = (width: number, phase: number) => {
      const labels = wheelLayout(width, phase, {});
      const c = labels.find((l) => l.center)!;
      return labels.find((l) => l.n === c.n + 1)!.x - c.x;
    };
    // Um pixel abaixo do limite da faixa estreita, os vizinhos já chegam mais perto (20 px em vez de 34 px).
    expect(gap(NARROW_WHEEL - 1, 5)).toBeCloseTo(20);
    expect(gap(NARROW_WHEEL, 5)).toBeCloseTo(34);
    expect(gap(300, 500)).toBeGreaterThan(gap(300, 5));
    expect(gap(NARROW_WHEEL - 1, 500)).toBeGreaterThan(gap(NARROW_WHEEL - 1, 5));
  });

  it("wheel: does not break at width 0", () => {
    const labels = wheelLayout(0, 5, { min: 1 });
    expect(labels.every((l) => Number.isFinite(l.x) && l.x === 0)).toBe(true);
  });

  it("settle step covers 28% of the gap and lands below 0.01", () => {
    expect(settleStep(0, 1)).toBeCloseTo(0.28);
    expect(settleStep(0.995, 1)).toBe(1);
  });

  it("keeps only digits, a leading minus only when negatives are allowed, and a digit cap", () => {
    expect(sanitizeDigits("a1b2", false)).toBe("12");
    expect(sanitizeDigits("-3", false)).toBe("3");
    expect(sanitizeDigits("-3", true)).toBe("-3");
    expect(sanitizeDigits("1-2", true)).toBe("12");
    expect(sanitizeDigits("1".repeat(20), false)).toHaveLength(MAX_DIGITS);
  });
});

describe("NumberStepper with mouse (typing)", () => {
  it("shows an editable numeric field, not the drag strip", () => {
    usePointer("mouse");
    setup();
    const input = screen.getByRole("spinbutton", { name: "Campo" });
    expect(input.tagName).toBe("INPUT");
    expect(input).toHaveAttribute("inputmode", "numeric");
    expect(input).toHaveValue("5");
  });

  it("applies typed digits right away and ignores the rest", async () => {
    usePointer("mouse");
    const onValue = setup({ min: 1 });
    const input = screen.getByRole("spinbutton", { name: "Campo" });
    await userEvent.clear(input);
    await userEvent.type(input, "2a5");
    expect(input).toHaveValue("25");
    expect(onValue).toHaveBeenLastCalledWith(25);
  });

  it("holds a below-minimum draft while typing and settles on blur", async () => {
    usePointer("mouse");
    const onValue = setup({ min: 10, initial: 10 });
    const input = screen.getByRole("spinbutton", { name: "Campo" });
    await userEvent.clear(input);
    await userEvent.type(input, "1");
    expect(input).toHaveValue("1");
    expect(onValue).not.toHaveBeenCalled(); // o valor segue 10 (o mínimo)
    await userEvent.type(input, "5");
    expect(onValue).toHaveBeenLastCalledWith(15);
    await userEvent.clear(input);
    await userEvent.type(input, "3");
    await userEvent.tab();
    expect(input).toHaveValue("10");
  });

  it("caps at the maximum as soon as the typed number passes it", async () => {
    usePointer("mouse");
    const onValue = setup({ min: -10, max: 30, initial: 0 });
    const input = screen.getByRole("spinbutton", { name: "Campo" });
    await userEvent.clear(input);
    await userEvent.type(input, "99");
    expect(input).toHaveValue("30");
    expect(onValue).toHaveBeenLastCalledWith(30);
  });

  it("snaps a negative number below the minimum to the minimum as soon as it is typed", async () => {
    usePointer("mouse");
    const onValue = setup({ min: -10, max: 30, initial: 0 });
    const input = screen.getByRole("spinbutton", { name: "Campo" });
    await userEvent.clear(input);
    await userEvent.type(input, "-15");
    expect(input).toHaveValue("-10");
    expect(onValue).toHaveBeenLastCalledWith(-10);
  });

  it("accepts a minus sign only when the minimum is negative", async () => {
    usePointer("mouse");
    const onValue = setup({ min: -10, max: 30, initial: 0 });
    const input = screen.getByRole("spinbutton", { name: "Campo" });
    await userEvent.clear(input);
    await userEvent.type(input, "-4");
    expect(onValue).toHaveBeenLastCalledWith(-4);
  });

  it("emptying means 'not defined' when allowed, otherwise snaps back on blur", async () => {
    usePointer("mouse");
    const first = setup({ min: 1, allowUndefined: true });
    const input = screen.getByRole("spinbutton", { name: "Campo" });
    await userEvent.clear(input);
    expect(first).toHaveBeenLastCalledWith(undefined);
    expect(input).toHaveValue("");
  });

  it("without 'not defined', an emptied field returns to the last valid value on blur", async () => {
    usePointer("mouse");
    const onValue = setup({ min: 1 });
    const input = screen.getByRole("spinbutton", { name: "Campo" });
    await userEvent.clear(input);
    expect(onValue).not.toHaveBeenCalled();
    await userEvent.tab();
    expect(input).toHaveValue("5");
  });

  it("arrow up and down step the typed field", async () => {
    usePointer("mouse");
    const onValue = setup({ min: 1, initial: 5 });
    const input = screen.getByRole("spinbutton", { name: "Campo" });
    act(() => input.focus());
    await userEvent.keyboard("{ArrowUp}{ArrowUp}");
    expect(onValue).toHaveBeenLastCalledWith(7);
    await userEvent.keyboard("{ArrowDown}");
    expect(onValue).toHaveBeenLastCalledWith(6);
    expect(input).toHaveValue("6");
  });

  it("selects the whole content on focus, so typing replaces it", async () => {
    usePointer("mouse");
    const onValue = setup({ min: 1, initial: 10 });
    const input = screen.getByRole("spinbutton", { name: "Campo" });
    await userEvent.click(input);
    await userEvent.keyboard("5");
    expect(input).toHaveValue("5");
    expect(onValue).toHaveBeenLastCalledWith(5);
  });

  it("from empty, plus and arrow up land on 1 even when the minimum is negative; minus stays empty", async () => {
    usePointer("mouse");
    const onValue = setup({ min: -10, max: 30, allowUndefined: true, initial: undefined });
    expect(screen.getByRole("button", { name: "Diminuir" })).toBeDisabled();
    await userEvent.click(screen.getByRole("button", { name: "Aumentar" }));
    expect(onValue).toHaveBeenLastCalledWith(1);
  });

  it("keeps the fine-adjust buttons", async () => {
    usePointer("mouse");
    const onValue = setup({ min: 1, initial: 5 });
    await userEvent.click(screen.getByRole("button", { name: "Aumentar" }));
    expect(onValue).toHaveBeenLastCalledWith(6);
    await userEvent.click(screen.getByRole("button", { name: "Diminuir" }));
    expect(onValue).toHaveBeenLastCalledWith(5);
  });
});

describe("NumberStepper with touch (drag)", () => {
  it("shows a strip that never opens the keyboard (no text field)", () => {
    usePointer("touch");
    setup();
    const strip = screen.getByRole("spinbutton", { name: "Campo" });
    expect(strip.tagName).not.toBe("INPUT");
    expect(strip).toHaveAttribute("aria-valuenow", "5");
    expect(screen.queryByRole("textbox")).toBeNull();
    expect(strip.querySelector("output")).toBeNull();
  });

  it("slow drag: about 1 unit per 8 px, to the left raises and to the right lowers (the ruler moves with the finger)", () => {
    usePointer("touch");
    const tick = clock();
    const onValue = setup({ min: 1, initial: 10 });
    const strip = screen.getByRole("spinbutton", { name: "Campo" });
    fireEvent.pointerDown(strip, { ...touch, clientX: 132 });
    for (let x = 124; x >= 100; x -= 8) {
      tick(160); // 8 px em 160 ms = 0,05 px/ms: devagar
      fireEvent.pointerMove(strip, { ...touch, clientX: x });
    }
    expect(strip).toHaveAttribute("aria-valuenow", "14");
    for (let x = 108; x <= 124; x += 8) {
      tick(160);
      fireEvent.pointerMove(strip, { ...touch, clientX: x });
    }
    expect(strip).toHaveAttribute("aria-valuenow", "11");
    fireEvent.pointerUp(strip, { ...touch, clientX: 124 });
    expect(onValue).toHaveBeenLastCalledWith(11);
  });

  it("dragging left from the minimum raises the value, and dragging right lowers it back without locking", () => {
    usePointer("touch");
    const tick = clock();
    setup({ min: 1, initial: 1 });
    const strip = screen.getByRole("spinbutton", { name: "Campo" });
    fireEvent.pointerDown(strip, { ...touch, clientX: 200 });
    for (const x of [192, 184, 176]) { tick(160); fireEvent.pointerMove(strip, { ...touch, clientX: x }); }
    expect(strip).toHaveAttribute("aria-valuenow", "4");
    // Volta à direita além do necessário: encosta no mínimo e a sobra não fica guardada.
    for (const x of [184, 192, 200, 208, 216, 224]) { tick(160); fireEvent.pointerMove(strip, { ...touch, clientX: x }); }
    expect(strip).toHaveAttribute("aria-valuenow", "1");
    // Um passo de volta à esquerda já sobe (sem travar no mínimo).
    tick(160);
    fireEvent.pointerMove(strip, { ...touch, clientX: 216 });
    expect(strip).toHaveAttribute("aria-valuenow", "2");
    fireEvent.pointerUp(strip, { ...touch, clientX: 216 });
    // Novo arrasto parte do valor atual, não do anterior.
    fireEvent.pointerDown(strip, { ...touch, clientX: 50 });
    tick(160);
    fireEvent.pointerMove(strip, { ...touch, clientX: 42 });
    expect(strip).toHaveAttribute("aria-valuenow", "3");
  });

  it("the wheel moves with the finger: dragging left brings the next number to the center", () => {
    usePointer("touch");
    const tick = clock();
    setup({ min: 1, initial: 5 });
    const strip = screen.getByRole("spinbutton", { name: "Campo" });
    expect(centerLabel(strip)).toHaveTextContent("5");
    fireEvent.pointerDown(strip, { ...touch, clientX: 100 });
    tick(160);
    fireEvent.pointerMove(strip, { ...touch, clientX: 92 }); // 8 px à esquerda: +1
    expect(centerLabel(strip)).toHaveTextContent("6");
    fireEvent.pointerUp(strip, { ...touch, clientX: 92 });
    expect(centerLabel(strip)).toHaveTextContent("6");
  });

  it("renders at most 15 labels and never below the floor", () => {
    usePointer("touch");
    setup({ min: 1, initial: 50 });
    const strip = screen.getByRole("spinbutton", { name: "Campo" });
    expect(wheelLabels(strip).length).toBeLessThanOrEqual(15);
    cleanup();
    setup({ min: 1, initial: 1 });
    const labels = wheelLabels(screen.getByRole("spinbutton", { name: "Campo" })).map((l) => l.textContent);
    expect(labels[0]).toBe("1");
  });

  it("'not defined' in the center shows the dash in the center color", () => {
    usePointer("touch");
    setup({ min: 1, allowUndefined: true, initial: undefined });
    const center = centerLabel(screen.getByRole("spinbutton", { name: "Campo" }));
    expect(center).toHaveTextContent("—");
    expect(center).toHaveStyle({ color: colors.actionCurrent });
    const neighbor = wheelLabels(screen.getByRole("spinbutton", { name: "Campo" })).find((l) => l.textContent === "1");
    expect(neighbor).toHaveStyle({ color: colors.textPlaceholderStrong });
  });

  it("the drag stops at the maximum", () => {
    usePointer("touch");
    const tick = clock();
    const onValue = setup({ min: 1, max: 1000, initial: 990 });
    const strip = screen.getByRole("spinbutton", { name: "Campo" });
    fireEvent.pointerDown(strip, { ...touch, clientX: 400 });
    for (let x = 392; x >= 0; x -= 8) { tick(4); fireEvent.pointerMove(strip, { ...touch, clientX: x }); }
    expect(onValue).toHaveBeenLastCalledWith(1000);
    expect(strip).toHaveAttribute("aria-valuenow", "1000");
    expect(screen.getByRole("button", { name: "Aumentar" })).toBeDisabled();
  });

  it("settles the wheel on the value with animation frames after a button press", () => {
    usePointer("touch");
    vi.useFakeTimers({ toFake: ["requestAnimationFrame", "cancelAnimationFrame"] });
    const restoreWidth = mockWidth(300);
    try {
      setup({ min: 1, initial: 5 });
      const strip = screen.getByRole("spinbutton", { name: "Campo" });
      fireEvent.click(screen.getByRole("button", { name: "Aumentar" }));
      expect(strip).toHaveAttribute("aria-valuenow", "6");
      // Primeiro quadro: a roda ainda está perto do 5.
      expect(centerLabel(strip)).toHaveTextContent("5");
      act(() => { vi.advanceTimersByTime(1000); });
      expect(centerLabel(strip)).toHaveTextContent("6");
    } finally {
      restoreWidth();
      vi.useRealTimers();
    }
  });

  it("with reduced motion the wheel jumps straight to the value", () => {
    usePointer("touch");
    const restoreMotion = mockReducedMotion(true);
    const restoreWidth = mockWidth(300);
    try {
      setup({ min: 1, initial: 5 });
      const strip = screen.getByRole("spinbutton", { name: "Campo" });
      fireEvent.click(screen.getByRole("button", { name: "Aumentar" }));
      expect(centerLabel(strip)).toHaveTextContent("6");
    } finally {
      restoreWidth();
      restoreMotion();
    }
  });

  it("keeps up when the parent has not re-rendered between moves (no stale value after reversing)", () => {
    usePointer("touch");
    const tick = clock();
    const onChange = vi.fn();
    // Valor fixo: simula dois pointermove antes de o pai renderizar de novo.
    render(<NumberStepper ariaLabel="Campo" value={5} min={1} onChange={onChange} />);
    const strip = screen.getByRole("spinbutton", { name: "Campo" });
    fireEvent.pointerDown(strip, { ...touch, clientX: 100 });
    tick(160);
    fireEvent.pointerMove(strip, { ...touch, clientX: 92 });
    expect(onChange).toHaveBeenLastCalledWith(6);
    tick(160);
    fireEvent.pointerMove(strip, { ...touch, clientX: 100 });
    expect(onChange).toHaveBeenLastCalledWith(5);
    expect(onChange).toHaveBeenCalledTimes(2);
  });

  it("fast drag: up to 5 units per 8 px, so 30 does not take dozens of moves", () => {
    usePointer("touch");
    const tick = clock();
    setup({ min: 1, initial: 1 });
    const strip = screen.getByRole("spinbutton", { name: "Campo" });
    fireEvent.pointerDown(strip, { ...touch, clientX: 48 });
    for (let x = 40; x >= 0; x -= 8) {
      tick(4); // 2 px/ms: acima da velocidade rápida
      fireEvent.pointerMove(strip, { ...touch, clientX: x });
    }
    expect(strip).toHaveAttribute("aria-valuenow", String(1 + 6 * MAX_GAIN));
  });

  it("is relative to where the finger started and clamps at min and max", () => {
    usePointer("touch");
    const tick = clock();
    setup({ min: 1, max: 12, initial: 10 });
    const strip = screen.getByRole("spinbutton", { name: "Campo" });
    fireEvent.pointerDown(strip, { ...touch, clientX: 300 });
    tick(4);
    fireEvent.pointerMove(strip, { ...touch, clientX: 200 });
    expect(strip).toHaveAttribute("aria-valuenow", "12");
    tick(4);
    fireEvent.pointerMove(strip, { ...touch, clientX: 400 });
    expect(strip).toHaveAttribute("aria-valuenow", "1");
  });

  it("dragging past the minimum reaches 'not defined' when allowed", () => {
    usePointer("touch");
    const tick = clock();
    const onValue = setup({ min: 1, allowUndefined: true, initial: 2 });
    const strip = screen.getByRole("spinbutton", { name: "Campo" });
    fireEvent.pointerDown(strip, { ...touch, clientX: 100 });
    tick(4);
    fireEvent.pointerMove(strip, { ...touch, clientX: 200 });
    expect(onValue).toHaveBeenLastCalledWith(undefined);
    expect(strip).toHaveAttribute("aria-valuetext", "Não definida");
  });

  it("dragging left from empty lands on 1 (not on a negative minimum); dragging right stays empty", () => {
    usePointer("touch");
    const tick = clock();
    const onValue = setup({ min: -10, max: 30, allowUndefined: true, initial: undefined });
    const strip = screen.getByRole("spinbutton", { name: "Campo" });
    fireEvent.pointerDown(strip, { ...touch, clientX: 100 });
    tick(160);
    fireEvent.pointerMove(strip, { ...touch, clientX: 108 });
    expect(onValue).not.toHaveBeenCalled();
    tick(160);
    fireEvent.pointerMove(strip, { ...touch, clientX: 100 });
    expect(strip).toHaveAttribute("aria-valuenow", "1");
    fireEvent.pointerUp(strip, { ...touch, clientX: 100 });
    fireEvent.keyDown(strip, { key: "ArrowDown" });
    fireEvent.keyDown(strip, { key: "ArrowDown" });
    expect(strip).toHaveAttribute("aria-valuenow", "-1");
  });

  it("in one gesture from empty, past 1 and back right reaches 0 and negatives (only the first step out of empty is special)", () => {
    usePointer("touch");
    const tick = clock();
    const onValue = setup({ min: -10, max: 30, allowUndefined: true, initial: undefined });
    const strip = screen.getByRole("spinbutton", { name: "Campo" });
    fireEvent.pointerDown(strip, { ...touch, clientX: 100 });
    for (const x of [92, 84, 76]) { tick(160); fireEvent.pointerMove(strip, { ...touch, clientX: x }); }
    expect(strip).toHaveAttribute("aria-valuenow", "3");
    for (const x of [84, 92, 100, 108, 116]) { tick(160); fireEvent.pointerMove(strip, { ...touch, clientX: x }); }
    expect(strip).toHaveAttribute("aria-valuenow", "-2");
    expect(onValue).toHaveBeenLastCalledWith(-2);
    for (let x = 124, i = 0; i < 9; i++, x += 8) { tick(160); fireEvent.pointerMove(strip, { ...touch, clientX: x }); }
    expect(onValue).toHaveBeenLastCalledWith(undefined);
  });

  it("does nothing after the finger lifts (no inertia) and ignores other pointers", () => {
    usePointer("touch");
    const tick = clock();
    const onValue = setup({ min: 1, initial: 5 });
    const strip = screen.getByRole("spinbutton", { name: "Campo" });
    fireEvent.pointerDown(strip, { ...touch, clientX: 0 });
    fireEvent.pointerUp(strip, { ...touch, clientX: 0 });
    tick(4);
    fireEvent.pointerMove(strip, { ...touch, clientX: 80 });
    expect(onValue).not.toHaveBeenCalled();
    fireEvent.pointerDown(strip, { ...touch, clientX: 0 });
    tick(4);
    fireEvent.pointerMove(strip, { ...touch, pointerId: 2, clientX: 80 });
    expect(onValue).not.toHaveBeenCalled();
  });

  it("arrow keys change the focused strip, and the buttons still work", async () => {
    usePointer("touch");
    const onValue = setup({ min: 1, initial: 5 });
    const strip = screen.getByRole("spinbutton", { name: "Campo" });
    act(() => strip.focus());
    await userEvent.keyboard("{ArrowRight}");
    expect(onValue).toHaveBeenLastCalledWith(6);
    await userEvent.keyboard("{ArrowLeft}{ArrowLeft}");
    expect(onValue).toHaveBeenLastCalledWith(4);
    await userEvent.click(screen.getByRole("button", { name: "Aumentar" }));
    expect(onValue).toHaveBeenLastCalledWith(5);
  });
});
