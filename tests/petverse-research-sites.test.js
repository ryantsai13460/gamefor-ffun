import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../assets/petverse/vendor/three/three.module.min.js';
import { biomeAt, canEnterBiome, EXPEDITION_LAND, expeditionDestination, expeditionEggAt, isExpeditionLand,
  landGroup } from '../assets/petverse/biomes.js';
import { CRYSTAL_FAMILIES, CRYSTAL_SITES } from '../assets/petverse/farming.js';
import { createMeadow } from '../assets/petverse/meadow.js';
import { createProgress, EGGS, NODES, SPAWN } from '../assets/petverse/model.js';
import { createModelKit } from '../assets/petverse/models.js';
import { RARITY_SHOP_SITE, RESEARCH_DISTRICTS, RESEARCH_NPCS, RESEARCH_REALM } from '../assets/petverse/research-sites.js';

const notebook = {
  beginPath() {}, roundRect() {}, fill() {}, stroke() {}, fillText() {}, fillRect() {},
  strokeRect() {}, moveTo() {}, lineTo() {}, putImageData() {},
  createImageData(width, height) {
    return { data: new Uint8ClampedArray(width * height * 4) };
  }
};

function walkablePositions(start, obstacles) {
  const queue = [[0, 0]];
  const visited = new Set(['0,0']);
  const points = [];
  const rightfulLand = landGroup(start);
  const bounds = obstacles.filter(block => landGroup(block) === rightfulLand);
  for (let i = 0; i < queue.length; i++) {
    const [ix, iz] = queue[i];
    const x = start.x + ix * .55;
    const z = start.z + iz * .55;
    if (!isExpeditionLand(x, z) || landGroup({ x, z }) !== rightfulLand ||
        bounds.some(block => Math.hypot(x - block.x, z - block.z) < block.radius + .28)) continue;
    points.push({ x, z });
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const step = [ix + dx, iz + dz];
      const id = step.join(',');
      if (!visited.has(id)) {
        visited.add(id);
        queue.push(step);
      }
    }
  }
  return points;
}

const reaches = (from, { x, z }, distance) => from.some(pos => Math.hypot(pos.x - x, pos.z - z) < distance);

test('starter districts, rarity shop and Aetherwatch have reachable physical stations and open travel', (context) => {
  const starter = createProgress();
  const island = RESEARCH_REALM;
  const veteran = { ...starter, xp: 12 * island.level * (island.level - 1), rebirths: island.rebirths };
  assert.equal(new Set(RESEARCH_NPCS.map(npc => npc.id)).size, 8);
  assert.equal(RESEARCH_NPCS.filter(npc => npc.areaId === 'meadow').length, 7);
  assert.deepEqual(expeditionDestination(starter, island.id), island.arrival);
  assert.deepEqual(expeditionDestination(veteran, island.id), island.arrival);
  assert.equal(biomeAt(island.arrival)?.id, island.id);
  for (const other of EXPEDITION_LAND.filter(item => item.id !== island.id)) {
    assert.ok(Math.hypot(other.x - island.x, other.z - island.z) >= other.radius + island.radius, other.id);
  }

  const savedDocument = globalThis.document;
  globalThis.document = { createElement: () => ({ getContext: () => notebook }) };
  const scene = new THREE.Scene();
  const kit = createModelKit();
  context.after(() => {
    kit.dispose();
    if (savedDocument === undefined) delete globalThis.document;
    else globalThis.document = savedDocument;
  });

  const meadow = createMeadow(scene, kit, NODES, EGGS);
  const provinces = [
    ['meadow', starter, SPAWN], [island.id, veteran, island.arrival]
  ];
  const families = new Map(CRYSTAL_FAMILIES.map(spec => [spec.id, spec]));
  const deposits = CRYSTAL_SITES.map(site => ({ ...site, radius: families.get(site.familyId).radius }));
  for (const [id, progress, start] of provinces) {
    const around = walkablePositions(start, [...meadow.obstacles, ...deposits]);
    for (const npc of [...RESEARCH_NPCS, RARITY_SHOP_SITE].filter(npc => npc.areaId === id)) {
      const target = meadow.interactables.find(item => item.id === npc.id);
      assert.equal(target.group.parent.name, npc.label);
      assert.equal(target.type, 'research-npc');
      assert.equal(canEnterBiome(progress, npc.areaId), true);
      assert.ok(reaches(around, npc, npc.radius - .66), npc.label);
    }
    if (id === island.id) {
      const gate = meadow.interactables.find(item => item.id === 'return-to-sunstep' && item.x === island.entry.x);
      assert.ok(gate && reaches(around, gate, gate.radius - .3));
      const egg = meadow.interactables.find(item => item.id === island.eggId);
      assert.ok(egg && reaches(around, egg, egg.radius - .3));
      assert.ok(expeditionEggAt(egg, island.id));
      const crystalField = deposits.filter(site => site.areaId === id);
      assert.equal(crystalField.length, 4);
      for (const site of crystalField) assert.ok(reaches(around, site, site.radius + .69), site.id);
    }
  }
  for (const district of Object.values(RESEARCH_DISTRICTS)) {
    assert.ok(scene.getObjectByName(district.label), district.label);
  }
  const outpost = scene.getObjectByName(island.id);
  assert.ok(outpost.getObjectByName('Aetherwatch Observatory'));
  meadow.updateScenery(.55, { reducedMotion: true }, island.arrival, veteran);
  assert.equal(outpost.visible, true);

  const shop = meadow.interactables.find(target => target.id === RARITY_SHOP_SITE.id);
  const shoulder = shop.group.getObjectByName('Right shoulder');
  const head = shop.group.getObjectByName('Staff head');
  const from = { x: shop.x, z: shop.z + 1.7 };
  const frame = time => {
    meadow.updateScenery(time, { reducedMotion: false }, from, starter);
    return [shoulder.rotation.x, head.rotation.x];
  };
  const near = Array.from({ length: 22 }, (_, i) => frame(i * .24)[0]);
  assert.ok(Math.max(...near) - Math.min(...near) > .70, 'Opal gestures when approached');
  meadow.updateScenery(2, { reducedMotion: true }, from, starter);
  const rest = [shoulder.rotation.x, head.rotation.x];
  meadow.updateScenery(7, { reducedMotion: true }, from, starter);
  assert.deepEqual([shoulder.rotation.x, head.rotation.x], rest);
});
