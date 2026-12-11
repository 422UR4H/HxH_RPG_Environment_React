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

/** Rótulos de cada lado do centro na roda (15 no máximo: o custo de cada quadro fica fixo). */
export const WHEEL_SIDE = 7;
/** Abaixo desta largura (px) a faixa é estreita: os vizinhos ficam mais perto do centro. */
export const NARROW_WHEEL = 120;

export type WheelLabel = {
  /** Posição na régua (chave estável do rótulo). */
  n: number;
  /** "—" quando a posição é "não definida". */
  text: string;
  /** Centro do rótulo, em px a partir da borda esquerda da faixa. */
  x: number;
  scaleX: number;
  scaleY: number;
  opacity: number;
  /** O rótulo que está no marcador (o valor escolhido). */
  center: boolean;
};

/**
 * Roda deitada do toque: os números ficam numa roda vista de lado, encolhem e somem para as pontas.
 * `width` é a largura da faixa; `phase` é a posição contínua mostrada (com fração no arrasto e no assentamento).
 * Ângulo `a` de cada rótulo = distância ao centro × passo; `x = c + R·sin(a)`, escala `(cos a, 0,78 + 0,22·cos a)`,
 * opacidade `0,12 + 0,88·cos³a`, `R = 0,92·c`. O passo entre vizinhos abre com os dígitos do valor do centro.
 * Largura 0 (antes de medir, ou no jsdom) não quebra: tudo cai em x = 0.
 */
export function wheelLayout(width: number, phase: number, b: Bounds): WheelLabel[] {
  const r = Math.round(phase);
  const digits = labelText(fromPosition(r, b)).length;
  const spacing = width < NARROW_WHEEL ? Math.max(20, digits * 9 + 4) : Math.max(34, digits * 9 + 10);
  const c = width / 2;
  const radius = c * 0.92;
  const step = Math.asin(Math.min(0.95, radius > 0 ? spacing / radius : 1));
  const first = Math.max(lowerBound(b), r - WHEEL_SIDE);
  const last = Math.min(b.max ?? Number.POSITIVE_INFINITY, r + WHEEL_SIDE);
  const labels: WheelLabel[] = [];
  for (let n = first; n <= last; n++) {
    const a = (n - phase) * step;
    // Passou da borda da roda (atrás dela): não desenha.
    if (Math.abs(a) > 1.5) continue;
    const cos = Math.cos(a);
    labels.push({
      n,
      text: labelText(fromPosition(n, b)),
      x: c + radius * Math.sin(a),
      scaleX: cos,
      scaleY: 0.78 + 0.22 * cos,
      opacity: 0.12 + 0.88 * cos ** 3,
      // O mesmo arredondamento do valor entregue: em x,5 exato o verde é o número que vai ao pai.
      center: n === r,
    });
  }
  return labels;
}

function labelText(value: number | undefined): string {
  return value === undefined ? "—" : String(value);
}

/** Um quadro do assentamento: a roda percorre 28% do que falta; abaixo de 0,01 chega. */
export function settleStep(shown: number, target: number): number {
  const d = target - shown;
  return Math.abs(d) < 0.01 ? target : shown + d * 0.28;
}

/*
 * Tremor ao levantar o dedo: no último instante o dedo rola alguns pixels muito rápido, a velocidade alta liga o
 * ganho e esse tremor andava uma ou mais casas. No `pointerup` a régua olha para trás. O teste é o quanto o **dedo**
 * andou (px), não a régua: medido em casas, o ganho de até 5× fazia um tremor de ~9 px passar de 1,5 casa e contar
 * como gesto de propósito. E só se desfaz o tremor **amplificado**: no ganho 1 a roda mostra exatamente o que o dedo
 * fez, então o que está no centro ao soltar fica (um arrasto lento ainda andando não volta um número).
 */
/** Janela do tremor (ms): o que o dedo andou nos últimos 60 ms antes de soltar. */
export const LIFT_WINDOW_MS = 60;
/** Menos que isso de dedo na janela (1,5 casa na velocidade lenta) é tremor e é desfeito; daí para cima, vale. */
export const LIFT_TREMOR_PX = 1.5 * PX_PER_UNIT;
/** Folga (casas) para dizer que o ganho entrou: a régua andou mais que o dedo andaria no ganho 1, além disto. */
export const LIFT_GAIN_EPSILON = 0.05;
/** Quanto de histórico o arrasto guarda (ms): folga sobre a janela do tremor. */
export const SAMPLE_KEEP_MS = 120;

/** Uma amostra do arrasto: instante (ms), posição contínua da régua e posição do dedo (px, `clientX`). */
export type DragSample = { t: number; p: number; x: number };

/**
 * Descarta as amostras mais velhas que `SAMPLE_KEEP_MS`, mas guarda sempre a última de antes do corte: com o dedo
 * parado há muito tempo, ela é a posição de "60 ms atrás".
 */
export function pruneSamples<S extends DragSample>(samples: S[], now: number): void {
  while (samples.length > 1 && samples[1].t <= now - SAMPLE_KEEP_MS) samples.shift();
}

/**
 * Posição em que a régua assenta ao soltar. `samples` em ordem de tempo, a última é a posição atual.
 * A régua e o dedo de `LIFT_WINDOW_MS` atrás são interpolados entre as duas amostras em volta (os eventos chegam
 * espaçados); antes da primeira amostra, vale a primeira. Devolve a posição da régua de antes (o tremor é desfeito)
 * só quando as duas valem na janela: o dedo andou menos de `LIFT_TREMOR_PX` **e** a régua andou mais do que o dedo
 * andaria no ganho 1 (`|Δp| > |Δx| / PX_PER_UNIT + LIFT_GAIN_EPSILON`, ou seja, o ganho entrou). Senão, a atual.
 * `sample` é a amostra cuja régua vale para `p` (a de "não definida" tem outro mínimo).
 */
export function liftPosition<S extends DragSample>(samples: readonly S[], now: number): { p: number; sample: S } {
  const current = samples[samples.length - 1];
  const at = now - LIFT_WINDOW_MS;
  let i = 0;
  while (i + 1 < samples.length && samples[i + 1].t <= at) i++;
  const before = samples[i];
  const after = samples[i + 1];
  let p = before.p;
  let x = before.x;
  if (after && before.t <= at && after.t > before.t) {
    const k = (at - before.t) / (after.t - before.t);
    p = before.p + (after.p - before.p) * k;
    x = before.x + (after.x - before.x) * k;
  }
  const fingerPx = Math.abs(current.x - x);
  const amplified = Math.abs(current.p - p) > fingerPx / PX_PER_UNIT + LIFT_GAIN_EPSILON;
  if (fingerPx < LIFT_TREMOR_PX && amplified) return { p, sample: before };
  return { p: current.p, sample: current };
}
