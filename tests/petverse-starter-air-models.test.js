import assert from 'node:assert/strict';
import test from 'node:test';
import { PETS } from '../assets/petverse/model.js';
import { animateCompanion, createModelKit, createPet } from '../assets/petverse/models.js';
import { Box3, Vector3 } from '../assets/petverse/vendor/three/three.module.min.js';

const petOf = (id, kit, variant = 'normal') => createPet(PETS.find(pet => pet.id === id), variant, kit);

test('all three air starters have original pigmented meshes and articulated variant models', () => {
  const kit = createModelKit();
  try {
    for (const id of ['budfinch', 'puddlepop', 'thimblehare']) {
      for (const variant of ['normal', 'shiny', 'titanium', 'giant']) {
        const pet = petOf(id, kit, variant);
        const rig = pet.userData.featuredRig;
        const sizes = new Box3().setFromObject(pet).getSize(new Vector3());
        const limbs = [];
        let vertexPainting = 0;
        pet.traverse(part => {
          if (part.isGroup && part.name.startsWith(id)) limbs.push(part);
          if (part.isMesh && part.material.vertexColors && part.geometry.getAttribute('uv')) {
            vertexPainting++;
            assert.ok(part.geometry.getAttribute('position').count > 100);
          }
        });
        assert.equal(rig.type, id);
        assert.ok(rig.handlesRootMotion);
        assert.equal(pet.userData.eyes.length, 2);
        assert.ok(limbs.length >= 11, id);
        assert.ok(vertexPainting >= 9, id);
        assert.ok(sizes.toArray().every(size => Number.isFinite(size) && size > .8 && size < 13));
      }
    }
  } finally {
    kit.dispose();
  }
});

test('the flying bird folds, takes off, bends its wrists, and lands as pace changes', () => {
  const kit = createModelKit();
  try {
    const bird = petOf('budfinch', kit);
    const { featuredRig: rig } = bird.userData;
    const joint = rig.wings[1];
    animateCompanion(bird, .7, { pace: 0, travel: 0, dt: .04 });
    const folded = joint.shoulder.rotation.y;
    assert.equal(rig.motionState, 'idle');
    animateCompanion(bird, .74, { pace: 3, travel: .12, dt: .04 });
    assert.equal(rig.motionState, 'taking-off');
    for (let index = 0; index < 8; index++) {
      animateCompanion(bird, .78 + index * .04, { pace: 3, travel: .12 + index * .12, dt: .04 });
    }
    assert.equal(rig.motionState, 'flying');
    assert.ok(rig.body.position.y > .2);
    assert.ok(joint.shoulder.rotation.y < folded - .5);
    const wrist = joint.tip.rotation.z;
    animateCompanion(bird, 1.14, { pace: 3, travel: 1.33, dt: .04, turn: 2.8 });
    assert.notEqual(joint.tip.rotation.z, wrist);
    assert.ok(rig.body.rotation.z < -.12);
    for (let index = 0; index < 4; index++) animateCompanion(bird, 1.2 + index * .04, { pace: 0, travel: 1.34, dt: .04 });
    assert.equal(rig.motionState, 'landing');
    for (let index = 0; index < 18; index++) animateCompanion(bird, 1.36 + index * .04, { pace: 0, travel: 1.34, dt: .04 });
    assert.ok(rig.body.position.y < .02);
    assert.equal(rig.motionState, 'idle');
  } finally {
    kit.dispose();
  }
});

test('the aquatic swim strokes and hare stance use individual moving joints', () => {
  const kit = createModelKit();
  try {
    const swimmer = petOf('puddlepop', kit);
    const hare = petOf('thimblehare', kit);
    const swimming = swimmer.userData.featuredRig;
    const hiking = hare.userData.featuredRig;
    animateCompanion(swimmer, .7, { pace: 5.2, travel: .3, dt: .04 });
    assert.equal(swimming.motionState, 'swimming');
    assert.equal(new Set(swimming.caudal.map(part => part.rotation.y)).size, 3);
    assert.ok(swimming.limbs.every(({ shoulder, wrist }) => Math.abs(shoulder.rotation.y) + Math.abs(wrist.rotation.z) > 0));
    animateCompanion(swimmer, .8, { working: true, strikeAge: .18, attackEffects: false });
    assert.equal(swimming.motionState, 'attacking');
    assert.ok(swimming.bubbles.every(bubble => !bubble.visible));
    animateCompanion(swimmer, .8, { working: true, strikeAge: .18 });
    assert.ok(swimming.bubbles.every(bubble => bubble.visible));
    animateCompanion(swimmer, 1.15, { strikeAge: .92 });
    assert.ok(swimming.bubbles.every(bubble => !bubble.visible));

    const ankle = new Vector3();
    const stanceContacts = [];
    for (let index = 0; index <= 22; index++) {
      animateCompanion(hare, 1.3 + index * .025, { pace: 2.35, travel: index * .035, dt: .025 });
      const heels = hiking.joints.map(leg => leg.ankle.getWorldPosition(ankle).y);
      stanceContacts.push(Math.min(...heels));
    }
    assert.equal(hiking.motionState, 'walking');
    assert.ok(stanceContacts.every(height => height > .026 && height < .095), stanceContacts.join(' '));
    animateCompanion(hare, 1.8, { pace: 6, travel: 1.3, dt: .025 });
    assert.equal(hiking.motionState, 'running');
    assert.ok(hiking.joints.some(({ knee }) => Math.abs(knee.rotation.x) > .5));
    animateCompanion(hare, 1.8, { pace: 6, travel: 1.3, dt: .025, reducedMotion: true });
    assert.ok(hiking.joints.every(({ upper, knee, ankle }) =>
      Math.abs(upper.rotation.x + knee.rotation.x + ankle.rotation.x) < .001));
  } finally {
    kit.dispose();
  }
});
