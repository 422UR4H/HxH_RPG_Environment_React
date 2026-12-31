import { useEffect, useLayoutEffect, useRef, useState } from "react";
import ExpandButton from "../../../components/ions/ExpandButton";
import MapCard from "../../../components/molecules/MapCard";
import OverhangClose from "../../../components/molecules/OverhangClose";
import { useBackdropDismiss } from "../../../hooks/useBackdropDismiss";
import { useMaps } from "../../../hooks/useMaps";
import { ClockDateTime, LONG_SKIP_SECONDS, MapTimeEditor } from "../clock/ClockEditor";
import { ClockAdvanceButtons } from "../clock/ClockPanel";
import CombatSummaryBlock from "../clock/CombatSummaryBlock";
import FinalDescriptionField from "../clock/FinalDescriptionField";
import LongSkipConfirm from "../clock/LongSkipConfirm";
import type { CombatSummary } from "../clock/clockMessages";
import { useStoryClockView, type StoryClockStore } from "../clock/storyClockStore";
import { addSeconds, compareStory, diffSeconds, formatDelta, formatTime } from "../clock/storyTime";
import { Segmented } from "../status/form/formControls";
import { useClockPending } from "../clock/useClockAccount";
import { combatErrorText, type WsError } from "./combatErrorMessages";
import type { ChangeMapPayload, RoundMode, SceneCategory, ScenePayload } from "./combatMessages";
import { AccentConfirmButton, Buttons, CancelButton, DialogTitle, ErrorText, Overlay } from "./dialogStyles";
import { SceneInitialDescription } from "./SceneInitialDescription";
import { SCENE_LABEL } from "./sceneLabels";
import {
  Box,
  Categories,
  Choices,
  ClockFields,
  ClockTitle,
  Columns,
  Expander,
  Foot,
  Hint,
  Options,
  SceneFields,
  Scroll,
  SectionTitle,
} from "./MapChangeDialog.styles";

type Props = {
  token: string | null;
  campaignId?: string;
  mapUuid?: string | null;
  mapRevision: number;
  visitedMapUuids?: string[];
  store: StoryClockStore;
  roundMode: RoundMode | "";
  scene?: ScenePayload;
  combatSummary: CombatSummary | null;
  lastError: WsError | null;
  requestCombatSummary: () => boolean;
  nameOf: (id: string) => string;
  clockCancelSeq?: number;
  clockBusy?: boolean;
  onConfirm: (payload: ChangeMapPayload) => boolean | void;
  onCancel: () => void;
};

const sceneLabel = "Cena após a troca";
const categories = [
  { value: "keep", label: "Manter atual" },
  { value: "battle", label: SCENE_LABEL.battle },
  { value: "roleplay", label: SCENE_LABEL.roleplay },
] as const;

// A confirmação de salto longo é uma segunda janela. Só a janela de cima
// recebe Tab. Ao fechar, devolva o foco ao controle que a abriu.
function useDialogFocus(confirming: boolean) {
  const overlay = useRef<HTMLDivElement>(null);
  const submitButton = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => {
    const el = overlay.current!;
    const opener = document.activeElement;
    const buttons = () =>
      Array.from(el.querySelectorAll<HTMLElement>("button:enabled, input:enabled, textarea:enabled")).filter(
        (node) => !node.closest("[hidden], [inert], fieldset:disabled"),
      );
    const onTab = (event: KeyboardEvent) => {
      if (event.key !== "Tab") return;
      const controls = buttons();
      const first = controls[0],
        last = controls[controls.length - 1];
      if (event.shiftKey ? document.activeElement === first : document.activeElement === last) {
        event.preventDefault();
        (event.shiftKey ? last : first)?.focus();
      }
    };
    buttons()[0]?.focus();
    el.addEventListener("keydown", onTab);
    return () => {
      el.removeEventListener("keydown", onTab);
      if (opener instanceof HTMLElement) opener.focus();
    };
  }, []);
  useEffect(() => {
    if (!confirming) return;
    const button = submitButton.current;
    overlay.current?.querySelector<HTMLElement>("[data-clock-confirm] button")?.focus();
    return () => button?.focus();
  }, [confirming]);
  return { overlay, submitButton };
}

