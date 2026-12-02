import { styled } from "styled-components";
import { type ReactNode } from "react";
import Logo from "../ions/Logo";
import RisingClouds from "../atoms/RisingClouds";
import { colors, gradients } from "../../styles/tokens";

interface SignPagesTemplateProps {
  children: ReactNode;
}

export default function SignPagesTemplate({
  children,
}: SignPagesTemplateProps) {
  return (
    <StyledSignTemplates>
      <RisingClouds />
      <div className="sign-column">
        <SignLogo />
        <div className="form-div">{children}</div>
      </div>
    </StyledSignTemplates>
  );
}

// Mesma largura dos campos e do botão (429 px; abaixo de 580 px de janela eles ocupam a coluna
// interna do cartão, 100% menos o padding lateral de cada breakpoint). A largura e a margem vêm das
// variáveis --logo-w e --logo-gap de `.sign-column`: o espaçador que posiciona o cartão usa as mesmas.
const SignLogo = styled(Logo)`
  && {
    width: var(--logo-w);
    flex-shrink: 0;
    grid-row: 2;
    margin-bottom: var(--logo-gap);
  }
`;

export const StyledSignTemplates = styled.div`
  background: ${gradients.signBg};
  /* Contexto de empilhamento: as nuvens (z-index -1) ficam entre o fundo e o cartão. */
  isolation: isolate;
  /* Contêiner só para as unidades cqi das variáveis de .sign-column: a linha do espaçador no
     grid usa --logo-h, e cqi na própria .sign-column resolveria contra a janela. */
  container-type: inline-size;
  display: flex;
  justify-content: center;
  /* Sem max-height: o fundo cresce junto com o conteúdo e cobre a página inteira ao rolar (o
     scroller é o #root; o cinza do html aparecia se o gradiente parasse na altura da janela). */
  min-height: 100vh;
  min-height: 100dvh;
  --page-pad: 30px;
  padding: var(--page-pad);

  /* Cinco linhas: respiro (1fr), logo, cartão, espaçador (trilha minmax(0, L/2)) e respiro (1fr). O espaçador
     vale metade de (logo + margem) = L/2, então o respiro de baixo é L/2 maior que o de cima e o
     centro do cartão fica L/4 abaixo do centro da janela: no meio do caminho entre o cartão
     centralizado (+0) e o conjunto logo + cartão centralizado (+L/2). Em tela baixa os respiros
     encolhem a zero e a página rola sem cortar nada. */
  .sign-column {
    --logo-w: 535px;
    --logo-gap: 30px;
    --logo-h: calc(var(--logo-w) * 222 / 535);
    container-type: inline-size;
    width: 100%;
    max-width: 535px;
    /* Altura definida (janela menos o padding vertical), com min-content como piso: a trilha do
       espaçador só ganha espaço livre de verdade e some quando a página precisa rolar. Com altura
       auto ela valeria sempre L/2 e criaria rolagem vazia. */
    height: calc(100vh - 2 * var(--page-pad));
    height: calc(100dvh - 2 * var(--page-pad));
    min-height: min-content;
    display: grid;
    grid-template-rows: 1fr auto auto minmax(0, calc((var(--logo-h) + var(--logo-gap)) / 2)) 1fr;
    justify-items: center;
  }

  .form-div {
    /* O dourado do anel global some no branco do cartão. */
    --focus-ring: ${colors.actionHighlightOnLight};
    background-color: ${colors.textPrimary};
    grid-row: 3;
    width: 100%;
    border-radius: 24px;
    /* Margem superior = lateral: da borda do cartão até a borda do 1º campo (que tem 429 px). */
    padding: calc((100cqi - 429px) / 2) 30px 30px;

    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 30px;
  }

  a {
    font-size: min(20px, 6vw);
    font-weight: 600;
    line-height: 24px;
    text-align: center;
    color: ${colors.textLinkOnLight};
  }

  /* O link mais largo (20px) ocupa ~262px. Com a barra de rolagem de 12px (o cadastro rola em
     telas baixas), o cartão só o comporta de 346px de janela em diante; abaixo disso ele encolhe
     para continuar numa linha só até 320px. */
  @media (max-width: 345px) {
    a {
      font-size: 17px;
    }
  }

  /* Campos em 100% da coluna interna: a lateral é o padding do cartão. */
  @media (max-width: 580px) {
    .sign-column {
      --logo-w: 100cqi;
    }

    .form-div {
      padding-top: 30px;
    }
  }

  @media (max-width: 480px) {
    --page-pad: 24px;

    .sign-column {
      --logo-w: calc(100cqi - 40px);
      --logo-gap: 20px;
    }

    .form-div {
      padding: 20px 20px 24px;
      border-radius: 16px;
    }
  }

  /* Celular deitado (e janela baixa e larga): logo ao lado do cartão, centrada na vertical. A logo
     encolhe com a janela; os paddings do cartão e o gap apertam para o login caber sem rolar. */
  @media (orientation: landscape) and (max-height: 520px) {
    padding: 8px 24px;
    --page-pad: 8px;

    .sign-column {
      --logo-gap: 0px;
      max-width: 940px;
      grid-template-columns: minmax(0, 1fr) minmax(0, 535px);
      grid-template-rows: 1fr;
      column-gap: 32px;
      align-items: center;
    }

    .sign-column::after {
      display: none;
    }

    .sign-column > img {
      --logo-w: 100%;
      grid-row: 1;
      grid-column: 1;
    }

    .form-div {
      grid-row: 1;
      grid-column: 2;
      padding: 12px 30px;
      gap: 8px;
    }
  }
`;
