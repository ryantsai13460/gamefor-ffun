import assert from 'node:assert/strict';
import test from 'node:test';
import { collectionGalleries, formatSeasonOrigin, galleryCount } from '../assets/petverse/collection-gallery.js';
import { VARIANTS } from '../assets/petverse/pet-forms.js';

const species = [
  { id: 'chrome-fox', family: 'mechanical' },
  { id: 'stardust-fox', family: 'galaxy' },
  { id: 'winter-fox', seasonMonth: 12 },
  { id: 'ice-fox', seasonMonth: 1 }
];
const discoveries = new Set(['chrome-fox', 'winter-fox']);
const appearances = new Set(['chrome-fox:shiny-chrome', 'winter-fox:giant-titanium', 'ice-fox:giant-chromatic']);
const groups = collectionGalleries(VARIANTS, [
  { id: 'mechanical', label: 'Mechanical' }, { id: 'galaxy', label: 'Galaxy' }
]);
const galleries = new Map(groups.flatMap(group => group.galleries.map(gallery => [gallery.id, gallery])));
const count = (id, month = 0) => galleryCount(species, galleries.get(id), month, discoveries, appearances);

test('combined forms count in both related collection galleries without counting a species twice', () => {
  assert.deepEqual(count('appearance:shiny'), { total: 4, found: 1 });
  assert.deepEqual(count('appearance:chrome'), { total: 4, found: 1 });
  assert.deepEqual(count('appearance:giant'), { total: 4, found: 2 });
  assert.deepEqual(count('appearance:titanium'), { total: 4, found: 1 });
  assert.deepEqual(count('appearance:normal'), { total: 4, found: 0 });
  assert.deepEqual(count('family:mechanical'), { total: 1, found: 1 });
  assert.deepEqual(count('family:galaxy'), { total: 1, found: 0 });
});

test('Chromatic galleries group Chromatic and Giant Chromatic separately from metallic tiers', () => {
  const chromatic = groups.find(group => group.label === 'Chromatic forms');
  assert.deepEqual(chromatic.galleries.map(item => item.label),
    ['Chromatic', 'Giant Chromatic']);
  assert.deepEqual(count('appearance:chromatic'), { total: 4, found: 1 });
  const metallic = groups.find(group => group.label === 'Appearances').galleries.find(item => item.label === 'Metallic');
  assert.deepEqual(metallic.appearances, ['metallic']);
});

test('seasonal museum retains past discoveries and supports each month independently', () => {
  assert.deepEqual(count('seasonal'), { total: 2, found: 1 });
  assert.deepEqual(count('seasonal', 12), { total: 1, found: 1 });
  assert.deepEqual(count('seasonal', 1), { total: 1, found: 0 });
  assert.equal(formatSeasonOrigin({ year: 2026, month: 12 }), 'December 2026');
  assert.equal(formatSeasonOrigin({ year: 2027, month: 1 }), 'January 2027');
  assert.equal(formatSeasonOrigin({ year: 2027, month: 13 }), '');
});
