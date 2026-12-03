import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from '../assets/petverse/vendor/three/three.module.min.js';
import { PETS } from '../assets/petverse/model.js';
import { animateCompanion, companionStrikePose, createModelKit, createPet, disposeModelInstances, petScale } from '../assets/petverse/models.js';

const speciesById = new Map(PETS.map(spec => [spec.id, spec]));
const samples = {
  'aurora-skein': 'breath',
  budfinch: 'swoop',
  emberbrush: 'swipe',
  'pocket-pollen': 'sting',
  thawhoof: 'slam',
  thimblehare: 'leap'
};

test('the combat families have different poses and effects, and idle poses never imply damage', () => {
  const kit = createModelKit();
  try {
    const recordedPoses = [];
    for (const [id, family] of Object.entries(samples)) {
      const pet = createPet(speciesById.get(id), 'normal', kit);
      const { duration, kind } = pet.userData.attackProfile;
      assert.equal(kind, family);
      animateCompanion(pet, 2, { working: true });
      assert.equal(pet.userData.strikeEffect, undefined);

      const strikeAge = duration * .6;
      recordedPoses.push(companionStrikePose(pet, strikeAge));
      pet.rotation.y = -.25;
      animateCompanion(pet, 2, { working: true, strikeAge, strikeHeading: 1.25, strikeDistance: 2.1 });
      const { group, shards } = pet.userData.strikeEffect;
      assert.equal(group.visible, true);
      assert.equal(group.rotation.y + pet.rotation.y, 1.25);
      assert.ok(shards.every(piece => piece.position.z > 0 && piece.position.z < 2.2));

      animateCompanion(pet, 2, { working: true, strikeAge, reducedMotion: true });
      assert.equal(group.visible, false);
      assert.equal(companionStrikePose(pet, strikeAge, true).strength, 0);
      animateCompanion(pet, 2, { working: true, strikeAge: duration + .01 });
      assert.equal(group.visible, false);
      animateCompanion(pet, 2, { working: true, strikeAge, attackEffects: false });
      assert.equal(group.visible, false);
      assert.ok(companionStrikePose(pet, strikeAge).strength > .8);
    }
    assert.equal(new Set(recordedPoses.map(JSON.stringify)).size, Object.keys(samples).length);
  } finally {
    kit.dispose();
  }
});

test('Titanium and Giant attacks retain the species motion and add a larger ground pulse', () => {
  const kit = createModelKit();
  try {
    const bird = speciesById.get('budfinch');
    const normal = createPet(bird, 'normal', kit);
    for (const variant of ['titanium', 'giant']) {
      const heavy = createPet(bird, variant, kit);
      assert.ok(heavy.userData.attackProfile.duration > normal.userData.attackProfile.duration);
      assert.equal(heavy.userData.attackProfile.kind, 'swoop');
      animateCompanion(heavy, 2, { strikeAge: .16, strikeDistance: 3.1 });
      assert.deepEqual(heavy.scale.toArray(), [petScale(variant), petScale(variant), petScale(variant)]);
      const { ring, shards } = heavy.userData.strikeEffect;
      assert.equal(ring.visible, true);
      assert.ok(shards.some(piece => piece.userData.bloom));
      assert.ok(ring.scale.x * heavy.scale.x > 1);
    }
    const dragon = createPet(speciesById.get('embercoil'), 'normal', kit);
    animateCompanion(dragon, 2, { strikeAge: .18, attackEffects: false });
    assert.ok(dragon.userData.featuredRig.jaw.rotation.x > 0);
    assert.ok(dragon.userData.featuredRig.breath.every(piece => !piece.visible));
  } finally {
    kit.dispose();
  }
});

test('Giant dragon breath and a mechanical beam originate at the animated jaw and core', () => {
  const kit = createModelKit();
  try {
    const pose = { working: true, strikeAge: .01, strikeDistance: 8, strikeHeading: -.25 };
    const dragon = createPet(speciesById.get('clover-dragon'), 'giant', kit);
    dragon.position.set(5, 1, -7);
    animateCompanion(dragon, 2, pose);
    const breath = dragon.userData.strikeEffect;
    const jaw = dragon.userData.featuredRig.jaw;
    const muzzle = breath.group.worldToLocal(jaw.getWorldPosition(new THREE.Vector3()));
    assert.ok(breath.shards[0].position.distanceTo(muzzle) < .24);

    const mechanical = createPet(speciesById.get('clockwork-dragon'), 'giant-titanium', kit);
    animateCompanion(mechanical, 2, pose);
    const beam = mechanical.userData.strikeEffect;
    const core = mechanical.userData.featuredRig.cores[0].core;
    const center = beam.group.worldToLocal(core.getWorldPosition(new THREE.Vector3()));
    const sourceHalf = new THREE.Vector3(0, beam.lance.scale.y * .5, 0).applyQuaternion(beam.lance.quaternion);
    assert.ok(beam.lance.position.clone().sub(sourceHalf).distanceTo(center) < .33);
  } finally {
    kit.dispose();
  }
});

test('overlapping combat effects fade independently and release their materials', () => {
  const kit = createModelKit();
  const species = speciesById.get('thawhoof');
  const first = createPet(species, 'giant', kit);
  const second = createPet(species, 'giant', kit);
  try {
    const length = first.userData.attackProfile.duration;
    animateCompanion(first, 2, { strikeAge: length * .24 });
    const impact = first.userData.strikeEffect;
    const shine = impact.bright.opacity;
    const ring = impact.ringFade.opacity;
    assert.ok(shine > 0 && ring > 0);

    animateCompanion(second, 2, { strikeAge: length * .91 });
    const recovery = second.userData.strikeEffect;
    assert.ok(recovery.bright.opacity > 0 && recovery.bright.opacity < shine);
    assert.ok(recovery.ringFade.opacity < ring);
    assert.equal(impact.bright.opacity, shine);
    assert.equal(impact.ringFade.opacity, ring);

    let disposed = 0;
    for (const material of [impact.bright, impact.trim, impact.ringFade]) {
      material.addEventListener('dispose', () => disposed++);
    }
    disposeModelInstances(first);
    assert.equal(disposed, 3);
  } finally {
    disposeModelInstances(second);
    kit.dispose();
  }
});
