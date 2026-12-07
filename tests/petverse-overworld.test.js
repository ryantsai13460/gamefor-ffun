import assert from 'node:assert/strict';
import test from 'node:test';
import { biomeAt, expeditionDestination, isExpeditionLand, mayEnterExpeditionBiome, meetsBiomeProgression,
  OVERWORLD_BIOMES, OVERWORLD_SURVEYS } from '../assets/petverse/biomes.js';
import { createFarmingWorld, CRYSTAL_SITES, farmingAreaAt } from '../assets/petverse/farming.js';
import { achievementStatus, applyAction, awardCrystalBreak, collectEligibleDrops, createProgress,
  restoreProgress, SPAWN } from '../assets/petverse/model.js';

const expeditionProgress = () => ({ ...createProgress(), xp: 240, rebirths: 1 });

test('Overworld islands require authorized portals and retain connected legacy land', () => {
  const explorer = expeditionProgress();
  for (const area of OVERWORLD_BIOMES) {
    assert.deepEqual(expeditionDestination(createProgress(), area.id), area.arrival);
    const arrival = expeditionDestination(explorer, area.id);
    assert.equal(biomeAt(arrival).id, area.id);
    assert.equal(mayEnterExpeditionBiome(explorer, arrival.x, arrival.z, SPAWN), false);
    assert.equal(mayEnterExpeditionBiome(explorer, arrival.x, arrival.z - 1, arrival), true);
    assert.equal(meetsBiomeProgression({ ...explorer, xp: 12 * area.level * (area.level - 1) - 1 }, area.id), false);
    assert.equal(isExpeditionLand(area.survey.x, area.survey.z), true);
    const sites = CRYSTAL_SITES.filter(site => site.areaId === area.id);
    assert.equal(sites.length, 5);
    assert.equal(new Set(sites.map(site => site.familyId)).size, 2);
    assert.ok(sites.every(site => farmingAreaAt(site)?.id === area.id));
  }
  assert.equal(mayEnterExpeditionBiome(explorer, 32, 11, { x: 31, z: 11 }), true);
});

test('each landmark has an in-range, gated reward that survives reload without duplicate claims', () => {
  let progress = expeditionProgress();
  assert.deepEqual(restoreProgress({ ...progress, surveyed: undefined }).surveyed, []);
  for (const landmark of OVERWORLD_SURVEYS) {
    const action = { type: 'survey-landmark', id: landmark.id };
    assert.equal(applyAction(createProgress(), action, { position: landmark }).event.code, 'landmark-out-of-range');
    assert.equal(applyAction(progress, action, { position: SPAWN }).event.code, 'landmark-out-of-range');
    const surveyed = applyAction(progress, action, { position: landmark });
    assert.equal(surveyed.event.type, 'landmark-surveyed');
    assert.equal(surveyed.progress.wallet.crystals - progress.wallet.crystals, landmark.crystals);
    progress = restoreProgress(JSON.parse(JSON.stringify(surveyed.progress)));
    const repeated = applyAction(progress, action, { position: landmark });
    assert.equal(repeated.event.code, 'landmark-recorded');
    assert.strictEqual(repeated.progress, progress);
  }
  const goal = achievementStatus(progress).find(item => item.id === 'overworld-surveyor');
  assert.equal(goal.isReady, true);
  const claimed = applyAction(progress, { type: 'claim', achievementId: goal.id });
  assert.equal(claimed.event.ascension, goal.reward);
  assert.equal(applyAction(claimed.progress, { type: 'claim', achievementId: goal.id }).event.code, 'achievement-claimed');
});

test('assigned pets farm and pay Gold in each area even when their owner loads or travels elsewhere', () => {
  for (const area of OVERWORLD_BIOMES) {
    const progress = expeditionProgress();
    progress.upgrades.remoteMagnet = 1;
    const assigned = applyAction(progress, { type: 'farm-settings', settings: { area: area.id } });
    const owner = { id: 'host', position: SPAWN, progress: restoreProgress(assigned.progress) };
    const world = createFarmingWorld({ stats: () => ({ damage: 42, attackRate: 1.8, moveSpeed: 7 }), random: () => 1 });
    const events = [];
    const award = (_, reward) => {
      const result = awardCrystalBreak(owner.progress, reward, { now: reward.now });
      assert.equal(result.event.type, 'crystal-break');
      owner.progress = result.progress;
      return true;
    };
    // Give the same team time to work through the stronger deposits.
    for (let now = 0; now <= 60_000 && owner.progress.wallet.sunbeams <= progress.wallet.sunbeams; now += 100) {
      if (now === 3500) owner.position = OVERWORLD_BIOMES[(OVERWORLD_BIOMES.indexOf(area) + 1) % OVERWORLD_BIOMES.length].arrival;
      events.push(...world.advance([owner], now, award));
      owner.progress = collectEligibleDrops(owner.progress, { now, position: owner.position, autoOnly: true }).progress;
    }
    assert.ok(events.some(event => event.type === 'damage' && event.areaId === area.id), area.label);
    assert.ok(events.some(event => event.type === 'break' && event.areaId === area.id), area.label);
    assert.ok(owner.progress.wallet.sunbeams > progress.wallet.sunbeams, area.label);
    assert.equal(owner.progress.farming.area, area.id);
  }
});
