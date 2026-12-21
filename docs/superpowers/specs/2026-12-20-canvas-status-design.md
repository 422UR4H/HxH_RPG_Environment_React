# Status no canvas da partida

O mestre precisa aplicar o primeiro efeito e corrigir Vida, Stamina e Aura sem sair do mapa. Quem joga precisa reconhecer um efeito que somente ele e o mestre conhecem, inclusive em outro personagem visível. Desenho escolhido na v5, com a divisória corrigida para o mesmo branco a 14% da borda.

## Alternativas

Uma janela separada facilitaria a edição, mas tiraria a referência da peça. A caixa redesenhada da v1 perdeu os padrões da mesa. A escolha foi acrescentar os recursos ao popover atual, com duas entradas. Diminui o caminho até a ação sem modificar o modo de consultar os efeitos.

## Interação

- Tocar na faixa abre a caixa atual com barras grandes e ajustes recolhidos. Tocar no conjunto de barras abre a mesma caixa com os ajustes visíveis para o mestre. Com zero efeitos continua disponível o botão de aplicar. Sem X ou título novo. Preservar lápis, formulários, nomes quando há grupos e regra da peça superior na mesma casa. Escape, toque fora e zoom do mapa fecham. Dentro, a roda não fecha nem muda o mapa. No seletor, sobe ou desce o valor, respeitando limites. Permitir rolar o conteúdo se a caixa não couber.
- Barras arredondadas de 10 px, rótulo e atual/máximo. A seta do site expande, selecionar uma barra muda o recurso. Retirar, Somar e Definir usam o seletor segmentado e o NumberStepper em versão cinza local, número branco. Prévia com destino e diferença, movimento de 190 ms ao ajustar, 320 ms ao aplicar, respeitando redução de movimento. Trecho de ganho clareado 45% e de perda escurecido 35%, mesma altura. Resumo branco com marca na cor da barra. Fundo atual. Aplicar verde de 34 px com alvo de 44 px. Separador até as bordas. Sem os controles de comparação do protótipo.
- Preservar a largura de 80% da casa. Espessura de 8% do diâmetro desenhado, mínimo 5 px. Usar o mesmo vão variável entre barras e efeitos. Faixas centradas sem saltos verticais entre vizinhos. Comprimir de forma sincronizada pelo zoom com os mesmos ícones, +N e bolinha. Preservar Morto, balões e agrupamento na mesma casa.
- Anéis encostados ao gungi, concêntricos e contidos na casa. Seleção dourada, inspeção cinza, alvo vermelho e turno verde por fora. Incluir seleção, alvo próprio e turno simultâneos.
- Só mestre e dono veem valores exatos. Jogador lê os efeitos que recebe. No caso exclusivo, repetir o esmaecimento e o olho da caixa do mestre com “só você e o mestre”. Não expor listas, contagens ou nomes de observadores.

## Decisões técnicas propostas

Comando do mestre na sala ativa, sem custo de ação. Validar no servidor personagem, barra, operação, valor e limites individuais inclusive Vida negativa. Manter a regra de morte e volta existente. Correções manuais permanecem dentro da barra, sem contornar Morto. Persistir como as outras alterações do mestre dentro e fora de turno. Atualizar mestre e dono ao vivo e na reconexão. Falha deve permitir correção sem simular sucesso. A exclusividade vem da projeção por destinatário no servidor e independe da névoa momentânea. Contrato e nomes técnicos ficam a cargo da implementação.

## Verificação

Cobrir permissões, limites, persistência, reconexão, projeções, cliques, zoom, toque e roda. Conferir em partida local com mestre e jogador, incluindo personagem sem efeitos, zoom afastado, peças vizinhas e anéis simultâneos.
