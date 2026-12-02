import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from '../assets/petverse/vendor/three/three.module.min.js';
import { animateSkyCreature, skyModels } from '../assets/petverse/mythic-sky-models.js';
import { createModelKit } from '../assets/petverse/models.js';

const collections = {
  embercoil: ['#562e63', 'Scaled dragon body', 'Scalloped wing membrane', 'Hinged lower jaw'],
  'vermilion-plume': ['#a34c4e', 'Feline griffin torso', 'griffin-wing-primaries', 'Eagle head'],
  'aurora-skein': ['#646db8', 'Continuous weighted wyrm spine', 'Streamlined aurora ribbon', 'Forked tail fin'],
  'daystar-phoenix': ['#bd4c43', 'Phoenix breast and haunches', 'phoenix-train', 'Swept-back phoenix crest']
};

function creature(kit, id, metallic = false) {
  const group = new THREE.Group();
  const [color] = collections[id];
  const hue = new THREE.Color(color);
  const shell = metallic ? kit.steel(color) : kit.paint(color, 0, .05, 'soft');
  const accent = metallic ? kit.steel('#bce4e8') : '#ffe6ae';
  const rig = skyModels[id](kit, group, { hue, shell, accent });
  return { rig, group };
}

test('four sky companions have distinct anatomy, valid pigment geometry, and bounded metallic variants', () => {
  const kit = createModelKit();
  try {
    for (const id of Object.keys(collections)) {
      const standard = creature(kit, id);
      const metallic = creature(kit, id, true);
      const [, ...features] = collections[id];
      for (const feature of features) {
        assert.ok(standard.group.getObjectByName(feature), id + ' ' + feature);
        assert.ok(metallic.group.getObjectByName(feature), id + ' metallic ' + feature);
      }
      const bounds = new THREE.Box3().setFromObject(standard.group);
      assert.ok(bounds.min.y > -.02 && bounds.max.y < 2.4, id);
      assert.ok(bounds.getSize(new THREE.Vector3()).z > 2.3, id);
      assert.deepEqual(bounds, new THREE.Box3().setFromObject(metallic.group), id + ' retains its silhouette');
      assert.equal(standard.group.userData.eyes.length, 2);
      let painted = 0;
      let triangles = 0;
      standard.group.traverse(object => {
        if (!object.isMesh || !object.visible) return;
        const { geometry } = object;
        triangles += (geometry.index?.count || geometry.attributes.position.count) / 3;
        if (!geometry.attributes.color) return;
        assert.equal(geometry.attributes.color.count, geometry.attributes.position.count);
        assert.equal(geometry.attributes.uv.count, geometry.attributes.position.count);
        assert.ok(geometry.attributes.position.array.every(Number.isFinite));
        assert.ok(geometry.attributes.normal.array.every(Number.isFinite));
        painted++;
      });
      assert.ok(painted > 10, id);
      assert.ok(triangles < 22_000, id + ' triangle budget ' + triangles);
    }
  } finally {
    kit.dispose();
  }
});

test('wrists and wyrm spine animate independently and impact effects honor real strike age', () => {
  const kit = createModelKit();
  try {
    const dragon = creature(kit, 'embercoil').rig;
    const griffin = creature(kit, 'vermilion-plume').rig;
    const wyrm = creature(kit, 'aurora-skein').rig;
    const phoenix = creature(kit, 'daystar-phoenix').rig;
    animateSkyCreature(dragon, 2.2, .3, { activity: .7, working: true });
    assert.equal(dragon.jaw.rotation.x, 0);
    assert.ok(dragon.breath.every(particle => !particle.visible));
    assert.notEqual(dragon.joints[0].joint.rotation.x, dragon.joints[1].joint.rotation.x);

    animateSkyCreature(griffin, 2.2, .3, { activity: .8 });
    assert.notEqual(griffin.wings[0].shoulder.rotation.z, -griffin.wings[0].tip.rotation.z);
    assert.notEqual(griffin.wings[0].shoulder.rotation.z, griffin.wings[1].shoulder.rotation.z);
    const body = wyrm.body.getObjectByName('Continuous weighted wyrm spine');
    assert.equal(body.isSkinnedMesh, true);
    assert.equal(body.skeleton.bones.length, 9);
    const weights = body.geometry.attributes.skinWeight;
    for (let index = 0; index < weights.count; index++) {
      assert.ok(Math.abs(1 - weights.getX(index) - weights.getY(index)) < 1e-6);
    }
    animateSkyCreature(wyrm, 2.2, .3, { activity: .8 });
    assert.notEqual(wyrm.spine[3].rotation.y, wyrm.spine[6].rotation.y);

    animateSkyCreature(dragon, 2.2, .3, { working: true, strikeAge: .18 });
    animateSkyCreature(phoenix, 2.2, .3, { working: true, strikeAge: .18 });
    assert.ok(dragon.jaw.rotation.x > .45);
    assert.ok(dragon.breath.every(particle => particle.visible));
    assert.ok(phoenix.flares.every(ring => ring.visible));
    animateSkyCreature(phoenix, 2.2, .3, { working: true, strikeAge: .18, attackEffects: false });
    assert.ok(phoenix.flares.every(ring => !ring.visible));

    for (const rig of [dragon, griffin, wyrm, phoenix]) {
      animateSkyCreature(rig, 2.2, .3, { activity: .9, strikeAge: .18, reducedMotion: true });
      assert.equal(rig.body.position.y, 0);
      assert.equal(Math.abs(rig.jaw?.rotation.x || 0), 0);
      for (const { shoulder, tip, side, rest, curl } of rig.wings || []) {
        assert.equal(shoulder.rotation.z, side * rest);
        assert.equal(tip.rotation.z, curl);
      }
    }
    assert.ok(dragon.breath.every(particle => !particle.visible));
    assert.ok(wyrm.spine.every(bone => bone.rotation.y === 0));
  } finally {
    kit.dispose();
  }
});
