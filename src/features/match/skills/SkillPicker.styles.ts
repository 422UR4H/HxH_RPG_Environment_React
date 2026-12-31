import styled, { css } from "styled-components";
import { alpha, colors } from "../../../styles/tokens";
export const Dia = styled.div`
  position: relative;
  width: 100%;
  aspect-ratio: 1;
  container-type: inline-size;
`;
export const Light = styled.div`
  position: absolute;
  inset: 0;
  pointer-events: none;
`;
export const Rays = styled.svg`
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  overflow: visible;
  pointer-events: none;
  line {
    stroke-width: 0.8;
    stroke-linecap: round;
  }
  line[data-halo] {
    stroke-width: 4.5;
    opacity: 0.45;
    filter: blur(1.4px);
  }
`;
export const Node = styled.button<{ $on: boolean }>`
  position: absolute;
  width: 18.6%;
  aspect-ratio: 1;
  translate: -50% -50%;
  rotate: 45deg;
  padding: 0;
  border: 0;
  border-radius: 18%;
  background: ${({ $on }) => ($on ? colors.brandAccent : alpha(colors.textPrimary, 0.045))};
  color: ${colors.textPrimary};
  cursor: pointer;
  box-shadow: ${({ $on }) => ($on ? `inset 0 0 0 1px ${colors.actionConfirm}` : "none")};
  &::after {
    content: "";
    position: absolute;
    min-width: 44px;
    min-height: 44px;
    inset: 50% auto auto 50%;
    transform: translate(-50%, -50%);
  }
  > span {
    position: absolute;
    inset: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    rotate: -45deg;
    line-height: 1.05;
    white-space: nowrap;
  }
  b {
    font-size: min(7.4cqi, 24px);
    font-weight: 700;
  }
  i {
    font-style: normal;
    font-size: min(6cqi, 18px);
    font-weight: 600;
    color: ${colors.textMuted};
  }
  &[data-near] {
    background: ${alpha(colors.brandAccent, 0.4)};
    box-shadow: inset 0 0 0 1px ${colors.actionConfirm};
  }
  &:disabled {
    opacity: 0.4;
    cursor: default;
  }
`;
export const Skill = styled.button<{ $on: boolean; $wide: boolean }>`
  display: flex;
  align-items: center;
  gap: 6px;
  min-height: var(--p, 38px);
  padding: 0 var(--px, 8px);
  box-sizing: border-box;
  border: 1px solid ${({ $on }) => ($on ? colors.actionConfirm : "transparent")};
  border-radius: 8px;
  background: ${({ $on }) => ($on ? colors.brandAccent : "transparent")};
  color: ${colors.textPrimary};
  font-size: var(--fs, 14px);
  font-weight: 500;
  line-height: 1.1;
  white-space: nowrap;
  cursor: pointer;
  > i {
    font-style: normal;
    font-weight: 700;
    color: ${({ $on }) => ($on ? colors.textPrimary : colors.textMuted)};
  }
  ${({ $wide }) =>
    $wide &&
    css`
      width: 100%;
      text-align: left;
      > span {
        flex: 1;
      }
    `}&:disabled {
    opacity: 0.4;
    cursor: default;
  }
`;
export const Grp = styled.div<{ $align: "start" | "center" | "end" }>`
  display: flex;
  flex-direction: column;
  align-items: ${({ $align }) => ($align === "center" ? "center" : `flex-${$align}`)};
`;
export const Side = styled.div`
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 4px;
`;
export const Mid = styled.div`
  flex: 1;
  min-width: 0;
  max-width: 320px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: space-between;
`;
export const AroundBox = styled.div`
  display: flex;
  align-items: stretch;
  justify-content: center;
  --fs: 14.5px;
  --px: 7px;
  --p: 44px;
  @media (max-width: 399px) {
    --fs: 13.5px;
    --px: 5px;
  }
  [data-g] {
    border-radius: 10px;
    background: ${alpha(colors.surfaceRecessed, 0.62)};
  }
  &[data-flat] {
    --px: 6px;
    .cap {
      flex-direction: row;
    }
    [data-g]:not(.cap) {
      display: grid;
      grid-template-columns: auto auto;
    }
    [data-end] {
      justify-items: end;
      > :last-child {
        grid-column: 2;
      }
    }
    ${Mid} {
      flex: 0 0 auto;
      margin: 0 5px;
    }
    ${Dia} {
      width: 226px;
    }
  }
  &[data-pc] {
    --p: 34px;
    --fs: 14px;
    ${Mid} {
      max-width: 262px;
    }
  }
`;
export const ListsBox = styled.div<{ $n: number }>`
  display: grid;
  grid-template-columns: repeat(${({ $n }) => $n}, minmax(0, 1fr));
  gap: 12px;
  align-content: start;
  --p: 44px;
  --fs: 14.5px;
  --px: 9px;
  &[data-dense] {
    --p: 34px;
    --fs: 14px;
  }
`;
export const ListHead = styled.div<{ $color: string }>`
  display: flex;
  align-items: center;
  min-height: 28px;
  padding-left: 10px;
  border-radius: 6px;
  background: ${colors.surfaceInput};
  box-shadow: inset 3px 0 0 ${({ $color }) => $color};
  font-size: 13.5px;
  font-weight: 700;
`;
export const ListItems = styled.div`
  display: flex;
  flex-direction: column;
`;
export const PickGrid = styled.div<{ $side: boolean; $flat: boolean }>`
  display: grid;
  gap: 12px;
  align-items: start;
  button {
    scroll-margin: ${({ $flat }: { $flat: boolean }) => ($flat ? 10 : 56)}px 0;
  }
  ${({ $side, $flat }) =>
    $side &&
    css`
      grid-template-columns: minmax(0, 1fr) ${$flat ? "164px" : "210px"};
      gap: ${$flat ? 12 : 18}px;
    `}
`;
