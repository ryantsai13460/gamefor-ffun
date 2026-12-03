import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from '../assets/petverse/vendor/three/three.module.min.js';
import { armoryItem } from '../assets/petverse/armory.js';
import { PETS } from '../assets/petverse/model.js';
import { animateCompanion, createModelKit, createPet, disposeModelInstances, setPetGear } from '../assets/petverse/models.js';

const species = id => PETS.find(entry => entry.id === id);

function mountsFor(pet, item) {
  const matches = [];
  pet.traverse(node => {
    if (node.userData.petGear && (!item || node.name === item.name)) matches.push(node);
  });
  return matches;
}

function coatFor(pet, id) {
  let material;
  pet.traverse(node => {
    if (node.material?.name.startsWith('Petverse ' + id + ' ')) material = node.material;
  });
  return material;
}

test('Chrome uses its own dynamic-range reflection map and optional sparkle', () => {
  const kit = createModelKit();
  const id = 'thistle-dragon';
  try {
    const pet = createPet(species(id), 'chrome', kit);
    const metal = createPet(species(id), 'metallic', kit);
    const chrome = coatFor(pet, id);
    const metallic = coatFor(metal, id);
    assert.equal(chrome.envMap.type, THREE.HalfFloatType);
    assert.notEqual(chrome.envMap, metallic.envMap);
    assert.ok(chrome.roughness < metallic.roughness * .4);
    assert.equal(chrome.map, metallic.map);
    assert.notEqual(chrome.bumpMap, metallic.bumpMap);
    const pixels = chrome.envMap.image.data;
    let peak = 0;
    let low = 1;
    for (let index = 0; index < pixels.length; index += 4) {
      const light = THREE.DataUtils.fromHalfFloat(pixels[index]);
      peak = Math.max(peak, light);
      low = Math.min(low, light);
    }
    assert.ok(peak > 4 && low < .10);
    const highlightTime = (2 * Math.PI - pet.userData.facePhase) / 1.18;
    animateCompanion(pet, highlightTime);
    assert.equal(pet.userData.chromeSparkle, undefined);
    animateCompanion(pet, highlightTime, { chromeSparkles: true });
    assert.equal(pet.userData.chromeSparkle.visible, true);
    animateCompanion(pet, highlightTime, { chromeSparkles: true, reducedMotion: true });
    assert.equal(pet.userData.chromeSparkle.visible, false);
  } finally {
    kit.dispose();
  }
});

test('wearable armor follows animated head, wings, and tail while statistical equipment stays hidden', () => {
  const kit = createModelKit();
  const crown = armoryItem('titanium-crown');
  const wings = armoryItem('titanium-infinity-wings');
  const tail = armoryItem('titanium-mechanical-tail');
  const core = armoryItem('titanium-energy-core');
  const greaves = armoryItem('titanium-thruster-greaves');
  const drive = armoryItem('titanium-drive');
  const pet = createPet(species('thistle-dragon'), 'titanium', kit, [crown, wings, tail, core, greaves, drive]);
  try {
    const rig = pet.userData.featuredRig;
    assert.equal(mountsFor(pet, crown)[0].parent, rig.head);
    assert.deepEqual(mountsFor(pet, wings).map(node => node.parent), rig.flightWings.map(row => row.shoulder));
    assert.ok(mountsFor(pet, tail).length > 1);
    assert.equal(mountsFor(pet, core)[0].parent, rig.body);
    assert.equal(mountsFor(pet, greaves).length, 4);
    assert.equal(mountsFor(pet, drive).length, 0);

    const moving = [...mountsFor(pet, wings), ...mountsFor(pet, tail)];
    const before = moving.map(node => node.getWorldPosition(new THREE.Vector3()).toArray());
    const gimbal = pet.getObjectByName('Rotating core gimbal');
    animateCompanion(pet, 1.7, { working: true, strikeAge: .21, activity: .8, pace: 5 });
    assert.notDeepEqual(moving.map(node => node.getWorldPosition(new THREE.Vector3()).toArray()), before);
    assert.notEqual(gimbal.rotation.z, 0);
    animateCompanion(pet, 1.7, { reducedMotion: true });
    assert.equal(gimbal.rotation.z, 0);

    setPetGear(pet, [core, drive]);
    assert.equal(mountsFor(pet).length, 1);
    setPetGear(pet);
    assert.equal(mountsFor(pet).length, 0);
  } finally {
    disposeModelInstances(pet);
    kit.dispose();
  }
});

test('armor locates distinctive small heads, horned multi-heads, and skinned tails', () => {
  const kit = createModelKit();
  const crown = armoryItem('chrome-crown');
  const tail = armoryItem('titanium-mechanical-tail');
  const antlers = armoryItem('frost-reindeer-decorations');
  try {
    for (const id of ['lullaby-moth', 'basalt-hydra']) {
      const pet = createPet(species(id), 'normal', kit, [crown]);
      assert.equal(mountsFor(pet, crown).length, 1, id);
      disposeModelInstances(pet);
    }
    for (const id of ['puddlepop', 'coalfrill', 'clover-gecko', 'jadecoil', 'silt-skitter', 'aurora-skein']) {
      const pet = createPet(species(id), 'normal', kit, [tail]);
      assert.ok(mountsFor(pet, tail).length >= 2, id);
      assert.ok(mountsFor(pet, tail).every(node => node.position.toArray().every(Number.isFinite)), id);
      disposeModelInstances(pet);
    }
    const reindeer = createPet(species('frost-reindeer'), 'normal', kit, [antlers]);
    assert.equal(mountsFor(reindeer, antlers).length, 2);
    assert.ok(mountsFor(reindeer, antlers).every(node => node.parent.name === 'Branched antler'));
    disposeModelInstances(reindeer);
  } finally {
    kit.dispose();
  }
});
