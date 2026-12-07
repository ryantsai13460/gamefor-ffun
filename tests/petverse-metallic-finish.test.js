import assert from 'node:assert/strict';
import test from 'node:test';
import { BESTIARY_PETS } from '../assets/petverse/bestiary.js';
import { SPECIAL_PETS } from '../assets/petverse/special-families.js';
import { animateCompanion, createModelKit, createPet } from '../assets/petverse/models.js';

const tundraDragon = BESTIARY_PETS.find(pet => pet.id === 'thistle-dragon');
const meadowFox = BESTIARY_PETS.find(pet => pet.id === 'clover-fox');
const clockwork = SPECIAL_PETS.find(pet => pet.id === 'clockwork-dragon');
const variants = ['metallic', 'chrome', 'gold', 'diamond', 'obsidian', 'titanium', 'chromatic'];

function modelCoat(pet) {
  let coat;
  pet.traverse(node => {
    if (node.material?.name.startsWith('Petverse ')) coat = node.material;
  });
  return coat;
}

test('seven rare surface forms have separate material channels and retain the species paint map', () => {
  const kit = createModelKit();
  try {
    const forms = new Map(variants.map(variant => [variant, modelCoat(createPet(tundraDragon, variant, kit))]));
    const normal = modelCoat(createPet(tundraDragon, 'normal', kit));
    const [metallic, chrome, gold, diamond, obsidian, titanium, chromatic] = [...forms.values()];
    assert.equal(new Set([...forms.values()].map(material => material.roughnessMap)).size, variants.length);
    for (const material of forms.values()) {
      assert.equal(material.map, normal.map);
      assert.equal(material.bumpMap, material.roughnessMap);
      assert.equal(material.bumpMap.isDataTexture, true);
    }
    assert.ok(chrome.metalness > metallic.metalness);
    assert.ok(chrome.roughness < metallic.roughness / 3);
    assert.notEqual(chrome.envMap, metallic.envMap);
    assert.ok(gold.anisotropy > 0);
    assert.ok(diamond.iridescence > obsidian.iridescence);
    assert.ok(diamond.transparent && !obsidian.transparent);
    assert.ok(obsidian.color.getHexString() !== titanium.color.getHexString());
    assert.ok(obsidian.emissiveMap !== titanium.emissiveMap);
    assert.ok(titanium.anisotropy > gold.anisotropy);
    assert.ok(titanium.iridescence < chromatic.iridescence);
    assert.ok(chromatic.iridescenceThicknessMap.isDataTexture);
    assert.ok(!chromatic.transparent);
    assert.equal(modelCoat(createPet(tundraDragon, 'titanium', kit)), titanium);
    assert.notEqual(modelCoat(createPet(meadowFox, 'titanium', kit)).bumpMap, titanium.bumpMap);
    const giant = modelCoat(createPet(tundraDragon, 'giant-titanium', kit));
    assert.equal(giant.bumpMap, titanium.bumpMap);
    const stars = createPet(clockwork, 'titanium', kit).userData.featuredRig.palette.shell;
    assert.ok(stars.emissiveMap.isDataTexture);
    assert.equal(stars.anisotropy, titanium.anisotropy);
  } finally {
    kit.dispose();
  }
});

test('the finish seal moves per companion and holds still in reduced motion', () => {
  const kit = createModelKit();
  try {
    const pet = createPet(tundraDragon, 'titanium', kit);
    const other = createPet(tundraDragon, 'titanium', kit);
    const obsidian = createPet(tundraDragon, 'obsidian', kit);
    const chromatic = createPet(tundraDragon, 'chromatic', kit);
    const seal = pet.userData.aura;
    const untouched = other.userData.aura;
    assert.equal(seal.geometry, untouched.geometry);
    assert.equal(seal.material, untouched.material);
    assert.notEqual(seal.geometry, obsidian.userData.aura.geometry);
    assert.notEqual(seal.geometry, chromatic.userData.aura.geometry);
    const spectrum = chromatic.userData.aura.geometry.getAttribute('color');
    assert.notEqual(spectrum.getX(0), spectrum.getY(0));
    assert.equal(seal.material.opacity, .70);
    const initialAngle = untouched.rotation.z;
    const initialScale = untouched.scale.x;
    animateCompanion(pet, 1.4, { activity: 1, strikeAge: .3, attackEffects: false });
    assert.notEqual(seal.rotation.z, initialAngle);
    assert.ok(seal.scale.x > initialScale);
    assert.equal(untouched.rotation.z, initialAngle);
    assert.equal(untouched.scale.x, initialScale);
    animateCompanion(pet, 1.4, { activity: 1, strikeAge: .3, reducedMotion: true });
    assert.equal(seal.rotation.z, initialAngle);
    assert.equal(seal.scale.x, initialScale);
    assert.equal(createPet(tundraDragon, 'normal', kit).userData.aura, undefined);
  } finally {
    kit.dispose();
  }
});
