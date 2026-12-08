import { useRef, type ReactNode, type Ref } from "react";
import { GiPadlock } from "react-icons/gi";
import { IoSend } from "react-icons/io5";
import styled, { css } from "styled-components";
import { RAIL_BAR_HEIGHT } from "../../../components/templates/MatchStageTemplate.styles";
import { useResizeObserver } from "../../../hooks/useResizeObserver";
import { colors } from "../../../styles/tokens";
import { NAV_RAISE, notchPath, ORB_SIZE } from "./railNotch";

export type RailNavItem = {
  id: string;
  label: string;
  icon?: ReactNode;
  badge?: number;
  /** Quando definido, substitui o cálculo `id === active && panelOpen` (ex.: "Ficha" marcada com o painel em outra aba). */
  pressed?: boolean;
  /** Anunciado, ainda sem função: desabilitado, com "em breve". */
  comingSoon?: boolean;
  /**
   * Bloqueado por um status (fora de ação): cadeado vermelho e texto apagado, com `aria-disabled`. O toque
   * continua chegando em `onSelect` — quem decide o que mostrar (o motivo, não o painel) é a página.
   */
  locked?: boolean;
  ref?: Ref<HTMLButtonElement>;
};

/** Um item do rodapé que, com o cartão aberto, vira o botão redondo de enviar, encaixado no recorte. */
export type RailNavSend = { itemId: string; label: string; disabled: boolean; onSend: () => void };

/**
 * Um componente só para o rail em pé e o rodapé deitado — o `MatchStageTemplate` decide a
 * orientação por CSS, não um segundo componente. Tocar no item ativo abre/fecha o painel.
 *
 * Com `send` (só no rodapé, com o cartão aberto) é este componente que pinta a barra: o RailZone
 * fica transparente e o recorte em "U" mostra o cartão que passa por trás.
 */
export default function RailNav({
  items,
  active,
  panelOpen,
  onSelect,
  send,
}: {
  items: RailNavItem[];
  active: string;
  panelOpen: boolean;
  onSelect: (id: string) => void;
  send?: RailNavSend;
}) {
  const navRef = useRef<HTMLDivElement>(null);
  const { width } = useResizeObserver(navRef);
  const barHeight = RAIL_BAR_HEIGHT + NAV_RAISE;
  return (
    // Sem largura medida (1º quadro) não há traço: a barra fica pintada, plana, em vez de piscar.
    <Nav ref={navRef} $sending={!!send} $measured={width > 0}>
      {send && width > 0 && (
        <NotchedBar data-rail-bar aria-hidden>
          <path d={notchPath(width, barHeight)} fill={colors.surfaceNav} />
        </NotchedBar>
      )}
      {items.map((item) => {
        if (send && item.id === send.itemId) {
          return (
            <SendButton
              key={item.id}
              type="button"
              aria-label={send.label}
              aria-disabled={send.disabled}
              onClick={() => {
                if (!send.disabled) send.onSend();
              }}
            >
              <Orb aria-hidden>
                <IoSend size={26} />
              </Orb>
              <span>{send.label}</span>
            </SendButton>
          );
        }
        if (item.comingSoon) {
          return (
            <ComingSoonButton key={item.id} type="button" disabled>
              {item.icon && <Icon aria-hidden>{item.icon}</Icon>}
              <span>{item.label}</span>
              <ComingSoonText>em breve</ComingSoonText>
            </ComingSoonButton>
          );
        }
        return (
          <NavButton
            key={item.id}
            ref={item.ref}
            type="button"
            aria-pressed={item.pressed ?? (item.id === active && panelOpen)}
            aria-disabled={item.locked || undefined}
            onClick={() => onSelect(item.id)}
          >
            {item.icon && <Icon aria-hidden>{item.icon}</Icon>}
            <span>{item.label}</span>
            {item.locked && (
              <Lock aria-hidden data-testid="rail-lock">
                <GiPadlock />
              </Lock>
            )}
            {!!item.badge && <Badge>{item.badge}</Badge>}
          </NavButton>
        );
      })}
    </Nav>
  );
}

