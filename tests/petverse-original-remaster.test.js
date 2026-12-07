import assert from 'node:assert/strict';
import test from 'node:test';
import { GIANT_PETS } from '../assets/petverse/giant-pets.js';
import { PETS, VARIANTS } from '../assets/petverse/model.js';
import { FLAGSHIP_PETS } from '../assets/petverse/special-families.js';
import { animateCompanion, createModelKit, createPet, disposeModelInstances, petScale } from '../assets/petverse/models.js';

const original = PETS.filter(spec => !spec.family && !spec.seasonMonth && !spec.giantExclusive && !spec.wildlifeAtlas);

test('every original species uses an articulated build and a dedicated painted coat', () => {
  assert.equal(original.length, 522);
  assert.equal(PETS.length, 1184 + GIANT_PETS.length + FLAGSHIP_PETS.length);
  for (const species of FLAGSHIP_PETS) assert.ok(PETS.some(pet => pet.id === species.id));
  const kit = createModelKit();
  const coats = new Set();
  try {
    for (const species of original) {
      const pet = createPet(species, 'normal', kit);
      assert.ok(pet.userData.featuredRig?.body.isGroup, species.id);
      assert.ok(pet.userData.eyes?.length >= 2, species.id);
      const namedCoat = 'Petverse ' + species.id + ' ';
      let coat;
      pet.traverse(node => {
        if (node.material?.name.startsWith(namedCoat)) coat = node.material;
      });
      assert.ok(coat?.map.isDataTexture && coat.bumpMap.isDataTexture, species.id + ' uses its felt, skin, shell or plumage in the mesh');
      coats.add(coat.map);
      disposeModelInstances(pet);
    }
    assert.equal(coats.size, original.length);
  } finally {
    kit.dispose();
  }
});

test('natural textures and joints stay on all forms and support motion without strike particles', () => {
  const ids = ['clover-fox', 'thistle-dragon', 'clover-octopus', 'clover-beetle', 'clover-magpie'];
  const kit = createModelKit();
  try {
    for (const id of ids) {
      const species = original.find(spec => spec.id === id);
      const read = pet => {
        const transforms = [];
        pet.userData.featuredRig.body.traverse(node => {
          if (node.isGroup && node !== pet.userData.featuredRig.body) {
            const position = node.position.toArray();
            const rotation = node.rotation.toArray().slice(0, 3);
            transforms.push(...[...position, ...rotation].map(value => value === 0 ? 0 : value));
          }
        });
        return transforms;
      };
      let map;
      for (const { id: variant } of VARIANTS) {
        const pet = createPet(species, variant, kit);
        assert.equal(pet.scale.x, petScale(variant));
        pet.traverse(node => {
          if (!node.material?.name.startsWith('Petverse ' + species.id + ' ')) return;
          map ||= node.material.map;
          assert.equal(node.material.map, map);
        });
        animateCompanion(pet, 1, { reducedMotion: true });
        const still = read(pet);
        animateCompanion(pet, 1.35, { activity: .75, pace: 3, travel: .56 });
        assert.notDeepEqual(read(pet), still, id + '/' + variant);
        animateCompanion(pet, 2.1, { working: true, strikeAge: .16, attackEffects: false });
        assert.notDeepEqual(read(pet), still, id + '/' + variant);
        assert.equal(pet.userData.strikeEffect?.group.visible ?? false, false);
        animateCompanion(pet, 4.5, { activity: .7, pace: 4, travel: 4, reducedMotion: true });
        assert.deepEqual(read(pet), still, id + '/' + variant);
        disposeModelInstances(pet);
      }
    }
  } finally {
    kit.dispose();
  }
});
