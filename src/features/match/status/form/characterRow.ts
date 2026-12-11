/** Uma linha de personagem para as listas do formulário (a página monta a partir dos participantes da mesa). */
export type CharacterRow = {
  characterId: string;
  name: string;
  className: string;
  avatarUrl?: string | null;
  coverUrl?: string | null;
  isNpc: boolean;
};
