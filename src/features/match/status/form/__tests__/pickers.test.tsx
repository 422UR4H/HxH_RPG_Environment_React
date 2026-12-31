import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { CharacterRow } from "../characterRow";
import AliasField from "../AliasField";
import WhoSeesField from "../WhoSeesField";
import ApplyToBox from "../ApplyToBox";
import ControllerPicker from "../ControllerPicker";
import StatusPicker from "../StatusPicker";
import { mockPointer } from "../../../../../test/mockPointer";
import { PICKER_GROUPS } from "../../statusForm";

const rows: CharacterRow[] = [
  { characterId: "c1", name: "Gon", className: "Hunter", isNpc: false },
  { characterId: "c2", name: "Bandido", className: "Capanga", isNpc: true },
  { characterId: "c3", name: "Kurapika", className: "Chain", isNpc: false },
];

describe("AliasField", () => {
  let restore = () => {};
  beforeEach(() => localStorage.clear());
  afterEach(() => restore());

  it("without a mouse: closed, Digitar opens and focuses the field", async () => {
    restore = mockPointer("touch");
    const onChange = vi.fn();
    render(<AliasField alias="" suggestions={["Amarrado"]} onChange={onChange} />);
    expect(screen.getByText("Apelido do status")).toBeInTheDocument();
    expect(screen.getByText("(opcional)")).toBeInTheDocument();
    expect(screen.queryByRole("textbox")).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: /Digitar/ }));
    expect(screen.getByRole("textbox", { name: "Apelido do status" })).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "Apelido do status" })).toHaveFocus();
    expect(screen.getByRole("button", { name: /Fechar/ })).toHaveAttribute("aria-expanded", "true");
  });

  it("without a mouse: Digitar, Fechar, Digitar toggles text, aria-expanded and focus, keeping the alias", async () => {
    restore = mockPointer("touch");
    render(<AliasField alias="Meu apelido" suggestions={[]} onChange={() => {}} />);
    const btn = screen.getByRole("button", { name: /Fechar/ });
    expect(btn).toHaveAttribute("aria-expanded", "true");
    expect(btn).toHaveAttribute("aria-controls", screen.getByRole("textbox").id);
    await userEvent.click(btn);
    const closed = screen.getByRole("button", { name: /Digitar/ });
    expect(closed).toHaveAttribute("aria-expanded", "false");
    expect(closed).toHaveFocus();
    expect(screen.queryByRole("textbox")).toBeNull();
    expect(screen.getByText("Meu apelido")).toBeInTheDocument();
    await userEvent.click(closed);
    expect(screen.getByRole("textbox")).toHaveValue("Meu apelido");
    expect(screen.getByRole("textbox")).toHaveFocus();
    expect(screen.getByRole("button", { name: /Fechar/ })).toBeInTheDocument();
  });

  it("uses the status title size (17px) in the field and in the collapsed text, with no margin-bottom on the field", async () => {
    restore = mockPointer("touch");
    render(<AliasField alias="Meu apelido" suggestions={[]} onChange={() => {}} />);
    const input = screen.getByRole("textbox");
    expect(input).toHaveStyle({ fontSize: "17px" });
    expect(parseFloat(getComputedStyle(input).marginBottom || "0")).toBe(0);
    const label = screen.getByText(/Apelido do status/, { selector: "div" });
    expect(parseFloat(getComputedStyle(label).marginBottom || "0")).toBe(0);
    await userEvent.click(screen.getByRole("button", { name: /Fechar/ }));
    const line = screen.getByText("Meu apelido");
    expect(line).toHaveStyle({ fontSize: "17px" });
    expect(["", "auto"]).toContain(getComputedStyle(line).height);
    expect(getComputedStyle(line).lineHeight).toBe("1.35");
  });

  it("without a mouse: the hidden alias line shows only for text that is not a suggestion", async () => {
    restore = mockPointer("touch");
    const view = render(<AliasField alias="Amarrado" suggestions={["Amarrado"]} onChange={() => {}} />);
    await userEvent.click(screen.getByRole("button", { name: /Fechar/ }));
    // A pílula marcada já mostra o apelido: só ela, sem linha extra.
    expect(screen.getAllByText("Amarrado")).toHaveLength(1);
    view.unmount();
    render(<AliasField alias="Outro" suggestions={["Amarrado"]} onChange={() => {}} />);
    expect(screen.queryByText("Outro")).toBeNull(); // aberto: só o valor do campo
    await userEvent.click(screen.getByRole("button", { name: /Fechar/ }));
    expect(screen.getByText("Outro")).toBeInTheDocument();
  });

  it("without a mouse: every new screen starts closed again, even after Digitar was used", async () => {
    restore = mockPointer("touch");
    const first = render(<AliasField alias="" suggestions={[]} onChange={() => {}} />);
    await userEvent.click(screen.getByRole("button", { name: /Digitar/ }));
    first.unmount();
    render(<AliasField alias="" suggestions={[]} onChange={() => {}} />);
    expect(screen.queryByRole("textbox")).toBeNull();
    expect(screen.getByRole("button", { name: /Digitar/ })).toBeInTheDocument();
    expect(localStorage.getItem("statusAliasTyping")).toBeNull();
  });

  it("clears the old R11 memory key on load and no longer honours it", async () => {
    restore = mockPointer("touch");
    localStorage.setItem("statusAliasTyping", "1");
    vi.resetModules();
    const { default: FreshAliasField } = await import("../AliasField");
    expect(localStorage.getItem("statusAliasTyping")).toBeNull();
    localStorage.setItem("statusAliasTyping", "1");
    render(<FreshAliasField alias="" suggestions={[]} onChange={() => {}} />);
    expect(screen.queryByRole("textbox")).toBeNull();
  });

  it("with a mouse: open, no Digitar", () => {
    restore = mockPointer("mouse");
    render(<AliasField alias="" suggestions={[]} onChange={() => {}} />);
    expect(screen.getByRole("textbox")).toBeInTheDocument();
    expect(screen.getByRole("textbox")).not.toHaveFocus();
    expect(screen.queryByRole("button", { name: /Digitar/ })).toBeNull();
  });

  it("with an alias already filled: open even without a mouse", () => {
    restore = mockPointer("touch");
    render(<AliasField alias="Amarrado" suggestions={[]} onChange={() => {}} />);
    expect(screen.getByRole("textbox")).toHaveValue("Amarrado");
  });

  it("a suggestion pill picks the text; tapping again clears it", async () => {
    restore = mockPointer("mouse");
    const onChange = vi.fn();
    const { rerender } = render(<AliasField alias="" suggestions={["Amarrado", "Algemado"]} onChange={onChange} />);
    await userEvent.click(screen.getByRole("button", { name: "Amarrado" }));
    expect(onChange).toHaveBeenLastCalledWith("Amarrado");
    rerender(<AliasField alias="Amarrado" suggestions={["Amarrado", "Algemado"]} onChange={onChange} />);
    expect(screen.getByRole("button", { name: "Amarrado" })).toHaveAttribute("aria-pressed", "true");
    await userEvent.click(screen.getByRole("button", { name: "Amarrado" }));
    expect(onChange).toHaveBeenLastCalledWith("");
  });
});

