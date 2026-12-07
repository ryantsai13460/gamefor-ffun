import assert from 'node:assert/strict';
import test from 'node:test';
import { applyAction, collectionMetrics, createProgress, EGGS, giantAwakeningPlan, hatchOdds, PETS,
  restoreProgress } from '../assets/petverse/model.js';
import { AETHERWATCH_COMPANION_EGG_ID, GIANT_PETS } from '../assets/petverse/giant-pets.js';
import { SEASONAL_EVENTS } from '../assets/petverse/special-families.js';
import { petForm } from '../assets/petverse/pet-forms.js';

const now = Date.UTC(2026, 11, 12);
const command = { type: 'awaken-giant', petId: 'pet-1', confirm: true };

function funded() {
  const sample = createProgress();
  sample.wallet.sunbeams = 800;
  sample.wallet.crystals = 12;
  sample.xp = 360;
  sample.rebirths = 1;
  return sample;
}

test('every catalog species still comes from an egg or festival, and only the special nursery guarantees a Giant', () => {
  const progress = createProgress();
  const covered = new Set(SEASONAL_EVENTS.flatMap(event => event.speciesIds));
  const exclusive = new Set(GIANT_PETS.map(pet => pet.id));
  progress.variantDiscoveries.push(...GIANT_PETS.map(pet => pet.id + ':titanium'));
  for (const egg of EGGS) {
    const odds = hatchOdds(progress, egg.id);
    assert.equal(odds.variants.some(form => form.size === 'giant' && form.weight > 0), egg.giantExclusive === true, egg.id);
    assert.equal(odds.variants.every(form => form.size === 'giant'), egg.giantExclusive === true);
    for (const candidate of odds.pool) {
      assert.equal(exclusive.has(candidate.speciesId), egg.giantExclusive === true || egg.id === AETHERWATCH_COMPANION_EGG_ID);
      if (candidate.weight > 0) covered.add(candidate.speciesId);
    }
  }
  assert.deepEqual(PETS.filter(species => !covered.has(species.id)), []);
});

test('every owned species has a deterministic awakening after its matching Titanium discovery', () => {
  const awakenedSpecies = new Set();
  for (const species of PETS) {
    const progress = funded();
    progress.inventory[0] = { ...progress.inventory[0], speciesId: species.id, variant: 'normal' };
    progress.discovered = [species.id];
    progress.variantDiscoveries = [species.id + ':normal', species.id + ':titanium'];
    const { progress: next, event } = applyAction(progress, command, { now });
    const pet = next.inventory[0];
    assert.equal(event.type, 'giant-awakened', species.id);
    assert.equal(pet.variant, 'giant', species.id);
    assert.ok(next.variantDiscoveries.includes(species.id + ':' + pet.variant));
    assert.equal(next.wallet.sunbeams, 0);
    assert.equal(next.wallet.crystals, 0);
    assert.equal(petForm(pet.variant).size, 'giant');
    awakenedSpecies.add(pet.speciesId);
  }
  assert.equal(awakenedSpecies.size, PETS.length);
});

test('awakening confirms ownership, progress, matching Titanium and payment before spending anything', () => {
  const progress = funded();
  const unmatched = structuredClone(progress);
  unmatched.variantDiscoveries.push('budfinch:titanium', 'twigpup:chromatic');
  assert.equal(giantAwakeningPlan(unmatched, command.petId).available, false);
  progress.variantDiscoveries.push('twigpup:titanium');
  assert.equal(giantAwakeningPlan(progress, command.petId).available, true);
  const rejected = [
    [progress, { ...command, confirm: false }, 'giant-awakening-unconfirmed'],
    [progress, { ...command, petId: 'pet-3' }, 'unknown-pet'],
    [{ ...progress, xp: 359 }, command, 'giant-awakening-level'],
    [{ ...progress, rebirths: 0 }, command, 'giant-awakening-rebirth'],
    [unmatched, command, 'giant-titanium-required'],
    [{ ...progress, wallet: { ...progress.wallet, sunbeams: 799 } }, command, 'giant-awakening-gold'],
    [{ ...progress, wallet: { ...progress.wallet, crystals: 11 } }, command, 'giant-awakening-crystals']
  ];
  for (const [input, request, code] of rejected) {
    const result = applyAction(input, request, { now });
    assert.equal(result.event.code, code);
    assert.strictEqual(result.progress, input);
  }
});

test('an out-of-season Titanium companion keeps its identity, outfit and journal variants after awakening', () => {
  const species = PETS.find(pet => pet.seasonMonth === 12 && pet.preferredVariant === 'titanium');
  const seed = funded();
  const pet = { ...seed.inventory[0], speciesId: species.id, variant: 'titanium', nickname: 'Snow Drift',
    locked: true, favorite: true, obtainedAt: now, seasonOrigin: { year: 2026, month: 12 } };
  seed.inventory[0] = pet;
  seed.discovered = [species.id];
  seed.variantDiscoveries = [species.id + ':titanium'];
  seed.armory = { unlocked: ['trail-scarf'], loadouts: { 'pet-1': { chest: 'trail-scarf' } },
    presets: { 1: { loadouts: { 'pet-1': { chest: 'trail-scarf' } } } } };
  seed.wallet.ascension = 9;
  const later = Date.UTC(2027, 5, 1);
  const progress = restoreProgress(seed, { now: later });
  const { progress: awakened, event } = applyAction(progress, command, { now: later });
  assert.equal(event.type, 'giant-awakened');
  assert.equal(event.previousVariant, 'titanium');
  assert.deepEqual(awakened.inventory[0], { ...pet, variant: 'giant-titanium' });
  assert.deepEqual(awakened.armory, seed.armory);
  assert.deepEqual(awakened.equipped, seed.equipped);
  assert.deepEqual(awakened.wallet, { sunbeams: 0, crystals: 0, ascension: 9 });
  assert.equal(awakened.nextPetId, seed.nextPetId);
  assert.equal(awakened.stats.eggsHatched, seed.stats.eggsHatched);
  assert.equal(awakened.stats.fusions, seed.stats.fusions);
  assert.equal(collectionMetrics(awakened).giantSpecies, 1);
  assert.deepEqual(awakened.variantDiscoveries, [species.id + ':titanium', species.id + ':giant-titanium']);
  assert.equal(progress.inventory[0].variant, 'titanium');
  const restored = restoreProgress(awakened, { now: later });
  assert.deepEqual(restored.inventory, awakened.inventory);
  assert.deepEqual(restored.armory, awakened.armory);
  assert.deepEqual(new Set(restored.variantDiscoveries), new Set(awakened.variantDiscoveries));
  assert.equal(applyAction(restored, command, { now: later }).event.code, 'giant-awakening-already');
});
