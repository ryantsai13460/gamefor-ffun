import assert from 'node:assert/strict';
import test from 'node:test';
import {
  advanceCrystalBuff, CRYSTAL_BUFFS, CRYSTAL_RESEARCH, crystalBuffReady, crystalMagnetBonuses, crystalResearchLuck,
  crystalResearchPreview, crystalRespawnMultiplier, crystalRewardMultiplier, crystalStrikeMultiplier, restoreCrystalBuffs
} from '../assets/petverse/crystal-research.js';
import { REGION_SURVEYS } from '../assets/petverse/biomes.js';
import { CRYSTAL_FAMILIES, CRYSTAL_SITES, createFarmingWorld } from '../assets/petverse/farming.js';
import { applyAction, createProgress, magnetStats, restoreProgress } from '../assets/petverse/model.js';
import { stoneCostForUpgrade } from '../assets/petverse/upgrade-stones.js';

const families = new Map(CRYSTAL_FAMILIES.map(item => [item.id, item]));
const starter = families.get('sun-glass');
const chrome = families.get('chrome-crystal');
const titanium = families.get('titanium-crystal');
const infinity = families.get('infinity-crystal');

test('Crystal Research uses real progression, stone costs, and exact rank previews', () => {
  const locked = applyAction(createProgress(), { type: 'upgrade', id: 'titaniumCrystalReward' });
  assert.equal(locked.event.type, 'error');
  let progress = createProgress();
  progress.xp = 1600;
  progress.rebirths = 4;
  progress.wallet.crystals = 1200;
  progress.upgradeStones = { mythical: 100, chromatic: 100 };
  for (const research of CRYSTAL_RESEARCH) {
    const cost = stoneCostForUpgrade(research, 0);
    const before = progress.upgradeStones[cost.stone];
    const bought = applyAction(progress, { type: 'upgrade', id: research.id });
    assert.equal(bought.event.type, 'upgrade', research.id);
    progress = bought.progress;
    assert.equal(progress.upgradeStones[cost.stone], before - cost.amount);
    assert.equal(progress.wallet.crystals, 1200);
    assert.equal(progress.upgrades[research.id], 1);
  }
  assert.equal(crystalResearchPreview('exoticCrystalLuck', 3), '+1.8 percentage points Exotic chance');
  assert.equal(crystalResearchPreview('crystalRespawn', 9), '-32% respawn delay');
  assert.equal(crystalStrikeMultiplier(progress, starter), 1.1);
  assert.equal(crystalStrikeMultiplier(progress, chrome), 1.25);
  assert.equal(crystalStrikeMultiplier(progress, infinity), 1.43);
  assert.equal(crystalRewardMultiplier(progress, starter, 2), 1.30);
  assert.equal(crystalRewardMultiplier(progress, titanium, 0), 1.34);
  assert.equal(crystalRewardMultiplier(progress, infinity, 0), 1.30);
  assert.equal(crystalRespawnMultiplier(progress), .92);
  assert.deepEqual(crystalResearchLuck(progress), { exotic: .006, metallic: .012 });
  assert.deepEqual(crystalMagnetBonuses(progress), { range: .8, speed: 2 });
  const initialMagnet = magnetStats({ ...createProgress(), rebirths: progress.rebirths });
  assert.equal(Math.round((magnetStats(progress).radius - initialMagnet.radius) * 10), 8);
  assert.equal(magnetStats(progress).speed, initialMagnet.speed + 2);
});

test('each Crystal Buff earns a real charge, survives save reload, and expires only according to elapsed gameplay', () => {
  let profile = createProgress();
  profile.stats.crystalsDestroyed = 24;
  profile.stats.specialCrystalsDestroyed = 8;
  profile.story.accepted = ['signal-under-sunstep'];
  profile.story.claimed = ['signal-under-sunstep'];
  profile.surveyed = REGION_SURVEYS.slice(0, 3).map(survey => survey.id);
  profile.upgrades.crystalGold = 4;
  for (const buff of CRYSTAL_BUFFS) {
    const before = crystalBuffReady(profile, buff.id);
    assert.ok(before > 0, buff.id);
    const action = { type: 'activate-crystal-buff', id: buff.id };
    const activated = applyAction(profile, action);
    assert.equal(activated.event.type, 'crystal-buff-activated', buff.id);
    let owner = activated.progress;
    assert.equal(crystalBuffReady(owner, buff.id), before - 1);
    assert.equal(applyAction(owner, action).event.type, 'error');
    assert.equal(restoreProgress(JSON.parse(JSON.stringify(owner))).crystalBuffs.remainingMs, buff.durationMs);
    const untouched = advanceCrystalBuff(owner, 0);
    assert.equal(untouched, owner);
    owner = advanceCrystalBuff(owner, 1000);
    assert.equal(owner.crystalBuffs.remainingMs, buff.durationMs - 1000);
    const expired = advanceCrystalBuff(owner, owner.crystalBuffs.remainingMs);
    assert.equal(expired.crystalBuffs.active, null);
    assert.equal(crystalBuffReady(expired, buff.id), before - 1);
    profile = expired;
  }
  assert.deepEqual(restoreCrystalBuffs({ active: 'invalid', remainingMs: Infinity, used: { extra: 5 } }),
    restoreCrystalBuffs());
});

