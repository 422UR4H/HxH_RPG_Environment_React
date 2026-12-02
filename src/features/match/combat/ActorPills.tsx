import { PanelHint, PanelTitle } from "./panelStyles";
import { Picker, PickerList, Pill } from "./pickerStyles";

/** "Agir por": uma pílula por personagem, acesa a de quem age. Tocar na acesa é decisão de quem usa. */
export default function ActorPills({
  actors,
  actorId,
  onChoose,
  emptyHint,
}: {
  actors: Array<{ id: string; name: string }>;
  actorId: string | undefined;
  onChoose: (id: string) => void;
  emptyHint?: string;
}) {
  return (
    <Picker aria-label="Agir por">
      <PanelTitle>Agir por</PanelTitle>
      {actors.length === 0 ? (
        <PanelHint>{emptyHint}</PanelHint>
      ) : (
        <PickerList>
          {actors.map((a) => (
            <Pill key={a.id} type="button" aria-pressed={actorId === a.id} onClick={() => onChoose(a.id)}>
              {a.name}
            </Pill>
          ))}
        </PickerList>
      )}
    </Picker>
  );
}
