import type { StatusEffectKind } from "../../combat/combatMessages";
import { defaultWhoSees, type WhoSees } from "../statusForm";
import EyeIcon from "./EyeIcon";
import { Field, FieldHelp, FieldLabel, HelpLine, Segmented, type SegmentedItem } from "./formControls";

type Props = { kind: StatusEffectKind; value: WhoSees | undefined; onChange: (value: WhoSees) => void };

const OPTIONS: { value: WhoSees; label: string }[] = [
  { value: "everyone", label: "Todos" },
  { value: "ownerAndMaster", label: "Mestre e alvo" },
  { value: "masterOnly", label: "Só o mestre" },
  { value: "choose", label: "Escolher" },
];

const HELP = "Quem enxerga este status daqui para frente. Para mostrar a todos o que ficou escondido, use Revelar, no histórico.";

/** "Quem vê": o padrão do kind leva o selo "padrão" embaixo (R4). */
export default function WhoSeesField({ kind, value, onChange }: Props) {
  const standard = defaultWhoSees(kind);
  const items: SegmentedItem<WhoSees>[] = OPTIONS.map((o) => ({ ...o, note: o.value === standard ? "padrão" : undefined }));
  return (
    <Field>
      <FieldLabel>
        Quem vê
        <FieldHelp label="Ajuda: Quem vê" text={HELP} />
      </FieldLabel>
      <Segmented ariaLabel="Quem vê" items={items} value={value} onChange={onChange} />
      {!value && <HelpLine>cada um mantém o seu</HelpLine>}
      {kind === "freezing" && standard === "everyone" && (value === "everyone" || value === "choose") && (
        <HelpLine>Os outros veem só o nome e se ele está no frio ou se aquecendo.</HelpLine>
      )}
      {value === "choose" && (
        <HelpLine>
          Marcados com <EyeIcon /> veem os status aplicados.
        </HelpLine>
      )}
    </Field>
  );
}
