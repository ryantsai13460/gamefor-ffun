import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from '../assets/petverse/vendor/three/three.module.min.js';
import { SPECIAL_PETS, SEASONAL_PETS } from '../assets/petverse/special-families.js';
import { animateCompanion, createModelKit, createPet, petScale } from '../assets/petverse/models.js';

const catalog = new Map([...SPECIAL_PETS, ...SEASONAL_PETS].map(spec => [spec.id, spec]));
const fixture = (kit, id, variant = 'normal') => createPet(catalog.get(id), variant, kit);

const gallery = [
  ['clockwork-dragon', 'Toothed rotating gear', 'Sculpted membrane rib'],
  ['chromatic-nine-tailed-fox', 'Tapered tail base', 'Tapered tail end'],
  ['galaxy-dragon', 'Constellation inset', 'Broken light orbit'],
  ['prismatic-kirin', 'Branched antler', 'Layered shaped mane ridge'],
  ['gingerbread-dragon', 'Waved icing hem', 'Glossy candy buttons'],
  ['colossal-snowman-guardian', 'Wrapped knitted scarf', 'Coal smile pebble'],
  ['candy-cane-serpent', 'Tail fluke', 'Spun sugar dorsal accents'],
  ['nebula-leviathan', 'Cambered steering fin', 'Overlapping articulated spine'],
  ['crystalwing-phoenix', 'Layered primary feather', 'Articulated feather train']
];

test('special families use distinct sculpted PBR anatomy and themed seasonal surfaces', () => {
  const kit = createModelKit();
  try {
    for (const [id, ...featureNames] of gallery) {
      const pet = fixture(kit, id);
      for (const feature of featureNames) assert.ok(pet.getObjectByName(feature), id + ' ' + feature);
      const coat = pet.userData.featuredRig.palette.shell;
      assert.equal(coat.isMeshPhysicalMaterial, true);
      assert.ok(coat.map.isDataTexture);
      assert.ok(coat.bumpMap.isDataTexture);
      const bounds = new THREE.Box3().setFromObject(pet);
      assert.ok(bounds.getSize(new THREE.Vector3()).length() > 1.5);
    }
    const fox = fixture(kit, 'chromatic-nine-tailed-fox');
    const foxRig = fox.userData.featuredRig;
    assert.equal(foxRig.tails.length, 9);
    assert.equal(new Set(foxRig.tails.map(({ root }) => root.rotation.y)).size, 9);
    assert.ok(foxRig.palette.shell.iridescence > .5);
    const galaxy = fixture(kit, 'galaxy-dragon');
    assert.ok(galaxy.userData.featuredRig.palette.shell.emissiveMap.isDataTexture);
    const candy = fixture(kit, 'candy-cane-serpent');
    assert.match(candy.userData.featuredRig.palette.shell.name, /peppermint/);
    const regularSnowman = fixture(kit, 'colossal-snowman-guardian').userData.featuredRig;
    const giantSnowman = fixture(kit, 'colossal-snowman-guardian', 'giant').userData.featuredRig;
    assert.deepEqual(regularSnowman.palette.hue, giantSnowman.palette.hue);
  } finally {
    kit.dispose();
  }
});

test('mechanical hinges and beam only strike during recorded attacks', () => {
  const kit = createModelKit();
  try {
    const pet = fixture(kit, 'clockwork-dragon');
    const { featuredRig: rig } = pet.userData;
    animateCompanion(pet, 1.06, { activity: .7, working: true });
    const workingJaw = rig.heads[0].jaw.rotation.x;
    const gearAngle = rig.gears[0].rotation.z;
    assert.equal(workingJaw, 0);
    assert.equal(pet.userData.strikeEffect, undefined);
    animateCompanion(pet, 1.19, { activity: .7, working: true, strikeAge: .16, strikeDistance: 2.7 });
    assert.ok(rig.heads[0].jaw.rotation.x > 0);
    assert.notEqual(rig.gears[0].rotation.z, gearAngle);
    assert.notEqual(rig.wings[0].shoulder.rotation.z, -rig.wings[0].wrist.rotation.z);
    assert.ok(pet.userData.strikeEffect.lance.visible);
    assert.ok(pet.userData.strikeEffect.lance.scale.y > 1);
    assert.equal(pet.userData.strikeEffect.group.visible, true);
    animateCompanion(pet, 2.0, { activity: .7, working: true, strikeAge: .16, reducedMotion: true });
    assert.equal(rig.heads[0].jaw.rotation.x, 0);
    assert.equal(rig.gears[0].rotation.z, 0);
    assert.equal(pet.userData.strikeEffect.group.visible, false);
  } finally {
    kit.dispose();
  }
});

test('Chrome and combined forms preserve species silhouettes and apply material and size independently', () => {
  const kit = createModelKit();
  try {
    const ordinary = fixture(kit, 'astral-moon-dragon');
    const chrome = fixture(kit, 'astral-moon-dragon', 'shiny-chrome');
    const giant = fixture(kit, 'astral-moon-dragon', 'giant-titanium');
    const coat = chrome.userData.featuredRig.palette.shell;
    assert.equal(chrome.scale.x, petScale('shiny-chrome'));
    assert.notEqual(ordinary.userData.featuredRig.palette.shell.roughness, coat.roughness);
    assert.ok(coat.envMap.isDataTexture);
    assert.ok(coat.metalness > .9);
    assert.ok(coat.emissiveMap.isDataTexture);
    assert.equal(giant.userData.featuredRig.heads.length, ordinary.userData.featuredRig.heads.length);
    assert.ok(giant.scale.x > petScale('titanium'));
    assert.ok(giant.getObjectByName('Giant resonance spike'));
  } finally {
    kit.dispose();
  }
});
