import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MAX_HINTS_PER_QUESTION } from '../config/scoring.js';
import { getProgressiveHints } from './gameHints.js';

test('provides municipality and a visual description without place names', () => {
  const hints = getProgressiveHints({
    properties: {
      nombre_lugar: 'Valle de Cocora',
      municipio: 'Salento',
      departamento: 'Quindío',
      descripcion_visual: 'Paisaje del Valle de Cocora en Salento, Quindío'
    }
  });

  assert.equal(hints.length, MAX_HINTS_PER_QUESTION);
  assert.equal(hints[0].label, 'Municipio');
  assert.match(hints[0].text, /Salento/);
  assert.equal(hints[1].label, 'Detalle visual');
  assert.doesNotMatch(hints[1].text, /Cocora|Salento|Quindío/i);
  assert.match(hints[1].text, /Paisaje/);
});

test('uses a general visual clue when the description only repeats location data', () => {
  const hints = getProgressiveHints({
    properties: {
      nombre_lugar: 'Casa de la Cultura',
      municipio: 'Calarcá',
      departamento: 'Quindío',
      descripcion_visual: 'Casa de la Cultura de Calarcá, Quindío'
    }
  });

  assert.match(hints[1].text, /Observa la arquitectura/);
  assert.doesNotMatch(hints[1].text, /Cultura|Calarcá|Quindío/);
});
