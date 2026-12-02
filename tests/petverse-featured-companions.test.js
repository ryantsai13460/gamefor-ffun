import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from '../assets/petverse/vendor/three/three.module.min.js';
import { PETS } from '../assets/petverse/model.js';
import { animateCompanion, createModelKit, createPet, petScale } from '../assets/petverse/models.js';

const species = id => PETS.find(pet => pet.id === id);
const featuredIds = ['twigpup', 'brambleflare', 'flintowl', 'embercoil'];

test('four featured pets retain their identities, articulate their silhouettes, and fit giant variants', () => {
  const kit = createModelKit();
  try {
    const dimensions = [];
    for (const id of featuredIds) {
      const source = species(id);
      const pet = createPet(source, 'normal', kit);
      const bounds = new THREE.Box3().setFromObject(pet);
      const visibleSize = bounds.getSize(new THREE.Vector3());
      assert.ok(bounds.min.y >= -.01 && visibleSize.y >= 1.2, id);
      dimensions.push(visibleSize.toArray().map(value => Math.round(value * 100)).join(','));
      assert.equal(pet.userData.eyes.length, 2, id);
      assert.ok(pet.userData.featuredRig.head.isGroup, id);
      assert.ok(pet.userData.featuredRig.joints?.length === 4 || pet.userData.featuredRig.wings?.length === 2, id);
      for (const variant of ['shiny', 'diamond', 'gold', 'obsidian', 'giant', 'titanium']) {
        const alternate = createPet(source, variant, kit);
        assert.deepEqual(alternate.scale.toArray(), Array(3).fill(petScale(variant)), id);
        assert.ok(alternate.userData.aura.isMesh, id);
        let marked = false;
        alternate.traverse(node => { marked ||= node.userData.bloom === true; });
        if (variant !== 'gold') assert.equal(marked, true, id + ' ' + variant);
      }
    }
    assert.equal(new Set(dimensions).size, 4);
    for (const name of ['twig-torso', 'bramble-tail', 'flint-body', 'sky-dragon-web-1', 'sky-embercoil-skull']) {
      const geometry = kit.geometries[name];
      assert.ok(geometry.getAttribute('position').count >= 100, name);
    }
  } finally {
    kit.dispose();
  }
});

test('featured attacks follow a real strike cue and reduced motion resets every dynamic ornament', () => {
  const kit = createModelKit();
  try {
    const pets = Object.fromEntries(featuredIds.map(id => [id, createPet(species(id), 'normal', kit)]));
    const rig = id => pets[id].userData.featuredRig;
    Object.values(pets).forEach(pet => animateCompanion(pet, 1.5, { activity: .7, working: true }));
    assert.notEqual(rig('twigpup').joints[0].joint.rotation.x, 0);
    assert.notEqual(rig('flintowl').wings[0].shoulder.rotation.z, 0);
    assert.equal(rig('embercoil').jaw.rotation.x, 0);
    assert.ok(rig('embercoil').breath.every(spark => !spark.visible));

    Object.values(pets).forEach(pet => animateCompanion(pet, 1.5, { working: true, strikeAge: .18 }));
    assert.ok(rig('brambleflare').body.position.y > rig('twigpup').body.position.y * 2);
    assert.ok(rig('flintowl').head.rotation.x > .25);
    assert.ok(rig('embercoil').jaw.rotation.x > .4);
    assert.ok(rig('embercoil').breath.every(spark => spark.visible && spark.position.z > 1 && spark.userData.bloom));

    Object.values(pets).forEach(pet => animateCompanion(pet, 1.5, { working: true, strikeAge: .18, reducedMotion: true }));
    assert.equal(rig('brambleflare').body.position.y, 0);
    assert.equal(rig('twigpup').joints[0].joint.rotation.x, 0);
    assert.equal(Math.abs(rig('flintowl').wings[0].shoulder.rotation.z), 0);
    assert.equal(rig('embercoil').jaw.rotation.x, 0);
    assert.ok(rig('embercoil').breath.every(spark => !spark.visible));
  } finally {
    kit.dispose();
  }
});
