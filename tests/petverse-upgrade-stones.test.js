import assert from 'node:assert/strict';
import test from 'node:test';
import { CRYSTAL_SITES } from '../assets/petverse/farming.js';
import { applyAction, awardCrystalBreak, createProgress, rebirthPlan, REBIRTH_ALTAR, restoreProgress } from '../assets/petverse/model.js';
import { CHROMATIC_STONE_REGION, stoneCostForUpgrade } from '../assets/petverse/upgrade-stones.js';

const starterSite = CRYSTAL_SITES.find(site => site.areaId === 'sunstep');
const paradiseSite = CRYSTAL_SITES.find(site => site.areaId === CHROMATIC_STONE_REGION);
const breakAt = (progress, site, specialTier = 0) => awardCrystalBreak(progress,
  { crystalId: site.id, areaId: site.areaId, gold: 20, crystals: 1, specialTier }, { now: 10_000 });

test('a new player mines a Mythical Stone and buys a first damage rank with exactly that stone', () => {
  const progress = createProgress();
  const upgrade = { type: 'upgrade', id: 'petDamage', cost: 0, stoneCost: { stone: 'mythical', amount: 0 } };
  assert.equal(applyAction(progress, upgrade).event.code, 'insufficient-upgrade-stones');
  assert.equal(applyAction(progress, { type: 'crystal-break', crystalId: starterSite.id }).event.type, 'error');
  const mined = breakAt(progress, starterSite);
  assert.equal(mined.event.type, 'crystal-break');
  assert.deepEqual(mined.event.stonesEarned, { mythical: 1, chromatic: 0 });
  assert.deepEqual(progress.upgradeStones, { mythical: 0, chromatic: 0 });

  const loaded = restoreProgress(JSON.parse(JSON.stringify(mined.progress)));
  const rated = applyAction(loaded, upgrade);
  assert.deepEqual(rated.event.stoneCost, { stone: 'mythical', amount: 1 });
  assert.equal(rated.progress.upgrades.petDamage, 1);
  assert.deepEqual(rated.progress.wallet, loaded.wallet);
  assert.deepEqual(rated.progress.upgradeStones, { mythical: 0, chromatic: 0 });
  assert.equal(applyAction(rated.progress, upgrade).event.code, 'insufficient-upgrade-stones');
});

test('advanced ranks require Chromatic Stones and Paradise pay is guaranteed on an ordinary break', () => {
  const progress = createProgress();
  const upgrade = { type: 'upgrade', id: 'galaxyCrystalResearch' };
  assert.equal(breakAt(progress, paradiseSite).event.type, 'error');
  progress.xp = 12 * 8 * 7;
  progress.rebirths = 2;
  progress.upgradeStones.mythical = 100;
  const refused = applyAction(progress, upgrade);
  assert.equal(refused.event.message, 'Requires 1 Chromatic Stone.');
  assert.equal(refused.progress, progress);

  const paradise = breakAt(progress, paradiseSite);
  assert.deepEqual(paradise.event.stonesEarned, { mythical: 2, chromatic: 1 });
  assert.equal(breakAt(progress, starterSite, 2).event.stonesEarned.chromatic, 1);
  const bought = applyAction(paradise.progress, upgrade);
  assert.equal(bought.progress.upgrades.galaxyCrystalResearch, 1);
  assert.deepEqual(bought.progress.upgradeStones, { mythical: 102, chromatic: 0 });
  assert.equal(bought.event.currency, 'chromatic');
});

test('old save ranks and balances survive Stone migration and a rebirth keeps unspent Stones', () => {
  const progress = createProgress();
  progress.xp = 1200;
  progress.upgrades.petDamage = 2;
  progress.wallet = { sunbeams: 7000, crystals: 300, ascension: 10 };
  delete progress.upgradeStones;
  const restored = restoreProgress(progress);
  assert.deepEqual(restored.upgradeStones, { mythical: 0, chromatic: 0 });
  assert.equal(restored.upgrades.petDamage, 2);
  assert.deepEqual(restored.wallet, progress.wallet);

  restored.upgradeStones = { mythical: 5, chromatic: 4 };
  const plan = rebirthPlan(restored);
  assert.ok(plan.available);
  const reborn = applyAction(restored, { type: 'rebirth', confirm: true }, { position: REBIRTH_ALTAR });
  assert.equal(reborn.event.type, 'rebirth');
  assert.deepEqual(reborn.progress.upgradeStones, { mythical: 5, chromatic: 4 });
  assert.equal(reborn.progress.upgrades.petDamage, 2);
  assert.deepEqual(restoreProgress({ ...restored, upgradeStones: { mythical: -2, chromatic: Infinity } }).upgradeStones,
    { mythical: 0, chromatic: 0 });
  assert.deepEqual(stoneCostForUpgrade({ level: 3 }, 3), { stone: 'chromatic', amount: 13 });
});
