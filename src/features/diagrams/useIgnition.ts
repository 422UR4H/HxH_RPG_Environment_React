import { useLayoutEffect, useRef, type RefObject } from "react";
import type { DiagramColor } from "./diagramColor";
import type { DiagramGeometry } from "./geometry";
import { createIgnition } from "./ignition";

interface Ignition {
  resize(width: number, height: number): void;
  visibility(visible: boolean): void;
}

// O canvas existe só entre o primeiro quadro visível e o fim do brilho.
// Os observadores do GlowDiagram já distinguem rolagem de display: none.
export function useIgnition(
  rootRef: RefObject<HTMLDivElement | null>,
  geometry: DiagramGeometry,
  color: DiagramColor,
  enabled: boolean,
  onContact: () => void,
) {
  const ignition = useRef<Ignition | null>(null);
  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root || !enabled || typeof ResizeObserver === "undefined" || !HTMLCanvasElement.prototype.animate) return;
    let visible = typeof IntersectionObserver === "undefined";
    let width = 0;
    let height = 0;
    let frame = 0;
    let elapsed = 0;
    let previous: number | undefined;
    let canvas: HTMLCanvasElement | undefined;
    let drawing: ReturnType<typeof createIgnition>;
    let fade: Animation | undefined;
    let complete = false;

    function release() {
      cancelAnimationFrame(frame);
      frame = 0;
      if (fade) {
        fade.onfinish = null;
        fade.cancel();
      }
      fade = undefined;
      drawing = undefined;
      canvas?.remove();
      canvas = undefined;
    }

    const reset = () => {
      release();
      elapsed = 0;
      previous = undefined;
      complete = false;
      root.setAttribute("data-igniting", "");
    };

    const finish = () => {
      complete = true;
      root.removeAttribute("data-igniting");
      onContact();
      drawing = undefined;
      if (!canvas) return;
      // O quadro de contato já é o pico. O compositor dissipa a luz sobre
      // o desenho definitivo, sem redesenhar o traço durante a transição.
      // A soma de duas luzes vermelhas em screen clareia também o azul.
      canvas.style.mixBlendMode = color === "physical" ? "normal" : "screen";
      fade = canvas.animate([{ opacity: 1 }, { opacity: 0 }], {
        duration: 1470, easing: "cubic-bezier(.35,0,.26,1)", fill: "both",
      });
      fade.onfinish = release;
    };

    const draw = (now: number) => {
      frame = 0;
      try {
        if (!canvas) {
          canvas = document.createElement("canvas");
          drawing = createIgnition(canvas, geometry, color);
          if (!drawing) {
            release();
            finish();
            return;
          }
          root.append(canvas);
        }
        // Mudar a resolução apaga o quadro. Só o faça quando já vamos repintá-lo.
        if (canvas.width !== width) canvas.width = width;
        if (canvas.height !== height) canvas.height = height;
        // Todos os diagramas recebem o mesmo relógio do navegador. Ao
        // retomar a rolagem, o primeiro quadro não soma o tempo oculto.
        elapsed += now - (previous ?? now);
        previous = now;
        if (drawing?.draw(elapsed)) finish();
        else frame = requestAnimationFrame(draw);
      } catch {
        // Falta de contexto 2D ou memória nunca deixa a ficha sem desenho.
        release();
        finish();
      }
    };

    const schedule = () => {
      if (visible && width && height && !complete && !frame) frame = requestAnimationFrame(draw);
    };

    root.setAttribute("data-traced", "");
    reset();
    ignition.current = {
      resize(w, h) {
        // Limitar a área de trabalho também em telas de alta densidade.
        const scale = Math.min(window.devicePixelRatio || 1, 2.5, 1480 / Math.max(1, w, h));
        width = Math.round(w * scale);
        height = Math.round(h * scale);
        if (!width || !height) reset();
        else schedule();
      },
      visibility(inView) {
        visible = inView;
        if (visible) {
          fade?.play();
          schedule();
        } else {
          previous = undefined;
          cancelAnimationFrame(frame);
          frame = 0;
          fade?.pause();
        }
      },
    };

    return () => {
      ignition.current = null;
      release();
      root.removeAttribute("data-igniting");
      root.removeAttribute("data-traced");
    };
  }, [rootRef, geometry, color, enabled, onContact]);
  return ignition;
}
