// Design tokens em duas camadas. Regras e fluxo para cor nova: src/styles/CLAUDE.md.
//
// 1. `palette`  — o ÚNICO lugar com hex/rgba. Nome = matiz + intensidade. Componentes não importam.
// 2. `colors`   — semântica: o que os componentes usam. Nome = papel, com prefixo de um grupo fechado
//                 (brand, surface, text, border, action, feedback, status, vital, map, overlay, shadow).
//                 Dois papéis podem apontar para a mesma cor da palette: é isso que deixa um mudar
//                 sem caçar os usos do outro.

export const palette = {
  // neutros
  neutral0: "#ffffff",
  neutral100: "#e0e0e0",
  neutral200: "#cccccc",
  neutral300: "#aaaaaa",
  neutral400: "#888888",
  neutral500: "#666666",
  neutral600: "#555555",
  neutral700: "#444444",
  neutral800: "#333333",
  neutral850: "#252525",
  neutral900: "#1c1c1c",
  neutral1000: "#000000",

  // mapa tático, à parte das quatro paletas: palco e paredes
  navy950: "#0b1220",
  ochre700: "#a16207",
  slate400: "#94a3b8",
  slate500: "#64748b",
  purple500: "#a855f7",

  // marrons dos painéis
  brown500: "#604d31",
  brown600: "#5a4529",
  brown700: "#493823",
  brown850: "#382a1a",
  brown900: "#2d2215",
  brown950: "#1f180f", // o passo abaixo do 900 (luz 9%): faixas e fundos rebaixados

  // verdes: 4 variações (escuro do cabeçalho, base, intermediário, saturado)
  green900: "#08491f", // cabeçalho; reservado a outros usos escuros
  green700: "#107135", // base
  green600: "#17993d",
  green500: "#1fc140", // saturado

  // vermelhos
  red800: "#ba1a3e", // base
  red700: "#cb1437",
  red600: "#db0e2f", // saturado
  red500: "#ff5257", // combate: Atacar, linha de ataque, anel do alvo

  gold800: "#b8860b", // escuro
  gold700: "#dba306", // base
  gold400: "#ffc300", // saturado: EXP, anel de seleção
  gold300: "#ffa216", // quente: borda de item aberto, alça skew, botões laranja

  // azuis: 4 variações
  blue700: "#2e5397", // base
  blue600: "#4b70a4", // claro (degradê do login)
  blue500: "#38bdf8", // combate: movimento no mapa e nos botões Mover
  blue400: "#4da3ff", // saturado (mana)
} as const;

/** `alpha(colors.feedbackDanger, 0.2)` → `rgba(255, 28, 28, 0.2)`. Só aceita hex de 6 dígitos. */
export function alpha(hex: string, a: number): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
}

