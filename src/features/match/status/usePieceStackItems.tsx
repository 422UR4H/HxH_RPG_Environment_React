import { useEffect, useMemo } from "react";
import type { ReactNode } from "react";
import type { Piece } from "../../../types/tacticalMap";
import { NO_STATUS_EFFECTS } from "../combat/combatReducer";
import type { StatusEffect } from "../combat/combatMessages";
import { balloonAnchoredItems } from "../combat/anchoredItems";
import type { PieceAnchoredItem } from "../combat/PieceAnchoredLayer";
import type { TableBalloon } from "../combat/useGameTable";
import type { Vitals } from "../combat/useFocusVitals";
import { cellGroups } from "./cellGroups";
import { PieceStack } from "./PieceStack";
import { PieceStatusBox } from "./PieceStatusBox";
import type { BoxGroup } from "./PieceStatusBox";
import { PieceStatusStrip } from "./PieceStatusStrip";
import { statusStripLayout } from "./statusStripLayout";
import { PieceVitalBars } from "./PieceVitalBars";
import { UNKNOWN_PLAYER_NAME } from "./statusVisibility";
import type { StatusOwner } from "./statusVisibility";
import { useStatusBoxOpen } from "./useStatusBoxOpen";

/** Sem barras: a mesma referência, para a página não gerar objeto novo a cada chamada. */
export const NO_VITALS: Vitals = Object.freeze({});
/** Para quem não conhece os nomes dos jogadores (o jogador não vê quem vê o status). */
export const anonymousPlayerName = (): string => UNKNOWN_PLAYER_NAME;

type Args = {
  /** As peças do tabuleiro, as mesmas que o mapa desenha. */
  pieces: Piece[];
  /** A peça que o mapa põe por cima na casa dela (a selecionada). */
  topPieceId?: string;
  statusEffects: Record<string, StatusEffect[]>;
  isMaster: boolean;
  /** Jogador: quem ele enxerga (os próprios + as barras). Fora disso não há faixa nem barras. Mestre: sem. */
  seenIds?: ReadonlySet<string>;
  barsOf: (characterId: string) => Vitals;
  balloons: TableBalloon[];
  nameOf: (id: string) => string;
  ownerOf: (characterId: string) => StatusOwner;
  playerName: (userId: string) => string;
  /** Só o mestre (estável): o lápis de uma linha da caixa. A caixa fecha antes. */
  onEditStatus?: (characterId: string, effectId: string) => void;
  /** Só o mestre (estável): "＋ Aplicar status" da caixa. A caixa fecha antes. */
  onApplyStatus?: (characterId: string) => void;
};

/**
 * O que fica acima de cada peça, num item só por casa: faixa de status (com a caixa aberta por cima),
 * barras e balão da peça de cima. As outras peças da casa que têm balão ganham o próprio item, só com ele.
 * Memorizado: a camada (memo) só re-renderiza quando algum desses dados muda.
 */
export function usePieceStackItems({
  pieces, topPieceId, statusEffects, isMaster, seenIds, barsOf, balloons, nameOf, ownerOf, playerName,
  onEditStatus, onApplyStatus,
}: Args): PieceAnchoredItem[] {
  const { openKey, toggle, close } = useStatusBoxOpen();
  const cells = useMemo(() => cellGroups(pieces, topPieceId), [pieces, topPieceId]);
  // A peça de cima mudou ou saiu da casa: a caixa aberta ficou sem dono e não pode reabrir sozinha depois.
  useEffect(() => {
    if (openKey !== null && !cells.some((c) => c.topId === openKey)) close();
  }, [openKey, cells, close]);

  // Abrir a folha/janela fecha a caixa. Só existem no mestre.
  const onEdit = useMemo(
    () => (isMaster && onEditStatus ? (characterId: string, effectId: string) => { close(); onEditStatus(characterId, effectId); } : undefined),
    [isMaster, onEditStatus, close],
  );
  const onApply = useMemo(
    () => (isMaster && onApplyStatus ? (characterId: string) => { close(); onApplyStatus(characterId); } : undefined),
    [isMaster, onApplyStatus, close],
  );

  return useMemo(() => {
    const balloonNodes = new Map<string, ReactNode>(balloonAnchoredItems(balloons).map((b) => [b.characterId, b.node as ReactNode]));
    const effectsOf = (id: string): readonly StatusEffect[] =>
      !seenIds || seenIds.has(id) ? (statusEffects[id] ?? NO_STATUS_EFFECTS) : NO_STATUS_EFFECTS;

    const items: PieceAnchoredItem[] = [];
    for (const { topId, memberIds } of cells) {
      const effects = effectsOf(topId);
      const extraCount = memberIds.slice(1).reduce((sum, id) => sum + effectsOf(id).length, 0);
      const vitals = !seenIds || seenIds.has(topId) ? barsOf(topId) : {};
      const hasBars = !!(vitals.hp || vitals.sp);
      const hasStrip = effects.length + extraCount > 0;
      const balloon = balloonNodes.get(topId);
      if (hasStrip || hasBars) {
        const open = openKey === topId;
        // Fora do `node`: a camada o chama a cada quadro de pan/zoom, e uma função nova derrubaria o memo da faixa.
        const onToggle = () => toggle(topId);
        const groups: BoxGroup[] = open
          ? memberIds.map((id) => ({ characterId: id, name: nameOf(id), effects: effectsOf(id), owner: ownerOf(id) }))
          : [];
        items.push({
          key: `stack-${topId}`,
          characterId: topId,
          placement: "above",
          raised: open,
          node: (radius) => {
            const { chip, scale } = statusStripLayout(radius);
            return (
            <PieceStack
              anchorKey={topId}
              strip={hasStrip && (
                <PieceStatusStrip
                  effects={effects}
                  extraCount={extraCount}
                  compact={2 * radius < chip}
                  scale={scale}
                  isMaster={isMaster}
                  label={nameOf(topId)}
                  expanded={open}
                  onToggle={onToggle}
                />
              )}
              box={open && <PieceStatusBox groups={groups} isMaster={isMaster} playerName={playerName} onEdit={onEdit} onApply={onApply} />}
              bars={hasBars && <PieceVitalBars vitals={vitals} radius={radius} />}
              balloon={balloon}
            />
            );
          },
        });
        balloonNodes.delete(topId);
      }
    }
    // Balão de quem não ganhou item acima (peça de baixo da casa, ou sem faixa nem barras).
    for (const [characterId, balloon] of balloonNodes) {
      items.push({ key: `stack-${characterId}`, characterId, placement: "above", node: <PieceStack balloon={balloon} /> });
    }
    return items;
  }, [cells, statusEffects, isMaster, seenIds, barsOf, balloons, nameOf, ownerOf, playerName, openKey, toggle, onEdit, onApply]);
}
