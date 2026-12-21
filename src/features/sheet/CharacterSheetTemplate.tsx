import type { CharacterClass } from "../../types/characterClass";
import type { CharacterSheet, Profile } from "../../types/characterSheet";
import type { SheetMode } from "./types/sheetMode";
import type { ManageActions } from "../../components/molecules/ManageButton";
import { useCallback, useEffect, useRef } from "react";
import styled from "styled-components";
import space from "../../assets/images/space.png";
import BackButton from "../../components/ions/BackButton";
import { PageError, PageLoading, PageNotFound } from "../../components/templates/PageState";
import CharacterSheetHeader from "../../components/molecules/CharacterSheetHeader";
import CharacterProfile from "./CharacterProfile";
import PhysicalsDiagram from "./PhysicalsDiagram";
import MentalsDiagram from "./MentalsDiagram";
import { withAttributePointsChanged } from "./utils/attributePoints";
import { withLivePreview } from "./utils/livePreview";
import NenPrinciplesDiagram from "./NenPrinciplesDiagram";
import PhysicalSkillsGroup from "./PhysicalSkillsGroup";
import SpiritualSkillsGroup from "./SpiritualSkillsGroup";
import ProficienciesList from "./ProficienciesList";
import SheetBottomActions from "./SheetBottomActions";
import SheetRulesPanel, { RULES_PANEL_WIDTH } from "../rules/SheetRulesPanel";
import RulesHelpButton from "../rules/RulesHelpButton";
import { useRulesPanel } from "../rules/useRulesPanel";
import useMediaQuery from "../../hooks/useMediaQuery";
import { usePrefetchSheetRules } from "../../hooks/useSheetRules";
import { breakpoints } from "../../styles/breakpoints";
import { colors, gradients, alpha } from "../../styles/tokens";

interface Data {
  /** Título do erro (a mensagem padrão do PageError acompanha). */
  error: string | null;
  isLoading: boolean;
  onRetry?: () => void;
  /** Recurso inexistente: mostra "não encontrada" em vez de erro repetível. */
  notFound?: boolean;

  charSheet?: CharacterSheet;
  setCharSheet?: (charSheet: CharacterSheet) => void;
  charClasses?: CharacterClass[];
  selectedClass?: CharacterClass;
  applyClassDistribution?: (className: string) => void;
  onCampaignClick?: () => void;
  hasCampaign?: boolean;
  onAcceptSubmission?: () => void;
  onRejectSubmission?: () => void;
  onAvatarSelected?: (blob: Blob | null, url: string | null) => void;
  onCoverSelected?: (blob: Blob | null, url: string | null) => void;
  onCreateSheet?: () => void;
  onCancel?: () => void;
  submitLabel?: string;
  submitError?: string | null;
  manage?: ManageActions;
  /** Primeiro personagem: abre as regras em "Criação" sozinho, uma vez por montagem. */
  autoOpenRules?: boolean;
}

const DOCKED_QUERY = `(min-width: ${breakpoints.railUp}px)`;

interface CharacterSheetTemplateProps {
  sheetMode: SheetMode;
  data: Data;
}

