import { calculateDistanceMeters } from './geography.js';

const SAME_LOCATION_RADIUS_METERS = 100;
const PREFERRED_THEME_IDS = new Set(['arquitectura_monumentos', 'naturaleza_paisajes']);
const GENERIC_LOCATION_WORDS = new Set([
  'a', 'an', 'and', 'avenida', 'by', 'calle', 'carrera', 'city', 'cityscape',
  'ciudad', 'colombia', 'coffee', 'cultivo',
  'dad', 'de', 'del', 'development', 'downtown', 'el', 'en', 'etapas', 'farm', 'foto',
  'flor', 'fotografia', 'from', 'goat', 'heaven', 'hill', 'image', 'jeep', 'jpg', 'jpeg',
  'la', 'landscape', 'landscapes', 'las', 'los', 'my', 'nissan', 'of', 'on', 'our', 'panorama',
  'panoramic', 'panoramica',
  'panoramico', 'panoramio', 'paisaje', 'paisajes', 'plant', 'plants', 'piel', 'quindio',
  's', 'safari', 'seed', 'street', 'streets', 'photo', 'photograph', 'picture', 'rural',
  'scenic', 'the', 'to', 'top', 'town', 'urbana', 'urbano', 'urban', 'us', 'venus',
  'view', 'viewpoint', 'vista', 'vida', 'way', 'willys', 'y'
]);
const RECOGNIZABLE_LANDMARK_WORDS = new Set([
  'bosque', 'casa', 'cascada', 'cementerio', 'catedral', 'convento', 'edificio',
  'estadio', 'estacion', 'estatua', 'finca', 'iglesia', 'laguna', 'mirador', 'monumento',
  'museo', 'palacio', 'parque', 'plaza', 'puente', 'teatro', 'valle'
]);

function normalizePlaceText(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase('es-CO')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

function hasRecognizablePlaceName(properties) {
  const placeName = normalizePlaceText(properties.nombre_lugar);
  if (!placeName) return false;

  const administrativeNames = [
    properties.municipio,
    properties.departamento,
    'Colombia',
    'Quindío'
  ].flatMap(value => normalizePlaceText(value).split(' '));
  const administrativeWords = new Set(administrativeNames.filter(Boolean));
  const words = placeName.split(' ');
  const hasLandmarkName = words.some(word => RECOGNIZABLE_LANDMARK_WORDS.has(word));

  if (words.includes('panoramio') && !hasLandmarkName) return false;

  return words.some(word => (
    !administrativeWords.has(word)
    && !GENERIC_LOCATION_WORDS.has(word)
    && !/^\d+$/.test(word)
  ));
}

export function isSuitableGameQuestion(question) {
  const { id, properties, correctCoordinates } = question || {};
  const georeferencingMethod = typeof properties?.metodo_georreferenciacion === 'string'
    ? properties.metodo_georreferenciacion
    : '';
  const hasSpecificGeoreference = georeferencingMethod.startsWith('geotag_')
    || georeferencingMethod.startsWith('poi_osm_');
  if (
    !id
    || !properties
    || typeof properties.nombre_lugar !== 'string'
    || !properties.nombre_lugar.trim()
    || typeof properties.municipio !== 'string'
    || !properties.municipio.trim()
    || typeof properties.url_imagen !== 'string'
    || !/^https:\/\//i.test(properties.url_imagen)
    || !Array.isArray(correctCoordinates)
    || correctCoordinates.length !== 2
    || !correctCoordinates.every(Number.isFinite)
    || Math.abs(correctCoordinates[0]) > 180
    || Math.abs(correctCoordinates[1]) > 90
    || !hasSpecificGeoreference
  ) {
    return false;
  }
  return hasRecognizablePlaceName(properties);
}

function isPreferredQuestion(question) {
  const properties = question.properties;
  return PREFERRED_THEME_IDS.has(properties.tema_turistico_id)
    || normalizePlaceText(properties.nombre_lugar)
      .split(' ')
      .some(word => RECOGNIZABLE_LANDMARK_WORDS.has(word));
}

function isSameLocation(first, second) {
  const distance = calculateDistanceMeters(first.correctCoordinates, second.correctCoordinates);
  return distance !== null && distance <= SAME_LOCATION_RADIUS_METERS;
}

export function selectQuestions(photoCatalog, previousQuestions = [], count = 1) {
  if (!photoCatalog.length || count <= 0) return [];

  const available = photoCatalog.filter(question => (
    isSuitableGameQuestion(question)
    && !previousQuestions.some(previous => (
      previous.id === question.id || isSameLocation(previous, question)
    ))
  ));
  const shuffled = [...available];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [shuffled[index], shuffled[swapIndex]] = [shuffled[swapIndex], shuffled[index]];
  }

  const prioritized = [
    ...shuffled.filter(isPreferredQuestion),
    ...shuffled.filter(question => !isPreferredQuestion(question))
  ];
  const selected = [];
  for (const question of prioritized) {
    if (selected.some(previous => isSameLocation(previous, question))) continue;
    selected.push(question);
    if (selected.length === count) break;
  }
  return selected;
}
