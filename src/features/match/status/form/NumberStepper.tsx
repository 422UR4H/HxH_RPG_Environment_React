import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type RefObject } from "react";
import styled from "styled-components";
import { touchArea } from "../../../../styles/touchArea";
import useFinePointer from "../../../../hooks/useFinePointer";
import { useLatestCallback } from "../../../../hooks/useLatestCallback";
import { colors } from "../../../../styles/tokens";
import { prefersReducedMotion } from "../../../../utils/prefersReducedMotion";
import {
  clampPosition, emptyEntryBounds, fromPosition, gainForSpeed, liftPosition, lowerBound, pruneSamples, PX_PER_UNIT, sanitizeDigits,
  settleStep, stepValue, toPosition, wheelLayout, type Bounds, type DragSample,
} from "./numberStepperMath";

type Props = {
  /** `undefined` = "não definida" (só com `allowUndefined`) ou campo vazio. */
  value: number | undefined;
  onChange: (value: number | undefined) => void;
  /** Sem mínimo/máximo, qualquer inteiro. */
  min?: number;
  max?: number;
  /** Abaixo do mínimo (arrasto, − ou campo vazio) o valor vira `undefined`. */
  allowUndefined?: boolean;
  tone?: "earth" | "neutral";
  wheel?: boolean;
  ariaLabel: string;
};

/** Amostra do arrasto com a régua que valia nela (a de "não definida" tem outro mínimo). */
type Sample = DragSample & { bounds: Bounds };

type Drag = {
  id: number; bounds: Bounds; origin: Bounds; lastX: number; lastT: number; speed: number | null;
  /** Posição contínua da régua, já dentro dos limites; o valor é o da posição inteira mais perto, `round(p)`. */
  p: number;
  /** Posições (régua e dedo) dos últimos `SAMPLE_KEEP_MS`, para desfazer o tremor ao levantar o dedo (`liftPosition`). */
  samples: Sample[];
  /** Último valor entregue ao pai neste arrasto: o `value` da prop pode estar velho entre dois `pointermove`. */
  emitted: number | undefined;
};

/**
 * Campo numérico da mesa. Computador (mouse e teclado): o número é um campo de digitar. Toque: o número é uma
 * faixa que se arrasta na horizontal (sem abrir o teclado virtual), desenhada como uma roda deitada de números
 * (`wheelLayout`): a régua anda com o dedo, então puxar para a esquerda aumenta e para a direita diminui; no teclado, direita/cima aumentam (padrão de `spinbutton`). Os
 * botões − e ＋ ficam nos dois casos, para o ajuste fino.
 */
