import { useMemo, useState } from "react";
import styled, { css } from "styled-components";
import { colors } from "../../styles/tokens";
import { errorBox } from "../../styles/errorBox";
import useFieldValidation from "../../hooks/useFieldValidation";
import { NO_EMOJI_MESSAGE, SHEET_LIMITS, containsEmoji } from "../../constants/fieldLimits";
import { useLimitedInput } from "../../utils/limitedInput";
import type { CharacterSheet } from "../../types/characterSheet";
import HpBar from "../atoms/HpBar";
import SpBar from "../atoms/SpBar";
import CharacterExpBar from "../atoms/CharacterExpBar";
import SheetCampaignLabel from "../atoms/SheetCampaignLabel";
import avatarPlaceholder from "../../assets/placeholder/avatar.png";
import coverPlaceholder from "../../assets/placeholder/cover.png";
import cameraIcon from "../../assets/icons/camera.svg";
import gungiFrame from "../../assets/icons/gungi.svg";
import iconEmblem from "../../assets/icons/icon-emblem.svg";
import plusIcon from "../../assets/icons/plus.svg";
import penIcon from "../../assets/icons/pen.svg";
import type { HeaderMode } from "../../features/sheet/types/headerMode";
import PillSelect from "./PillSelect";
import type { CharacterClass } from "../../types/characterClass";
import { useCharSheetBuilder } from "../../features/sheet/hooks/useCharSheetBuilder";
import ImagePickerModal from "./ImagePickerModal";

interface Data {
  charSheet?: CharacterSheet;
  setCharSheet?: (charSheet: CharacterSheet) => void;
  charClasses?: CharacterClass[];
  onAvatarSelected?: (blob: Blob | null, url: string | null) => void;
  onCoverSelected?: (blob: Blob | null, url: string | null) => void;
}

interface CharacterSheetHeaderProps {
  data: Data;
  mode: HeaderMode;
  showStatus?: boolean;
  campaignUuid?: string;
}

