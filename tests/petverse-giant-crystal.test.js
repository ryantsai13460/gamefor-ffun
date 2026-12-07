import assert from 'node:assert/strict';
import test from 'node:test';
import { CRYSTAL_FAMILIES, CRYSTAL_SITES, createFarmingWorld, crystalAtId, isGiantCrystalSite } from '../assets/petverse/farming.js';
import { GIANT_PETS, pickGiantCrystalSpecies } from '../assets/petverse/giant-pets.js';
import { awardCrystalBreak, collectEligibleDrops, createProgress, restoreProgress } from '../assets/petverse/model.js';
import { giantCrystalChance } from '../assets/petverse/rarity-shop.js';

const crystalId = 'ember-verge-1';
const site = crystalAtId(crystalId);
const approach = { x: site.x, z: site.z + 2.5 };
const discoveryId = '49619525-beac-4d8d-9086-0139e178af18';
const maxDamage = () => ({ damage: 10_000, attackRate: 1, moveSpeed: 16, attackRange: 1 });

function player() {
  const progress = createProgress();
  progress.rebirths = 1;
  progress.xp = 250;
  progress.farming.policy = 'giant';
  return { id: 'explorer', position: approach, progress };
}

function target(world) {
  return world.snapshot().crystals.find(crystal => crystal.id === crystalId);
}

function advanceUntil(world, owner, end, type, award = () => true, start = 0) {
  for (let time = start; time <= end; time += 100) {
    const events = world.advance([owner], time, award);
    if (events.some(event => event.type === type && event.crystalId === crystalId)) {
      return { time, event: events.find(event => event.type === type && event.crystalId === crystalId) };
    }
  }
  assert.fail(`No ${type} for ${crystalId} within ${end} ms`);
}

test('Giant Crystal discovery uses eligible generation only and ignores blocked or inactive time', () => {
  let rolls = 0;
  const world = createFarmingWorld({
    stats: maxDamage, random: () => .99, giantRandom: () => (++rolls, 0),
    giantSpeciesRandom: () => .95, giantId: () => discoveryId
  });
  const owner = player();
  assert.equal(isGiantCrystalSite(site), true);
  assert.equal(isGiantCrystalSite({ ...site, x: site.x + 1 }), false);
  assert.equal(isGiantCrystalSite(crystalAtId('sunstep-1')), false);
  assert.ok(CRYSTAL_SITES.filter(isGiantCrystalSite).length > 12);
  assert.equal(giantCrystalChance({}).probability, 1 / 5_000_000);
  assert.equal(target(world).giantCrystal, undefined);
  world.advance([], 60_000);
  assert.equal(rolls, 0);

  advanceUntil(world, owner, 61_500, 'break', () => true, 60_100);
  const due = target(world).readyAt;
  owner.position = site;
  for (let now = due; now <= due + 1_000; now += 100) {
    const events = world.advance([owner], now);
    assert.ok(!events.some(event => event.crystalId === crystalId && event.type === 'giant-discovery'));
  }
  assert.equal(rolls, 0);
  owner.position = approach;
  const discovery = advanceUntil(world, owner, due + 2_000, 'giant-discovery', undefined, due + 1_100);
  assert.equal(rolls, 1);
  assert.equal(discovery.event.giantStage, 1);
  assert.equal(discovery.event.giantDiscovery, undefined);
  assert.equal(target(world).giantCrystal, true);
  assert.equal(target(world).giantStage, 1);
  assert.ok(target(world).maxHealth > CRYSTAL_FAMILIES.find(family => family.id === site.familyId).maxHealth);
  world.advance([owner], discovery.time + 100);
  assert.equal(rolls, 1);
});

test('valid Giant Crystal combat progresses through four thresholds and retries a rejected award without duplicating it', () => {
  const world = createFarmingWorld({
    stats: maxDamage, random: () => .99, giantRandom: () => .50,
    giantProbability: () => 1, giantSpeciesRandom: () => .95, giantId: () => discoveryId
  });
  const owner = player();
  const stages = [];
  const attempts = [];
  const breaks = [];
  let recordedHits = 0;
  for (let now = 0; now <= 23_000 && !breaks.length; now += 100) {
    for (const event of world.advance([owner], now, (ownerId, reward) => {
      if (!reward.giantDiscovery || reward.crystalId !== crystalId) return true;
      assert.equal(ownerId, owner.id);
      attempts.push(reward);
      return attempts.length > 1;
    })) {
      if (event.crystalId !== crystalId) continue;
      if (event.type === 'giant-discovery' || event.type === 'giant-stage') stages.push(event.giantStage);
      if (event.type === 'damage' && stages.length) recordedHits++;
      if (event.type === 'break' && event.giantDiscovery) breaks.push(event);
    }
    if (attempts.length === 1) assert.equal(target(world).health, 1);
  }
  assert.deepEqual(stages, [1, 2, 3, 4, 5]);
  assert.ok(recordedHits >= 5);
  assert.equal(attempts.length, 2);
  assert.equal(breaks.length, 1);
  assert.deepEqual(attempts[0].giantDiscovery,
    { id: discoveryId, speciesId: pickGiantCrystalSpecies(.95) });
  assert.ok(GIANT_PETS.some(pet => pet.id === attempts[0].giantDiscovery.speciesId));
  assert.deepEqual(attempts[0].giantDiscovery, attempts[1].giantDiscovery);
  assert.deepEqual(breaks[0].giantDiscovery, attempts[1].giantDiscovery);
  assert.equal(attempts[1].specialTier, 3);
  assert.equal(target(world).health, 0);
  assert.ok(attempts[1].gold > 0 && attempts[1].crystals > 0);
});

test('a mined Giant and its magnet reward survive reload and the same discovery cannot pay twice', () => {
  let rolls = 0;
  const world = createFarmingWorld({
    stats: maxDamage, random: () => .99, giantRandom: () => ++rolls === 1 ? 0 : .99,
    giantSpeciesRandom: () => .95, giantId: () => discoveryId
  });
  const owner = player();
  const start = 1_800_000_000_000;
  let deposit;
  let award;
  for (let now = start; now <= start + 23_000 && !award; now += 100) {
    world.advance([owner], now, (_ownerId, reward) => {
      const result = awardCrystalBreak(owner.progress, reward);
      if (result.event.type === 'error') return false;
      owner.progress = result.progress;
      if (reward.giantDiscovery) {
        deposit = reward;
        award = result.event;
      }
      return true;
    });
  }
  assert.ok(deposit && award);
  const minedSite = crystalAtId(deposit.crystalId);
  assert.equal(isGiantCrystalSite(minedSite), true);
  const found = award.giantDiscovery.pet;
  assert.equal(found.speciesId, pickGiantCrystalSpecies(.95));
  assert.equal(found.variant, 'giant');
  const now = start + 25_000;
  const saved = restoreProgress(owner.progress, { now, strict: true });
  assert.deepEqual(saved.inventory.filter(pet => pet.id === found.id), [found]);
  assert.equal(saved.stats.giantCrystalsBroken, 1);
  assert.equal(awardCrystalBreak(saved, deposit, { now }).event.code, 'giant-already-awarded');
  const collected = collectEligibleDrops(saved, { now, position: minedSite, autoOnly: false });
  assert.ok(collected.progress.wallet.sunbeams >= saved.wallet.sunbeams + award.drop.sunbeams);
  assert.ok(collected.progress.wallet.crystals >= saved.wallet.crystals + award.drop.crystals);
  assert.ok(collected.progress.drops.every(drop => drop.id !== award.drop.id));
});
