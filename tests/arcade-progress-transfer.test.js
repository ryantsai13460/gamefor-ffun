import assert from 'node:assert/strict';
import test from 'node:test';
import { createLibrary } from '../assets/library.js';
import { arcadeBestTimesKey, arcadeProgressByteLimit, exportArcadeProgress, importArcadeProgress,
  parseArcadeProgress, readArcadeBestTimes } from '../assets/arcade-progress-transfer.js';

const preferencesKey = 'gamefor-ffun-complete-v2';
const { byId } = createLibrary([
  { id: 'track', title: 'Track', aliases: ['old-track'] },
  { id: 'skyline', title: 'Skyline' },
  { id: 'puzzle', title: 'Puzzle' },
  ...Array.from({ length: 35 }, (_, index) => ({ id: `game-${index}`, title: `Game ${index}` }))
]);

function localStorage(entries, failingKey) {
  const values = new Map(Object.entries(entries));
  return {
    getItem: key => values.get(key) ?? null,
    setItem(key, value) {
      if (key === failingKey) throw new Error('Storage quota reached');
      values.set(key, String(value));
    },
    removeItem: key => values.delete(key)
  };
}

test('arcade export uses known game IDs and time keys and omits unrelated personal data', () => {
  const raw = exportArcadeProgress({
    favorites: ['old-track', 'track', 'unknown'], recent: [{ id: 'old-track' }, { id: 'skyline' }],
    launches: { 'old-track': 4, unknown: 100, puzzle: 0 },
    profileName: 'private_name', email: 'person@example.test',
    history: ['search terms'], credentials: { token: 'secret' }
  }, { 'circuit-2': 38.2, 'circuit-3': 1, 'skyline-0': -1, 'skyline-7': 19, 'skyline-8': 8, unrelated: 14 }, byId);
  assert.deepEqual(JSON.parse(raw), {
    format: 'gamffun-arcade-progress', version: 1,
    favorites: ['track'], recent: ['track', 'skyline'], launches: { track: 4 },
    bestTimes: { 'circuit-2': 38.2, 'skyline-7': 19 }
  });
});

test('arcade import unions progress, keeps the highest launches and fastest times, and is repeatable', () => {
  const destination = {
    favorites: ['puzzle'], recent: ['puzzle', 'track'], launches: { puzzle: 6, track: 11 },
    profileName: 'destination_account', theme: 'pine'
  };
  const storage = localStorage({
    [preferencesKey]: JSON.stringify(destination),
    [arcadeBestTimesKey]: JSON.stringify({ 'circuit-0': 31, 'skyline-7': 27, 'newer-game-0': 19 }),
    'ffun.discovery.history': '["destination search"]'
  });
  const raw = exportArcadeProgress({
    favorites: ['old-track', 'skyline'], recent: ['track', 'skyline'], launches: { 'old-track': 15, puzzle: 4 }
  }, { 'circuit-0': 35, 'skyline-7': 21 }, byId);
  const options = { storage, preferencesKey, prefs: { favorites: ['puzzle'], theme: 'ocean' }, byId };
  const merged = importArcadeProgress(raw, options);
  const gameProgress = { favorites: ['puzzle', 'track', 'skyline'], recent: ['puzzle', 'track', 'skyline'], launches: { puzzle: 6, track: 15 } };
  assert.deepEqual(JSON.parse(JSON.stringify(merged)), gameProgress);
  assert.deepEqual(JSON.parse(storage.getItem(preferencesKey)), { ...destination, ...gameProgress });
  assert.deepEqual(JSON.parse(storage.getItem(arcadeBestTimesKey)), { 'circuit-0': 31, 'skyline-7': 21, 'newer-game-0': 19 });
  assert.deepEqual(readArcadeBestTimes(storage), { 'circuit-0': 31, 'skyline-7': 21 });
  assert.equal(storage.getItem('ffun.discovery.history'), '["destination search"]');
  assert.deepEqual(importArcadeProgress(raw, options), merged);
});

test('the existing 30 recent game cap preserves destination history first', () => {
  const destination = { recent: Array.from({ length: 30 }, (_, index) => `game-${index}`) };
  const storage = localStorage({ [preferencesKey]: JSON.stringify(destination) });
  const raw = exportArcadeProgress({ recent: ['game-32', 'game-0', 'skyline'] }, {}, byId);
  const options = { storage, preferencesKey, prefs: destination, byId };
  assert.deepEqual(importArcadeProgress(raw, options).recent, destination.recent);
  assert.deepEqual(JSON.parse(storage.getItem(preferencesKey)), destination);
});

test('malformed and oversized backups leave current storage untouched', () => {
  const destination = JSON.stringify({ recent: ['track'] });
  const storage = localStorage({ [preferencesKey]: destination });
  const raw = exportArcadeProgress({}, {}, byId);
  const options = { storage, preferencesKey, prefs: {}, byId };
  assert.throws(() => importArcadeProgress('{invalid', options), /JSON/);
  assert.throws(() => importArcadeProgress(raw.replace('"version": 1', '"version": 2'), options), /Export arcade progress/);
  assert.throws(() => importArcadeProgress(raw.replace('"launches": {}', '"launches": []'), options), /Export arcade progress/);
  assert.throws(() => parseArcadeProgress('é'.repeat(arcadeProgressByteLimit / 2 + 1), byId), /512 KiB/);
  assert.equal(storage.getItem(preferencesKey), destination);
  assert.equal(storage.getItem(arcadeBestTimesKey), null);
});

test('a failed preferences write restores the original timing data', () => {
  const existingTimes = '{"skyline-0":25}';
  const destination = '{"favorites":["track"]}';
  const storage = localStorage({ [preferencesKey]: destination, [arcadeBestTimesKey]: existingTimes }, preferencesKey);
  const raw = exportArcadeProgress({ favorites: ['puzzle'] }, { 'skyline-0': 15 }, byId);
  const options = { storage, preferencesKey, prefs: {}, byId };
  assert.throws(() => importArcadeProgress(raw, options), /could not be saved/);
  assert.equal(storage.getItem(arcadeBestTimesKey), existingTimes);
  assert.equal(storage.getItem(preferencesKey), destination);
});
