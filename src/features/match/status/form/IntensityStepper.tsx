import { Field, FieldLabel, HelpLine, NumberStepper } from "./formControls";

type Props = {
  value: number | undefined;
  onChange: (value: number | undefined) => void;
  /** Paralisado/Atônito/Atordoado: pode ficar "não definida" (R3). */
  allowUndefined?: boolean;
  /** Menor valor definido (padrão 1: vida e Lento nunca ficam abaixo disso). */
  min?: number;
  label?: string;
};

/** "Intensidade": − valor ＋. Sem teto no front (o contrato não dá). */
export default function IntensityStepper({ value, onChange, allowUndefined = false, min = 1, label = "Intensidade" }: Props) {
  const decrement = () => {
    if (value === undefined) return;
    if (value <= min) {
      if (allowUndefined) onChange(undefined);
      return;
    }
    onChange(value - 1);
  };
  const increment = () => onChange(value === undefined ? min : value + 1);
  const isUndefined = value === undefined;

  return (
    <Field>
      <FieldLabel>{label}</FieldLabel>
      <NumberStepper
        ariaLabel={label}
        value={value}
        onDecrement={decrement}
        onIncrement={increment}
        decrementDisabled={isUndefined || (value <= min && !allowUndefined)}
      />
      {allowUndefined && isUndefined && (
        <HelpLine>Não definida: não se recupera sozinho e segue impedindo até você definir ou tirar.</HelpLine>
      )}
    </Field>
  );
}
