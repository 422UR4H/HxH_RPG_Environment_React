import styled from "styled-components";
import { aliasSuggestions, type StatusFormValues, type StatusPickerItem } from "../statusForm";
import AffectsToggles from "./AffectsToggles";
import AliasField from "./AliasField";
import type { CharacterRow } from "./characterRow";
import ConductFields from "./ConductFields";
import ControllerPicker from "./ControllerPicker";
import InjuriesGrid from "./InjuriesGrid";
import IntensityStepper from "./IntensityStepper";
import SenseFields from "./SenseFields";
import WeakenedFields from "./WeakenedFields";
import WhoSeesField from "./WhoSeesField";

type Props = {
  item: Pick<StatusPickerItem, "key" | "kind">;
  values: StatusFormValues;
  onChange: (patch: Partial<StatusFormValues>) => void;
  /** A lista da partida (só o Controlado usa). */
  rows: readonly CharacterRow[];
  /** Janela: no Paralisado, Intensidade e Afeta na mesma linha. */
  sideBySide: boolean;
};

/** Os campos do kind, depois Apelido e Quem vê. "Aplicar em" é da tela de aplicar. */
export default function StatusFormFields({ item, values, onChange, rows, sideBySide }: Props) {
  return (
    <>
      <KindFields item={item} values={values} onChange={onChange} rows={rows} sideBySide={sideBySide} />
      <AliasField alias={values.alias} suggestions={aliasSuggestions(item)} onChange={(alias) => onChange({ alias })} />
      <WhoSeesField kind={item.kind} value={values.whoSees} onChange={(whoSees) => onChange({ whoSees })} />
    </>
  );
}

function KindFields({ item, values, onChange, rows, sideBySide }: Props) {
  switch (item.kind) {
    case "paralyzed":
      return (
        <Row $sideBySide={sideBySide}>
          <IntensityStepper allowUndefined value={values.points} onChange={(points) => onChange({ points })} />
          <AffectsToggles domains={values.domains} onChange={(domains) => onChange({ domains })} />
        </Row>
      );
    case "stupefied":
    case "stunned":
      return <IntensityStepper allowUndefined value={values.points} onChange={(points) => onChange({ points })} />;
    case "bleeding":
    case "burning":
    case "freezing":
    case "poisoned":
      return <IntensityStepper label="Vida por rodada" value={values.hpPerRound} onChange={(n) => onChange({ hpPerRound: n ?? 1 })} />;
    case "slowed":
      return <IntensityStepper label="Penalidade" value={values.penalty} onChange={(n) => onChange({ penalty: n ?? 1 })} />;
    case "sense":
      return <SenseFields values={values} onChange={onChange} />;
    case "weakened":
      return <WeakenedFields values={values} onChange={onChange} />;
    case "injured":
      return <InjuriesGrid values={values} onChange={onChange} />;
    case "compelled":
      return <ConductFields values={values} onChange={onChange} />;
    case "controlled":
      return <ControllerPicker rows={rows} value={values.controllerId} onChange={(controllerId) => onChange({ controllerId })} />;
    default:
      return null;
  }
}

// Janela: a Intensidade fica estreita e o Afeta, encostado à esquerda dela, com 4 botões iguais.
const Row = styled.div<{ $sideBySide: boolean }>`
  display: ${({ $sideBySide }) => ($sideBySide ? "grid" : "flex")};
  grid-template-columns: 150px minmax(0, 340px);
  flex-direction: column;
  gap: 18px 16px;
  align-items: start;
`;
