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

/**
 * Teto da Intensidade: é do front, o contrato não dá. Mil cobre qualquer uso de mesa e segura o arrasto rápido
 * e o campo de digitar num número que ainda cabe na roda.
 */
export const INTENSITY_MAX = 1000;

/** "Intensidade": − valor ＋ (digitar no computador, arrastar no toque), de `min` até `INTENSITY_MAX`. */
export default function IntensityStepper({ value, onChange, allowUndefined = false, min = 1, label = "Intensidade" }: Props) {
  return (
    <Field>
      <FieldLabel>{label}</FieldLabel>
      <NumberStepper ariaLabel={label} value={value} onChange={onChange} min={min} max={INTENSITY_MAX} allowUndefined={allowUndefined} />
      {allowUndefined && value === undefined && (
        <HelpLine>Não definida: não se recupera sozinho e segue impedindo até você definir ou tirar.</HelpLine>
      )}
    </Field>
  );
}
