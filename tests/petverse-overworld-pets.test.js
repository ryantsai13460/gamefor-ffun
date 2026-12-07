import assert from 'node:assert/strict';
import test from 'node:test';
import { OVERWORLD_BIOMES } from '../assets/petverse/biomes.js';
import { applyAction, createProgress, EGGS, petCombatStats, PETS, PET_RARITIES, restoreProgress } from '../assets/petverse/model.js';
import { animateCompanion, createModelKit, createPet, petScale } from '../assets/petverse/models.js';
import { OVERWORLD_EGGS, OVERWORLD_HABITATS, OVERWORLD_PETS } from '../assets/petverse/overworld-pets.js';
import { Box3, Vector3 } from '../assets/petverse/vendor/three/three.module.min.js';

test('four Overworld stations hatch twenty discoverable species with earned Gold and preserve them on load', () => {
  assert.equal(OVERWORLD_PETS.length, 20);
  assert.equal(new Set(OVERWORLD_PETS.map(({ id }) => id)).size, 20);
  assert.equal(new Set(OVERWORLD_PETS.map(({ shape }) => shape)).size, 20);
  assert.equal(PETS.filter(pet => !pet.special && !pet.seasonMonth && !pet.giantExclusive && !pet.wildlifeAtlas).length -
    OVERWORLD_PETS.length, 502);
  const rarities = new Set(PET_RARITIES.map(({ id }) => id));
  for (const egg of OVERWORLD_EGGS) {
    const region = OVERWORLD_BIOMES.find(({ id }) => id === egg.biomeId);
    const habitat = OVERWORLD_HABITATS.find(({ id }) => id === egg.habitatId);
    const nursery = EGGS.find(({ id }) => id === egg.id);
    assert.ok(nursery);
    assert.equal(egg.id, region.eggId);
    assert.equal(egg.level, region.level);
    assert.equal(egg.generation, region.rebirths + 1);
    assert.equal(habitat.level, region.level);
    assert.equal(habitat.label, region.label);
    assert.equal(egg.pool.reduce((weight, record) => weight + record.weight, 0), 10_000);
    const progress = createProgress();
    progress.xp = 12 * region.level * (region.level - 1);
    progress.rebirths = region.rebirths;
    progress.wallet.sunbeams = nursery.cost * 3;
    const action = { type: 'hatch', eggId: egg.id, count: 1 };
    const denied = applyAction(progress, action, { position: { x: 0, z: 11 } });
    assert.equal(denied.event.code, 'egg-out-of-range');
    assert.equal(denied.progress.wallet.sunbeams, progress.wallet.sunbeams);
    const paid = applyAction(progress, action, { now: 4_000, position: region.egg, random: () => .013 });
    assert.equal(paid.event.type, 'hatch');
    assert.equal(paid.event.spent, nursery.cost);
    assert.equal(paid.progress.wallet.sunbeams, nursery.cost * 2);
    const pet = paid.event.pets[0];
    assert.deepEqual(egg.pool.filter(record => record.speciesId === pet.speciesId), [egg.pool[0]]);
    const spec = OVERWORLD_PETS.find(({ id }) => id === pet.speciesId);
    assert.equal(spec.habitatId, region.id);
    assert.ok(spec.description && rarities.has(spec.rarity));
    const combat = petCombatStats(pet, paid.progress);
    assert.ok(combat.damage >= 10 && combat.attackRate > 0 && combat.moveSpeed > 0);
    const restored = restoreProgress(JSON.parse(JSON.stringify(paid.progress)));
    assert.ok(restored.discovered.includes(spec.id));
    assert.ok(restored.inventory.some(({ id, speciesId }) => id === pet.id && speciesId === spec.id));
  }
});

test('regional species use distinct three-dimensional anatomy and animation rigs', () => {
  const kit = createModelKit();
  const silhouettes = new Set();
  try {
    for (const species of OVERWORLD_PETS) {
      const pet = createPet(species, 'normal', kit);
      const { eyes, featuredRig } = pet.userData;
      assert.ok(eyes.length >= 2, species.id);
      assert.ok(featuredRig?.body?.isGroup, species.id);
      const extent = new Box3().setFromObject(pet).getSize(new Vector3());
      for (const axis of ['x', 'y', 'z']) {
        const maximum = axis === 'x' && featuredRig?.wings?.length ? 5.75 : 4.6;
        assert.ok(Number.isFinite(extent[axis]) && extent[axis] >= .24 && extent[axis] <= maximum,
          species.id + ' has a visible and proportionate ' + axis + ' dimension');
      }
      const parts = [];
      pet.traverse(part => {
        if (!part.isMesh) return;
        parts.push([part.geometry.id, ...part.position.toArray(), ...part.scale.toArray(), ...part.rotation.toArray()]);
      });
      assert.ok(parts.length >= 22, species.id);
      silhouettes.add(JSON.stringify(parts));
      for (const variant of ['titanium', 'giant']) {
        const oversized = createPet(species, variant, kit);
        assert.deepEqual(oversized.scale.toArray(), Array(3).fill(petScale(variant)), species.id);
        assert.ok(oversized.userData.featuredRig.body.isGroup, species.id);
      }
    }
    assert.equal(silhouettes.size, 20);
    const flyer = createPet(OVERWORLD_PETS.find(({ id }) => id === 'iriswing'), 'normal', kit);
    const pose = () => {
      const transforms = [];
      flyer.userData.featuredRig.body.traverse(node => {
        if (node.isGroup) transforms.push(...node.position.toArray(), ...node.rotation.toArray());
      });
      return transforms;
    };
    animateCompanion(flyer, 1, { reducedMotion: true });
    const resting = pose();
    animateCompanion(flyer, 1.5, { activity: .8 });
    assert.notDeepEqual(pose(), resting);
    animateCompanion(flyer, 3, { reducedMotion: true });
    assert.deepEqual(pose(), resting);
  } finally {
    kit.dispose();
  }
});
