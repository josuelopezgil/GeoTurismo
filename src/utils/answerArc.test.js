import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createAnswerArcCoordinates } from './answerArc.js';

const projectedMap = {
  project: ([x, y]) => ({ x, y }),
  unproject: ([x, y]) => ({ toArray: () => [x, y] })
};

test('creates a visibly curved route between the selected and correct points', () => {
  const coordinates = createAnswerArcCoordinates(projectedMap, [0, 0], [100, 0]);

  assert.equal(coordinates.length, 41);
  assert.deepEqual(coordinates[0], [0, 0]);
  assert.deepEqual(coordinates.at(-1), [100, 0]);
  assert.ok(coordinates[20][1] < 0);
});

test('does not draw a route when both points overlap', () => {
  assert.deepEqual(createAnswerArcCoordinates(projectedMap, [10, 10], [10, 10]), []);
});
