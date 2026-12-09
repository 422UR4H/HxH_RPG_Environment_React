import styled, { css } from "styled-components";
import questionMark from "../../../../assets/icons/questionmark-sm.svg";
import Tooltip from "../../../../components/ions/Tooltip";
import { iconButtonFx, iconFxTransition } from "../../../../styles/iconButtonFx";
import { alpha, colors } from "../../../../styles/tokens";

/** Bloco de um campo: rótulo em cima, conteúdo embaixo (o espaço entre grupos é maior que o entre rótulo e conteúdo). */
export const Field = styled.div`
  display: flex;
  flex-direction: column;
`;

export const FieldLabel = styled.div`
  display: flex;
  align-items: center;
  gap: 6px;
  min-height: 18px;
  margin-bottom: 8px;
  font-size: 10.5px;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: ${colors.textMuted};
`;

/** O "?" do designer (o do BlockableButton), grande e vazando acima e abaixo da linha do rótulo. */
const HELP_SIZE = 28;
/** Altura da linha do rótulo (FieldLabel): o "?" não pode aumentá-la. */
const LABEL_ROW = 18;

const HelpAnchor = styled.span`
  display: flex;
  flex: none;
  /* A margem negativa tira do cálculo da linha o que o "?" passa dos 18 px: ele vaza sobre o respiro vizinho. */
  margin: -${(HELP_SIZE - LABEL_ROW) / 2}px 0;
`;

const HelpButton = styled.button.attrs({ type: "button" })`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: ${HELP_SIZE}px;
  height: ${HELP_SIZE}px;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: transparent;
  cursor: help;

  img {
    display: block;
    width: 100%;
    height: 100%;
    transition: ${iconFxTransition};
  }
  ${iconButtonFx(1.15)}
  &:focus-visible {
    outline: 2px solid ${colors.actionHighlight};
    outline-offset: 1px;
  }
`;

/** Ajuda de um campo: "?" ao lado do rótulo; a frase abre no Tooltip (mouse, foco e toque). Vai dentro de `FieldLabel`. */
export function FieldHelp({ label, text }: { label: string; text: string }) {
  return (
    <HelpAnchor>
      <Tooltip label={text}>
        <HelpButton aria-label={label}>
          <img src={questionMark} alt="" />
        </HelpButton>
      </Tooltip>
    </HelpAnchor>
  );
}

export const OptionalNote = styled.span`
  font-weight: 400;
  letter-spacing: 0;
  text-transform: none;
  color: ${colors.textPlaceholderStrong};
`;

export const HelpLine = styled.p`
  margin: 5px 0 0;
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px;
  font-size: 11.5px;
  font-style: italic;
  color: ${colors.textPlaceholderStrong};
`;

const selectedFill = css`
  background: ${colors.brandAccent};
  border-color: ${colors.actionConfirm};
  color: ${colors.textPrimary};
  font-weight: 700;
`;

/** Botão alternável (liga/desliga): verde quando ligado. */
export const ToggleButton = styled.button.attrs({ type: "button" })<{ $on: boolean }>`
  display: flex;
  align-items: center;
  justify-content: center;
  text-align: center;
  box-sizing: border-box;
  min-height: 34px;
  padding: 2px 6px;
  border: 1px solid ${colors.borderInput};
  border-radius: 8px;
  background: transparent;
  color: ${colors.textMuted};
  font-size: 12px;
  cursor: pointer;
  ${({ $on }) => $on && selectedFill}
`;

export const ToggleRow = styled.div<{ $columns: number }>`
  display: grid;
  grid-template-columns: repeat(${({ $columns }) => $columns}, 1fr);
  gap: 6px;
`;

/** Segmentado: texto centrado nos dois sentidos; 34 px de altura (32–34 pedido pelo PD). */
const SegmentedBox = styled.div<{ $columns: number }>`
  display: grid;
  grid-template-columns: repeat(${({ $columns }) => $columns}, 1fr);
  border: 1px solid ${colors.borderInput};
  border-radius: 8px;
  overflow: hidden;
`;

const SegmentedOption = styled.button.attrs({ type: "button" })<{ $on: boolean }>`
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  min-height: 34px;
  padding: 2px 4px;
  border: 0;
  border-right: 1px solid ${colors.borderInput};
  background: transparent;
  color: ${colors.textMuted};
  font-size: 11.5px;
  line-height: 1.15;
  cursor: pointer;

  &:last-child { border-right: 0; }
  ${({ $on }) => $on && css`background: ${colors.brandAccent}; color: ${colors.textPrimary}; font-weight: 700;`}
`;

export const SegmentedNote = styled.small`
  margin-top: 2px;
  font-size: 9.5px;
  font-weight: 400;
  color: ${alpha(colors.textPrimary, 0.67)};
`;

export type SegmentedItem<T extends string> = { value: T; label: string; note?: string };

export function Segmented<T extends string>({ items, value, onChange, ariaLabel }: {
  items: readonly SegmentedItem<T>[];
  value: T;
  onChange: (value: T) => void;
  ariaLabel: string;
}) {
  return (
    <SegmentedBox role="radiogroup" aria-label={ariaLabel} $columns={items.length}>
      {items.map((it) => (
        <SegmentedOption
          key={it.value}
          role="radio"
          aria-checked={it.value === value}
          $on={it.value === value}
          onClick={() => onChange(it.value)}
        >
          {it.label}
          {it.note && <SegmentedNote>{it.note}</SegmentedNote>}
        </SegmentedOption>
      ))}
    </SegmentedBox>
  );
}

const StepperBox = styled.div`
  display: flex;
  align-items: center;
  /* Segue a largura do contêiner (sem "degrau" no bloco); quem compõe lado a lado decide a largura. */
  width: 100%;
  box-sizing: border-box;
  border: 1px solid ${colors.borderInput};
  border-radius: 8px;
  overflow: hidden;
`;

const StepButton = styled.button.attrs({ type: "button" })`
  flex: none;
  width: 42px;
  height: 34px;
  border: 0;
  background: ${colors.surfaceInput};
  color: ${colors.textPrimary};
  font-size: 18px;
  cursor: pointer;

  &:disabled { opacity: 0.4; cursor: default; }
`;

const StepValue = styled.output<{ $none: boolean }>`
  flex: 1;
  text-align: center;
  font-size: 15px;
  font-weight: ${({ $none }) => ($none ? 400 : 700)};
  color: ${({ $none }) => ($none ? colors.textPlaceholderStrong : colors.textPrimary)};
`;

/** − valor ＋. `value` undefined mostra "—" (intensidade não definida). */
export function NumberStepper({ value, onDecrement, onIncrement, decrementDisabled, ariaLabel }: {
  value: number | undefined;
  onDecrement: () => void;
  onIncrement: () => void;
  decrementDisabled?: boolean;
  ariaLabel: string;
}) {
  return (
    <StepperBox role="group" aria-label={ariaLabel}>
      <StepButton aria-label="Diminuir" disabled={decrementDisabled} onClick={onDecrement}>−</StepButton>
      <StepValue $none={value === undefined}>{value === undefined ? "—" : value}</StepValue>
      <StepButton aria-label="Aumentar" onClick={onIncrement}>＋</StepButton>
    </StepperBox>
  );
}
