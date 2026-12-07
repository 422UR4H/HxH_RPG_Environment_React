import { memo, useLayoutEffect, useRef } from "react";
import styled, { keyframes } from "styled-components";
import { GiSemiClosedEye } from "react-icons/gi";
import penIcon from "../../../assets/icons/pen.svg";
import { iconButtonFx, iconFxTransition } from "../../../styles/iconButtonFx";
import { alpha, colors } from "../../../styles/tokens";
import { boxShift } from "../combat/overlayLayout";
import type { StatusEffect } from "../combat/combatMessages";
import { sortStatuses, statusColor, statusIcon, statusLabel, statusNumber } from "./statusCatalog";
import { isDimmedForMaster, whoSeesLabel } from "./statusVisibility";
import type { StatusOwner } from "./statusVisibility";

export type BoxGroup = { characterId: string; name: string; effects: readonly StatusEffect[]; owner: StatusOwner };

type Props = {
  groups: BoxGroup[];
  isMaster: boolean;
  playerName: (userId: string) => string;
  /** Só o mestre: o lápis de cada linha abre a edição daquele efeito. */
  onEdit?: (characterId: string, effectId: string) => void;
  /** Só o mestre: "＋ Aplicar status" no fim da caixa, com o personagem de cima marcado. */
  onApply?: (characterId: string) => void;
};

/**
 * A caixa aberta: um grupo por personagem da casa, o de cima primeiro. No mestre (com `onEdit`/`onApply`) cada
 * linha ganha o lápis e a caixa termina num "＋ Aplicar status" só, para o personagem de cima (os outros da casa
 * se marcam no "Aplicar em").
 */
function PieceStatusBoxBase({ groups, isMaster, playerName, onEdit, onApply }: Props) {
  const visible = groups.filter((g) => g.effects.length > 0);
  const boxRef = useRef<HTMLDivElement>(null);

  // Mantém a caixa dentro da camada do mapa (mesma margem dos balões). Mede ao abrir: a caixa
  // fecha em qualquer toque no mapa, então não precisa ouvir pan/zoom. O centro vem do rect
  // (a animação de crescer escala em torno dele); a largura, de offsetWidth (sem a escala).
  useLayoutEffect(() => {
    const el = boxRef.current;
    const layer = el?.closest("[data-overlay-layer]");
    if (!el || !layer) return;
    const rect = el.getBoundingClientRect();
    const layerRect = layer.getBoundingClientRect();
    const current = parseFloat(el.style.getPropertyValue("--shift")) || 0;
    const width = el.offsetWidth;
    const left = rect.left + rect.width / 2 - width / 2 - current;
    const shift = boxShift(left, width, layerRect.left, layerRect.width);
    el.style.setProperty("--shift", `${shift}px`);
    el.style.maxWidth = `${layerRect.width - 8}px`;
  }, [groups]);

  return (
    <Box ref={boxRef} role="group" aria-label="Status">
      {visible.map((g) => (
        <Group key={g.characterId}>
          {visible.length > 1 && <GroupName>{g.name}</GroupName>}
          {sortStatuses([...g.effects]).map((e) => {
            const Icon = statusIcon(e);
            const color = statusColor(e);
            const number = statusNumber(e);
            const dimmed = isMaster && isDimmedForMaster(e);
            return (
              <Row key={e.id} $color={color} $dimmed={dimmed} $editable={!!onEdit}>
                <IconBox $color={color}><Icon aria-hidden="true" /></IconBox>
                <Text>
                  <Name>{statusLabel(e)}</Name>
                  {e.alias && <Alias>{e.alias}</Alias>}
                </Text>
                <Right>
                  {number !== undefined && <Seal $color={color}>{number}</Seal>}
                  {isMaster && (e.public === true
                    ? <Who $public>público</Who>
                    : <Who><GiSemiClosedEye aria-hidden="true" />{whoSeesLabel(e, g.owner, playerName)}</Who>)}
                </Right>
                {onEdit && (
                  <PenButton type="button" aria-label={`Editar ${statusLabel(e)}`} onClick={() => onEdit(g.characterId, e.id)}>
                    <img src={penIcon} alt="" />
                  </PenButton>
                )}
              </Row>
            );
          })}
        </Group>
      ))}
      {onApply && groups.length > 0 && (
        <AddButton type="button" onClick={() => onApply(groups[0].characterId)}>＋ Aplicar status</AddButton>
      )}
    </Box>
  );
}

