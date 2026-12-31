import { useLayoutEffect, useRef, useState } from "react";
import styled from "styled-components";
import { useLatestCallback } from "../../../../hooks/useLatestCallback";
import { media } from "../../../../styles/breakpoints";
import SkillPicker from "../../skills/SkillPicker";
import type { SkillSubject } from "../../skills/skillSubjects";
import type { StatusFormValues } from "../statusForm";
import StatusLayer, { FormScrollBody, WindowBody, WindowClose, WindowHead } from "./StatusLayer";
import { SheetHeaderBar } from "./StatusSheetHeader";

const TITLE = "Teste para se recuperar";
type Change = (patch: Partial<StatusFormValues>) => void;

/** Mantém o formulário montado sob o seletor para conservar a rolagem e o rascunho. */
export function useRecoveryPicker(asSheet: boolean, values: StatusFormValues | null, onChange: Change, onClose: () => void) {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const openTest = (button: HTMLButtonElement) => {
    trigger.current = button;
    setOpen(true);
  };
  useLayoutEffect(() => {
    if (!open) {
      trigger.current?.focus({ preventScroll: true });
      trigger.current = null;
    }
  }, [open]);
  const back = () => setOpen(false);
  const pick = useLatestCallback((recoveryTest: SkillSubject) => {
    onChange({ recoveryTest });
    back();
  });
  if (!open || !values) return { openTest };
  const picker = (
    <StatusLayer asSheet={asSheet} width={800} label={TITLE} onDismiss={asSheet ? onClose : back}>
      {asSheet ? (
        <>
          <SheetHeaderBar onBack={back} onClose={onClose} />
          <FormScrollBody>
            <Big>{TITLE}</Big>
            <SkillPicker value={values.recoveryTest} onPick={pick} />
          </FormScrollBody>
        </>
      ) : (
        <>
          <WindowHead><Heading>{TITLE}</Heading><WindowClose onClose={back} /></WindowHead>
          <WindowBody><SkillPicker value={values.recoveryTest} onPick={pick} place="roomy" /></WindowBody>
        </>
      )}
    </StatusLayer>
  );
  return { openTest, picker };
}

const Big = styled.div`
  font-size: 17px;
  font-weight: 700;
  ${media.landscapePhone} { position: absolute; top: 10px; left: 130px; right: 70px; }
`;
const Heading = styled.span`font-size: 16px; font-weight: 700;`;
