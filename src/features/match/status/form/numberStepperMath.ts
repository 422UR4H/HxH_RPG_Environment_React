/**
 * Conta do campo numérico (`NumberStepper`): posição na régua, passos e o ganho do arrasto.
 * Tudo puro, para o teste não depender de pointer events.
 */

/** Pixels de dedo por unidade, na velocidade lenta. */
export const PX_PER_UNIT = 8;
/** Ganho máximo: unidades por `PX_PER_UNIT` px quando o dedo corre (30 sem dezenas de toques). */
export const MAX_GAIN = 5;
/** Abaixo desta velocidade (px/ms) o ganho é 1; acima de FAST_SPEED é MAX_GAIN; entre as duas, interpola. */
export const SLOW_SPEED = 0.25;
export const FAST_SPEED = 1.2;
/** Mais dígitos que isso passa do inteiro que o servidor aceita. */
export const MAX_DIGITS = 9;

export type Bounds = { min?: number; max?: number; allowUndefined?: boolean };

/** Menor posição da régua: com "não definida" permitida, ela fica um degrau abaixo do mínimo. */
export function lowerBound({ min, allowUndefined }: Bounds): number {
  if (min === undefined) return Number.NEGATIVE_INFINITY;
  return allowUndefined ? min - 1 : min;
}

/** Posição de um valor na régua (`undefined` = um degrau abaixo do mínimo; sem mínimo, 0). */
export function toPosition(value: number | undefined, b: Bounds): number {
  if (value !== undefined) return value;
  if (b.min === undefined) return 0;
  return b.allowUndefined ? b.min - 1 : b.min;
}

export function clampPosition(pos: number, b: Bounds): number {
  const low = lowerBound(b);
  const high = b.max ?? Number.POSITIVE_INFINITY;
  return Math.min(high, Math.max(low, pos));
}

/** Posição de volta a valor: o degrau abaixo do mínimo é "não definida". */
export function fromPosition(pos: number, b: Bounds): number | undefined {
  const p = clampPosition(pos, b);
  if (b.allowUndefined && b.min !== undefined && p < b.min) return undefined;
  return p;
}

/**
 * Régua de quem parte de "não definida": o primeiro passo para cima cai em `clamp(1, min, max)` (1 quando cabe,
 * senão o limite mais próximo), não no `min`, que pode ser negativo (Vida ao voltar). Para baixo segue vazio.
 */
export function emptyEntryBounds(b: Bounds): Bounds {
  if (!b.allowUndefined || b.min === undefined) return b;
  const high = b.max ?? Number.POSITIVE_INFINITY;
  return { ...b, min: Math.min(high, Math.max(b.min, 1)) };
}

export function stepValue(value: number | undefined, delta: number, b: Bounds): number | undefined {
  const bounds = value === undefined ? emptyEntryBounds(b) : b;
  return fromPosition(toPosition(value, bounds) + delta, bounds);
}

/** Unidades por `PX_PER_UNIT` px para a velocidade do dedo (px/ms). */
export function gainForSpeed(speed: number): number {
  if (speed <= SLOW_SPEED) return 1;
  if (speed >= FAST_SPEED) return MAX_GAIN;
  return 1 + ((speed - SLOW_SPEED) / (FAST_SPEED - SLOW_SPEED)) * (MAX_GAIN - 1);
}

/** Só dígitos (e um "-" na frente quando o mínimo é negativo), no máximo `MAX_DIGITS` dígitos. */
export function sanitizeDigits(raw: string, allowNegative: boolean): string {
  const negative = allowNegative && raw.trimStart().startsWith("-");
  const digits = raw.replace(/\D/g, "").slice(0, MAX_DIGITS);
  return negative ? `-${digits}` : digits;
}
