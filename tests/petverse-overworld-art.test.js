import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../assets/petverse/vendor/three/three.module.min.js';
import { EXPEDITION_STATION_RADIUS, OVERWORLD_BIOMES, isExpeditionLand } from '../assets/petverse/biomes.js';
import { CRYSTAL_FAMILIES, CRYSTAL_SITES } from '../assets/petverse/farming.js';
import { createModelKit } from '../assets/petverse/models.js';
import { OVERWORLD_LIGHT, createOverworldTerrain, overworldHeight } from '../assets/petverse/overworld-art.js';

const readings = [
  ['blossom-gardens', 'Petal Observatory', 2.05],
  ['emerald-jungle', 'Rainkeeper Ruins', 3.0],
  ['amber-desert', 'Sunstone Observatory', 3.0],
  ['frostveil-mountains', 'Frostveil Trail House', 5.0]
];

function floor(x, z) { return overworldHeight(x, z, OVERWORLD_BIOMES); }

test('Overworld terrain preserves Sunstep and levels clear arrivals and nursery platforms', () => {
  assert.equal(floor(0, 11), 0);
  assert.equal(floor(48, 0), 0);
  for (const [id, , ridgeHeight] of readings) {
    const area = OVERWORLD_BIOMES.find(region => region.id === id);
    assert.match(OVERWORLD_LIGHT[id]?.fog, /^#[0-9a-f]{6}$/i);
    for (const point of [area.arrival, area.egg, area.entry]) {
      const height = floor(point.x, point.z);
      assert.equal(height, .18);
      assert.equal(floor(point.x + 1.75, point.z - .45), height);
    }
    let peak = 0;
    for (let x = -21; x <= 21; x++) {
      for (let z = -21; z <= 21; z++) {
        const height = floor(area.x + x, area.z + z);
        assert.ok(Number.isFinite(height) && height >= 0 && height < 8);
        peak = Math.max(height, peak);
      }
    }
    assert.ok(peak >= ridgeHeight, `${id}: ${peak.toFixed(2)} m peak`);
  }
});

function reachableFrom(arrival, blocks) {
  const step = .55;
  const openPositions = [];
  const positionKey = (i, j) => i + ',' + j;
  const frontier = [[0, 0]];
  const visited = new Set([positionKey(0, 0)]);
  for (let index = 0; index < frontier.length; index++) {
    const [i, j] = frontier[index];
    const x = arrival.x + i * step;
    const z = arrival.z + j * step;
    if (!isExpeditionLand(x, z) || blocks.some(block => Math.hypot(x - block.x, z - block.z) < block.radius + .27)) continue;
    openPositions.push({ x, z });
    for (const [nextI, nextJ] of [[i + 1, j], [i, j + 1], [i - 1, j], [i, j - 1]]) {
      const key = positionKey(nextI, nextJ);
      if (visited.has(key)) continue;
      frontier.push([nextI, nextJ]);
      visited.add(key);
    }
  }
  return openPositions;
}

test('regional stages have unique landmarks and reachable return gates, eggs, crystal fields and survey routes', () => {
  const scene = new THREE.Scene();
  const kit = createModelKit();
  const miniature = createOverworldTerrain(kit, {
    biomes: OVERWORLD_BIOMES,
    sites: CRYSTAL_SITES,
    eggs: OVERWORLD_BIOMES.map(biome => ({ id: biome.eggId, name: biome.label + ' egg', color: '#acd8ba' })),
    groupAt(x, y, z) {
      const group = new THREE.Group();
      group.position.set(x, y, z);
      scene.add(group);
      return group;
    },
    label(parent, text) {
      const sprite = new THREE.Group();
      sprite.name = text;
      parent.add(sprite);
      return sprite;
    },
    batch() {},
    stationRadius: EXPEDITION_STATION_RADIUS
  });
  const families = new Map(CRYSTAL_FAMILIES.map(family => [family.id, family]));
  try {
    for (const [id, name] of readings) {
      const region = OVERWORLD_BIOMES.find(area => area.id === id);
      const group = scene.getObjectByName(id);
      const landmark = group.getObjectByName(name);
      assert.equal(landmark?.type, 'Group');
      assert.ok(landmark.children.length >= 10);
      assert.ok(group.getObjectByName(id + '-heightfield').geometry.attributes.position.count > 3000);
      assert.ok(miniature.fieldViews.has(id));

      miniature.updateScenery(13, { reducedMotion: false }, region.arrival);
      assert.equal(scene.children.filter(child => child.visible).length, 1);
      assert.equal(group.visible, true);
      miniature.updateScenery(19, { reducedMotion: true }, region.arrival);
      assert.equal(group.visible, true);

      const egg = miniature.interactables.find(item => item.id === region.eggId);
      const portal = miniature.interactables.find(item => item.id === 'return-to-sunstep' && item.x === region.entry.x && item.z === region.entry.z);
      assert.ok(egg && portal);
      assert.equal(egg.type, 'egg');
      assert.equal(egg.group.position.y, floor(egg.x, egg.z));
      assert.equal(egg.radius, EXPEDITION_STATION_RADIUS);

      const sites = CRYSTAL_SITES.filter(site => site.areaId === id);
      const crystals = sites.map(site => ({ ...site, radius: families.get(site.familyId).radius }));
      const positions = reachableFrom(region.arrival, [...miniature.obstacles, ...crystals]);
      assert.ok(positions.length > 1500);
      const reachable = (target, radius) => positions.some(position =>
        Math.hypot(position.x - target.x, position.z - target.z) <= radius);
      assert.ok(reachable(egg, egg.radius - .30), id + ' egg');
      assert.ok(reachable(portal, portal.radius - .25), id + ' return gate');
      for (const crystal of crystals) assert.ok(reachable(crystal, crystal.radius + .85), crystal.id);
      assert.ok(reachable(region.survey, .73), id + ' survey');
    }
    miniature.updateScenery(20, { reducedMotion: false }, { x: 0, z: 11 });
    assert.ok(scene.children.every(group => !group.visible));
  } finally {
    kit.dispose();
  }
});
