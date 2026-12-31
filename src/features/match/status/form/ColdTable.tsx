import styled, { css } from "styled-components";
import { alpha, colors } from "../../../../styles/tokens";
import StatusTag from "../StatusTag";
import { COLD, WARM, caused, TESTS } from "./coldStatus";
import StatusLayer, { WindowHead, WindowBody, WindowClose } from "./StatusLayer";

// Marca sólida: escala validada (um matiz só, luz crescente, 2:1 no fundo). O véu só tinge a linha.
const MARK5 = [0.42, 0.55, 0.69, 0.84, 1],
  VEIL5 = [0.06, 0.1, 0.14, 0.19, 0.25];
const MARK3 = [0.42, 0.68, 1],
  VEIL3 = [0.07, 0.12, 0.18];
const shortTime = (t: string) =>
  t.replace(" minutos", " min").replace(" minuto", " min").replace(" segundos", " s").replace(" horas", " h");
export default function ColdTable({ pick, onClose }: { pick: string; onClose: () => void }) {
  return (
    <StatusLayer asSheet={false} width={760} label="Tabela do frio" onDismiss={onClose}>
      <WindowHead>
        <WTitle>Tabela do frio</WTitle>
        <WindowClose onClose={onClose} />
      </WindowHead>
      <Clip>
        <TableBody>
          <Block>
            <h3>
              <Dot $color={colors.statusCold} />
              No frio
            </h3>
            <Grid $cols={4} role="table">
              <Tr $head>
                <span>Intensidade</span>
                <span data-ex>Exemplo</span>
                <span>Sobe 1 a cada</span>
                <span>Apaga em</span>
              </Tr>
              {COLD.map((c, i) => (
                <Tr
                  key={c[0]}
                  $on={pick === String(i + 1)}
                  $mark={alpha(colors.statusCold, MARK5[i])}
                  $veil={alpha(colors.statusCold, VEIL5[i])}
                >
                  <b>
                    {i + 1} {c[0]}
                  </b>
                  <span data-ex>{c[1]}</span>
                  <em>{shortTime(c[2])}</em>
                  <em>{shortTime(c[3])}</em>
                </Tr>
              ))}
              <Tr $on={pick === "Nen"}>
                <b>Nen</b>
                <span data-ex>Uma habilidade de gelo</span>
                <em>a escolher</em>
                <em>—</em>
              </Tr>
            </Grid>
            <p>
              “Apaga em” é mais ou menos quando um personagem médio fica inconsciente. Roupa molhada e vento sobem
              a intensidade; roupa de frio desce.
            </p>
          </Block>
          <Block>
            <h3>
              <Dot $color={colors.statusWarmth} />
              Se aquecendo
            </h3>
            <Grid $cols={3} role="table">
              <Tr $head>
                <span>Aquecimento</span>
                <span data-ex>Exemplo</span>
                <span>Desce 1 a cada</span>
              </Tr>
              {WARM.map((c, i) => (
                <Tr
                  key={c[0]}
                  $on={pick === c[0]}
                  $mark={alpha(colors.statusWarmth, MARK3[i])}
                  $veil={alpha(colors.statusWarmth, VEIL3[i])}
                >
                  <b>{c[0]}</b>
                  <span data-ex>{c[1]}</span>
                  <em>{shortTime(c[2])}</em>
                </Tr>
              ))}
            </Grid>
            <p>A cada 5 que a barra desce, sai um efeito, do último para o primeiro. Em zero, o Congelando sai.</p>
          </Block>
          <Block>
            <h3>
              <Dot $color={colors.statusEffectAir} />O que o frio causa
            </h3>
            <Grid $cols={2} role="table">
              <Tr $head>
                <span>Efeito</span>
                <span>Teste para evitar</span>
              </Tr>
              {caused.map((list, i) => (
                <Tr key={i}>
                  <Tags>
                    <b>{i + 1}</b>
                    <div role="list">
                      {list.map((e) => (
                        <StatusTag key={e.id} effect={e} />
                      ))}
                    </div>
                  </Tags>
                  <em>{TESTS[i] ?? "sem teste"}</em>
                </Tr>
              ))}
            </Grid>
            <p>
              A cada subida, ele testa contra a barra. Se falhar, ganha o próximo efeito. A morte vem 30 subidas
              depois de ficar inconsciente.
            </p>
          </Block>
        </TableBody>
      </Clip>
    </StatusLayer>
  );
}
const WTitle = styled.span`
  font-size: 16px;
  font-weight: 700;
`;
const Block = styled.section`
  h3 {
    display: flex;
    align-items: center;
    gap: 7px;
    margin: 0 0 6px;
    font-size: 15px;
    font-weight: 700;
  }
  p {
    margin: 6px 0 0;
    font-size: 12.5px;
    line-height: 1.4;
    color: ${colors.textMuted};
  }
  & + & {
    padding-top: 10px;
    border-top: 1px solid ${colors.borderInput};
  }
`;
const Grid = styled.div<{ $cols: number }>`
  display: grid;
  border-radius: 8px;
  background: ${colors.surfaceRecessed};
  overflow: hidden;
  font-size: 13px;
  line-height: 1.35;
  --c: ${({ $cols }) => ($cols === 4 ? "120px minmax(0,1fr) 90px 80px" : $cols === 3 ? "120px minmax(0,1fr) 90px" : "minmax(0,1fr) 150px")};
  --p: ${({ $cols }) => ($cols === 4 ? "minmax(0,1fr) 72px 60px" : $cols === 3 ? "minmax(0,1fr) 90px" : "minmax(0,1fr) 104px")};
`;
const Dot = styled.i<{ $color: string }>`
  flex: none;
  width: 10px;
  height: 10px;
  border-radius: 3px;
  background: ${({ $color }) => $color};
`;
const Tags = styled.div`
  display: flex;
  align-items: flex-start;
  gap: 6px;
  margin-block: -1px;
  > b {
    min-width: 8px;
    line-height: 22px;
  }
  > div {
    display: flex;
    flex-wrap: wrap;
    gap: 4px;
  }
`;
const Tr = styled.div<{ $head?: boolean; $on?: boolean; $mark?: string; $veil?: string }>`
  position: relative;
  ${({ $mark, $veil }) =>
    $mark &&
    css`
      background: ${$veil};
      box-shadow: inset 6px 0 0 ${$mark};
    `}${({ $on }) =>
    $on &&
    css`
      &::after {
        content: "";
        position: absolute;
        inset: 0;
        border: 2px solid ${colors.actionConfirm};
        border-radius: 4px;
        pointer-events: none;
      }
    `}em {
    font-style: normal;
    font-weight: 600;
  }
  display: grid;
  grid-template-columns: var(--c);
  gap: 2px 10px;
  align-items: center;
  padding: 4px 8px 4px 14px;
  b {
    font-weight: 600;
  }
  span {
    color: ${colors.textMuted};
  }
  & + & {
    border-top: 1px solid ${colors.borderInput};
  }
  ${({ $head }) =>
    $head &&
    css`
      font-size: 11px;
      font-weight: 700;
      align-items: end;
    `}@media(max-width:609px) {
    grid-template-columns: var(--p);
    [data-ex] {
      grid-column: 1/-1;
      order: 9;
      font-size: 12px;
    }
    ${({ $head }) =>
      $head &&
      css`
        [data-ex] {
          display: none;
        }
      `}
  }
`;
const Clip = styled.div`
  display: flex;
  min-height: 0;
  overflow: hidden;
  border-radius: 0 0 13px 13px;
`;
const TableBody = styled(WindowBody)`
  flex: 1;
  gap: 10px;
`;