function CharacterSheetTemplate({
  data: {
    charSheet,
    setCharSheet,
    charClasses,
    isLoading,
    error,
    onRetry,
    notFound,
    onCampaignClick,
    hasCampaign,
    onAcceptSubmission,
    onRejectSubmission,
    onAvatarSelected,
    onCoverSelected,
    onCreateSheet,
    onCancel,
    submitLabel,
    submitError,
    manage,
    autoOpenRules,
  },
  sheetMode,
}: CharacterSheetTemplateProps) {
  // Embutida na partida (F3): o estado fica compacto dentro do painel.
  const embedded = !!sheetMode.embedded;
  const submitErrorRef = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (submitError) submitErrorRef.current?.scrollIntoView?.({ block: "center", behavior: "smooth" });
  }, [submitError]);
  const notFoundBack = { label: "Voltar para personagens", to: "/charactersheets" };

  // Painel de regras: a URL diz se está aberto; na partida (embutida) ele não existe.
  const rules = useRulesPanel();
  const rulesSlug = embedded ? null : rules.openSlug;
  usePrefetchSheetRules(!embedded);
  const docked = useMediaQuery(DOCKED_QUERY);
  const helpRef = useRef<HTMLButtonElement>(null);

  // Fechou (X, Esc, "?" ou voltar do navegador): o foco volta para o "?".
  const wasOpenRef = useRef(false);
  useEffect(() => {
    if (wasOpenRef.current && !rulesSlug) helpRef.current?.focus();
    wasOpenRef.current = !!rulesSlug;
  }, [rulesSlug]);

  // Uma vez por montagem, e só se a URL ainda não pede um capítulo.
  const autoOpenedRef = useRef(false);
  const { open: openRules, openSlug } = rules;
  useEffect(() => {
    if (embedded || !autoOpenRules || autoOpenedRef.current) return;
    autoOpenedRef.current = true;
    if (!openSlug) openRules("criacao");
  }, [embedded, autoOpenRules, openSlug, openRules]);

  const toggleRules = () =>
    rulesSlug ? rules.close() : rules.open(rules.getLastSlug() ?? "atributos");

  // Perfil com callback estável: o CharacterProfile (memo) só re-renderiza quando o perfil muda,
  // não a cada clique de distribuição. As refs dão a ficha mais recente na hora da edição, para a
  // troca do perfil nunca escrever por cima de pontos distribuídos depois do último render dele.
  const latestSheetRef = useRef(charSheet);
  const latestSetRef = useRef(setCharSheet);
  useEffect(() => {
    latestSheetRef.current = charSheet;
    latestSetRef.current = setCharSheet;
  });
  const changeProfile = useCallback((profile: Profile) => {
    const sheet = latestSheetRef.current;
    if (sheet) latestSetRef.current?.({ ...sheet, profile });
  }, []);

  if (isLoading) {
    return embedded ? (
      <LoadingContainer>Carregando ficha…</LoadingContainer>
    ) : (
      <PageLoading label="Carregando ficha…" backdrop="sheet" />
    );
  }
  if (notFound) {
    return embedded ? (
      <ErrorContainer>{error ?? "Ficha não encontrada"}</ErrorContainer>
    ) : (
      <PageNotFound
        title={error ?? "Ficha não encontrada"}
        back={notFoundBack}
        backdrop="sheet"
      />
    );
  }
  if (error) {
    return embedded ? (
      <ErrorContainer>{error}</ErrorContainer>
    ) : (
      <PageError
        title={error}
        onRetry={onRetry}
        back={notFoundBack}
        backdrop="sheet"
      />
    );
  }
  if (!charSheet) {
    return embedded ? (
      <ErrorContainer>Ficha não encontrada</ErrorContainer>
    ) : (
      <PageNotFound title="Ficha não encontrada" back={notFoundBack} backdrop="sheet" />
    );
  }

  const selectedClass = charClasses?.find(
    (cc) => cc.profile.name === charSheet.characterClass,
  );
  // Distribuindo (criação, NPC, edição completa): mostra a ficha como o back vai
  // calculá-la a partir do que está prestes a ser enviado. `charSheet` continua
  // sendo o estado da página — as mudanças partem dele, a exibição vem de `shown`.
  const isDistributing = sheetMode.diagramsMode !== "view";
  const shown = isDistributing ? withLivePreview(charSheet, selectedClass, sheetMode.context) : charSheet;

  const {
    // categoryName,
    // characterExp,
    // talent,
    abilities,
    physicalAttributes,
    mentalAttributes,
    spiritualAttributes,
    physicalSkills,
    spiritualSkills,
    principles,
    // categories,
    commonProficiencies,
    jointProficiencies,
  } = shown;
  const spiritualAbility = abilities?.spirituals;
  const physicalAbility = abilities?.physicals;
  const mentalAbility = abilities?.mentals;

  const mode = sheetMode.headerMode;
  if ((mode === "create" || mode === "edit") && !charClasses) {
    return embedded ? (
      <ErrorContainer>Não foi possível carregar as classes</ErrorContainer>
    ) : (
      <PageError
        title="Não foi possível carregar as classes"
        onRetry={onRetry}
        back={notFoundBack}
        backdrop="sheet"
      />
    );
  }

  // Embutida na partida (F3): sem voltar (navegaria para fora dela) e sem ações de rodapé.

  // Os espaçadores áureos valem nos três modos; só a compensação muda (ver GoldenSpacer).
  const isEdit = sheetMode.diagramsMode !== "view";
  const hasPrinciples = (spiritualAbility?.level ?? 0) > 0;

  const helpButton = !embedded && (
    <HelpAnchor $distribute={isEdit}>
      <RulesHelpButton
        ref={helpRef}
        open={!!rulesSlug}
        onToggle={toggleRules}
        size={docked ? "desktop" : "mobile"}
      />
    </HelpAnchor>
  );

  return (
    <SheetPage $rulesDocked={!!rulesSlug && docked}>
      <SheetContainer $rulesDocked={!!rulesSlug && docked}>
        {!embedded && <BackButton />}

        <CharacterSheetHeader
          mode={sheetMode.headerMode}
          campaignUuid={embedded ? undefined : charSheet.campaignUuid}
          data={{
            charSheet: shown,
            setCharSheet,
            charClasses,
            onAvatarSelected,
            onCoverSelected,
          }}
        />

        <CharacterProfile
          mode={sheetMode.profileMode}
          profile={charSheet.profile}
          onProfileChange={setCharSheet ? changeProfile : undefined}
        />

        <MainContent
          $hasBottomActions={
            !embedded &&
            sheetMode.headerMode === "view" &&
            !!(
              onCampaignClick ||
              manage ||
              onAcceptSubmission ||
              onRejectSubmission
            )
          }
        >
          <GridSection>
            <AttributesSection>
              <SectionTitle>ATRIBUTOS</SectionTitle>
              {!isEdit && helpButton}
              <GoldenSpacer {...spacerProps("titleToPhysical", isEdit)} />
              <PhysicalSlot>
                {isEdit && helpButton}
                <PhysicalsDiagram
                  key={`physical-${charSheet?.characterClass ?? "none"}`}
                  mode={sheetMode.diagramsMode}
                  attributes={physicalAttributes}
                  physicalAbility={physicalAbility}
                  onAttributePointsChange={(name, delta) =>
                    setCharSheet?.(
                      withAttributePointsChanged(charSheet, "physicalAttributes", name, delta),
                    )
                  }
                />
              </PhysicalSlot>
              <GoldenSpacer {...spacerProps("physicalToMental", isEdit)} />
              <MentalsDiagram
                key={`mental-${charSheet?.characterClass ?? "none"}`}
                mode={sheetMode.diagramsMode}
                attributes={mentalAttributes}
                mentalAbility={mentalAbility}
                onAttributePointsChange={(name, delta) =>
                  setCharSheet?.(
                    withAttributePointsChanged(charSheet, "mentalAttributes", name, delta),
                  )
                }
              />

              {hasPrinciples && (
                <>
                  <GoldenSpacer {...spacerProps("mentalToPrinciples", isEdit)} />
                  <SectionTitle>PRINCÍPIOS</SectionTitle>
                  <GoldenSpacer {...spacerProps("titleToPrinciples", isEdit)} />
                  <NenPrinciplesDiagram
                    mode={sheetMode.diagramsMode}
                    principles={principles}
                    spiritualAbility={spiritualAbility}
                  />
                </>
              )}
              <GoldenSpacer
                {...spacerProps(
                  hasPrinciples ? "endAfterPrinciples" : "endAfterMental",
                  isEdit,
                )}
              />
            </AttributesSection>

            <SkillsSection>
              <SectionTitle>PERÍCIAS</SectionTitle>

              <SkillsGroup>
                <GroupTitle>Physical</GroupTitle>
                <PhysicalSkillsGroup
                  mode={sheetMode.skillsMode}
                  attributes={physicalAttributes}
                  skills={physicalSkills}
                />
              </SkillsGroup>

              {(spiritualAbility?.level ?? 0) > 0 && (
                <SkillsGroup>
                  <GroupTitle>Spiritual</GroupTitle>
                  <SpiritualSkillsGroup
                    mode={sheetMode.skillsMode}
                    attributes={spiritualAttributes}
                    skills={spiritualSkills}
                  />
                </SkillsGroup>
              )}
            </SkillsSection>
          </GridSection>

          <ProficienciesSection>
            <ProficienciesTitle>Proficiências</ProficienciesTitle>
            <ProficienciesList
              key={charSheet?.characterClass ?? "none"}
              mode={sheetMode.proficiencyMode}
              commonProfs={commonProficiencies}
              jointProfs={jointProficiencies}
              distribution={
                sheetMode.proficiencyMode === "create"
                  ? selectedClass?.distribution
                  : undefined
              }
              charSheet={
                sheetMode.proficiencyMode === "create" ? charSheet : undefined
              }
              setCharSheet={
                sheetMode.proficiencyMode === "create" ? setCharSheet : undefined
              }
            />
          </ProficienciesSection>

          {!embedded && sheetMode.headerMode === "view" && (onCampaignClick || manage) && (
            <SheetBottomActions
              onCampaignClick={onCampaignClick}
              campaignLabel={hasCampaign ? "Ver Campanha" : "Procurar Campanhas"}
              manage={manage}
            />
          )}

          {!embedded &&
            sheetMode.headerMode === "view" &&
            (onAcceptSubmission || onRejectSubmission) && (
              <SubmissionActionsWrapper>
                {onRejectSubmission && (
                  <RejectButton onClick={onRejectSubmission}>
                    Rejeitar
                  </RejectButton>
                )}
                {onAcceptSubmission && (
                  <AcceptButton onClick={onAcceptSubmission}>
                    Aceitar
                  </AcceptButton>
                )}
              </SubmissionActionsWrapper>
            )}

          {!embedded &&
            (sheetMode.headerMode === "create" ||
              sheetMode.headerMode === "edit-profile") && (
            <CreateSheetArea>
              {submitError && <SubmitErrorText ref={submitErrorRef} role="alert">{submitError}</SubmitErrorText>}
              <SheetButtonsRow>
                {onCancel && (
                  <CancelButton onClick={onCancel}>Cancelar</CancelButton>
                )}
                {onCreateSheet && (
                  <CreateSheetButton onClick={onCreateSheet}>
                    {submitLabel ?? "+ Criar Ficha"}
                  </CreateSheetButton>
                )}
              </SheetButtonsRow>
            </CreateSheetArea>
          )}
        </MainContent>
      </SheetContainer>
      {rulesSlug && (
        <SheetRulesPanel
          startSlug={rulesSlug}
          onClose={rules.close}
          onChapterChange={rules.setLastSlug}
        />
      )}
    </SheetPage>
  );
}
export default CharacterSheetTemplate;

