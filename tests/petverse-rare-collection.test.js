import assert from 'node:assert/strict';
import test from 'node:test';
import { TRAVEL_BIOMES } from '../assets/petverse/biomes.js';
import { CRYSTAL_SITES } from '../assets/petverse/farming.js';
import { applyAction, awardCrystalBreak, bestiaryCollections, collectionMetrics, createProgress, EGGS, hatchOdds,
  magnetStats, petCombatStats, PETS, progression, restoreProgress, SPAWN, UPGRADES } from '../assets/petverse/model.js';
import { HATCH_TICKETS, METALLIC_HATCH_TIERS, petForm } from '../assets/petverse/pet-forms.js';
import { formatHatchChance, giantCrystalChance, hatchGroupChance, hatchVariantTable, hatchVariantWeights, RARITY_SHOP_UPGRADES,
  rarityUpgradePreview } from '../assets/petverse/rarity-shop.js';
import { RARITY_SHOP_SITE } from '../assets/petverse/research-sites.js';
import { FLAGSHIP_PETS } from '../assets/petverse/special-families.js';
import { ATLAS_EGGS, ATLAS_PETS } from '../assets/petverse/wildlife-atlas.js';
import { stoneCostForUpgrade } from '../assets/petverse/upgrade-stones.js';

const at = 200_000;
const ordinary = 'sunmeadow';
const maximum = 4;
const forms = records => Object.fromEntries(records.map(record => [record.id, record]));
const base = hatchVariantWeights({});

function explorer() {
  const progress = createProgress();
  progress.xp = 12 * 14 * 13;
  progress.rebirths = 3;
  progress.wallet = { sunbeams: 25_000_000, crystals: 5000, ascension: 0 };
  progress.upgradeStones = { mythical: 1000, chromatic: 1000 };
  progress.settings.autoEquip = false;
  return progress;
}

test('the five base Metallic tiers share an exact one in two million with Chromatic separate', () => {
  const all = hatchVariantTable(base);
  const byId = forms(all);
  const metallic = hatchGroupChance(all, 'metallic');
  const chromatic = hatchGroupChance(all, 'chromatic');
  assert.equal(metallic.total, HATCH_TICKETS);
  assert.equal(metallic.weight * 2_000_000, metallic.total);
  assert.equal(formatHatchChance(metallic.weight, metallic.total), '1 in 2,000,000');
  assert.deepEqual(all.filter(row => row.groups.includes('metallic')).map(form => form.id), Object.keys(METALLIC_HATCH_TIERS));
  for (const [id, percentage] of Object.entries({ chrome: 70, gold: 20, diamond: 7, obsidian: 2.5, titanium: .5 })) {
    assert.equal(byId[id].weight * 100, metallic.weight * percentage);
  }
  assert.deepEqual(byId.chromatic.groups, ['chromatic']);
  assert.equal(chromatic.weight * 50_000_000, chromatic.total);
  assert.equal(byId.shiny.weight / metallic.total, .062);
  assert.equal(hatchGroupChance(all, 'giant').weight, 0);
  assert.ok(all.every(form => Number.isSafeInteger(form.weight) && form.weight > 0));
  const onlyGiant = hatchVariantWeights({ shinyLuck: 4, metallicLuck: 4, giantLuck: 4 }, { giantExclusive: true });
  assert.deepEqual(onlyGiant.map(form => form.id), ['giant']);
  assert.equal(hatchGroupChance(onlyGiant, 'giant').probability, 1);
});

