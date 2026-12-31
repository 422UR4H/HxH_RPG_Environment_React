import type { ReactNode } from "react";
import { Field, FieldHelp, FieldLabel } from "./formControls";
import NumberStepper from "./NumberStepper";

type Props = {
  value: number | undefined;
  onChange: (value: number | undefined) => void;
  allowUndefined?: boolean;
  min?: number;
  test?: string;
  children?: ReactNode;
};

export default function IntensityStepper({ value, onChange, allowUndefined, min = 1, test = "Tenacidade", children }: Props) {
  const label = allowUndefined ? "Pontos para se recuperar" : "Intensidade";
  const help = allowUndefined
    ? `A cada round, o sistema rola ${test} e desconta o resultado daqui. Em zero, o status sai. Em branco, ele não sai sozinho.`
    : "Cada 10 tira 1 de Vida por round. Tratar faz descer. Em zero, o status sai.";
  return (
    <Field>
      <FieldLabel>{label}<FieldHelp label={`Ajuda: ${label}`} text={help} /></FieldLabel>
      <NumberStepper ariaLabel={label} value={value} onChange={onChange} min={min} allowUndefined={allowUndefined} />
      {children}
    </Field>
  );
}
