import { loginPath } from "../features/auth/tableSession";
import { useTableEntry } from "../hooks/useTableEntry";
import { useEffect } from "react";
import { Navigate, useParams, useLocation } from "react-router-dom";
import useDocumentTitle from "../hooks/useDocumentTitle";
import useToken from "../hooks/useToken";
import useUser from "../hooks/useUser";
import { useMatchDetails } from "../hooks/useMatchDetails";
import { PageLoading, PageError, PageNotFound } from "../components/templates/PageState";
import { isApiError } from "../services/httpClient";
import GamePlayerPage from "./GamePlayerPage";
import GameMasterPage from "./GameMasterPage";
import { exitFullscreen } from "../hooks/useFullscreen";
import { matchPagePath } from "../features/match/clock/endMatch";

/**
 * A rota (Tarefas 12/13, spec §3.4): lê o papel uma vez e monta a página certa. Daí para
 * baixo nenhum componente recebe `isMaster` (I2) — as exceções declaradas são
 * `TacticalMapStage.fogDisabled` e `MatchCharactersSidebar` (R25). (O `WallActionSheet` de R23
 * saiu: a parede é alvo do compositor — `docs/dev/match/combate-parede-alvo.md`.)
 *
 * A rota não muda de caminho — continua `/campaigns/:campaignId/matches/:matchId/game`.
 */
export default function GamePage() {
  const { token } = useToken();
  const { pathname } = useLocation();
  const { campaignId, matchId } = useParams<{ campaignId: string; matchId: string }>();

  // Ao sair da mesa (partida encerrada ou outra navegação) sai da tela cheia: as outras
  // páginas não têm o botão para sair dela.
  useEffect(() => () => exitFullscreen(), []);

  if (!token) return <Navigate to={loginPath(pathname)} replace />;

  return <GameRoute key={matchId} token={token} campaignId={campaignId} matchId={matchId} />;
}

function GameRoute({
  token,
  campaignId,
  matchId,
}: {
  token: string;
  campaignId?: string;
  matchId?: string;
}) {
  const { data: match, isPending, isError, error, refetch } = useMatchDetails(token, matchId);
  const { user } = useUser();
  const entry = useTableEntry(token, matchId, user?.uuid, !!match && !match.gameEndAt && !isError);

  const matchBack = {
    label: "Voltar para a campanha",
    to: `/campaigns/${campaignId}`,
  };

  useDocumentTitle("Mesa", match?.title);

  // Erro antes do carregando (ordem dos guards em src/pages/CLAUDE.md): query com erro nunca fica em "Carregando…".
  if (isError) {
    return isApiError(error, 404) ? (
      <PageNotFound title="Partida não encontrada" back={matchBack} />
    ) : (
      <PageError
        title="Não foi possível carregar a partida"
        onRetry={() => void refetch()}
        back={matchBack}
      />
    );
  }
  // Sem match/user não há como decidir o papel.
  if (isPending || !user) return <PageLoading label="Carregando partida…" />;
  if (!match) return <PageNotFound title="Partida não encontrada" back={matchBack} />;
  // Partida encerrada não volta para a mesa (spec 2026-11-08 §5): cobre quem estava offline e
  // quem digita a URL; `replace` tira a /game do histórico.
  if (match.gameEndAt)
    return <Navigate to={matchPagePath(campaignId, matchId)} replace state={{ endedByMaster: true }} />;

  if (entry.status === "inactive") return <Navigate to={matchPagePath(campaignId, matchId)} replace />;
  if (entry.status === "changed")
    return <PageError title="Sua sessão mudou." message="Recarregue a página para continuar." onRetry={() => window.location.reload()} />;
  if (entry.status === "error")
    return <PageError title="Não foi possível entrar na mesa" message={entry.message} onRetry={entry.retry} back={matchBack} />;
  if (entry.status !== "ready") return <PageLoading label="Carregando partida…" />;
  const isMaster = match.masterUuid === user.uuid;
  return isMaster
    ? <GameMasterPage token={token} campaignId={campaignId} matchId={matchId} />
    : <GamePlayerPage token={token} campaignId={campaignId} matchId={matchId} />;
}
