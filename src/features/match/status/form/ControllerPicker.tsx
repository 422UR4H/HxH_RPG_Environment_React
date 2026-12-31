import type { CharacterRow } from "./characterRow";
import ApplyToBox from "./ApplyToBox";

type Props = {
  rows: readonly CharacterRow[];
  value: string | undefined;
  onChange: (characterId: string | undefined) => void;
};

/** R7 — "Quem controla (opcional)": escolha única; tocar de novo desmarca. Pode ser o próprio alvo. */
export default function ControllerPicker({ rows, value, onChange }: Props) {
  return (
    <ApplyToBox title="Quem controla" single="controller" rows={rows} recipientIds={value ? [value] : []}
      seers={[]} showSeers={false} alreadyHasIds={[]} onChange={({ recipientIds }) => onChange(recipientIds[0])} />
  );
}
