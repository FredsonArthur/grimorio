const crypto = require('crypto');

const DADOS_PERMITIDOS = new Set([4, 6, 8, 10, 12, 20, 100]);
const MAX_DADOS = 50;
const MAX_MODIFICADOR = 999;

// Aceita expressões como "1d20+5", "2d6-2", "d100", "4d8"
const REGEX_EXPRESSAO = /^(\d*)\s*d\s*(4|6|8|10|12|20|100)(?:\s*([+-])\s*(\d+))?$/i;

function rolarDado(faces) {
  return crypto.randomInt(1, faces + 1);
}

function formatarModificador(mod) {
  if (mod > 0) return ` + ${mod}`;
  if (mod < 0) return ` - ${Math.abs(mod)}`;
  return '';
}

function interpretarEntrada(payload) {
  let count = 1;
  let faces;
  let mod = 0;
  const label = typeof payload?.label === 'string' ? payload.label.trim().slice(0, 80) : '';

  if (typeof payload?.expr === 'string' && payload.expr.trim() !== '') {
    const match = payload.expr.trim().match(REGEX_EXPRESSAO);
    if (!match) {
      return {
        error: 'Expressão inválida. Use os dados d4, d6, d8, d10, d12, d20 ou d100 (ex.: 1d20+5, 2d6, d100).',
      };
    }
    count = match[1] === '' ? 1 : Number(match[1]);
    faces = Number(match[2]);
    const sinal = match[3];
    const valorMod = match[4] ? Number(match[4]) : 0;
    mod = sinal === '-' ? -valorMod : valorMod;
  } else {
    faces = Number(payload?.dice);
    count = payload?.count === undefined ? 1 : Number(payload.count);
    mod = payload?.modifier === undefined ? 0 : Number(payload.modifier);
  }

  if (!Number.isInteger(faces) || !DADOS_PERMITIDOS.has(faces)) {
    return { error: 'Dado inválido. Escolha entre d4, d6, d8, d10, d12, d20 ou d100.' };
  }
  if (!Number.isInteger(count) || count < 1 || count > MAX_DADOS) {
    return { error: `Quantidade de dados deve estar entre 1 e ${MAX_DADOS}.` };
  }
  if (!Number.isInteger(mod) || Math.abs(mod) > MAX_MODIFICADOR) {
    return { error: `Modificador fora do limite (-${MAX_MODIFICADOR} a +${MAX_MODIFICADOR}).` };
  }

  const rolls = Array.from({ length: count }, () => rolarDado(faces));
  const subtotal = rolls.reduce((acc, v) => acc + v, 0);
  const total = subtotal + mod;

  const modSufixo = mod > 0 ? `+${mod}` : mod < 0 ? `${mod}` : '';
  const expression = `${count}d${faces}${modSufixo}`;
  const detalhe = `[${rolls.join(', ')}]${formatarModificador(mod)} = ${total}`;
  const content = label ? `${label} (${expression}): ${detalhe}` : `${expression}: ${detalhe}`;

  return {
    content,
    rollData: {
      dice: faces,
      count,
      modifier: mod,
      rolls,
      subtotal,
      total,
      expression,
      label: label || null,
    },
  };
}

module.exports = {
  DADOS_PERMITIDOS,
  MAX_DADOS,
  MAX_MODIFICADOR,
  rolarDado,
  interpretarEntrada,
};