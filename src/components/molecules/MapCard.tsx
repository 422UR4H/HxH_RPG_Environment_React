import { useId, useState } from "react";
import styled, { css } from "styled-components";
import type { TacticalMap } from "../../types/tacticalMap";
import { colors } from "../../styles/tokens";
import { cardSurface } from "../../styles/card";
import { gridLocalBounds } from "../../features/tactical-map/utils/coords";

interface MapCardProps {
  map: TacticalMap;
  onClick: () => void;
  tag?: string;
  selected?: boolean;
  current?: boolean;
}

export default function MapCard({ map, onClick, tag, selected, current }: MapCardProps) {
  return (
    <Card type="button" $choice={!!tag} onClick={onClick} disabled={current} aria-pressed={selected}>
      <Thumbnail aria-hidden="true">
        <Preview key={map.bg?.url} map={map} />
      </Thumbnail>
      <MapName>{map.name}</MapName>
      {tag ? <Tag>{tag}</Tag> : map.description && (
        <MapDescription>{map.description}</MapDescription>
      )}
    </Card>
  );
}

// The campaign background is enough for a catalog photo. With no usable
// image, sketch the grid and walls in local coordinates. Never draw pieces.
function Preview({ map }: { map: TacticalMap }) {
  const [failed, setFailed] = useState(false);
  const pattern = useId();
  if (map.bg?.url && !failed) {
    return <img src={map.bg.url} alt="" loading="lazy" decoding="async" onError={() => setFailed(true)} />;
  }
  if (!map.grid) return null;
  const { minX, minY, maxX, maxY } = gridLocalBounds(map.grid);
  const unit = map.grid.cellSize;
  const hex = map.grid.kind === "hex";
  const w = hex ? Math.sqrt(3) * unit : unit;
  const h = hex ? 3 * unit : unit;
  return (
    <svg viewBox={`${minX} ${minY} ${maxX - minX} ${maxY - minY}`} preserveAspectRatio="xMidYMid slice">
      <defs>
        <pattern id={pattern} patternUnits="userSpaceOnUse" width={w} height={h}>
          <path fill="none" stroke={colors.borderDivider} strokeWidth={unit / 20} d={hex
            ? `M0 ${unit} L${w / 2} ${unit / 2} V0 M${w / 2} ${unit / 2} L${w} ${unit}
               V${2 * unit} L${w / 2} ${2.5 * unit} V${h} M${w / 2} ${2.5 * unit} L0 ${2 * unit} V${unit}`
            : `M0 ${h} V0 H${w}`} />
        </pattern>
      </defs>
      <rect x={minX} y={minY} width={maxX - minX} height={maxY - minY} fill={`url(#${pattern})`} />
      <path fill="none" stroke={colors.textMuted} strokeWidth={unit / 7}
        d={map.walls?.map(({ p1, p2 }) => `M${p1} L${p2}`).join(" ")} />
    </svg>
  );
}

export const MapsGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(245px, 100%), 1fr));
  gap: 16px;
  align-items: start;
`;

const Thumbnail = styled.span`
  display: block;
  width: calc(100% + 40px);
  margin: -20px -20px 6px;
  height: 155px;
  background: ${colors.surfaceDeep};
  img, svg { display: block; width: 100%; height: 100%; object-fit: cover; }
`;

const Tag = styled.span`
  font-size: 13px;
  color: ${colors.textMuted};
  margin-top: auto;
`;

const MapName = styled.h3`
  font-size: 18px;
  font-weight: 700;
  color: ${colors.textPrimary};
  margin: 0;
`;

const Card = styled.button<{ $choice: boolean }>`
  ${cardSurface}
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 20px 20px 12px;
  cursor: pointer;
  text-align: left;
  width: 100%;
  min-width: 0;
  line-height: 1.25;
  overflow: hidden;
  overflow-wrap: anywhere;

  ${({ $choice }) => $choice && css`
    padding: 12px;
    gap: 7px;
    ${Thumbnail} {
      width: calc(100% + 24px);
      margin: -12px -12px 5px;
      height: clamp(86px, 15vh, 152px);
    }
    &[aria-pressed="true"] {
      border-color: ${colors.actionHighlight};
      ${Tag} { color: ${colors.actionHighlight}; }
    }
    &:disabled { cursor: default; filter: saturate(.45); pointer-events: none; }
    @media (max-width: 715px) {
      ${Thumbnail} { height: 105px; }
    }
    @media (max-width: 650px) {
      gap: 5px;
      ${MapName} { font-size: 16px; }
      ${Thumbnail} { height: 96px; }
    }
    @media (max-width: 440px) {
      display: grid;
      grid-template-columns: minmax(0, 1fr) auto;
      align-items: center;
      ${Thumbnail} { height: 108px; grid-column: 1 / -1; }
      ${Tag} { margin: auto 0; }
    }
    @media (max-height: 510px) {
      gap: 4px;
      ${Thumbnail} { height: 56px; }
      ${MapName} { font-size: 15px; }
    }
  `}
`;

const MapDescription = styled.p`
  font-size: 14px;
  color: ${colors.textMuted};
  margin: 0;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
`;