export default function CharacterSheetHeader({
  mode,
  data: {
    charSheet,
    setCharSheet,
    charClasses,
    onAvatarSelected,
    onCoverSelected,
  },
  showStatus = true,
  campaignUuid,
}: CharacterSheetHeaderProps) {
  const { buildFromClass } = useCharSheetBuilder();
  const [avatarModalOpen, setAvatarModalOpen] = useState(false);
  const [coverModalOpen, setCoverModalOpen] = useState(false);
  const { errorFor, noticeFor, touch } = useFieldValidation({
    nickname: {
      value: charSheet?.profile?.nickname ?? "",
      required: true,
      min: SHEET_LIMITS.nickname.min,
      minMessage: `O nickname deve ter pelo menos ${SHEET_LIMITS.nickname.min} caracteres.`,
      max: SHEET_LIMITS.nickname.max,
      validate: (v) => (containsEmoji(v) ? NO_EMOJI_MESSAGE : null),
    },
  });
  const nicknameLimit = useLimitedInput<HTMLInputElement>(
    SHEET_LIMITS.nickname.max,
    charSheet?.profile?.nickname ?? "",
    (nickname) => {
      if (!charSheet || !setCharSheet) return;
      setCharSheet({
        ...charSheet,
        profile: { ...charSheet.profile, nickname },
      });
      // O erro de emoji aparece já na digitação, sem esperar o blur.
      if (containsEmoji(nickname)) touch("nickname");
    },
  );
  const nicknameError = errorFor("nickname");
  const nicknameNotice = noticeFor("nickname");
  const classOptions = useMemo(
    () => [
      { value: "", label: "Selecione" },
      ...(charClasses ?? []).map((cc) => ({
        value: cc.profile.name,
        label: cc.profile.name,
      })),
    ],
    [charClasses],
  );
  const handleClassChange = (targetClass: string) => {
    const charClass = charClasses?.find(
      (cc) => cc.profile.name === targetClass,
    );

    if (!charSheet || !setCharSheet) return;
    if (!charClass) return;

    const newCharSheet = {
      ...(buildFromClass(charClass, charSheet) as CharacterSheet),
      characterClass: charClass.profile.name,
    };
    setCharSheet(newCharSheet);
  };
  const profile = charSheet?.profile;
  const health = charSheet?.status?.health;
  const stamina = charSheet?.status?.stamina;
  const charExp = charSheet?.characterExp;

  return (
    <HeaderContainer>
      <CoverContainer $cardView={mode === "card"}>
        <Cover src={profile?.coverUrl || coverPlaceholder} alt={`cover`} />
        {campaignUuid && <SheetCampaignLabel campaignUuid={campaignUuid} />}
        {(mode === "create" || mode === "edit" || mode === "edit-profile") &&
          onCoverSelected && (
            <AddCover onClick={() => setCoverModalOpen(true)}>
              <CameraIcon src={cameraIcon} alt="Camera Icon" />
              <PlusIcon src={plusIcon} alt="+" />
            </AddCover>
          )}
      </CoverContainer>

      <AvatarContainer>
        <Emblem src={iconEmblem} alt="" />
        <GungiFrame src={gungiFrame} alt="frame" />
        <Avatar src={profile?.avatarUrl || avatarPlaceholder} alt={`avatar`} />
        <AvatarRelief aria-hidden="true" />
        {(mode === "create" || mode === "edit" || mode === "edit-profile") &&
          onAvatarSelected && (
            <AddAvatar onClick={() => setAvatarModalOpen(true)}>
              <CameraIcon src={cameraIcon} alt="Camera Icon" />
              <PlusIcon src={plusIcon} alt="+" />
            </AddAvatar>
          )}
      </AvatarContainer>

      {mode === "create" || mode === "edit" ? (
        <NicknameOverlay>
          <NicknameInputContainer>
            <PenIcon src={penIcon} alt="Edit Icon" />
            <NicknameInput
              type="text"
              autoComplete="off"
              placeholder="Nickname"
              title={`Nickname de ${SHEET_LIMITS.nickname.min} a ${SHEET_LIMITS.nickname.max} caracteres`}
              value={profile?.nickname ?? ""}
              aria-invalid={nicknameError ? true : undefined}
              aria-describedby={
                nicknameError ? "nickname-error" : nicknameNotice ? "nickname-notice" : undefined
              }
              onBlur={() => touch("nickname")}
              {...nicknameLimit}
            />
            {nicknameError && (
              <NicknameFeedback id="nickname-error" role="alert" $error>
                {nicknameError}
              </NicknameFeedback>
            )}
            {!nicknameError && nicknameNotice && (
              <NicknameFeedback id="nickname-notice" role="status" $error={false}>
                {nicknameNotice}
              </NicknameFeedback>
            )}
          </NicknameInputContainer>

          <CharacterClass>Classe: </CharacterClass>
          <CharacterClassSelect
            aria-label="Classe"
            value={charSheet?.characterClass ?? ""}
            onChange={handleClassChange}
            options={classOptions}
          />
        </NicknameOverlay>
      ) : (
        <NicknameOverlay>
          <Nickname>{profile?.nickname}</Nickname>
          <CharacterClass>{charSheet?.characterClass}</CharacterClass>
        </NicknameOverlay>
      )}

      {showStatus && (
        <StatusBarsContainer>
          <CharacterExpBarWrapper>
            <CharacterExpBar
              currExp={charExp?.currExp ?? 0}
              maxExp={charExp?.nextLvlBaseExp ?? 0}
              level={charExp?.level}
              labelsInTooltip={mode === "create" || mode === "edit"}
            />
          </CharacterExpBarWrapper>
          <CharacterHpBarWrapper>
            <HpBar current={health?.current} max={health?.max} />
          </CharacterHpBarWrapper>
          <CharacterSpBarWrapper>
            <SpBar current={stamina?.current} max={stamina?.max} />
          </CharacterSpBarWrapper>
        </StatusBarsContainer>
      )}

      {avatarModalOpen && (
        <ImagePickerModal
          type="avatar"
          onConfirm={(blob, url) => {
            onAvatarSelected!(blob, url);
            setAvatarModalOpen(false);
          }}
          onClose={() => setAvatarModalOpen(false)}
        />
      )}
      {coverModalOpen && (
        <ImagePickerModal
          type="cover"
          onConfirm={(blob, url) => {
            onCoverSelected!(blob, url);
            setCoverModalOpen(false);
          }}
          onClose={() => setCoverModalOpen(false)}
        />
      )}
    </HeaderContainer>
  );
}

const HeaderContainer = styled.div`
  container-type: inline-size;
  background-color: #444;
  width: 100%;
  position: relative;
`;