/* Com o painel encaixado (≥ railUp) a ficha encolhe ao lado dele em vez de ficar coberta. O painel é
   fixed no viewport e cobre a barra de rolagem do #root; a ficha acaba onde o conteúdo acaba, então
   o padding desconta a largura real dessa barra (100vw - 100% = 0 sem barra: overlay, toque ou
   página sem rolagem) para a borda dela coincidir com a do painel. */
const SheetPage = styled.div<{ $rulesDocked: boolean }>`
  padding-right: ${({ $rulesDocked }) =>
    $rulesDocked ? `calc(${RULES_PANEL_WIDTH} - (100vw - 100%))` : "0"};
`;

/* Só ancora o "?" no diagrama físico; não muda o fluxo (item flex com a mesma largura dele). */
const PhysicalSlot = styled.div`
  position: relative;
  width: 100%;
`;

/* O "?" fica no canto direito da coluna ATRIBUTOS, fora do fluxo (título e diagramas não se
   mexem), centrado na vertical de uma faixa:
   - ver: a linha do título (8cqi de fonte, line-height 1);
   - distribuir: o bloco "Pontos para Distribuir" do PhysicalsDiagram (duas linhas de 8cqi, com
     top -20cqi, ou -17cqi abaixo de 590px, sob a margem de 16cqi do diagrama). Se o diagrama
     mudar essas medidas, este bloco muda junto. */
