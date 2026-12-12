import assert from 'node:assert/strict';
import { test } from 'node:test';
import { selectQuestions } from './gameQuestions.js';

const question = (id, longitude, latitude = 0, properties = {}) => ({
  id,
  properties: {
    nombre_lugar: `Parque ${id}`,
    municipio: 'Salento',
    departamento: 'Quindío',
    tema_turistico_id: 'naturaleza_paisajes',
    metodo_georreferenciacion: 'geotag_publicado_wikimedia_commons',
    url_imagen: 'https://example.com/photo.jpg',
    ...properties
  },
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

test('excludes generic photo locations and non-specific reference points', () => {
  const catalog = [
    question('city-panorama', -75.6, 4.6, {
      nombre_lugar: 'Armenia, Quindio, Colombia - Panoramio - Jimmy Gomez',
      municipio: 'Armenia',
      tema_turistico_id: 'arquitectura_monumentos'
    }),
    question('generic-view', -75.61, 4.61, {
      nombre_lugar: 'Armenia - vista de ciudad',
      municipio: 'Armenia',
      tema_turistico_id: 'arquitectura_monumentos'
    }),
    question('generic-street', -75.615, 4.615, {
      nombre_lugar: 'Streets Of My Town',
      municipio: 'Calarcá',
      tema_turistico_id: 'cultura_vida_local'
    }),
    question('unnamed-landscape', -75.618, 4.618, {
      nombre_lugar: 'Colombia landscape 2016-jpg',
      municipio: 'Pijao'
    }),
    question('animal-farm', -75.619, 4.619, {
      nombre_lugar: 'Goat farm',
      municipio: 'Quimbaya',
      tema_turistico_id: 'cultura_vida_local'
    }),
    question('generic-art-title', -75.62, 4.62, {
      nombre_lugar: 'Vida a flor de piel',
      municipio: 'Quimbaya',
      tema_turistico_id: 'cultura_vida_local'
    }),
    question('approximate-park', -75.62, 4.62, {
      nombre_lugar: 'Entrada del Parque Nacional del Café',
      metodo_georreferenciacion: 'punto_referencia_parque_commons'
    }),
    question('unverified-location', -75.625, 4.625, {
      nombre_lugar: 'Parque Central de Armenia',
      metodo_georreferenciacion: 'cabecera_municipal_mas_cercana'
    }),
    question('plaza', -75.63, 4.63, {
      nombre_lugar: 'Plaza de Bolívar de Armenia',
      municipio: 'Armenia',
      tema_turistico_id: 'cultura_vida_local'
    })
  ];

  const selected = selectQuestions(catalog, [], 4);

  assert.deepEqual(selected.map(item => item.id), ['plaza']);
});

test('prioritizes recognizable landscapes and landmarks before other themes', () => {
  const catalog = [
    question('local-life', -75.6, 4.6, {
      nombre_lugar: 'Boulevard life',
      tema_turistico_id: 'cultura_vida_local'
    }),
    question('plaza', -75.605, 4.605, {
      nombre_lugar: 'Plaza de Bolívar de Armenia',
      municipio: 'Armenia',
      tema_turistico_id: 'cultura_vida_local'
    }),
    question('valley', -75.61, 4.61, {
      nombre_lugar: 'Valle de Cocora',
      municipio: 'Salento',
      tema_turistico_id: 'naturaleza_paisajes'
    })
  ];

  const selected = selectQuestions(catalog, [], 3);

  assert.deepEqual(selected.slice(0, 2).map(item => item.id).sort(), ['plaza', 'valley']);
  assert.equal(selected[2].id, 'local-life');
});
