import { useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from "react";
import styled from "styled-components";
import useFinePointer from "../../../../hooks/useFinePointer";
import { alpha, colors } from "../../../../styles/tokens";
import {
  clampPosition, emptyEntryBounds, fromPosition, gainForSpeed, lowerBound, PX_PER_UNIT, sanitizeDigits, stepValue, toPosition,
  type Bounds,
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
  ariaLabel: string;
};

type Drag = {
  id: number; bounds: Bounds; origin: Bounds; lastX: number; lastT: number; speed: number | null; acc: number; pos: number;
  /** Último valor entregue ao pai neste arrasto: o `value` da prop pode estar velho entre dois `pointermove`. */
  emitted: number | undefined;
};

/**
 * Campo numérico da mesa. Computador (mouse e teclado): o número é um campo de digitar. Toque: o número é uma
 * faixa que se arrasta na horizontal (sem abrir o teclado virtual): a régua anda com o dedo, então puxar para a
 * esquerda aumenta e para a direita diminui; no teclado, direita/cima aumentam (padrão de `spinbutton`). Os
 * botões − e ＋ ficam nos dois casos, para o ajuste fino.
 */
export default function NumberStepper({ value, onChange, min, max, allowUndefined, ariaLabel }: Props) {
  const fine = useFinePointer();
  const bounds: Bounds = { min, max, allowUndefined };
  const pos = toPosition(value, bounds);
  const atFloor = pos <= lowerBound(bounds);
  const atCeiling = max !== undefined && pos >= max;
  // Texto em edição no computador: guarda o que foi digitado (ex.: "1" a caminho de "15") até sair do campo.
  const [draft, setDraft] = useState<string | null>(null);

  const step = (delta: number) => {
    setDraft(null);
    const next = stepValue(value, delta, bounds);
    if (next !== value) onChange(next);
  };

  return (
    <StepperBox role="group" aria-label={ariaLabel}>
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
    </StepperBox>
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
  // Posição contínua da régua durante o arrasto (inclui a fração), para os riscos andarem com o dedo
  // (o valor sobe para a direita da régua, então a fase dos riscos é negativa).
  const [phase, setPhase] = useState<number | null>(null);
  const position = toPosition(value, bounds);

  const apply = (d: Drag) => {
    const next = fromPosition(d.pos, d.bounds);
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
    drag.current = { id: e.pointerId, bounds: b, origin: bounds, lastX: e.clientX, lastT: performance.now(), speed: null, acc: 0, pos: start, emitted: value };
    setPhase(start);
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
    d.acc -= (dx / PX_PER_UNIT) * gainForSpeed(d.speed);
    const whole = Math.trunc(d.acc);
    d.acc -= whole;
    const clamped = clampPosition(d.pos + whole, d.bounds);
    // Encostou num limite: a sobra do arrasto não fica guardada (voltar já desfaz).
    if (clamped !== d.pos + whole) d.acc = 0;
    d.pos = clamped;
    // A entrada em clamp(1, min, max) só decide o primeiro valor que sai de "não definida"; dali em diante a régua
    // é a de sempre (voltar para a direita passa por 0 e negativos e só esvazia abaixo do mínimo de verdade).
    if (d.bounds !== d.origin && d.bounds.min !== undefined && d.pos >= d.bounds.min) d.bounds = d.origin;
    setPhase(d.pos + d.acc);
    apply(d);
  };

  const end = (e: PointerEvent<HTMLDivElement>) => {
    if (drag.current?.id !== e.pointerId) return;
    drag.current = null;
    setPhase(null);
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
      role="spinbutton"
      tabIndex={0}
      aria-label={ariaLabel}
      aria-valuenow={value}
      aria-valuemin={bounds.min}
      aria-valuemax={bounds.max}
      aria-valuetext={value === undefined ? "Não definida" : undefined}
      style={{ "--phase": `${-(phase ?? position) * PX_PER_UNIT}px` } as CSSProperties}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={end}
      onPointerCancel={end}
      onLostPointerCapture={end}
      onKeyDown={onKeyDown}
    >
      <Arrow aria-hidden="true">‹</Arrow>
      <StripValue $none={value === undefined}>{value === undefined ? "—" : value}</StripValue>
      <Arrow aria-hidden="true">›</Arrow>
    </Strip>
  );
}

const StepperBox = styled.div`
  display: flex;
  align-items: center;
  /* Segue a largura do contêiner (sem "degrau" no bloco); quem compõe lado a lado decide a largura. */
  width: 100%;
  box-sizing: border-box;
  border: 1px solid ${colors.borderInput};
  border-radius: 8px;
  overflow: hidden;
`;

const StepButton = styled.button.attrs({ type: "button" })`
  flex: none;
  width: 42px;
  height: 34px;
  border: 0;
  background: ${colors.surfaceInput};
  color: ${colors.textPrimary};
  font-size: 18px;
  cursor: pointer;

  &:disabled { opacity: 0.4; cursor: default; }
`;

const NumberInput = styled.input`
  flex: 1;
  min-width: 0;
  height: 34px;
  padding: 0 4px;
  box-sizing: border-box;
  border: 0;
  background: transparent;
  color: ${colors.textPrimary};
  text-align: center;
  font-size: 15px;
  font-weight: 700;

  &::placeholder { font-weight: 400; color: ${colors.textPlaceholderStrong}; }
  &:focus-visible { outline: 2px solid ${colors.brandAccent}; outline-offset: -2px; }
`;

/* Faixa de arrastar: riscos de dial atrás do número (andam com o dedo) e "‹ ›" esmaecidos nas pontas dele. */
const Strip = styled.div`
  position: relative;
  flex: 1;
  min-width: 0;
  height: 34px;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 14px;
  background: ${colors.surfaceInput};
  cursor: ew-resize;
  touch-action: pan-y;
  user-select: none;
  -webkit-user-select: none;

  &::before {
    content: "";
    position: absolute;
    inset: 55% 0 0;
    background: repeating-linear-gradient(to right, ${alpha(colors.textMuted, 0.4)} 0 1px, transparent 1px ${PX_PER_UNIT}px);
    background-position: var(--phase, 0) 0;
  }
  /* Os riscos somem nas pontas da faixa. */
  &::after {
    content: "";
    position: absolute;
    inset: 0;
    background: linear-gradient(to right, ${colors.surfaceInput}, transparent 28%, transparent 72%, ${colors.surfaceInput});
    pointer-events: none;
  }
  &:focus-visible { outline: 2px solid ${colors.brandAccent}; outline-offset: -2px; }
`;

const StripValue = styled.span<{ $none: boolean }>`
  position: relative;
  z-index: 1;
  min-width: 2ch;
  text-align: center;
  font-size: 15px;
  font-weight: ${({ $none }) => ($none ? 400 : 700)};
  color: ${({ $none }) => ($none ? colors.textPlaceholderStrong : colors.textPrimary)};
`;

const Arrow = styled.span`
  position: relative;
  z-index: 1;
  font-size: 18px;
  line-height: 1;
  color: ${colors.textPlaceholderStrong};
`;