const CoverContainer = styled.div<{ $cardView: boolean }>`
  /* Reserva a câmera e a margem da edição somente quando o botão existe. */
  &:has(button) {
    --campaign-end: calc(max(10cqi, 48px) + 18px);
  }

  width: 100%;
  aspect-ratio: ${({ $cardView }) => ($cardView ? "3 / 1" : "2.5 / 1")};
  overflow: hidden;

  position: relative;

  /* add gradient with pseudo-element */
  &::after {
    content: "";
    position: absolute;
    bottom: 0;
    left: 0;
    right: 0;
    height: 40%;
    background: linear-gradient(
      to top,
      rgba(0, 0, 0, 0.9) 0%,
      rgba(0, 0, 0, 0.69) 15%,
      rgba(0, 0, 0, 0.55) 25%,
      rgba(0, 0, 0, 0.35) 40%,
      rgba(0, 0, 0, 0.19) 55%,
      rgba(0, 0, 0, 0.07) 70%,
      rgba(0, 0, 0, 0.02) 85%,
      transparent 100%
    );
    pointer-events: none; /* Allows clicks through the overlay */
    z-index: 0;
  }
`;

const Cover = styled.img`
  width: 100%;
  height: 100%;
  object-fit: cover;
`;

const AvatarContainer = styled.div`
  position: absolute;
  bottom: 0px;
  /* left: 4px; */
  left: 0.4cqi;
  width: 28cqi;
  height: 28cqi;
  display: flex;
  align-items: center;
  justify-content: center;
`;

const Emblem = styled.img`
  position: absolute;
  width: 104%;
  height: 104%;
  top: 50%;
  top: 48%;
  left: 50.5%;
  transform: translate(-50%, -50%);
  z-index: 2;
`;

const GungiFrame = styled.img`
  position: absolute;
  width: 100%;
  height: 100%;
  top: -0.5cqi;
  z-index: 3;
`;

const Avatar = styled.img`
  /* width: 69%; */
  /* height: 69%; */
  width: 70%;
  height: 70%;
  object-fit: cover;
  border-radius: 50%;
  position: relative;
  z-index: 4;
  top: -0.5cqi;
`;

/* Relevo da peça de Gungi (luz de cima). O ícone fica no fundo da rampa
   interna (3ª camada do chanfro): a parede de cima está na sombra e a de
   baixo recebe reflexo. Para ler como bisel em etapas — e não um gradiente
   chapado — cada lado tem duas escalas: uma linha de contato curta no aro
   mais uma queda ampla e suave. Inset box-shadow não renderiza sobre <img>,
   então o efeito vai num overlay transparente alinhado ao Avatar. */
const AvatarRelief = styled.div`
  position: absolute;
  width: 70.3%;
  height: 70.3%;
  border-radius: 50%;
  top: 50%;
  left: 50%;
  transform: translate(-50%, calc(-50% - 0.5cqi));
  z-index: 4;
  pointer-events: none;
  box-shadow:
    /* topo: contato profundo no aro + oclusão ampla descendo (parte preta) */
    inset 0 0.55cqi 0.7cqi rgba(0, 0, 0, 0.62),
    inset 0 1.7cqi 2.4cqi rgba(0, 0, 0, 0.42),
    /* base: reflexo curto no aro + brilho difuso subindo (cinza que clareia) */
    inset 0 -0.55cqi 0.75cqi rgba(255, 255, 255, 0.14),
    inset 0 -1.5cqi 2cqi rgba(255, 255, 255, 0.05);
`;

const AddAvatar = styled.button`
  position: absolute;
  bottom: 1cqi;
  left: 1cqi;
  z-index: 5;

  background-color: black;
  width: max(8cqi, 40px);
  height: max(8cqi, 40px);
  padding: 1%;
  border: none;
  border-radius: 50%;
  cursor: pointer;

  transition: all 0.2s ease;

  &:hover {
    transform: scale(1.05);
    filter: brightness(1.1);
  }
  &:active {
    transform: scale(0.98);
  }
`;

const CameraIcon = styled.img`
  width: 100%;
  height: auto;
`;

const AddCover = styled.button`
  position: absolute;
  top: 10px;
  right: 10px;
  z-index: 5;

  background-color: rgba(0, 0, 0, 0.6);
  width: max(10cqi, 48px);
  height: max(10cqi, 48px);
  border: none;
  border-radius: 50%;
  cursor: pointer;

  transition: all 0.2s ease;

  &:hover {
    transform: scale(1.05);
    filter: brightness(1.1);
  }
  &:active {
    transform: scale(0.98);
  }
`;

const PlusIcon = styled.img`
  position: absolute;
  right: 0;
  top: 0;
  width: 40%;
  height: auto;
`;

const NicknameOverlay = styled.div`
  position: absolute;
  bottom: calc(9.3cqi + 20px);
  left: 30cqi;

  @container (max-width: 499px) {
    bottom: calc(9.3cqi + 15px);
  }

  @container (max-width: 333px) {
    bottom: calc(9.3cqi + 10px);
  }
`;

const NicknameInputContainer = styled.div`
  width: 50cqi;
  position: relative;
  display: flex;
  align-items: flex-end;
  margin-bottom: min(1.4cqi, 8px);
`;

