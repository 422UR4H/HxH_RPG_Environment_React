import { CLOSE_OVERHANG, CLOSE_SIZE } from "../../../../styles/overhangClose";

/** Respiro interno da folha e sua borda de cima: o X sobe a partir do conteúdo, então conta os dois. */
export const SHEET_PADDING = 14;
export const SHEET_BORDER = 1;
export const WINDOW_BORDER = 1;

/**
 * O X da folha (largura cheia, a borda direita é a da tela): sobe 10 px acima da borda visível da folha e o
 * desenho alinha com a margem direita do conteúdo (`out: 0` no 1º filho da folha, que já está dentro do respiro
 * de 14 px). Medido a partir do topo do conteúdo (o 1º filho da folha).
 */
export const SHEET_CLOSE = { up: SHEET_PADDING + SHEET_BORDER + CLOSE_OVERHANG, out: 0 };
/** O X da janela: 10 px para fora da borda visível (a borda de 1 px conta), em cima e à direita. */
export const WINDOW_CLOSE = { up: CLOSE_OVERHANG + WINDOW_BORDER, out: CLOSE_OVERHANG + WINDOW_BORDER };

/**
 * O Voltar da folha sobe o mesmo que o X e tem a mesma altura (36 px); o desenho de `setavoltarcomponta.svg` ocupa
 * o viewBox inteiro (medido: sem folga transparente), então `left: 0` alinha o desenho com a margem esquerda do conteúdo.
 * Abaixo do topo do conteúdo sobram 36 − 25 = 11 px de botão: é a altura da faixa que reserva o Voltar e o X.
 */
export const SHEET_BAR_HEIGHT = CLOSE_SIZE - SHEET_CLOSE.up;
/** Respiro entre o pé do Voltar e o topo do ícone do status (pedido do dono: pelo menos 12 px). */
export const SHEET_BAR_GAP = 12;
/** O título ao lado do X (sem Voltar) deixa a largura do X e um respiro, para o nome longo não passar por baixo dele. */
export const BESIDE_CLOSE_ROOM = CLOSE_SIZE + 8;
/**
 * Quanto a folha deixa livre abaixo da barra do topo: o X vaza 10 px acima dela e fica mais 2 px de folga, para o
 * desenho nunca encostar na barra (controle global da mesa, que nenhuma folha cobre).
 */
export const SHEET_TOP_ROOM = CLOSE_OVERHANG + 2;
