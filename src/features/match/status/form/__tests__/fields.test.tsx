import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { GiBleedingWound } from "react-icons/gi";
import { colors } from "../../../../../styles/tokens";
import { mockPointer } from "../../../../../test/mockPointer";
import { defaultValues, PICKER_ITEMS } from "../../statusForm";
import StatusSheetHeader from "../StatusSheetHeader";
import IntensityStepper, { INTENSITY_MAX } from "../IntensityStepper";
import AffectsToggles from "../AffectsToggles";
import SenseFields from "../SenseFields";
import WeakenedFields from "../WeakenedFields";
import InjuriesGrid from "../InjuriesGrid";
import ConductFields from "../ConductFields";
import StatusFormFields from "../StatusFormFields";

describe("StatusSheetHeader", () => {
  it("shows the title, the description, X and the optional Back", async () => {
    const onClose = vi.fn();
    const onBack = vi.fn();
    render(
      <StatusSheetHeader icon={GiBleedingWound} color="#fff" title="Preso" description="Não se desloca." onClose={onClose} onBack={onBack} />,
    );
    expect(screen.getByText("Preso")).toBeInTheDocument();
    expect(screen.getByText("Não se desloca.")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Fechar" }));
    await userEvent.click(screen.getByRole("button", { name: "Voltar" }));
    expect(onClose).toHaveBeenCalledOnce();
    expect(onBack).toHaveBeenCalledOnce();
  });

  it("has no Back button without onBack", () => {
    render(<StatusSheetHeader icon={GiBleedingWound} color="#fff" title="Preso" description="x" onClose={() => {}} />);
    expect(screen.queryByRole("button", { name: "Voltar" })).toBeNull();
  });
});

describe("IntensityStepper", () => {
  it("starts undefined with the explanation, goes to 1 on plus and back on minus", async () => {
    const onChange = vi.fn();
    const { rerender } = render(<IntensityStepper value={undefined} allowUndefined onChange={onChange} />);
    expect(screen.getByText("Intensidade")).toBeInTheDocument();
    expect(screen.getByText("—")).toBeInTheDocument();
    expect(screen.getByText("Não definida: não se recupera sozinho e segue impedindo até você definir ou tirar.")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Aumentar" }));
    expect(onChange).toHaveBeenLastCalledWith(1);
    rerender(<IntensityStepper value={1} allowUndefined onChange={onChange} />);
    expect(screen.queryByText(/^Não definida/)).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Diminuir" }));
    expect(onChange).toHaveBeenLastCalledWith(undefined);
  });

  it("caps the Intensidade at 1000: plus disabled there, typing 5000 becomes 1000", async () => {
    const restore = mockPointer("mouse");
    try {
      const onChange = vi.fn();
      const { rerender } = render(<IntensityStepper value={1000} onChange={onChange} />);
      expect(INTENSITY_MAX).toBe(1000);
      expect(screen.getByRole("button", { name: "Aumentar" })).toBeDisabled();
      rerender(<IntensityStepper value={1} onChange={onChange} />);
      const input = screen.getByRole("spinbutton", { name: "Intensidade" });
      await userEvent.clear(input);
      await userEvent.type(input, "5000");
      expect(onChange).toHaveBeenLastCalledWith(1000);
      expect(input).toHaveValue("1000");
    } finally {
      restore();
    }
  });

  it("does not go below the minimum when undefined is not allowed", async () => {
    const onChange = vi.fn();
    render(<IntensityStepper value={1} onChange={onChange} />);
    expect(screen.getByRole("button", { name: "Diminuir" })).toBeDisabled();
    await userEvent.click(screen.getByRole("button", { name: "Aumentar" }));
    expect(onChange).toHaveBeenLastCalledWith(2);
  });
});

describe("steppers", () => {
  it("fill the width of their block, with the 40 px height", () => {
    render(<IntensityStepper value={1} onChange={() => {}} />);
    const box = screen.getByRole("group", { name: "Intensidade" });
    expect(box).toHaveStyle({ width: "100%", height: "40px" });
  });

  it("use the neutral button tokens, and the disabled gray instead of opacity", () => {
    render(<IntensityStepper value={1} onChange={() => {}} />);
    const plus = screen.getByRole("button", { name: "Aumentar" });
    const minus = screen.getByRole("button", { name: "Diminuir" });
    expect(plus).toHaveStyle({ background: colors.surfaceInputHover, color: colors.textPrimary });
    expect(minus).toBeDisabled();
    expect(minus).toHaveStyle({ background: colors.surfaceDisabled, color: colors.textDisabledOnDark });
  });
});

describe("AffectsToggles", () => {
  it("toggles each part and keeps the canonical order", async () => {
    const onChange = vi.fn();
    render(<AffectsToggles domains={["attack"]} onChange={onChange} />);
    expect(screen.getByText("Afeta")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Ataque" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "Esquiva" })).toHaveAttribute("aria-pressed", "false");
    await userEvent.click(screen.getByRole("button", { name: "Esquiva" }));
    expect(onChange).toHaveBeenLastCalledWith(["attack", "dodge"]);
    await userEvent.click(screen.getByRole("button", { name: "Ataque" }));
    expect(onChange).toHaveBeenLastCalledWith([]);
  });
});

describe("SenseFields", () => {
  const sense = (over = {}) => ({ ...defaultValues({ kind: "sense", sense: "vision" }), ...over });

  it("impaired shows Desvantagem and Penalidade; nullified hides both", async () => {
    const onChange = vi.fn();
    const { rerender } = render(<SenseFields values={sense()} onChange={onChange} />);
    expect(screen.getByText("Desvantagem")).toBeInTheDocument();
    expect(screen.getByText("Penalidade")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("radio", { name: "Anulado" }));
    expect(onChange).toHaveBeenLastCalledWith({ level: "nullified" });
    rerender(<SenseFields values={sense({ level: "nullified" })} onChange={onChange} />);
    expect(screen.queryByText("Desvantagem")).toBeNull();
    expect(screen.queryByText("Penalidade")).toBeNull();
  });

  it("only Tato has the faces", async () => {
    const onChange = vi.fn();
    const { rerender } = render(<SenseFields values={sense()} onChange={onChange} />);
    expect(screen.queryByText("Faces")).toBeNull();
    rerender(<SenseFields values={sense({ sense: "tact", faces: ["touch"] })} onChange={onChange} />);
    expect(screen.getByText("Faces")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Preempção" }));
    expect(onChange).toHaveBeenLastCalledWith({ faces: ["touch", "preemption"] });
    expect(screen.getByRole("button", { name: "Equilíbrio" })).toBeInTheDocument();
  });

  it("penalty stepper does not go below 0", async () => {
    const onChange = vi.fn();
    render(<SenseFields values={sense({ penalty: 0 })} onChange={onChange} />);
    expect(screen.getByRole("button", { name: "Diminuir" })).toBeDisabled();
    await userEvent.click(screen.getByRole("button", { name: "Aumentar" }));
    expect(onChange).toHaveBeenLastCalledWith({ penalty: 1 });
  });
});

describe("WeakenedFields", () => {
  it("toggles the disadvantage and steps the penalty", async () => {
    const onChange = vi.fn();
    render(<WeakenedFields values={defaultValues({ kind: "weakened", aptitude: "physical" })} onChange={onChange} />);
    expect(screen.getByText("Penalidade")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Desvantagem" }));
    expect(onChange).toHaveBeenLastCalledWith({ disadvantage: false });
    await userEvent.click(screen.getByRole("button", { name: "Aumentar" }));
    expect(onChange).toHaveBeenLastCalledWith({ penalty: 1 });
  });
});

describe("InjuriesGrid", () => {
  it("shows one row per part with Nada, Machucado and Inutilizado", async () => {
    const onChange = vi.fn();
    const v = defaultValues({ kind: "injured" });
    render(<InjuriesGrid values={v} onChange={onChange} />);
    expect(screen.getByText("Como está cada parte")).toBeInTheDocument();
    for (const part of ["Ataque", "Defesa", "Movimento", "Esquiva"]) expect(screen.getByText(part)).toBeInTheDocument();
    expect(screen.getAllByRole("radio", { name: "Nada" })).toHaveLength(4);
    await userEvent.click(screen.getAllByRole("radio", { name: "Inutilizado" })[2]);
    expect(onChange).toHaveBeenLastCalledWith({ injuries: { ...v.injuries, movement: "disabled" } });
  });
});

describe("ConductFields", () => {
  it("edits the conduct (max 255) and toggles Irresistível", async () => {
    const onChange = vi.fn();
    render(<ConductFields values={defaultValues({ kind: "compelled" })} onChange={onChange} />);
    const input = screen.getByRole("textbox", { name: "Conduta" });
    expect(input).toHaveAttribute("maxlength", "255");
    await userEvent.type(input, "a");
    expect(onChange).toHaveBeenLastCalledWith({ conduct: "a" });
    await userEvent.click(screen.getByRole("button", { name: "Irresistível" }));
    expect(onChange).toHaveBeenLastCalledWith({ irresistible: true });
  });
});

describe("StatusFormFields", () => {
  // A posição (lado a lado ou empilhado) é visual: o jsdom não faz container query. Aqui só a ordem no DOM.
  const renderKind = (kind: string, layout: "stack" | "grid") => {
    const item = PICKER_ITEMS.find((i) => i.kind === kind)!;
    render(<StatusFormFields item={item} values={defaultValues(item)} onChange={() => {}} rows={[]} layout={layout} />);
  };
  const before = (a: HTMLElement, b: HTMLElement) =>
    (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;

  it.each(["stack", "grid"] as const)("puts Apelido first, then the kind fields, then Quem vê (%s)", (layout) => {
    renderKind("stupefied", layout);
    const alias = screen.getByText("Apelido do status");
    const intensity = screen.getByText("Intensidade");
    const whoSees = screen.getByText("Quem vê");
    expect(before(alias, intensity)).toBe(true);
    expect(before(intensity, whoSees)).toBe(true);
  });

  it("keeps Paralisado's Intensidade and Afeta between Apelido and Quem vê", () => {
    renderKind("paralyzed", "stack");
    const alias = screen.getByText("Apelido do status");
    const whoSees = screen.getByText("Quem vê");
    for (const label of ["Intensidade", "Afeta"]) {
      const el = screen.getByText(label);
      expect(before(alias, el)).toBe(true);
      expect(before(el, whoSees)).toBe(true);
    }
  });
});