describe("WhoSeesField", () => {
  it("marks the default option of the kind with 'padrão'", () => {
    const { rerender } = render(<WhoSeesField kind="restrained" value="everyone" onChange={() => {}} />);
    expect(screen.getByRole("radio", { name: /Todos/ })).toHaveTextContent("padrão");
    expect(screen.getByRole("radio", { name: /Mestre e alvo/ })).not.toHaveTextContent("padrão");
    rerender(<WhoSeesField kind="paralyzed" value="ownerAndMaster" onChange={() => {}} />);
    expect(screen.getByRole("radio", { name: /Mestre e alvo/ })).toHaveTextContent("padrão");
    expect(screen.getByRole("radio", { name: /Todos/ })).not.toHaveTextContent("padrão");
    expect(screen.getAllByText("padrão")).toHaveLength(1);
  });

  it("puts the help behind a ? next to the label, and the eye line only with Escolher", async () => {
    const onChange = vi.fn();
    const help = "Quem enxerga este status daqui para frente. Para mostrar a todos o que ficou escondido, use Revelar, no histórico.";
    const { rerender } = render(<WhoSeesField kind="paralyzed" value="masterOnly" onChange={onChange} />);
    expect(screen.getByText("Quem vê")).toBeInTheDocument();
    const mark = screen.getByRole("button", { name: "Ajuda: Quem vê" });
    expect(mark).toHaveAccessibleDescription(help);
    expect(screen.queryByRole("tooltip", { hidden: true })).toBeNull();
    await userEvent.hover(mark);
    expect(screen.getByRole("tooltip", { hidden: true })).toHaveTextContent(help);
    await userEvent.unhover(mark);
    expect(screen.queryByRole("tooltip", { hidden: true })).toBeNull();
    await userEvent.tab();
    expect(screen.getByRole("tooltip", { hidden: true })).toHaveTextContent(help);
    expect(screen.queryByText(/veem os status aplicados/)).toBeNull();
    await userEvent.click(screen.getByRole("radio", { name: "Escolher" }));
    expect(onChange).toHaveBeenLastCalledWith("choose");
    rerender(<WhoSeesField kind="paralyzed" value="choose" onChange={onChange} />);
    expect(screen.getByText(/Marcados com/)).toHaveTextContent("Marcados com veem os status aplicados.");
  });
});

