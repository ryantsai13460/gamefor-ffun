import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../assets/petverse/vendor/three/three.module.min.js';
import { biomeAt, canEnterBiome, expeditionDestination, expeditionEggAt, isExpeditionLand,
  mayEnterExpeditionBiome, meetsBiomeProgression, PERMANENT_BIOMES, REGION_SURVEYS, WORLD_EXTENT } from '../assets/petverse/biomes.js';
import { createFarmingWorld, CRYSTAL_FAMILIES, CRYSTAL_SITES, crystalRespawnOdds, farmingAreaAt } from '../assets/petverse/farming.js';
import { applyAction, createProgress, EGGS, restoreProgress, SPAWN } from '../assets/petverse/model.js';
import { createModelKit } from '../assets/petverse/models.js';
import { createSpecialRealms, SPECIAL_REALM_LIGHT, specialRealmHeight } from '../assets/petverse/special-realm-art.js';
import { GIANT_CRYSTAL_MINE, GIANT_MINE_STATION, METALLIC_FORGE_SITE,
  SPECIAL_RESEARCH_SITES } from '../assets/petverse/special-biomes.js';
import { CRYSTAL_CHRONICLE, CRYSTAL_DISTRICTS, CRYSTAL_RESEARCH_SITE, ETERNAL_CRYSTAL_BIOME,
  BLACKSMITH_BUILDING, BLACKSMITH_SITE } from '../assets/petverse/realm16.js';
import { createBlacksmith } from '../assets/petverse/blacksmith-art.js';

const crystalSpec = new Map(CRYSTAL_FAMILIES.map(item => [item.id, item]));
const titledRealms = new Set(['chrome-kingdom', 'golden-empire', 'diamond-sanctuary', 'titanium-universe']);

function qualified() {
  return { ...createProgress(), xp: 12 * 10 * 9, rebirths: 3 };
}

test('permanent realms have open travel, progression, saved surveys, egg cohorts, and stronger crystals', () => {
  const veteran = qualified();
  const seenCrystalFamilies = new Set();
  assert.equal(PERMANENT_BIOMES.length, 11);
  assert.ok([...titledRealms].every(id => PERMANENT_BIOMES.some(region => region.id === id)));
  for (const region of PERMANENT_BIOMES) {
    const { id, level, rebirths, radius, x, z, survey } = region;
    assert.equal(canEnterBiome(createProgress(), id), true, id);
    if (rebirths) assert.equal(meetsBiomeProgression({ ...veteran, rebirths: rebirths - 1 }, id), false, id);
    assert.equal(meetsBiomeProgression({ ...veteran, xp: 12 * level * (level - 1) - 1 }, id), false, id);
    assert.equal(mayEnterExpeditionBiome(veteran, region.arrival.x, region.arrival.z, SPAWN), false, id);
    const arrival = expeditionDestination(veteran, id);
    assert.equal(biomeAt(arrival).id, id);
    assert.equal(mayEnterExpeditionBiome(veteran, arrival.x, arrival.z - 1, arrival), true);
    assert.ok(Math.max(Math.abs(x), Math.abs(z)) + radius < WORLD_EXTENT);
    assert.ok(REGION_SURVEYS.some(item => item.id === survey.id));
    assert.equal(applyAction(veteran, { type: 'survey-landmark', id: survey.id }, { position: SPAWN }).event.code, 'landmark-out-of-range');
    const finished = applyAction(veteran, { type: 'survey-landmark', id: survey.id }, { position: survey });
    assert.equal(finished.event.type, 'landmark-surveyed', id);
    const restored = restoreProgress(JSON.parse(JSON.stringify(finished.progress)));
    assert.deepEqual(restored.surveyed, [survey.id]);
    assert.equal(restored.wallet.crystals, veteran.wallet.crystals + survey.crystals);
    assert.equal(applyAction(restored, { type: 'survey-landmark', id: survey.id }, { position: survey }).event.code, 'landmark-recorded');

    assert.ok(expeditionEggAt(region.egg, id));
    const egg = EGGS.find(item => item.id === region.eggId);
    assert.equal(egg.biomeId, id);
    const sites = CRYSTAL_SITES.filter(site => site.areaId === id);
    const types = new Set(sites.map(site => site.familyId));
    assert.equal(sites.length, 6);
    assert.ok(types.size >= 2 && types.size <= 3);
    for (const familyId of types) {
      assert.ok(!seenCrystalFamilies.has(familyId));
      assert.ok(crystalSpec.get(familyId).maxHealth > 3200);
      seenCrystalFamilies.add(familyId);
    }
    assert.ok(sites.every(site => farmingAreaAt(site)?.id === id));
  }
  // The room protocol can fit the areas' snapshots in the client's validated crystal limit.
  assert.ok(CRYSTAL_SITES.length <= 160);
});

