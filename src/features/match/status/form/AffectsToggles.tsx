import type { Domain } from "../statusForm";
import { DOMAIN_LABELS, DOMAIN_ORDER } from "./domains";
import { Field, FieldLabel, ToggleButton, ToggleRow } from "./formControls";

type Props = { domains: Domain[]; onChange: (domains: Domain[]) => void };

/** "Afeta": as quatro partes que o status trava, alternáveis; sai sempre na ordem canônica. */
export default function AffectsToggles({ domains, onChange }: Props) {
  const toggle = (d: Domain) => {
    const next = domains.includes(d) ? domains.filter((x) => x !== d) : [...domains, d];
    onChange(DOMAIN_ORDER.filter((x) => next.includes(x)));
  };
  return (
    <Field>
      <FieldLabel>Afeta</FieldLabel>
      <ToggleRow $columns={4}>
        {DOMAIN_ORDER.map((d) => (
          <ToggleButton key={d} $on={domains.includes(d)} aria-pressed={domains.includes(d)} onClick={() => toggle(d)}>
            {DOMAIN_LABELS[d]}
          </ToggleButton>
        ))}
      </ToggleRow>
    </Field>
  );
}
