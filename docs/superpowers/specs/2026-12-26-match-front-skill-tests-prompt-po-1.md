# Perguntas do PD do front à PO: status e CD (2026-12-28)

Vêm da revisão do dono sobre as telas de aplicar status. "Dono" é a posição dele; "PD", a recomendação do front.

**1. Lesionado, parte Inutilizada: tem níveis de desvantagem?** Muda a regra de 2026-12-19.
- Dono: não; o número só em Machucado.
- PD: concordo. Se o mestre deixar a ação passar, a parte Inutilizada pesa 1 nível fixo, inclusive quando era Machucado 3
  e piorou. As alternativas são o teste falhar sozinho ou não pesar nada.

**2. Somar num status que a pessoa já tem: o mestre pode trocar o apelido e quem vê no mesmo pedido?** Hoje os dois são
ignorados.
- Dono: sim.
- PD: sim, só no pedido do mestre. Campo não mexido fica como está (em vários personagens, o de cada um).

**3. CD em dados: o mestre pode rolar, ver e rolar de novo antes de confirmar?** Hoje o servidor rola uma vez, ao aplicar.
- Dono: sim, e também quer continuar podendo aplicar sem rolar.
- PD: os dois caminhos. Se rolou na tela, vai só o número; se não rolou, vão os dados e o servidor rola, como hoje. Não
  muda o back. No primeiro caminho, o histórico não sabe que a CD saiu de dados.
- Vale também para a CD do teste pedido e a do teste dentro da ação? (PD: sim)

**4. Sentido anulado: confirmar o que ele pesa fora do sentido.**
- Dono: entende o Anulado como falha automática, sem desvantagem nem penalidade.
- No código é assim nos testes do sentido. Fora deles, a Visão anulada dá 1 desvantagem fixa em ataque, defesa e esquiva;
  o equilíbrio anulado, em ataque, defesa, esquiva e movimento.
- PD: manter esse 1 fixo, sem o mestre escolher, e a tela avisar. Confirma?

**5. Um nome que junte Desvantagem e Penalidade.**
- Dono: "Penalidade" não pode ser o nome do grupo e também o de um dos dois.
- O código tem o mesmo problema: a peça `testPenalty` guarda `Disadvantage` e `Penalty`. A página viva usa "O que pesa nos
  testes".
- PD: "Efeito nos testes". Serve também ao Anulado, em que o efeito é a falha automática. Tem nome melhor?

**6. CD e CDV: vê problema?** O dono ainda fala com o designer; não mude a página por isso.
- "CD (Classe de Dificuldade)" é o número fixo; "CDV (Classe de Dificuldade Variável)", o que desce até o status sair (os
  "pontos para sair" e a "intensidade").
- Dúvida do PD: no Sangrando, no Queimando e no Envenenado a CDV também tira Vida.

**Já decidido pelo dono:** na tela, a dificuldade do Preso por algo se chama "CD para se soltar".

Responda por número, com a regra final e o que muda no back, se mudar.
