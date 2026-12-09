import styled, { css } from "styled-components";
import { media } from "../../../../styles/breakpoints";
import { alpha, colors } from "../../../../styles/tokens";
import { PICKER_GROUPS, type StatusPickerItem } from "../statusForm";

type Props = {
  selectedKey: string | undefined;
  /** Itens que todos os marcados em "Aplicar em" já têm: apagados, com "já aplicado", não escolhíveis. */
  hasKeys: ReadonlySet<string>;
  onPick: (item: StatusPickerItem) => void;
  /**
   * `grid`: 3 colunas de famílias (janela); `list`: a folha, famílias distribuídas em duas colunas (três no celular
   * deitado). Nas duas, cada família fica inteira numa coluna, com os status empilhados.
   */
  layout: "grid" | "list";
};

/** A lista de status que o mestre pode aplicar, por família (a mesma ordem nas duas telas). */
export default function StatusPicker({ selectedKey, hasKeys, onPick, layout }: Props) {
  return (
    <Root $layout={layout} role="group" aria-label="Status">
      {PICKER_GROUPS.map((group) => (
        <Family key={group.family} $layout={layout} role="group" aria-label={group.label}>
          <FamilyTitle>
            <Dot $color={group.items[0].color} />
            {group.label}
          </FamilyTitle>
          <Items>
            {group.items.map((item) => {
              const Icon = item.icon;
              const has = hasKeys.has(item.key);
              return (
                <Item
                  key={item.key}
                  type="button"
                  $color={item.color}
                  $selected={item.key === selectedKey}
                  $has={has}
                  aria-pressed={item.key === selectedKey}
                  aria-disabled={has || undefined}
                  onClick={has ? undefined : () => onPick(item)}
                >
                  <Icon aria-hidden />
                  <span>{item.name}</span>
                  {has && <Has>já aplicado</Has>}
                </Item>
              );
            })}
          </Items>
        </Family>
      ))}
    </Root>
  );
}

const Root = styled.div<{ $layout: "grid" | "list" }>`
  ${({ $layout }) => ($layout === "grid" ? gridRoot : listRoot)}
`;

const gridRoot = css`
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px 14px;
  align-content: start;
`;

/* Colunas de texto: as famílias correm de cima para baixo e o navegador equilibra as alturas. */
const listRoot = css`
  columns: 2;
  column-gap: 14px;

  ${media.landscapePhone} {
    columns: 3;
  }
`;

/* Uma família nunca começa numa coluna e continua na outra. */
const Family = styled.div<{ $layout: "grid" | "list" }>`
  break-inside: avoid;
  ${({ $layout }) => $layout === "list" && css`
    /* Respiro entre famílias da mesma coluna (as colunas não têm gap vertical). */
    padding-bottom: 14px;
  `}
`;

const FamilyTitle = styled.div`
  display: flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 5px;
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: ${colors.textMuted};
`;

const Dot = styled.i<{ $color: string }>`
  width: 8px;
  height: 8px;
  border-radius: 2px;
  background: ${({ $color }) => $color};
`;

const Items = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 4px;
`;

const Item = styled.button<{ $color: string; $selected: boolean; $has: boolean }>`
  display: flex;
  align-items: center;
  gap: 5px;
  min-height: 30px;
  box-sizing: border-box;
  padding: 4px 8px 4px 4px;
  border: 0;
  border-radius: 7px;
  font-size: 12px;
  text-align: left;
  color: ${colors.textPrimary};
  background: ${({ $color, $selected }) => alpha($color, $selected ? 0.35 : 0.13)};
  box-shadow: inset 3px 0 0 ${({ $color }) => $color};
  outline: ${({ $selected }) => ($selected ? `2px solid ${colors.actionConfirm}` : "none")};
  opacity: ${({ $has }) => ($has ? 0.4 : 1)};
  cursor: ${({ $has }) => ($has ? "default" : "pointer")};

  svg { flex: none; width: 15px; height: 15px; margin-left: 3px; color: ${({ $color }) => $color}; }
`;

const Has = styled.span`
  margin-left: auto;
  font-size: 10px;
  color: ${colors.textMuted};
`;
