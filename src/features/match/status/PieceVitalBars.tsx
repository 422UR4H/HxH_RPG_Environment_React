import { memo } from "react";
import styled from "styled-components";
import { colors } from "../../../styles/tokens";
import type { Vitals } from "../combat/useFocusVitals";

type Bar = { current: number; max: number };

const fill = (b: Bar) => (b.max > 0 ? Math.min(1, Math.max(0, b.current / b.max)) : 0);

/**
 * Medidas das barras a partir do raio da casa na tela. A peça desenhada tem 0,9 do
 * inradius (diâmetro 1,8 × raio); a barra mede 0,8 da casa e engrossa com a peça.
 */
export function vitalBarsLayout(radius: number) {
  const pieceD = 1.8 * radius;
  const thickness = Math.max(5, Math.round(0.1 * pieceD));
  const gap = Math.max(2, Math.round(0.4 * Math.max(5, Math.round(0.08 * pieceD))));
  return { width: 1.6 * radius, thickness, gap, radius: Math.max(3, Math.round(thickness * 0.6)) };
}

/** Vida e Stamina da peça, proporcionais à casa. Só as barras que existem; nenhuma = nada. */
function PieceVitalBarsBase({ vitals, radius }: { vitals: Vitals; radius: number }) {
  if (!vitals.hp && !vitals.sp) return null;
  const l = vitalBarsLayout(radius);
  const trackStyle = { height: l.thickness, borderRadius: l.radius };
  return (
    <Bars style={{ width: l.width, gap: l.gap }}>
      {vitals.hp && <Track style={trackStyle}><Fill data-testid="fill-hp" $color={colors.vitalHp} style={{ width: `${fill(vitals.hp) * 100}%` }} /></Track>}
      {vitals.sp && <Track style={trackStyle}><Fill data-testid="fill-sp" $color={colors.vitalSp} style={{ width: `${fill(vitals.sp) * 100}%` }} /></Track>}
    </Bars>
  );
}

export const PieceVitalBars = memo(PieceVitalBarsBase);

const Bars = styled.div`
  display: flex;
  flex-direction: column;
`;

const Track = styled.div`
  background: ${colors.surfaceBar};
  box-shadow: 0 0 0 1px ${colors.shadowStrong};
  overflow: hidden;
`;

const Fill = styled.div<{ $color: string }>`
  height: 100%;
  background: ${({ $color }) => $color};
`;
