import assert from 'node:assert/strict';
import test from 'node:test';
import { createProgress, applyAction, awardCrystalBreak, exchangePets, petCombatStats, PETS, restoreProgress, SPAWN } from '../assets/petverse/model.js';
import { CRYSTAL_FAMILIES, CRYSTAL_SITES } from '../assets/petverse/farming.js';
import { eligibleGiantSpecies, giantMiningStatus } from '../assets/petverse/giant-mining.js';
import { GIANT_CRYSTAL_MINE, GIANT_MINE_STATION, METALLIC_FORGE_SITE } from '../assets/petverse/special-biomes.js';
import { addMetallicDiscovery, hasMetallicDiscovery, metallicDamageMultiplier, metallicDepositTier,
  metallicForgePlan, metallicForgeUpgradePlan, metallicProfile, metallicProfileSummary,
  METALLIC_FORGE_UPGRADES, METALLIC_PROFILES, METALLIC_TIERS } from '../assets/petverse/metallic-forge.js';
import { METALLIC_SPECIES } from '../assets/petverse/metallic-roster.js';

const at = 1_800_000_000_000;
const forge = { now: at, position: METALLIC_FORGE_SITE };

function funded() {
  const state = createProgress();
  state.xp = 12 * 15 * 14;
  state.rebirths = 5;
  state.wallet = { sunbeams: 2_000_000, crystals: 10_000, ascension: 20 };
  state.upgradeStones = { mythical: 1_000, chromatic: 1_000 };
  return state;
}

test('the entire Metallic collection is uniquely authored and the permanent roster matches eligible species', () => {
  assert.equal(METALLIC_PROFILES.length, 100);
  assert.equal(METALLIC_PROFILES.filter(finish => finish.baseForm).length, 5);
  assert.equal(new Set(METALLIC_PROFILES.map(finish => finish.id)).size, 100);
  assert.equal(new Set(METALLIC_PROFILES.map(finish => JSON.stringify(finish.appearance))).size, 100);
  assert.ok(METALLIC_PROFILES.every(finish => finish.recipe.quantity > 0 && finish.recipe.sunbeams > 0));
  assert.deepEqual(METALLIC_PROFILES.map(finish => finish.number), Array.from({ length: 100 }, (_, index) => index + 1));
  assert.deepEqual(METALLIC_TIERS.map(tier => METALLIC_PROFILES.filter(finish => finish.tierId === tier.id).length), Array(10).fill(10));
  assert.equal(METALLIC_PROFILES.at(-1).id, 'absolute-eternal');
  assert.deepEqual(new Set(METALLIC_SPECIES), new Set(PETS.map(pet => pet.id)));
});

