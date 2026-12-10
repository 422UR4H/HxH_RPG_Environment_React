import styled from "styled-components";
import { Field, FieldLabel, HelpLine } from "./formControls";
import NumberStepper from "./NumberStepper";

type Props = {
  value: number | undefined;
  onChange: (value: number | undefined) => void;
  /** Paralisado/Atônito/Atordoado: pode ficar "não definida" (R3). */
  allowUndefined?: boolean;
  /** Menor valor definido (padrão 1: vida e Lento nunca ficam abaixo disso). */
  min?: number;
  label?: string;
};

/** "Intensidade": − valor ＋ (digitar no computador, arrastar no toque). Sem teto no front (o contrato não dá). */
export default function IntensityStepper({ value, onChange, allowUndefined = false, min = 1, label = "Intensidade" }: Props) {
  return (
    <Root $help={allowUndefined && value === undefined}>
      <FieldLabel>{label}</FieldLabel>
      <NumberStepper ariaLabel={label} value={value} onChange={onChange} min={min} allowUndefined={allowUndefined} />
      {allowUndefined && value === undefined && (
        <NotSetHelp>Não definida: não se recupera sozinho e segue impedindo até você definir ou tirar.</NotSetHelp>
      )}
    </Root>
  );
}

/**
 * Formulário largo (a mesma faixa de `STATUS_FORM_WIDE_MIN`, 600 px): a Intensidade fica numa coluna de 160 px e a
 * frase "Não definida" quebraria em ~5 linhas. Ali ela sai do fluxo e ocupa a largura do formulário, abaixo da
 * Intensidade e do Quem vê (cabe em 1 linha); o campo reserva a altura dela com `margin-bottom`.
 */
const WIDE_FORM_MIN = 600;
const HELP_ROOM = 22;

const Root = styled(Field)<{ $help: boolean }>`
  @container status-form (min-width: ${WIDE_FORM_MIN}px) {
    position: relative;
    ${({ $help }) => $help && `margin-bottom: ${HELP_ROOM}px;`}
  }
`;

const NotSetHelp = styled(HelpLine)`
  @container status-form (min-width: ${WIDE_FORM_MIN}px) {
    position: absolute;
    top: 100%;
    left: 0;
    width: 100cqw;
    margin-top: 5px;
  }
`;
