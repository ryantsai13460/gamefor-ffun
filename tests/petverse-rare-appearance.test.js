import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from '../assets/petverse/vendor/three/three.module.min.js';
import { BESTIARY_PETS } from '../assets/petverse/bestiary.js';
import { petForm } from '../assets/petverse/pet-forms.js';
import { animateCompanion, createModelKit, createPet, disposeModelInstances } from '../assets/petverse/models.js';

const dragon = BESTIARY_PETS.find(pet => pet.id === 'thistle-dragon');
const fox = BESTIARY_PETS.find(pet => pet.id === 'clover-fox');
const appearance = pet => pet.getObjectByName('Rare companion glow and moving glints');
const high = { shine: true, metalGlints: true, intensity: 1, particles: 'high' };
const daylight = { sky: '#78adcf', horizon: '#dceecb', fog: '#c4dfc4', sunlight: '#ffedb9' };
const moonlight = { sky: '#35274f', horizon: '#7085ce', fog: '#27345e', sunlight: '#c4d8ff' };

test('polished anatomy revises visible wings, horns, and tails while preserving eyes and normal pets', () => {
  const kit = createModelKit();
  const normal = createPet(dragon, 'normal', kit);
  const normalWing = normal.getObjectByName('Scalloped batwing membrane').material;
  try {
    for (const variant of ['metallic', 'chrome', 'gold', 'diamond', 'obsidian', 'titanium', 'chromatic']) {
      const pet = createPet(dragon, variant, kit);
      for (const name of ['Scalloped batwing membrane', 'Curved brow horn', 'Habitat-shaped tail vane', 'Tapered mandible and chin']) {
        const surface = pet.getObjectByName(name).material;
        assert.equal(surface.envMap.type, THREE.HalfFloatType, variant + ' ' + name);
        assert.ok(surface.roughness <= .27, variant + ' ' + name);
        assert.ok(surface.metalness >= .52, variant + ' ' + name);
      }
      assert.ok(pet.getObjectByName('Dark pupil').material === normal.getObjectByName('Dark pupil').material);
      assert.equal(normalWing.envMap, null);
      disposeModelInstances(pet);
    }
    const shiny = createPet(fox, 'shiny', kit);
    const coat = shiny.getObjectByName('Contoured cranium').material;
    assert.ok(coat.iridescence > .35 && coat.clearcoat > .60);
  } finally {
    kit.dispose();
  }
});

test('the sky and terrain palette replaces the filtered reflection on existing bodies without changing skin color', () => {
  const kit = createModelKit();
  try {
    kit.setMetalLighting(daylight);
    const chrome = createPet(dragon, 'chrome', kit);
    const coat = chrome.getObjectByName('Sculpted dragon ribs and haunches').material;
    const wing = chrome.getObjectByName('Scalloped batwing membrane').material;
    const firstTexture = coat.envMap;
    const unchangedColor = coat.color.getHex();
    let firstDisposed = 0;
    firstTexture.addEventListener('dispose', () => firstDisposed++);
    assert.ok(wing.envMap === firstTexture);

    kit.setMetalLighting({ ...daylight });
    assert.equal(firstDisposed, 0);
    assert.ok(coat.envMap === firstTexture);
    kit.setMetalLighting(moonlight);
    assert.equal(firstDisposed, 1);
    assert.notEqual(coat.envMap, firstTexture);
    assert.ok(wing.envMap === coat.envMap);
    assert.equal(coat.color.getHex(), unchangedColor);
    assert.notDeepEqual(coat.envMap.image.data.subarray(16000, 16080), firstTexture.image.data.subarray(16000, 16080));
    assert.ok(createPet(dragon, 'chrome', kit).getObjectByName('Scalloped batwing membrane').material.envMap === coat.envMap);
    const moonTexture = coat.envMap;
    kit.setMetalReflections(false);
    assert.equal(wing.envMap, null);
    assert.equal(coat.envMap, null);
    assert.equal(createPet(dragon, 'chrome', kit).getObjectByName('Scalloped batwing membrane').material.envMap, null);
    kit.setMetalReflections(true);
    assert.ok(wing.envMap && wing.envMap === coat.envMap && wing.envMap !== moonTexture);
    assert.deepEqual(wing.envMap.image.data, moonTexture.image.data);
  } finally {
    kit.dispose();
  }
});

