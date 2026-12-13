import { useMemo } from "react";
import type { GridKind } from "../../../types/tacticalMap";
import type { DeclaredAction } from "./combatReducer";
import DeclaredActions from "./DeclaredActions";
import EventStream from "./EventStream";
import type { HistoryRow } from "./historyRows";

/**
 * A aba Histórico das duas telas: as linhas e, no fim, o que este navegador declarou. O rodapé é
 * memorizado e o `pinKey` é texto: com as mesmas linhas e declaradas, o `EventStream` (memo) não
 * re-renderiza — abrir e fechar o Histórico ou a ficha não o toca. `onCancel` e `onReveal` têm de ser estáveis.
 */
export default function HistoryTab({
  rows,
  nameOf,
  gridKind,
  loadFailed,
  declared,
  showActor,
  onCancel,
  onReveal,
}: {
  rows: HistoryRow[];
  nameOf: (id: string) => string;
  gridKind: GridKind;
  loadFailed: boolean;
  declared: DeclaredAction[];
  /** O mestre declara por vários NPCs: cada linha diz de quem é. */
  showActor?: boolean;
  onCancel: (id: string) => void;
  /** Só o mestre: "Revelar" nos eventos de status. Estável. */
  onReveal?: (effectId: string) => void;
}) {
  const footer = useMemo(
    () => (
      <DeclaredActions declared={declared} nameOf={nameOf} gridKind={gridKind} showActor={showActor} onCancel={onCancel} />
    ),
    [declared, nameOf, gridKind, showActor, onCancel],
  );
  return (
    <EventStream
      rows={rows}
      nameOf={nameOf}
      gridKind={gridKind}
      loadFailed={loadFailed}
      pinKey={declared.map((d) => `${d.id}:${d.status}`).join(",")}
      footer={footer}
      onReveal={onReveal}
    />
  );
}