test('real hits, rewards, and cooldowns apply active Crystal Research and a selected buff once', () => {
  const progress = createProgress();
  progress.stats.crystalsDestroyed = 12;
  Object.assign(progress.upgrades, { crystalDamage: 2, crystalGold: 2, crystalRespawn: 2 });
  const activated = applyAction(progress, { type: 'activate-crystal-buff', id: 'crystal-power' }).progress;
  const world = createFarmingWorld({ stats: () => ({ damage: 30, attackRate: 2, moveSpeed: 8 }),
    random: () => 1 });
  activated.farming.policy = 'nearest';
  const owner = { id: 'solo', position: { x: 0, z: 11 }, progress: activated };
  const rewards = [];
  const events = [];
  let brokeAt;
  for (let now = 0; now < 3000 && brokeAt === undefined; now += 50) {
    const result = world.advance([owner], now, (id, reward) => rewards.push({ id, ...reward }));
    events.push(...result.filter(event => event.crystalId === 'sunstep-1'));
    if (result.some(event => event.type === 'break' && event.crystalId === 'sunstep-1')) brokeAt = now;
  }
  assert.equal(starter.maxHealth, 190);
  assert.equal(starter.gold, 30);
  assert.deepEqual(events.filter(event => event.type === 'damage').map(event => event.damage), [46, 46, 46, 46, 6]);
  assert.equal(events.find(event => event.type === 'break').gold, 37);
  assert.equal(rewards[0].gold, 37);
  assert.equal(rewards[0].petId, activated.equipped[0]);
  const snapshot = world.snapshot().crystals.find(crystal => crystal.id === 'sunstep-1');
  assert.equal(snapshot.readyAt, brokeAt + Math.round(starter.respawnMs * .84));
});

test('all ten new mineral types have authored sites and balanced gains capped for the room snapshot', () => {
  const authored = new Set(CRYSTAL_SITES.map(site => site.familyId));
  const additions = [...families.values()].filter(item => [
    'rainbow-crystal', 'chrome-crystal', 'titanium-crystal', 'galaxy-crystal', 'chromatic-crystal', 'ancient-crystal',
    'mechanical-energy-crystal', 'colossal-exotic-crystal', 'celestial-crystal', 'infinity-crystal'
  ].includes(item.id));
  assert.equal(additions.length, 10);
  assert.equal(new Set(additions.map(item => item.shape)).size, 10);
  for (const item of additions) {
    assert.ok(authored.has(item.id), item.id);
    assert.ok(item.maxHealth > item.baseHealth && item.maxHealth <= 5_000_000, item.id);
    assert.ok(item.gold > item.baseGold && item.gold <= 1_000_000, item.id);
  }
  assert.ok(infinity.maxHealth > Math.max(...additions.filter(item => item !== infinity).map(item => item.maxHealth)));
});

test('each crystal buff changes its documented authoritative effect without cross-bonus stacking', () => {
  let profile = createProgress();
  profile.stats.crystalsDestroyed = 24;
  profile.stats.specialCrystalsDestroyed = 8;
  profile.story.claimed = ['signal-under-sunstep'];
  profile.surveyed = REGION_SURVEYS.slice(0, 3).map(survey => survey.id);
  profile.upgrades.crystalDamage = 4;
  const effects = {
    'crystal-power': state => assert.equal(crystalStrikeMultiplier(state, starter), 1.75),
    'crystal-fortune': state => assert.equal(crystalRewardMultiplier(state, starter, 0), 1.4),
    'exotic-discovery': state => assert.equal(crystalResearchLuck(state).exotic, .02),
    'rapid-respawn': state => assert.equal(crystalRespawnMultiplier(state), .75),
    'magnetic-energy': state => assert.deepEqual(crystalMagnetBonuses(state), { range: 1.5, speed: 3 }),
    'titanium-power': state => {
      assert.equal(crystalStrikeMultiplier(state, titanium), 1.85);
      assert.equal(crystalStrikeMultiplier(state, starter), 1.4);
    }
  };
  for (const [id, compare] of Object.entries(effects)) {
    const activated = applyAction(profile, { type: 'activate-crystal-buff', id });
    assert.equal(activated.event.type, 'crystal-buff-activated');
    compare(activated.progress);
  }
});

test('Metallic research changes a verified advanced-field respawn without replacing its site ID', () => {
  const site = CRYSTAL_SITES.find(item => item.areaId === 'cybernetic-empire');
  for (const rank of [0, 1]) {
    const progress = createProgress();
    progress.xp = 1600;
    progress.rebirths = 4;
    progress.upgrades.metallicCrystalLuck = rank;
    progress.farming.policy = 'nearest';
    const world = createFarmingWorld({ stats: () => ({ damage: 25_000, attackRate: 2, moveSpeed: 8 }),
      random: () => .037 });
    const owner = { id: 'solo', progress, position: { x: site.x, z: site.z + 2.4 } };
    let broken;
    for (let now = 0; now <= 4500 && !broken; now += 50) {
      broken = world.advance([owner], now, () => true).find(event => event.type === 'break' && event.crystalId === site.id);
    }
    assert.ok(broken);
    const snapshot = world.snapshot().crystals.find(crystal => crystal.id === site.id);
    const resumed = world.advance([], snapshot.readyAt).find(event => event.type === 'respawn' && event.crystalId === site.id);
    assert.equal(resumed.familyId, rank ? chrome.id : site.familyId);
    assert.equal(resumed.specialTier, rank ? 1 : 0);
  }
});
