import styled from "styled-components";
import PieceIcon from "../../../../components/atoms/PieceIcon";
import BlockableButton from "../../../../components/molecules/BlockableButton";
import { errorBox } from "../../../../styles/errorBox";
import { colors } from "../../../../styles/tokens";
import { joinPt } from "../../../../utils/joinPt";
import type { WsError } from "../../combat/combatErrorMessages";
import { diceTerms } from "../../skills/diceTerms";
import { subjectLabel } from "../../skills/skillSubjects";
import { coldStartSummary, WARM, warmModes } from "./coldStatus";
import { confirmApplyLabel, toParams, type StatusFormValues, type StatusPickerItem } from "../statusForm";
import type { CharacterRow } from "./characterRow";
import { DOMAIN_LABELS, DOMAIN_ORDER } from "./domains";
import { FormScrollBody, WindowBody, WindowClose } from "./StatusLayer";
import { SheetHeaderBar, StatusTitle } from "./StatusSheetHeader";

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
  /** Na janela o Confira cola no topo e o X vaza do canto dela; na folha, do topo do conteúdo. */
  inWindow?: boolean;
  verb: string;
  mixedAlias: boolean;
  mixedVisibility: boolean;
  newIds: readonly string[];
  blockedReason?: string;
};

// Concordância: defesa e esquiva são femininas; ataque e movimento, masculinos. Visão e audição são femininas.
const FEMININE_DOMAINS: ReadonlySet<string> = new Set(["defense", "dodge"]);
const FEMININE_SENSES: ReadonlySet<string> = new Set(["vision", "hearing"]);
const agree = (masculine: string, feminine: boolean) => (feminine ? `${masculine.slice(0, -1)}a` : masculine);
const HURT_LABEL = { hurt: "machucado", disabled: "inutilizado" } as const;
const FACE_LABEL = { touch: "toque", balance: "equilíbrio", preemption: "preempção" } as const;

function weighs(v: StatusFormValues): string[] {
  return [...(v.disadvantage ? [`desvantagem ${v.disadvantage}`] : []), ...(v.penalty > 0 ? [`penalidade ${v.penalty}`] : [])];
}

/** O que o status carrega, só o que existe (o Confira não lista campo vazio). */
function paramSummary(v: StatusFormValues, rows: readonly CharacterRow[]): string[] {
  const parts: string[] = [];
  const params = toParams(v);
  if (params.points !== undefined) parts.push(`${params.points} ${params.points === 1 ? "ponto" : "pontos"} para se recuperar`);
  switch (v.kind) {
    case "paralyzed":
      parts.push(`afeta ${DOMAIN_ORDER.filter((d) => v.domains.includes(d)).map((d) => DOMAIN_LABELS[d].toLowerCase()).join(", ")}`);
      break;
    case "bleeding": case "burning": case "poisoned":
      parts.push(`intensidade ${v.intensity}`);
      break;
    case "freezing":
      if (v.coldMode === "cold") {
        parts.push("no frio", v.intensity ? `intensidade ${v.intensity}` : `Nen, a cada ${v.coldInterval} s`);
      } else {
        parts.push("se aquecendo", WARM[warmModes.indexOf(v.coldMode)][0].toLowerCase());
      }
      if (v.coldBar || v.coldStep) parts.push(coldStartSummary(v));
      break;
    case "slowed":
      parts.push(`desvantagem ${v.disadvantage}`);
      break;
    case "unconscious":
      if (v.bringProne) parts.push("o Caído vem junto");
      break;
    case "restrained": {
      if (v.by === "character") {
        const who = rows.find((r) => r.characterId === v.holderId);
        if (who) parts.push(`seguro por ${who.name}`);
      } else {
        parts.push("por algo");
        if (params.difficulty?.dice) parts.push(`CD em ${diceTerms(params.difficulty.dice).join(" + ")}`);
        if (params.difficulty?.value !== undefined) parts.push(`CD ${params.difficulty.value}`);
      }
      break;
    }
    case "sense":
      if (v.level === "nullified") parts.push(agree("anulado", FEMININE_SENSES.has(v.sense ?? "")));
      else parts.push(agree("prejudicado", FEMININE_SENSES.has(v.sense ?? "")), ...weighs(v));
      if (v.sense === "tact" && v.faces.length > 0) {
        parts.push(`faces: ${(["touch", "balance", "preemption"] as const).filter((f) => v.faces.includes(f)).map((f) => FACE_LABEL[f]).join(", ")}`);
      }
      break;
    case "weakened":
      parts.push(...weighs(v));
      break;
    case "injured":
      for (const d of DOMAIN_ORDER) {
        const level = v.injuries[d];
        if (level === "none") continue;
        const weight = level === "hurt" ? ` (${v.injuryLevels[d]} de desvantagem)` : "";
        parts.push(`${DOMAIN_LABELS[d].toLowerCase()} ${agree(HURT_LABEL[level], FEMININE_DOMAINS.has(d))}${weight}`);
      }
      break;
    case "controlled": {
      const who = rows.find((r) => r.characterId === v.controllerId);
      if (who) parts.push(`controlado por ${who.name}`);
      break;
    }
    case "compelled":
      parts.push(`conduta: ${v.conduct.trim()}${v.irresistible ? " (irresistível)" : ""}`);
      break;
  }
  if (params.exit === "treatment") parts.push("sai com tratamento");
  if (params.recoveryTest) parts.push(`sai com testes de ${subjectLabel(params.recoveryTest)}`);
  return parts;
}

