import { restorePreferences } from './library.js';

const backupFormat = 'gamffun-arcade-progress';
const backupVersion = 1;
export const arcadeProgressByteLimit = 512 * 1024;
export const arcadeBestTimesKey = 'ffun-original-games-v1';

const isRecord = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const validTime = seconds => Number.isFinite(seconds) && seconds > 0;
// These are the eight Skyline stages and three Circuit courses in local-games.js.
const isTimingKey = key => /^(skyline-[0-7]|circuit-[0-2])$/.test(key);

function gameProgress(prefs, byId) {
  const { favorites, recent, launches } = restorePreferences(prefs, byId);
  return { favorites, recent, launches };
}

function knownBestTimes(saved) {
  if (!isRecord(saved)) return {};
  return Object.fromEntries(Object.entries(saved).filter(([key, seconds]) => isTimingKey(key) && validTime(seconds)));
}

function withinSizeLimit(text) {
  return text.length <= arcadeProgressByteLimit && new TextEncoder().encode(text).length <= arcadeProgressByteLimit;
}

export function readArcadeBestTimes(storage) {
  try {
    return knownBestTimes(JSON.parse(storage.getItem(arcadeBestTimesKey)));
  } catch {
    return {};
  }
}

export function exportArcadeProgress(prefs, bestTimes, byId) {
  const text = JSON.stringify({
    format: backupFormat, version: backupVersion,
    ...gameProgress(prefs, byId), bestTimes: knownBestTimes(bestTimes)
  }, null, 2);
  if (!withinSizeLimit(text)) throw new Error('This arcade progress is too large for a backup file.');
  return text;
}

export function parseArcadeProgress(text, byId) {
  if (typeof text !== 'string' || !withinSizeLimit(text)) {
    throw new Error('Choose an Arcade Progress JSON file no larger than 512 KiB.');
  }
  let backup;
  try {
    backup = JSON.parse(text);
  } catch {
    throw new Error('This file could not be read as JSON.');
  }
  if (!isRecord(backup) || backup.format !== backupFormat || backup.version !== backupVersion ||
      !Array.isArray(backup.favorites) || !Array.isArray(backup.recent) ||
      !isRecord(backup.launches) || !isRecord(backup.bestTimes)) {
    throw new Error('Choose a backup created by Export arcade progress.');
  }
  return { ...gameProgress(backup, byId), bestTimes: knownBestTimes(backup.bestTimes) };
}

function mergeGames(destination, source) {
  const launches = Object.assign(Object.create(null), destination.launches);
  for (const [id, total] of Object.entries(source.launches)) launches[id] = Math.max(launches[id] || 0, total);
  return {
    favorites: [...new Set([...destination.favorites, ...source.favorites])],
    recent: [...new Set([...destination.recent, ...source.recent])].slice(0, 30),
    launches
  };
}

function readStoredObject(raw) {
  if (raw === null) return {};
  const object = JSON.parse(raw);
  if (!isRecord(object)) throw new Error('Invalid stored arcade data');
  return object;
}

export function importArcadeProgress(text, { storage, preferencesKey, prefs, byId }) {
  const incoming = parseArcadeProgress(text, byId);
  let previousTimesRaw;
  let nextTimesRaw;
  let timesSaved = false;
  try {
    const storedPrefs = readStoredObject(storage.getItem(preferencesKey));
    const stored = gameProgress(storedPrefs, byId);
    const destination = mergeGames(stored, gameProgress(prefs, byId));
    const merged = mergeGames(destination, incoming);
    const incomingTimes = Object.entries(incoming.bestTimes);
    if (incomingTimes.length) {
      previousTimesRaw = storage.getItem(arcadeBestTimesKey);
      const times = readStoredObject(previousTimesRaw);
      let changed = false;
      for (const [key, time] of incomingTimes) {
        if (!validTime(times[key]) || time < times[key]) {
          times[key] = time;
          changed = true;
        }
      }
      if (changed) {
        nextTimesRaw = JSON.stringify(times);
        storage.setItem(arcadeBestTimesKey, nextTimesRaw);
        timesSaved = true;
      }
    }
    if (JSON.stringify(stored) !== JSON.stringify(merged)) {
      storage.setItem(preferencesKey, JSON.stringify({ ...prefs, ...storedPrefs, ...merged }));
    }
    return merged;
  } catch {
    if (timesSaved) {
      try {
        // Do not undo a newer save from a game open in another tab.
        if (storage.getItem(arcadeBestTimesKey) === nextTimesRaw) {
          if (previousTimesRaw === null) storage.removeItem(arcadeBestTimesKey);
          else storage.setItem(arcadeBestTimesKey, previousTimesRaw);
        }
      } catch {
        throw new Error('The import stopped before it finished. A personal best may have been saved.');
      }
    }
    throw new Error('The backup could not be saved. Check that this browser can read and write your arcade storage.');
  }
}