export default function NumberStepper({ value, onChange, min, max, allowUndefined, ariaLabel, tone, wheel }: Props) {
  const Box = tone === "neutral" ? NeutralStepperBox : StepperBox;
  const ref = useRef<HTMLDivElement>(null);
  const fine = useFinePointer();
  const bounds: Bounds = { min, max, allowUndefined };
  const pos = toPosition(value, bounds);
  const atFloor = pos <= lowerBound(bounds);
  const atCeiling = max !== undefined && pos >= max;
  // Texto em edição no computador: guarda o que foi digitado (ex.: "1" a caminho de "15") até sair do campo.
  const [draft, setDraft] = useState<string | null>(null);

  const step = useLatestCallback((delta: number) => {
    setDraft(null);
    const next = stepValue(value, delta, bounds);
    if (next !== value) onChange(next);
  });

  useEffect(() => {
    const node = ref.current;
    if (!wheel || !node) return;
    // Roda física: um passo por evento. No trackpad, acumula os deltas curtos do mesmo gesto.
    let sum = 0;
    let last = 0;
    const onWheel = (e: WheelEvent) => {
      e.stopPropagation();
      e.preventDefault();
      if (e.ctrlKey || !e.deltaY || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
      if (e.timeStamp - last > 170 || Math.sign(sum) !== Math.sign(e.deltaY)) sum = 0;
      last = e.timeStamp;
      sum += e.deltaY;
      if (e.deltaMode === WheelEvent.DOM_DELTA_PIXEL && Math.abs(sum) < 32) return;
      sum = 0;
      step(e.deltaY < 0 ? 1 : -1);
    };
    node.addEventListener("wheel", onWheel, { passive: false });
    return () => node.removeEventListener("wheel", onWheel);
  }, [wheel, step, Box]);

  return (
    <Box ref={ref} role="group" aria-label={ariaLabel}>
      <StepButton aria-label="Diminuir" disabled={atFloor} onClick={() => step(-1)}>−</StepButton>
      {fine ? (
        <TypedValue
          value={value} draft={draft} setDraft={setDraft} onChange={onChange}
          min={min} max={max} allowUndefined={allowUndefined} ariaLabel={ariaLabel}
        />
      ) : (
        <DragValue value={value} onChange={onChange} bounds={bounds} ariaLabel={ariaLabel} />
      )}
      <StepButton aria-label="Aumentar" disabled={atCeiling} onClick={() => step(1)}>＋</StepButton>
    </Box>
  );
}

function TypedValue({ value, draft, setDraft, onChange, min, max, allowUndefined, ariaLabel }: {
  value: number | undefined;
  draft: string | null;
  setDraft: (draft: string | null) => void;
  onChange: (value: number | undefined) => void;
  min?: number;
  max?: number;
  allowUndefined?: boolean;
  ariaLabel: string;
}) {
  // O Chrome desfaz o `select()` do foco no mouseup do clique que deu o foco: o primeiro mouseup é consumido.
  const clickedIn = useRef(false);
  const change = (raw: string) => {
    const text = sanitizeDigits(raw, min !== undefined && min < 0);
    setDraft(text);
    if (text === "") {
      if (allowUndefined && value !== undefined) onChange(undefined);
      return;
    }
    if (text === "-") return;
    const n = Number.parseInt(text, 10);
    // Acima do teto nenhum dígito a mais conserta: já mostra o teto. Abaixo do mínimo positivo pode ser o
    // começo de "15"; já um negativo abaixo do mínimo só piora com mais dígitos, então também mostra o mínimo.
    if (max !== undefined && n > max) setDraft(String(max));
    else if (min !== undefined && n < min && n < 0) setDraft(String(min));
    const next = Math.min(max ?? Number.POSITIVE_INFINITY, Math.max(min ?? Number.NEGATIVE_INFINITY, n));
    if (next !== value) onChange(next);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    const delta = e.key === "ArrowUp" ? 1 : e.key === "ArrowDown" ? -1 : 0;
    if (delta === 0) return;
    e.preventDefault();
    setDraft(null);
    const next = stepValue(value, delta, { min, max, allowUndefined });
    if (next !== value) onChange(next);
  };

  return (
    <NumberInput
      type="text"
      role="spinbutton"
      inputMode="numeric"
      autoComplete="off"
      aria-label={ariaLabel}
      aria-valuenow={value}
      aria-valuemin={min}
      aria-valuemax={max}
      placeholder="—"
      value={draft ?? (value === undefined ? "" : String(value))}
      onChange={(e) => change(e.target.value)}
      onMouseDown={(e) => { clickedIn.current = document.activeElement !== e.currentTarget; }}
      onFocus={(e) => e.target.select()}
      onMouseUp={(e) => {
        if (!clickedIn.current) return;
        clickedIn.current = false;
        e.preventDefault();
      }}
      onKeyDown={onKeyDown}
      onBlur={() => setDraft(null)}
    />
  );
}

function DragValue({ value, onChange, bounds, ariaLabel }: {
  value: number | undefined;
  onChange: (value: number | undefined) => void;
  bounds: Bounds;
  ariaLabel: string;
}) {
  const drag = useRef<Drag | null>(null);
  const stripRef = useRef<HTMLDivElement>(null);
  // Durante o arrasto: posição contínua da roda (com a fração, para os números andarem com o dedo) e a régua do
  // arrasto (a de "não definida" tem outro mínimo, ver `emptyEntryBounds`).
  const [live, setLive] = useState<{ phase: number; bounds: Bounds } | null>(null);
  // Assentamento: posição mostrada enquanto a roda desliza até o valor (null = parada no valor).
  const [settling, setSettling] = useState<number | null>(null);
  const width = useStripWidth(stripRef);
  const position = toPosition(value, bounds);
  const dragging = live !== null;
  const shown = live?.phase ?? settling ?? position;
  // O que foi pintado por último: o assentamento parte daqui.
  const painted = useRef(shown);
  // Fim de um arrasto que saiu de "não definida" sem passar do mínimo de entrada: as duas réguas não batem, então pula.
  const skipSettle = useRef(false);

  useLayoutEffect(() => {
    if (dragging) return;
    const from = painted.current;
    const skip = skipSettle.current;
    skipSettle.current = false;
    // Sem largura medida não há roda visível para animar (e o jsdom fica sem quadros soltos).
    if (skip || width === 0 || prefersReducedMotion() || Math.abs(position - from) < 0.01) {
      setSettling(null);
      return;
    }
    let current = from;
    let frame = 0;
    const tick = () => {
      current = settleStep(current, position);
      if (current === position) { setSettling(null); return; }
      setSettling(current);
      frame = requestAnimationFrame(tick);
    };
    setSettling(from);
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [position, dragging, width]);

  useEffect(() => { painted.current = shown; });

  // Entrega o valor da posição inteira mais perto do centro: é o mesmo número que a roda pinta de verde.
  const emit = (d: Drag, p: number, b: Bounds) => {
    const next = fromPosition(Math.round(p), b);
    if (next === d.emitted) return;
    d.emitted = next;
    onChange(next);
  };

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    try { e.currentTarget.setPointerCapture?.(e.pointerId); } catch { /* sem captura: o arrasto segue pelos eventos do próprio elemento */ }
    // Partindo de "não definida", a régua deste arrasto começa em clamp(1, min, max) (ver `emptyEntryBounds`).
    const b = value === undefined ? emptyEntryBounds(bounds) : bounds;
    const start = toPosition(value, b);
    const now = performance.now();
    drag.current = {
      id: e.pointerId, bounds: b, origin: bounds, lastX: e.clientX, lastT: now, speed: null, p: start,
      samples: [{ t: now, p: start, x: e.clientX, bounds: b }], emitted: value,
    };
    setLive({ phase: start, bounds: b });
  };

  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const now = performance.now();
    const dx = e.clientX - d.lastX;
    const instant = Math.abs(dx) / Math.max(now - d.lastT, 1);
    // Média com o movimento anterior: um evento isolado mais rápido não dispara o ganho.
    d.speed = d.speed === null ? instant : d.speed * 0.5 + instant * 0.5;
    d.lastX = e.clientX;
    d.lastT = now;
    // É uma régua: ela anda com o dedo, então arrastar para a esquerda traz os números maiores (à direita).
    // A posição contínua fica presa nos limites: encostou, a sobra do arrasto não fica guardada (voltar já desfaz),
    // e a roda não passa do primeiro nem do último número.
    d.p = clampPosition(d.p - (dx / PX_PER_UNIT) * gainForSpeed(d.speed), d.bounds);
    // A entrada em clamp(1, min, max) só decide o primeiro valor que sai de "não definida"; dali em diante a régua
    // é a de sempre (voltar para a direita passa por 0 e negativos e só esvazia abaixo do mínimo de verdade).
    if (d.bounds !== d.origin && d.bounds.min !== undefined && Math.round(d.p) >= d.bounds.min) d.bounds = d.origin;
    d.samples.push({ t: now, p: d.p, x: e.clientX, bounds: d.bounds });
    pruneSamples(d.samples, now);
    setLive({ phase: d.p, bounds: d.bounds });
    emit(d, d.p, d.bounds);
  };

  // Soltar: a roda assenta em `round(p)`, o valor já entregue, então nada muda; só o tremor do fim é desfeito.
  // Cancelado (pointercancel, captura perdida): fica o valor atual.
  const end = (e: PointerEvent<HTMLDivElement>, lifted: boolean) => {
    const d = drag.current;
    if (d?.id !== e.pointerId) return;
    drag.current = null;
    let final = d.bounds;
    if (lifted) {
      const { p, sample } = liftPosition(d.samples, performance.now());
      final = sample.bounds;
      emit(d, p, final);
    }
    skipSettle.current = final !== d.origin;
    setLive(null);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const delta = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 10, PageDown: -10 }[e.key];
    if (delta === undefined) return;
    e.preventDefault();
    const next = stepValue(value, delta, bounds);
    if (next !== value) onChange(next);
  };

  return (
    <Strip
      ref={stripRef}
      role="spinbutton"
      tabIndex={0}
      aria-label={ariaLabel}
      aria-valuenow={value}
      aria-valuemin={bounds.min}
      aria-valuemax={bounds.max}
      aria-valuetext={value === undefined ? "Não definida" : undefined}
      data-dragging={dragging || undefined}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={(e) => end(e, true)}
      onPointerCancel={(e) => end(e, false)}
      onLostPointerCapture={(e) => end(e, false)}
      onKeyDown={onKeyDown}
    >
      <Wheel aria-hidden="true">
        {wheelLayout(width, shown, live?.bounds ?? bounds).map((l) => (
          <WheelLabel
            key={l.n}
            data-wheel-label=""
            data-center={l.center || undefined}
            $center={l.center}
            style={{
              transform: `translate(${l.x.toFixed(1)}px, -50%) translateX(-50%) scale(${l.scaleX.toFixed(3)}, ${l.scaleY.toFixed(3)})`,
              opacity: Number(l.opacity.toFixed(2)),
            }}
          >
            {l.text}
          </WheelLabel>
        ))}
      </Wheel>
      <Caret aria-hidden="true" />
      <Needle aria-hidden="true" />
    </Strip>
  );
}

