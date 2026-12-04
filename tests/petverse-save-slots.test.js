import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createProgress } from '../assets/petverse/model.js';
import { soloKey } from '../assets/petverse/preferences.js';
import { maxAdventureBackupBytes, maxSaveSlots, openSaveSlots, saveSlotsKey } from '../assets/petverse/save-slots.js';

const progressWith = sunbeams => {
  const progress = createProgress();
  progress.wallet.sunbeams = sunbeams;
  return progress;
};

function storageFor(entries = {}) {
  const values = new Map(Object.entries(entries).map(([id, value]) => [id, JSON.stringify(value)]));
  return {
    blocked: false,
    getItem: key => values.get(key) ?? null,
    setItem(key, value) {
      if (this.blocked) throw new Error('Storage is full');
      values.set(key, value);
    }
  };
}

test('migrates the old solo save and guide while keeping a new adventure separate', () => {
  const legacy = progressWith(403);
  const storage = storageFor({ [soloKey]: legacy });
  const first = openSaveSlots(storage, { initialGuide: { mode: 'guided', step: 6, waypoints: false } });
  assert.deepEqual(first.getProgress(), legacy);
  assert.equal(first.create(), true);

  const second = openSaveSlots(storage);
  assert.equal(second.activeId, 2);
  assert.equal(second.getProgress(), null);
  assert.deepEqual(second.getGuide(), { mode: 'unselected', step: 0, waypoints: true });
  assert.equal(second.saveProgress(progressWith(92)), true);
  assert.equal(second.saveGuide({ mode: 'free', step: 2, waypoints: true }), true);
  assert.deepEqual(second.export(1).progress, legacy);
  assert.equal(second.export(1).guide.step, 6);
  assert.equal(second.select(1), true);

  const restored = openSaveSlots(storage);
  assert.equal(restored.getGuide().waypoints, false);
  assert.deepEqual(restored.getProgress(), legacy);
  assert.equal(restored.export(2).progress.wallet.sunbeams, 92);
  assert.equal(restored.export(2).guide.mode, 'free');
  assert.deepEqual(JSON.parse(storage.getItem(soloKey)), legacy);
});

test('failed writes do not change the selected adventure or remove a save', () => {
  const legacy = progressWith(256);
  const storage = storageFor({ [soloKey]: legacy });
  const first = openSaveSlots(storage);
  assert.equal(first.create(), true);
  const second = openSaveSlots(storage);
  assert.equal(second.saveProgress(progressWith(99)), true);
  storage.blocked = true;
  assert.equal(second.remove(1), false);
  assert.equal(second.select(1), false);
  assert.equal(second.activeId, 2);
  assert.deepEqual(openSaveSlots(storage).list().map(({ id, gold }) => [id, gold]), [[1, 256], [2, 99]]);
});

test('an old document cannot overwrite another adventure or revive a deleted slot', () => {
  const storage = storageFor({ [soloKey]: progressWith(103) });
  const older = openSaveSlots(storage);
  const first = openSaveSlots(storage);
  assert.equal(first.create(), true);
  const second = openSaveSlots(storage);
  assert.equal(second.saveProgress(progressWith(57)), true);
  assert.equal(older.saveProgress(progressWith(109)), true);
  assert.equal(JSON.parse(storage.getItem(soloKey)).wallet.sunbeams, 57);
  assert.equal(older.remove(2), false);
  assert.equal(second.remove(1), true);
  assert.equal(older.saveProgress(progressWith(111)), false);
  assert.equal(second.remove(2), true);
  const blank = openSaveSlots(storage);
  assert.equal(blank.activeId, 3);
  assert.deepEqual(blank.list().map(slot => slot.id), [3]);
  assert.equal(blank.getProgress(), null);
  assert.equal(blank.export(2), null);
});

test('stale writes to the same save and malformed storage cannot replace saved progress', () => {
  const storage = storageFor({ [soloKey]: progressWith(40) });
  const first = openSaveSlots(storage);
  const stale = openSaveSlots(storage);
  assert.equal(first.saveProgress(progressWith(75)), true);
  assert.equal(stale.saveProgress(progressWith(41)), false);
  assert.equal(openSaveSlots(storage).getProgress().wallet.sunbeams, 75);
  storage.setItem(saveSlotsKey, '{');
  const unreadable = openSaveSlots(storage);
  assert.equal(unreadable.getProgress().wallet.sunbeams, 75);
  assert.equal(unreadable.saveProgress(progressWith(90)), false);
  assert.equal(storage.getItem(saveSlotsKey), '{');
});

