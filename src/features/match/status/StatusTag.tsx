import { memo } from "react";
import styled from "styled-components";
import { alpha, colors } from "../../../styles/tokens";
import type { StatusEffect } from "../combat/combatMessages";
import { statusColor, statusIcon, statusLabel, statusNumber } from "./statusCatalog";

const Tag = styled.span<{ $color: string; $dimmed: boolean }>`
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 3px 8px 3px 4px;
  border-radius: 7px;
  font-size: 12px;
  background: ${({ $color }) => alpha($color, 0.15)};
  box-shadow: inset 3px 0 0 ${({ $color }) => $color};
  opacity: ${({ $dimmed }) => ($dimmed ? 0.5 : 1)};

  svg {
    flex: none;
    width: 15px;
    height: 15px;
    margin-left: 3px;
    color: ${({ $color }) => $color};
  }

  i {
    color: ${colors.textMuted};
  }
`;

/** Etiqueta "forma B": ícone na cor da família, nome, número em negrito e " · apelido" em itálico. Só leitura. */
function StatusTag({ effect, dimmed = false }: { effect: StatusEffect; dimmed?: boolean }) {
  const Icon = statusIcon(effect);
  const number = statusNumber(effect);
  return (
    <Tag role="listitem" $color={statusColor(effect)} $dimmed={dimmed}>
      <Icon aria-hidden="true" />
      {statusLabel(effect)}
      {number !== undefined && <b>{number}</b>}
      {effect.alias && <i>{`· ${effect.alias}`}</i>}
    </Tag>
  );
}

export default memo(StatusTag);
