# Troca de mapa na mesa

A aba Partida do mestre mostra o mapa ativo abaixo de Nova cena. O mestre define a hora inicial antes de trocar de mapa. A troca exige conexão com a sala e turno fechado. Se a mesma conta assumir a mesa em outra aba, o mestre pode retomar a conexão com **Usar aqui**, inclusive na janela da hora inicial. O horário digitado fica preservado até o servidor confirmar a hora. O jogador recebe a mudança pelo socket.

O seletor usa os cards da campanha, sem peças. Seleção, cena e horário ficam locais até confirmar. A seção Cena e Relógio só oferece ajustes em Livre com a hora definida. A caixa expansível segue o padrão dos status. O seletor de cena marca a opção atual em verde. Recolher conserva o resumo. O relógio continua avançando enquanto o seletor está aberto. O pedido não inclui a hora exibida se o mestre não a alterou. Uma recusa mantém o seletor aberto com o motivo. Uma desconexão descarta o pedido local e não há reenvio.

## Conta antes da troca

Se a hora avançar ou uma nova cena fechar um round contado, o servidor pode pedir a
[confirmação da conta](relogio-da-historia.md#conta-de-avanço-e-recuo) com `clock_jump_preview`.
Ela vem depois da confirmação de dias de treino, quando houver. A janela “Trocar de mapa e
avançar …?” cobre o seletor. Até a troca de revisão, o mapa continua no lugar.

O botão “Trocar de mapa” reenvia o `change_map` original com `confirmPreview`. O destino, a
revisão da abertura, a categoria, as descrições, o horário e `confirmLongSkip` permanecem
iguais. Se a conta caducar, o pedido sai de novo sem o identificador da prévia. A nova conta
avisa da mudança. Uma recusa da própria troca, inclusive por revisão antiga, fica no seletor.
Cancelar a conta ou usar Esc não envia nada e devolve o seletor editável com a escolha intacta.

## Estado da mesa

O contrato está em `System_X_System/docs/dev/api/match-maps-live.md`. O `map_full_state` prevalece sobre o anexo REST. A revisão distingue inclusive a volta ao mesmo mapa. O socket ignora mensagens de conexões substituídas e revisões antigas. A revisão acompanha comandos espaciais. A troca invalida as consultas do vínculo e do histórico.

Uma revisão nova substitui peças, paredes, fundo, grade e visão juntos. As duas páginas remontam o visualizador Pixi e usam outro armazenamento de enquadramento. O rascunho do compositor é separado por revisão para não aplicar alvos antigos. A fila permanece. O servidor envia a projeção dos trechos por `pending_moves` depois do retrato. O histórico exibe a hora da história, quando disponível, e o nome público da chegada, mesmo que o mapa seja renomeado.

## Arrumar após a troca

Ao receber uma revisão nova depois da entrada na mesa, o mestre entra em **Arrumar**. A carga inicial e a reconexão na mesma revisão respeitam o modo atual. Abrir ou cancelar o seletor e receber uma recusa não iniciam a arrumação.

Com a lateral aberta, o painel passa para **Personagens**. Com a lateral fechada, o painel abre nessa aba quando o tabuleiro não tem peças. A escolha acontece só ao ativar o modo. Cada gesto de mover, pôr ou tirar envia a ação diretamente. O tabuleiro espera a resposta do servidor. Clicar de novo em **Arrumar** encerra o modo. Fora dele, arrastar um card para o mapa ainda pede confirmação.