/** Largura da faixa, medida com `ResizeObserver` (0 antes de medir). */
function useStripWidth(ref: RefObject<HTMLDivElement | null>): number {
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    setWidth(el.clientWidth);
    const observer = new ResizeObserver(() => setWidth(el.clientWidth));
    observer.observe(el);
    return () => observer.disconnect();
  }, [ref]);
  return width;
}

const CONTROL_HEIGHT = 40;
const BOX_BORDER = 1;

/*
 * Largura dos botões − e ＋ em degraus pela largura da caixa (decisão do dono, opção D): numa régua larga o botão
 * de 42 px fica pequeno demais para o dedo e perdido na faixa. A caixa estreita (o seletor pequeno) não muda.
 * Sem JS: container query na própria caixa, que vale nos dois modos (toque e computador).
 */
const STEP_BUTTON_WIDTH = 42;
/** De 200 px de caixa em diante. */
const STEP_BUTTON_WIDE = { from: 200, width: 60 };
/** De 400 px de caixa em diante. */
const STEP_BUTTON_WIDER = { from: 400, width: 68 };
/** A container query mede a área de conteúdo, sem a borda: o degrau é pela largura da caixa inteira. */
const fromBoxWidth = (box: number) => `@container (min-width: ${box - 2 * BOX_BORDER}px)`;

