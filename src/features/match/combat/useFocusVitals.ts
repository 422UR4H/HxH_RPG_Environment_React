import { useCharacterSheet } from "../../../hooks/useCharacterSheet";
import type { Participant } from "../../../types/match";
import type { FocusSubject } from "./panelFocus";

export type Vitals = {
  hp?: { current: number; max: number };
  sp?: { current: number; max: number };
};

/** A vida e a stamina de quem está no círculo do painel — só as que quem olha pode ver. */
export function useFocusVitals({
  token,
  subject,
  allowed,
  participants,
  liveHp,
}: {
  token: string;
  subject: FocusSubject | undefined;
  /** Só quem tem acesso às barras deste personagem (o próprio jogador; o mestre, sempre). Parede: sempre. */
  allowed: boolean;
  participants: Participant[];
  liveHp: Record<string, { hp: number; maxHp: number }>;
}): Vitals {
  const characterId = subject?.kind === "character" && allowed ? subject.id : undefined;
  // `undefined` desliga a query: a ficha só é buscada para quem pode ver as barras.
  const { data: sheet } = useCharacterSheet(token, characterId);

  if (!subject) return {};
  if (subject.kind === "wall") {
    // Indestrutível (maxHp 0) não tem barra.
    return subject.maxHp > 0 ? { hp: { current: subject.hp, max: subject.maxHp } } : {};
  }
  if (!allowed) return {};

  const priv = participants.find((p) => p.characterSheet.uuid === subject.id)?.characterSheet.private;
  const live = liveHp[subject.id];
  const hp = live
    ? { current: live.hp, max: live.maxHp }
    : (priv?.health ?? sheet?.status?.health);
  const sp = sheet?.status?.stamina ?? priv?.stamina;
  return {
    ...(hp && { hp: { current: hp.current, max: hp.max } }),
    ...(sp && { sp: { current: sp.current, max: sp.max } }),
  };
}
