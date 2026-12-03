import assert from 'node:assert/strict';
import test from 'node:test';
import { BESTIARY_PETS } from '../assets/petverse/bestiary.js';
import { animatePetFace, createModelKit, createPet, petScale } from '../assets/petverse/models.js';
import { Box3, Vector3 } from '../assets/petverse/vendor/three/three.module.min.js';

function bounds(pet) {
  const box = new Box3().setFromObject(pet);
  const dimensions = box.getSize(new Vector3()).toArray();
  assert.ok(dimensions.every(axis => Number.isFinite(axis) && axis > 0));
  return dimensions;
}

test('every Bestiary species has its own buildable 3D appearance', () => {
  const kit = createModelKit();
  const appearances = new Set();
  for (const spec of BESTIARY_PETS) {
    const pet = createPet(spec, 'normal', kit);
    assert.equal(pet.children.length, 1, spec.id);
    assert.deepEqual(pet.scale.toArray(), [1, 1, 1], spec.id);
    assert.ok(pet.userData.strideScale > 0, spec.id);
    assert.equal(pet.userData.eyes.length, 2, spec.id);
    const pieces = [];
    pet.traverse(part => {
      if (!part.isMesh) return;
      assert.ok(part.geometry && part.material, spec.id);
      pieces.push([part.geometry.id, part.material.color.getHex(),
        ...part.position.toArray(), ...part.scale.toArray(), ...part.rotation.toArray()]);
    });
    assert.ok(pieces.length >= 16, spec.id);
    bounds(pet);
    appearances.add(JSON.stringify([pet.children[0].scale.toArray(), pieces]));
  }
  assert.equal(appearances.size, 460);
});

test('a Shiny keeps its form accent and its eyes return to rest under reduced motion', () => {
  const kit = createModelKit();
  const species = BESTIARY_PETS.find(pet => pet.rarity === 'primordial');
  const pet = createPet(species, 'shiny', kit);
  const { eyes, facePhase, aura } = pet.userData;
  assert.equal(eyes.length, 2);
  assert.ok(aura.isMesh);
  animatePetFace(pet, 5.01 - facePhase);
  assert.ok(eyes.every(eye => eye.scale.y < .25));
  animatePetFace(pet, 5.01 - facePhase, true);
  assert.ok(eyes.every(eye => eye.scale.y === 1));
  kit.dispose();
});

test('Giant and Titanium still scale all 23 Bestiary anatomies and fit their original body rigs', () => {
  const kit = createModelKit();
  const silhouettes = new Map(BESTIARY_PETS.map(spec => [spec.shape, spec]));
  assert.equal(silhouettes.size, 23);
  for (const spec of silhouettes.values()) {
    const unmodified = createPet(spec, 'normal', kit);
    const reference = bounds(unmodified.children[0]);
    for (const variant of ['titanium', 'giant']) {
      const pet = createPet(spec, variant, kit);
      assert.deepEqual(pet.scale.toArray(), Array(3).fill(petScale(variant)), spec.id);
      assert.ok(pet.userData.featuredRig?.body, spec.id);
      bounds(pet);
      const originalBody = pet.children[0];
      originalBody.removeFromParent();
      const restoredBounds = bounds(originalBody);
      assert.ok(restoredBounds.every((axis, index) => Math.abs(axis - reference[index]) < .06), spec.id);
      if (variant === 'titanium') {
        let reflective = false;
        originalBody.traverse(node => { reflective ||= Boolean(node.material?.envMap); });
        assert.ok(reflective, spec.id);
      }
    }
  }
});
