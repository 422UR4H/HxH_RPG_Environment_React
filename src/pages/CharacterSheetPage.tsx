import { Navigate, useParams, useNavigate, useLocation } from "react-router-dom";
import CharacterSheetTemplate from "../features/sheet/CharacterSheetTemplate";
import useDocumentTitle from "../hooks/useDocumentTitle";
import useToken from "../hooks/useToken";
import useUser from "../hooks/useUser";
import type { SheetMode } from "../features/sheet/types/sheetMode";
import { useCharacterSheet } from "../hooks/useCharacterSheet";
import { useAcceptSheetSubmission } from "../hooks/useAcceptSheetSubmission";
import { useRejectSheetSubmission } from "../hooks/useRejectSheetSubmission";
import { useDeleteCharacterSheet } from "../hooks/useDeleteCharacterSheet";
import { isApiError } from "../services/httpClient";

function CharacterSheetPage() {
  const { id } = useParams<{ id: string }>();
  const { token } = useToken();
  const { user } = useUser();
  const navigate = useNavigate();
  const location = useLocation();
  const locationState = (location.state as { isPending?: boolean; campaignId?: string } | null);
  const isPending = locationState?.isPending ?? false;
  const campaignId = locationState?.campaignId;

  const sheetMode: SheetMode = {
    headerMode: "view",
    profileMode: "view",
    diagramsMode: "view",
    proficiencyMode: "view",
    skillsMode: "view",
  };

  // O mestre pode ter aceitado a ficha enquanto o detalhe pendente ainda estava em cache.
  const { data: charSheet, isLoading, error, refetch } = useCharacterSheet(token, id, {
    refetchOnMount: "always",
  });
  const { mutate: acceptSubmission, isPending: accepting } = useAcceptSheetSubmission(token, campaignId);
  const { mutate: rejectSubmission, isPending: rejecting } = useRejectSheetSubmission(token, campaignId);
  const { mutate: deleteSheet } = useDeleteCharacterSheet(token);

  useDocumentTitle(charSheet?.profile.nickname);

  if (!token || !id) {
    return <Navigate to="/" replace />;
  }

  const isOwner = !!charSheet && !!user && charSheet.playerUuid === user.uuid;
  const isMasterNpc = !!charSheet && !!user && charSheet.masterUuid === user.uuid && !charSheet.playerUuid;
  // Regra do back: a ficha em campanha, ou com envio pendente, é do grupo.
  const deleteBlockedReason =
    charSheet?.campaignUuid || charSheet?.submission
      ? "Ficha em campanha ou com envio pendente não pode ser excluída: o histórico é do grupo."
      : undefined;

  const activeCampaignUuid =
    charSheet?.campaignUuid ?? charSheet?.submission?.campaignUuid;

  const handleCampaignClick = () => {
    if (activeCampaignUuid) {
      navigate(`/campaigns/${activeCampaignUuid}`);
    } else {
      navigate("/campaigns/public", { state: { sheetId: id, sheetNick: charSheet?.profile.nickname } });
    }
  };

  const handleCampaignClickMaster = () => navigate(-1);

  const handleAccept = () => {
    if (!id) return;
    acceptSubmission(id, { onSuccess: () => campaignId && navigate(-1) });
  };

  const handleReject = () => {
    if (!id) return;
    rejectSubmission(id, { onSuccess: () => campaignId && navigate(-1) });
  };

  const handleEdit = () => {
    if (!charSheet?.uuid) return;
    navigate(`/charactersheet/${charSheet.uuid}/edit`);
  };

  const handleDelete = () => {
    if (!charSheet?.uuid) return;
    deleteSheet(charSheet.uuid, {
      onSuccess: () => navigate(-1),
    });
  };

  return (
    <CharacterSheetTemplate
      sheetMode={sheetMode}
      data={{
        charSheet,
        isLoading,
        error: error
          ? isApiError(error, 404)
            ? "Ficha não encontrada"
            : "Não foi possível carregar a ficha"
          : null,
        onRetry: () => void refetch(),
        notFound: isApiError(error, 404),
        onCampaignClick: isMasterNpc
          ? handleCampaignClickMaster
          : isOwner && charSheet
          ? handleCampaignClick
          : undefined,
        hasCampaign: isMasterNpc ? true : !!activeCampaignUuid,
        onAcceptSubmission: !isOwner && !isMasterNpc && isPending && !accepting ? handleAccept : undefined,
        onRejectSubmission: !isOwner && !isMasterNpc && isPending && !rejecting ? handleReject : undefined,
        manage: isMasterNpc
          ? { onEdit: handleEdit, onDelete: handleDelete, confirmMessage: "Tem certeza que deseja excluir esta ficha? Esta ação não pode ser desfeita." }
          : isOwner
          ? { deleteBlockedReason, onEdit: handleEdit, onDelete: handleDelete, confirmMessage: "Tem certeza que deseja excluir esta ficha? Esta ação não pode ser desfeita." }
          : undefined,
      }}
    />
  );
}

export default CharacterSheetPage;
