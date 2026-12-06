import type { ReactNode } from "react";
import styled from "styled-components";
import ReactionButtons, { ArmedLine } from "./ReactionButtons";
import { STACKED_ESCAPE_WARNING, buttonOfKind } from "./reactionModel";
import type { ReactionButton, ReactionStatus } from "./reactionModel";
import type { ReactionKind } from "./combatMessages";
import { PanelTitle } from "./panelStyles";

/**
 * A seção "Você é alvo" do painel (D2): os mesmos botões que aparecem ao lado da peça, um
 * grupo por alvo, sempre com o nome. Cobre o alvo sem peça visível e o celular com a peça
 * fora da tela, e é o lugar fixo do estado ("aguardando o mestre"). Sem alvos, nada.
 * O mestre usa a mesma seção pelos NPCs, com outro título — "você" ali não é ele.
 */
export default function ReactionPanel({
  targets,
  nameOf,
  onQuick,
  onConfigure,
  title = "Você é alvo",
  pick,
  pickFirst = false,
  onCancelPick,
  afterPick,
}: {
  targets: Array<{ actorId: string; status: ReactionStatus }>;
  nameOf: (id: string) => string;
  onQuick: (actorId: string, b: ReactionButton) => void;
  onConfigure: (actorId: string, b: ReactionButton) => void;
  title?: string;
  /** A fuga armada (escolhendo a casa no mapa). */
  pick?: { actorId: string; kind: ReactionKind; losesStacked?: boolean } | null;
  /** A linha da fuga armada vem antes de tudo: é o que sobra à vista no cartão encolhido. */
  pickFirst?: boolean;
  onCancelPick?: () => void;
  /** Entra logo depois da linha da fuga armada (só com `pickFirst`; sem linha, abre a seção): as etiquetas de status do cartão. */
  afterPick?: ReactNode;
}) {
  // Sem alvos não há seção, mas a fuga armada ainda carrega as etiquetas: elas nunca somem junto.
  if (targets.length === 0) return afterPick ? <Bare>{afterPick}</Bare> : null;
  const pickButton = pick ? buttonOfKind(pick.kind) : undefined;
  const pickNote = pick?.losesStacked ? STACKED_ESCAPE_WARNING : undefined;
  return (
    <Section aria-label={title}>
      {pickFirst && pickButton && (
        <PickLine>
          <ArmedLine button={pickButton} note={pickNote} onCancel={onCancelPick} />
        </PickLine>
      )}
      {pickFirst && afterPick}
      <PanelTitle>{title}</PanelTitle>
      {targets.map((t) => (
        <ReactionButtons
          key={t.actorId}
          status={t.status}
          name={nameOf(t.actorId)}
          showName
          onQuick={(b) => onQuick(t.actorId, b)}
          onConfigure={(b) => onConfigure(t.actorId, b)}
          armed={pick?.actorId === t.actorId ? pickButton : undefined}
          showArmedLine={!pickFirst}
          armedNote={pickNote}
          onCancelArmed={onCancelPick}
        />
      ))}
    </Section>
  );
}

const Section = styled.section`
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px 12px 0;
`;

/** Sem seção para dar o padding lateral, a fuga armada sem alvos o traz aqui. */
const Bare = styled.div`
  padding: 0 12px;
`;

const PickLine = styled.div`
  font-size: 12px;
`;
