import { createGlobalStyle, css } from "styled-components";
import { alpha, colors } from "./tokens";

export interface ScrollbarPalette {
  track: string;
  thumb: string;
  thumbHover: string;
  /** Anel entre polegar e trilho; também pinta o canto onde as duas barras se cruzam. */
  thumbBorder: string;
}

export const scrollbarPalettes = {
  /** Padrão global: telas escuras (fichas, espaço). */
  dark: {
    track: colors.surfaceDeep,
    thumb: colors.surfaceScrollThumbAccent,
    thumbHover: colors.surfaceScrollThumbAccentHover,
    thumbBorder: colors.surfaceDeep,
  },
  /** Roláveis internos (textarea, listas, modais) no tema escuro: neutro; o vermelho fica só na página. */
  darkInner: {
    track: colors.surfaceDeep,
    thumb: colors.surfaceNeutral,
    thumbHover: colors.surfaceNeutralHover,
    thumbBorder: colors.surfaceDeep,
  },
  /** Telas de campanha/partida: os marrons dos painéis sobre o mapa-múndi. */
  earth: {
    track: colors.surfaceScrollTrack,
    thumb: colors.surfaceInput,
    thumbHover: colors.surfaceScrollThumbHover,
    thumbBorder: colors.surfaceSidebar,
  },
  /** Lista verde do PillSelect: trilho transparente (o fundo é o da pílula) e polegar claro. */
  pill: {
    track: "transparent",
    thumb: colors.overlayLightStrong,
    thumbHover: colors.textPrimary,
    thumbBorder: "transparent",
  },
  /** Páginas sobre o céu (login, cadastro, home): trilho transparente e polegar branco. */
  sky: {
    track: "transparent",
    thumb: colors.textPrimary,
    thumbHover: alpha(colors.textPrimary, 0.85),
    thumbBorder: "transparent",
  },
} as const satisfies Record<string, ScrollbarPalette>;

/** Largura da barra de rolagem estilizada (px); quem reserva respiro para ela importa daqui. */
export const SCROLLBAR_SIZE = 12;

function webkitRules(scopes: string[], p: ScrollbarPalette) {
  const on = (pseudo: string) => scopes.map((s) => `${s}${pseudo}`).join(", ");
  return css`
    ${on("::-webkit-scrollbar")} {
      width: ${SCROLLBAR_SIZE}px;
      height: ${SCROLLBAR_SIZE}px;
    }
    ${on("::-webkit-scrollbar-track")} {
      background: ${p.track};
    }
    ${on("::-webkit-scrollbar-thumb")} {
      background: ${p.thumb};
      border-radius: 6px;
      border: 2px solid ${p.thumbBorder};
      /* O fundo não pinta sob o anel: com anel transparente (sky, pill) o polegar visível
         seria de 12 px em vez dos 8 px das outras paletas. */
      background-clip: padding-box;
    }
    ${on("::-webkit-scrollbar-thumb:hover")} {
      background: ${p.thumbHover};
    }
    ${on("::-webkit-scrollbar-corner")} {
      background: ${p.thumbBorder};
    }
  `;
}

// O `scrollbar-color` padrão fica só para quem não tem os pseudo-elementos (Firefox): no
// Chromium ≥121 ele, quando presente, desliga o `::-webkit-scrollbar` do elemento — e com
// ele o polegar arredondado com anel.

/**
 * Para o `ResetStyle`: `inner` vale para todo elemento rolável da aplicação (textarea, listas,
 * modais); `page` só para a rolagem da página, que fica com o destaque. Quem rola a página é o
 * `#root` (`height: 100%` + `overflow-x: hidden` no ResetStyle; `html` e `body` têm 100dvh e não
 * rolam), então `page` vale para `html` e `#root`. Ambos vencem o `*` por especificidade. No
 * fallback do Firefox, `scrollbar-color` é herdado: o `*` neutro corta a herança e `:root` e
 * `#root` (mais específicos que o `*`) mantêm a página com o destaque.
 */
export const globalScrollbar = (page: ScrollbarPalette, inner: ScrollbarPalette) => css`
  ${webkitRules(["*"], inner)}
  ${webkitRules(["html", "#root"], page)}
  @supports not selector(::-webkit-scrollbar) {
    * {
      scrollbar-color: ${inner.thumb} ${inner.track};
    }
    :root,
    #root {
      scrollbar-color: ${page.thumb} ${page.track};
    }
  }
`;

/** Para um container: troca a paleta dele e de tudo que rola dentro dele. */
export const scopedScrollbar = (p: ScrollbarPalette) => css`
  ${webkitRules(["&", "& *"], p)}
  @supports not selector(::-webkit-scrollbar) {
    scrollbar-color: ${p.thumb} ${p.track};
  }
`;

/**
 * Para um scroller com canto arredondado no topo: o trilho começa `topPx` abaixo da borda de cima,
 * para a barra não entrar no canto (nem ficar por trás de um X que vaza do canto). Use dentro do
 * próprio elemento rolável. Com duas margens, arredonda também o trilho. Funciona com `scopedScrollbar` ou sozinho.
 */
export const scrollbarTrackInset = (topPx: number, bottomPx?: number) => css`
  &::-webkit-scrollbar-track {
    margin-top: ${topPx}px;
    ${bottomPx !== undefined && css`
      margin-bottom: ${bottomPx}px;
      border-radius: 6px;
    `}
  }
`;

/**
 * Para páginas cuja rolagem é a da janela: a barra do viewport pertence ao `html` e ao `#root`
 * (o scroller real), que um container não alcança; `html #root` vence o `#root` do `globalScrollbar`. Use dentro de `createGlobalStyle`, montado só enquanto a página existe;
 * o seletor `html` vence o `*` do `globalScrollbar` (e `html *` o `*` interno dele); no fallback do Firefox, `html:root` empata
 * em especificidade com o `:root` do `globalScrollbar` e, vindo depois, vence.
 */
export const viewportScrollbar = (p: ScrollbarPalette) => css`
  ${webkitRules(["html", "html #root", "html *"], p)}
  @supports not selector(::-webkit-scrollbar) {
    html:root,
    html #root {
      scrollbar-color: ${p.thumb} ${p.track};
    }
  }
`;

/**
 * Barra branca da rolagem da página para as telas sobre o céu (login, cadastro, home). Montado
 * pela própria página: some ao navegar para uma tela escura. Só `html` e `#root` (quem rola a
 * página), como o `globalScrollbar`; `html #root` e `html:root` vencem
 * o `#root` e o `html` dele por especificidade.
 */
export const SkyPageScrollbar = createGlobalStyle`
  ${webkitRules(["html:root", "html #root"], scrollbarPalettes.sky)}
  @supports not selector(::-webkit-scrollbar) {
    html:root,
    html #root {
      scrollbar-color: ${scrollbarPalettes.sky.thumb} ${scrollbarPalettes.sky.track};
    }
  }
`;