test('the save limit preserves every existing adventure', () => {
  const storage = storageFor();
  for (let i = 1; i < maxSaveSlots; i += 1) assert.equal(openSaveSlots(storage).create(), true);
  const atLimit = openSaveSlots(storage);
  assert.equal(atLimit.create(), false);
  assert.equal(atLimit.list().length, maxSaveSlots);
});

test('imports a version-one solo export into vacant space and preserves existing adventures', () => {
  const source = storageFor({ [soloKey]: progressWith(424) });
  const sourceSlots = openSaveSlots(source, { now: () => 10 });
  assert.equal(sourceSlots.saveGuide({ mode: 'free', step: 3, waypoints: false }), true);
  const backup = sourceSlots.export(1);
  backup.progress.sessionToken = 'unused field';
  backup.resumeToken = 'unused field';

  const empty = storageFor();
  assert.equal(openSaveSlots(empty, { now: () => 30 }).importBackup(JSON.stringify(backup)), true);
  const imported = openSaveSlots(empty);
  assert.equal(imported.activeId, 1);
  assert.equal(imported.list().length, 1);
  assert.equal(imported.export(1).savedAt, 10);
  assert.equal(imported.export(1).progress.wallet.sunbeams, 424);
  assert.equal(imported.getGuide().step, 3);
  assert.equal(imported.getGuide().waypoints, false);
  assert.equal(imported.getProgress().sessionToken, undefined);
  assert.equal(imported.export(1).resumeToken, undefined);

  const occupied = storageFor({ [soloKey]: progressWith(127) });
  assert.equal(openSaveSlots(occupied).importBackup(JSON.stringify(backup)), true);
  const restored = openSaveSlots(occupied);
  assert.deepEqual(restored.list().map(({ id, gold }) => [id, gold]), [[1, 127], [2, 424]]);
  assert.equal(restored.activeId, 2);
  assert.equal(JSON.parse(occupied.getItem(soloKey)).wallet.sunbeams, 424);

  const restarting = storageFor({ [soloKey]: progressWith(18) });
  assert.equal(openSaveSlots(restarting).restart(1), true);
  assert.equal(openSaveSlots(restarting).importBackup(JSON.stringify(backup)), true);
  assert.equal(openSaveSlots(restarting).activeId, 2);
  assert.equal(JSON.parse(restarting.getItem(saveSlotsKey)).slots[0].restartStage, 'opening');
});

test('rejects incompatible, oversized, full, stale and unsavable imports without altering stored data', () => {
  const storage = storageFor({ [soloKey]: progressWith(225) });
  const first = openSaveSlots(storage);
  const backup = first.export(1);
  const valid = JSON.stringify(backup);
  const wrongPet = structuredClone(backup);
  wrongPet.progress.inventory[0].speciesId = 'missing-species';
  const badBackups = ['{', '{}', ' '.repeat(maxAdventureBackupBytes + 1),
    JSON.stringify({ ...backup, schema: 2 }), JSON.stringify(wrongPet)];
  for (const invalid of badBackups) {
    assert.equal(first.importBackup(invalid), false);
    assert.equal(storage.getItem(saveSlotsKey), null);
  }
  storage.blocked = true;
  assert.equal(first.importBackup(valid), false);
  assert.equal(storage.getItem(saveSlotsKey), null);
  storage.blocked = false;

  for (let i = 1; i < maxSaveSlots; i += 1) {
    assert.equal(openSaveSlots(storage).create(), true);
    if (i > 1) assert.equal(openSaveSlots(storage).saveProgress(progressWith(i)), true);
  }
  assert.equal(first.importBackup(valid), false);
  const last = openSaveSlots(storage);
  assert.equal(last.hasImportSpace(), true);
  assert.equal(last.importBackup(valid), true);
  const full = openSaveSlots(storage);
  assert.deepEqual(full.list().map(({ id, gold }) => [id, gold]), [[1, 225], [2, 225], [3, 2], [4, 3], [5, 4]]);
  assert.equal(full.hasImportSpace(), false);
  const after = storage.getItem(saveSlotsKey);
  assert.equal(full.importBackup(valid), false);
  assert.equal(storage.getItem(saveSlotsKey), after);
});

