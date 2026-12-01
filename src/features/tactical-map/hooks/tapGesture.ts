/**
 * Toque × arraste do mapa — a única fronteira. Quem precisa distinguir "clicou" de
 * "arrastou o mapa" (caixa da parede, slot vazio) usa este reconhecedor em vez de comparar
 * início × fim por conta própria: comparar só as pontas deixa passar o arraste que volta ao
 * ponto de partida antes de soltar. O hold da peça (`useHoldGesture`) não o usa — só divide
 * com ele a constante de tolerância.
 *
 * Fora do React, em closure, como `createHoldTracker`.
 */

/** Distância máxima (px de tela) que o ponteiro pode andar e o gesto ainda ser toque. */
export const TAP_TOLERANCE_PX = 6;

export type TapPointer = { pointerId: number; clientX: number; clientY: number; button?: number };

export function createTapTracker(tolerance: number = TAP_TOLERANCE_PX) {
  let origin: { pointerId: number; x: number; y: number } | null = null;

  return {
    /**
     * pointerdown. Só o botão primário (button 0 ou ausente) arma. Rearma se já armado com o
     * mesmo ponteiro; um segundo ponteiro (multitoque, pinça) desarma — nunca é toque.
     */
    down(e: TapPointer) {
      if (origin && origin.pointerId !== e.pointerId) {
        origin = null;
        return;
      }
      origin = e.button === undefined || e.button === 0
        ? { pointerId: e.pointerId, x: e.clientX, y: e.clientY }
        : null;
    },
    /** pointermove. Andou mais que a tolerância desde a origem → desarma (virou arraste). */
    move(e: TapPointer) {
      if (!origin || e.pointerId !== origin.pointerId) return;
      if (Math.hypot(e.clientX - origin.x, e.clientY - origin.y) > tolerance) origin = null;
    },
    /** pointerup. true = foi toque (mesmo pointerId, nunca passou da tolerância). Sempre desarma. */
    up(e: TapPointer): boolean {
      const o = origin;
      origin = null;
      if (!o || o.pointerId !== e.pointerId) return false;
      return Math.hypot(e.clientX - o.x, e.clientY - o.y) <= tolerance;
    },
    /** pointercancel / desmontagem. */
    cancel() {
      origin = null;
    },
  };
}

/**
 * O que foi apertado, enquanto o ponteiro não sai da tolerância do toque — antes e depois de
 * soltar. O toque vale a casa do `pointerdown`; um tremor de poucos px que cruze a borda da casa
 * não pode fazer o realce apontar para a vizinha.
 */
export function createPressPin<T>(tolerance: number = TAP_TOLERANCE_PX) {
  let pin: { value: T; x: number; y: number } | null = null;

  return {
    press(value: T, x: number, y: number) {
      pin = { value, x, y };
    },
    /** O valor apertado se o ponteiro ainda está nele; saiu da tolerância, solta de vez. */
    at(x: number, y: number): T | null {
      if (pin && Math.hypot(x - pin.x, y - pin.y) > tolerance) pin = null;
      return pin?.value ?? null;
    },
    clear() {
      pin = null;
    },
  };
}

// ─── Um toque, um dono ───────────────────────────────────────────────────────
//
// O mesmo `pointerup` chega a mais de um ouvinte: a parede ouve no canvas, o slot vazio na
// `window` (o canvas vem antes, na subida do evento). Quem trata o toque o marca; quem vem
// depois e tem menos prioridade pergunta. Nunca `stopPropagation`: os outros ouvintes de
// `pointerup` (pan, hold, os próprios trackers) precisam da soltura para desarmar — uma soltura
// perdida é o pan que fica preso.

const consumedTaps = new WeakSet<Event>();

/** Este `pointerup` já virou um toque de alguém (a parede). */
export function consumeTap(e: Event): void {
  consumedTaps.add(e);
}

export function isTapConsumed(e: Event): boolean {
  return consumedTaps.has(e);
}