const HelpAnchor = styled.div<{ $distribute: boolean }>`
  position: absolute;
  z-index: 1;
  right: 0;
  display: flex;
  align-items: center;
  top: ${({ $distribute }) => ($distribute ? "-4cqi" : "0")};
  height: ${({ $distribute }) => ($distribute ? "16cqi" : "8cqi")};

  @media (max-width: 589px) {
    top: ${({ $distribute }) => ($distribute ? "-1cqi" : "0")};
  }
`;

/* Com o painel encaixado a ficha encosta nele (margem esquerda auto); o cinza que sobra fica à esquerda. */
const SheetContainer = styled.div<{ $rulesDocked: boolean }>`
  /* A seta fixa de Voltar ocupa até 136px + margem. Em telas largas ela fica fora da ficha. */
  --campaign-inset: min(25vw, 160px);
  @media (min-width: 1280px) {
    --campaign-inset: ${({ $rulesDocked }) => ($rulesDocked ? "160px" : "0px")};
  }

  container-type: inline-size;
  max-width: 940px;
  margin: ${({ $rulesDocked }) => ($rulesDocked ? "0 0 0 auto" : "0 auto")};
  color: ${colors.textPrimary};
  background-color: ${colors.surfaceHeaderDark};
  position: relative;
`;

const MainContent = styled.main<{ $hasBottomActions?: boolean }>`
  position: relative;
  padding-bottom: ${({ $hasBottomActions }) =>
    $hasBottomActions ? "135px" : "30px"};
  background-image: url(${space});
  background-size: cover;
  background-position: center;
  /* background-position: top; */
  background-repeat: no-repeat;

  @media (max-width: 609px) {
    padding-bottom: ${({ $hasBottomActions }) =>
      $hasBottomActions ? "130px" : "20px"};
  }

  @media (max-width: 440px) {
    padding-bottom: ${({ $hasBottomActions }) =>
      $hasBottomActions ? "110px" : "20px"};
  }
`;

