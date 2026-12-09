import assert from 'node:assert/strict';
import { test } from 'node:test';
import { selectQuestions } from './gameQuestions.js';

const question = (id, longitude, latitude = 0) => ({
  id,
  correctCoordinates: [longitude, latitude]
});

test('excludes the same location within 100 meters and the prior image itself', () => {
  const previous = question('previous', 0);
  const catalog = [
    question('same-place', 0.0001),
    question('same-image', 0.01),
    question('new-place', 0.002)
  ];
  catalog[1].id = previous.id;

  const selected = selectQuestions(catalog, [previous], 3);

  assert.deepEqual(selected.map(item => item.id), ['new-place']);
});

test('does not include multiple photos of one location in a selected batch', () => {
  const catalog = [
    question('church-front', 0),
    question('church-interior', 0.0001),
    question('different-landmark', 0.002)
  ];

  const selected = selectQuestions(catalog, [], 3);

  assert.equal(selected.length, 2);
  assert.ok(
    Math.abs(selected[0].correctCoordinates[0] - selected[1].correctCoordinates[0]) > 0.001
  );
});
