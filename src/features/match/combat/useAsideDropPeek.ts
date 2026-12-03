import { useEffect, useRef } from "react";
import { MOTION_FALLBACK_MS, MOTION_OPEN_MS } from "../../../styles/motion";
import { ASIDE_DROP_TAB_ATTR } from "./AsideDropTab";

/** Quanto o ponteiro precisa parar sobre a aba (ou sobre o Histórico em outra aba) para ela agir. */
export const DROP_PEEK_DWELL_MS = 250;

type Zone = "tab" | "aside" | "other";
/** Como a aba mexeu no Histórico: abriu-o do fechado, ou só trocou a aba dele para Personagens. */
export type PeekVia = "opened" | "switched";

/** O elemento sob o ponteiro (o `target` onde o jsdom não tem `elementFromPoint`). */
function hitAt(e: PointerEvent): Element | null {
  return document.elementFromPoint?.(e.clientX, e.clientY) ?? (e.target as Element | null);
}

/** A soltura caiu sobre a aba de soltura? */
export function releasedOnDropTab(e: PointerEvent): boolean {
  return !!hitAt(e)?.closest(`[${ASIDE_DROP_TAB_ATTR}]`);
}

function zoneOf(e: PointerEvent): Zone {
  const hit = hitAt(e);
  if (hit?.closest(`[${ASIDE_DROP_TAB_ATTR}]`)) return "tab";
  if (hit?.closest("[data-aside-zone]")) return "aside";
  return "other";
}

/**
 * A aba da gaveta durante um arraste (spec §7). Enquanto `active`, parar ~250 ms sobre a aba abre o
 * Histórico (`onOpen`); parar sobre o Histórico aberto fora da lista de Personagens troca para ela
 * (`onSwitch`). Sair de cima dele de volta ao mapa desfaz o que a aba fez (`onLeave(via)`); se o
 * arraste acaba com o ponteiro fora do Histórico, também. Soltar dentro dele o deixa como está.
 *
 * Carência de abertura: ao abrir, a aba já sai (perde o atributo e o toque) e o Histórico ainda está
 * entrando de fora da tela; por `MOTION_OPEN_MS` não há nada "do Histórico" sob o dedo. Nesse tempo um
 * `pointermove` fora (tremida do dedo, o véu da gaveta) não conta como sair: sem isso o Histórico fechava e a
 * aba voltava, em vaivém. A carência acaba quando o Histórico chega sob o ponteiro ou, no máximo, em
 * `MOTION_OPEN_MS` mais uma folga (a primeira quadra da animação pode atrasar); depois vale o que está sob
 * o ponteiro, como antes.
 */
export function useAsideDropPeek(input: {
  active: boolean;
  /** O Histórico está à mostra. */
  asideOpen: boolean;
  /** A lista de Personagens está à mostra (aberto na aba Personagens). */
  listShown: boolean;
  onOpen: () => void;
  onSwitch: () => void;
  onLeave: (via: PeekVia) => void;
}): void {
  // Os valores ao vivo ficam num ref: o ouvinte da janela não pode ser reassinado a cada render.
  const live = useRef(input);
  useEffect(() => {
    live.current = input;
  });
  const { active } = input;

  useEffect(() => {
    if (!active) return;
    let zone: Zone = "other";
    let timer: number | undefined;
    let via: PeekVia | null = null;
    let grace = false;
    let graceTimer: number | undefined;
    // O que está de fato sob o ponteiro (a carência só segura o efeito, não a leitura).
    let actual: Zone = "other";
    const clear = () => window.clearTimeout(timer);
    const leave = () => {
      if (!via) return;
      const was = via;
      via = null;
      live.current.onLeave(was);
    };
    const onMove = (e: PointerEvent) => {
      const next = zoneOf(e);
      actual = next;
      if (grace) {
        if (next === "other") return;
        if (next === "aside") grace = false; // o Histórico chegou sob o ponteiro
      }
      if (next === zone) return;
      zone = next;
      clear();
      if (next === "other") {
        leave();
        return;
      }
      timer = window.setTimeout(() => {
        const { asideOpen, listShown, onOpen, onSwitch } = live.current;
        if (!asideOpen) {
          via = "opened";
          grace = true;
          // Limpa o da abertura anterior: ele venceria no meio desta carência e a encerraria antes da hora.
          window.clearTimeout(graceTimer);
          graceTimer = window.setTimeout(() => (grace = false), MOTION_OPEN_MS + 2 * MOTION_FALLBACK_MS);
          onOpen();
        } else if (!listShown) {
          via ??= "switched";
          onSwitch();
        }
      }, DROP_PEEK_DWELL_MS);
    };
    window.addEventListener("pointermove", onMove);
    return () => {
      window.removeEventListener("pointermove", onMove);
      clear();
      window.clearTimeout(graceTimer);
      // O arraste acabou (ou foi cancelado) com o ponteiro fora do Histórico: devolve como estava.
      if (actual === "other") leave();
    };
  }, [active]);
}
