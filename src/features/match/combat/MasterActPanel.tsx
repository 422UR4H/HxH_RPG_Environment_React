import { memo } from "react";
import styled from "styled-components";
import type { CombatCatalogue } from "../../../services/characterSheetsService";
import type { Participant } from "../../../types/match";
import type { WallSegment } from "../../../types/tacticalMap";
import ActionBalances from "./ActionBalances";
import StatusTagList from "../status/StatusTagList";
import ActionComposer from "./ActionComposer";
import ActionHead from "./ActionHead";
import type { HeadTag } from "./ActionHead";
import ActionPanelFrame from "./ActionPanelFrame";
import type { ActionDraft, DraftVerdict, ResolvedDraft } from "./actionDraft";
import type { BarsPayload, MoveCategory, StatusEffect } from "./combatMessages";
import { NpcPicker, WallMasterPanel } from "./MasterControls";
import type { FocusSubject } from "./panelFocus";
import type { Vitals } from "./useFocusVitals";
import type { MasterWallKind } from "./wallVerbs";

/**
 * A seção "Agir" do mestre: o círculo (o NPC que age, o alvo em foco ou o inspecionado), por qual NPC
 * agir, a mão do mestre nas paredes tocadas sem NPC e o compositor do NPC. `memo`: só re-renderiza com
 * os dados dela; os handlers vêm estáveis da página (abrir e fechar o Histórico ou a ficha não a toca).
 */
export default memo(MasterActPanel);

function MasterActPanel({
  subject,
  vitals,
  actorId,
  npcIds,
  targetIds,
  subjectOf,
  onFocus,
  npcs,
  onChooseActor,
  onReleaseActor,
  walls,
  onWallInteract,
  onDismissWalls,
  draft,
  resolved,
  verdict,
  catalogue,
  defaultCategory,
  nameOf,
  bars,
  onDraftChange,
  onDeclare,
  canDeclare,
  blockedReason,
  subjectStatuses,
}: {
  /** Quem está no círculo (o NPC que age, o alvo em foco ou o inspecionado). */
  subject: FocusSubject | undefined;
  vitals: Vitals;
  actorId: string | undefined;
  npcIds: ReadonlySet<string>;
  /** Os alvos do compositor, na ordem. */
  targetIds: string[];
  subjectOf: (id: string) => FocusSubject;
  onFocus: (id: string) => void;
  npcs: Participant[];
  onChooseActor: (id: string | undefined) => void;
  /** Desliga "agindo": solta o NPC e o deixa inspecionado. */
  onReleaseActor: () => void;
  walls: WallSegment[];
  onWallInteract: (kind: MasterWallKind, wallIds: string[]) => void;
  onDismissWalls: () => void;
  draft: ActionDraft;
  resolved: ResolvedDraft;
  verdict: DraftVerdict;
  catalogue?: CombatCatalogue;
  defaultCategory: MoveCategory;
  nameOf: (id: string) => string;
  bars: BarsPayload | null;
  onDraftChange: (next: ActionDraft) => void;
  onDeclare: () => void;
  canDeclare: boolean;
  blockedReason?: string;
  /** Os status de quem está no círculo, com tudo o que o mestre vê; sem nenhum, a constante vazia. */
  subjectStatuses: readonly StatusEffect[];
}) {
  const headId = subject?.id;
  let tag: HeadTag | undefined;
  if (headId && actorId && headId === actorId) {
    tag = { label: "agindo", tone: "self", pressed: true, onToggle: onReleaseActor };
  } else if (headId && actorId) {
    tag = { label: "alvo", tone: "target" };
  } else if (headId && npcIds.has(headId)) {
    tag = { label: "agindo", tone: "self", pressed: false, onToggle: () => onChooseActor(headId) };
  }
  return (
    <ActionPanelFrame
      head={
        subject && (
          <ActionHead
            subject={subject}
            tag={tag}
            vitals={vitals}
            targets={actorId ? targetIds.map(subjectOf) : []}
            onFocus={onFocus}
          />
        )
      }
    >
      <Tags effects={subjectStatuses} isMaster />
      <NpcPicker npcs={npcs} actorId={actorId} onChoose={onChooseActor} />
      <WallMasterPanel walls={walls} onInteract={onWallInteract} onDismiss={onDismissWalls} />
      {actorId && (
        <ActionComposer
          balances={<ActionBalances bars={bars} characterId={actorId} />}
          draft={draft}
          resolved={resolved}
          verdict={verdict}
          catalogue={catalogue}
          defaultCategory={defaultCategory}
          nameOf={nameOf}
          onDraftChange={onDraftChange}
          onDeclare={onDeclare}
          canDeclare={canDeclare}
          blockedReason={blockedReason}
        />
      )}
    </ActionPanelFrame>
  );
}

/** Respiro de 12 px abaixo das etiquetas; sem status a lista não renderiza e nada fica reservado. */
const Tags = styled(StatusTagList)`
  margin-bottom: 12px;
`;