function livePositions(arrival, blocks) {
  const cellSize = .62;
  const queue = [[0, 0]];
  const visited = new Set(['0,0']);
  const result = [];
  for (let i = 0; i < queue.length; i++) {
    const [ex, ez] = queue[i];
    const x = arrival.x + ex * cellSize;
    const z = arrival.z + ez * cellSize;
    if (!isExpeditionLand(x, z) || blocks.some(block => Math.hypot(x - block.x, z - block.z) < block.radius + .25)) continue;
    result.push({ x, z });
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const key = [ex + dx, ez + dz].join(',');
      if (visited.has(key)) continue;
      visited.add(key);
      queue.push([ex + dx, ez + dz]);
    }
  }
  return result;
}

test('new 3D realms show original landmarks, and crossable terrain connects the gate, egg, fields, and survey', () => {
  const scene = new THREE.Scene();
  const kit = createModelKit();
  const terrains = createSpecialRealms(kit, { sites: CRYSTAL_SITES, eggs: EGGS,
    groupAt(x, y, z) {
      const group = new THREE.Group();
      group.position.set(x, y, z);
      scene.add(group);
      return group;
    },
    label(group, name) {
      const sprite = new THREE.Group();
      sprite.name = name;
      group.add(sprite);
      return sprite;
    },
    batch() {}
  });
  try {
    for (const region of PERMANENT_BIOMES) {
      const group = scene.getObjectByName(region.id);
      let pieces = 0;
      group.getObjectByName(region.survey.label).traverse(piece => { if (piece.isMesh) pieces++; });
      assert.ok(pieces >= 10, region.id);
      assert.ok(group.getObjectByName(region.id + '-heightfield').geometry.attributes.position.count > 2200);
      assert.match(SPECIAL_REALM_LIGHT[region.id].fog, /^#\w{6}$/);
      terrains.updateScenery(2, {}, region.arrival);
      assert.equal(scene.children.filter(object => object.visible).length, 1);
      terrains.updateScenery(8, { reducedMotion: true }, region.arrival);
      const egg = terrains.interactables.find(item => item.id === region.eggId);
      const gate = terrains.interactables.find(item => item.id === 'return-to-sunstep' && item.x === region.entry.x && item.z === region.entry.z);
      assert.ok(egg && gate);
      assert.equal(egg.group.position.y, specialRealmHeight(egg.x, egg.z));
      const sites = CRYSTAL_SITES.filter(site => site.areaId === region.id);
      const crystals = sites.map(site => ({ ...site, radius: crystalSpec.get(site.familyId).radius }));
      const positions = livePositions(region.arrival, [...terrains.obstacles, ...crystals]);
      const reachable = (point, radius) => positions.some(pos => Math.hypot(pos.x - point.x, pos.z - point.z) < radius);
      assert.ok(positions.length > 1500, region.id);
      assert.ok(reachable(egg, egg.radius - .25), region.eggId);
      assert.ok(reachable(gate, gate.radius - .25), region.id + ' return gate');
      assert.ok(reachable(region.survey, .9), region.id + ' survey');
      const research = Object.values(SPECIAL_RESEARCH_SITES).find(site => site.areaId === region.id);
      if (research) {
        const terminal = terrains.interactables.find(item => item.id === research.id);
        assert.equal(terminal.type, 'research');
        assert.ok(reachable(terminal, terminal.radius - .34), research.label);
      }
      if (region.id === METALLIC_FORGE_SITE.areaId) {
        const forge = terrains.interactables.find(item => item.id === METALLIC_FORGE_SITE.id);
        assert.ok(forge?.group.isObject3D);
        assert.ok(reachable(forge, forge.radius - .3), forge.label);
      }
      for (const crystal of crystals) assert.ok(reachable(crystal, crystal.radius + .85), crystal.id);
    }
    const mine = terrains.interactables.find(item => item.id === GIANT_MINE_STATION.id);
    assert.ok(mine?.group.isObject3D);
    assert.ok(livePositions(GIANT_CRYSTAL_MINE.arrival, terrains.obstacles)
      .some(pos => Math.hypot(pos.x - mine.x, pos.z - mine.z) < mine.radius - .3));
  } finally { kit.dispose(); }
});

test('Chromatic Crystal Research improves Exotic respawns only at Chromatic Paradise', () => {
  const measured = (id, rank) => {
    const target = PERMANENT_BIOMES.find(region => region.id === id);
    const progress = qualified();
    progress.farming.area = target.id;
    progress.upgrades.chromaticCrystalLuck = rank;
    const world = createFarmingWorld({ random: () => .03,
      stats: () => ({ damage: 3150, attackRate: 2, moveSpeed: 7.2, attackRange: .82 }) });
    const owner = { id: 'host', position: target.arrival, progress };
    let hits = 0;
    let broken = false;
    const first = CRYSTAL_SITES.find(site => site.areaId === target.id);
    for (let time = 0; time <= 70_000; time += 100) {
      for (const event of world.advance([owner], time, () => true)) {
        if (event.crystalId !== first.id) continue;
        if (event.type === 'damage') hits++;
        if (event.type === 'break') broken = true;
        if (event.type === 'respawn') {
          assert.ok(broken && hits >= 2);
          return event.specialTier;
        }
      }
    }
    assert.fail('Crystal never respawned in ' + target.id);
  };
  assert.equal(crystalRespawnOdds(0, true, 4).exotic, .038);
  assert.equal(crystalRespawnOdds(0, false, 4).exotic, 0);
  assert.equal(measured('chromatic-paradise', 0), 1);
  assert.equal(measured('chromatic-paradise', 4), 2);
  assert.equal(measured('cybernetic-empire', 4), 1);
});

test('the seven Eternal Crystal Kingdom sites and chronicle steps can be reached from the portal', () => {
  const scene = new THREE.Scene();
  const kit = createModelKit();
  const main = ETERNAL_CRYSTAL_BIOME;
  const label = (group, name) => {
    const sign = new THREE.Group();
    sign.name = name;
    group.add(sign);
    return sign;
  };
  const groupAt = (x, y, z, parent = scene) => {
    const group = new THREE.Group();
    parent.add(group);
    group.position.set(x, y, z);
    return group;
  };
  const options = { groupAt, label, batch() {} };
  try {
    const areas = createSpecialRealms(kit, { ...options, sites: CRYSTAL_SITES, eggs: EGGS });
    const group = scene.getObjectByName(main.id);
    assert.deepEqual(expeditionDestination(createProgress(), main.id), main.arrival);
    assert.deepEqual(expeditionDestination(qualified(), main.id), main.arrival);
    assert.equal(biomeAt(main.arrival).id, main.id);
    const sites = CRYSTAL_SITES.filter(site => site.areaId === main.id)
      .map(site => ({ ...site, radius: crystalSpec.get(site.familyId).radius }));
    assert.equal(sites.length, 7);
    assert.equal(new Set(sites.map(site => site.familyId)).size, 7);
    for (const district of CRYSTAL_DISTRICTS) {
      const landmark = group.getObjectByName(district.label);
      let meshes = 0;
      landmark.traverse(part => { if (part.isMesh) meshes++; });
      assert.ok(meshes >= 7, district.label);
    }
    const reachable = livePositions(main.arrival, [...areas.obstacles, ...sites]);
    const near = (point, radius) => reachable.some(other => Math.hypot(other.x - point.x, other.z - point.z) < radius);
    for (const site of sites) assert.ok(near(site, site.radius + 1), site.id);
    assert.ok(near(CRYSTAL_RESEARCH_SITE, CRYSTAL_RESEARCH_SITE.radius - .35));
    assert.ok(near(main.entry, 2.2));
    for (const chapter of CRYSTAL_CHRONICLE) {
      assert.ok(areas.markers.has(chapter.id));
      assert.ok(areas.interactables.some(target => target.id === chapter.id));
      assert.ok(near(chapter, .87), chapter.label);
    }

    let progress = qualified();
    const attempt = (data, chapter, position = chapter) =>
      applyAction(data, { type: 'survey-landmark', id: chapter.id }, { position });
    assert.equal(attempt(progress, CRYSTAL_CHRONICLE[2]).event.code, 'landmark-story-locked');
    assert.equal(attempt(progress, CRYSTAL_CHRONICLE[0], main.arrival).event.code, 'landmark-out-of-range');
    for (const chapter of CRYSTAL_CHRONICLE) {
      const result = attempt(progress, chapter);
      assert.equal(result.event.story, chapter.story);
      progress = restoreProgress(JSON.parse(JSON.stringify(result.progress)));
    }
    assert.deepEqual(progress.surveyed, CRYSTAL_CHRONICLE.map(chapter => chapter.id));
    assert.equal(attempt(progress, CRYSTAL_CHRONICLE[0]).event.code, 'landmark-recorded');
    const smith = createBlacksmith(kit, options);
    assert.equal(smith.target.id, BLACKSMITH_SITE.id);
    const smithDoor = { x: BLACKSMITH_BUILDING.x, z: BLACKSMITH_BUILDING.z + BLACKSMITH_BUILDING.depth / 2 + 1 };
    assert.ok(livePositions(smithDoor, smith.obstacles).some(point => Math.hypot(point.x - BLACKSMITH_SITE.x,
      point.z - BLACKSMITH_SITE.z) < .9));
  } finally {
    kit.dispose();
  }
});