/* Caixa: − e ＋ neutros nas pontas, miolo no fundo rebaixado. A borda fica verde enquanto o dedo arrasta. */
const StepperBox = styled.div`
  display: flex;
  align-items: stretch;
  /* Segue a largura do contêiner (sem "degrau" no bloco); quem compõe lado a lado decide a largura. */
  width: 100%;
  height: ${CONTROL_HEIGHT}px;
  box-sizing: border-box;
  /* A caixa é o contêiner da largura dos botões (ver STEP_BUTTON_WIDTH). */
  container-type: inline-size;
  border: ${BOX_BORDER}px solid ${colors.borderInput};
  border-radius: 8px;
  background: ${colors.surfaceInput};
  transition: border-color 0.15s;

  &:has(> [data-dragging]) { border-color: ${colors.brandAccent}; }
  @media (prefers-reduced-motion: reduce) { transition: none; }
`;

/* Botões neutros (marrom da mesa), iguais no toque e no computador. */
const StepButton = styled.button.attrs({ type: "button" })`
  flex: none;
  ${touchArea}
  &:first-child { border-radius: 7px 0 0 7px; }
  &:last-child { border-radius: 0 7px 7px 0; }
  width: ${STEP_BUTTON_WIDTH}px;
  height: ${CONTROL_HEIGHT - 2}px;
  padding: 0;
  border: 0;
  background: ${colors.surfaceInputHover};
  color: ${colors.textPrimary};
  font-size: 20px;
  font-weight: 500;
  line-height: 1;
  cursor: pointer;
  touch-action: manipulation;
  transition: background-color 0.12s;

  &:hover:not(:disabled) { background: ${colors.surfaceInput}; }
  &:active:not(:disabled) { background: ${colors.surfaceRecessed}; }
  /* O cinza padrão de desativado (não opacity). */
  &:disabled { background: ${colors.surfaceDisabled}; color: ${colors.textDisabledOnDark}; cursor: default; }
  &:focus-visible { outline: 2px solid ${colors.textPrimary}; outline-offset: -4px; }
  @media (prefers-reduced-motion: reduce) { transition: none; }
  ${fromBoxWidth(STEP_BUTTON_WIDE.from)} { width: ${STEP_BUTTON_WIDE.width}px; }
  ${fromBoxWidth(STEP_BUTTON_WIDER.from)} { width: ${STEP_BUTTON_WIDER.width}px; }
`;

