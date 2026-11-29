import type { ReactNode } from "react";
import styled from "styled-components";
import avatarPlaceholderUrl from "../../assets/placeholder/avatar.png";
import gungiFrameUrl from "../../assets/icons/gungi.svg";
import { colors } from "../../styles/tokens";

// A peça do tabuleiro como ícone: o aro de gungi com o avatar num círculo a 70% por cima
// (a mesma pilha das peças do Pixi). Ocupa 100% do pai, que define o tamanho (quadrado).
// Com `children` o conteúdo toma o lugar do avatar, sobre um disco escuro.
export default function PieceIcon({
  avatarUrl,
  children,
}: {
  avatarUrl?: string | null;
  children?: ReactNode;
}) {
  return (
    <Root>
      <Frame src={gungiFrameUrl} alt="" />
      {children ? (
        <Disc>{children}</Disc>
      ) : (
        <Avatar src={avatarUrl ?? avatarPlaceholderUrl} alt="" />
      )}
    </Root>
  );
}

const Root = styled.div`
  position: relative;
  width: 100%;
  height: 100%;
`;

const Frame = styled.img`
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
`;

const Avatar = styled.img`
  position: absolute;
  top: 15%;
  left: 15%;
  width: 70%;
  height: 70%;
  object-fit: cover;
  border-radius: 50%;
`;

const Disc = styled.div`
  position: absolute;
  top: 15%;
  left: 15%;
  width: 70%;
  height: 70%;
  border-radius: 50%;
  background: ${colors.mapPieceFallback};
  display: flex;
  align-items: center;
  justify-content: center;
`;