const SectionTitle = styled.h2`
  font-weight: bold;
  font-size: 8cqi;
  color: ${colors.textPrimary};
  margin-bottom: 5cqi;
  padding-left: 1cqi;
`;

/* Mesmo tamanho de fonte dos títulos de coluna ("ATRIBUTOS"/"PERÍCIAS"): 8% da largura da coluna.
   Seja c a largura do conteúdo desta seção. Em uma coluna a coluna da ficha mede c + 40px, logo
   8cqi + 3.2px. Em duas colunas (a partir de c >= 510px) cada coluna mede (c + 10px) / 2, logo
   4cqi + 0.4px. */
const ProficienciesTitle = styled(SectionTitle)`
  font-size: calc(8cqi + 3.2px);
  margin-bottom: 0.625em;
  padding-left: 0.125em;

  @container (min-width: 510px) {
    font-size: calc(4cqi + 0.4px);
  }
`;

const GridSection = styled.div`
  /* Container só para os espaçadores da coluna de atributos saberem se o grid está em duas colunas
     (conteúdo >= 2 x 260 + gap 30 = 550 px) pela largura do próprio grid, não da janela: a ficha
     dentro da partida fica num painel estreito mesmo com janela larga. */
  container: sheet-grid / inline-size;
  padding: 30px;
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
  gap: 30px;

  @media (max-width: 609px) {
    padding: 20px;
    padding-top: 30px;
  }
`;

