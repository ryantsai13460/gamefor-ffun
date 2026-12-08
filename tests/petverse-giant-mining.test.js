import assert from 'node:assert/strict';
import test from 'node:test';
import { CRYSTAL_FAMILIES, CRYSTAL_SITES, createFarmingWorld, crystalAtId, isGiantCrystalSite } from '../assets/petverse/farming.js';
import { completeGiantMiningBreak, giantMiningModifiers, giantMiningStatus, prepareGiantMiningUpgrade } from '../assets/petverse/giant-mining.js';
import { applyAction, awardCrystalBreak, collectEligibleDrops, createProgress, petCombatStats, restoreProgress } from '../assets/petverse/model.js';
import { GIANT_CRYSTAL_MINE, GIANT_MINE_STATION } from '../assets/petverse/special-biomes.js';

const start = 1_800_000_000_000;
const speciesId = 'titanium-sky-guardian';
const team = [['cairnback-warden', 'giant'], ['parkspoke-beetle', 'giant'], ['horizon-kite', 'giant'], [speciesId, 'titanium']];

function explorer() {
  const progress = createProgress();
  progress.xp = 12 * 12 * 11;
  progress.rebirths = 3;
  progress.inventory = team.map(([speciesId, variant], index) => ({
    ...progress.inventory[0], id: `pet-${index + 1}`, speciesId, variant
  }));
  progress.equipped = progress.inventory.map(pet => pet.id);
  progress.variantDiscoveries = [...progress.variantDiscoveries, ...team.map(([id, variant]) => id + ':' + variant)];
  progress.nextPetId = 5;
  Object.assign(progress.upgrades, { petDamage: 4, attackRate: 4, remoteMagnet: 1 });
  progress.farming = { ...progress.farming, enabled: true, area: GIANT_CRYSTAL_MINE.id, policy: 'nearest' };
  return { id: 'miner', progress, position: GIANT_CRYSTAL_MINE.arrival };
}

test('the dedicated mine exposes six valid veins and awards persistent milestones through real extraction', () => {
  const sites = CRYSTAL_SITES.filter(site => site.areaId === GIANT_CRYSTAL_MINE.id);
  assert.equal(sites.length, 6);
  assert.ok(sites.every(isGiantCrystalSite));
  const miningFamilies = new Map(CRYSTAL_FAMILIES.map(family => [family.id, family]));
  const owner = explorer();
  const world = createFarmingWorld({ stats: petCombatStats, random: () => .99, giantProbability: () => 0 });
  let first;
  let last;
  let hits = 0;
  let milestone;
  for (let now = start; now <= start + 15 * 60_000; now += 250) {
    const events = world.advance([owner], now, (_id, reward) => {
      const result = awardCrystalBreak(owner.progress, reward, { now });
      assert.notEqual(result.event.type, 'error');
      assert.ok(result.event.mining?.fragmentsEarned > 0);
      const family = miningFamilies.get(crystalAtId(reward.crystalId).familyId);
      assert.ok(reward.miningStrikes >= (family.size === 'Colossal' ? 30 : 22));
      owner.progress = result.progress;
      first ??= now;
      last = now;
      milestone ||= result.event.mining.milestoneReached;
      return true;
    });
    hits += events.filter(event => event.type === 'damage' && event.excavation).length;
    owner.progress = collectEligibleDrops(owner.progress, { now, position: owner.position, autoOnly: true }).progress;
    const status = giantMiningStatus(owner.progress);
    if (status.fragments >= status.claimCost.fragments && owner.progress.wallet.crystals >= status.claimCost.crystals) break;
  }
  assert.ok(first - start > 3_000);
  assert.ok(first - start < 90_000);
  assert.ok(milestone);
  assert.ok(hits >= 22);
  const restored = restoreProgress(owner.progress, { now: last + 250, strict: true });
  const journal = giantMiningStatus(restored);
  assert.equal(restored.giantMining.milestone, owner.progress.giantMining.milestone);
  assert.ok(journal.fragments >= journal.claimCost.fragments);
  assert.ok(restored.wallet.sunbeams >= journal.claimCost.sunbeams);
  assert.ok(restored.wallet.crystals >= journal.claimCost.crystals);
  const action = { type: 'claim-giant-fragments', speciesId };
  const wrongPlace = applyAction(restored, action, { now: last, position: GIANT_CRYSTAL_MINE.arrival });
  assert.equal(wrongPlace.event.code, 'giant-mining-distance');
  const wrongSpecies = applyAction(restored, { ...action, speciesId: 'twigpup' }, { now: last, position: GIANT_MINE_STATION });
  assert.equal(wrongSpecies.event.code, 'giant-titanium-required');
  const claimed = applyAction(restored, action, { now: last, position: GIANT_MINE_STATION });
  assert.equal(claimed.event.type, 'giant-claimed');
  assert.equal(claimed.event.pet.speciesId, speciesId);
  assert.equal(claimed.event.pet.variant, 'giant');
  assert.equal(claimed.progress.giantMining.fragments, restored.giantMining.fragments - journal.claimCost.fragments);
  assert.equal(claimed.progress.wallet.sunbeams, restored.wallet.sunbeams - journal.claimCost.sunbeams);
  assert.equal(claimed.progress.wallet.crystals, restored.wallet.crystals - journal.claimCost.crystals);
});

