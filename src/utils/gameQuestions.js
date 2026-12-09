import { calculateDistanceMeters } from './geography.js';

const SAME_LOCATION_RADIUS_METERS = 100;

function isSameLocation(first, second) {
  const distance = calculateDistanceMeters(first.correctCoordinates, second.correctCoordinates);
  return distance !== null && distance <= SAME_LOCATION_RADIUS_METERS;
}

export function selectQuestions(photoCatalog, previousQuestions = [], count = 1) {
  if (!photoCatalog.length || count <= 0) return [];

  const available = photoCatalog.filter(question => !previousQuestions.some(previous => (
    previous.id === question.id || isSameLocation(previous, question)
  )));
  const shuffled = [...available];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [shuffled[index], shuffled[swapIndex]] = [shuffled[swapIndex], shuffled[index]];
  }

  const selected = [];
  for (const question of shuffled) {
    if (selected.some(previous => isSameLocation(previous, question))) continue;
    selected.push(question);
    if (selected.length === count) break;
  }
  return selected;
}