export const colors = {
  // brand
  brandPrimary: palette.green900, // cabeçalho verde das páginas
  brandAccent: palette.green700, // verde interativo: botões, anéis e bordas de foco, submit

  // surface — opacas
  surfaceSidebar: palette.brown900, // fundo da sidebar de personagens/regras
  surfaceSidebarGutter: palette.brown950, // as laterais de 8 px da lista de personagens, mais escuras que o miolo
  surfaceTabStrip: palette.brown850, // faixa das abas Histórico/Personagens da coluna da mesa (pedido do dono: Marrom 850)
  surfaceNav: palette.brown850, // rodapé da mesa no empilhado, à frente do cartão de ação
  surfaceRecessed: palette.brown950, // fundo rebaixado de painel da mesa (a fila do mestre)
  surfaceInput: palette.brown700, // fundo de campo de formulário e de seção de regra
  surfaceInputHover: palette.brown850, // hover de linha e de item na mesa (fila, compositor)
  surfaceTabPanel: palette.brown700, // painel das abas de pasta e a aba ativa, que se funde a ele
  surfaceTabInactive: palette.brown900, // aba de pasta inativa
  surfaceTabInactiveHover: palette.brown850, // aba inativa sob o ponteiro
  surfaceScrollTrack: palette.brown700, // trilho da scrollbar (tema earth)
  surfaceScrollThumbHover: palette.brown600, // polegar da scrollbar no hover (tema earth)
  surfaceScrollThumbAccent: palette.red800, // polegar da scrollbar (tema dark, o global)
  surfaceScrollThumbAccentHover: palette.red600, // polegar da scrollbar (tema dark) no hover
  surfaceMuted: palette.neutral800, // cartão escuro de reserva (participante sem dados privados)
  surfaceControl: palette.neutral700, // superfície interna de controle: fundo da barra, card de atributo
  surfaceDisabled: palette.neutral700, // controle desativado sobre painel escuro: lobby, barra do mestre
  surfaceNeutral: palette.neutral600, // fundo neutro secundário: trilho da barra de EXP, campos de perfil
  surfaceNeutralHover: palette.neutral500, // hover do fundo neutro (BackgroundButton)
  surfaceHeaderDefault: palette.neutral850, // fundo padrão do PageHeader
  surfaceHeaderDark: palette.neutral1000, // PageHeader em páginas escuras (home, fichas)
  surfaceBar: palette.neutral850, // fundo escuro da barra de EXP
  surfaceDeep: palette.neutral900, // prévia do ImagePickerModal, trilho da scrollbar dark
  surfacePanel: palette.neutral900, // painel do ManageButton
  surfaceModal: palette.neutral850, // modal do ImagePickerModal, hover de item do ManageButton
  surfaceFade: alpha(palette.brown700, 0.9), // degradê do texto expansível, casado com surfaceInput
  surfaceActorRow: alpha(palette.green500, 0.25), // linha de ordem destacada do ator no combate
  // Histórico da mesa: cada tipo de card é um marrom, do mais claro (o que está acontecendo) ao
  // mais rebaixado; o sistema (rodada, regime, cena, relógio) nem tem fundo — é o da coluna.
  surfaceHistoryTurnOpened: palette.brown600, // card do turno aberto agora: o mais claro, o que está em jogo
  surfaceHistoryTurn: palette.brown700, // card do turno fechado: o evento principal, o marrom dos cards do site
  surfaceHistoryMaster: palette.brown950, // card de ação do mestre fora de um turno: o rebaixado da fila do mestre
  surfaceHistoryHp: palette.brown850, // card de mudança de HP (dano, cura, sem mudança): a faixa de HP é quem fala

  // text
  textPrimary: palette.neutral0,
  textMuted: palette.neutral100,
  textDisabled: palette.neutral200,
  textOnLight: palette.neutral1000,
  textPlaceholder: palette.neutral400, // rótulos de formulário, legenda da área de soltar
  textPlaceholderStrong: palette.neutral300, // texto de ajuda e rótulo secundário
  textInputPlaceholder: palette.neutral300, // placeholder de campo sobre surfaceInput (4,8:1)
  textInputDisabled: palette.neutral300, // campo desabilitado ou vazio
  textLabelMuted: palette.neutral300, // rótulos dos grupos de atributos
  textDisabledOnDark: palette.neutral300, // rótulo de controle desativado sobre surfaceDisabled
  textFaint: palette.neutral600, // opção desabilitada de lista
  textHint: palette.neutral500, // legenda e dica nas áreas de soltar
  textLinkOnLight: palette.blue700, // links sobre fundo branco (telas de login e cadastro)

  // border
  borderInput: palette.brown500,
  borderDivider: palette.neutral500,
  borderTab: palette.brown900, // traço das abas de pasta e do painel: marrom-escuro, para não pesar sobre o mapa (aprovado pelo dono e pelo designer)
  borderMuted: palette.neutral600, // borda neutra de uso geral
  borderStrong: palette.neutral500, // borda e texto neutro nas áreas de soltar
  borderLight: palette.neutral400, // borda em repouso do BackgroundButton
  borderAccent: palette.red800, // borda de destaque: hover/ativo dos cards de ficha e de navegação
  // Histórico da mesa: moldura de 1 px de cada card e a faixa de 3 px na beira esquerda.
  borderHistoryFrame: palette.brown500, // moldura do card de turno fechado: a borda do card de campanha
  borderHistoryFrameMaster: palette.brown700, // moldura do card de ação do mestre
  borderHistoryFrameHp: palette.brown700, // moldura do card de HP sem mudança (dano e cura tingem a moldura com a faixa)
  borderHistoryFrameSystem: palette.brown850, // moldura do card de sistema, que não tem fundo
  borderHistoryFrameCancelled: palette.brown600, // moldura tracejada da ação cancelada (o que não aconteceu)
  borderHistoryTurnOpened: palette.green500, // faixa do turno aberto: o verde de turno aberto do mapa
  borderHistoryTurn: palette.gold700, // faixa do turno fechado: o ouro de destaque, o evento principal
  borderHistoryMaster: palette.brown500, // faixa da ação do mestre: marrom, para o ouro ficar só com o turno
  borderHistoryDamage: palette.red600, // faixa do dano: o vermelho do HP
  borderHistoryHeal: palette.green500, // faixa da cura: o verde saturado, bem mais claro que o vermelho do dano

  // action
  actionAccent: palette.gold300, // borda de item aberto, variante laranja dos botões
  actionDisabled: alpha(palette.gold700, 0.45), // submit desabilitado
  actionHighlight: palette.gold700, // controles do header (seta, logo): halo do hover e anel de foco
  actionHighlightOnLight: palette.blue700, // anel de foco sobre superfície clara: cartão do login e do cadastro
  actionDestructive: palette.red700, // botões que removem, excluem, rejeitam ou saem: nunca o vermelho base (é o da peça)
  actionDestructiveText: palette.red500, // texto de ação destrutiva sobre painel escuro: o contraste manda (4,8:1 no hover #252525, 5,4:1 no painel #1c1c1c; o red600 dava 3,0 a 3,3)
  actionConfirm: palette.green500, // contorno da ação de aceitar sobre painel escuro (o verde base some ali)
  actionCurrent: palette.green500, // item atual: o capítulo em que a leitura está (painel de regras); o valor e o marcador do centro do campo numérico da mesa (7,3:1 sobre surfaceRecessed)

  // feedback
  feedbackDanger: palette.red600, // erro, alerta, perigo, falha em combate
  feedbackInputError: palette.red600, // borda, rótulo e mensagem de erro de campo nas telas de login e cadastro (4,9:1 sobre o branco)
  feedbackWarning: palette.gold400, // texto de aviso no seletor de imagem
  feedbackWarningBorder: palette.gold700, // borda e pílula de aviso
  feedbackWarningBg: alpha(palette.gold700, 0.12), // fundo do aviso
  feedbackProgress: palette.green500, // indicador de carregamento (arco do spinner)
  feedbackDangerText: palette.red500, // título de erro sobre fundo escuro

  // status
  statusScheduled: palette.blue700, // selo agendada: fundo de pílula com texto branco
  statusOngoing: palette.green700, // em andamento, NPC, aceitar (fundo de pílula com texto branco)
  statusPublic: palette.green500, // campanha pública: texto sobre fundo escuro
  statusEnded: palette.red800,
  statusLeft: palette.neutral600,
  statusPending: palette.blue700,
  statusRating: palette.gold400, // estrela de avaliação
  statusCampaign: palette.gold400, // vínculo da ficha com uma campanha
  statusComingSoon: palette.gold400, // selo "Em breve": função anunciada que ainda não existe
  statusEffectBody: palette.gold300, // efeito de status do corpo inteiro (paralisado, atônito, atordoado, inconsciente, preso)
  statusEffectBodyPart: palette.ochre700, // efeito de status de uma parte do corpo (lesionado, lento)
  statusEffectSense: palette.blue400, // efeito de status de um sentido (visão, audição, olfato, tato, paladar)
  statusEffectLife: palette.red600, // efeito que tira vida com o tempo (sangrando, queimando, envenenado)
  statusEffectAir: palette.neutral100, // sobrevivência (asfixiando e congelando)
  statusCold: palette.blue400, // intensidade na tabela do frio
  statusWarmth: palette.gold300, // aquecimento na tabela do frio
  statusEffectGuard: palette.gold400, // efeito de status de postura (caído, no ar, guarda aberta)
  statusEffectMind: palette.purple500, // efeito de status sobre a mente (compelido, controlado)
  statusEffectPresence: palette.neutral300, // efeito de status de presença (escondido)
  statusEffectWeakenedPhysical: palette.red600, // debilitado na aptidão física (Corpo debilitado)
  statusEffectWeakenedMental: palette.purple500, // debilitado na aptidão mental (Mente debilitada)
  statusEffectWeakenedSpiritual: palette.blue400, // debilitado na aptidão espiritual (Espírito debilitado)
  statusEffectDead: palette.red600, // selo "Morto": o vermelho do Badge de perigo (feedbackDanger)
  statusEffectPublic: palette.green500, // rótulo "público" na caixa de status do mestre

  // vital — esquemáticas da ficha
  vitalHp: palette.red600,
  vitalSp: palette.green500,
  vitalAura: palette.blue400, // barra de Aura da peça e do popover
  vitalExp: palette.gold400, // barra de EXP do personagem
  vitalSkillExp: palette.red600, // barra de EXP de habilidade e atributo
  vitalPoints: palette.green500, // pontos a distribuir

  // map — mapa tático (as cores do Pixi entram por aqui; converta com parseInt(hex.slice(1), 16))
  mapSelectionRing: palette.gold400, // anel da peça selecionada
  mapTargetRing: palette.red500, // anel do alvo em combate: o matiz do ataque, distinto do dourado da seleção
  mapInspectRing: palette.neutral300, // anel de "só olhando" (F7): neutro, nunca o dourado do ator
  // movimento = azul-ciano: complementar do vermelho do ataque (mapAttackIntent) e seguro p/ daltonismo
  // vs vermelho; é a convenção do gênero; o verde já significa "turno aberto" (mapActiveTurn)
  // e some em mapas de grama. Também é o tint de "mover" no composer e do fantasma de intenção declarada (§8).
  mapMoveIntent: palette.blue500,
  mapIntentOutline: palette.navy950, // contorno escuro sob os traços de movimento (legível sobre qualquer terreno)
  mapStackBadge: palette.neutral900, // fundo do selo ×N da cascata (§7.2)
  mapAttackIntent: palette.red500, // ataque em composição: linha ator→alvo, tint do composer
  mapActiveTurn: palette.green500, // anel da peça cujo turno está aberto
  mapSlotHover: palette.neutral0, // casa sob o ponteiro durante a composição (desenhada com alpha baixo)
  mapSlotValid: palette.green500, // casa livre/válida ao arrastar ou posicionar
  mapSlotInvalid: palette.red600, // casa ocupada ou fora do tabuleiro
  mapStageBg: palette.navy950, // fundo do palco Pixi
  maskShow: palette.neutral0, // cor técnica de máscara/stencil: o branco é o que a máscara deixa aparecer (nunca aparece na tela); mapa e diagramas
  shade: palette.neutral1000, // preto de escurecer (névoa, sombra, véu do avatar do Morto): sempre desenhado com alpha; quem usa escolhe a força
  mapHandleFill: palette.neutral0, // alças de redimensionar e bordas do fundo
  mapHandleStroke: palette.neutral800, // contorno das alças
  mapHandleRotate: palette.gold400, // alça de rotação
  mapHandleSkew: palette.gold300, // alças em modo skew (Shift)
  mapWallStone: palette.slate400,
  mapWallWood: palette.ochre700,
  mapWallIron: palette.slate500,
  mapWallMagical: palette.purple500,
  mapWallGlow: palette.neutral0, // brilho e alças da parede
  mapWallMidpoint: palette.gold400, // ponto médio da parede selecionada
  mapPieceFallback: palette.neutral850, // peça sem avatar
  mapPieceLabel: palette.neutral0, // texto sobre a peça (nível, altura)

  // diagram — diagramas de atributos (ficha e painel de regras)
  diagramPhysical: palette.red600, // luz pintada do losango físico
  diagramPhysicalWarm: palette.red500, // só dentro do degradê vermelho das bolinhas
  diagramMental: palette.purple500, // luz pintada do losango mental
  diagramNen: palette.blue400, // luz pintada dos princípios Nen
  diagramLight: palette.neutral0, // núcleo da luz (linhas e bolinhas acesas)
  diagramLightHalo: palette.neutral300, // halo das peças não pintadas
  diagramLightFadeNear: palette.neutral100, // degradê da bolinha branca, 2ª parada
  diagramLightFadeFar: palette.neutral200, // degradê da bolinha branca, 3ª parada

  // overlay
  overlay: alpha(palette.neutral1000, 0.7),
  overlaySoft: alpha(palette.neutral1000, 0.44),
  overlayMedium: alpha(palette.neutral1000, 0.6),
  overlayDark: alpha(palette.neutral1000, 0.85),
  overlayScrim: alpha(palette.neutral1000, 0.32), // véu do painel/gaveta em tela estreita
  overlayStage: alpha(palette.navy950, 0.85), // véu de carregamento do palco do mapa
  overlayHighlight: alpha(palette.neutral0, 0.14), // contorno e brilho sutil sobre fundo escuro
  overlayHighlightFaint: alpha(palette.neutral0, 0.05),
  overlayLightStrong: alpha(palette.neutral0, 0.6), // texto/borda claros translúcidos

  // shadow
  shadowSoft: alpha(palette.neutral1000, 0.3),
  shadowStrong: alpha(palette.neutral1000, 0.4),
  shadowText: alpha(palette.neutral1000, 0.9), // sombra de texto sobre a barra de EXP
  shadowFloating: alpha(palette.neutral1000, 0.85), // sombra funda dos botões flutuantes (CON-06)
  borderFloating: alpha(palette.neutral0, 0.3), // aro claro dos botões flutuantes
  borderFloatingHighlight: alpha(palette.neutral0, 0.18), // brilho de 1 px no topo dos botões flutuantes
} as const;

