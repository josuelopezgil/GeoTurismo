export function createAnswerArcCoordinates(map, startCoordinates, endCoordinates) {
  const start = map.project(startCoordinates);
  const end = map.project(endCoordinates);
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const distance = Math.hypot(dx, dy);
  if (distance < 2) return [];

  const control = {
    x: (start.x + end.x) / 2,
    y: (start.y + end.y) / 2 - Math.min(180, Math.max(28, distance * 0.28))
  };
  const steps = 40;
  return Array.from({ length: steps + 1 }, (_, index) => {
    const t = index / steps;
    const inverseT = 1 - t;
    const x = inverseT ** 2 * start.x + 2 * inverseT * t * control.x + t ** 2 * end.x;
    const y = inverseT ** 2 * start.y + 2 * inverseT * t * control.y + t ** 2 * end.y;
    return map.unproject([x, y]).toArray();
  });
}
