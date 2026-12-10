import assert from 'node:assert/strict';
import { test } from 'node:test';
import { getOptimizedPhotoUrl } from './photoUrls.js';

test('requests a smaller Wikimedia thumbnail from an existing thumbnail URL', () => {
  const optimized = new URL(getOptimizedPhotoUrl(
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/5/53/Nissan_Safari_Frontal.jpg/960px-Nissan_Safari_Frontal.jpg',
    320
  ));

  assert.equal(optimized.origin + optimized.pathname, 'https://commons.wikimedia.org/w/thumb.php');
  assert.equal(optimized.searchParams.get('f'), 'Nissan_Safari_Frontal.jpg');
  assert.equal(optimized.searchParams.get('w'), '320');
});

test('handles encoded file names in Commons file paths', () => {
  const optimized = new URL(getOptimizedPhotoUrl(
    'https://commons.wikimedia.org/wiki/Special:FilePath/Salento%2C_Quindio.jpg',
    480
  ));

  assert.equal(optimized.searchParams.get('f'), 'Salento,_Quindio.jpg');
  assert.equal(optimized.searchParams.get('w'), '480');
});

test('preserves other HTTPS image sources and rejects insecure URLs', () => {
  assert.equal(
    getOptimizedPhotoUrl('https://images.example.com/photo.jpg'),
    'https://images.example.com/photo.jpg'
  );
  assert.equal(getOptimizedPhotoUrl('http://images.example.com/photo.jpg'), null);
});
