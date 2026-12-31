import { touchArea } from "../../../../styles/touchArea";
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

/**
 * O "?" do designer (o do BlockableButton), vazando um pouco acima e abaixo da linha do rótulo. 22 px: o rótulo é
 * caixa alta de 10,5 px; o "?" lê como ícone do tamanho dele mais respiro, sem virar o maior da linha.
 * O desenho do SVG já é concêntrico com o viewBox (contorno medido: deslocamento de 0,3 unidade em 268 na
 * horizontal, 0 na vertical), então centralizar a caixa do botão na linha centraliza o "?": sem correção.
 */
const HELP_SIZE = 22;
/** Altura da linha do rótulo (FieldLabel): o "?" não pode aumentá-la. */
const LABEL_ROW = 18;
/** Medido no navegador a 1280 px: o centro do círculo ficava 3 px abaixo do centro das maiúsculas do rótulo. */
const HELP_LIFT = 3;

const HelpAnchor = styled.span`
  display: flex;
  flex: none;
  /* A margem negativa tira do cálculo da linha o que o "?" passa dos 18 px: ele vaza sobre o respiro vizinho. */
  margin: -${(HELP_SIZE - LABEL_ROW) / 2}px 0;
  /* Sobe sem mexer na altura da linha (translate não entra no layout). */
  translate: 0 -${HELP_LIFT}px;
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
  ${touchArea}

  img {
    display: block;
    width: 100%;
    height: 100%;
    transition: ${iconFxTransition};
  }
  ${iconButtonFx(1.15)}
  &:focus-visible {
    outline: 2px solid ${colors.brandAccent};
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
  ${touchArea}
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
  > :first-child, > :first-child button { border-radius: 7px 0 0 7px; }
  > :last-child, > :last-child button { border-radius: 0 7px 7px 0; border-right: 0; }
  > span > button { flex: 1; }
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

  text-wrap: balance;
  ${touchArea}
  &[aria-disabled="true"] {
    cursor: not-allowed;
    background: ${colors.surfaceDisabled};
    color: ${colors.textDisabledOnDark};
  }
  ${({ $on }) => $on && css`background: ${colors.brandAccent}; color: ${colors.textPrimary}; font-weight: 700;`}
`;

export const SegmentedNote = styled.small`
  margin-top: 2px;
  font-size: 9.5px;
  font-weight: 400;
  color: ${alpha(colors.textPrimary, 0.67)};
`;

export type SegmentedItem<T extends string> = { value: T; label: string; note?: string; disabledReason?: string };

const NeutralSegmentedBox = styled(SegmentedBox)`
  padding: 3px;
  gap: 3px;
  background: ${alpha(colors.shade, 0.28)};
  border-color: ${alpha(colors.textPrimary, 0.16)};
  border-radius: 9px;
  overflow: visible;

  ${SegmentedOption} {
    position: relative;
    min-height: 28px;
    border: 0;
    border-radius: 6px;
    font-size: 13px;
    &:hover { background: ${colors.surfaceBar}; color: ${colors.textPrimary}; }
    &[aria-checked="true"] {
      background: ${colors.surfaceMuted};
      box-shadow: 0 1px 3px ${colors.shadowStrong}, inset 0 0 0 1px ${alpha(colors.textPrimary, 0.32)};
    }
    &:focus-visible { outline-offset: -2px; }
  }
`;

export function Segmented<T extends string>({ items, value, onChange, ariaLabel, tone }: {
  items: readonly SegmentedItem<T>[];
  value: T | undefined;
  onChange: (value: T) => void;
  ariaLabel: string;
  tone?: "earth" | "neutral";
}) {
  const Box = tone === "neutral" ? NeutralSegmentedBox : SegmentedBox;
  return (
    <Box role="radiogroup" aria-label={ariaLabel} $columns={items.length}>
      {items.map((it) => {
        const option = (
          <SegmentedOption
            key={it.value}
            role="radio"
            aria-checked={it.value === value}
            $on={it.value === value}
            aria-disabled={it.disabledReason ? true : undefined}
            onClick={() => { if (!it.disabledReason) onChange(it.value); }}
          >
            {it.label}
            {it.note && <SegmentedNote>{it.note}</SegmentedNote>}
          </SegmentedOption>
        );
        return it.disabledReason ? <Tooltip key={it.value} label={it.disabledReason} stretch>{option}</Tooltip> : option;
      })}
    </Box>
  );
}
