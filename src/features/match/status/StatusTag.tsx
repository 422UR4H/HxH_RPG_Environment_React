import { touchArea } from "../../../styles/touchArea";
import { memo } from "react";
import styled from "styled-components";
import { alpha, colors } from "../../../styles/tokens";
import type { StatusEffect } from "../combat/combatMessages";
import { statusColor, statusDetail, statusIcon, statusLabel, statusNumber } from "./statusCatalog";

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

// A mesma etiqueta, tocável (o mestre na lista de Personagens): sem cara de botão.
const TagButton = styled(Tag).attrs({ as: "button", type: "button" })`
  ${touchArea}
  border: none;
  color: inherit;
  font: inherit;
  font-size: 12px;
  cursor: pointer;

  &:hover {
    filter: brightness(1.15);
  }
`;

/**
 * Etiqueta "forma B": ícone na cor da família, nome, número em negrito e " · apelido" em itálico. Com `onSelect`
 * (só o mestre) vira um botão; o toque não sobe para o card (que abriria a ficha).
 */
function StatusTag({ effect, dimmed = false, onSelect }: {
  effect: StatusEffect;
  dimmed?: boolean;
  onSelect?: (effectId: string) => void;
}) {
  const Icon = statusIcon(effect);
  const detail = statusDetail(effect);
  const number = statusNumber(effect);
  const content = (
    <>
      <Icon aria-hidden="true" />
      {statusLabel(effect)}
      {number !== undefined && <b>{number}</b>}
      {detail && <span>{detail}</span>}
      {effect.alias && <i>{`· ${effect.alias}`}</i>}
    </>
  );
  if (!onSelect) {
    return <Tag role="listitem" title={effect.onlyYou ? "Só você e o mestre" : undefined} $color={statusColor(effect)} $dimmed={dimmed}>{content}</Tag>;
  }
  return (
    <span role="listitem">
      <TagButton
        $color={statusColor(effect)}
        $dimmed={dimmed}
        onClick={(ev) => {
          ev.stopPropagation();
          onSelect(effect.id);
        }}
      >
        {content}
      </TagButton>
    </span>
  );
}

export default memo(StatusTag);
