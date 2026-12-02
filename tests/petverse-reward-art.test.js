import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from '../assets/petverse/vendor/three/three.module.min.js';
import { createModelKit } from '../assets/petverse/models.js';
import { createRewardView } from '../assets/petverse/reward-art.js';

const magnet = { radius: 3.3, speed: 7.5, maxSimultaneous: 2 };
const graphics = { particles: 'high', reducedMotion: false };
const player = { x: 2, y: .1, z: 0 };

function reward(id, sunbeams = 15) {
  return { id, kind: 'crystal-gold', nodeId: 'sunstep-2', x: 0, z: 0, expiresAt: Date.now() + 50_000,
    readyAt: Date.now() - 10, sunbeams };
}

test('authoritative Gold updates grow one minted stack and pull it on a curved path before one accepted pickup', async () => {
  const scene = new THREE.Scene();
  const kit = createModelKit();
  const requests = [];
  const view = createRewardView(scene, kit, { groundHeight: () => .1, onCollect: async id => {
    requests.push(id);
    return true;
  } });
  const drop = reward('drop-1');
  view.sync([drop]);
  const deposit = scene.getObjectByName('Earned reward drop-1');
  const token = deposit.children[0];
  const before = token.children[0].count;
  view.sync([{ ...drop, sunbeams: 250 }]);
  assert.equal(scene.children.length, 1);
  assert.ok(token.children[0].count > before);

  view.animate(.16, 1, player, magnet, graphics);
  assert.ok(deposit.position.x > 0 && deposit.position.x < player.x);
  assert.ok(deposit.position.y > .45);
  assert.ok(Math.abs(deposit.position.z) > .05, 'the path arcs off the direct pickup line');
  assert.ok(deposit.children.slice(1).some(mesh => mesh.visible));
  assert.equal(requests.length, 0);
  for (const time of [1.3, 1.6, 1.9]) view.animate(.3, time, player, magnet, graphics);
  await Promise.resolve();
  await Promise.resolve();
  await Promise.resolve();
  assert.deepEqual(requests, [drop.id]);
  view.sync([]);
  assert.equal(scene.children.length, 0);
  view.destroy();
  kit.dispose();
});

test('reduced motion collects ready local Gold with no flight or trail, leaving distant drops alone', async () => {
  const scene = new THREE.Scene();
  const kit = createModelKit();
  const requests = [];
  const view = createRewardView(scene, kit, { groundHeight: () => .1, onCollect: async id => { requests.push(id); } });
  view.sync([reward('drop-1'), { ...reward('drop-2'), x: 7 }]);
  view.animate(.016, 1, player, magnet, { reducedMotion: true, particles: 'high' });
  await Promise.resolve();
  assert.deepEqual(requests, ['drop-1']);
  const deposit = scene.getObjectByName('Earned reward drop-1');
  assert.equal(deposit.position.x, 0);
  assert.ok(deposit.children.slice(1).every(mesh => !mesh.visible));
  view.destroy();
  kit.dispose();
});
