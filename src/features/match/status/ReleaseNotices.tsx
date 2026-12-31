import { memo, useState } from "react";
import styled from "styled-components";
import { colors } from "../../../styles/tokens";
import type { StatusEffect } from "../combat/combatMessages";
import { StageNoticeBox } from "./StageNotice";
import { releaseReason } from "./releaseSuggestion";
import { statusColor } from "./statusCatalog";

type Props = {
  statusEffects: Record<string, StatusEffect[]>;
  nameOf: (characterId: string) => string;
  onRelease: (characterId: string, effect: StatusEffect) => void;
};

// O id sobrevive à reconexão. Só desmontar (fim da sugestão) esquece o X.
function Release({
  holder,
  held,
  why,
  effect,
  onRelease,
}: {
  holder: string;
  held: string;
  why: string;
  effect: StatusEffect;
  onRelease: () => void;
}) {
  const [dismissed, setDismissed] = useState(false);
  if (dismissed) return null;
  return (
    <StageNoticeBox
      parts={[
        { text: holder, bold: true },
        { text: " segura " },
        { text: held, bold: true },
        { text: `, mas ${why}.` },
      ]}
      tone={statusColor(effect)}
      action={
        <Go type="button" aria-label={`Soltar ${held}`} onClick={onRelease}>
          Soltar
        </Go>
      }
      onClose={() => setDismissed(true)}
    />
  );
}

function ReleaseNotices({ statusEffects, nameOf, onRelease }: Props) {
  const notices = [];
  for (const [characterId, effects] of Object.entries(statusEffects)) {
    for (const e of effects) {
      if (e.kind !== "restrained" || !e.releaseSuggested?.length || !e.params.holderId) continue;
      notices.push(
        <Release
          key={e.id}
          effect={e}
          holder={nameOf(e.params.holderId)}
          held={nameOf(characterId)}
          why={releaseReason(e.releaseSuggested)}
          onRelease={() => onRelease(characterId, e)}
        />,
      );
    }
  }
  return <>{notices}</>;
}
export default memo(ReleaseNotices);

const Go = styled.button`
  position: relative;
  align-self: flex-start;
  min-height: 36px;
  margin-top: 2px;
  padding: 0 18px;
  border: 0;
  border-radius: 8px;
  background: ${colors.brandAccent};
  color: ${colors.textPrimary};
  font-size: 13.5px;
  font-weight: 700;
  cursor: pointer;
  &::after {
    content: "";
    position: absolute;
    inset: -5px;
  }
`;
