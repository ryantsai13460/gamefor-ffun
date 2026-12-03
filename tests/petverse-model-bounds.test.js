import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from '../assets/petverse/vendor/three/three.module.min.js';
import { PETS } from '../assets/petverse/model.js';
import { createModelKit, createPet, disposeModelInstances, petModelBounds, petScale } from '../assets/petverse/models.js';

test('Giant aquarium previews frame articulated tails in the model’s actual world scale', () => {
  const kit = createModelKit();
  try {
    for (const name of ['Algal Seahorse', 'Amethyst Axolotl', 'Ash Oracle Salamander']) {
      const spec = PETS.find(pet => pet.name === name);
      const standard = createPet(spec, 'normal', kit);
      const giant = createPet(spec, 'giant', kit);
      giant.userData.aura.visible = false;
      giant.userData.aura.scale.setScalar(100);
      const size = pet => petModelBounds(pet).getSize(new THREE.Vector3());
      const target = new THREE.Box3();
      assert.equal(petModelBounds(giant, target), target);
      const actual = size(giant);
      const expected = size(standard).multiplyScalar(petScale('giant'));
      assert.ok(actual.distanceTo(expected) < 1e-6, name + ' should scale each axis exactly once');

      const floor = new THREE.Group();
      floor.position.set(32, 8, -14);
      floor.add(giant);
      const shifted = petModelBounds(giant).getCenter(new THREE.Vector3());
      assert.ok(shifted.distanceTo(target.getCenter(new THREE.Vector3()).add(floor.position)) < 1e-6,
        name + ' should use its current scene transform');
      disposeModelInstances(standard);
      disposeModelInstances(giant);
    }
  } finally {
    kit.dispose();
  }
});
