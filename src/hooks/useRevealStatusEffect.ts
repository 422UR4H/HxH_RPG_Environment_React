import { useMutation, useQueryClient } from "@tanstack/react-query";
import { matchService } from "../services/matchService";

/**
 * Mestre: revela a todos o que um efeito de status escondeu (`effectId` = `statusEffect.id`).
 * Não há push no WebSocket: no sucesso o histórico da partida é relido.
 */
export function useRevealStatusEffect(token: string | null, matchId: string | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (effectId: string) => matchService.revealStatusEffect(token!, matchId!, effectId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["matchHistory", token, matchId] });
    },
  });
}