describe("ApplyToBox", () => {
  const base = { rows, recipientIds: [] as string[], seers: [] as string[], showSeers: false, alreadyHasIds: [] as string[] };

  it("summarises the names and the count; opens the list inside the box", async () => {
    render(<ApplyToBox {...base} recipientIds={["c1", "c3"]} onChange={() => {}} />);
    expect(screen.getByText("Aplicar em")).toBeInTheDocument();
    expect(screen.getByText("Gon, Kurapika")).toBeInTheDocument();
    expect(screen.getByText("2 personagens")).toBeInTheDocument();
    expect(screen.queryByText("Personagem")).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: /Aplicar em/ }));
    expect(screen.getByText("Personagem")).toBeInTheDocument();
    expect(screen.getByText("Recebe")).toBeInTheDocument();
    expect(screen.queryByText("Vê")).toBeNull();
  });

  it("toggles a recipient and brings a player's eye along", async () => {
    const onChange = vi.fn();
    render(<ApplyToBox {...base} defaultOpen onChange={onChange} />);
    await userEvent.click(screen.getByRole("checkbox", { name: "Recebe Gon" }));
    expect(onChange).toHaveBeenLastCalledWith({ recipientIds: ["c1"], seers: ["c1"] });
    await userEvent.click(screen.getByRole("checkbox", { name: "Recebe Bandido" }));
    expect(onChange).toHaveBeenLastCalledWith({ recipientIds: ["c2"], seers: [] });
  });

  it("shows the eye column only with Escolher; NPC gets the badge instead of the eye", async () => {
    const onChange = vi.fn();
    render(<ApplyToBox {...base} defaultOpen showSeers seers={["c3"]} onChange={onChange} />);
    expect(screen.getByText("Vê")).toBeInTheDocument();
    expect(screen.getByRole("checkbox", { name: "Vê Kurapika" })).toHaveAttribute("aria-checked", "true");
    expect(screen.queryByRole("checkbox", { name: "Vê Bandido" })).toBeNull();
    expect(screen.getByText("NPC")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("checkbox", { name: "Vê Gon" }));
    expect(onChange).toHaveBeenLastCalledWith({ recipientIds: [], seers: ["c3", "c1"] });
  });

  it("does not let the user mark who already has the status", async () => {
    const onChange = vi.fn();
    render(<ApplyToBox {...base} defaultOpen alreadyHasIds={["c1"]} onChange={onChange} />);
    expect(screen.getByText("já aplicado")).toBeInTheDocument();
    expect(screen.queryByRole("checkbox", { name: "Recebe Gon" })).toBeNull();
    await userEvent.click(screen.getByText("Gon"));
    expect(onChange).not.toHaveBeenCalled();
  });

  it("seers-only mode has no Recebe column", async () => {
    const onChange = vi.fn();
    render(<ApplyToBox {...base} mode="seersOnly" title="Quem vê" defaultOpen showSeers seers={[]} onChange={onChange} />);
    expect(screen.queryByText("Recebe")).toBeNull();
    expect(screen.queryByRole("checkbox", { name: /^Recebe/ })).toBeNull();
    await userEvent.click(screen.getByRole("checkbox", { name: "Vê Gon" }));
    expect(onChange).toHaveBeenLastCalledWith({ recipientIds: [], seers: ["c1"] });
  });
});

describe("ControllerPicker", () => {
  it("is optional, single choice, and tapping again clears it", async () => {
    const onChange = vi.fn();
    const { rerender } = render(<ControllerPicker rows={rows} value={undefined} onChange={onChange} />);
    expect(screen.getByText("Quem controla")).toBeInTheDocument();
    expect(screen.getByText("(opcional)")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("radio", { name: /Kurapika/ }));
    expect(onChange).toHaveBeenLastCalledWith("c3");
    rerender(<ControllerPicker rows={rows} value="c3" onChange={onChange} />);
    expect(screen.queryByRole("radio")).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: /Quem controla/ }));
    expect(screen.getByRole("radio", { name: /Kurapika/ })).toHaveAttribute("aria-checked", "true");
    await userEvent.click(screen.getByRole("radio", { name: /Kurapika/ }));
    expect(onChange).toHaveBeenLastCalledWith(undefined);
  });
});

describe("StatusPicker", () => {
  it.each(["list", "grid"] as const)("keeps each family whole in one labelled group (%s)", (layout) => {
    render(<StatusPicker layout={layout} selectedKey={undefined} hasKeys={new Set()} onPick={() => {}} />);
    for (const group of PICKER_GROUPS) {
      const family = screen.getByRole("group", { name: group.label });
      expect(within(family).getAllByRole("button").map((b) => b.textContent)).toEqual(group.items.map((i) => i.name));
    }
  });
});
