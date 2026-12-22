import styled, { css } from "styled-components";
import { colors } from "../../../styles/tokens";
import { iconButtonFx } from "../../../styles/iconButtonFx";
import { scopedScrollbar, scrollbarPalettes } from "../../../styles/scrollbar";
import { Dialog, Buttons } from "./dialogStyles";
import { Toggles } from "./choiceStyles";

export const Box = styled(Dialog)`
  position: relative;
  width: min(704px, 92vw);
  max-width: none;
  max-height: calc(100dvh - 48px);
  padding: 20px 22px;
  gap: 12px;
  @media (max-width: 650px) { padding: 15px; gap: 10px; }
  @media (max-height: 510px) { padding: 13px 18px; gap: 8px; }
`;

export const Scroll = styled.div`
  ${scopedScrollbar(scrollbarPalettes.earth)}
  overflow: auto;
  padding: 8px;
  min-height: 0;
  margin: -4px -8px;
  overscroll-behavior: contain;
`;

export const Choices = styled.div`
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
  @media (max-width: 650px) { gap: 9px; }
  @media (max-width: 440px) { grid-template-columns: minmax(0, 1fr); }
`;

export const Hint = styled.p`
  font-size: 14px;
  color: ${colors.textMuted};
  line-height: 1.4;
  margin: 12px 0;
  @media (max-height: 510px) { margin: 7px 0; }
`;

export const Expander = styled.button`
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  width: 100%;
  min-height: 44px;
  border: 1px solid ${colors.borderInput};
  border-radius: 8px;
  color: ${colors.textPrimary};
  background: ${colors.surfaceInput};
  font-size: 15px;
  font-weight: 600;
  cursor: pointer;
  img { width: 34px; height: 34px; margin: -6px 0; }
  ${iconButtonFx(1.12)}
`;

const split = css`
  display: grid;
  grid-template-columns: minmax(0, 1fr) 260px;
  gap: 24px;
  @media (max-width: 650px) { grid-template-columns: minmax(0, 1fr); }
`;

export const Columns = styled.div`
  ${split}
  padding-top: 16px;
  @media (max-width: 650px) { gap: 18px; }
  button { min-height: 44px; }
`;

export const SectionTitle = styled.h3`
  margin: 0;
  font-size: 13px;
  font-weight: 600;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: ${colors.textMuted};
  display: flex;
  align-items: center;
  height: 18px;
`;

export const Categories = styled(Toggles)`
  grid-template-columns: 1.2fr 1fr 1fr;
  gap: 6px;
  button {
    padding: 0 4px;
    @media (max-width: 650px) { font-size: 13px; }
  }
`;

const column = css`
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
`;

export const SceneFields = styled.div`
  ${column}
  fieldset {
    border: 0;
    padding: 0;
    margin: 0;
    display: grid;
    gap: 12px;
    min-width: 0;
    &:disabled { opacity: 0.56; }
  }
  textarea { height: 58px; }
  input { width: 100%; min-width: 0; min-height: 44px; }
`;

export const ClockFields = styled.div`
  ${column}
  @media (max-width: 650px) {
    margin: auto;
    width: min(100%, 340px);
    border-top: 1px solid ${colors.borderInput};
    padding-top: 14px;
  }
`;

export const ClockTitle = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 14px;
  font-variant-numeric: tabular-nums;
`;

export const Foot = styled.footer`
  ${split}
  flex-shrink: 0;
  padding-right: var(--gutter, 0px);
  align-items: center;
  border-top: 1px solid ${colors.borderInput};
  padding-top: 14px;

  ${Buttons} {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 10px;
  }
  button { padding: 0 6px; min-height: 44px; }
  span {
    color: ${colors.textMuted};
    font-weight: 600;
    font-size: 14px;
    line-height: 1.4;
    overflow-wrap: anywhere;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }
  @media (max-width: 650px) {
    gap: 6px;
    ${Buttons} { width: min(100%, 340px); margin: auto; }
    button { padding: 10px 4px; }
    span { font-size: 13px; }
  }
`;