const GroupTitle = styled.h3`
  font-size: 8cqi;
  color: ${colors.textMuted};
  margin-top: 5cqi;
  margin-bottom: 10px;
  padding-left: 1cqi;
`;

const AttributesSection = styled.section`
  container-type: inline-size;
  /* Referência do "?" das regras (absoluto). */
  position: relative;
  margin-top: 12px;
  /* Sem padding-bottom: o respiro do fim da coluna é o último GoldenSpacer. */

  display: flex;
  flex-direction: column;
  align-items: center;
  /* Conteúdo no topo; a altura que sobra (coluna de perícias mais alta) é repartida pelos
     GoldenSpacer, não pelo justify-content. */
  justify-content: flex-start;
`;

/* Distribuição áurea da coluna de atributos (1 : φ : φ²), igual nos modos ver, editar e criar.
   As lacunas são medidas pela TINTA (texto, linhas e círculos do SVG, botões +/− e "Pontos para
   Distribuir"), não pelas caixas, porque no modo editar os controles transbordam a caixa do
   diagrama. Lado a lado (container sheet-grid >= 550 px) a altura livre da coluna é repartida só
   por flex-grow: título→diagrama = g; diagrama→diagrama do mesmo grupo = g × φ; quebra de grupo = g × φ² (≈ 2,618 g): último
   diagrama→fim da coluna e, quando o Nen aparece, diagrama Mental→título "PRINCÍPIOS". Gestalt: o
   que separa grupos é maior do que o que separa itens do mesmo grupo (por isso o último diagrama
   não fica solto antes de "Proficiências"). Com o Nen os pesos são 1 : φ : φ² : 1 : φ².
   Mínimos: g >= 24 px, g × φ >= 39 px e g × φ² >= 63 px; se nem eles couberem (diagrama de
   Princípios) a coluna cresce. Coluna única (< 550 px): sem altura para repartir, g = 10cqi,
   g × φ = 16,18cqi e g × φ² = 26,18cqi (cqi da própria seção de atributos); o fim ainda desconta
   o gap de linha do grid, para a lacuna visível até as perícias ser g × φ².
   Alvos em 1366 (tinta): ver 95 / 155 / 250 px; editar 44 / 71 / 115 px; coluna única em 390:
   34 / 55 / 89 px (título→d1 / d1→d2 / d2→fim).
   Para a lacuna visível ser exatamente o peso, cada espaçador anula com margem negativa (em cqi)
   as margens dos blocos vizinhos e soma o quanto a tinta transborda a caixa (medido nos
   diagramas, que são pixel-tuned e não mudam). Se os diagramas mudarem as margens ou a posição
   dos controles, remeça à mão (DevTools): meça as caixas da tinta (texto do h2, linhas e círculos do
   SVG, botões +/− e "Pontos para Distribuir") e confira que as três lacunas ficam em 1 : φ : φ².
   Os números de spacerCompensation (em cqi, salvo indicação):
   - 19.63 / 16.65: quanto os "+" e rótulos do diagrama Physical sobem acima da caixa no modo
     editar (largo / estreito);
   - 17.63 / 16.65: o mesmo para o Mental;
   - EDIT_BOTTOM_OVERFLOW: quanto o "−" e os rótulos descem abaixo da caixa no modo editar;
   - o -5 de titleToPhysical / titleToPrinciples: anula o margin-bottom: 5cqi do SectionTitle. */
const PHI = 1.618;
const MIN_GAP = 24; // px: mínimo de g
const MIN_GAP_PHI = 39; // px: mínimo de g × φ
const MIN_GAP_PHI2 = 63; // px: mínimo de g × φ² (quebra de grupo)
const GRID_ROW_GAP = 30; // px: o gap do GridSection, que entra entre a seção e as perícias
const TITLE_OVERHANG = 0.75; // cqi que a tinta do h2 passa da caixa
/* Transbordo da tinta abaixo do diagrama no modo editar ("−" e rótulos têm parte em px): reta até
   a seção chegar a ~425 px, depois outra reta (as fontes em min(cqi, px) travam). */
