import { memo } from "react";
import styled from "styled-components";
import { GiDeathSkull } from "react-icons/gi";
import { alpha, colors, fonts } from "../../../styles/tokens";
import type { StatusEffect } from "../combat/combatMessages";
import { isDead, sortStatuses, statusColor, statusIcon, statusLabel, statusNumber } from "./statusCatalog";
import { statusStripLayout } from "./statusStripLayout";
import { isDimmedForMaster } from "./statusVisibility";

/** Tamanho mínimo do chip na tela, em px; de perto ele cresce (ver `statusStripLayout`). */
export const STRIP_ICON_SIZE = 20;
export const STRIP_MAX_ICONS = 4;

type Props = {
  effects: readonly StatusEffect[];
  /** Status das outras peças da casa; entra no "+N". */
  extraCount: number;
  /** Mapa afastado: a faixa vira uma bolinha com o total. */
  compact: boolean;
  isMaster: boolean;
  /** Nome do personagem, para o rótulo de acessibilidade. */
  label: string;
  /** Inradius da casa na tela; a faixa cresce com a peça. */
  radius: number;
  expanded: boolean;
  onToggle: () => void;
};

/** Quantos ícones aparecem e quanto vai no "+N" (`more` = 0 → sem chip). */
function layout(n: number, x: number): { shown: number; more: number } {
  if (x === 0) return n <= STRIP_MAX_ICONS ? { shown: n, more: 0 } : { shown: STRIP_MAX_ICONS - 1, more: n - (STRIP_MAX_ICONS - 1) };
  if (n <= STRIP_MAX_ICONS - 1) return { shown: n, more: x };
  return { shown: STRIP_MAX_ICONS - 1, more: n - (STRIP_MAX_ICONS - 1) + x };
}

/** A faixa fechada: ícones pequenos sobre a peça. Só leitura; tocar abre a caixa. */
function PieceStatusStripBase({ effects, extraCount, compact, isMaster, label, radius, expanded, onToggle }: Props) {
  const { scale } = statusStripLayout(radius);
  const dead = isDead(effects);
  const sorted = dead ? [] : sortStatuses([...effects]);
  const { shown, more } = layout(sorted.length, extraCount);
  const moreName = extraCount > 0 ? `mais ${extraCount}` : null;
  const names = dead ? ["Morto", ...(moreName ? [moreName] : [])].join(", ") : [...sorted.map(statusLabel), ...(moreName ? [moreName] : [])].join(", ");

  let content;
  if (dead) {
    content = (
      <>
        <Chip $color={colors.statusEffectDead}><GiDeathSkull aria-hidden="true" /></Chip>
        {extraCount > 0 && <More>{`+${extraCount}`}</More>}
      </>
    );
  } else if (compact) {
    content = <Dot>{effects.length + extraCount}</Dot>;
  } else {
    content = (
      <>
        {sorted.slice(0, shown).map((e) => {
          const Icon = statusIcon(e);
          const color = statusColor(e);
          const number = statusNumber(e);
          return (
            <Chip key={e.id} $color={color} $dimmed={isMaster && isDimmedForMaster(e)}>
              <Icon aria-hidden="true" />
              {number !== undefined && <Seal $color={color}>{number}</Seal>}
            </Chip>
          );
        })}
        {more > 0 && <More>{`+${more}`}</More>}
      </>
    );
  }

  return (
    <Strip type="button" aria-expanded={expanded} aria-label={`Status de ${label}: ${names}`}
      style={{ "--s": scale } as React.CSSProperties}
      $compact={compact && !dead} $hidden={expanded} onClick={onToggle}>
      {content}
    </Strip>
  );
}

export const PieceStatusStrip = memo(PieceStatusStripBase);

const Strip = styled.button<{ $compact: boolean; $hidden: boolean }>`
  display: flex;
  gap: calc(3px * var(--s));
  box-sizing: border-box;
  padding: ${({ $compact }) => ($compact ? 0 : "calc(3px * var(--s))")};
  border-radius: ${({ $compact }) => ($compact ? "50%" : "calc(9px * var(--s))")};
  background: ${colors.surfacePanel};
  border: 1px solid ${alpha(colors.textPrimary, 0.14)};
  box-shadow: 0 1px 4px ${colors.shadowStrong};
  color: ${colors.textPrimary};
  font-family: ${fonts.sans};
  cursor: pointer;
  visibility: ${({ $hidden }) => ($hidden ? "hidden" : "visible")};
`;

const Chip = styled.span<{ $color: string; $dimmed?: boolean }>`
  position: relative;
  display: grid;
  place-items: center;
  width: calc(${STRIP_ICON_SIZE}px * var(--s));
  height: calc(${STRIP_ICON_SIZE}px * var(--s));
  border-radius: calc(6px * var(--s));
  background: ${({ $color }) => alpha($color, 0.22)};
  opacity: ${({ $dimmed }) => ($dimmed ? 0.45 : 1)};

  svg {
    width: calc(15px * var(--s));
    height: calc(15px * var(--s));
    color: ${({ $color }) => $color};
  }
`;

const Seal = styled.b<{ $color: string }>`
  position: absolute;
  right: calc(-5px * var(--s));
  bottom: calc(-6px * var(--s));
  min-width: calc(13px * var(--s));
  padding: 0 calc(2px * var(--s));
  box-sizing: border-box;
  border-radius: calc(7px * var(--s));
  border: 1px solid ${({ $color }) => $color};
  background: ${colors.overlayDark};
  color: ${colors.textPrimary};
  font-family: ${fonts.sans};
  font-weight: 700;
  font-size: calc(9px * var(--s));
  line-height: calc(12px * var(--s));
  text-align: center;
`;

const More = styled.span`
  display: grid;
  place-items: center;
  width: calc(${STRIP_ICON_SIZE}px * var(--s));
  height: calc(${STRIP_ICON_SIZE}px * var(--s));
  border-radius: calc(6px * var(--s));
  background: ${alpha(colors.textPrimary, 0.12)};
  color: ${colors.textPrimary};
  font-weight: 700;
  font-size: calc(11px * var(--s));
`;

const Dot = styled.span`
  display: grid;
  place-items: center;
  /* a bolinha inteira (com a borda do botão) mede 20 px */
  width: calc(${STRIP_ICON_SIZE - 2}px * var(--s));
  height: calc(${STRIP_ICON_SIZE - 2}px * var(--s));
  color: ${colors.textPrimary};
  font-weight: 700;
  font-size: calc(11px * var(--s));
`;
