import styled from "styled-components";
import PieceIcon from "../../../../components/atoms/PieceIcon";
import BlockableButton from "../../../../components/molecules/BlockableButton";
import { errorBox } from "../../../../styles/errorBox";
import { colors } from "../../../../styles/tokens";
import type { WsError } from "../../combat/combatErrorMessages";
import { confirmApplyLabel, type StatusFormValues, type StatusPickerItem } from "../statusForm";
import type { CharacterRow } from "./characterRow";
import { DOMAIN_LABELS, DOMAIN_ORDER } from "./domains";
import StatusSheetHeader from "./StatusSheetHeader";

type Props = {
  item: StatusPickerItem;
  values: StatusFormValues;
  /** Quem recebe, na ordem da lista. */
  recipients: readonly CharacterRow[];
  /** Quem enxerga as peças marcadas em "Quem vê". */
  rows: readonly CharacterRow[];
  pending: boolean;
  error: WsError | null;
  onBack: () => void;
  onConfirm: () => void;
  onClose: () => void;
};

function joinNames(names: string[]): string {
  if (names.length <= 1) return names.join("");
  return `${names.slice(0, -1).join(", ")} e ${names[names.length - 1]}`;
}

/** O que a intensidade/parâmetro principal diz, só se existir (o Confira lista só o que há). */
function paramSummary(v: StatusFormValues): string[] {
  const parts: string[] = [];
  switch (v.kind) {
    case "paralyzed":
      if (v.points !== undefined) parts.push(`intensidade ${v.points}`);
      parts.push(`afeta ${DOMAIN_ORDER.filter((d) => v.domains.includes(d)).map((d) => DOMAIN_LABELS[d].toLowerCase()).join(", ")}`);
      break;
    case "stupefied":
    case "stunned":
      if (v.points !== undefined) parts.push(`intensidade ${v.points}`);
      break;
    case "bleeding": case "burning": case "freezing": case "poisoned":
      parts.push(`${v.hpPerRound} de vida por rodada`);
      break;
    case "slowed":
      parts.push(`penalidade ${v.penalty}`);
      break;
    case "sense":
      parts.push(v.level === "nullified" ? "anulado" : "prejudicado");
      break;
    case "compelled":
      parts.push(`conduta: ${v.conduct.trim()}${v.irresistible ? " (irresistível)" : ""}`);
      break;
  }
  return parts;
}

/** "Quem vê" dito pela pessoa (R4/R6): o mestre sempre; o resto pelo que foi marcado. */
function whoSeesSummary(v: StatusFormValues, recipients: readonly CharacterRow[], rows: readonly CharacterRow[]): string {
  switch (v.whoSees) {
    case "everyone": return "Todos";
    case "masterOnly": return "Só o mestre";
    case "ownerAndMaster": {
      const owners = recipients.filter((r) => !r.isNpc).map((r) => r.name);
      return owners.length === 0 ? "Só o mestre" : `O mestre e ${joinNames(owners)}`;
    }
    case "choose": {
      const names = rows.filter((r) => v.seers.includes(r.characterId)).map((r) => r.name);
      return names.length === 0 ? "Só o mestre" : `O mestre, ${joinNames(names)}`;
    }
  }
}

/** O "Confira" antes de aplicar em mais de um personagem. */
export default function ConfirmApplyStep({
  item, values, recipients, rows, pending, error, onBack, onConfirm, onClose,
}: Props) {
  const parts = paramSummary(values);
  const alias = values.alias.trim();
  const footer = (
    <Foot>
      <Ghost type="button" onClick={onBack}>Voltar e ajustar</Ghost>
      <Primary type="button" disabled={pending} onClick={onConfirm}>
        {pending ? "Aplicando…" : confirmApplyLabel(recipients.length)}
      </Primary>
    </Foot>
  );
  return (
    <Root>
      <StatusSheetHeader
        icon={item.icon}
        color={item.color}
        title="Confira"
        description={`${item.name}, antes de aplicar`}
        onClose={onClose}
      />
      <Summary>
        <Label>O status</Label>
        <div>
          <b>{item.name}</b>
          {parts.map((p) => `, ${p}`).join("")}
          {alias && <>, apelido <i>{alias}</i></>}
        </div>
        <Label>Em quem</Label>
        <Mini>
          {recipients.map((r) => (
            <span key={r.characterId}>
              <Piece><PieceIcon avatarUrl={r.avatarUrl} shadow={false} /></Piece>
              {r.name}
            </span>
          ))}
        </Mini>
        <Label>Quem vê</Label>
        <div>{whoSeesSummary(values, recipients, rows)}</div>
      </Summary>
      {error && <ErrorBox role="alert">{error.message}</ErrorBox>}
      {footer}
    </Root>
  );
}

/** O botão principal verde (Aplicar) que a janela e a folha dividem. */
export const Primary = styled(BlockableButton)`
  flex: 1;
  min-height: 44px;
  padding: 10px 18px;
  border: none;
  border-radius: 8px;
  background: ${colors.brandAccent};
  color: ${colors.textPrimary};
  font-size: 14px;
  font-weight: 700;
  cursor: pointer;

  &:disabled, &[aria-disabled="true"] { opacity: 0.6; cursor: not-allowed; }
`;

export const Ghost = styled.button`
  min-height: 44px;
  padding: 10px 16px;
  border: 1px solid ${colors.borderInput};
  border-radius: 8px;
  background: transparent;
  color: ${colors.textPrimary};
  font-size: 14px;
  cursor: pointer;
`;

export const ErrorBox = styled.div`
  ${errorBox}
  font-size: 13px;
`;

const Root = styled.div`
  display: flex;
  flex-direction: column;
  gap: 16px;
`;

const Foot = styled.div`
  display: flex;
  gap: 8px;
`;

const Summary = styled.div`
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 10px 12px;
  border: 1px solid ${colors.borderInput};
  border-radius: 10px;
  background: ${colors.surfaceInput};
  font-size: 13px;
`;

const Label = styled.div`
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.05em;
  text-transform: uppercase;
  color: ${colors.textMuted};
`;

const Mini = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 8px;

  span {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 3px 11px 3px 3px;
    border-radius: 18px;
    background: ${colors.surfaceSidebar};
  }
`;

const Piece = styled.span`
  display: block;
  width: 30px;
  height: 30px;
`;
