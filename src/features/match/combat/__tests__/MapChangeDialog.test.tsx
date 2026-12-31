import { act, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import { colors } from "../../../../styles/tokens";
import { mapFixture } from "../../../../test/fixtures/map";
import { createStoryClockStore } from "../../clock/storyClockStore";
import { noticeText } from "../../clock/clockNotice";
import MapChangeDialog from "../MapChangeDialog";
import MatchTabPanel from "../MatchTabPanel";

vi.mock("../../../../hooks/useMaps", () => ({
  useMaps: () => ({
    data: [
      { ...mapFixture, id: "a", name: "Pátio" },
      { ...mapFixture, id: "b", name: "Caverna" },
      { ...mapFixture, id: "c", name: "Ponte" },
    ],
  }),
}));

type Props = Parameters<typeof MapChangeDialog>[0];
const now = "2026-12-31T14:32:07";
const store = (storyAt: string | null = now, running = false) =>
  createStoryClockStore(
    {
      value: { storyAt, running, limitAt: null, limitReason: "", seq: 1 },
      receivedAt: Date.now(),
      lastChange: null,
      changeSeq: 0,
    },
    { escalate: true },
  );
function setup(over: Partial<Props> = {}) {
  const props: Props = {
    token: "token",
    campaignId: "c",
    mapUuid: "a",
    mapRevision: 2,
    visitedMapUuids: ["a", "b"],
    store: store(),
    roundMode: "Free",
    combatSummary: null,
    lastError: null,
    requestCombatSummary: vi.fn(() => true),
    onCancel: vi.fn(),
    onConfirm: vi.fn(() => true),
    nameOf: (id) => id,
    ...over,
  };
  const view = render(<MapChangeDialog {...props} />);
  return {
    ...props,
    user: userEvent.setup(),
    rerender: (next: Partial<Props>) => view.rerender(<MapChangeDialog {...props} {...next} />),
  };
}
const button = (name: string | RegExp) => screen.getByRole("button", { name });
const click = (name: string | RegExp) => fireEvent.click(button(name));
const expand = () => click(/Cena e Relógio/);
const tooltip = () => screen.queryByRole("tooltip", { hidden: true });

afterEach(() => vi.useRealTimers());

it("explica o bloqueio durante um turno aberto", () => {
  const onChangeMap = vi.fn();
  render(
    <MatchTabPanel
      sceneLabel="Cena"
      onNewScene={vi.fn()}
      canChangeScene={false}
      onEndMatch={vi.fn()}
      endMatchBlockedReason={null}
      mapLabel="Pátio"
      onChangeMap={onChangeMap}
    />,
  );
  expect(button("Trocar mapa")).toHaveAccessibleDescription(/Feche o turno/);
  click("Trocar mapa");
  expect(onChangeMap).not.toHaveBeenCalled();
});

it("distingue o atual, revisitas e destinos novos, envia uma única vez e mostra a recusa", () => {
  const { onConfirm, rerender } = setup({ store: store(now, true) });
  expect(button(/Pátio.*Mapa atual/)).toBeDisabled();
  expect(button("Trocar mapa")).toBeDisabled();
  click(/Caverna.*Visitado/);
  expect(screen.getByText(/Recupera as peças/)).toBeInTheDocument();
  click(/Ponte.*Primeira visita/);
  expect(screen.getByText(/sem peças.*relógio será pausado/)).toBeInTheDocument();
  expand();
  click("Trocar mapa");
  click("Trocar mapa");
  expect(onConfirm).toHaveBeenCalledTimes(1);
  expect(onConfirm).toHaveBeenCalledWith({ mapUuid: "c", expectedRevision: 2 });
  rerender({ lastError: { sentType: "change_map", message: "Mapa obsoleto.", at: 1, code: "stale_map" } });
  expect(screen.getByRole("alert")).toHaveTextContent("Mapa obsoleto.");
  expect(button("Trocar mapa")).toBeEnabled();
  expect(noticeText({ kind: "pause", reason: "map" })).toContain("troca de mapa");
});

it.each(["Escape", "Cancelar", "Fechar"])("descarta sem enviar com %s", async (name) => {
  const { onCancel, onConfirm, user } = setup();
  click(/Ponte/);
  expand();
  click("+1 h");
  if (name === "Escape") await user.keyboard("{Escape}");
  else click(name);
  expect(onCancel).toHaveBeenCalledTimes(1);
  expect(onConfirm).not.toHaveBeenCalled();
});

it.each([{ roundMode: "Race" as const }, { store: store(null) }])(
  "só permite troca simples em disputado ou sem hora",
  (options) => {
    const { onConfirm } = setup(options);
    expect(screen.queryByRole("button", { name: /Cena e Relógio/ })).toBeNull();
    click(/Ponte/);
    click("Trocar mapa");
    expect(onConfirm).toHaveBeenCalledWith({ mapUuid: "c", expectedRevision: 2 });
  },
);

it("groups the scene and clock controls in one collapsible region", () => {
  setup();
  const header = button(/Cena e Relógio/);
  expect(header).toHaveAttribute("aria-expanded", "false");
  expect(screen.queryByLabelText("Horas")).not.toBeInTheDocument();
  expand();
  const region = screen.getByRole("region", { name: "Cena e Relógio" });
  expect(header).toHaveAttribute("aria-controls", region.id);
  expect(within(region).getByRole("radiogroup", { name: "Cena após a troca" })).toBeVisible();
  expect(within(region).getByLabelText("Horas")).toBeVisible();
  expand();
  expect(header).toHaveAttribute("aria-expanded", "false");
  expect(region).not.toBeInTheDocument();
});

it("moves the green highlight to the selected scene only", () => {
  setup();
  expand();
  const options = screen.getAllByRole("radio");
  for (const selected of options) {
    fireEvent.click(selected);
    expect(selected).toBeChecked();
    expect(selected).toHaveStyle({ backgroundColor: colors.brandAccent });
    for (const other of options.filter((o) => o !== selected)) {
      expect(other).not.toHaveStyle({ backgroundColor: colors.brandAccent });
    }
  }
});

it("mantém o resumo e campos de cena e horário ao recolher", () => {
  const { onConfirm } = setup();
  click(/Caverna/);
  expand();
  expect(screen.getByLabelText("Descrição inicial")).toBeDisabled();
  fireEvent.click(screen.getByRole("radio", { name: "Batalha" }));
  fireEvent.change(screen.getByLabelText("Descrição inicial"), { target: { value: " Luta " } });
  fireEvent.change(screen.getByLabelText(/Descrição final/), { target: { value: " Viajamos " } });
  click("+1 h");
  click("+1 min");
  expand();
  expect(screen.getByText("Caverna · Nova cena · +1 h 1 min")).toBeInTheDocument();
  expand();
  expect(screen.getByRole("radio", { name: "Batalha" })).toBeChecked();
  expect(screen.getByLabelText("Descrição inicial")).toHaveValue(" Luta ");
  expect(screen.getByLabelText("Horas")).toHaveValue("15");
  expand();
  click("Trocar mapa");
  expect(onConfirm).toHaveBeenCalledWith({
    mapUuid: "b",
    expectedRevision: 2,
    category: "battle",
    briefInitialDescription: "Luta",
    briefFinalDescription: "Viajamos",
    storyAt: "2026-12-31T15:33:07",
  });
});

it("pede o resumo ao fechar combate, inclui o segundo contado e não congela o relógio", () => {
  const { requestCombatSummary, onConfirm, rerender } = setup({
    scene: { category: "battle", sceneId: "s", briefInitialDescription: "" },
  });
  click(/Caverna/);
  expand();
  fireEvent.click(screen.getByRole("radio", { name: "Roleplay" }));
  expect(requestCombatSummary).toHaveBeenCalledOnce();
  expect(button("Trocar mapa")).toBeDisabled();
  rerender({
    combatSummary: {
      sceneId: "s",
      countedRounds: 2,
      countedSeconds: 2,
      activeRoundCounts: true,
      minimumStoryAt: "2026-12-31T14:32:08",
      hiatuses: [],
    },
  });
  expect(screen.getByText(/2 rounds disputados/)).toBeInTheDocument();
  expect(screen.getByLabelText("Segundos")).toHaveValue("08");
  click("Trocar mapa");
  expect(onConfirm).toHaveBeenCalledWith({
    mapUuid: "b",
    expectedRevision: 2,
    category: "roleplay",
    briefInitialDescription: "",
  });
});

it("explica o limite sem avisar em uma volta válida, inclusive ao toque", async () => {
  const { user } = setup();
  expand();
  const prev = button("Dia anterior");
  expect(prev).toHaveAttribute("aria-disabled", "true");
  await user.hover(prev);
  expect(tooltip()).toHaveTextContent("Não é possível voltar no tempo.");
  await user.unhover(prev);
  click("Próximo dia");
  expect(screen.getByText("01/01/2027")).toBeInTheDocument();
  await user.pointer({ target: prev, keys: "[TouchA]" });
  expect(screen.getByText("31/12/2026")).toBeInTheDocument();
  expect(tooltip()).toBeNull();
  await user.pointer({ target: prev, keys: "[TouchA]" });
  expect(tooltip()).toHaveTextContent("Não é possível voltar no tempo.");
});

it("bloqueia recuo por repetição, teclado, digitação e colagem, permitindo edição parcial", async () => {
  const { user } = setup();
  expand();
  const hours = screen.getByLabelText("Horas");
  await user.click(hours);
  await user.keyboard("{ArrowDown}{PageDown}01");
  expect(hours).toHaveValue("14");
  await user.click(hours);
  await user.paste("10");
  expect(hours).toHaveValue("14");
  await user.click(hours);
  await user.keyboard("1");
  expect(hours).toHaveValue("1");
  await user.keyboard("8");
  expect(hours).toHaveValue("18");
  vi.useFakeTimers();
  click("Próximo dia");
  const prev = button("Dia anterior");
  fireEvent.pointerDown(prev);
  act(() => vi.advanceTimersByTime(900));
  fireEvent.pointerUp(prev);
  expect(screen.getByText("31/12/2026")).toBeInTheDocument();
});

it("confirma o salto longo antes do envio", () => {
  const { onConfirm } = setup();
  click(/Ponte/);
  expand();
  for (let i = 0; i < 3; i++) click("Próximo dia");
  click("Trocar mapa");
  expect(onConfirm).not.toHaveBeenCalled();
  click("Avançar");
  expect(onConfirm).toHaveBeenCalledWith({
    mapUuid: "c",
    expectedRevision: 2,
    storyAt: "2027-01-03T14:32:07",
    confirmLongSkip: true,
  });
});

it("mantém o foco no diálogo e explica o limite por teclado", async () => {
  const { user } = setup();
  expect(button("Fechar")).toHaveFocus();
  await user.tab({ shift: true });
  expect(button("Cancelar")).toHaveFocus();
  expand();
  act(() => button("Dia anterior").focus());
  expect(tooltip()).toHaveTextContent("Não é possível voltar no tempo.");
});

it("acompanha os segundos correndo e envia apenas o avanço explícito", () => {
  vi.useFakeTimers();
  const { onConfirm } = setup({ store: store(now, true) });
  click(/Ponte/);
  expand();
  act(() => vi.advanceTimersByTime(3000));
  expect(screen.getByLabelText("Segundos")).toHaveValue("10");
  click("+1 min");
  act(() => vi.advanceTimersByTime(2000));
  expect(screen.getByText("Ponte · +58 s")).toBeInTheDocument();
  click("Trocar mapa");
  expect(onConfirm).toHaveBeenCalledWith({ mapUuid: "c", expectedRevision: 2, storyAt: "2026-12-31T14:33:10" });
});

it("cancela só a confirmação do salto longo ao pressionar Escape", async () => {
  const { onConfirm, onCancel, user } = setup();
  click(/Ponte/);
  expand();
  for (let i = 0; i < 3; i++) click("Próximo dia");
  click("Trocar mapa");
  expect(within(screen.getByRole("dialog", { name: "Confirmar avanço" })).getByRole("button", { name: "Cancelar" })).toHaveFocus();
  await user.keyboard("{Escape}");
  expect(onCancel).not.toHaveBeenCalled();
  expect(onConfirm).not.toHaveBeenCalled();
  expect(button("Trocar mapa")).toHaveFocus();
});
