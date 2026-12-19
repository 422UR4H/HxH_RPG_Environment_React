import { useEffect, useLayoutEffect, useState } from "react";
import type { CSSProperties, RefObject } from "react";
import { createPortal } from "react-dom";
import styled, { css } from "styled-components";
import { useLatestCallback } from "../../../hooks/useLatestCallback";
import { colors } from "../../../styles/tokens";
import type { StatusEffect } from "../combat/combatMessages";
import { placeBalloon } from "./balloonPlacement";
import type { BalloonBox, BalloonPlacement } from "./balloonPlacement";
import { lockReason } from "./playerStatus";
import { StageNoticeBox } from "./StageNotice";

/** Abaixo da gaveta do Histórico (60) e acima da navegação e dos véus (55): o balão aparece por cima do item. */
const BALLOON_Z_INDEX = 58;

/**
 * O balão do motivo (R10): o aviso forte do cadeado, que abre ao tocar no "Ação" bloqueado ou no mapa em
 * vez do painel. Fecha no X, tocando fora ou no Escape; tocar no item é da página (ela alterna). O fechamento
 * por toque fora avisa por `onDismissOutside` (quando dado): a página engole o resto daquele gesto.
 * Vai num portal no `body`, medido a partir do item: o palco corta (`overflow`) e o item mora na navegação,
 * fora dele.
 */
export default function ActionLockBalloon({
  anchorRef,
  effect,
  placement,
  onClose,
  onDismissOutside,
}: {
  anchorRef: RefObject<HTMLElement | null>;
  /** O efeito que trava a ação (o primeiro de `actionBlock().locked`). */
  effect: StatusEffect;
  placement: BalloonPlacement;
  onClose: () => void;
  /** Fechou por `pointerdown` fora (no lugar de `onClose`); X e Escape seguem `onClose`. */
  onDismissOutside?: () => void;
}) {
  const [wrap, setWrap] = useState<HTMLDivElement | null>(null);
  const [box, setBox] = useState<BalloonBox | null>(null);
  // Altura do balão, medida depois de pintado: ao lado, ele não pode subir por cima da barra da página.
  const [height, setHeight] = useState(0);
  const close = useLatestCallback(onClose);
  const dismissOutside = useLatestCallback(() => (onDismissOutside ?? onClose)());

  const measure = useLatestCallback(() => {
    const item = anchorRef.current?.getBoundingClientRect();
    setBox(item ? placeBalloon(item, placement, window.innerWidth, window.innerHeight, height) : null);
  });
  useLayoutEffect(() => {
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [measure, placement, height]);
  useLayoutEffect(() => {
    if (wrap) setHeight(wrap.offsetHeight);
  }, [wrap, box]);

  useEffect(() => {
    const onDown = (e: PointerEvent) => {
      const target = e.target;
      if (!(target instanceof Node)) return;
      // Tocar no item alterna (a página); tocar no balão é dele.
      if (wrap?.contains(target) || anchorRef.current?.contains(target)) return;
      dismissOutside();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [wrap, anchorRef, close, dismissOutside]);

  if (!box) return null;
  return createPortal(
    <Wrap
      ref={setWrap}
      data-testid="lock-balloon"
      $placement={placement}
      style={{ left: box.left, width: box.width, bottom: box.bottom, top: box.top, "--arrow": box.arrow === undefined ? undefined : `${box.arrow}px` } as CSSProperties}
    >
      <StageNoticeBox parts={lockReason(effect)} tone={colors.feedbackDanger} strong effects={[effect]} onClose={close} />
      <Arrow aria-hidden $placement={placement} />
    </Wrap>,
    document.body,
  );
}

const Wrap = styled.div<{ $placement: BalloonPlacement }>`
  position: fixed;
  z-index: ${BALLOON_Z_INDEX};
  ${({ $placement }) => $placement === "beside" && "transform: translateY(-50%);"}
`;

/*
 * A seta: um quadrado girado, com a borda vermelha só nos dois lados que ficam para fora (a do fundo da
 * caixa). Vem depois da caixa no DOM: cobre o pedaço da borda dela por onde nasce.
 */
const Arrow = styled.span<{ $placement: BalloonPlacement }>`
  position: absolute;
  width: 14px;
  height: 14px;
  background: ${colors.surfaceSidebar};
  border: 0 solid ${colors.feedbackDanger};
  pointer-events: none;

  ${({ $placement }) =>
    $placement === "above"
      ? css`
          bottom: -8px;
          left: var(--arrow);
          transform: translateX(-50%) rotate(45deg);
          border-right-width: 2px;
          border-bottom-width: 2px;
        `
      : css`
          left: -8px;
          top: var(--arrow, 50%);
          transform: translateY(-50%) rotate(45deg);
          border-left-width: 2px;
          border-bottom-width: 2px;
        `}
`;
