# Troca de mapa na mesa

A aba Partida do mestre mostra o mapa ativo abaixo de Nova cena. O turno aberto bloqueia a troca. Na definição obrigatória da hora inicial, o mesmo botão permite a troca simples e volta à definição da hora. O jogador recebe a mudança pelo socket.

O seletor usa os cards da campanha, sem peças. Seleção, cena e horário ficam locais até confirmar. A seção Cena e Relógio só oferece ajustes em Livre com a hora definida. Recolher conserva o resumo. O relógio continua avançando enquanto o seletor está aberto. O pedido não inclui a hora exibida se o mestre não a alterou. Uma recusa mantém o seletor aberto com o motivo. Uma desconexão descarta o pedido local e não há reenvio.

## Estado da mesa

O contrato está em `System_X_System/docs/dev/api/match-maps-live.md`. O `map_full_state` prevalece sobre o anexo REST. A revisão distingue inclusive a volta ao mesmo mapa. O socket ignora mensagens de conexões substituídas e revisões antigas. A revisão acompanha comandos espaciais. A troca invalida as consultas do vínculo e do histórico.

Uma revisão nova substitui peças, paredes, fundo, grade e visão juntos. As duas páginas remontam o visualizador Pixi e usam outro armazenamento de enquadramento. O rascunho do compositor é separado por revisão para não aplicar alvos antigos. A fila permanece. O servidor envia a projeção dos trechos por `pending_moves` depois do retrato. O histórico exibe a hora da história, quando disponível, e o nome público da chegada, mesmo que o mapa seja renomeado.
