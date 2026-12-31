import styled from "styled-components";
import CloseButton from "../ions/CloseButton";
import { closeAnchor, CLOSE_OVERHANG, CLOSE_SIZE } from "../../styles/overhangClose";
import { touchArea } from "../../styles/touchArea";
import { iconButtonFx } from "../../styles/iconButtonFx";

type Props = {
  onClose: () => void;
  /** Rótulo acessível; "Fechar" por padrão. */
  label?: string;
  /** Quanto o desenho sobe acima do bloco de referência (px). */
  up?: number;
  /** Quanto passa da borda direita (px); negativo recua para dentro. Ver `closeAnchor`. */
  out?: number;
};

/**
 * O X de fechar de 36 px que vaza para cima e para a direita (regra em `src/components/CLAUDE.md`, "Botões só
 * de ícone vazam"). Fica no canto superior direito do ancestral posicionado mais próximo; para tirar do fluxo
 * ele é absoluto, então o ancestral precisa de `position` e o X nunca muda a altura dele.
 */
export default function OverhangClose({ onClose, label = "Fechar", up = CLOSE_OVERHANG, out = CLOSE_OVERHANG }: Props) {
  return (
    <Button type="button" aria-label={label} onClick={onClose} $up={up} $out={out}>
      <CloseButton alt="" />
    </Button>
  );
}

const Button = styled.button<{ $up: number; $out: number }>`
  ${touchArea}
  ${({ $up, $out }) => closeAnchor({ up: $up, out: $out })}
  z-index: 2;
  padding: 0;
  border: none;
  background: none;
  line-height: 0;
  cursor: pointer;
  ${iconButtonFx(1.15)}

  img { width: ${CLOSE_SIZE}px; height: ${CLOSE_SIZE}px; opacity: 1; }
`;
