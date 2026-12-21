import { memo } from "react";
import styled from "styled-components";
import { colors } from "../../../styles/tokens";
import { vitalBarsLayout } from "./vitalBarsLayout";
import type { Vitals } from "../combat/useFocusVitals";

type Bar = { current: number; max: number };

const fill = (b: Bar) => (b.max > 0 ? Math.min(1, Math.max(0, b.current / b.max)) : 0);

type Props = {
  vitals: Vitals;
  radius: number;
  label: string;
  expanded: boolean;
  onToggle: () => void;
};

/** Todas as barras são um único alvo de toque. Só as barras que existem; nenhuma = nada. */
function PieceVitalBarsBase({ vitals, radius, label, expanded, onToggle }: Props) {
  if (!vitals.hp && !vitals.sp && !vitals.aura) return null;
  const l = vitalBarsLayout(radius);
  const trackStyle = { height: l.thickness, borderRadius: l.radius };
  return (
    <Bars type="button" aria-label={`Barras de ${label}`} aria-expanded={expanded}
      onClick={onToggle} style={{ width: l.width, gap: l.gap }}>
      {vitals.hp && <Track style={trackStyle}><Fill data-testid="fill-hp" $color={colors.vitalHp} style={{ width: `${fill(vitals.hp) * 100}%` }} /></Track>}
      {vitals.sp && <Track style={trackStyle}><Fill data-testid="fill-sp" $color={colors.vitalSp} style={{ width: `${fill(vitals.sp) * 100}%` }} /></Track>}
      {vitals.aura && <Track style={trackStyle}><Fill data-testid="fill-aura" $color={colors.vitalAura} style={{ width: `${fill(vitals.aura) * 100}%` }} /></Track>}
    </Bars>
  );
}

export const PieceVitalBars = memo(PieceVitalBarsBase);

const Bars = styled.button`
  display: flex;
  flex-direction: column;
  cursor: pointer;
  pointer-events: auto;
  background: none;
  border: none;
  padding: 6px 0 1px;
  margin: -6px 0 -1px;
  &:hover { filter: brightness(1.22); }
`;

const Track = styled.span`
  background: ${colors.surfaceBar};
  box-shadow: 0 0 0 1px ${colors.shadowStrong};
  overflow: hidden;
`;

const Fill = styled.span<{ $color: string }>`
  display: block;
  height: 100%;
  background: ${({ $color }) => $color};
  transition: width 320ms ease-out;
  @media (prefers-reduced-motion: reduce) { transition: none; }
`;
