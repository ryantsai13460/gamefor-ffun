import assert from 'node:assert/strict';
import test from 'node:test';
import { EXPEDITION_BIOMES } from '../assets/petverse/biomes.js';
import { applyAction, createProgress, expeditionCollections, hatchOdds, PETS, restoreProgress } from '../assets/petverse/model.js';
import { animateCompanion, createModelKit, createPet, disposeModelInstances } from '../assets/petverse/models.js';

test('the paid Relic Egg awards both new species without changing Caldera odds or the original set', () => {
  const cinder = EXPEDITION_BIOMES.find(biome => biome.id === 'cinderbloom');
  const action = { type: 'hatch', eggId: 'caldera-relic' };
  const spawn = { x: 0, z: 11 };
  const progress = createProgress();
  assert.equal(applyAction(progress, action, { position: spawn }).event.code, 'generation-locked');
  progress.rebirths = 2;
  progress.xp = 12 * 7 * 6;
  progress.wallet.sunbeams = 4000;
  assert.deepEqual(hatchOdds(progress, cinder.eggId).pool.map(entry => entry.weight), [3800, 2810, 2050, 1100, 240]);
  assert.deepEqual(hatchOdds(progress, action.eggId).pool, [
    { speciesId: 'daystar-phoenix', weight: 6500 }, { speciesId: 'basalt-hydra', weight: 3500 }
  ]);
  assert.equal(applyAction(progress, action, { position: spawn }).event.code, 'egg-out-of-range');
  const phoenix = applyAction(progress, action, { now: 10_000, position: cinder.egg, random: () => .04 });
  assert.equal(phoenix.event.pets[0].speciesId, 'daystar-phoenix');
  assert.equal(phoenix.event.spent, 1750);
  const rolls = [.88, 0];
  const hydra = applyAction(phoenix.progress, action, { now: 20_000, position: cinder.egg, random: () => rolls.shift() });
  assert.equal(hydra.event.pets[0].speciesId, 'basalt-hydra');
  assert.equal(hydra.progress.wallet.sunbeams, 500);
  assert.deepEqual(expeditionCollections(hydra.progress), expeditionCollections(progress));
  assert.deepEqual(restoreProgress(hydra.progress).discovered, ['twigpup', 'daystar-phoenix', 'basalt-hydra']);
});

test('the Hydra uses three skinned necks with independently moving faces and hit-driven jaws', () => {
  const kit = createModelKit();
  const hydra = createPet(PETS.find(species => species.id === 'basalt-hydra'), 'titanium', kit);
  try {
    const { heads } = hydra.userData.featuredRig;
    assert.equal(heads.length, 3);
    assert.equal(hydra.userData.eyes.length, 6);
    assert.ok(heads.every(head => head.base.parent.isSkinnedMesh && head.base.parent.skeleton.bones.length === 3));
    assert.ok(heads.every(head => head.base.parent.material.bumpMap.isDataTexture));
    animateCompanion(hydra, .65, { activity: .5 });
    const directions = heads.map(head => head.crown.rotation.y);
    assert.equal(new Set(directions).size, 3);
    assert.ok(heads.every(head => Math.abs(head.jaw.rotation.x) === 0 && !head.light.visible));
    animateCompanion(hydra, .82, { working: true, strikeAge: .16 });
    assert.ok(heads.every(head => head.jaw.rotation.x > .2 && head.light.visible));
    assert.equal(new Set(heads.map(head => head.jaw.rotation.x)).size, 3);
    animateCompanion(hydra, .82, { strikeAge: .16, reducedMotion: true });
    assert.ok(heads.every(head => Math.abs(head.jaw.rotation.x) === 0 && !head.light.visible));
  } finally {
    disposeModelInstances(hydra);
    kit.dispose();
  }
});
