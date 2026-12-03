import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from '../assets/petverse/vendor/three/three.module.min.js';
import { PETS } from '../assets/petverse/model.js';
import { animateCompanion, createModelKit, createPet } from '../assets/petverse/models.js';
import { strikeMotion } from '../assets/petverse/companion-strikes.js';
import { gaitFrame, gaitForSpecies, gaitOffset } from '../assets/petverse/remaster-rig.js';

test('gait profiles vary by species and advance while turning in place', () => {
  const fox = { gait: gaitForSpecies({ shape: 'fox' }), stride: .52 };
  const wolf = { gait: gaitForSpecies({ shape: 'wolf' }), stride: .52 };
  assert.notEqual(gaitOffset(fox, -1, -1, 0), gaitOffset(wolf, -1, -1, 0));
  const standing = { time: 0, activity: 0, pace: 0, travel: 0, dt: .016, turn: -2 };
  const initial = gaitFrame(fox, standing).clock;
  const turning = gaitFrame(fox, { ...standing, time: .016 });
  assert.ok(turning.clock > initial);
  assert.ok(turning.pivot < 0);
  const walking = { time: .10, activity: .36, pace: 1.8, travel: .15, dt: .1 };
  const walkStance = gaitFrame(fox, walking).stance;
  const running = gaitFrame(fox, { ...walking, time: .2, activity: 1, pace: 5, travel: .28, state: 'running' });
  assert.ok(running.run > 0 && running.run < 1, 'running transition is blended');
  assert.ok(running.stance < walkStance && running.reach > 1);
});

test('a sculpted fox plants its paw and follows the sampled terrain', () => {
  const kit = createModelKit();
  try {
    const fox = createPet(PETS.find(pet => pet.id === 'chromatic-nine-tailed-fox'), 'normal', kit);
    const { legs } = fox.userData.featuredRig;
    const pawPosition = (distance, ground) => {
      fox.position.z = distance;
      animateCompanion(fox, 0, { activity: .46, pace: 2.3, travel: distance, ground });
      return legs[0].foot.getWorldPosition(new THREE.Vector3());
    };
    const planted = pawPosition(.06);
    const next = pawPosition(.15);
    assert.ok(planted.distanceTo(next) < .008, 'the support foot remains planted as the model moves');
    const raised = pawPosition(.15, x => x < 0 ? .075 : 0);
    assert.ok(raised.y - next.y > .06, 'the support foot reaches the nearby raised terrain');
  } finally {
    kit.dispose();
  }
});

test('grounded dragons take off, fold their wings on landing and honor reduced motion', () => {
  const kit = createModelKit();
  try {
    for (const id of ['clover-dragon', 'clockwork-dragon']) {
      const dragon = createPet(PETS.find(species => species.id === id), 'normal', kit);
      const rig = dragon.userData.featuredRig;
      animateCompanion(dragon, 0, { activity: .36, pace: 1.8, travel: .03, dt: .016, state: 'walking' });
      assert.equal(rig.airAmount, 0);
      const wing = (rig.flightWings || rig.wings)[0].shoulder;
      const wingOnGround = Math.abs(wing.rotation.y);
      for (let frame = 1; frame <= 60; frame++) {
        animateCompanion(dragon, frame / 60, { activity: 1, pace: 5.6, travel: frame * .09, dt: 1 / 60, state: 'running' });
      }
      assert.ok(rig.airAmount > .92 && rig.body.position.y > .24, id + ' takes off');
      assert.ok(Math.abs(wing.rotation.y) < wingOnGround, id + ' opens its wings');
      for (let frame = 61; frame <= 120; frame++) {
        animateCompanion(dragon, frame / 60, { pace: 0, travel: 5.4, dt: 1 / 60, state: 'resting' });
      }
      assert.ok(rig.airAmount < .02 && rig.body.position.y < .02, id + ' returns to the ground');
      const still = { pace: 6, activity: 1, celebration: 1, greeting: 1, strikeAge: .1, dt: .016, reducedMotion: true };
      animateCompanion(dragon, 2.1, still);
      const rest = [rig.body.position.y, ...wing.rotation.toArray()];
      animateCompanion(dragon, 4.2, still);
      assert.deepEqual([rig.body.position.y, ...wing.rotation.toArray()], rest);
    }
  } finally {
    kit.dispose();
  }
});

test('recorded hit starts an attack reaction immediately and never extends the cooldown', () => {
  assert.equal(strikeMotion(-.001), 0);
  assert.ok(strikeMotion(0) > 0);
  assert.ok(strikeMotion(.12) > strikeMotion(.36));
  assert.equal(strikeMotion(.43), 0);
  assert.equal(strikeMotion(Infinity), 0);
});
