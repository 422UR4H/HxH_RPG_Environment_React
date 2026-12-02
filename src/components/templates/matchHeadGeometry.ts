/*
 * A geometria da cabeça do painel de ação (`ActionHead`), que sai para cima da linha do painel. O CSS
 * dela (cqi do próprio painel) e a conta do que ela cobre do mapa (px medidos) saem daqui.
 */
const CIRCLE_MIN = 104;
const CIRCLE_MAX = 148;
/** Diâmetro do círculo em % da largura do painel. */
const CIRCLE_CQI = 24;
/** Quanto do círculo fica acima da linha do painel (58 de 104). */
export const CIRCLE_RISE = 58 / 104;
/** A sombra do `PieceIcon` abaixo do círculo, em fração do diâmetro. */
export const CIRCLE_SHADOW = 0.12;
/** Folga entre o topo do círculo e o que fica acima dele. */
const CLEARANCE = 6;

/** Só vale dentro do contêiner da cabeça (`Root` do `ActionHead`). */
export const headCircleCss = `clamp(${CIRCLE_MIN}px, ${CIRCLE_CQI}cqi, ${CIRCLE_MAX}px)`;

/** O mesmo diâmetro, para um painel de `width` px. */
export const headCircleSize = (width: number) =>
  Math.min(CIRCLE_MAX, Math.max(CIRCLE_MIN, (width * CIRCLE_CQI) / 100));

/** Quanto a cabeça cobre acima da linha de um painel de `width` px, com folga. */
export const headOverhang = (width: number) => Math.ceil(headCircleSize(width) * CIRCLE_RISE) + CLEARANCE;
