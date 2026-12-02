import type { ReactNode } from "react";
import styled from "styled-components";
import avatarPlaceholderUrl from "../../assets/placeholder/avatar.png";
import gungiFrameUrl from "../../assets/icons/gungi.svg";
import { pieceReliefBackground } from "../../styles/pieceRelief";
import { alpha, colors } from "../../styles/tokens";

// A peça do tabuleiro como ícone: a sombra projetada, o aro de gungi, o avatar num círculo a 70% e o
// relevo por cima dele (a mesma pilha das peças do Pixi, `PieceSprite`). Ocupa 100% do pai, que define o
// tamanho (quadrado). Com `children` o conteúdo toma o lugar do avatar, sobre um disco escuro.
export default function PieceIcon({
  avatarUrl,
  shadow = true,
  children,
}: {
  avatarUrl?: string | null;
  /** A sombra projetada no tabuleiro; a peça erguida já tem a dela. */
  shadow?: boolean;
  children?: ReactNode;
}) {
  return (
    <Root>
      {shadow && <Shadow data-testid="piece-shadow" />}
      <Frame src={gungiFrameUrl} alt="" />
      {children ? (
        <Disc>{children}</Disc>
      ) : (
        <Avatar src={avatarUrl ?? avatarPlaceholderUrl} alt="" />
      )}
      <Relief data-testid="piece-relief" aria-hidden />
    </Root>
  );
}

const Root = styled.div`
  position: relative;
  width: 100%;
  height: 100%;
  /* A sombra escala com a peça. */
  container-type: inline-size;
`;

// Um disco cheio e desfocado, como no tabuleiro: o aro não chega à borda da caixa, e um box-shadow
// (que não pinta por dentro) deixaria um anel claro em volta dele.
const Shadow = styled.div`
  position: absolute;
  inset: 0;
  border-radius: 50%;
  background: ${alpha(colors.mapPieceShadow, 0.7)};
  transform: translateY(3.4cqi);
  filter: blur(4cqi);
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

const Relief = styled.div`
  position: absolute;
  top: 15%;
  left: 15%;
  width: 70%;
  height: 70%;
  border-radius: 50%;
  background: ${pieceReliefBackground};
  pointer-events: none;
`;