test('restarts an inactive adventure in place and resumes each introduction checkpoint after refresh', () => {
  const legacy = progressWith(2_296);
  legacy.rebirths = 3;
  const originalGuide = { mode: 'guided', step: 9, waypoints: false };
  const preferencesKey = 'ffun-petverse-preferences-v1';
  const preferences = { graphics: { reducedMotion: true, quality: 'low' }, controls: { sprintKey: 'KeyX' } };
  const arcade = { favoriteGames: ['petverse-online'] };
  const storage = storageFor({ [soloKey]: legacy, [preferencesKey]: preferences, arcade });
  const first = openSaveSlots(storage, { initialGuide: originalGuide });
  const older = openSaveSlots(storage, { initialGuide: originalGuide });
  assert.equal(first.create(), true);
  const second = openSaveSlots(storage);
  assert.equal(second.saveProgress(progressWith(425)), true);
  assert.equal(second.saveGuide({ mode: 'free', step: 2, waypoints: false }), true);
  const other = second.export(2);
  assert.deepEqual(second.export(1).progress, legacy);

  assert.equal(second.restart(1), true);
  assert.equal(second.activeId, 1);
  assert.equal(second.getRestartStage(), 'opening');
  assert.equal(second.export(1), null);
  assert.deepEqual(second.export(2), other);
  assert.equal(storage.getItem(soloKey), 'null');
  assert.equal(older.saveProgress(progressWith(2_300)), false);

  const opening = openSaveSlots(storage);
  const staleOpening = openSaveSlots(storage);
  assert.equal(opening.getRestartStage(), 'opening');
  assert.equal(opening.getProgress(), null);
  assert.deepEqual(opening.getGuide(), { mode: 'unselected', step: 0, waypoints: true });
  assert.equal(opening.saveGuide(originalGuide), false);
  assert.equal(opening.saveProgress(legacy), false);
  assert.equal(opening.finishRestart(legacy), false);
  assert.equal(opening.advanceRestart(), true);
  assert.equal(staleOpening.advanceRestart(), false);

  const starter = openSaveSlots(storage);
  const staleStarter = openSaveSlots(storage);
  assert.equal(starter.getRestartStage(), 'starter');
  assert.equal(starter.advanceRestart(), false);
  assert.equal(starter.finishRestart(null), false);
  const chosen = createProgress();
  chosen.inventory[0].speciesId = 'budfinch';
  chosen.discovered = ['budfinch'];
  chosen.variantDiscoveries = ['budfinch:normal'];
  assert.equal(starter.finishRestart(chosen), true);
  assert.equal(staleStarter.finishRestart(legacy), false);
  const finished = openSaveSlots(storage);
  assert.equal(finished.activeId, 1);
  assert.equal(finished.getRestartStage(), undefined);
  assert.equal('restartStage' in JSON.parse(storage.getItem(saveSlotsKey)).slots[0], false);
  assert.deepEqual(finished.getProgress(), chosen);
  assert.deepEqual(finished.getGuide(), { mode: 'guided', step: 0, waypoints: true });
  assert.deepEqual(finished.export(2), other);
  assert.deepEqual(JSON.parse(storage.getItem(preferencesKey)), preferences);
  assert.deepEqual(JSON.parse(storage.getItem('arcade')), arcade);
  assert.deepEqual(JSON.parse(storage.getItem(soloKey)), chosen);
});

test('restart rejects a changed target or a failed write without removing saved data', () => {
  const storage = storageFor({ [soloKey]: progressWith(245) });
  const first = openSaveSlots(storage);
  const stillEditingFirst = openSaveSlots(storage);
  assert.equal(first.create(), true);
  const second = openSaveSlots(storage);
  assert.equal(second.saveProgress(progressWith(125)), true);
  assert.equal(stillEditingFirst.saveProgress(progressWith(389)), true);
  assert.equal(second.restart(1), false);

  const ready = openSaveSlots(storage);
  const before = storage.getItem(saveSlotsKey);
  const activeBefore = storage.getItem(soloKey);
  storage.blocked = true;
  assert.equal(ready.restart(1), false);
  assert.equal(storage.getItem(saveSlotsKey), before);
  assert.equal(storage.getItem(soloKey), activeBefore);
  storage.blocked = false;
  assert.equal(ready.restart(1), true);
  const opening = openSaveSlots(storage);
  assert.equal(opening.advanceRestart(), true);
  storage.blocked = true;
  assert.equal(opening.finishRestart(createProgress()), false);
  assert.equal(openSaveSlots(storage).getRestartStage(), 'starter');
  storage.blocked = false;
  assert.equal(opening.finishRestart(createProgress()), true);
  assert.equal(openSaveSlots(storage).getRestartStage(), undefined);
});
