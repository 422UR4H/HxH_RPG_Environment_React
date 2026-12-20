import styled from "styled-components";
import { iconButtonFx } from "../../../styles/iconButtonFx";
import { alpha, colors } from "../../../styles/tokens";
import { Primary } from "./form/ConfirmApplyStep";

export const Controls = styled.div`
  width: min(304px, calc(100vw - 30px));
  min-width: 100%;
  padding: 2px;
  color: ${colors.textPrimary};
  font-variant-numeric: tabular-nums;
`;

const dividerColor = alpha(colors.textPrimary, 0.14);

export const Joint = styled.div<{ $open: boolean }>`
  position: relative;
  height: 1px;
  background: ${dividerColor};
  margin: ${({ $open }) => $open ? 24 : 18}px -8px 13px;
`;

export const Arrow = styled.button.attrs({ type: "button" })`
  /* A imagem atravessa a divisória sem capturar cliques de Aplicar ou do primeiro lápis. */
  position: absolute;
  right: 11px;
  top: -18px;
  width: 44px;
  height: 32px;
  display: grid;
  place-items: center;
  padding: 0;
  border: 0;
  background: none;
  img { width: 38px; pointer-events: none; position: relative; top: -2px; }
  ${iconButtonFx(1.15)}
`;

export const Line = styled.button<{ $active: boolean }>`
  display: grid;
  grid-template-columns: 54px minmax(0, 1fr) minmax(70px, max-content);
  gap: 6px;
  align-items: center;
  min-height: 26px;
  width: 100%;
  padding: 3px 7px;
  font-size: 13px;
  line-height: 16px;
  text-align: left;
  color: ${colors.textPrimary};
  border-radius: 7px;
  background: ${({ $active }) => $active ? alpha(colors.textPrimary, 0.055) : "transparent"};
  border: 1px solid ${({ $active }) => $active ? alpha(colors.textPrimary, 0.25) : "transparent"};
  b { font-weight: 700; }
  &:is(button):hover { border-color: ${colors.borderStrong}; }
`;

export const Reading = styled.span`
  text-align: right;
  white-space: nowrap;
  small { font-size: inherit; color: ${colors.textPlaceholderStrong}; }
`;

export const Track = styled.span<{ $color: string; $applied: boolean }>`
  display: block;
  height: 10px;
  position: relative;
  overflow: hidden;
  border-radius: 5px;
  background: ${colors.surfaceMuted};
  box-shadow: 0 0 0 1px ${colors.shadowStrong};
  span {
    position: absolute;
    top: 0;
    bottom: 0;
    background: ${({ $color }) => $color};
    transition: width 320ms ease-out;
  }
  /* Na confirmação, a prévia encolhe no mesmo ritmo da barra que chega do servidor. */
  .gain, .loss {
    transition-property: left, width;
    transition-duration: ${({ $applied }) => $applied ? "320ms" : "190ms"};
    transition-timing-function: ${({ $applied }) => $applied ? "ease-out" : "cubic-bezier(.2, .7, .3, 1)"};
  }
  .gain { background: color-mix(in srgb, ${({ $color }) => $color}, ${colors.textPrimary} 45%); }
  .loss { background: color-mix(in srgb, ${({ $color }) => $color}, ${colors.shade} 35%); }
  @media (prefers-reduced-motion: reduce) {
    span, .gain, .loss { transition: none; }
  }
`;

export const Editor = styled.div`
  display: grid;
  gap: 8px;
  padding: 10px 2px 0;
`;

export const Confirmation = styled.div`
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  min-height: 40px;
`;

export const Summary = styled.span<{ $color: string }>`
  flex: 1;
  padding-left: 6px;
  font-weight: 600;
  line-height: 1.2;
  b { font-weight: 700; }
  &::before {
    content: "";
    display: inline-block;
    width: 9px;
    height: 9px;
    border-radius: 50%;
    margin-right: 7px;
    vertical-align: 1px;
    background: ${({ $color }) => $color};
    box-shadow: 0 0 0 1px ${alpha(colors.textPrimary, 0.18)};
  }
`;

export const Apply = styled(Primary)`
  position: relative;
  min-height: 34px;
  padding: 6px 17px;
  font-size: 13px;
  &::after { content: ""; position: absolute; inset: -5px 0; }
`;

export const Divider = styled.hr`
  flex: none;
  border: 0;
  height: 1px;
  background: ${dividerColor};
  margin: 9px -8px 4px;
`;
