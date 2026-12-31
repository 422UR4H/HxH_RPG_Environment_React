import { expect, it, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import type { StatusEffect } from "../../combat/combatMessages";
import ReleaseNotices from "../ReleaseNotices";
import { releaseReason } from "../releaseSuggestion";

it("combines reasons and prioritizes death", () => {
  expect(releaseReason(["stunned", "prone"])).toBe("está fora de ação e caído");
  expect(releaseReason(["movedAway"])).toBe("não está mais ao lado");
  expect(releaseReason(["prone", "movedAway"])).toBe("está caído e não está mais ao lado");
  expect(releaseReason(["stunned", "dead", "movedAway"])).toBe("está morto");
});

it("remembers dismissed suggestions through a new snapshot until reasons clear", () => {
  const onRelease = vi.fn();
  function notice(releaseSuggested: StatusEffect["releaseSuggested"]) {
    const held: StatusEffect = {
      id: "r",
      kind: "restrained",
      appliedAt: "",
      params: { by: "character", holderId: "Guarda" },
      releaseSuggested,
    };
    return <ReleaseNotices statusEffects={{ Alvo: [held] }} nameOf={(id) => id} onRelease={onRelease} />;
  }
  const { rerender } = render(notice(["prone"]));
  expect(screen.getByRole("status")).toHaveTextContent("Guarda segura Alvo, mas está caído.");
  fireEvent.click(screen.getByRole("button", { name: "Fechar aviso" }));
  rerender(notice(["prone", "movedAway"]));
  expect(screen.queryByRole("status")).toBeNull();
  rerender(notice([]));
  rerender(notice(["stunned"]));
  fireEvent.click(screen.getByRole("button", { name: "Soltar Alvo" }));
  expect(onRelease).toHaveBeenCalledWith("Alvo", expect.objectContaining({ id: "r" }));
  rerender(notice(undefined));
  expect(screen.queryByRole("status")).toBeNull();
});
