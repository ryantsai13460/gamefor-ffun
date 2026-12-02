import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from '../assets/petverse/vendor/three/three.module.min.js';
import { PETS } from '../assets/petverse/model.js';
import { earthModels } from '../assets/petverse/mythic-earth-models.js';
import { animateCompanion, createModelKit, createPet } from '../assets/petverse/models.js';

const species = id => PETS.find(pet => pet.id === id);

test('glacier, forest, and forge companions have textured geometry and articulated silhouettes', () => {
  const kit = createModelKit();
  try {
    const rigs = Object.keys(earthModels).map(id => {
      const pet = createPet(species(id), 'normal', kit);
      const rig = pet.userData.featuredRig;
      assert.equal(pet.userData.eyes.length, 2, id);
      assert.equal(rig.legs.length, 4, id);
      assert.ok(rig.legs.every(({ hip, low }) => low.parent === hip), id);
      const size = new THREE.Box3().setFromObject(pet).getSize(new THREE.Vector3());
      assert.ok(size.y > 1 && size.z > 1, id);
      rig.body.traverse(part => {
        if (!part.isMesh || !part.material.bumpMap) return;
        assert.equal(part.geometry.getAttribute('uv').count, part.geometry.getAttribute('position').count, part.name);
      });
      animateCompanion(pet, 1.13, { activity: .82 });
      assert.ok(rig.legs.every(({ hip }) => Math.abs(hip.rotation.x) > .01), id);
      assert.equal(Math.sign(rig.legs[0].hip.rotation.x), -Math.sign(rig.legs[1].hip.rotation.x), id);
      return rig;
    });
    assert.ok(rigs[0].body.getObjectByName('glacier-back-plate-0'));
    assert.ok(rigs[1].head.getObjectByName('daybreak-crown-main-tine'));
    assert.ok(rigs[2].body.getObjectByName('forgeheart-chest-core'));
  } finally {
    kit.dispose();
  }
});

test('Forgeheart mining tool follows a committed strike and respects visual effects settings', () => {
  const kit = createModelKit();
  try {
    const pet = createPet(species('forgeheart'), 'titanium', kit);
    const { drill, flywheel } = pet.userData.featuredRig;
    animateCompanion(pet, 1, { working: true });
    assert.equal(drill.visible, false);
    const idleRotation = flywheel.rotation.y;
    animateCompanion(pet, 1, { working: true, strikeAge: .17 });
    assert.equal(drill.visible, true);
    assert.ok(drill.scale.z > 1.7);
    assert.ok(flywheel.rotation.y > idleRotation);
    animateCompanion(pet, 1, { working: true, strikeAge: .17, attackEffects: false });
    assert.equal(drill.visible, false);
    animateCompanion(pet, 1, { working: true, strikeAge: .17, reducedMotion: true });
    assert.equal(drill.visible, false);
    assert.equal(drill.scale.z, 1);
    assert.equal(flywheel.rotation.y, 0);
  } finally {
    kit.dispose();
  }
});
