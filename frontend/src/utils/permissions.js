export const ALL_PLAYERS_PERMISSION = '*';

/**
 * Normaliza character.data.allowedPlayerIds para um array limpo de IDs (ou ['*']).
 */
export function getAllowedPlayerIds(character) {
  const raw = character?.data?.allowedPlayerIds;
  if (!Array.isArray(raw)) return [];
  return [...new Set(raw.filter(Boolean).map(String))];
}

/**
 * Verifica se o usuário atual pode mexer na ficha (editar e disparar iniciativa).
 */
export function canInteractWithCharacter({ character, room, currentUserId }) {
  if (!character || !currentUserId) return false;

  const userId = String(currentUserId);
  if (room?.role === 'MASTER') return true;

  if (character.type === 'PLAYER' && String(character.playerId) === userId) {
    return true;
  }

  const allowed = getAllowedPlayerIds(character);
  return allowed.includes(ALL_PLAYERS_PERMISSION) || allowed.includes(userId);
}

/**
 * Verifica se o usuário atual pode gerenciar quem pode mexer nesta ficha:
 * - Mestre para NPCs ou fichas de outros jogadores
 * - O próprio jogador dono da ficha para a ficha dele
 */
export function canManageCharacterPermissions({ character, room, currentUserId }) {
  if (!character || !currentUserId) return false;

  const userId = String(currentUserId);
  if (room?.role === 'MASTER') return true;

  if (character.type === 'PLAYER' && String(character.playerId) === userId) {
    return true;
  }

  return false;
}