/* Miolo comum aos dois modos: fundo rebaixado com sombra interna. */
const recessed = `
  flex: 1;
  min-width: 0;
  height: ${CONTROL_HEIGHT - 2}px;
  box-sizing: border-box;
  background: ${colors.surfaceRecessed};
  box-shadow: inset 0 2px 4px ${colors.shadowStrong};
`;

const NumberInput = styled.input`
  ${recessed}
  padding: 0 4px;
  border: 0;
  border-radius: 0;
  color: ${colors.actionCurrent};
  text-align: center;
  font-size: 17px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;

  /* "—" (não definida) também é uma escolha válida: mesma cor do número. */
  &::placeholder { color: ${colors.actionCurrent}; opacity: 1; }
  &:focus-visible { outline: 2px solid ${colors.brandAccent}; outline-offset: -2px; }
`;

/* Faixa de arrastar: a roda dos números, a setinha verde no topo e o tracinho verde embaixo, no centro. */
const Strip = styled.div`
  ${recessed}
  position: relative;
  overflow: hidden;
  cursor: ew-resize;
  touch-action: pan-y;
  user-select: none;
  -webkit-user-select: none;
  -webkit-touch-callout: none;

  &:focus-visible { outline: 2px solid ${colors.brandAccent}; outline-offset: -2px; }
`;

const Wheel = styled.div`
  position: absolute;
  inset: 0;
`;

const WheelLabel = styled.span<{ $center: boolean }>`
  position: absolute;
  left: 0;
  top: 50%;
  font-size: 17px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  color: ${({ $center }) => ($center ? colors.actionCurrent : colors.textPlaceholderStrong)};
  will-change: transform;
`;

const Caret = styled.i`
  position: absolute;
  left: 50%;
  top: 0;
  margin-left: -5px;
  border: 5px solid transparent;
  border-top: 6px solid ${colors.actionCurrent};
  border-bottom: 0;
`;

const Needle = styled.i`
  position: absolute;
  left: 50%;
  bottom: 0;
  width: 2px;
  height: 9px;
  margin-left: -1px;
  border-radius: 1px;
  background: ${colors.actionCurrent};
`;

/** Variante dos painéis neutros. As folhas de status mantêm o tema marrom original. */
const NeutralStepperBox = styled(StepperBox)`
  background: ${colors.surfaceControl};
  border-color: ${colors.borderMuted};
  &:has(> [data-dragging]) { border-color: ${colors.borderLight}; }
  ${StepButton}:not(:disabled) {
    background: ${colors.surfaceMuted};
    &:hover { background: ${colors.surfaceControl}; }
    &:active { background: ${colors.surfaceDeep}; }
  }
  ${Strip}, ${NumberInput} {
    background: ${colors.surfaceDeep};
    &:focus-visible { outline-color: ${colors.borderLight}; }
  }
  ${NumberInput}, ${WheelLabel}[data-center] { color: ${colors.textPrimary}; }
  ${Caret} { border-top-color: ${colors.textPrimary}; }
  ${Needle} { background: ${colors.textPrimary}; }
`;