test('upgrades preserve exact metallic proportions and only boost relevant live pools', () => {
  const pure = forms(base);
  const shiny = forms(hatchVariantWeights({ shinyLuck: maximum }));
  const metal = forms(hatchVariantWeights({ metallicLuck: maximum }));
  assert.equal(shiny.shiny.weight, pure.shiny.weight * 1.6);
  assert.equal(shiny.chrome.weight, pure.chrome.weight);
  assert.equal(metal.shiny.weight, pure.shiny.weight);
  assert.equal(metal.chromatic.weight, pure.chromatic.weight);
  assert.equal(metal.titanium.weight, pure.titanium.weight * 2.2);
  assert.strictEqual(hatchVariantWeights({ giantLuck: maximum }), base);
  assert.equal(giantCrystalChance({}).probability, 1 / 5_000_000);
  assert.equal(giantCrystalChance({ giantLuck: maximum }).probability, 9 / 25_000_000);
  for (let variantLuck = 0; variantLuck <= 3; variantLuck++) {
    for (let seasonalInsight = 0; seasonalInsight <= 3; seasonalInsight++) {
      const max = hatchVariantWeights({ shinyLuck: maximum, metallicLuck: maximum, variantLuck, seasonalInsight }, { seasonal: true });
      assert.equal(max.reduce((sum, form) => sum + form.weight, 0), HATCH_TICKETS);
      const total = hatchGroupChance(max, 'metallic').weight;
      const weights = forms(max);
      for (const [id, percentage] of Object.entries(METALLIC_HATCH_TIERS)) {
        assert.ok(Number.isSafeInteger(weights[id].weight));
        assert.equal(weights[id].weight * 100, total * percentage);
      }
      assert.ok(weights.normal.weight > 0);
    }
  }
});

test('normal, manual and automatic exact-ticket rolls can actually land each rare form', () => {
  const progress = explorer();
  progress.upgrades.autoHatch = 1;
  let lower = 0;
  for (const form of base) {
    for (const mode of ['manual', 'auto']) {
      const hatched = applyAction(progress, { type: 'hatch', eggId: ordinary, mode }, {
        now: at, random: () => 0, randomTicket(total) {
          assert.equal(total, HATCH_TICKETS);
          return lower + form.weight - 1;
        }
      });
      assert.equal(hatched.event.pets[0].variant, form.id);
      assert.equal(hatched.event.pets[0].speciesId, 'twigpup');
    }
    lower += form.weight;
  }
  assert.equal(lower, HATCH_TICKETS);
  assert.strictEqual(hatchOdds(progress, ordinary).pool, EGGS.find(egg => egg.id === ordinary).pool);
});

test('the Shiny Upgrade Shop charges exact earned prices, obeys position and persists all six capped ranks', () => {
  let progress = explorer();
  const low = createProgress();
  assert.equal(applyAction(low, { type: 'upgrade', id: 'shinyLuck' }, { position: RARITY_SHOP_SITE }).event.code, 'upgrade-locked');
  assert.equal(rarityUpgradePreview(progress, 'metallicLuck', { position: RARITY_SHOP_SITE, level: 14 }).current, '1 in 2,000,000');
  for (const upgrade of RARITY_SHOP_UPGRADES) {
    assert.equal(applyAction(progress, { type: 'upgrade', id: upgrade.id }, { position: SPAWN }).event.code, 'rarity-shop-distance');
    for (const [rank, price] of upgrade.costs.entries()) {
      const preview = rarityUpgradePreview(progress, upgrade.id, { position: RARITY_SHOP_SITE, level: 14 });
      assert.equal(preview.rank, rank);
      assert.equal(preview.cost, price);
      assert.notEqual(preview.current, preview.next);
      const receipt = applyAction(progress, { type: 'upgrade', id: upgrade.id }, { position: RARITY_SHOP_SITE });
      assert.equal(receipt.event.type, 'upgrade');
      assert.equal(receipt.progress.wallet[upgrade.currency], progress.wallet[upgrade.currency] - price);
      const stoneCost = stoneCostForUpgrade(upgrade, rank);
      assert.deepEqual(receipt.event.stoneCost, stoneCost);
      assert.equal(receipt.progress.upgradeStones[stoneCost.stone], progress.upgradeStones[stoneCost.stone] - stoneCost.amount);
      progress = restoreProgress(receipt.progress);
    }
    assert.equal(progress.upgrades[upgrade.id], upgrade.costs.length);
    const extra = applyAction(progress, { type: 'upgrade', id: upgrade.id }, { position: RARITY_SHOP_SITE });
    assert.equal(extra.event.code, 'upgrade-complete');
    assert.strictEqual(extra.progress, progress);
  }
});

