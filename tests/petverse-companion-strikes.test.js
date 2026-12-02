import assert from 'node:assert/strict';
import test from 'node:test';
import { PETS } from '../assets/petverse/model.js';
import { animateCompanion, companionStrikePose, createModelKit, createPet, petScale } from '../assets/petverse/models.js';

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
