import { css } from "styled-components";

/** O desenho pode ser menor que o alvo de toque. */
export const touchArea = css`
  position: relative;
  &::before {
    content: "";
    position: absolute;
    inset: 50% auto auto 50%;
    translate: -50% -50%;
    width: max(100%, 44px);
    height: max(100%, 44px);
  }
`;
