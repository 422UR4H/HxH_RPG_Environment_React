import { memo, useMemo } from "react";
import type { ReactNode } from "react";
import styled from "styled-components";
import type { StatusEffect } from "../combat/combatMessages";
import StatusTag from "./StatusTag";
import { sortStatuses } from "./statusCatalog";
import { isDimmedForMaster } from "./statusVisibility";

const List = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
`;

/**
 * Linha de etiquetas que quebra; na ordem do diagrama. Lista vazia (e sem `after`) = nada.
 * `onSelect` (estável) torna as etiquetas tocáveis; `after` vem no fim da linha (o "＋ status" do mestre).
 */
const StatusTagList = memo(function StatusTagList({
  effects,
  isMaster,
  className,
  onSelect,
  after,
}: {
  effects: readonly StatusEffect[];
  isMaster: boolean;
  className?: string;
  onSelect?: (effectId: string) => void;
  after?: ReactNode;
}) {
  const sorted = useMemo(() => sortStatuses([...effects]), [effects]);
  if (sorted.length === 0 && !after) return null;
  return (
    <List role="list" aria-label="Status" className={className}>
      {sorted.map((e) => (
        <StatusTag key={e.id} effect={e} dimmed={isMaster && isDimmedForMaster(e)} onSelect={onSelect} />
      ))}
      {after}
    </List>
  );
});

export default StatusTagList;

/**
 * Etiquetas no topo do painel de ação. A área rolável do painel não tem padding lateral: cada seção traz o
 * seu (12px), então as etiquetas também. Sem margem embaixo: a seção seguinte já abre com 12px de respiro.
 */
export const PanelStatusTags = styled(StatusTagList)`
  padding: 12px 12px 0;
`;

/** Mesmas etiquetas dentro de uma seção que já tem o padding lateral (a fuga armada): só espaço vertical. */
export const InlinePanelStatusTags = styled(StatusTagList)`
  margin-top: 8px;
`;
