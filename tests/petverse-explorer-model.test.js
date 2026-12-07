import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../assets/petverse/vendor/three/three.module.min.js';
import { createExplorer, animateExplorer, setExplorerAppearance } from '../assets/petverse/explorer-model.js';
import { createModelKit } from '../assets/petverse/models.js';
import { achievementOutfits, defaultAppearance, randomAppearance, restoreAppearance, starterOutfits } from '../assets/petverse/wardrobe-data.js';

const step = 1 / 60;
const position = part => part.getWorldPosition(new THREE.Vector3());

function animate(traveler, motion, frames = 60) {
  for (let frame = 0; frame < frames; frame++) {
    animateExplorer(traveler, { dt: step, time: frame * step, ...motion });
  }
}

test('the explorer builds a grounded, textured mesh and reuses geometry for other room members', () => {
  const kit = createModelKit();
  try {
    const local = createExplorer(kit);
    const remote = createExplorer(kit, true);
    const peer = createExplorer(kit, true);
    const bounds = new THREE.Box3().setFromObject(local);
    assert.ok(bounds.min.y >= -.01 && bounds.min.y < .02);
    assert.ok(bounds.max.y - bounds.min.y > 1.8 && bounds.max.y - bounds.min.y < 2.2);
    assert.equal(local.userData.explorerRig.arms[0].second.parent, local.userData.explorerRig.arms[0].first);
    assert.equal(remote.userData.explorerRig.legs[0].end.parent, remote.userData.explorerRig.legs[0].second);
    const meshes = explorer => {
      const result = [];
      explorer.traverse(part => { if (part.isMesh) result.push(part); });
      return result;
    };
    const [near, firstPeer, secondPeer] = [local, remote, peer].map(meshes);
    assert.ok(near.length < 80);
    assert.ok(near.some(mesh => mesh.material.normalMap?.image.width === 32));
    assert.ok(near.some(mesh => mesh.material.envMap));
    assert.ok(near.some(mesh => mesh.material.vertexColors));
    assert.ok(firstPeer.every((mesh, index) => mesh.geometry === secondPeer[index].geometry));
    assert.ok(near.some((part, index) => part.material !== firstPeer[index].material));
  } finally {
    kit.dispose();
  }
});

test('the local explorer shares the movement rig while applying each starter outfit’s visible geometry', () => {
  const kit = createModelKit();
  try {
    const explorer = createExplorer(kit, false, defaultAppearance);
    const peer = createExplorer(kit, true);
    const parts = explorer.userData.wardrobe;
    assert.equal(starterOutfits.length, 12);
    assert.equal(new Set(starterOutfits.map(outfit => JSON.stringify(outfit.look))).size, 12);
    for (const { look } of starterOutfits) {
      assert.deepEqual(restoreAppearance(look), { ...look, complete: false });
      setExplorerAppearance(explorer, look);
      for (const [name, sceneGroups] of Object.entries({ top: parts.tops, hair: parts.hair, face: parts.faces })) {
        const visible = Object.entries(sceneGroups).filter(([, group]) => group.visible).map(([id]) => id);
        assert.deepEqual(visible, look[name] === 'shaved' ? [] : [look[name]]);
      }
      assert.equal(parts.rig.pack.visible, look.accessory === 'trail-kit');
      assert.equal(parts.legs[0].sneaker.visible, look.shoes === 'sneakers');
      const visibleMeshes = [];
      explorer.traverseVisible(part => { if (part.isMesh) visibleMeshes.push(part); });
      assert.ok(visibleMeshes.length >= 40 && visibleMeshes.length < 85);
    }
    assert.equal(peer.userData.wardrobe, undefined);
    assert.equal(peer.userData.explorerRig.pack.visible, true);
  } finally {
    kit.dispose();
  }
});

test('appearance restoration keeps valid settings and defaults corrupted fields', () => {
  const appearance = restoreAppearance({ skin: 'moon', top: 'unknown-style', complete: 'true' });
  assert.deepEqual(appearance, { ...defaultAppearance, skin: 'moon' });
  assert.notDeepEqual(randomAppearance(defaultAppearance, () => 0), defaultAppearance);
  assert.equal(achievementOutfits.filter(outfit => outfit.achievement.earned()).length, 0);
  const progress = { surveyed: Array(4), discovered: Array(25), stats: { giantCrystalsBroken: 10 },
    researchHub: { quests: { 'metal-samples': { claimed: true } } } };
  assert.equal(achievementOutfits.filter(outfit => outfit.achievement.earned(progress)).length, 4);
});