/* Absoluta logo ACIMA do campo, sobre a capa: não empurra o layout calibrado nem cobre o select de classe. */
const NicknameFeedback = styled.p<{ $error: boolean }>`
  position: absolute;
  bottom: 100%;
  left: 0;
  z-index: 6;
  width: max-content;
  max-width: 50cqi;
  margin: 0 0 4px;
  font-size: min(3.2cqi, 16px);
  ${({ $error }) =>
    $error
      ? errorBox
      : css`
          color: ${colors.textPrimary};
          text-shadow: 1px 1px 6px ${colors.shadowStrong};
        `}
`;

const PenIcon = styled.img`
  position: absolute;
  right: 0;
  bottom: 8px;
  width: 7cqi;
  height: 7cqi;
  z-index: 2;
`;

const Nickname = styled.h1`
  font-family: "Roboto", sans-serif;
  font-size: min(5.4cqi, 3.1rem);
  font-weight: 700;
  color: white;
  text-shadow: 1px 1px 6px rgba(0, 0, 0, 1);
`;

const NicknameInput = styled.input`
  background: transparent;
  outline: none;
  border: none;
  border-bottom: 2px solid white;
  font-family: "Roboto", sans-serif;
  font-size: min(5cqi, 3.1rem);
  font-weight: 700;
  color: white;
  margin-bottom: 0.8cqi;
  text-shadow: 1px 1px 6px rgba(0, 0, 0, 1);

  width: 50cqi;
  /* padding-left: min(6cqi, 28px); */

  &::placeholder {
    color: white;
  }
  /* Foco visível só por cor, sem alterar dimensões: a linha de baixo acende, como nos
     outros campos (A11Y-01). */
  &:focus-visible {
    border-bottom-color: ${colors.actionHighlight};
  }
  /* Declarado depois do foco: o vermelho vence com o campo focado. Só a cor da linha. */
  &[aria-invalid="true"] {
    border-bottom-color: ${colors.feedbackDanger};
  }
`;

const CharacterClass = styled.h2`
  font-family: "Roboto", sans-serif;
  font-size: min(3.6cqi, 2.2rem);
  font-weight: 600;
  color: white;
  display: inline-block;
  padding: 0 0.8cqi;
  text-shadow: 1px 1px 6px rgba(0, 0, 0, 1);

  @container (max-width: 259px) {
    display: block;
  }
`;

const CharacterClassSelect = styled(PillSelect)`
  /* A área de hover do balão da EXP sobe 10 px e cobria a base do select. */
  position: relative;
  z-index: 1;
  font-family: "Roboto", sans-serif;
  /* 3.6cqi (o tamanho do rótulo "Classe:"): com a opção mais longa, deixa espaço até o
     "Lv 123" no canto da barra de EXP desde 320 px. Opção nova mais longa que "WeaponsMaster"
     ou placeholder maior que "Selecione" alargam o select e podem cobrir o Lv. */
  font-size: min(3.6cqi, 28px);
  font-weight: 600;
  color: white;
  background-color: #107135;
  border: min(0.6cqi, 4px) solid #107135;
  border-radius: min(5cqi, 28px);
  padding: min(1.4cqi, 8px) min(8cqi, 46px) min(1.4cqi, 8px) min(2.8cqi, 16px);
  cursor: pointer;

  /* remove down arrow */
  -webkit-appearance: none;
  -moz-appearance: none;
  appearance: none;

  /* add new down arrow */
  background-image: url("data:image/svg+xml;charset=UTF-8,%3csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='white' stroke-width='3' stroke-linecap='round' stroke-linejoin='round'%3e%3cpolyline points='6,9 12,15 18,9'%3e%3c/polyline%3e%3c/svg%3e");
  background-repeat: no-repeat;
  background-position: right min(2cqi, 12px) center;
  background-size: min(4.4cqi, 28px);

  &:active {
    outline: none;
    border-color: #088e3b;
    border-color: white;
  }
  &:focus {
    outline: none;
  }
  &:focus-visible {
    box-shadow: 0 0 0 2px ${colors.actionHighlight};
  }
  &:hover {
    filter: brightness(1.1);
  }
`;

const StatusBarsContainer = styled.div`
  display: flex;
  flex-direction: column;
  background-color: black;
`;

const CharacterExpBarWrapper = styled.div`
  margin-left: 27.9cqi;
`;

const CharacterHpBarWrapper = styled.div`
  margin-left: 25.2cqi;
`;

const CharacterSpBarWrapper = styled.div`
  margin-left: 17.5cqi;
`;
