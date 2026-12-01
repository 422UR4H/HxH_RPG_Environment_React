# Prompt — o mestre age por personagem de jogador

Projeto System X System. Front em System_X_System_React/ (Vite/React/TS), back em System_X_System/ (Go). Responda sempre em português; não leio inglês. Código em inglês; UI e comentários em português.

## O que fazer
O mestre pode agir por um personagem de jogador naquela partida (ex.: o jogador precisou sair no meio da sessão). Cross-stack: back → contrato → front (a ordem do CLAUDE.md da raiz). Use superpowers:brainstorming só para fechar o que está em "A fechar"; depois superpowers:writing-plans e superpowers:subagent-driven-development, em worktrees saindo do main. Um PR por repo, com cross-link.

## Decidido pelo dono (2026-11-30)
- **Habilitar por personagem, por partida:** na aba "Partida" do mestre, em "Configurações da mesa" (hoje um título com o selo "Em breve", `MatchTabPanel.tsx`), o mestre liga "agir por" para cada personagem de jogador. Nasce desligado e vale só naquela partida. Sem desenho mirabolante.
- Isso **substitui** a ideia anterior ("na 2ª vez que agir por ele vira padrão"): não existe contagem.
- Com o personagem habilitado, ele se comporta para o mestre como um NPC: entra nas pílulas "Agir por" e tocar na peça liga a etiqueta "agindo". Desabilitado, só se olha (como hoje).
- **O jogador vê** a ação que o mestre declarou pelo personagem dele.
- **Só o mestre cancela** a ação que ele mesmo enviou (o jogador não cancela a do mestre).
- **O registro de que foi o mestre quem agiu por aquele personagem tem de existir** (persistido, e legível no histórico).

## Estado de hoje
- Contrato: `System_X_System/docs/dev/api/match-combat-ws.md` §2 ("Ficha de jogador continua negada ao mestre"). `charToPlayer[actorId] == remetente` decide quem envia.
- Back (`internal/domain/match/matchsession/match_session.go`): `indexParticipants` (monta `charToPlayer`; NPC → `master_uuid`), `EnqueueAction` (recusa com `ErrActionActorMismatch`), `AttachReaction` e o cancelamento usam a mesma posse. Também dependem dela: `ownQueue` e `ownReactions` do `match_full_state`, as visões por jogador (`internal/app/game/room.go`), o `character_hp_changed` e o catálogo de combate (`internal/app/api/sheet/get_combat_catalogue.go`, confirmar se o mestre lê o de ficha de jogador).
- Cuidado: **não** trocar o dono em `charToPlayer` para o mestre — névoa, visões e posse do jogador saem dali. É uma permissão a mais, com o autor da ação gravado à parte.
- Segredo do mestre: o jogador só vê o card do que enviou e o já aberto. Esta é uma exceção explícita: ele vê a ação do próprio personagem declarada pelo mestre.
- Front (depois do PR #121, F2): `GameMasterPage.tsx` (`npcs`, `npcIds`, `chooseActor`, `headTag`, `handlePieceTap`, pílulas "Agir por"), `MatchTabPanel.tsx`, `DeclaredActions`/`CancelDeclaredDialog` (a ação do mestre aparece para o jogador sem "Cancelar"), `EventStream`/`historyRows` (o registro). Doc: `docs/dev/match/painel-de-acao.md` e §8.2 de `docs/superpowers/specs/2026-11-25-match-front-status-effects-po.md`, que precisa ser atualizada com as decisões acima.

## A fechar com o dono (poucas, com recomendação)
1. Com o personagem habilitado, o jogador **ainda** pode agir por ele ao mesmo tempo? Recomendo sim: os dois enviam, cada um cancela só o que enviou.
2. O mestre também **reage** pelo personagem habilitado? Recomendo sim, pela mesma permissão (o jogador ausente não reagiria).
3. Como o registro aparece: recomendo "Mestre, por Gon" na fila, nas ações declaradas e no histórico, para quem já vê aquela ação.
4. O jogador é avisado quando o mestre liga/desliga a permissão? Recomendo um aviso curto na pilha de avisos da mesa.
5. Ações já na fila quando o mestre desliga: recomendo que fiquem.

## Entrega
CLAUDE.md da raiz: migração e contrato no back (com `documentation-map.yaml`), testes de integração, smoke; no front, navegador como evidência, mestre e jogador, contas do devseed (nunca derrube a minha aba logada). PR em português com "Decisões tomadas" e o que não foi verificado.