test('distance advances the gait, jumping tucks a knee, and reduced motion returns to the upright pose', () => {
  const kit = createModelKit();
  try {
    const traveler = createExplorer(kit);
    const { body, arms, legs } = traveler.userData.explorerRig;
    const [leftLeg, rightLeg] = legs;
    const restingFoot = position(leftLeg.end);
    const restingHand = position(arms[0].end);
    const idleHeight = body.position.y;
    animate(traveler, { distance: .09, pace: 1, sprinting: true }, 40);
    assert.ok(position(leftLeg.end).distanceTo(restingFoot) > .03);
    assert.ok(position(arms[0].end).distanceTo(restingHand) > .06);
    assert.ok(body.rotation.x > .1);
    animate(traveler, { grounded: false, verticalSpeed: 5 }, 10);
    assert.ok(position(leftLeg.end).y - position(rightLeg.end).y > .09);
    animate(traveler, { landing: .1 }, 1);
    assert.ok(body.position.y < idleHeight - .07);
    animate(traveler, { pace: 1, distance: .1, sprinting: true, reducedMotion: true }, 1);
    assert.ok(position(leftLeg.end).distanceTo(restingFoot) < .001);
    assert.ok(position(arms[0].end).distanceTo(restingHand) < .001);
  } finally {
    kit.dispose();
  }
});

test('articulated elbows follow rotating generator targets in actor-local space', () => {
  const kit = createModelKit();
  try {
    const traveler = createExplorer(kit);
    traveler.position.set(4, .2, 16);
    traveler.rotation.y = 1.15;
    const arms = traveler.userData.arms;
    for (const arm of arms) arm.hand.position.set(arm.side * .34, 1.37, .39);
    animate(traveler, { crank: true }, 70);
    const firstWrist = position(arms[1].end);
    for (const arm of arms) assert.ok(position(arm.end).distanceTo(position(arm.hand)) < .01);
    arms[1].hand.position.set(.41, 1.56, .31);
    animate(traveler, { crank: true }, 20);
    assert.ok(position(arms[1].end).distanceTo(firstWrist) > .15);
    assert.ok(position(arms[1].end).distanceTo(position(arms[1].hand)) < .01);
    animate(traveler, { crank: false }, 70);
    assert.ok(position(arms[1].end).distanceTo(position(arms[1].hand)) > .25);
  } finally {
    kit.dispose();
  }
});

test('the boots hold ground contacts during forward, backward, sideways and sprint motion', () => {
  const kit = createModelKit();
  try {
    const motions = [[0, 1, false, 5.8], [0, -1, false, 5.8], [1, 0, false, 5.8], [0, 1, true, 8.25]];
    for (const [side, forward, sprinting, speed] of motions) {
      const explorer = createExplorer(kit);
      const { legs } = explorer.userData.explorerRig;
      const previous = legs.map(() => ({ planted: false, position: new THREE.Vector3() }));
      let contacts = 0;
      let steps = 0;
      const distance = speed * step;
      for (let frame = 0; frame < 110; frame++) {
        explorer.position.x += distance * side;
        explorer.position.z += distance * forward;
        animateExplorer(explorer, { dt: step, time: frame * step, distance, pace: speed / 5.8,
          side, forward, sprinting, groundAt: () => 0 });
        for (const [index, leg] of legs.entries()) {
          const prior = previous[index];
          const current = position(leg.end);
          if (frame > 20 && prior.planted && leg.planted) {
            contacts++;
            assert.ok(current.distanceTo(prior.position) < .012, 'a planted boot should remain over the same spot');
            assert.ok(Math.abs(current.y - .078) < .018);
          }
          if (!leg.planted && current.y > .13) steps++;
          prior.planted = leg.planted;
          prior.position.copy(current);
        }
      }
      assert.ok(contacts > 28 && steps > 35, 'both contacts and the airborne part of the stride must animate');
    }
  } finally {
    kit.dispose();
  }
});
