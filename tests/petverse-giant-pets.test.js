import assert from 'node:assert/strict';
import test from 'node:test';
import { Box3, Vector3 } from '../assets/petverse/vendor/three/three.module.min.js';
import { GIANT_EGGS, GIANT_PETS } from '../assets/petverse/giant-pets.js';
import { applyAction, createProgress, generatorEggs, hatchOdds, hatchPlan, restoreProgress } from '../assets/petverse/model.js';
import { animateCompanion, createModelKit, createPet, disposeModelInstances } from '../assets/petverse/models.js';
import { RESEARCH_REALM } from '../assets/petverse/research-sites.js';

test('the Giant Resonance Egg contains six distinct Giant-exclusive species', () => {
  const [egg] = GIANT_EGGS;
  assert.equal(GIANT_PETS.length, 6);
  assert.equal(new Set(GIANT_PETS.map(pet => pet.id)).size, 6);
  assert.deepEqual(egg.pool.map(slot => slot.speciesId), GIANT_PETS.map(pet => pet.id));
  assert.equal(egg.pool.reduce((sum, slot) => sum + slot.weight, 0), 10_000);
  for (const species of GIANT_PETS) {
    assert.equal(species.preferredVariant, 'giant');
    assert.equal(species.giantExclusive, true);
    assert.equal(species.eggId, egg.id);
    assert.equal(species.biomeId, egg.biomeId);
  }
});

test('the hatch station applies its unlocks, payment and Giant form to every species', () => {
  const [egg] = GIANT_EGGS;
  const hatch = { type: 'hatch', eggId: egg.id };
  const progress = createProgress();
  assert.equal(applyAction(progress, hatch, { position: RESEARCH_REALM.egg }).event.code, 'generation-locked');
  progress.xp = 12 * 9 * 10;
  progress.rebirths = 2;
  progress.wallet.sunbeams = egg.cost;
  assert.equal(hatchPlan(progress, egg.id).code, 'egg-locked');
  progress.rebirths = 3;
  assert.ok(!generatorEggs(progress).some(available => available.id === egg.id));
  assert.equal(hatchPlan(progress, egg.id, { mode: 'generator' }).code, 'egg-locked');
  assert.equal(applyAction(progress, hatch, { position: { x: 0, z: 0 } }).event.code, 'egg-out-of-range');
  const odds = hatchOdds(progress, egg.id);
  assert.deepEqual(odds.variants.map(variant => variant.id), ['giant']);
  let cumulative = 0;
  const total = odds.pool.reduce((sum, slot) => sum + slot.weight, 0);
  for (const slot of odds.pool) {
    const draw = (cumulative + slot.weight / 2) / total;
    cumulative += slot.weight;
    const rolls = [draw, .9999, .10];
    const result = applyAction(progress, hatch, { now: 10_000, position: RESEARCH_REALM.egg, random: () => rolls.shift() ?? .5 });
    assert.equal(result.event.type, 'hatch');
    const [pet] = result.event.pets;
    assert.equal(pet.speciesId, slot.speciesId);
    assert.equal(pet.variant, 'giant');
    assert.equal(result.progress.wallet.sunbeams, 0);
    assert.equal(progress.wallet.sunbeams, egg.cost);
    assert.ok(restoreProgress(result.progress).variantDiscoveries.includes(slot.speciesId + ':giant'));
  }
});

const movingParts = {
  'skybridge-bront': rig => rig.head.parent,
  'cairnback-warden': rig => rig.head,
  'deepbell-narwhal': rig => rig.tailTip,
  'parkspoke-beetle': rig => rig.flywheel,
  'glacier-parasol': rig => rig.mantle,
  'horizon-kite': rig => rig.wings[0].tip
};

function transform(node) {
  return [...node.position, ...node.quaternion, ...node.scale].map(value => Number(value.toFixed(5)));
}

test('the original Giant rigs remain visible and articulate travel and real hits', () => {
  const kit = createModelKit();
  const profiles = new Set();
  try {
    for (const species of GIANT_PETS) {
      const pet = createPet(species, 'giant', kit);
      try {
        const rig = pet.userData.featuredRig;
        const moving = movingParts[species.id](rig);
        const dimensions = new Box3().setFromObject(rig.body).getSize(new Vector3());
        profiles.add(dimensions.toArray().map(value => value.toFixed(1)).join(','));
        assert.equal(rig.id, species.id);
        assert.equal(rig.handlesRootMotion, true);
        assert.equal(pet.userData.eyes.length, 2);
        assert.ok(dimensions.length() > 1);
        assert.ok(moving.isObject3D);

        animateCompanion(pet, .2, { activity: .95, travel: .3, dt: 1 / 60 });
        const first = transform(moving);
        animateCompanion(pet, .8, { activity: .95, travel: 1.8, dt: 1 / 60 });
        const second = transform(moving);
        if (species.id === 'cairnback-warden') assert.ok(rig.paws.some(paw => Math.abs(paw.hip.rotation.x) > .08));
        else assert.notDeepEqual(second, first, species.name + ' should move in travel');

        animateCompanion(pet, .8, { activity: .95, travel: 1.8, strikeAge: .15 });
        assert.notDeepEqual(transform(moving), second, species.name + ' should respond to an impact');
        animateCompanion(pet, .8, { reducedMotion: true });
        const still = transform(moving);
        animateCompanion(pet, 1.4, { activity: .95, strikeAge: .15, reducedMotion: true });
        assert.deepEqual(transform(moving), still, species.name + ' should respect reduced motion');
        assert.equal(pet.userData.strikeEffect?.group.visible, false);
      } finally {
        disposeModelInstances(pet);
      }
    }
    assert.equal(profiles.size, GIANT_PETS.length);
  } finally {
    kit.dispose();
  }
});
