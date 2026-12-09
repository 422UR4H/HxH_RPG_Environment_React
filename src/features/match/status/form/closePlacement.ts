import { CLOSE_OVERHANG } from "../../../../styles/overhangClose";

/** Respiro interno da folha e sua borda de cima: o X sobe a partir do conteúdo, então conta os dois. */
export const SHEET_PADDING = 14;
export const SHEET_BORDER = 1;
export const WINDOW_BORDER = 1;

/**
 * O X da folha (largura cheia, a borda direita é a da tela): sobe 10 px acima da borda visível da folha e o
 * desenho alinha com a margem direita do conteúdo. Medido a partir do topo do conteúdo (o 1º filho da folha).
 */
export const SHEET_CLOSE = { up: SHEET_PADDING + SHEET_BORDER + CLOSE_OVERHANG, out: 0 };
/** O X da janela: 10 px para fora da borda visível (a borda de 1 px conta), em cima e à direita. */
export const WINDOW_CLOSE = { up: CLOSE_OVERHANG + WINDOW_BORDER, out: CLOSE_OVERHANG + WINDOW_BORDER };