export const PieceStatusBox = memo(PieceStatusBoxBase);

const grow = keyframes`
  from { opacity: 0; transform: translate(calc(-50% + var(--shift, 0px)), -50%) scale(0.3); }
  to { opacity: 1; transform: translate(calc(-50% + var(--shift, 0px)), -50%) scale(1); }
`;

// Cresce do centro da faixa (o pai) para todos os lados.
const Box = styled.div`
  position: absolute;
  top: 50%;
  left: 50%;
  z-index: 1;
  transform: translate(calc(-50% + var(--shift, 0px)), -50%);
  transform-origin: calc(50% - var(--shift, 0px)) 50%; /* cresce a partir do centro da faixa */
  display: flex;
  flex-direction: column;
  gap: 4px;
  width: max-content;
  min-width: 190px;
  max-width: calc(100vw - 16px);
  padding: 6px;
  box-sizing: border-box;
  border-radius: 12px;
  background: ${colors.surfacePanel};
  border: 1px solid ${alpha(colors.textPrimary, 0.14)};
  box-shadow: 0 6px 18px ${colors.shadowFloating};
  pointer-events: auto;
  animation: ${grow} 160ms ease-out;

  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }
`;

const Group = styled.div`
  display: flex;
  flex-direction: column;
  gap: 4px;
`;

const GroupName = styled.span`
  padding: 0 4px;
  color: ${colors.textMuted};
  font-weight: 600;
  font-size: 12px;
`;

const Row = styled.div<{ $color: string; $dimmed: boolean; $editable: boolean }>`
  display: grid;
  grid-template-columns: ${({ $editable }) => ($editable ? "26px 1fr auto 38px" : "26px 1fr auto")};
  align-items: center;
  gap: 8px;
  padding: 4px 8px 4px 4px;
  border-radius: 8px;
  background: ${({ $color }) => alpha($color, 0.12)};
  box-shadow: inset 3px 0 0 ${({ $color }) => $color};
  opacity: ${({ $dimmed }) => ($dimmed ? 0.8 : 1)};
`;

const IconBox = styled.span<{ $color: string }>`
  display: grid;
  place-items: center;
  width: 26px;
  height: 26px;
  border-radius: 6px;
  background: ${({ $color }) => alpha($color, 0.25)};

  svg {
    width: 17px;
    height: 17px;
    color: ${({ $color }) => $color};
  }
`;

const Text = styled.span`
  display: flex;
  flex-direction: column;
  min-width: 0;
`;

const Name = styled.span`
  white-space: nowrap;
  color: ${colors.textPrimary};
  font-weight: 600;
  font-size: 13px;
`;

const Alias = styled.span`
  color: ${colors.textMuted};
  font-style: italic;
  font-size: 11.5px;
`;

const Right = styled.span`
  display: flex;
  align-items: center;
  gap: 6px;
`;

const Seal = styled.b<{ $color: string }>`
  padding: 1px 7px;
  border-radius: 8px;
  border: 1px solid ${({ $color }) => $color};
  background: ${colors.overlayDark};
  color: ${colors.textPrimary};
  font-weight: 700;
  font-size: 12px;
`;

const Who = styled.span<{ $public?: boolean }>`
  display: inline-flex;
  align-items: center;
  gap: 3px;
  font-size: 11px;
  color: ${({ $public }) => ($public ? colors.statusEffectPublic : colors.textMuted)};

  svg {
    width: 12px;
    height: 12px;
  }
`;


const PEN_SHADOW = `drop-shadow(0 1px 2px ${colors.shadowFloating})`;

// O lápis do projeto maior que o quadradinho da linha, vazando para cima e para baixo sem crescer a linha.
const PenButton = styled.button`
  display: grid;
  place-items: center;
  padding: 0;
  border: none;
  background: none;
  cursor: pointer;
  ${iconButtonFx(1.15, PEN_SHADOW)}

  img {
    width: 34px;
    margin: -6px 0 -6px -2px;
    filter: ${PEN_SHADOW};
    transition: ${iconFxTransition};
  }
`;

const AddButton = styled.button`
  padding: 9px;
  border: 1px dashed ${alpha(colors.textPrimary, 0.5)};
  border-radius: 8px;
  background: none;
  color: ${alpha(colors.textPrimary, 0.87)};
  font: inherit;
  font-size: 12.5px;
  text-align: center;
  cursor: pointer;

  &:hover {
    border-color: ${colors.textPrimary};
    color: ${colors.textPrimary};
  }
`;
