import { useLayoutEffect, useRef, type ComponentType } from "react";
import type { IconBaseProps } from "react-icons";
import { GiBrickWall, GiMountains, GiSecretDoor, GiWindow, GiWoodenDoor } from "react-icons/gi";
import HpBar from "../../../components/atoms/HpBar";
import PieceIcon from "../../../components/atoms/PieceIcon";
import SpBar from "../../../components/atoms/SpBar";
import { colors } from "../../../styles/tokens";
import type { WallType } from "../../../types/tacticalMap";
import type { FocusSubject } from "./panelFocus";
import type { Vitals } from "./useFocusVitals";
import {
  Body, Circle, HeadRoom, HpSlot, Medal, Nick, NickRow, Queue, QueueButton, QueueSide, Root, SpSlot, TagButton,
  TagLabel,
} from "./ActionHead.styles";

export type HeadTag = {
  label: string;
  tone: "self" | "target";
  pressed?: boolean;
  onToggle?: () => void;
};

const WALL_ICONS: Record<WallType, ComponentType<IconBaseProps>> = {
  door: GiWoodenDoor,
  window: GiWindow,
  secret_door: GiSecretDoor,
  wall: GiBrickWall,
  terrain: GiMountains,
};

function SubjectIcon({ subject }: { subject: FocusSubject }) {
  if (subject.kind === "character") return <PieceIcon avatarUrl={subject.avatarUrl} />;
  const Icon = WALL_ICONS[subject.wallType];
  return (
    <PieceIcon>
      <Icon size="63%" color={colors.textMuted} aria-hidden />
    </PieceIcon>
  );
}

/** A cabeça do painel de ação: nick, etiqueta, o círculo da peça com as barras e a fila de alvos. */
export default function ActionHead({
  subject,
  tag,
  vitals,
  targets,
  onFocus,
}: {
  subject: FocusSubject;
  tag?: HeadTag;
  vitals: Vitals;
  /** Todos os alvos, na ordem; com 2 ou mais aparece a fila. O que está no círculo não se repete. */
  targets: FocusSubject[];
  onFocus: (id: string) => void;
}) {
  const rootRef = useRef<HTMLDivElement>(null);
  const medalRef = useRef<HTMLDivElement>(null);
  // A altura do `Medal` vai para uma variável CSS no `Root`: a folga do `HeadRoom` a lê, sem re-render por medida.
  useLayoutEffect(() => {
    const root = rootRef.current;
    const medal = medalRef.current;
    if (!root || !medal) return;
    const write = () => root.style.setProperty("--medal-height", `${medal.getBoundingClientRect().height}px`);
    write();
    const ro = new ResizeObserver(write);
    ro.observe(medal);
    return () => ro.disconnect();
  }, []);
  const focusIndex = targets.findIndex((t) => t.id === subject.id);
  const showQueue = targets.length > 1;
  const before = focusIndex < 0 ? [] : targets.slice(0, focusIndex);
  const after = focusIndex < 0 ? targets : targets.slice(focusIndex + 1);

  const queueButton = (t: FocusSubject) => (
    <QueueButton key={t.id} type="button" aria-label={`Ver ${t.name}`} onClick={() => onFocus(t.id)}>
      <SubjectIcon subject={t} />
    </QueueButton>
  );

  return (
    // `data-panel-head`: onde o `useCardSheet` escreve o `--head-tuck`.
    <Root ref={rootRef} data-panel-head="">
      <HeadRoom data-testid="head-room" />
      <Body>
        <NickRow>
          <Nick title={subject.name}>{subject.name}</Nick>
          {tag &&
            (tag.onToggle ? (
              <TagButton
                type="button"
                $tone={tag.tone}
                $pressed={tag.pressed !== false}
                aria-pressed={tag.pressed ?? true}
                onClick={tag.onToggle}
              >
                {tag.label}
              </TagButton>
            ) : (
              <TagLabel $tone={tag.tone}>{tag.label}</TagLabel>
            ))}
        </NickRow>
        {/* O círculo e as barras vazam sobre o mapa: são o topo visível do painel (`data-table-surface`). */}
        <Medal ref={medalRef} data-table-surface="">
          {showQueue && (
            <Queue role="group" aria-label="Alvos da ação">
              <QueueSide $side="left">{before.map(queueButton)}</QueueSide>
              <QueueSide $side="right">{after.map(queueButton)}</QueueSide>
            </Queue>
          )}
          {vitals.hp && (
            <HpSlot role="group" aria-label="Vida">
              <HpBar current={vitals.hp.current} max={vitals.hp.max} mirrored />
            </HpSlot>
          )}
          {vitals.sp && (
            <SpSlot role="group" aria-label="Stamina">
              <SpBar current={vitals.sp.current} max={vitals.sp.max} />
            </SpSlot>
          )}
        </Medal>
        <Circle data-table-surface="">
          <SubjectIcon subject={subject} />
        </Circle>
      </Body>
    </Root>
  );
}
