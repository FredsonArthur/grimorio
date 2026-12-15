import { canInteractWithCharacter } from './permissions';

export function calcularModificadorAtributo(valor) {
  const num = Number(valor);
  if (Number.isNaN(num)) return 0;
  return Math.floor((num - 10) / 2);
}

export function obterModificadorIniciativa(character) {
  if (!character) return 0;
  const d = character.data || {};

  if (d.initiative !== undefined && d.initiative !== null && d.initiative !== '') {
    const parsed = Number(d.initiative);
    if (!Number.isNaN(parsed)) return parsed;
  }

  if (character.initiative !== undefined && character.initiative !== null && character.initiative !== '') {
    const parsed = Number(character.initiative);
    if (!Number.isNaN(parsed)) return parsed;
  }

  const dex =
    d.abilities?.dex ??
    d.dexterity ??
    d.dex ??
    character.abilities?.dex ??
    10;

  return calcularModificadorAtributo(dex);
}

export function rolarIniciativaFicha(character, { room, currentUserId } = {}) {
  if (!character) return null;

  if (currentUserId && !canInteractWithCharacter({ character, room, currentUserId })) {
    return null;
  }

  const modifier = obterModificadorIniciativa(character);
  const d20 = Math.floor(Math.random() * 20) + 1;
  const total = d20 + modifier;

  return {
    sheetId: character.id,
    name: character.name || 'Sem nome',
    kind: character.type === 'NPC' ? 'npc' : 'character',
    d20,
    modifier,
    total,
    updatedAt: Date.now(),
  };
}

export function inserirOrdenadoIniciativa(listaAtual, novaEntrada) {
  const filtrada = listaAtual.filter((item) => item.sheetId !== novaEntrada.sheetId);
  return [...filtrada, novaEntrada].sort((a, b) => {
    if (b.total !== a.total) return b.total - a.total;
    if (b.modifier !== a.modifier) return b.modifier - a.modifier;
    return b.d20 - a.d20;
  });
}