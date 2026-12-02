import { useCallback, useState } from "react";
import type { WallType } from "../../../types/tacticalMap";

export type FocusSubject =
  | { kind: "character"; id: string; name: string; avatarUrl?: string }
  | { kind: "wall"; id: string; name: string; wallType: WallType; hp: number; maxHp: number };

/** Quem está no círculo entre os alvos, e quem troca. Um alvo recém-marcado vira o foco. */
export function useFocusedTarget(targets: string[]): [string | undefined, (id: string) => void] {
  const [chosen, setChosen] = useState<string | undefined>(undefined);
  const [seen, setSeen] = useState(targets);
  // Ajuste durante o render (e não em efeito): o foco nunca passa um quadro no alvo velho.
  if (seen.join("\n") !== targets.join("\n")) {
    setSeen(targets);
    const added = targets.filter((id) => !seen.includes(id));
    if (added.length > 0) setChosen(added[added.length - 1]);
  }
  const select = useCallback((id: string) => setChosen(id), []);
  const focused = chosen !== undefined && targets.includes(chosen) ? chosen : targets[0];
  return [focused, select];
}
