import type { ReactNode } from "react";
import styled from "styled-components";
import PieceIcon from "../../../../components/atoms/PieceIcon";
import { alpha, colors } from "../../../../styles/tokens";
import type { CharacterRow } from "./characterRow";

type Props = {
  row: CharacterRow;
  /** Borda verde (linha selecionada). */
  selected?: boolean;
  dimmed?: boolean;
  /** Colunas à direita (caixas, selo "já aplicado"…); cada uma ocupa os 48 px da coluna. */
  children?: ReactNode;
  columns?: number;
};

/** A linha de personagem das listas do formulário: peça de gungi sem emblema, capa de fundo, nome e classe. */
export default function CharacterRowCard({ row, selected = false, dimmed = false, columns = 0, children }: Props) {
  return (
    <Card $selected={selected} $dimmed={dimmed} $columns={columns} data-testid={`status-row-${row.characterId}`}>
      <Cover $url={row.coverUrl ?? undefined} aria-hidden />
      <Who>
        <Piece><PieceIcon avatarUrl={row.avatarUrl} shadow={false} /></Piece>
        <div>
          <Name>{row.name}</Name>
          <ClassName>{row.className}</ClassName>
        </div>
      </Who>
      {children}
    </Card>
  );
}

const Card = styled.div<{ $selected: boolean; $dimmed: boolean; $columns: number }>`
  position: relative;
  display: grid;
  grid-template-columns: 1fr repeat(${({ $columns }) => $columns}, 48px);
  align-items: center;
  height: 56px;
  box-sizing: border-box;
  border-radius: 9px;
  border: 1px solid ${({ $selected }) => ($selected ? colors.actionConfirm : colors.borderInput)};
  background: ${colors.surfaceSidebar};
  opacity: ${({ $dimmed }) => ($dimmed ? 0.5 : 1)};
`;

const Cover = styled.div<{ $url?: string }>`
  position: absolute;
  inset: 0;
  border-radius: 8px;
  overflow: hidden;

  &::before {
    content: "";
    position: absolute;
    inset: 0;
    background: ${({ $url }) => ($url ? `url("${$url}") center / cover` : "none")};
    opacity: 1;
  }
  &::after {
    content: "";
    position: absolute;
    inset: 0;
    /* Sólido atrás da peça e do nome (legibilidade); some à direita para a capa aparecer de verdade. */
    background: linear-gradient(
      90deg,
      ${colors.surfaceSidebar} 30%,
      ${alpha(colors.surfaceSidebar, 0.6)} 55%,
      transparent 100%
    );
  }
`;

const Who = styled.div`
  position: relative;
  display: flex;
  align-items: center;
  gap: 9px;
  padding-left: 6px;
  min-width: 0;
`;

const Piece = styled.div`
  flex: none;
  width: 46px;
  height: 46px;
`;

const Name = styled.b`
  display: block;
  font-size: 13.5px;
  color: ${colors.textPrimary};
`;

const ClassName = styled.small`
  font-size: 11px;
  color: ${colors.textMuted};
`;
