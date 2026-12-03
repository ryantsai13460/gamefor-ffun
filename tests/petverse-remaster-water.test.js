import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from '../assets/petverse/vendor/three/three.module.min.js';
import { PETS } from '../assets/petverse/model.js';
import { animateCompanion, createModelKit, createPet, disposeModelInstances } from '../assets/petverse/models.js';

const byId = new Map(PETS.map(pet => [pet.id, pet]));

function sampleVertex(part, index) {
  return part.getVertexPosition(index, new THREE.Vector3()).toArray();
}

test('the manta, octopus and seahorse deform real weighted swim meshes in game poses', () => {
  const kit = createModelKit();
  for (const [id, name] of [['mirrorwake', 'Crescent flight fin with flexing outer lobes'],
    ['clover-octopus', 'Flexible curled octopus arm'], ['glassfin', 'Curved seahorse and coiling tail']]) {
    const pet = createPet(byId.get(id), 'normal', kit);
    const flex = pet.getObjectByName(name);
    assert.equal(pet.userData.remastered, true);
    assert.ok(flex?.isSkinnedMesh, id);
    assert.ok(flex.skeleton.bones.length > 2);
    const positions = flex.geometry.getAttribute('position');
    const weights = flex.geometry.getAttribute('skinWeight');
    assert.equal(weights.count, positions.count);
    const at = Array.from({ length: Math.floor(positions.count * .16) }, (_, index) =>
      Math.floor(positions.count * .7) + index).find(index =>
      weights.getX(index) > .1 && weights.getY(index) > .1);
    assert.notEqual(at, undefined, 'joint influence blends instead of splitting geometry');
    animateCompanion(pet, .8, { reducedMotion: true });
    pet.updateMatrixWorld(true);
    const neutral = sampleVertex(flex, at);
    animateCompanion(pet, 1.42, { activity: .8, travel: 2.32, strikeAge: .21 });
    pet.updateMatrixWorld(true);
    const working = sampleVertex(flex, at);
    assert.ok(working.every(Number.isFinite));
    assert.ok(new THREE.Vector3(...neutral).distanceTo(new THREE.Vector3(...working)) > .005, id);
    animateCompanion(pet, 2.2, { reducedMotion: true, strikeAge: .2 });
    pet.updateMatrixWorld(true);
    assert.deepEqual(sampleVertex(flex, at), neutral, 'reduced-motion returns to the neutral deformation');
    disposeModelInstances(pet);
  }
  kit.dispose();
});

test('the coastal crab closes its moving claw while keeping the same anatomy in Normal and Chrome', () => {
  const kit = createModelKit();
  for (const form of ['normal', 'chrome']) {
    const pet = createPet(byId.get('tidecup'), form, kit);
    assert.equal(pet.userData.remastered, true);
    const pincer = pet.getObjectByName('Hinged pincer finger');
    assert.ok(pincer?.getObjectByName('Moving inner pincer blade')?.isMesh);
    const quiet = pincer.rotation.y;
    animateCompanion(pet, 1.2, { working: true, strikeAge: .2 });
    assert.ok(Math.abs(pincer.rotation.y - quiet) > .15);
    disposeModelInstances(pet);
  }
  kit.dispose();
});
