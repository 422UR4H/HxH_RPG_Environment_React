import { memo } from "react";
import type { CombatCatalogue } from "../../../services/characterSheetsService";
import ActionBalances from "./ActionBalances";
import { InlinePanelStatusTags, PanelStatusTags } from "../status/StatusTagList";
import ActionComposer from "./ActionComposer";
import ActionHead from "./ActionHead";
import ActionPanelFrame, { FootSendButton } from "./ActionPanelFrame";
import { sendBlocked } from "./actionDraft";
import type { ActionDraft, DraftVerdict, ResolvedDraft } from "./actionDraft";
import ActorPills from "./ActorPills";
import type { BarsPayload, MoveCategory, StatusEffect } from "./combatMessages";
import type { FocusSubject } from "./panelFocus";
import ReactionPanel from "./ReactionPanel";
import type { Vitals } from "./useFocusVitals";
import type { useReactionControls } from "./useReactionControls";

/**
 * O painel de ação do jogador: o círculo (o alvo em foco; sem alvo, quem age), "Você é alvo", a troca
 * de personagem e o compositor; com colunas, o "Enviar ação" no pé. `memo`: só re-renderiza com os
 * dados dele; os handlers vêm estáveis da página (abrir e fechar o Histórico ou a ficha não o toca).
 */
export default memo(PlayerActionPanel);

function PlayerActionPanel({
  subject,
  subjectIsMine,
  vitals,
  targetIds,
  subjectOf,
  onFocus,
  showFoot,
  unavailableReason,
  moveBlockedReason,
  moveHoldReason,
  attackHoldReason,
  onDeclare,
  canDeclare,
  blockedReason,
  controls,
  card,
  actorChoices,
  actorId,
  onChooseActor,
  draft,
  resolved,
  verdict,
  catalogue,
  defaultCategory,
  nameOf,
  bars,
  onDraftChange,
  subjectStatuses,
}: {
  subject: FocusSubject | undefined;
  /** O do círculo é um personagem deste jogador ("você"); senão, um alvo. */
  subjectIsMine: boolean;
  vitals: Vitals;
  targetIds: string[];
  subjectOf: (id: string) => FocusSubject;
  onFocus: (id: string) => void;
  /** Com colunas o envio mora no pé do painel; no cartão, no botão redondo do rodapé. */
  showFoot: boolean;
  /** A sala ainda não está pronta (sem conexão ou sem tabuleiro). */
  unavailableReason?: string;
  /** Preso (F5): o Mover fica apagado. Paralisado: nada apaga, o envio trava com a parte paralisada (`*HoldReason`).
   *  Os motivos vão na dica; texto simples e estável. */
  moveBlockedReason?: string;
  moveHoldReason?: string;
  attackHoldReason?: string;
  onDeclare: () => void;
  canDeclare: boolean;
  blockedReason?: string;
  controls: ReturnType<typeof useReactionControls>;
  /** O cartão do empilhado: a fuga armada vem primeiro e os textos do compositor recolhem. */
  card: boolean;
  actorChoices: Array<{ id: string; name: string }>;
  actorId: string;
  onChooseActor: (id: string) => void;
  draft: ActionDraft;
  resolved: ResolvedDraft;
  verdict: DraftVerdict;
  catalogue?: CombatCatalogue;
  defaultCategory: MoveCategory;
  nameOf: (id: string) => string;
  bars: BarsPayload | null;
  onDraftChange: (next: ActionDraft) => void;
  /** Os status de quem está no círculo (a lista que o servidor mandou a este jogador); sem nenhum, a constante vazia. */
  subjectStatuses: readonly StatusEffect[];
}) {
  // No cartão com a fuga armada, a linha "Escapar…" fica primeiro (cabe no cartão encolhido) e as etiquetas vêm logo depois.
  const tagsAfterPick = card && !!controls.pick;
  const tags = tagsAfterPick ? (
    <InlinePanelStatusTags effects={subjectStatuses} isMaster={false} />
  ) : (
    <PanelStatusTags effects={subjectStatuses} isMaster={false} />
  );
  return (
    <ActionPanelFrame
      notched
      head={
        subject && (
          <ActionHead
            subject={subject}
            tag={subjectIsMine ? { label: "você", tone: "self" } : { label: "alvo", tone: "target" }}
            vitals={vitals}
            targets={targetIds.map(subjectOf)}
            onFocus={onFocus}
          />
        )
      }
      foot={
        showFoot && (
          <FootSendButton
            stretch
            blockedReason={unavailableReason}
            // Indisponível usa aria-disabled (o Tooltip explica); `disabled` não recebe foco nem toque.
            disabled={
              !unavailableReason &&
              sendBlocked({ verdict, canDeclare, statusBlock: { move: !!moveBlockedReason || !!moveHoldReason, attack: !!attackHoldReason } })
            }
            onClick={onDeclare}
          >
            Enviar ação
          </FootSendButton>
        )
      }
    >
      {!tagsAfterPick && tags}
      <ReactionPanel
        targets={controls.targets}
        nameOf={nameOf}
        onQuick={controls.quick}
        onConfigure={controls.configure}
        pick={controls.pick}
        pickFirst={card}
        onCancelPick={controls.cancelPick}
        afterPick={tagsAfterPick && subjectStatuses.length > 0 ? tags : undefined}
      />
      {actorChoices.length > 1 && <ActorPills actors={actorChoices} actorId={actorId} onChoose={onChooseActor} />}
      <ActionComposer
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
        unavailableReason={unavailableReason}
        moveBlockedReason={moveBlockedReason}
        moveHoldReason={moveHoldReason}
        attackHoldReason={attackHoldReason}
        balances={<ActionBalances bars={bars} characterId={actorId} />}
        showDeclare={false}
        collapsible={card}
      />
    </ActionPanelFrame>
  );
}

