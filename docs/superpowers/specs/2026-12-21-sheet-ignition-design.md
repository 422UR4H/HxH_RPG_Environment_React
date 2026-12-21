# Abertura da ficha e folhas da mesa

## Objetivo

Suavizar a primeira abertura da ficha, dentro e fora de `/game`, especialmente no Moto Edge 50 Neo e no Galaxy Tab S9. A referência visual é a V4 de 21/12, com os dois brilhos ligados. A entrada e o círculo do Nen mudam por decisão do dono. A luz em repouso mantém o estilo atual.

## Traçado

- Físico e mental em 850 ms. Dois traços saem do topo e percorrem cada lado até a base, em velocidade contínua por comprimento, sem parar nos nós. O mental segue sem contas intermediárias.
- Nen em 1.900 ms. Círculo exato no viewBox 1280 × 1024, centro (630,2 e 511,87) e raio 495. En e Kou nos extremos horizontais. Ken e Shu à esquerda, Ryu e In à direita, a 267,7 do eixo vertical. Calcular a ordenada pelo raio, com simetria acima e abaixo. Mesma geometria da entrada ao repouso, inclusive no painel de regras.
- Ten dispara os percursos até Shu e Ren. Ao chegar ao Shu (18% do tempo), o círculo parte dele em sentido horário com velocidade constante e volta a ele no fim. Ao chegar ao Ren (20,7%), Ten e Ren avançam até En, Ren avança até Ken e a seta curva segue até Gyo (50,3%). Gyo envia luz a Ryu e Kou. Zts acende em 58,6% e segue até In e Kou. Setas aparecem na passagem do traço. Derivar os instantes de chegada a En, Ken, Ryu, Kou e In do ângulo de cada nó a partir de Shu.
- Luz com degradê desde a ponta do filamento. Cada nó emite um brilho breve ao nascer. Para os nós de chegada, antecipar o pico em relação ao centro pelo tempo de percorrer o raio na velocidade local do traço. No contorno do Nen usar o arco até a borda. A luz cresce na aproximação (12 a 36 ms na prévia) e cai em cerca de 295 ms. Sem degraus de cor nem curvas poligonais.
- **O fechamento visual é o contato com a borda do nó**. Nesse quadro o diagrama já está no pico de brilho e começa a transição suave para a respiração em aproximadamente 490 ms. Completar o trecho sob o nó no mesmo quadro. Físico e mental visíveis juntos usam o mesmo relógio de animação, com os picos dos nós inferiores e dos dois diagramas juntos. No Nen, o fechamento ocorre no retorno à borda de Shu. Sem espera, apagão ou segundo pulso atrasado.

## Desempenho e alternativas

O desenho por segmentos com desfoques animados custa pintura durante a montagem. Traços brancos isolados e faixas de cor foram descartados pelo acabamento. A V4 usa uma camada temporária com imagens pequenas de luz reaproveitadas, curvas e núcleo nítido, seguida pela composição com o desenho definitivo. Usar essa referência para o resultado visual e medir a técnica no produto. Não copiar os controles da prévia para a ficha.

Preservar a respiração individual e por camada, inchaços, pausa fora da tela, ignição ao reaparecer, interação, pintura parcial das regras, alinhamento das fases e estado final imediato com movimento reduzido. Manter as sobreposições sem capturar eventos, teto de 4 px por σ nos bitmaps, descarte em cancelamentos e liberação dos recursos temporários. Não fazer trabalho por quadro com a ficha escondida.

O pico da geração das imagens definitivas é um problema separado. Comparar distribuição entre quadros com prazo, troca progressiva por camada e processamento fora da thread principal quando viável. A geração atual já separa tarefas. Escolher pelo resultado medido. Começar com os dois brilhos e a construção em todos os aparelhos. Se houver regressão, medir a remoção seletiva dos efeitos e, em último caso, da entrada na mesa, preservando a luz contínua. Validar a mudança de experiência com o dono antes de ativá-la. Nenhum corte por modelo de aparelho nesta proposta.

## Mesa

- No layout empilhado, as folhas com recuo lateral usam a largura da ficha. Margem de 12 px por lado no celular abaixo de 600 px e 16 px no tablet. Ação acompanha a ficha inclusive com Histórico encaixado. Folhas já de ponta a ponta permanecem assim. Preservar X, avatar, barras e alvos de toque.
- Rodapé horizontal do jogador com altura visual constante de 66 px, aberto ou fechado, preservando o recorte e botão de envio de 48 px só na Ação. Sem saltos no mapa. Preservar a altura inicial própria de cada folha, limites, inércia, encaixe e gestos. Não alterar as colunas laterais.

## Verificação

Testar geometria, progressão e sincronismo, cancelamento, movimento reduzido e layout. Conferir no Chrome a ficha avulsa, painel de regras e mesa dos dois papéis, reabertura, cliques, rolagem, mudança de orientação e fim do conteúdo. Comparar quadros congelados em DPR 1 e 2 com a versão anterior nas partes preservadas, isolando mudanças intencionais. Conferir o quadro de fechamento e o seguinte.

Medir a primeira abertura com `coldab.mjs` (oito amostras por lado intercaladas com a main, CPU 4×, sem perfilador) e os demais cenários com `perf.mjs`, porta 5173, apenas contas da seed. Conferir memória, estabilidade com a ficha aberta e fechada e custo de reabrir. Atualizar documentação viva e apresentar no PR a tabela antes/depois e as limitações, inclusive aparelhos reais não verificados.