test('every recipe can be earned in order and all 14 researches buy only their documented ranks', () => {
  let state = funded();
  const fabricate = (type, fields) => applyAction(state, { type, ...fields }, forge);
  const store = (receipt, expected) => {
    assert.equal(receipt.event.type, expected, receipt.event.message);
    state = receipt.progress;
  };
  for (const tier of METALLIC_TIERS) {
    const site = CRYSTAL_SITES.find(site => metallicDepositTier(site)?.id === tier.id);
    assert.ok(site, tier.id);
    const rankBefore = state.metallicForge.resources[tier.id];
    const mined = awardCrystalBreak(state, { crystalId: site.id, areaId: site.areaId, petId: 'pet-1', gold: 10 }, { now: at });
    assert.equal(mined.event.type, 'crystal-break', tier.id);
    assert.equal(mined.event.metallicFragments.resourceId, tier.resourceId);
    assert.ok(mined.progress.metallicForge.resources[tier.id] > rankBefore);
    state = mined.progress;
    // Simulate the quantities earned from repeated breaks before testing all
    // purchase combinations. A separate real break above validates each source.
    state.metallicForge.resources[tier.id] = 1000;
    const research = tier.id + 'Research';
    for (const finish of METALLIC_PROFILES.filter(finish => finish.tierId === tier.id)) {
      while ((state.metallicForge.upgrades[research] || 0) < finish.recipe.researchRank) {
        store(fabricate('metallic-research', { id: research }), 'metallic-researched');
      }
      const plan = metallicForgePlan(state, 'pet-1', finish.id, forge);
      assert.equal(plan.available, true, finish.id + ' ' + plan.message);
      const old = state;
      const receipt = fabricate('metallic-craft', { petId: 'pet-1', profileId: finish.id, confirm: true });
      store(receipt, 'metallic-crafted');
      assert.equal(receipt.event.freshVariant, true);
      assert.equal(receipt.event.pet.id, 'pet-1');
      assert.equal(receipt.event.pet.speciesId, 'twigpup');
      assert.equal(receipt.event.pet.variant, 'normal');
      assert.equal(receipt.event.pet.metallicId, finish.id);
      assert.equal(old.wallet.sunbeams - state.wallet.sunbeams, plan.cost.sunbeams);
      assert.equal(old.wallet.crystals - state.wallet.crystals, plan.cost.crystals);
      assert.equal(old.metallicForge.resources[tier.id] - state.metallicForge.resources[tier.id], plan.cost.quantity);
      assert.deepEqual(state.upgradeStones, old.upgradeStones);
    }
  }
  for (const item of METALLIC_FORGE_UPGRADES.filter(item => !item.tierId)) {
    for (let rank = 0; rank < item.maxRank; rank++) {
      const plan = metallicForgeUpgradePlan(state, item.id, forge);
      assert.equal(plan.rank, rank);
      assert.ok(plan.next);
      const { stone, amount } = plan.stoneCost;
      const held = state.upgradeStones[stone];
      const denied = applyAction({ ...state, upgradeStones: { ...state.upgradeStones, [stone]: amount - 1 } },
        { type: 'metallic-research', id: item.id }, forge);
      assert.equal(denied.event.code, 'metallic-requirement');
      assert.match(denied.event.message, /Requires .*Stone/);
      const purchased = fabricate('metallic-research', { id: item.id });
      store(purchased, 'metallic-researched');
      assert.deepEqual(purchased.event.stoneCost, plan.stoneCost);
      assert.equal(state.upgradeStones[stone], held - amount);
    }
    assert.equal(metallicForgeUpgradePlan(state, item.id, forge).code, 'metallic-research-complete');
  }
  const restored = restoreProgress(state, { now: at, strict: true });
  assert.equal(restored.inventory[0].metallicId, 'absolute-eternal');
  assert.equal(restored.metallicForge.crafted, 100);
  assert.equal(metallicProfileSummary(restored).discovered, 100);
  assert.ok(METALLIC_PROFILES.every(finish => hasMetallicDiscovery(restored, finish.id, 'twigpup')));
  assert.ok(METALLIC_PROFILES.every(finish => !hasMetallicDiscovery(restored, finish.id, 'sundrop')));
  assert.equal(metallicProfileSummary(restored).tiers.length, 10);
});

test('Forge confirmation, progression, station, submitted balances, and single active material are enforced', () => {
  let state = funded();
  const command = { type: 'metallic-craft', petId: 'pet-1', profileId: 'silver', confirm: true,
    wallet: { sunbeams: Infinity }, resources: { chrome: 99 } };
  assert.equal(applyAction(state, command, forge).event.code, 'metallic-requirement');
  assert.equal(applyAction(state, { ...command, confirm: false }, forge).event.code, 'metallic-unconfirmed');
  state.metallicForge.resources.chrome = 100;
  assert.equal(applyAction(state, command, { ...forge, position: SPAWN }).event.code, 'metallic-forge-distance');
  assert.equal(applyAction(state, { ...command, petId: 'pet-999' }, forge).event.code, 'metallic-selection');
  const early = createProgress();
  const site = CRYSTAL_SITES.find(site => metallicDepositTier(site)?.id === 'chrome');
  assert.equal(awardCrystalBreak(early, { crystalId: site.id, areaId: site.areaId, gold: 10 }, { now: at }).event.type, 'error');
  state.inventory[0] = { ...state.inventory[0], variant: 'titanium' };
  const titanium = petCombatStats(state.inventory[0], state);
  const crafted = applyAction(state, command, forge);
  state = crafted.progress;
  const converted = state.inventory[0];
  assert.equal(metallicProfile(converted).id, 'silver');
  assert.equal(converted.variant, 'titanium');
  assert.ok(petCombatStats(converted, state).damage < titanium.damage / 3);
  assert.equal(applyAction(state, command, forge).event.code, 'metallic-already-active');
  state.inventory[0] = { ...converted, metallicId: 'injected-invalid' };
  const saved = restoreProgress(state);
  assert.equal(saved.inventory[0].metallicId, undefined);
  assert.equal(metallicProfile(saved.inventory[0]).id, 'titanium');
});