const Nav = styled.div<{ $sending: boolean; $measured: boolean }>`
  display: flex;
  flex-direction: inherit;
  justify-content: inherit;
  width: 100%;
  height: 100%;
  /* Sem a transição de cor global: o fundo plano sumiria aos poucos por dentro do recorte. */
  ${({ $sending, $measured }) =>
    $sending &&
    css`
      background: ${$measured ? "transparent" : colors.surfaceNav};
      transition: none;
    `}
`;

/*
 * A barra aberta, num traço só. Ancorada no RailZone (o positioned mais próximo): sobe `NAV_RAISE`
 * acima dele. Vem antes dos itens no DOM, e eles são positioned: ficam por cima dela.
 */
const NotchedBar = styled.svg`
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  width: 100%;
  height: ${RAIL_BAR_HEIGHT + NAV_RAISE}px;
  pointer-events: none;
  filter: drop-shadow(0 -3px 6px ${colors.shadowStrong});
`;

const NavButton = styled.button`
  position: relative;
  /* As variáveis vêm do RailZone, que sabe se o rail está deitado, em pé ou no celular deitado. */
  flex: var(--rail-item-flex, 1);
  min-height: var(--rail-item-min-height, auto);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  background: transparent;
  color: ${colors.textPlaceholderStrong};
  font-size: 12px;
  border: none;
  padding: 8px 4px;
  cursor: pointer;

  /* Bloqueado: o texto apaga; "pressionado" (o balão do motivo aberto) volta a acender, como no mockup. */
  &[aria-disabled="true"] {
    color: ${colors.textPlaceholder};
  }

  &[aria-pressed="true"] {
    color: ${colors.textPrimary};
    background: ${colors.surfaceInput};
  }
`;

/* O cadeado: no celular à direita do ícone, vazando para cima; na coluna, no canto do item. As medidas vêm do RailZone. */
const Lock = styled.span`
  position: absolute;
  top: var(--rail-lock-top, -8px);
  left: var(--rail-lock-left, calc(50% + 8px));
  right: var(--rail-lock-right, auto);
  display: flex;
  width: var(--rail-lock-size, 20px);
  height: var(--rail-lock-size, 20px);
  color: ${colors.feedbackDanger};
  pointer-events: none;

  svg {
    width: 100%;
    height: 100%;
    filter: drop-shadow(0 1px 1px ${colors.shadowStrong});
  }
`;

const SendButton = styled(NavButton)`
  justify-content: flex-end;
  padding: 0 4px 8px;
  font-weight: 700;
  color: ${colors.actionConfirm};

  &[aria-disabled="true"] {
    color: ${colors.textPlaceholder};
    cursor: not-allowed;
  }
`;

/* O botão redondo: centro na linha de cima da barra, 10 px abaixo do topo levantado. */
const Orb = styled.span`
  position: absolute;
  top: -${ORB_SIZE / 2}px;
  left: 50%;
  transform: translateX(-50%);
  display: flex;
  align-items: center;
  justify-content: center;
  width: ${ORB_SIZE}px;
  height: ${ORB_SIZE}px;
  border-radius: 50%;
  background: ${colors.surfaceNav};
  box-shadow: 0 3px 10px ${colors.overlayMedium}, inset 0 1px 0 ${colors.overlayHighlight};
`;

const Icon = styled.span`
  font-size: 16px;
  line-height: 1;
`;

/* Ícone e rótulo na altura dos vizinhos: o "em breve" fica fora do fluxo. */
const ComingSoonButton = styled(NavButton)`
  cursor: default;

  & > span {
    opacity: 0.5;
  }
`;

const ComingSoonText = styled.small`
  position: absolute;
  left: 0;
  right: 0;
  bottom: 2px;
  text-align: center;
  color: ${colors.statusComingSoon};
  font-size: 10px;
  line-height: 10px;
`;

const Badge = styled.span`
  position: absolute;
  top: 6px;
  right: calc(50% - 22px);
  min-width: 16px;
  padding: 0 4px;
  border-radius: 999px;
  background: ${colors.brandAccent};
  color: ${colors.textPrimary};
  font-size: 10px;
  line-height: 16px;
`;