test('purchased hatch, collection and pet movement speeds affect actual delays and combat travel', () => {
  const normal = explorer();
  const applicant = { ...normal, upgrades: { ...normal.upgrades, hatchSpeed: 3 } };
  let faster = applicant;
  for (const id of ['hatchPace', 'companionPace', 'collectPace']) {
    for (let rank = 0; rank < maximum; rank++) {
      faster = applyAction(faster, { type: 'upgrade', id }, { position: RARITY_SHOP_SITE }).progress;
    }
  }
  assert.equal(progression(faster).hatchInterval, 500);
  const hatched = applyAction(faster, { type: 'hatch', eggId: ordinary }, { now: at, random: () => 0 });
  assert.equal(hatched.progress.hatchReadyAt, at + progression(faster).hatchInterval);
  assert.equal(applyAction(hatched.progress, { type: 'hatch', eggId: ordinary }, { now: at + 499 }).event.code, 'hatch-cooldown');
  assert.ok(petCombatStats(faster.inventory[0], faster).moveSpeed > petCombatStats(normal.inventory[0], normal).moveSpeed);
  const site = CRYSTAL_SITES[0];
  const broken = { crystalId: site.id, areaId: site.areaId, gold: 20, crystals: 1 };
  const oldDrop = awardCrystalBreak(normal, broken, { now: at }).event.drop;
  const quickDrop = awardCrystalBreak(faster, broken, { now: at }).event.drop;
  assert.ok(magnetStats(faster).speed > magnetStats(normal).speed);
  assert.ok(quickDrop.readyAt < oldDrop.readyAt);
  assert.equal(quickDrop.sunbeams, oldDrop.sunbeams);
});

test('Shiny and Shiny Chrome awaken as collectible Shiny Giants without losing their prior discoveries', () => {
  for (const variant of ['shiny', 'shiny-chrome']) {
    const progress = explorer();
    progress.inventory[0].variant = variant;
    progress.variantDiscoveries.push('twigpup:' + variant, 'twigpup:titanium');
    const receipt = applyAction(progress, { type: 'awaken-giant', petId: 'pet-1', confirm: true });
    assert.equal(receipt.event.pet.variant, 'shiny-giant');
    const form = petForm(receipt.event.pet.variant);
    assert.equal(form.shiny, true);
    assert.equal(form.size, 'giant');
    const saved = restoreProgress(receipt.progress);
    assert.ok(saved.variantDiscoveries.includes('twigpup:' + variant));
    assert.equal(collectionMetrics(saved)['shiny-giant'], 1);
    assert.equal(collectionMetrics(saved).giantSpecies, 1);
  }
});

test('all 500 Wildlife Atlas pets can be earned from their paid eggs and survive a large save', () => {
  let progress = explorer();
  for (const id of ['capacity', 'habitatAnnex', 'habitatReserve', 'wildlifeVault']) {
    const upgrade = UPGRADES.find(item => item.id === id);
    for (const rank of upgrade.costs.keys()) {
      const purchased = applyAction(progress, { type: 'upgrade', id });
      assert.deepEqual(purchased.event.stoneCost, stoneCostForUpgrade(upgrade, rank));
      progress = purchased.progress;
    }
  }
  assert.equal(progression(progress).capacity, 1620);
  assert.equal(ATLAS_EGGS.length, 20);
  assert.equal(ATLAS_PETS.length, 500);
  for (const planned of ATLAS_EGGS) {
    const egg = EGGS.find(item => item.id === planned.id);
    const position = TRAVEL_BIOMES.find(biome => biome.id === egg.biomeId)?.egg || SPAWN;
    const total = egg.pool.reduce((sum, pet) => sum + pet.weight, 0);
    let offset = 0;
    for (const candidate of egg.pool) {
      const draws = [(offset + .5) / total, 0];
      const hatched = applyAction(progress, { type: 'hatch', eggId: egg.id }, {
        now: Math.max(at, progress.hatchReadyAt), position, random: () => draws.shift()
      });
      assert.equal(hatched.event.type, 'hatch', egg.id + ': ' + hatched.event.message);
      assert.equal(hatched.event.pets[0].speciesId, candidate.speciesId);
      assert.equal(hatched.event.spent, egg.cost);
      offset += candidate.weight;
      progress = hatched.progress;
    }
  }
  const saved = restoreProgress(JSON.parse(JSON.stringify(progress)));
  assert.equal(saved.inventory.length, 501);
  assert.equal(PETS.length, 1190 + FLAGSHIP_PETS.length);
  assert.equal(collectionMetrics(saved).bestiaryEggsCompleted, 20);
  assert.equal(bestiaryCollections(saved).reduce((sum, habitat) => sum + habitat.discovered, 0), 500);
  assert.equal(progression(saved).capacity, 1620);
});
