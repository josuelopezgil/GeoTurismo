import { MAX_HINTS_PER_QUESTION } from '../config/scoring.js';

const COMMON_PLACE_WORDS = ['del', 'al'];
const FALLBACK_VISUAL_HINT = 'Observa la arquitectura, el paisaje y los elementos del entorno; busca detalles que distingan este sitio.';

function normalizeWord(value) {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase();
}

function getVisualDescription(properties) {
  const description = properties.descripcion_visual?.trim();
  if (!description) return FALLBACK_VISUAL_HINT;

  const sensitiveWords = new Set([
    ...COMMON_PLACE_WORDS,
    ...[properties.nombre_lugar, properties.municipio, properties.departamento]
      .filter(Boolean)
      .flatMap(value => value.split(/[^\p{L}\p{N}]+/u))
      .map(normalizeWord)
  ]);
  const sanitizedDescription = description
    .split(/([\p{L}\p{N}]+)/u)
    .map(part => sensitiveWords.has(normalizeWord(part)) ? '' : part)
    .join('')
    .replace(/\s+([,.;:!?])/g, '$1')
    .replace(/[,.;:!?–—-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  return sanitizedDescription.length >= 8
    ? sanitizedDescription
    : FALLBACK_VISUAL_HINT;
}

export function getProgressiveHints(question) {
  const properties = question?.properties || {};
  const municipality = properties.municipio?.trim();
  const hints = [
    {
      label: 'Municipio',
      text: municipality
        ? `El lugar está en el municipio de ${municipality}.`
        : `El lugar está en ${properties.departamento || 'la región'}.`
    },
    {
      label: 'Detalle visual',
      text: getVisualDescription(properties)
    }
  ];

  return hints.slice(0, MAX_HINTS_PER_QUESTION);
}
