import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from '../assets/petverse/vendor/three/three.module.min.js';
import { PETS } from '../assets/petverse/model.js';
import { createModelKit } from '../assets/petverse/models.js';
import { animateGroundCreature, groundModels } from '../assets/petverse/remaster-ground.js';
import { animateRemasterRig, createRemasterRig, joint } from '../assets/petverse/remaster-rig.js';

test('distance-driven stance keeps a planted foot in the same world position', () => {
  const host = new THREE.Group();
  const rig = createRemasterRig(host, { id: 'test-pet' }, { stride: .44 });
  const hip = joint(rig.body, 'Hip', 0, .47, 0);
  const knee = joint(hip, 'Knee', 0, -.25, 0);
  const foot = joint(knee, 'Foot', 0, -.25, 0);
  rig.paws.push({ hip, knee, foot, side: 1, end: 1, offset: 0, stride: .44, neutralY: -.44,
    upperLength: .25, lowerLength: .25 });
  function positionAt(travel) {
    host.position.z = travel;
    animateRemasterRig(rig, 0, 0, { activity: 1, travel });
    return foot.getWorldPosition(new THREE.Vector3());
  }
  const beginning = positionAt(.08);
  const end = positionAt(.18);
  assert.ok(Math.abs(end.z - beginning.z) < 1e-12);
  assert.ok(end.distanceTo(beginning) < .002, 'torso sway keeps the paw within 2 mm of its support point');
});

test('armadillo armor and insect appendages change pose and stay fixed in reduced motion', () => {
  const kit = createModelKit();
  try {
    const tokens = [
      ['clinkhide', 'Flexible shell girdle'], ['clover-beetle', 'Protective wing case hinge'],
      ['pocket-pollen', 'High-speed bee wing hinge'], ['orchidsnap', 'Mantis raptorial shoulder'],
      ['sunshield', 'Protective wing case hinge']
    ];
    for (const [id, name] of tokens) {
      const spec = PETS.find(pet => pet.id === id);
      const hue = new THREE.Color(spec.color);
      const node = new THREE.Group();
      const rig = groundModels[spec.shape](kit, node, { hue, accent: spec.accent, shell: kit.paint(hue) }, spec);
      const hinge = node.getObjectByName(name);
      assert.ok(hinge, id + ' has visible animated anatomy');
      assert.equal(rig.eyes.length, 2);
      const pose = hinge.rotation.toArray();
      animateGroundCreature(rig, .87, 1.13, { activity: .8, travel: .81, strikeAge: .2, greeting: 1 });
      assert.notDeepEqual(hinge.rotation.toArray(), pose);
      animateGroundCreature(rig, .1, 0, { reducedMotion: true, greeting: 1, strikeAge: .15 });
      const calm = hinge.rotation.toArray();
      animateGroundCreature(rig, 7.3, 0, { reducedMotion: true, greeting: 1, strikeAge: .15 });
      assert.deepEqual(hinge.rotation.toArray(), calm);
    }
  } finally {
    kit.dispose();
  }
});
