import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { mockPointer } from "../../../../../test/mockPointer";
import { mockReducedMotion } from "../../../../../test/reducedMotion";
import { colors } from "../../../../../styles/tokens";
import NumberStepper from "../NumberStepper";
import {
  fromPosition, gainForSpeed, liftPosition, LIFT_GAIN_EPSILON, LIFT_TREMOR_PX, LIFT_WINDOW_MS, MAX_GAIN, MAX_DIGITS, NARROW_WHEEL, pruneSamples,
  PX_PER_UNIT, SAMPLE_KEEP_MS, sanitizeDigits, settleStep, stepValue, wheelLayout,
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

describe("NumberStepper wheel", () => {
  it("leaves form scrolling and the original theme alone by default", () => {
    usePointer("mouse");
    const change = setup();
    const input = screen.getByRole("spinbutton");
    expect(input).toHaveStyle({ color: colors.actionCurrent });
    expect(fireEvent.wheel(input, { deltaY: -100 })).toBe(true);
    expect(change).not.toHaveBeenCalled();
  });

  it("keeps wheel adjustment after switching tone and ignores pinch-to-zoom", () => {
    usePointer("mouse");
    const onChange = vi.fn();
    const props = { ariaLabel: "Campo", value: 5, wheel: true, onChange };
    const { rerender } = render(<NumberStepper {...props} />);
    rerender(<NumberStepper {...props} tone="neutral" />);
    const input = screen.getByRole("spinbutton");
    fireEvent.wheel(input, { deltaY: -100, ctrlKey: true });
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.wheel(input, { deltaY: -100 });
    expect(onChange).toHaveBeenCalledWith(6);
  });
});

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

  it("lift: an amplified finger move under 12 px in the last 60 ms is undone, interpolating between samples", () => {
    expect(LIFT_TREMOR_PX).toBe(1.5 * PX_PER_UNIT);
    // Dedo parado em 6 por muito tempo, depois um tremor de 7 px que o ganho levou a 1,4 casa.
    const samples = [{ t: 0, p: 6, x: 100 }, { t: 1000, p: 6, x: 100 }, { t: 1010, p: 7.4, x: 93 }];
    expect(liftPosition(samples, 1012)).toEqual({ p: 6, sample: samples[0] });
    // Interpolação: a 60 ms do fim a régua e o dedo estavam a meio caminho entre t = 0 e t = 160.
    const sparse = [{ t: 0, p: 10, x: 100 }, { t: 160, p: 11, x: 92 }, { t: 180, p: 13, x: 89 }];
    expect(liftPosition(sparse, 140).p).toBeCloseTo(10.5);
    expect(LIFT_WINDOW_MS).toBe(60);
  });

  it("lift: a slow drag at gain 1 still moving at lift is kept, even across a .5 boundary in the window", () => {
    // 4 px a cada 80 ms: a régua anda exatamente o que o dedo andou; a 60 ms do fim ela estava em 6,125 (→ 6).
    const samples = [{ t: 0, p: 5.5, x: 96 }, { t: 80, p: 6, x: 92 }, { t: 160, p: 6.5, x: 88 }];
    expect(liftPosition(samples, 160)).toEqual({ p: 6.5, sample: samples[2] });
    expect(LIFT_GAIN_EPSILON).toBeGreaterThan(0);
  });

  it("lift: after a 200 ms pause the value in the center is kept", () => {
    const samples = [{ t: 0, p: 1, x: 100 }, { t: 20, p: 9.6, x: 60 }];
    expect(liftPosition(samples, 220)).toEqual({ p: 9.6, sample: samples[1] });
  });

  it("lift: 3 fast events totaling 9 px are undone even when the gain moved the ruler several units", () => {
    // Com o ganho de até 5×, 9 px de dedo andaram 4,8 casas: o teste é o dedo, não a régua.
    const samples = [
      { t: 0, p: 6, x: 100 }, { t: 500, p: 6, x: 100 },
      { t: 502, p: 7.2, x: 97 }, { t: 504, p: 8.9, x: 94 }, { t: 506, p: 10.8, x: 91 },
    ];
    expect(liftPosition(samples, 506)).toEqual({ p: 6, sample: samples[0] });
  });

  it("lift: a deliberate 20 px in the last 60 ms is kept", () => {
    const samples = [
      { t: 0, p: 6, x: 100 }, { t: 500, p: 6, x: 100 },
      { t: 510, p: 6.6, x: 95 }, { t: 520, p: 7.2, x: 90 }, { t: 530, p: 7.8, x: 85 }, { t: 540, p: 8.4, x: 80 },
    ];
    expect(liftPosition(samples, 540)).toEqual({ p: 8.4, sample: samples[5] });
    // No limite exato de 12 px também vale; uma amostra só (tocou e soltou) fica onde está.
    const edge = [{ t: 0, p: 5, x: 100 }, { t: 100, p: 5, x: 100 }, { t: 130, p: 6, x: 100 - LIFT_TREMOR_PX }];
    expect(liftPosition(edge, 130).p).toBe(6);
    const single = [{ t: 0, p: 3, x: 0 }];
    expect(liftPosition(single, 500)).toEqual({ p: 3, sample: single[0] });
  });

  it("prune keeps the last sample before the cutoff as the anchor", () => {
    const samples = [{ t: 0, p: 1, x: 0 }, { t: 10, p: 2, x: 8 }, { t: 500, p: 3, x: 16 }];
    pruneSamples(samples, 500);
    expect(samples).toEqual([{ t: 10, p: 2, x: 8 }, { t: 500, p: 3, x: 16 }]);
    expect(SAMPLE_KEEP_MS).toBeGreaterThan(LIFT_WINDOW_MS);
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

  it("delivers the nearest number while dragging (rounding, not truncating): 0.625 past 6 is 7, and lifting keeps it", () => {
    usePointer("touch");
    vi.useFakeTimers({ toFake: ["requestAnimationFrame", "cancelAnimationFrame"] });
    const restoreWidth = mockWidth(300);
    const tick = clock();
    try {
      const onValue = setup({ min: 1, initial: 5 });
      const strip = screen.getByRole("spinbutton", { name: "Campo" });
      fireEvent.pointerDown(strip, { ...touch, clientX: 100 });
      tick(160);
      fireEvent.pointerMove(strip, { ...touch, clientX: 92 }); // 6
      tick(160);
      fireEvent.pointerMove(strip, { ...touch, clientX: 87 }); // 5 px devagar: 6,625
      expect(onValue).toHaveBeenLastCalledWith(7);
      expect(centerLabel(strip)).toHaveTextContent("7");
      tick(300);
      fireEvent.pointerUp(strip, { ...touch, clientX: 87 });
      act(() => { vi.advanceTimersByTime(1000); });
      expect(onValue).toHaveBeenLastCalledWith(7);
      expect(onValue).toHaveBeenCalledTimes(2);
      expect(centerLabel(strip)).toHaveTextContent("7");
    } finally {
      restoreWidth();
      vi.useRealTimers();
    }
  });

  it("a fraction of 0.375 past 6 stays on 6, during the drag and after lifting", () => {
    usePointer("touch");
    const tick = clock();
    const onValue = setup({ min: 1, initial: 5 });
    const strip = screen.getByRole("spinbutton", { name: "Campo" });
    fireEvent.pointerDown(strip, { ...touch, clientX: 100 });
    tick(160);
    fireEvent.pointerMove(strip, { ...touch, clientX: 92 });
    tick(160);
    fireEvent.pointerMove(strip, { ...touch, clientX: 89 }); // 3 px: 6,375
    expect(centerLabel(strip)).toHaveTextContent("6");
    tick(300);
    fireEvent.pointerUp(strip, { ...touch, clientX: 89 });
    expect(onValue).toHaveBeenLastCalledWith(6);
    expect(onValue).toHaveBeenCalledTimes(1);
    expect(strip).toHaveAttribute("aria-valuenow", "6");
  });

  it("a fast 3 px tremor right before lifting does not change the value", () => {
    usePointer("touch");
    const tick = clock();
    const onValue = setup({ min: 1, initial: 5 });
    const strip = screen.getByRole("spinbutton", { name: "Campo" });
    fireEvent.pointerDown(strip, { ...touch, clientX: 100 });
    tick(160);
    fireEvent.pointerMove(strip, { ...touch, clientX: 92 }); // 6, e o dedo fica parado
    tick(200);
    // O tremor ao levantar: 3 px rápidos, duas vezes; a velocidade liga o ganho e a régua chega ao 7.
    fireEvent.pointerMove(strip, { ...touch, clientX: 89 });
    tick(4);
    fireEvent.pointerMove(strip, { ...touch, clientX: 86 });
    expect(onValue).toHaveBeenLastCalledWith(7);
    fireEvent.pointerUp(strip, { ...touch, clientX: 86 });
    expect(onValue).toHaveBeenLastCalledWith(6);
    expect(strip).toHaveAttribute("aria-valuenow", "6");
  });

  it("a slow drag still moving at lift keeps the number in the center (gain 1 is never undone)", () => {
    usePointer("touch");
    const tick = clock();
    const onValue = setup({ min: 1, initial: 5 });
    const strip = screen.getByRole("spinbutton", { name: "Campo" });
    fireEvent.pointerDown(strip, { ...touch, clientX: 100 });
    // 4 px a cada 80 ms (devagar): 5,5 → 6,0 → 6,5; a 60 ms do fim a régua passava por 6,125.
    for (const x of [96, 92, 88]) { tick(80); fireEvent.pointerMove(strip, { ...touch, clientX: x }); }
    expect(centerLabel(strip)).toHaveTextContent("7");
    fireEvent.pointerUp(strip, { ...touch, clientX: 88 });
    expect(onValue).toHaveBeenLastCalledWith(7);
    expect(strip).toHaveAttribute("aria-valuenow", "7");
  });

  it("3 fast events of 3 px with the gain on are undone on lift", () => {
    usePointer("touch");
    const tick = clock();
    const onValue = setup({ min: 1, initial: 5 });
    const strip = screen.getByRole("spinbutton", { name: "Campo" });
    fireEvent.pointerDown(strip, { ...touch, clientX: 100 });
    tick(160);
    fireEvent.pointerMove(strip, { ...touch, clientX: 92 }); // 6, e o dedo fica parado
    tick(200);
    for (const x of [89, 86, 83]) { tick(2); fireEvent.pointerMove(strip, { ...touch, clientX: x }); }
    // O ganho levou a régua bem além de 1,5 casa com só 9 px de dedo.
    expect(Number(strip.getAttribute("aria-valuenow"))).toBeGreaterThanOrEqual(8);
    fireEvent.pointerUp(strip, { ...touch, clientX: 83 });
    expect(onValue).toHaveBeenLastCalledWith(6);
    expect(strip).toHaveAttribute("aria-valuenow", "6");
  });

  it("a deliberate 20 px move right before lifting is kept", () => {
    usePointer("touch");
    const tick = clock();
    const onValue = setup({ min: 1, initial: 5 });
    const strip = screen.getByRole("spinbutton", { name: "Campo" });
    fireEvent.pointerDown(strip, { ...touch, clientX: 100 });
    tick(200);
    for (const x of [95, 90, 85, 80]) { tick(10); fireEvent.pointerMove(strip, { ...touch, clientX: x }); }
    const before = onValue.mock.lastCall?.[0];
    expect(before).toBeGreaterThan(5);
    fireEvent.pointerUp(strip, { ...touch, clientX: 80 });
    expect(onValue).toHaveBeenLastCalledWith(before);
  });

  it("a fast drag to the end keeps the final value on lift", () => {
    usePointer("touch");
    const tick = clock();
    const onValue = setup({ min: 1, max: 30, initial: 1 });
    const strip = screen.getByRole("spinbutton", { name: "Campo" });
    fireEvent.pointerDown(strip, { ...touch, clientX: 200 });
    for (let x = 192; x >= 120; x -= 8) { tick(4); fireEvent.pointerMove(strip, { ...touch, clientX: x }); }
    fireEvent.pointerUp(strip, { ...touch, clientX: 120 });
    expect(onValue).toHaveBeenLastCalledWith(30);
    cleanup();
    // Rápido sem chegar ao limite: o gesto de propósito também vale.
    const second = setup({ min: 1, initial: 1 });
    const free = screen.getByRole("spinbutton", { name: "Campo" });
    fireEvent.pointerDown(free, { ...touch, clientX: 48 });
    for (let x = 40; x >= 0; x -= 8) { tick(4); fireEvent.pointerMove(free, { ...touch, clientX: x }); }
    fireEvent.pointerUp(free, { ...touch, clientX: 0 });
    expect(second).toHaveBeenLastCalledWith(1 + 6 * MAX_GAIN);
  });

  it("a cancelled drag keeps the current value (no tremor rule)", () => {
    usePointer("touch");
    const tick = clock();
    const onValue = setup({ min: 1, initial: 5 });
    const strip = screen.getByRole("spinbutton", { name: "Campo" });
    fireEvent.pointerDown(strip, { ...touch, clientX: 100 });
    tick(200);
    fireEvent.pointerMove(strip, { ...touch, clientX: 92 });
    tick(4);
    fireEvent.pointerCancel(strip, { ...touch, clientX: 92 });
    expect(onValue).toHaveBeenLastCalledWith(6);
    expect(onValue).toHaveBeenCalledTimes(1);
  });

  it("from empty, a quick lift that undoes the first step goes back to 'not defined'", () => {
    usePointer("touch");
    const tick = clock();
    const onValue = setup({ min: -10, max: 30, allowUndefined: true, initial: undefined });
    const strip = screen.getByRole("spinbutton", { name: "Campo" });
    fireEvent.pointerDown(strip, { ...touch, clientX: 100 });
    tick(10);
    fireEvent.pointerMove(strip, { ...touch, clientX: 97 }); // devagar o bastante: 0,375 → ainda vazio
    tick(10);
    fireEvent.pointerMove(strip, { ...touch, clientX: 94 });
    expect(onValue).toHaveBeenLastCalledWith(1);
    fireEvent.pointerUp(strip, { ...touch, clientX: 94 });
    expect(onValue).toHaveBeenLastCalledWith(undefined);
    expect(strip).toHaveAttribute("aria-valuetext", "Não definida");
  });

  it("the - and + buttons grow in steps with the box width (container query, both modes)", () => {
    usePointer("touch");
    setup();
    const css = Array.from(document.querySelectorAll("style")).map((st) => st.textContent ?? "").join("\n");
    expect(css).toContain("container-type:inline-size");
    expect(css).toContain("width:42px");
    // A query mede o conteúdo (sem a borda de 1 px dos dois lados): 198 e 398 são 200 e 400 px de caixa.
    expect(css).toMatch(/@container \(min-width: 198px\)\{[^}]*width:60px/);
    expect(css).toMatch(/@container \(min-width: 398px\)\{[^}]*width:68px/);
    expect(css.indexOf("min-width: 198px")).toBeLessThan(css.indexOf("min-width: 398px"));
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
