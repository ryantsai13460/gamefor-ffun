import assert from 'node:assert/strict';
import test from 'node:test';
import { Box3, Vector3 } from '../assets/petverse/vendor/three/three.module.min.js';
import { PETS } from '../assets/petverse/model.js';
import { animateCompanion, createModelKit, createPet, disposeModelInstances } from '../assets/petverse/models.js';

const ids = ['twigpup', 'mosswhisker', 'sundrop'];
const models = kit => ids.map(id => createPet(PETS.find(pet => pet.id === id), 'normal', kit));

test('starter quadrupeds use different anatomy with a three-joint chain and toes on each paw', () => {
  const kit = createModelKit();
  const pets = models(kit);
  try {
    const dimensions = new Set();
    for (const pet of pets) {
      const rig = pet.userData.featuredRig;
      assert.equal(rig.joints.length, 4);
      assert.equal(rig.ears.length, 2);
      assert.equal(pet.userData.eyes.length, 2);
      assert.ok(rig.head.isGroup && rig.tail.isGroup && rig.groundedGait);
      assert.ok(rig.joints.every(leg => leg.shin.parent === leg.joint && leg.foot.parent === leg.shin && leg.foot.children.length === 7));
      const bounds = new Box3().setFromObject(pet);
      dimensions.add(bounds.getSize(new Vector3()).toArray().map(value => value.toFixed(1)).join(','));
      assert.ok(bounds.min.y > -.015 && bounds.max.y > 1.25);
    }
    assert.equal(dimensions.size, 3);
    for (const key of ['twig-brow-and-snout', 'moss-leaf-ear', 'sundrop-level-horn']) {
      const geometry = kit.geometries[key];
      assert.ok(geometry.index.count > 250 && geometry.attributes.uv.count === geometry.attributes.position.count);
    }
  } finally {
    pets.forEach(disposeModelInstances);
    kit.dispose();
  }
});

test('distance-based quadruped gait plants its stance feet and raises the running swing', () => {
  const kit = createModelKit();
  try {
    for (const id of ids) {
      const maxLift = [];
      for (const pace of [2.5, 6]) {
        const pet = createPet(PETS.find(pet => pet.id === id), 'normal', kit);
        const { joints } = pet.userData.featuredRig;
        let prior;
        let highest = 0;
        let supportSamples = 0;
        let drift = 0;
        for (let frame = 0; frame < 144; frame++) {
          const travel = frame / 72 * pace;
          pet.position.z = travel;
          animateCompanion(pet, frame / 72, { pace, travel, dt: 1 / 72 });
          pet.updateMatrixWorld(true);
          const paws = joints.map(leg => leg.foot.getWorldPosition(new Vector3()));
          highest = Math.max(highest, ...paws.map(paw => paw.y));
          if (prior) for (const [index, paw] of paws.entries()) {
            if (paw.y > .073 || prior[index].y > .073) continue;
            supportSamples++;
            drift += Math.abs(paw.z - prior[index].z);
          }
          prior = paws;
        }
        assert.ok(supportSamples > 190, id + ' keeps feet on the floor');
        assert.ok(drift / supportSamples < .003, id + ' keeps the supporting paws still');
        maxLift.push(highest);
        disposeModelInstances(pet);
      }
      assert.ok(maxLift[1] > maxLift[0] + .06, id + ' has a larger running swing');
    }
  } finally {
    kit.dispose();
  }
});

test('land starters use separate confirmed-hit poses and reset completely for reduced motion', () => {
  const kit = createModelKit();
  const pets = models(kit);
  try {
    for (const pet of pets) animateCompanion(pet, 2, { pace: 0, working: true });
    for (const pet of pets) {
      const rig = pet.userData.featuredRig;
      assert.equal(rig.body.position.z, 0);
      animateCompanion(pet, 2.09, { pace: 0, strikeAge: .09, working: true });
      assert.ok(rig.body.position.z > .04);
    }
    assert.ok(pets[0].userData.featuredRig.body.position.y > .07, 'the fox launches its forequarters');
    const [, cat, bear] = pets.map(pet => pet.userData.featuredRig);
    const catPaws = cat.joints.filter(leg => leg.front).map(leg => leg.foot.getWorldPosition(new Vector3()).y);
    assert.ok(catPaws[1] - catPaws[0] > .10, 'the cat swipes with one paw');
    assert.ok(bear.head.rotation.x < -.35, 'the bear lowers its armored horn');
    for (const pet of pets) {
      animateCompanion(pet, 2.10, { pace: 6, strikeAge: .10, reducedMotion: true });
      const rig = pet.userData.featuredRig;
      assert.equal(rig.body.position.length(), 0);
      assert.ok(rig.joints.every(leg => leg.joint.rotation.x === 0 && leg.shin.rotation.x === 0));
    }
  } finally {
    pets.forEach(disposeModelInstances);
    kit.dispose();
  }
});
