import assert from 'node:assert/strict';
import test from 'node:test';
import { TRAVEL_BIOMES } from '../assets/petverse/biomes.js';
import { CRYSTAL_SITES } from '../assets/petverse/farming.js';
import { applyAction, awardCrystalBreak, bestiaryCollections, collectionMetrics, createProgress, EGGS, hatchOdds,
  magnetStats, petCombatStats, PETS, progression, restoreProgress, SPAWN, UPGRADES } from '../assets/petverse/model.js';
import { petForm } from '../assets/petverse/pet-forms.js';
import { formatHatchChance, hatchGroupChance, hatchVariantTable, hatchVariantWeights, RARITY_SHOP_UPGRADES,
  rarityUpgradePreview } from '../assets/petverse/rarity-shop.js';
import { RARITY_SHOP_SITE } from '../assets/petverse/research-sites.js';
import { ATLAS_EGGS, ATLAS_PETS } from '../assets/petverse/wildlife-atlas.js';

const at = 200_000;
const ordinary = 'sunmeadow';
const maximum = 4;
const forms = records => Object.fromEntries(records.map(record => [record.id, record]));
const base = hatchVariantWeights({});

function explorer() {
  const progress = createProgress();
  progress.xp = 12 * 14 * 13;
  progress.rebirths = 3;
  progress.wallet = { sunbeams: 500_000, crystals: 5000, ascension: 0 };
  progress.settings.autoEquip = false;
  return progress;
}

test('Metallic and Chromatic forms together are exactly one in two million ordinary base rolls', () => {
  const all = hatchVariantTable(base);
  const byId = forms(all);
  const metallic = hatchGroupChance(all, 'metallic');
  assert.equal(metallic.total, 2_000_000_000);
  assert.equal(metallic.weight * 2_000_000, metallic.total);
  assert.equal(formatHatchChance(metallic.weight, metallic.total), '1 in 2,000,000');
  assert.deepEqual(all.filter(row => row.groups.includes('metallic')).map(form => form.id).sort(),
    ['chrome', 'diamond', 'giant-titanium', 'gold', 'metallic', 'obsidian', 'shiny-chrome', 'titanium']);
  const ordered = ['metallic', 'chrome', 'gold', 'diamond', 'obsidian', 'titanium'].map(id => byId[id].weight);
  assert.ok(ordered.every((weight, index) => index === 0 || ordered[index - 1] > weight));
  assert.equal(byId.shiny.weight / metallic.total, .062);
  assert.equal(byId['shiny-giant'].weight / (byId.giant.weight + byId['shiny-giant'].weight), .03);
  assert.deepEqual(byId['shiny-giant'].groups, ['shiny', 'giant']);
  assert.ok(all.every(form => Number.isSafeInteger(form.weight) && form.weight > 0));
  const onlyGiant = hatchVariantWeights({ shinyLuck: 4, metallicLuck: 4, giantLuck: 4 }, { giantExclusive: true });
  assert.deepEqual(onlyGiant.map(form => form.id), ['giant']);
  assert.equal(hatchGroupChance(onlyGiant, 'giant').probability, 1);
});

test('each rank boosts its own traits, hybrids combine applicable bonuses once and maximum odds stay rare', () => {
  const pure = forms(base);
  const shiny = forms(hatchVariantWeights({ shinyLuck: maximum }));
  const metal = forms(hatchVariantWeights({ metallicLuck: maximum }));
  const giant = forms(hatchVariantWeights({ giantLuck: maximum }));
  const combined = hatchVariantWeights({ shinyLuck: maximum, metallicLuck: maximum, giantLuck: maximum });
  const together = forms(combined);
  assert.equal(shiny.giant.weight, pure.giant.weight);
  assert.equal(metal.shiny.weight, pure.shiny.weight);
  assert.equal(giant.chrome.weight, pure.chrome.weight);
  assert.equal(shiny['shiny-chrome'].weight, Math.round(pure['shiny-chrome'].weight * 1.6));
  assert.equal(metal['giant-titanium'].weight, Math.round(pure['giant-titanium'].weight * 2.2));
  assert.equal(giant['giant-titanium'].weight, Math.round(pure['giant-titanium'].weight * 1.8));
  assert.equal(together['giant-titanium'].weight, Math.round(pure['giant-titanium'].weight * 2.2 * 1.8));
  assert.equal(together['shiny-giant'].weight, Math.round(pure['shiny-giant'].weight * 1.6 * 1.8));
  assert.equal(combined.reduce((sum, form) => sum + form.weight, 0), 2_000_000_000);
  const max = hatchVariantWeights({ shinyLuck: maximum, metallicLuck: maximum, giantLuck: maximum, variantLuck: 3, seasonalInsight: 3 },
    { seasonal: true });
  assert.ok(hatchGroupChance(max, 'metallic').probability < 1 / 380_000);
  assert.ok(hatchGroupChance(max, 'giant').probability < .002);
  assert.ok(forms(max).normal.weight > 0);
});

test('normal, manual and automatic exact-ticket rolls can actually land each rare form', () => {
  const progress = explorer();
  progress.upgrades.autoHatch = 1;
  let lower = 0;
  for (const form of base) {
    for (const mode of ['manual', 'auto']) {
      const hatched = applyAction(progress, { type: 'hatch', eggId: ordinary, mode }, {
        now: at, random: () => 0, randomTicket(total) {
          assert.equal(total, 2_000_000_000);
          return lower + form.weight - 1;
        }
      });
      assert.equal(hatched.event.pets[0].variant, form.id);
      assert.equal(hatched.event.pets[0].speciesId, 'twigpup');
    }
    lower += form.weight;
  }
  assert.equal(lower, 2_000_000_000);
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
    progress.variantDiscoveries.push('twigpup:' + variant);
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
    for (const price of UPGRADES.find(item => item.id === id).costs) {
      const purchased = applyAction(progress, { type: 'upgrade', id });
      assert.equal(purchased.event.spent, price);
      progress = purchased.progress;
    }
  }
  assert.equal(progression(progress).capacity, 1620);
  assert.equal(ATLAS_EGGS.length, 20);
  assert.equal(ATLAS_PETS.length, 500);
  for (const egg of ATLAS_EGGS) {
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
  assert.equal(PETS.length, 1190);
  assert.equal(collectionMetrics(saved).bestiaryEggsCompleted, 20);
  assert.equal(bestiaryCollections(saved).reduce((sum, habitat) => sum + habitat.discovered, 0), 500);
  assert.equal(progression(saved).capacity, 1620);
});
