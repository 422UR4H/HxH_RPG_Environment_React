# F4 — rodada de ajustes 3 do dono (2026-12-10)

Branch: `feat/status-effects-apply-f4` (PR #128). Sem spec novo: a fonte é o pedido do dono, registrado abaixo, e as
notas `docs/superpowers/specs/2026-12-04-status-effects-front-f4-f5-notas.md` (decisões até a 54).

## Pedido do dono

1. O "?" (`FieldHelp`) ainda está baixo em relação ao rótulo: subir mais um pouco.
2. Linhas de personagem do "Aplicar em" (`CharacterRowCard`): o degradê marrom sobre a capa "não está nada legal".
   Usar um degradê **escuro**, o mesmo sombreamento dos cards de personagem (`gradients.cardScrim`), para ler nome e
   classe e ainda ver a capa por trás.
3. Os checks dessa lista (caixas "Recebe" e "Vê") precisam de **feedback ao passar o mouse**, no padrão do site.
4. O Apelido do status vira uma **faixa marrom mais escura** que contém a linha do rótulo + "Digitar ⌄"; ao abrir, o
   campo (e as pílulas de sugestão) ficam dentro da mesma faixa.
5. Manter o botão de recolher: aberto, "Digitar ⌄" vira **"Fechar ⌃"**, que recolhe o campo de novo.

## Global Constraints

- Código e títulos de teste em inglês; comentários, UI e docs em português.
- Cores só por token de `src/styles/tokens.ts` (`colors`, `gradients`, `alpha`); seguir `src/styles/CLAUDE.md`.
  Palette nova é proibida (pare e reporte). Gradiente novo mora em `gradients`, montado com cores semânticas.
- Botões só de ícone e hover: `src/components/CLAUDE.md` ("Botões só de ícone vazam") e `src/styles/iconButtonFx.ts`.
  Hover só com `@media (any-hover: hover)` (no toque ele fica preso).
- Não regredir o resto: seleção verde da linha, linha esmaecida de "já aplicado", selo NPC, olho do "Vê", tamanhos
  das caixas (26 px) e do check (40 px vazando), pílulas de sugestão, o campo aberto direto no computador.
- Commits por nome de arquivo, terminando com `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Sem push.

## Task 1 — "?" no centro do rótulo, linha de personagem com sombra escura, hover nos checks

Arquivos: `src/features/match/status/form/formControls.tsx`, `CharacterRowCard.tsx`, `ApplyToBox.tsx`,
`src/styles/tokens.ts`, `src/styles/iconButtonFx.ts`, testes em `src/features/match/status/form/__tests__/`.

1. **"?":** medido no navegador a 1280 px, o círculo do "?" (22 px) tem o centro **3 px abaixo** do centro das
   maiúsculas do rótulo ("QUEM VÊ"). Suba o ícone 3 px sem mudar a altura da linha (ex.: `translate: 0 -3px` no
   `HelpAnchor`, ou ajustar as margens negativas para `-5px 0 -1px`). Constante nomeada com comentário dizendo de onde
   vem o número. Vale para todo `FieldHelp`.
2. **Sombra da linha de personagem:** troque o `::after` marrom do `Cover` por um gradiente escuro novo em
   `gradients`, o `cardScrim` deitado e curto (correção do dono: não vai até a metade da linha, só garante a leitura
   até o fim do nick e da classe, com a suavidade do `cardScrim`): `cardScrimSide = linear-gradient(to right,
   overlayDark 0, overlaySoft 165px, transparent 225px)` (o texto começa em ~61 px e a classe termina em ~146 px),
   com comentário de uso. Nome e classe ganham o `text-shadow: 0 2px 6px colors.shadowText` do `NavigationCard`. Sem capa, a linha
   fica como hoje (fundo `surfaceSidebar`), sem sombra por cima.
3. **Hover nos checks (`CheckBox` do `ApplyToBox`, os dois: Recebe e Vê):** o mesmo idioma do `iconButtonFx` (cresce
   e acende o halo dourado), aplicado à própria caixa, porque a caixa vazia não tem ícone dentro. Exporte de
   `iconButtonFx.ts` um efeito para elemento que é o próprio ícone (ex.: `selfIconFx(scale)`: no hover
   `scale` + `filter: haloShadows`; no `:active` `scale: 0.98`; transição `iconFxTransition`), reaproveitando o
   `haloShadows` que já existe (sem duplicar o halo). Use escala 1.15 (ícone pequeno). Desativado (se houver) não
   reage.
4. Testes: gradiente novo usado pela linha (o `Cover` monta `gradients.cardScrimSide`); os checks com o efeito
   (estilo com `any-hover` e o halo). Rode a suíte completa, `npx tsc --noEmit -p tsconfig.app.json` e o lint.

## Task 2 — Apelido numa faixa escura, com "Digitar ⌄" / "Fechar ⌃"

Arquivos: `src/features/match/status/form/AliasField.tsx` (e `StatusFormFields.tsx` se a grade da edição precisar),
testes em `src/features/match/status/form/__tests__/`.

1. **Faixa:** o `AliasBox` ganha fundo `colors.surfaceRecessed` (brown950, o próximo marrom abaixo do brown900 da folha;
   por acaso é o mesmo tom da régua),
   `border-radius: 8px` e respiro interno (~8 px em cima e embaixo, 10 px dos lados). Dentro dela: a linha do rótulo
   com o botão à direita, o campo aberto e as pílulas de sugestão. O botão continua na mesma linha do rótulo e a
   linha não cresce (a seta vaza como hoje, `margin-block` negativa).
2. **Toggle no toque:** fechado, "Digitar" + `ExpandButton isExpanded={false}` (como hoje); aberto, o mesmo botão
   diz "Fechar" com `ExpandButton isExpanded` (seta para cima) e recolhe o campo. `aria-expanded` no botão, e
   `aria-controls` apontando o campo. Abrir pelo botão foca o campo (como hoje); fechar devolve o foco ao botão.
   Recolher **não apaga** o apelido.
3. **Apelido escondido:** recolhido com um apelido digitado que não é uma das pílulas, mostre o texto numa linha
   abaixo do rótulo, dentro da faixa (mesma fonte do campo, cor `textMuted`, uma linha com reticências), para o
   mestre não perder de vista o que vai ser enviado. Com uma pílula marcada, a pílula já mostra: sem linha extra.
4. **Computador (mouse):** o campo segue sempre aberto e sem botão (como hoje), dentro da faixa.
5. **Janela de edição no computador:** a grade rótulo | controle do `StatusFormFields` continua funcionando dentro
   da faixa; confira que nada sobra para fora dela.
6. Testes: toggle Digitar → Fechar → Digitar (texto, `aria-expanded`, foco), apelido mantido ao recolher, linha de
   apelido escondido (aparece só com texto que não é pílula), mouse sem botão. Rode a suíte completa, tsc e lint.

## Depois das tasks (controlador)

Prova no navegador (toque 390/753/844, mouse 1280), docs (`docs/dev/match/status-aplicar.md` e decisões 55+ nas
notas), push, PR #128, F5 reposicionada.