/** A página desmonta o diálogo ao cancelar, desconectar ou receber a próxima revisão. */
export default function MapChangeDialog({
  token,
  campaignId,
  mapUuid,
  mapRevision,
  visitedMapUuids = [],
  store,
  roundMode,
  scene,
  combatSummary,
  lastError,
  requestCombatSummary,
  nameOf,
  clockCancelSeq = 0,
  clockBusy = false,
  onConfirm,
  onCancel,
}: Props) {
  const maps = useMaps(token, campaignId);
  const { now, running } = useStoryClockView(store);
  const [expectedRevision] = useState(mapRevision);
  const [destination, setDestination] = useState("");
  const [expanded, setExpanded] = useState(false);
  const [category, setCategory] = useState<SceneCategory | "keep">("keep");
  const [initial, setInitial] = useState("");
  const [final, setFinal] = useState("");
  const [target, setTarget] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [pending, setPending] = useClockPending(clockCancelSeq);
  const [seen, setSeen] = useState(lastError);
  const [error, setError] = useState("");
  const [requested, setRequested] = useState<{ previous: CombatSummary | null; failed: boolean } | null>(null);
  const scroll = useRef<HTMLDivElement>(null);
  const options = useRef<HTMLDivElement>(null);
  const { overlay, submitButton } = useDialogFocus(confirming);
  const backdrop = useBackdropDismiss(onCancel);

  if (lastError !== seen) {
    setSeen(lastError);
    if (lastError?.sentType === "change_map") {
      setPending(false);
      setError(combatErrorText(lastError.code, lastError.message));
    }
    if (requested && lastError?.sentType === "get_combat_summary") {
      setRequested({ ...requested, failed: true });
      setError(combatErrorText(lastError.code, lastError.message));
    }
  }

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (confirming) setConfirming(false);
      else onCancel();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [confirming, onCancel]);

  // O rodapé fica fora da rolagem. Desconta só a largura efetiva da barra,
  // inclusive quando ela aparece ao expandir ou é sobreposta no celular.
  useLayoutEffect(() => {
    const el = scroll.current!;
    const sync = () => el.parentElement?.style.setProperty("--gutter", `${el.offsetWidth - el.clientWidth}px`);
    const observer = new ResizeObserver(sync);
    observer.observe(el);
    sync();
    return () => observer.disconnect();
  }, []);
  useLayoutEffect(() => {
    if (expanded) options.current?.scrollIntoView?.({ block: "nearest" });
  }, [expanded]);

  const selected = maps.data?.find((map) => map.id === destination && map.id !== mapUuid);
  const canEdit = roundMode === "Free" && !!now;
  const changingScene = canEdit && category !== "keep";
  const battle = changingScene && scene?.category === "battle";
  const summary =
    battle && requested && combatSummary !== requested.previous && combatSummary?.sceneId === scene.sceneId
      ? combatSummary
      : null;
  const loading = battle && !summary && !requested?.failed;
  const choose = (next: typeof category) => {
    setCategory(next);
    if (next !== "keep" && scene?.category === "battle" && !requested) {
      const failed = !requestCombatSummary();
      setRequested({ previous: combatSummary, failed });
      if (failed) setError("Sem conexão — não foi possível calcular o combate.");
    }
  };

  // O relógio segue correndo até a confirmação. Sem ajuste explícito, não
  // congele no pedido a hora lida ao abrir a janela nem o mínimo da cena.
  const current = now && summary?.activeRoundCounts ? addSeconds(now, 1) : now;
  const minimum =
    current && summary && compareStory(summary.minimumStoryAt, current) > 0 ? summary.minimumStoryAt : current;
  const at = target && minimum && compareStory(target, minimum) > 0 ? target : minimum;
  if (target && target !== at) setTarget(null);
  const delta = canEdit && at && now ? diffSeconds(at, now) : 0;
  const blocked = !selected || pending || clockBusy || loading || maps.isError;
  const submit = (confirmed: boolean) => {
    if (blocked) return;
    if (delta > LONG_SKIP_SECONDS && !confirmed) {
      setConfirming(true);
      return;
    }
    setConfirming(false);
    const sent = onConfirm({
      mapUuid: selected.id,
      expectedRevision,
      ...(changingScene
        ? {
            category,
            briefInitialDescription: initial.trim(),
            ...(final.trim() ? { briefFinalDescription: final.trim() } : {}),
          }
        : {}),
      ...(canEdit && at && at !== minimum ? { storyAt: at } : {}),
      ...(confirmed ? { confirmLongSkip: true } : {}),
    });
    setPending(sent !== false);
    setError(sent === false ? "Sem conexão — não foi possível trocar o mapa." : "");
  };

  return (
    <Overlay ref={overlay} {...backdrop}>
      <Box role="dialog" aria-modal="true" aria-labelledby="change-map-title" inert={confirming}>
        <OverhangClose onClose={onCancel} />
        <DialogTitle id="change-map-title">Trocar mapa</DialogTitle>
        <Scroll ref={scroll}>
          {maps.isError ? (
            <ErrorText role="alert">
              Não foi possível carregar os mapas.{" "}
              <CancelButton onClick={() => void maps.refetch()}>Tentar de novo</CancelButton>
            </ErrorText>
          ) : maps.isPending ? (
            <Hint role="status">Carregando mapas…</Hint>
          ) : !maps.data?.length ? (
            <Hint>Nenhum mapa cadastrado na campanha.</Hint>
          ) : (
            <Choices>
              {maps.data.map((map) => (
                <MapCard
                  key={map.id}
                  map={map}
                  selected={destination === map.id}
                  current={map.id === mapUuid}
                  tag={
                    map.id === mapUuid
                      ? "Mapa atual"
                      : visitedMapUuids.includes(map.id)
                        ? "Visitado"
                        : "Primeira visita"
                  }
                  onClick={() => setDestination(map.id)}
                />
              ))}
            </Choices>
          )}
          <Hint>
            {!selected
              ? "Os mapas visitados mantêm o último estado salvo."
              : visitedMapUuids.includes(selected.id)
                ? "Recupera as peças, paredes e a exploração da última visita."
                : "Primeira visita. O mapa entra sem peças."}
            {running && " O relógio será pausado."}
          </Hint>
          {canEdit && now && minimum && at ? (
            <Options ref={options}>
              <Expander
                id="change-map-toggle"
                type="button"
                aria-expanded={expanded}
                aria-controls={expanded ? "change-map-options" : undefined}
                onClick={() => setExpanded((open) => !open)}
              >
                Cena e Relógio <ExpandButton isExpanded={expanded} />
              </Expander>
              {expanded && (
                <Columns id="change-map-options" aria-labelledby="change-map-toggle">
                  <SceneFields>
                    <SectionTitle>{sceneLabel}</SectionTitle>
                    <Categories>
                      <Segmented ariaLabel={sceneLabel} items={categories} value={category} onChange={choose} />
                    </Categories>
                    {loading && <Hint role="status">Calculando o combate…</Hint>}
                    {summary && <CombatSummaryBlock summary={summary} nameOf={nameOf} />}
                    <fieldset disabled={!changingScene}>
                      <FinalDescriptionField
                        id="arrival-final"
                        label="Descrição final"
                        value={final}
                        onChange={setFinal}
                      />
                      <SceneInitialDescription id="arrival-initial" value={initial} onChange={setInitial} />
                    </fieldset>
                  </SceneFields>
                  <ClockFields>
                    <ClockTitle>
                      <SectionTitle>Relógio</SectionTitle>
                      <span>Agora · {formatTime(now)}</span>
                    </ClockTitle>
                    <ClockAdvanceButtons onAdvance={(n) => setTarget(addSeconds(at, n))} />
                    <MapTimeEditor>
                      <ClockDateTime
                        value={at}
                        minimum={minimum}
                        onChange={(next) =>
                          setTarget((prev) => (typeof next === "function" ? next(prev ?? at) : next))
                        }
                      />
                    </MapTimeEditor>
                  </ClockFields>
                </Columns>
              )}
            </Options>
          ) : (
            <Hint>
              {roundMode === "Race" ? "Round disputado · A cena e o horário serão mantidos." : "Hora a definir"}
            </Hint>
          )}
        </Scroll>
        {error && <ErrorText role="alert">{error}</ErrorText>}
        <Foot>
          <span>
            {selected?.name ?? "Escolha o mapa de destino."}
            {changingScene && " · Nova cena"}
            {delta > 0 && ` · ${formatDelta(delta)}`}
          </span>
          <Buttons>
            <CancelButton type="button" onClick={onCancel}>
              Cancelar
            </CancelButton>
            <AccentConfirmButton ref={submitButton} type="button" disabled={blocked} aria-busy={pending || clockBusy || undefined} onClick={() => submit(false)}>
              Trocar mapa
            </AccentConfirmButton>
          </Buttons>
        </Foot>
      </Box>
      {confirming && (
        <div data-clock-confirm="" role="dialog" aria-modal="true" aria-label="Confirmar avanço">
          <LongSkipConfirm
            deltaSeconds={delta}
            onConfirm={() => submit(true)}
            onCancel={() => setConfirming(false)}
          />
        </div>
      )}
    </Overlay>
  );
}
