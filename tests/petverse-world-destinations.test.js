import test from 'node:test';
import assert from 'node:assert/strict';
import { biomeAt, canEnterBiome, expeditionDestination, isExpeditionLand, landGroup, mayEnterExpeditionBiome,
  TRAVEL_BIOMES, WORLD_EXTENT } from '../assets/petverse/biomes.js';
import { dimensions } from '../assets/petverse/dimension-atlas.js';
import { canFarmArea, CRYSTAL_FAMILIES, CRYSTAL_SITES, FARM_OBSTACLES } from '../assets/petverse/farming.js';
import { createProgress, EGGS, PETS, SPAWN } from '../assets/petverse/model.js';
import { animateCompanion, createModelKit, createPet, disposeModelInstances, petModelBounds } from '../assets/petverse/models.js';
import { GIANT_CRYSTAL_MINE, GIANT_MINE_STATION, METALLIC_FORGE_SITE } from '../assets/petverse/special-biomes.js';

test('the Atlas lists every real destination exactly once and every arrival accepts a new explorer', () => {
  const starter = createProgress();
  const regions = dimensions.flatMap(dimension => dimension.areas.map(area => area.id));
  const valid = ['meadow', ...TRAVEL_BIOMES.map(area => area.id)];
  assert.equal(regions.length, new Set(regions).size);
  assert.deepEqual(regions.sort(), valid.sort());
  assert.ok(FARM_OBSTACLES.every(obstacle => [obstacle.x, obstacle.z, obstacle.radius].every(Number.isFinite) && obstacle.radius > 0));

  const families = new Set(CRYSTAL_FAMILIES.map(family => family.id));
  for (const region of TRAVEL_BIOMES) {
    const destination = expeditionDestination(starter, region.id);
    assert.equal(canEnterBiome(starter, region.id), true, region.id);
    assert.deepEqual(destination, region.arrival, region.id);
    assert.equal(biomeAt(destination)?.id, region.id);
    if (landGroup(destination) !== landGroup(SPAWN)) {
      assert.equal(mayEnterExpeditionBiome(starter, destination.x, destination.z, SPAWN), false);
    }
    assert.equal(Number.isFinite(destination.heading), true, region.id);
    assert.ok(Math.max(Math.abs(destination.x), Math.abs(destination.z)) < WORLD_EXTENT, region.id);
    for (const [dx, dz] of [[0, 0], [.3, 0], [-.3, 0], [0, .3], [0, -.3]]) {
      assert.ok(isExpeditionLand(destination.x + dx, destination.z + dz), region.id);
    }
    const sites = CRYSTAL_SITES.filter(site => site.areaId === region.id);
    assert.ok(sites.length >= 4, region.id);
    assert.ok(sites.every(site => isExpeditionLand(site.x, site.z) && families.has(site.familyId)), region.id);
    if (region.level > 1) assert.equal(canFarmArea(starter, region.id), false, region.id);
  }

  assert.equal(expeditionDestination(starter, 'stardust-plains'), null);
  for (const station of [GIANT_MINE_STATION, METALLIC_FORGE_SITE]) assert.equal(biomeAt(station)?.id, station.areaId);
  assert.equal(landGroup(GIANT_CRYSTAL_MINE.entry), GIANT_CRYSTAL_MINE.id);
});

test('both new nurseries have weighted hatch pools with original pets and habitat records', () => {
  const eggs = ['luminous-grove', 'cloudstep-village'];
  const petById = new Map(PETS.map(pet => [pet.id, pet]));
  for (const id of eggs) {
    const biome = TRAVEL_BIOMES.find(region => region.id === id);
    const egg = EGGS.find(record => record.id === biome.eggId);
    assert.ok(egg && egg.biomeId === id);
    assert.equal(egg.pool.reduce((weight, entry) => weight + entry.weight, 0), 10_000);
    assert.equal(egg.pool.filter(entry => petById.get(entry.speciesId)?.biomeId === id).length, 2);
    assert.ok(egg.pool.every(entry => petById.has(entry.speciesId) && entry.weight > 0));
  }
});

test('each new Nursery pet keeps its own sculpt and moving joints in normal and Titanium', () => {
  const details = [
    ['capmoss-hare', 'Little russet mushroom cap', 3],
    ['evening-lanternfly', 'Lantern wing medallion glow', 4],
    ['chimeswift', 'Long forked swift tail streamer', 2],
    ['cloudring-griffin', 'Curled griffin outer pinion', 6]
  ];
  const kit = createModelKit();
  try {
    for (const [id, feature, count] of details) {
      const spec = PETS.find(pet => pet.id === id);
      const poses = ['normal', 'titanium'].map(variant => createPet(spec, variant, kit));
      for (const pet of poses) {
        const pieces = [];
        pet.traverse(part => { if (part.name === feature) pieces.push(part); });
        assert.equal(pieces.length, count, id);
        assert.ok(petModelBounds(pet).max.toArray().every(Number.isFinite), id);
        const rig = pet.userData.featuredRig;
        const joint = rig.wings[0]?.shoulder || rig.ears[0].ear;
        const initialAngle = joint.rotation.toArray();
        animateCompanion(pet, .61, { activity: .62, pace: 4.5, dt: .03 });
        assert.notDeepEqual(joint.rotation.toArray(), initialAngle, id);
        disposeModelInstances(pet);
      }
      const [normal, titanium] = poses.map(pet => pet.getObjectByName(feature));
      assert.equal(normal.geometry || normal.children[0].geometry, titanium.geometry || titanium.children[0].geometry, id);
    }
  } finally {
    kit.dispose();
  }
});
