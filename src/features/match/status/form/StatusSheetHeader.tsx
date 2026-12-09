import type { IconType } from "react-icons";
import styled from "styled-components";
import OverhangClose from "../../../../components/molecules/OverhangClose";
import backArrow from "../../../../assets/icons/setavoltarcomponta.svg";
import { iconButtonFx, iconFxTransition } from "../../../../styles/iconButtonFx";
import { alpha, colors } from "../../../../styles/tokens";
import { SHEET_CLOSE, WINDOW_CLOSE } from "./closePlacement";

type Props = {
  icon: IconType;
  /** Cor da família: só no ícone e no fundo dele (o título é branco). */
  color: string;
  title: string;
  description: string;
  onClose: () => void;
  /** Sem ele, não há Voltar (primeira etapa). */
  onBack?: () => void;
  /**
   * Dentro da janela (e não da folha): o X vaza do canto da janela, não do cabeçalho, e o título cola no topo
   * como o da janela de Aplicar. O X ancora na janela, então o cabeçalho não pode ser posicionado.
   */
  inWindow?: boolean;
};

/** Cabeçalho da folha/janela: Voltar e X alinhados no topo; abaixo, o ícone na altura de título + descrição. */
export default function StatusSheetHeader({ icon, color, title, description, onClose, onBack, inWindow = false }: Props) {
  return (
    <Root $inWindow={inWindow}>
      {onBack && (
        <BackBtn type="button" aria-label="Voltar" onClick={onBack}>
          <img src={backArrow} alt="" />
        </BackBtn>
      )}
      <OverhangClose onClose={onClose} {...(inWindow ? WINDOW_CLOSE : SHEET_CLOSE)} />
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

const Root = styled.div<{ $inWindow: boolean }>`
  /* Folha: referência do Voltar e do X. Janela: sem posição, o X ancora no canto da janela. */
  ${({ $inWindow }) => ($inWindow ? "" : "position: relative;")}
  padding-top: ${({ $inWindow }) => ($inWindow ? 0 : 26)}px;
`;

// O Voltar segue a medida antiga da gaveta (36 px, 10 px para cima do cabeçalho, 8 px para dentro): o
// alinhamento dele com o X é de outra tarefa.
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