const EDIT_BOTTOM_OVERFLOW = "min(9.75cqi + 14.4px, 6.18cqi + 29.5px)";

type SpacerKind =
  | "titleToPhysical"
  | "physicalToMental"
  | "mentalToPrinciples"
  | "titleToPrinciples"
  | "endAfterMental"
  | "endAfterPrinciples";

/* Compensação (margem do espaçador) de cada posição. `narrow` espelha o @media (max-width: 589px)
   dos próprios diagramas (margem inferior do mental na visualização e posição do "Pontos para
   Distribuir" na edição). */
const spacerCompensation = (
  kind: SpacerKind,
  isEdit: boolean,
  narrow: boolean,
): string => {
  const mentalMarginBottom = isEdit || !narrow ? 16 : 4;
  const physicalTopOverflow = !isEdit ? 0 : narrow ? 16.65 : 19.63;
  const mentalTopOverflow = !isEdit ? 0 : narrow ? 16.65 : 17.63;
  const bottomOverflow = isEdit ? EDIT_BOTTOM_OVERFLOW : "0px";
  const physicalMarginTop = isEdit ? 16 : 0;
  const mentalMarginTop = isEdit ? 16 : 8;
  const physicalMarginBottom = isEdit ? 20 : 0;

  let cqi: number;
  let withOverflow = false;
  switch (kind) {
    case "titleToPhysical":
      cqi = -5 + TITLE_OVERHANG - physicalMarginTop + physicalTopOverflow;
      break;
    case "physicalToMental":
      cqi = -physicalMarginBottom - mentalMarginTop + mentalTopOverflow;
      withOverflow = true;
      break;
    case "mentalToPrinciples":
      cqi = -mentalMarginBottom + TITLE_OVERHANG;
      withOverflow = true;
      break;
    case "titleToPrinciples":
      cqi = -5 + TITLE_OVERHANG;
      break;
    case "endAfterMental":
      cqi = -mentalMarginBottom;
      withOverflow = true;
      break;
    case "endAfterPrinciples":
      cqi = 0;
      break;
  }
  return withOverflow
    ? `calc(${cqi.toFixed(2)}cqi + ${bottomOverflow})`
    : `${cqi.toFixed(2)}cqi`;
};

const isTitleGap = (kind: SpacerKind) =>
  kind === "titleToPhysical" || kind === "titleToPrinciples";
const isGroupBreak = (kind: SpacerKind) =>
  kind === "mentalToPrinciples" ||
  kind === "endAfterMental" ||
  kind === "endAfterPrinciples";

/* Peso (flex-grow), mínimo (px) e altura em coluna única (cqi) de cada tipo de lacuna. */
const gapWeight = (kind: SpacerKind) =>
  isTitleGap(kind) ? 1 : isGroupBreak(kind) ? PHI * PHI : PHI;
const gapMin = (kind: SpacerKind) =>
  isTitleGap(kind) ? MIN_GAP : isGroupBreak(kind) ? MIN_GAP_PHI2 : MIN_GAP_PHI;
const gapNarrowCqi = (kind: SpacerKind) => (10 * gapWeight(kind)).toFixed(2);

const spacerProps = (kind: SpacerKind, isEdit: boolean) => ({
  $kind: kind,
  $comp: spacerCompensation(kind, isEdit, false),
  $compNarrow: spacerCompensation(kind, isEdit, true),
});

const GoldenSpacer = styled.div<{
  $kind: SpacerKind;
  $comp: string;
  $compNarrow: string;
}>`
  --comp: ${({ $comp }) => $comp};
  --column-extra: 0px;
  flex: ${({ $kind }) => gapWeight($kind).toFixed(3)} 1 0;
  min-height: ${({ $kind }) => gapMin($kind)}px;
  margin-top: calc(var(--comp) + var(--column-extra));

  @media (max-width: 589px) {
    --comp: ${({ $compNarrow }) => $compNarrow};
  }

  @container sheet-grid (width < 550px) {
    flex: none;
    min-height: 0;
    height: ${({ $kind }) => gapNarrowCqi($kind)}cqi;
    --column-extra: ${({ $kind }) =>
      $kind === "endAfterMental" || $kind === "endAfterPrinciples"
        ? `-${GRID_ROW_GAP}px`
        : "0px"};
  }
`;

