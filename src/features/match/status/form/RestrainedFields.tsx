import styled from "styled-components";
import { colors } from "../../../../styles/tokens";
import type { StatusEffect } from "../../combat/combatMessages";
import DifficultyDice from "../../skills/DifficultyDice";
import { releaseReason } from "../releaseSuggestion";
import type { StatusFormValues } from "../statusForm";
import ApplyToBox from "./ApplyToBox";
import type { CharacterRow } from "./characterRow";
import { Field, FieldLabel, HelpLine, Segmented } from "./formControls";
import NumberStepper from "./NumberStepper";

type Props = {
  values: StatusFormValues;
  onChange: (patch: Partial<StatusFormValues>) => void;
  rows: readonly CharacterRow[];
  recipients: readonly string[];
  effect?: StatusEffect;
};

export default function RestrainedFields({ values, onChange, rows, recipients, effect }: Props) {
  const { by, holderId, difficultyMode, difficulty, difficultyDisplayMode } = values;
  const holder = rows.find((r) => r.characterId === holderId);
  const target = rows.find((r) => r.characterId === recipients[0]);
  const reasons = effect?.params.holderId === holderId && effect?.releaseSuggested;
  const showMode = difficultyMode === "number" || (difficultyMode === "dice" && !!difficulty.dice?.length);
  return (
    <>
      <Field>
        <FieldLabel>Preso por</FieldLabel>
        <Segmented ariaLabel="Preso por" value={by} onChange={(by) => onChange({ by })}
          items={[{ value: "thing", label: "Algo" }, { value: "character", label: "Alguém" }]} />
      </Field>
      {by === "character" ? (
        <div>
          <ApplyToBox title="Quem segura" single="holder" rows={rows.filter((r) => !recipients.includes(r.characterId))}
            recipientIds={holderId ? [holderId] : []} seers={[]} showSeers={false} alreadyHasIds={[]}
            onChange={({ recipientIds }) => onChange({ holderId: recipientIds[0] })} />
          {holder && target && reasons && reasons.length > 0 && (
            <Why role="note"><b>{holder.name}</b> {releaseReason(reasons)}. Para soltar {target.name}, tire o status.</Why>
          )}
        </div>
      ) : (
        <Stack>
          <Field>
            <FieldLabel>CD para se soltar</FieldLabel>
            <Segmented ariaLabel="CD" value={difficultyMode}
              items={[{ value: "later", label: "Definir depois" }, { value: "number", label: "Número" }, { value: "dice", label: "Dados" }]}
              onChange={(mode) => {
                if (mode !== difficultyMode) onChange({ difficultyMode: mode, difficulty: mode === "number" ? { value: 25 } : {} });
              }} />
            {difficultyMode === "later" ? (
              <HelpLine>{recipients.length > 1 ? "Eles ficam presos" : "Ele fica preso"} até você definir a CD ou tirar o status.</HelpLine>
            ) : (
              <Gap>
                {difficultyMode === "number"
                  ? <NumberStepper ariaLabel="CD" value={difficulty.value} min={0} max={999}
                      onChange={(value) => onChange({ difficulty: { value: value ?? 0 } })} />
                  : <DifficultyDice difficulty={difficulty} onChange={(difficulty) => onChange({ difficulty })} />}
              </Gap>
            )}
          </Field>
          {showMode && (
            <Field>
              <FieldLabel>Quem vê a CD</FieldLabel>
              <Segmented ariaLabel="Quem vê a CD" value={difficultyDisplayMode} onChange={(difficultyDisplayMode) => onChange({ difficultyDisplayMode })}
                items={[{ value: "explicit", label: "Todos" }, { value: "afterRoll", label: "Todos, depois do teste" }, { value: "hidden", label: "Só o mestre" }]} />
            </Field>
          )}
        </Stack>
      )}
    </>
  );
}

const Stack = styled.div`display: flex; flex-direction: column; gap: 10px;`;
const Gap = styled.div`margin-top: 6px;`;
const Why = styled.div`
  margin-top: 6px;
  padding: 8px 12px;
  border-radius: 8px;
  border: 1px solid ${colors.feedbackWarningBorder};
  background: ${colors.feedbackWarningBg};
  font-size: 13px;
  line-height: 1.35;
  b { font-weight: 600; }
`;