test('mine equipment is acquired with real resources and increases the measured strike output', () => {
  const base = explorer().progress;
  assert.equal(prepareGiantMiningUpgrade(base, 'hammer').error, 'giant-equipment-funds');
  base.wallet.sunbeams = 400_000;
  base.wallet.crystals = 800;
  const purchase = { type: 'upgrade-giant-mining', id: 'hammer', upgradeStones: { mythical: 9999 } };
  const context = { now: start, position: GIANT_MINE_STATION };
  const denied = applyAction(base, purchase, context);
  assert.equal(denied.event.code, 'giant-equipment-stones');
  assert.strictEqual(denied.progress, base);
  const { stoneCost } = giantMiningStatus(base).equipment.find(tool => tool.id === 'hammer');
  base.upgradeStones[stoneCost.stone] = stoneCost.amount + 1;
  const upgraded = applyAction(base, purchase, context);
  assert.equal(upgraded.event.rank, 1);
  assert.deepEqual(upgraded.event.stoneCost, stoneCost);
  assert.equal(upgraded.progress.upgradeStones.mythical, 1);
  assert.equal(giantMiningModifiers(upgraded.progress).damage, 1.16);
  assert.equal(prepareGiantMiningUpgrade(upgraded.progress, 'hammer').error, 'giant-equipment-milestone');
  const veteran = restoreProgress({ ...upgraded.progress,
    giantMining: { ...upgraded.progress.giantMining, breaks: 10, strikes: 160, milestone: 2,
      equipment: { ...upgraded.progress.giantMining.equipment, hammer: 2 } },
    wallet: { ...upgraded.progress.wallet, sunbeams: 3_000_000, crystals: 4_000 },
    upgradeStones: { mythical: 99, chromatic: 3 }
  });
  const veteranUpgrade = applyAction(veteran, purchase, context);
  assert.equal(veteranUpgrade.event.rank, 3);
  assert.deepEqual(veteranUpgrade.event.stoneCost, { stone: 'chromatic', amount: 3 });
  assert.deepEqual(veteranUpgrade.progress.upgradeStones, { mythical: 99, chromatic: 0 });
  assert.equal(completeGiantMiningBreak(base, { areaId: 'sunstep', strikes: 20 }), null);
  assert.equal(completeGiantMiningBreak(base, { areaId: GIANT_CRYSTAL_MINE.id, strikes: 0 }), null);
  assert.equal(completeGiantMiningBreak(base, { areaId: GIANT_CRYSTAL_MINE.id, strikes: 999 }).strikesEarned, 64);
  function readDamage(progress) {
    // Modest normal pets keep this measurement under the deposit's per-strike cap.
    const world = createFarmingWorld({ stats: petCombatStats, random: () => .99 });
    const pet = progress.inventory[0];
    const miner = { ...explorer(), progress: { ...progress, inventory: [{ ...pet, speciesId: 'twigpup', variant: 'normal' }],
      equipped: [pet.id] } };
    for (let now = start; now < start + 12_000; now += 100) {
      const hit = world.advance([miner], now).find(event => event.type === 'damage' && event.excavation);
      if (hit) return hit.damage;
    }
    assert.fail('no landed strike');
  }
  assert.ok(readDamage(upgraded.progress) > readDamage(base));
  const advanced = CRYSTAL_FAMILIES.find(item => item.id === 'titan-core');
  assert.ok(advanced.maxHealth >= 2_000_000);
  assert.ok(advanced.gold >= 150_000);
});

test('earned Metallic discovery ranks produce visibly rich respawns and pay extra tier material once', () => {
  const owner = explorer();
  const site = crystalAtId('chrome-kingdom-1');
  owner.position = { x: site.x, z: site.z + 2 };
  owner.progress.farming.area = 'chrome-kingdom';
  owner.progress.metallicForge.upgrades.metallicCrystalDiscovery = 1;
  let rolled = 0;
  const world = createFarmingWorld({ stats: () => ({ damage: 800_000, attackRate: 1.7, moveSpeed: 14, attackRange: 1.5 }),
    random: () => .99, giantProbability: () => 0, metallicRandom: () => (++rolled, .01) });
  let richReward;
  for (let now = start; now < start + 35_000 && !richReward; now += 150) {
    world.advance([owner], now, (_id, reward) => {
      const result = awardCrystalBreak(owner.progress, reward, { now });
      assert.notEqual(result.event.type, 'error');
      if (reward.metallicRich) {
        const before = owner.progress.metallicForge.resources.chrome;
        assert.equal(result.progress.metallicForge.resources.chrome - before, 4);
        richReward = reward;
      }
      owner.progress = result.progress;
      return true;
    });
  }
  assert.ok(rolled > 0);
  assert.ok(richReward);
  assert.equal(richReward.areaId, 'chrome-kingdom');
  assert.equal(world.snapshot().crystals.find(crystal => crystal.id === richReward.crystalId).metallicRich, true);
});