const SkillsSection = styled.section`
  container-type: inline-size;
  background-color: ${colors.surfaceMuted};
  border-radius: 8px;
  padding: 4% 3% 1% 3%;
`;

const SkillsGroup = styled.div`
  /* margin-bottom: 20px; */
`;

const ProficienciesSection = styled.section`
  container-type: inline-size;
  background-color: ${colors.surfaceMuted};
  border-radius: 8px;
  margin: 0 30px;
  padding: 20px;

  @media (max-width: 609px) {
    margin: 0 20px;
  }
`;

const LoadingContainer = styled.div`
  display: flex;
  justify-content: center;
  align-items: center;
  min-height: 50vh;
  font-size: 24px;
  color: ${colors.textPrimary};
`;

const ErrorContainer = styled.div`
  background-color: ${alpha(colors.feedbackDanger, 0.1)};
  color: ${colors.feedbackDangerText};
  padding: 20px;
  border-radius: 8px;
  text-align: center;
  margin: 30px;
  font-size: 18px;
`;

const SubmissionActionsWrapper = styled.div`
  position: absolute;
  bottom: 22px;
  left: 0;
  width: 100%;
  height: 91px;
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 20px;
  padding: 0 3.2%;
`;

const SubmissionActionBase = styled.button`
  font-size: 26px;
  font-weight: 600;
  border: none;
  border-radius: 8px;
  height: 100%;
  flex: 1;
  cursor: pointer;
  transition: all 0.2s ease;

  &:hover {
    transform: translateY(-3px);
    filter: brightness(1.1);
  }
  &:active {
    transform: scale(0.98);
  }
`;

const AcceptButton = styled(SubmissionActionBase)`
  background: ${colors.brandAccent};
  color: ${colors.textPrimary};
`;

const RejectButton = styled(SubmissionActionBase)`
  background: ${colors.actionDestructive};
  color: ${colors.textPrimary};
`;

const SheetButtonsRow = styled.div`
  display: flex;
  gap: 12px;
  margin: 24px 30px 0;

  @media (max-width: 609px) {
    margin: 20px 20px 0;
  }
`;

const SheetButtonBase = styled.button`
  font-size: min(26px, 5cqi);
  font-weight: 600;

  border: none;
  border-radius: 8px;
  padding: 2cqi 28px;

  cursor: pointer;
  transition: all 0.3s ease;
  &:hover {
    transform: translateY(-5px);
    filter: brightness(1.1);
  }
  &:active {
    transform: scale(0.98);
  }

  @media (max-width: 440px) {
    height: 46px;
  }
`;

const CreateSheetButton = styled(SheetButtonBase)`
  flex: 1;
  background: ${gradients.orange};
  color: ${colors.textOnLight};
`;

const CancelButton = styled(SheetButtonBase)`
  flex: 0;
  white-space: nowrap;
  padding-inline: 50px;
  background-color: transparent;
  color: ${colors.textPrimary};
  border: 1px solid ${colors.textPrimary};

  @media (max-width: 440px) {
    padding-inline: 28px;
  }
`;

const CreateSheetArea = styled.div`
  display: flex;
  flex-direction: column;
  align-items: stretch;
  /* padding-bottom: 16px; */
`;

const SubmitErrorText = styled.p`
  font-size: max(2.7cqi, 12px);
  line-height: 1.2;
  color: ${colors.feedbackDanger};
  background: ${alpha(colors.feedbackDanger, 0.08)};
  border-left: 3px solid ${colors.feedbackDanger};
  margin: 16px 30px 0;
  padding: 10px 14px;
  border-radius: 0 8px 8px 0;
  white-space: pre-line;

  @media (max-width: 609px) {
    margin: 12px 20px 0;
  }
`;