export const fonts = {
  sans: '"Roboto", system-ui, -apple-system, "Segoe UI", Arial, sans-serif',
  display: '"Roboto", system-ui, -apple-system, "Segoe UI", Arial, sans-serif',
} as const;

// Gradientes são uma decisão de design só — um token por gradiente, não um por cor-stop.
export const gradients = {
  // Escurece a própria cor do recurso sob o número, sem misturar outra família de tons.
  vitalShade: (opacity: number, mirrored: boolean) =>
    `linear-gradient(to ${mirrored ? "left" : "right"}, transparent calc(100% - 8em), ${alpha(colors.shade, opacity)} calc(100% - 4em))`,
  // botões laranja (CreateButton / submit)
  orange: `linear-gradient(to bottom, ${palette.gold300} 0%, ${palette.gold300} 20%, ${palette.red600} 100%)`,
  // fundo das telas de login, cadastro e início (home)
  signBg: `linear-gradient(to bottom, ${palette.blue600} 0%, ${palette.blue700} 100%)`,
  // véu sob o texto de um card com imagem de fundo: limpo no topo, escuro onde o texto fica
  cardScrim: `linear-gradient(to bottom, transparent 30%, ${colors.overlaySoft} 55%, ${colors.overlayDark} 100%)`,
  // o cardScrim deitado (linha de personagem), em px e não em %: o escuro só precisa cobrir o texto (começa em ~61 px:
  // 6 de respiro + peça de 46 + 9 de vão; a classe mais longa, 11 px, acaba em ~146 px). O "soft" termina logo depois do
  // fim do texto e a segunda rampa é mais curta, como no cardScrim; sem platô, e o resto da capa aparece limpo.
  cardScrimSide: `linear-gradient(to right, ${colors.overlayDark} 0, ${colors.overlaySoft} 165px, transparent 225px)`,
} as const;
