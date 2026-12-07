import assert from 'node:assert/strict';
import { test } from 'node:test';
import { applyAction, createProgress, EGGS, PETS, PET_RARITIES, restoreProgress, SPAWN } from '../assets/petverse/model.js';
import { PERMANENT_BIOMES } from '../assets/petverse/special-biomes.js';
import {
  FLAGSHIP_PETS, SEASONAL_EVENTS, SEASONAL_PETS, SPECIAL_EGGS, SPECIAL_FAMILIES, SPECIAL_PETS, seasonalEventAt
} from '../assets/petverse/special-families.js';

test('every permanent creature can be hatched at its habitat station and restored from a save', () => {
  const roster = new Map([...SPECIAL_PETS, ...FLAGSHIP_PETS].map(pet => [pet.id, pet]));
  const catalog = new Set(PETS.map(pet => pet.id));
  assert.equal(SPECIAL_EGGS.length, PERMANENT_BIOMES.length);
  assert.equal(roster.size, 82 + FLAGSHIP_PETS.length);
  const progress = createProgress();
  progress.wallet.sunbeams = 2000;
  const observed = new Set();

  for (const region of PERMANENT_BIOMES) {
    const egg = EGGS.find(candidate => candidate.id === region.eggId);
    assert.equal(egg.level, region.level);
    assert.equal(egg.biomeId, region.id);
    assert.equal(egg.pool.reduce((total, entry) => total + entry.weight, 0), 10000);
    const action = { type: 'hatch', eggId: egg.id, count: 1 };
    const ready = { ...progress, wallet: { ...progress.wallet, sunbeams: egg.cost * 2 },
      xp: 12 * region.level * (region.level - 1), rebirths: region.rebirths };
    const beforeLevel = applyAction({ ...ready, xp: ready.xp - 1 }, action, { position: region.egg });
    assert.equal(beforeLevel.event.code, 'egg-locked');
    if (region.rebirths) {
      const beforeRebirth = applyAction({ ...ready, rebirths: region.rebirths - 1 }, action, { position: region.egg });
      assert.ok(['generation-locked', 'egg-locked'].includes(beforeRebirth.event.code));
    }
    const fromSpawn = applyAction(ready, action, { position: SPAWN });
    assert.equal(fromSpawn.event.code, 'egg-out-of-range');

    let cursor = 0;
    for (const { speciesId, weight } of egg.pool) {
      assert.ok(weight > 0);
      assert.ok(catalog.has(speciesId), speciesId);
      const native = roster.get(speciesId);
      if (native?.eggId === egg.id) {
        assert.equal(native.biomeId, region.id);
        assert.equal(observed.has(speciesId), false);
        observed.add(speciesId);
      }
      const roll = (cursor + weight / 2) / 10000;
      cursor += weight;
      const outcomes = [roll, 0];
      const result = applyAction(ready, action, { now: 5000, position: region.egg, random: () => outcomes.shift() });
      assert.equal(result.event.type, 'hatch');
      assert.equal(result.event.pets[0].speciesId, speciesId);
      assert.equal(result.progress.wallet.sunbeams, ready.wallet.sunbeams - egg.cost);
      const restored = restoreProgress(JSON.parse(JSON.stringify(result.progress)));
      assert.ok(restored.inventory.some(entry => entry.speciesId === speciesId));
      assert.ok(restored.discovered.includes(speciesId));
    }
  }
  assert.equal(observed.size, roster.size);
});

test('the expanded catalog adds authored family and seasonal data without duplicate IDs', () => {
  const families = new Set(SPECIAL_FAMILIES.map(family => family.id));
  const rarities = new Set(PET_RARITIES.map(rarity => rarity.id));
  assert.equal(new Set(PETS.map(pet => pet.id)).size, PETS.length);
  assert.equal(SEASONAL_PETS.length, 80);
  const expanded = [...SPECIAL_PETS, ...SEASONAL_PETS];
  assert.deepEqual(new Set(expanded.map(pet => pet.family)), families);
  assert.equal(new Set(expanded.map(pet => pet.description)).size, expanded.length);
  for (const pet of expanded) {
    assert.ok(PETS.some(entry => entry.id === pet.id));
    assert.ok(rarities.has(pet.rarity));
    assert.ok(pet.attackRate > 0 && pet.movementSpeed > 0 && pet.power > 0);
    assert.match(pet.color, /^#[a-f\d]{6}$/);
    assert.match(pet.accent, /^#[a-f\d]{6}$/);
    assert.ok(pet.anatomyDetail && pet.description);
  }
  for (const pet of SEASONAL_PETS) {
    assert.ok(pet.power <= 18);
    assert.ok(SEASONAL_EVENTS[pet.seasonMonth - 1].speciesIds.includes(pet.id));
  }
});

test('festivals turn over at UTC midnight, including December to January and leap days', () => {
  const year = 2028;
  assert.equal(SEASONAL_EVENTS.length, 12);
  assert.equal(new Set(SEASONAL_EVENTS.flatMap(event => event.speciesIds)).size, SEASONAL_PETS.length);
  for (const [index, event] of SEASONAL_EVENTS.entries()) {
    const now = Date.UTC(year, index, 1);
    const active = seasonalEventAt(now);
    assert.equal(active.month, index + 1);
    assert.equal(active.label, event.label);
    assert.deepEqual(active.speciesIds, event.speciesIds);
    assert.equal(active.endAt, Date.UTC(year, index + 1, 1));
    assert.equal(active.startAt, now);
    assert.equal(seasonalEventAt(active.endAt - 1).id, active.id);
    assert.notEqual(seasonalEventAt(active.endAt).id, active.id);
  }
  assert.equal(seasonalEventAt('2027-12-31T16:00:00-08:00').id, '2028-01');
  assert.equal(seasonalEventAt(Date.UTC(2028, 1, 29, 23, 59)).id, '2028-02');
  assert.equal(seasonalEventAt(Date.UTC(2029, 11, 1)).id, '2029-12');
  assert.equal(seasonalEventAt('invalid date'), null);
});