test('shiny motes move, respond to a strike, and respect color-independent graphics controls', () => {
  const kit = createModelKit();
  const pet = createPet(fox, 'shiny', kit);
  try {
    animateCompanion(pet, 1);
    assert.equal(appearance(pet), undefined);
    animateCompanion(pet, 1, { appearanceEffects: high, attackEffects: false });
    const points = appearance(pet);
    let disposed = 0;
    points.geometry.addEventListener('dispose', () => disposed++);
    const position = points.geometry.getAttribute('position');
    const alpha = points.geometry.getAttribute('alpha');
    const size = points.geometry.getAttribute('size');
    const initial = position.array.slice();
    assert.equal(points.geometry.drawRange.count, 18);
    animateCompanion(pet, 2, { appearanceEffects: high, activity: .77, attackEffects: false });
    assert.notDeepEqual(position.array, initial);
    const traveling = position.array.slice();
    animateCompanion(pet, 2, { appearanceEffects: high, activity: .77, strikeAge: .41, attackEffects: false });
    assert.notDeepEqual(position.array, traveling);
    animateCompanion(pet, 2, { appearanceEffects: high, activity: .77, celebration: .8, attackEffects: false });
    assert.notDeepEqual(position.array, traveling);
    assert.ok(alpha.array.every(value => value >= 0 && value <= .85));
    assert.ok(size.array.every(value => Number.isFinite(value) && value >= 0));

    const reduced = { appearanceEffects: high, reducedMotion: true, attackEffects: false };
    animateCompanion(pet, 3, { ...reduced, activity: .83, strikeAge: .41 });
    const still = position.array.slice();
    assert.equal(points.geometry.drawRange.count, 4);
    animateCompanion(pet, 20, reduced);
    assert.deepEqual(position.array, still);

    for (const effects of [{ ...high, intensity: 0 }, { ...high, particles: 'off' }, { ...high, shine: false }]) {
      animateCompanion(pet, 19, { appearanceEffects: effects });
      assert.equal(points.visible, false);
    }
    animateCompanion(pet, 20, { appearanceEffects: { ...high, particles: 'low' }, attackEffects: false });
    assert.equal(points.visible, true);
    assert.equal(points.geometry.drawRange.count, 8);
    disposeModelInstances(pet);
    assert.equal(disposed, 1);
  } finally {
    kit.dispose();
  }
});

test('metallic glints use one bounded draw and do not switch on shiny effects', () => {
  const kit = createModelKit();
  try {
    const chrome = createPet(dragon, 'chrome', kit);
    animateCompanion(chrome, 3, { appearanceEffects: { ...high, metalGlints: false }, attackEffects: false });
    assert.equal(appearance(chrome), undefined);
    animateCompanion(chrome, 3, { appearanceEffects: high, attackEffects: false });
    assert.equal(appearance(chrome).geometry.drawRange.count, 5);
    const shinyChrome = createPet(dragon, 'shiny-chrome', kit);
    animateCompanion(shinyChrome, 5, { appearanceEffects: high, attackEffects: false });
      assert.equal(appearance(shinyChrome).geometry.drawRange.count, 29);
    assert.ok(appearance(shinyChrome).material === appearance(chrome).material);
    for (const variant of ['shiny-giant', 'giant-shiny']) {
      if (petForm(variant).size !== 'giant' || !petForm(variant).shiny) continue;
      const giant = createPet(dragon, variant, kit);
      animateCompanion(giant, 3, { appearanceEffects: high, attackEffects: false });
      assert.equal(appearance(giant).geometry.drawRange.count, 30);
      assert.ok(giant.scale.x > 1);
    }
  } finally {
    kit.dispose();
  }
});

test('Titanium and Giant Titanium have bright alloys and controllable material emission', () => {
  const kit = createModelKit();
  const low = createModelKit();
  try {
    const coat = pet => pet.getObjectByName('Sculpted dragon ribs and haunches').material;
    const standard = coat(createPet(dragon, 'metallic', kit));
    const titanium = createPet(dragon, 'titanium', kit);
    const shell = coat(titanium);
    const plates = titanium.getObjectByName('Scalloped batwing membrane').material;
    const giant = coat(createPet(dragon, 'giant-titanium', kit));
    const brightness = material => material.color.r + material.color.g + material.color.b;
    assert.ok(brightness(shell) > brightness(standard) * 1.40);
    assert.equal(brightness(shell), brightness(giant));
    assert.ok(plates.emissiveIntensity > 0 && plates.emissiveIntensity < .1 && shell.emissiveIntensity > 1);
    assert.ok(giant.emissiveMap === shell.emissiveMap);

    const color = shell.color.getHex();
    const full = shell.emissiveIntensity;
    createPet(dragon, 'titanium', kit);
    assert.equal(shell.color.getHex(), color);
    kit.setRareGlow(.30);
    assert.equal(shell.emissiveIntensity, full * .30);
    assert.equal(giant.emissiveIntensity, full * .30);
    kit.setRareGlow(0);
    assert.equal(shell.emissiveIntensity, 0);
    assert.equal(plates.emissiveIntensity, 0);
    assert.equal(shell.color.getHex(), color);
    assert.ok(plates.envMap.isDataTexture);
    kit.setRareGlow(1);
    assert.equal(shell.emissiveIntensity, full);

    low.setRareGlow(0);
    assert.equal(coat(createPet(dragon, 'titanium', low)).emissiveIntensity, 0);
    assert.equal(shell.emissiveIntensity, full);
  } finally {
    kit.dispose();
    low.dispose();
  }
});

