import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../assets/petverse/vendor/three/three.module.min.js';
import { createModelKit } from '../assets/petverse/models.js';
import { createWinterScenery } from '../assets/petverse/winter-art.js';
import { WINTER_BIOME, WINTER_CRYSTAL_OFFSETS, WINTER_HOMES, WINTER_LANDMARKS, WINTER_OBSTACLES,
  WINTER_QUEST_SITES, winterHeight } from '../assets/petverse/winter-biome.js';

function walkFromArrival() {
  const step = .38;
  const [startX, startZ] = [WINTER_BIOME.arrival.x - WINTER_BIOME.x, WINTER_BIOME.arrival.z - WINTER_BIOME.z];
  const front = [[0, 0]];
  const visited = new Set(['0,0']);
  const walkable = [];
  for (let i = 0; i < front.length; i++) {
    const [dx, dz] = front[i];
    const x = startX + dx * step;
    const z = startZ + dz * step;
    if (Math.hypot(x, z) >= WINTER_BIOME.radius || WINTER_OBSTACLES.some(([cx, cz, radius]) =>
      Math.hypot(x - cx, z - cz) < radius + .25)) continue;
    walkable.push([x, z]);
    for (const [nx, nz] of [[dx + 1, dz], [dx - 1, dz], [dx, dz + 1], [dx, dz - 1]]) {
      const cell = `${nx},${nz}`;
      if (visited.has(cell)) continue;
      visited.add(cell);
      front.push([nx, nz]);
    }
  }
  return walkable;
}

test('the winter arrival connects both house interiors, the cavern, story sites, return gate and crystal clearings', () => {
  const positions = walkFromArrival();
  assert.ok(positions.length > 9000);
  const reachable = (x, z, radius) => positions.some(([px, pz]) => Math.hypot(x - px, z - pz) <= radius);
  const { x, z, entry } = WINTER_BIOME;
  assert.ok(reachable(entry.x - x, entry.z - z, 1.1));
  for (const home of WINTER_HOMES) {
    assert.ok(reachable(home.x, home.z, .33), home.name);
    assert.ok(reachable(home.x, home.z + home.halfDepth + .1, .30), home.name + ' doorway');
    assert.ok(!reachable(home.x + home.halfWidth - .14, home.z, .18), home.name + ' east exterior wall');
  }
  assert.ok(reachable(-15.65, -4.5, .5));
  for (const site of Object.values(WINTER_QUEST_SITES)) {
    assert.ok(reachable(site.x - x, site.z - z, site.radius - .3), site.label);
  }
  for (const [cx, cz] of WINTER_CRYSTAL_OFFSETS) {
    assert.ok(reachable(cx, cz, 1.25), `crystal at ${cx}, ${cz}`);
    assert.ok(WINTER_OBSTACLES.every(([bx, bz, radius]) => Math.hypot(cx - bx, cz - bz) > radius + .8));
  }
  assert.equal(winterHeight(0, 17), .24);
  assert.ok(winterHeight(7.9, .45) < winterHeight(3.5, .45));
  assert.equal(winterHeight(27, 0), 0);
  assert.ok(winterHeight(-19, -7) > 1.5);
});

test('each winter attraction has geometry, houses cut roofs away, and snow honors motion and particle settings', () => {
  const group = new THREE.Group();
  const kit = createModelKit();
  const state = createWinterScenery({ region: WINTER_BIOME, group, kit, floor: winterHeight,
    label(parent, title) {
      const sign = new THREE.Group();
      sign.name = title;
      parent.add(sign);
      return sign;
    }, batch() {} });
  try {
    for (const { label } of Object.values(WINTER_LANDMARKS)) {
      const sign = group.children.find(child => child.name === label);
      assert.ok(sign.children.some(child => child.isMesh), label);
    }
    for (const title of ['Peppermint cavern arch and frozen waterfall', 'Reflective frozen lake', 'Reindeer shelter',
      'Nutcracker workshop', 'Carved ice palace', 'Giant gingerbread architecture']) {
      assert.ok(new THREE.Box3().setFromObject(group.getObjectByName(title)).getSize(new THREE.Vector3()).length() > 2, title);
    }
    for (const target of state.interactables) {
      assert.ok(WINTER_QUEST_SITES[target.id]);
      assert.equal(target.group.position.x + WINTER_BIOME.x, target.x);
      assert.equal(target.group.position.z + WINTER_BIOME.z, target.z);
    }
    const snow = group.getObjectByName('Slow falling snow');
    const firstHome = group.getObjectByName(WINTER_HOMES[0].name);
    const secondHome = group.getObjectByName(WINTER_HOMES[1].name);
    const roof = home => home.getObjectByName('Removable roof').visible;
    const inside = home => ({ x: WINTER_BIOME.x + home.position.x, z: WINTER_BIOME.z + home.position.z });
    state.updateScenery(4, { particles: 'low', reducedMotion: true }, inside(firstHome));
    assert.equal(roof(firstHome), false);
    assert.equal(roof(secondHome), true);
    assert.equal(snow.geometry.drawRange.count, 92);
    const stillY = snow.geometry.attributes.position.getY(0);
    state.updateScenery(8, { particles: 'high', reducedMotion: true }, inside(secondHome));
    assert.equal(roof(firstHome), true);
    assert.equal(roof(secondHome), false);
    assert.equal(snow.geometry.drawRange.count, 165);
    assert.equal(snow.geometry.attributes.position.getY(0), stillY);
    state.updateScenery(14, { particles: 'high', reducedMotion: false }, WINTER_BIOME.arrival);
    assert.notEqual(snow.geometry.attributes.position.getY(0), stillY);
    assert.equal(roof(secondHome), true);
    state.updateScenery(16, { particles: 'off', reducedMotion: false }, WINTER_BIOME.arrival);
    assert.equal(snow.visible, false);
    const shrine = group.getObjectByName('Winter Crystal');
    const before = shrine.children[0].material.emissiveIntensity;
    state.updateScenery(16, { particles: 'off', reducedMotion: true }, WINTER_BIOME.arrival, { seasonal: { winterStage: 3 } });
    assert.ok(shrine.children[0].material.emissiveIntensity > before);
    assert.ok(shrine.position.y > 1.4);
  } finally {
    kit.dispose();
  }
});
