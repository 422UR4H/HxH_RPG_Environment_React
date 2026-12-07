import type { IconType } from "react-icons";
import styled from "styled-components";
import CloseButton from "../../../../components/ions/CloseButton";
import backArrow from "../../../../assets/icons/setavoltarcomponta.svg";
import { iconButtonFx, iconFxTransition } from "../../../../styles/iconButtonFx";
import { alpha, colors } from "../../../../styles/tokens";

type Props = {
  icon: IconType;
  /** Cor da família: só no ícone e no fundo dele (o título é branco). */
  color: string;
  title: string;
  description: string;
  onClose: () => void;
  /** Sem ele, não há Voltar (primeira etapa). */
  onBack?: () => void;
};

/** Cabeçalho da folha/janela: Voltar e X alinhados no topo; abaixo, o ícone na altura de título + descrição. */
export default function StatusSheetHeader({ icon, color, title, description, onClose, onBack }: Props) {
  return (
    <Root>
      {onBack && (
        <BackBtn type="button" aria-label="Voltar" onClick={onBack}>
          <img src={backArrow} alt="" />
        </BackBtn>
      )}
      <CloseBtn type="button" aria-label="Fechar" onClick={onClose}>
        <CloseButton />
      </CloseBtn>
      <StatusTitle icon={icon} color={color} title={title} description={description} />
    </Root>
  );
}

/** O bloco ícone + título + descrição (sem Voltar nem X): a janela do desktop o usa sozinho. */
export function StatusTitle({ icon: Icon, color, title, description }: Pick<Props, "icon" | "color" | "title" | "description">) {
  return (
    <Title>
      <IconBox $color={color}><Icon aria-hidden /></IconBox>
      <div>
        <Name>{title}</Name>
        <Description>{description}</Description>
      </div>
    </Title>
  );
}

const Root = styled.div`
  position: relative;
  padding-top: 26px;
`;

// Mesma medida do X da gaveta (EdgeDrawer): 36 px, 10 px para fora no topo, 8 px para dentro na lateral.
const barButton = `
  position: absolute;
  top: -10px;
  z-index: 2;
  background: none;
  border: none;
  padding: 0;
  cursor: pointer;
  line-height: 0;
`;

const CloseBtn = styled.button`
  ${barButton}
  right: 8px;
  ${iconButtonFx(1.15)}

  img { width: 36px; height: 36px; opacity: 1; }
`;

const BackBtn = styled.button`
  ${barButton}
  left: 8px;
  ${iconButtonFx(1.05, "brightness(1.1)")}

  img {
    height: 36px;
    width: auto;
    display: block;
    filter: brightness(1.1);
    transition: ${iconFxTransition};
  }
`;

const Title = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
`;

const IconBox = styled.div<{ $color: string }>`
  display: flex;
  align-items: center;
  justify-content: center;
  flex: none;
  width: 44px;
  height: 44px;
  border-radius: 8px;
  background: ${({ $color }) => alpha($color, 0.25)};
  color: ${({ $color }) => $color};

  svg { width: 28px; height: 28px; }
`;

const Name = styled.b`
  display: block;
  font-size: 17px;
  line-height: 1.2;
  color: ${colors.textPrimary};
`;

const Description = styled.small`
  display: block;
  margin-top: 2px;
  font-size: 12.5px;
  color: ${colors.textMuted};
`;
