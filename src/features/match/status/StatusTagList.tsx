import { memo, useMemo } from "react";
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

/** Linha de etiquetas que quebra; na ordem do diagrama. Lista vazia = nada. */
export default memo(function StatusTagList({
  effects,
  isMaster,
  className,
}: {
  effects: readonly StatusEffect[];
  isMaster: boolean;
  className?: string;
}) {
  const sorted = useMemo(() => sortStatuses([...effects]), [effects]);
  if (sorted.length === 0) return null;
  return (
    <List role="list" aria-label="Status" className={className}>
      {sorted.map((e) => (
        <StatusTag key={e.id} effect={e} dimmed={isMaster && isDimmedForMaster(e)} />
      ))}
    </List>
  );
});
