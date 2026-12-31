import { touchArea } from "../../../../styles/touchArea";
import type { IconType } from "react-icons";
import styled, { css } from "styled-components";
import OverhangClose from "../../../../components/molecules/OverhangClose";
import backArrow from "../../../../assets/icons/setavoltarcomponta.svg";
import { iconButtonFx, iconFxTransition } from "../../../../styles/iconButtonFx";
import { CLOSE_SIZE } from "../../../../styles/overhangClose";
import { alpha, colors } from "../../../../styles/tokens";
import { BESIDE_CLOSE_ROOM, SHEET_BAR_GAP, SHEET_BAR_HEIGHT, SHEET_CLOSE, WINDOW_CLOSE } from "./closePlacement";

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

/**
 * Cabeçalho da folha/janela. Com Voltar (formulário de aplicar): a faixa do Voltar e do X em cima e, 12 px abaixo
 * do pé do Voltar, o ícone com título + descrição. Sem Voltar (editar, Confira): o ícone e o título sobem para a
 * linha do X, à esquerda dele.
 */
export default function StatusSheetHeader({ icon, color, title, description, onClose, onBack, inWindow = false }: Props) {
  const statusTitle = <StatusTitle icon={icon} color={color} title={title} description={description} />;
  if (onBack) {
    return (
      <div>
        <SheetHeaderBar onBack={onBack} onClose={onClose} />
        <BelowBar>{statusTitle}</BelowBar>
      </div>
    );
  }
  return (
    <BesideClose $inWindow={inWindow}>
      <OverhangClose onClose={onClose} {...(inWindow ? WINDOW_CLOSE : SHEET_CLOSE)} />
      {statusTitle}
    </BesideClose>
  );
}

/**
 * A faixa de cima da folha: Voltar à esquerda (só se houver `onBack`) e X à direita, os dois subindo 10 px acima da folha e alinhados com
 * as margens do conteúdo. Tem só a altura do que sobra deles abaixo do topo do conteúdo (11 px); tem de ser o 1º
 * filho da folha. Sozinha, deixa o título do status rolar com o resto (celular deitado).
 */
export function SheetHeaderBar({ onBack, onClose }: { onBack?: () => void; onClose: () => void }) {
  return (
    <Bar>
      {onBack && (
        <BackBtn type="button" aria-label="Voltar" onClick={onBack}>
          <img src={backArrow} alt="" />
        </BackBtn>
      )}
      <OverhangClose onClose={onClose} {...SHEET_CLOSE} />
    </Bar>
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

const Bar = styled.div`
  position: relative;
  height: ${SHEET_BAR_HEIGHT}px;
`;

const BelowBar = styled.div`
  margin-top: ${SHEET_BAR_GAP}px;
`;

/* Folha: referência do X, e o título deixa a largura dele. Janela: sem posição, o X ancora no canto da janela. */
const BesideClose = styled.div<{ $inWindow: boolean }>`
  ${({ $inWindow }) => !$inWindow && css`
    position: relative;
    padding-right: ${BESIDE_CLOSE_ROOM}px;
  `}
`;

const BackBtn = styled.button`
  ${touchArea}
  position: absolute;
  top: -${SHEET_CLOSE.up}px;
  left: 0;
  z-index: 2;
  background: none;
  border: none;
  padding: 0;
  cursor: pointer;
  line-height: 0;
  ${iconButtonFx(1.05, "brightness(1.1)")}

  img {
    height: ${CLOSE_SIZE}px;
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

/**
 * Tamanho do título do status. O apelido (AliasField) usa o mesmo: ele renomeia o status e aparece no lugar do
 * título; e abaixo de 16 px o Safari do iPhone dá zoom ao focar o campo.
 */
export const STATUS_TITLE_FONT_SIZE = 17;

const Name = styled.b`
  display: block;
  font-size: ${STATUS_TITLE_FONT_SIZE}px;
  line-height: 1.2;
  color: ${colors.textPrimary};
`;

const Description = styled.small`
  display: block;
  margin-top: 2px;
  font-size: 12.5px;
  color: ${colors.textMuted};
`;