/** "Quem vê" dito pela pessoa (R4/R6): o mestre sempre; o resto pelo que foi marcado. */
function whoSeesSummary(v: StatusFormValues, recipients: readonly CharacterRow[], rows: readonly CharacterRow[]): string {
  switch (v.whoSees) {
    case "everyone": return "Todos";
    case "masterOnly": return "Só o mestre";
    case "ownerAndMaster": {
      const owners = recipients.filter((r) => !r.isNpc).map((r) => r.name);
      return owners.length === 0 ? "Só o mestre" : `O mestre e ${joinPt(owners)}`;
    }
    case "choose": {
      const names = rows.filter((r) => v.seers.includes(r.characterId)).map((r) => r.name);
      return names.length === 0 ? "Só o mestre" : `O mestre, ${joinPt(names)}`;
    }
  }
}

/** O "Confira" antes de aplicar em mais de um personagem. */
export default function ConfirmApplyStep({
  item, values, recipients, rows, pending, error, onBack, onConfirm, onClose, inWindow, verb, mixedAlias, mixedVisibility, newIds, blockedReason,
}: Props) {
  const created = recipients.filter((r) => newIds.includes(r.characterId));
  const names = joinPt(created.map((r) => r.name));
  const parts = paramSummary(values, rows);
  const alias = values.alias.trim();
  const footer = (
    <Foot>
      <Ghost type="button" onClick={onBack}>Voltar e ajustar</Ghost>
      <Primary type="button" disabled={pending} blockedReason={blockedReason} onClick={onConfirm}>
        {pending ? "Aplicando…" : confirmApplyLabel(recipients.length, verb)}
      </Primary>
    </Foot>
  );
  const description = `${item.name}, antes de aplicar`;
  const summary = (
    <Summary>
      <Label>O status</Label>
      <div>
        <b>{item.name}</b>
        {parts.map((p) => `, ${p}`).join("")}
        {mixedAlias && ", apelido: cada um mantém o seu"}
        {mixedAlias && names && <div>{names} · sem apelido</div>}
        {alias && <>, apelido <i>{alias}</i></>}
      </div>
      <Label>Em quem</Label>
      <Mini>
        {recipients.map((r) => (
          <Pill key={r.characterId}>
            <Piece><PieceIcon avatarUrl={r.avatarUrl} shadow={false} /></Piece>
            {r.name}
          </Pill>
        ))}
      </Mini>
      <Label>Quem vê</Label>
      <div>
        {mixedVisibility ? "cada um mantém o seu" : whoSeesSummary(values, recipients, rows)}
        {mixedVisibility && names && <div>{names} · {whoSeesSummary(values, created, rows)} (padrão)</div>}
      </div>
    </Summary>
  );
  const errorBox = error && <ErrorBox role="alert">{error.message}</ErrorBox>;

  const Body = inWindow ? WindowBody : FormScrollBody;
  return (
    <>
      {inWindow ? <WindowClose onClose={onClose} /> : <SheetHeaderBar onClose={onClose} />}
      <Body>
        <StatusTitle icon={item.icon} color={item.color} title="Confira" description={description} />
        {summary}
        {errorBox}
        {footer}
      </Body>
    </>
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

  &:disabled, &[aria-disabled="true"] {
    background: ${colors.surfaceDisabled};
    color: ${colors.textDisabledOnDark};
    cursor: not-allowed;
  }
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

const Foot = styled.div`
  display: flex;
  gap: 8px;
  justify-content: flex-end;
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
`;

// A pílula é um componente próprio (sem seletor descendente): a regra dela não alcança a `Piece` de dentro.
const Pill = styled.span`
  display: inline-flex;
  align-items: center;
  gap: 8px;
  height: 38px;
  padding: 0 14px 0 0;
  /* A peça encosta na borda esquerda e o raio da pílula a recorta. */
  overflow: hidden;
  border-radius: 19px;
  background: ${colors.surfaceSidebar};
`;

// Altura da peça = altura da pílula, sem margem até a borda.
const Piece = styled.span`
  display: block;
  flex: none;
  width: 38px;
  height: 38px;
`;