test('legacy Metallic and Titanium add a soft halo and drifting glints with the metallic toggle', () => {
  const kit = createModelKit();
  try {
    const shiny = createPet(dragon, 'shiny', kit);
    animateCompanion(shiny, 2, { appearanceEffects: high });
    const shinyPoints = appearance(shiny).geometry;
    const shinyGlow = shinyPoints.getAttribute('alpha').getX(shinyPoints.drawRange.count - 1);
    for (const variant of ['metallic', 'titanium', 'giant-titanium', 'chromatic', 'giant-chromatic']) {
      const pet = createPet(dragon, variant, kit);
      animateCompanion(pet, 2, { appearanceEffects: { ...high, shine: false } });
      const points = appearance(pet);
      const count = petForm(variant).size === 'giant' ? 24 : 18;
      assert.equal(points.geometry.drawRange.count, count + 5);
      const core = points.geometry.getAttribute('alpha').getX(count - 1);
      assert.ok(core > shinyGlow && core < .25);
      const activeHalos = () => points.geometry.getAttribute('glitter').array
        .slice(0, points.geometry.drawRange.count).filter(kind => kind < 0).length;
      assert.equal(activeHalos(), variant === 'metallic' ? 1 : 4);
      const prior = points.geometry.getAttribute('position').getX(1);
      animateCompanion(pet, 4, { appearanceEffects: high });
      assert.notEqual(points.geometry.getAttribute('position').getX(1), prior);
      animateCompanion(pet, 4, { appearanceEffects: high, reducedMotion: true });
      const still = points.geometry.getAttribute('position').getX(1);
      assert.equal(activeHalos(), 1);
      animateCompanion(pet, 7, { appearanceEffects: high, reducedMotion: true });
      assert.equal(points.geometry.getAttribute('position').getX(1), still);
      animateCompanion(pet, 7, { appearanceEffects: { ...high, metalGlints: false } });
      assert.equal(points.visible, false);
      disposeModelInstances(pet);
    }
  } finally {
    kit.dispose();
  }
});

test('Titanium and Chromatic keep separate lights, colors and markings and pause when motion is reduced', () => {
  const kit = createModelKit();
  const independent = createModelKit();
  try {
    const normal = createPet(dragon, 'normal', kit);
    const polished = createPet(dragon, 'titanium', kit);
    const chromatic = createPet(dragon, 'chromatic', kit);
    const giant = createPet(dragon, 'giant-chromatic', kit);
    const body = pet => pet.getObjectByName('Sculpted dragon ribs and haunches').material;
    const compile = material => {
      const shader = { uniforms: {}, vertexShader: THREE.ShaderLib.physical.vertexShader,
        fragmentShader: THREE.ShaderLib.physical.fragmentShader };
      material.onBeforeCompile(shader);
      return shader;
    };
    const titaniumShader = compile(body(polished));
    const chromaticShader = compile(body(chromatic));
    const otherShader = compile(body(createPet(dragon, 'chromatic', independent)));
    assert.notEqual(body(polished).customProgramCacheKey(), body(chromatic).customProgramCacheKey());
    assert.match(chromaticShader.fragmentShader, /pvSpectrum/);
    assert.doesNotMatch(titaniumShader.fragmentShader, /pvSpectrum/);
    assert.notEqual(body(polished).color.getHex(), body(chromatic).color.getHex());
    assert.ok(body(chromatic).iridescence > body(polished).iridescence);
    assert.equal(body(chromatic).map, body(normal).map);
    assert.equal(body(chromatic).bumpMap, body(giant).bumpMap);
    assert.ok(giant.scale.x > chromatic.scale.x);
    assert.equal(chromatic.getObjectByName('Dark pupil').material, normal.getObjectByName('Dark pupil').material);
    assert.notEqual(chromaticShader.uniforms.pvFinishTime, otherShader.uniforms.pvFinishTime);
    assert.equal(chromaticShader.uniforms.pvFinishStrength.value, 1);
    kit.setRareGlow(.2);
    assert.equal(chromaticShader.uniforms.pvFinishStrength.value, .2);
    animateCompanion(chromatic, 3, { appearanceEffects: high });
    const colors = appearance(chromatic).geometry.getAttribute('tint').array.slice();
    animateCompanion(chromatic, 5, { appearanceEffects: high });
    assert.notDeepEqual(appearance(chromatic).geometry.getAttribute('tint').array, colors);
    assert.equal(chromaticShader.uniforms.pvFinishTime.value, 5);
    animateCompanion(chromatic, 7, { appearanceEffects: high, reducedMotion: true });
    assert.equal(chromaticShader.uniforms.pvFinishTime.value, 0);
    assert.equal(otherShader.uniforms.pvFinishStrength.value, 1);
  } finally {
    kit.dispose();
    independent.dispose();
  }
});
