import assert from 'node:assert/strict';
import test from 'node:test';
import { OVERWORLD_BIOMES } from '../assets/petverse/biomes.js';
import { applyAction, createProgress, EGGS, petCombatStats, PETS, PET_RARITIES, restoreProgress } from '../assets/petverse/model.js';
import { animatePetFace, createModelKit, createPet, petScale } from '../assets/petverse/models.js';
import { OVERWORLD_EGGS, OVERWORLD_HABITATS, OVERWORLD_PETS } from '../assets/petverse/overworld-pets.js';
import { Box3, Vector3 } from '../assets/petverse/vendor/three/three.module.min.js';

test('four Overworld stations hatch twenty discoverable species with earned Gold and preserve them on load', () => {
  assert.equal(OVERWORLD_PETS.length, 20);
  assert.equal(new Set(OVERWORLD_PETS.map(({ id }) => id)).size, 20);
  assert.equal(new Set(OVERWORLD_PETS.map(({ shape }) => shape)).size, 20);
  assert.equal(PETS.filter(pet => !pet.special && !pet.seasonMonth).length - OVERWORLD_PETS.length, 502);
  const rarities = new Set(PET_RARITIES.map(({ id }) => id));
  for (const egg of OVERWORLD_EGGS) {
    const region = OVERWORLD_BIOMES.find(({ id }) => id === egg.biomeId);
    const habitat = OVERWORLD_HABITATS.find(({ id }) => id === egg.habitatId);
    assert.ok(EGGS.some(({ id }) => id === egg.id));
    assert.equal(egg.id, region.eggId);
    assert.equal(egg.level, region.level);
    assert.equal(egg.generation, region.rebirths + 1);
    assert.equal(habitat.level, region.level);
    assert.equal(habitat.label, region.label);
    assert.equal(egg.pool.reduce((weight, record) => weight + record.weight, 0), 10_000);
    const progress = createProgress();
    progress.xp = 12 * region.level * (region.level - 1);
    progress.rebirths = region.rebirths;
    progress.wallet.sunbeams = egg.cost * 3;
    const action = { type: 'hatch', eggId: egg.id, count: 1 };
    const denied = applyAction(progress, action, { position: { x: 0, z: 11 } });
    assert.equal(denied.event.code, 'egg-out-of-range');
    assert.equal(denied.progress.wallet.sunbeams, progress.wallet.sunbeams);
    const paid = applyAction(progress, action, { now: 4_000, position: region.egg, random: () => .013 });
    assert.equal(paid.event.type, 'hatch');
    assert.equal(paid.progress.wallet.sunbeams, egg.cost * 2);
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
  const positions = new Set();
  try {
    for (const species of OVERWORLD_PETS) {
      const pet = createPet(species, 'normal', kit);
      const { eyes, overworldMotion, featuredRig } = pet.userData;
      assert.equal(eyes.length, 2, species.id);
      assert.ok(overworldMotion || featuredRig?.head, species.id);
      if (overworldMotion) positions.add(overworldMotion.style.speed);
      const extent = new Box3().setFromObject(pet).getSize(new Vector3());
      for (const axis of ['x', 'y', 'z']) {
        const maximum = axis === 'x' && featuredRig?.wings?.length ? 5.75 : 3.3;
        assert.ok(Number.isFinite(extent[axis]) && extent[axis] >= .5 && extent[axis] <= maximum,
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
        const anatomy = oversized.userData.featuredRig?.body || oversized.children[0];
        assert.ok(anatomy.children.at(-1).children.length >= 6, species.id);
      }
    }
    assert.equal(silhouettes.size, 20);
    assert.equal(positions.size, 5);
    const flyer = createPet(OVERWORLD_PETS.find(({ id }) => id === 'iriswing'), 'normal', kit);
    const { body, style } = flyer.userData.overworldMotion;
    const { wings, facePhase, appendages } = flyer.userData;
    const time = (Math.PI / 2 - facePhase + Math.PI * 4) / style.speed;
    animatePetFace(flyer, time, false, .8);
    assert.ok(body.position.y > style.lift);
    assert.notEqual(wings[0].rotation.z, 0);
    assert.ok(appendages.some(({ joint, axis }) => joint.rotation[axis] !== 0));
    animatePetFace(flyer, time, true, 1);
    assert.equal(body.position.y, style.lift);
    assert.equal(body.rotation.z, 0);
    assert.ok(wings.every(wing => wing.rotation.z === 0));
    assert.ok(appendages.every(({ joint, axis }) => joint.rotation[axis] === 0));
  } finally {
    kit.dispose();
  }
});
