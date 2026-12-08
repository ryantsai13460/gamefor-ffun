import assert from 'node:assert/strict';
import test from 'node:test';
import { followStep } from '../assets/petverse/companion-path.js';
import { GIANT_EGGS, GIANT_PETS } from '../assets/petverse/giant-pets.js';
import { achievementStatus, applyAction, createProgress, EGGS, generatorEggs, hatchOdds, hatchPlan,
  PETS, petCombatStats, restoreProgress } from '../assets/petverse/model.js';
import { RESEARCH_REALM } from '../assets/petverse/research-sites.js';
import { discoveryIndex, METAL_TRAITS } from '../assets/petverse/variant-research.js';

const species = new Map(PETS.map(pet => [pet.id, pet]));

test('the Giant nursery checks location and progression, awards the displayed Giant and preserves older data', () => {
  const egg = EGGS.find(candidate => candidate.id === GIANT_EGGS[0].id);
  const elapse = 1_000;
  const action = { type: 'hatch', eggId: egg.id, mode: 'manual' };
  const old = createProgress();
  old.wallet.sunbeams = 100_000;
  assert.equal(applyAction(old, action, { now: elapse, position: RESEARCH_REALM.egg }).event.code, 'generation-locked');
  const unlocked = { ...old, xp: 1400, rebirths: 3 };
  assert.equal(applyAction(unlocked, action, { now: elapse, position: RESEARCH_REALM.egg }).event.code, 'giant-titanium-required');
  const selectedSpecies = GIANT_PETS.at(-1).id;
  unlocked.variantDiscoveries = [...old.variantDiscoveries, selectedSpecies + ':titanium'];
  assert.equal(applyAction(unlocked, action, { now: elapse, position: { x: 0, z: 0 } }).event.code, 'egg-out-of-range');
  assert.equal(hatchPlan(unlocked, egg.id, { now: elapse, mode: 'generator' }).code, 'egg-locked');
  assert.ok(!generatorEggs(unlocked).some(item => item.id === egg.id));
  assert.deepEqual(hatchOdds(unlocked, egg.id).variants.map(form => form.id), ['giant']);
  const result = applyAction(unlocked, action, { now: elapse, position: RESEARCH_REALM.egg, random: () => .9999 });
  assert.equal(result.event.pets[0].speciesId, selectedSpecies);
  assert.equal(result.event.pets[0].variant, 'giant');
  assert.equal(result.progress.wallet.sunbeams, unlocked.wallet.sunbeams - egg.cost);
  const restored = restoreProgress(result.progress, { now: elapse });
  assert.deepEqual(restored.inventory, result.progress.inventory);
  assert.equal(discoveryIndex(restored, species).exclusive.size, 1);
});

test('Chromatic Index deduplicates combined forms, keeps achievement credit, and gates attunement by discovery', () => {
  const progress = createProgress();
  progress.wallet.crystals = 1000;
  progress.upgradeStones = { mythical: 100, chromatic: 100 };
  progress.xp = 1_500;
  progress.rebirths = 3;
  const rank = { type: 'upgrade', id: 'chromeAttunement' };
  assert.equal(applyAction(progress, rank).event.code, 'variant-research-locked');
  progress.variantDiscoveries.push(...METAL_TRAITS.map(trait => 'twigpup:' + trait.id), 'twigpup:shiny-chrome', 'twigpup:giant-titanium');
  const index = discoveryIndex(progress, species);
  assert.equal(index.materialTiers, 6);
  assert.equal(index.materials.get('chrome').size, 1);
  assert.equal(index.materials.get('titanium').size, 1);
  assert.equal(achievementStatus(progress).find(item => item.id === 'metal-index-complete').isReady, true);
  const improved = applyAction(progress, rank);
  assert.equal(improved.event.type, 'upgrade');
  const chrome = { speciesId: 'twigpup', variant: 'shiny-chrome' };
  assert.ok(petCombatStats(chrome, improved.progress).attackRate > petCombatStats(chrome, progress).attackRate);
  const giant = { speciesId: 'twigpup', variant: 'giant-titanium' };
  const resonance = applyAction(progress, { type: 'upgrade', id: 'giantResonance' });
  assert.equal(resonance.event.type, 'upgrade');
  assert.equal(petCombatStats(giant, resonance.progress).giantPulse, .5);
  assert.equal(restoreProgress(resonance.progress).upgrades.giantResonance, 1);
});

test('followers take a deterministic open flank around an obstacle', () => {
  let position = { x: 0, z: 0, side: 0 };
  const target = { x: 5, z: 0 };
  const open = (x, z) => Math.hypot(x - 1.5, z) > 1;
  let detoured = false;
  for (let step = 0; step < 18 && Math.hypot(target.x - position.x, target.z - position.z) > .25; step++) {
    position = followStep(position, target, .36, position.side, open);
    assert.equal(open(position.x, position.z), true);
    detoured ||= Boolean(position.side);
  }
  assert.ok(detoured);
  assert.ok(Math.hypot(target.x - position.x, target.z - position.z) <= .25);
});