test('the history keeps legacy Metallics, scales Giants without stacking, and survives a trade of an owned finish', () => {
  const state = funded();
  state.inventory[0] = { ...state.inventory[0], variant: 'giant' };
  state.discovered.push('leafbright');
  state.variantDiscoveries.push('twigpup:titanium', 'twigpup:giant-chromatic');
  const before = restoreProgress(state);
  assert.equal(hasMetallicDiscovery(before, 'titanium', 'twigpup'), true);
  assert.equal(hasMetallicDiscovery(before, 'titanium', 'leafbright'), false);
  const base = metallicDamageMultiplier(before, before.inventory[0]);
  before.metallicForge = addMetallicDiscovery(before.metallicForge, 'absolute-eternal', 'twigpup');
  const improved = metallicDamageMultiplier(before, before.inventory[0]);
  assert.ok(improved > base && improved < 110);
  const equipped = { ...before.inventory[0], metallicId: 'absolute-eternal' };
  assert.equal(metallicDamageMultiplier(before, equipped), 110 * 1.30);
  const hardest = Math.max(...CRYSTAL_FAMILIES.map(family => family.maxHealth));
  const strongest = Math.max(...PETS.map(species => petCombatStats({ speciesId: species.id, variant: 'giant',
    metallicId: 'absolute-eternal' }, before).damage));
  assert.ok(hardest > strongest * 2);

  const trader = funded();
  trader.equipped = [];
  trader.inventory[0] = { ...trader.inventory[0], metallicId: 'silver' };
  state.equipped = [];
  state.inventory[0] = { ...state.inventory[0], variant: 'normal' };
  const receipt = exchangePets(trader, state, { firstIds: ['pet-1'], secondIds: ['pet-1'] }, { now: at });
  assert.equal(receipt.event.type, 'trade');
  assert.equal(receipt.second.inventory[0].metallicId, 'silver');
  assert.equal(hasMetallicDiscovery(receipt.second, 'silver', 'twigpup'), true);
});

test('only confirmed mining advances Giant fragments and a forged matching Titanium unlocks a paid claim', () => {
  const state = funded();
  const site = CRYSTAL_SITES.find(entry => entry.areaId === GIANT_CRYSTAL_MINE.id);
  const atMine = { now: at, position: GIANT_MINE_STATION };
  const packet = { type: 'claim-giant-fragments', speciesId: 'twigpup', fragments: 9999 };
  const cost = giantMiningStatus(state).claimCost;
  let current = state;
  for (let count = 0; current.giantMining.fragments < cost.fragments && count < 100; count++) {
    const mined = awardCrystalBreak(current, { crystalId: site.id, areaId: site.areaId, petId: 'pet-1', gold: 10,
      miningStrikes: 10 }, { now: at });
    assert.equal(mined.event.mining.strikesEarned, 10);
    current = mined.progress;
  }
  assert.ok(current.giantMining.fragments >= cost.fragments);
  assert.equal(applyAction(current, packet, atMine).event.code, 'giant-titanium-required');
  current.inventory[0] = { ...current.inventory[0], metallicId: 'titanium' };
  current = restoreProgress(current, { now: at, strict: true });
  assert.ok(eligibleGiantSpecies(current).includes('twigpup'));
  assert.equal(applyAction(current, packet, { now: at, position: SPAWN }).event.code, 'giant-mining-distance');
  const finished = applyAction(current, packet, atMine);
  assert.equal(finished.event.type, 'giant-claimed', finished.event.message);
  assert.equal(finished.event.fromFragments, true);
  assert.equal(finished.event.pet.variant, 'giant');
  assert.equal(finished.progress.giantMining.fragments, current.giantMining.fragments - cost.fragments);
  assert.equal(finished.progress.wallet.sunbeams, current.wallet.sunbeams - cost.sunbeams);
});
