import { HATCH_TICKETS, METALLIC_HATCH_TIERS, petForm, VARIANTS } from './pet-forms.js?v=20261207-1';
import { RARITY_SHOP_SITE } from './research-sites.js?v=20261203-5';
import { isChromaticMaterial } from './appearance-labels.js?v=20261207-1';
import { formatStoneCost, stoneBalance, stoneCostForUpgrade } from './upgrade-stones.js?v=20261207-4';

const isMetalTier = form => Object.hasOwn(METALLIC_HATCH_TIERS, form.id);

export const HATCH_VARIANT_GROUPS = Object.freeze([
  { id: 'shiny', label: 'Shiny forms' },
  { id: 'metallic', label: 'Standard Metallic forms' },
  { id: 'chromatic', label: 'Chromatic forms' },
  { id: 'giant', label: 'Giant forms' }
].map(Object.freeze));

const standardHatchIntervals = [1600, 1250, 950, 700];

const upgrade = (id, name, amount, effect, level, currency, costs, description) => Object.freeze({
  id, name, effect, amount, level, currency, costs: Object.freeze(costs), description, group: 'Shiny Shop', shop: true
});
export const RARITY_SHOP_UPGRADES = Object.freeze([
  upgrade('shinyLuck', 'Shiny Luck', .15, 'luck', 2, 'sunbeams', [160, 430, 950, 1800],
    'Adds 15% of the original Shiny hatch weight per rank.'),
  upgrade('metallicLuck', 'Metallic Luck', .30, 'luck', 4, 'crystals', [12, 28, 60, 115],
    'Adds 30% of the original weight per rank to Chrome, Gold, Diamond, Obsidian, and Titanium.'),
  upgrade('giantLuck', 'Giant Luck', .20, 'luck', 5, 'crystals', [14, 36, 72, 130],
    'Adds 20% of the original discovery chance per rank to eligible Giant Crystal spawns.'),
  upgrade('hatchPace', 'Hatch Speed', .10, 'pace', 2, 'sunbeams', [120, 360, 810, 1550],
    'Increases hatching rate by 10% per rank, which shortens the wait between egg hatches.'),
  upgrade('companionPace', 'Pet Movement Speed', .10, 'speed', 2, 'sunbeams', [135, 380, 840, 1620],
    'Increases companion travel speed between crystals by 10% per rank.'),
  upgrade('collectPace', 'Collection Speed', .10, 'pace', 2, 'sunbeams', [145, 405, 875, 1680],
    'Increases the speed at which the magnet pulls in Gold and Crystal rewards by 10% per rank.')
]);

const upgradeById = new Map(RARITY_SHOP_UPGRADES.map(item => [item.id, item]));
const standardForms = Object.freeze(VARIANTS.filter(form => form.weight > 0));
const giantOnly = Object.freeze([Object.freeze({ ...petForm('giant'), weight: 1 })]);
export const GIANT_CRYSTAL_TICKETS = 25_000_000;
const money = { sunbeams: 'Gold', crystals: 'Crystals' };
const integerFormat = new Intl.NumberFormat('en-US');
const percentFormat = new Intl.NumberFormat('en-US', { style: 'percent', maximumFractionDigits: 3 });

function rankOf(upgrades, id, limit) {
  const rank = upgrades?.[id];
  return Number.isInteger(rank) ? Math.min(limit, Math.max(0, rank)) : 0;
}

export function rarityShopMultiplier(upgrades, id) {
  const item = upgradeById.get(id);
  return item ? 1 + item.amount * rankOf(upgrades, id, item.costs.length) : 1;
}

export function hatchInterval(upgrades) {
  const rank = rankOf(upgrades, 'hatchSpeed', standardHatchIntervals.length - 1);
  const rate = Math.round(rarityShopMultiplier(upgrades, 'hatchPace') * 100);
  return Math.ceil(standardHatchIntervals[rank] * 100 / rate);
}

function groupsFor(form) {
  return [...(isMetalTier(form) ? ['metallic'] : []), ...(isChromaticMaterial(form.material) ? ['chromatic'] : []),
    ...(form.shiny ? ['shiny'] : []), ...(form.size === 'giant' ? ['giant'] : [])];
}

export function giantCrystalChance(upgrades) {
  const weight = 5 + rankOf(upgrades, 'giantLuck', upgradeById.get('giantLuck').costs.length);
  return { weight, total: GIANT_CRYSTAL_TICKETS, probability: weight / GIANT_CRYSTAL_TICKETS };
}

export function hatchVariantWeights(upgrades, { seasonal = false, giantExclusive = false } = {}) {
  if (giantExclusive) return giantOnly;
  const bonus = 100 + rankOf(upgrades, 'variantLuck', 3) * 20 + (seasonal ? rankOf(upgrades, 'seasonalInsight', 3) * 15 : 0);
  const shiny = Math.round(rarityShopMultiplier(upgrades, 'shinyLuck') * 100);
  const metallic = Math.round(rarityShopMultiplier(upgrades, 'metallicLuck') * 100);
  if (bonus === 100 && shiny === 100 && metallic === 100) return standardForms;
  const boosted = standardForms.slice(1).map(form => ({ ...form, weight: form.weight * bonus *
    (form.shiny ? shiny : isMetalTier(form) ? metallic : 100) / 10_000 }));
  // Upgrades spend tickets from Normal, so every boosted chance is measured against the same total.
  const remaining = HATCH_TICKETS - boosted.reduce((total, form) => total + form.weight, 0);
  return [{ ...VARIANTS[0], weight: remaining }, ...boosted];
}

export function hatchVariantTable(records) {
  const total = records.reduce((count, form) => count + form.weight, 0);
  return records.map(form => {
    const groups = groupsFor(form);
    return { ...form, groups, group: groups[0] || (form.id === 'normal' ? 'normal' : 'other'),
      total, probability: form.weight / total };
  });
}

export function hatchGroupChance(records, group) {
  let weight = 0;
  let total = 0;
  for (const form of records) {
    total += form.weight;
    if ((form.groups || groupsFor(form)).includes(group)) weight += form.weight;
  }
  return { weight, total, probability: total ? weight / total : 0 };
}

export function formatHatchChance(weight, total) {
  if (!(weight > 0 && total > 0)) return 'Unavailable';
  if (weight === total) return 'Guaranteed';
  const oneIn = total / weight;
  if (Number.isInteger(oneIn)) return '1 in ' + integerFormat.format(oneIn);
  if (weight * 100 <= total) return '≈ 1 in ' + integerFormat.format(Math.round(oneIn));
  return percentFormat.format(weight / total);
}

export function nearRarityShop(position) {
  return Number.isFinite(position?.x) && Number.isFinite(position?.z) &&
    Math.hypot(position.x - RARITY_SHOP_SITE.x, position.z - RARITY_SHOP_SITE.z) <= RARITY_SHOP_SITE.radius;
}

function previewEffect(progress, item, rank) {
  if (item.effect === 'luck') {
    if (item.id === 'giantLuck') {
      const { weight, total } = giantCrystalChance({ ...progress.upgrades, giantLuck: rank });
      return formatHatchChance(weight, total) + ' per eligible crystal';
    }
    const odds = hatchVariantWeights({ ...progress.upgrades, [item.id]: rank });
    const group = item.id.slice(0, -'Luck'.length);
    const { weight, total } = hatchGroupChance(odds, group);
    return formatHatchChance(weight, total);
  }
  if (item.id === 'hatchPace') return (hatchInterval({ ...progress.upgrades, hatchPace: rank }) / 1000) + ' s between hatches';
  const bonus = Math.round(item.amount * rank * 100);
  return bonus ? '+' + bonus + '% rate' : 'Base rate';
}

export function rarityUpgradePreview(progress, id, { position, level = 1 } = {}) {
  const item = upgradeById.get(id);
  if (!item) return null;
  const maxRank = item.costs.length;
  const rank = rankOf(progress.upgrades, id, maxRank);
  const cost = item.costs[rank];
  const stoneCost = cost === undefined ? null : stoneCostForUpgrade(item, rank);
  let code;
  let message = 'Ready to purchase.';
  if (cost === undefined) { code = 'upgrade-complete'; message = 'This upgrade is complete.'; }
  else if (level < item.level) { code = 'upgrade-locked'; message = 'Requires Level ' + item.level + '.'; }
  else if ((progress.wallet?.[item.currency] || 0) < cost) {
    code = 'insufficient-' + item.currency;
    message = 'Requires ' + integerFormat.format(cost) + ' ' + money[item.currency] + '.';
  } else if (!nearRarityShop(position)) {
    code = 'rarity-shop-distance';
    message = 'Visit ' + RARITY_SHOP_SITE.name + ' to purchase this upgrade.';
  } else if (stoneCost && stoneBalance(progress, stoneCost.stone) < stoneCost.amount) {
    code = 'insufficient-upgrade-stones';
    message = 'Requires ' + formatStoneCost(stoneCost) + '.';
  }
  return { id, rank, maxRank, level: item.level, currency: item.currency, cost, stoneCost, code, message, available: !code,
    current: previewEffect(progress, item, rank), next: rank < maxRank ? previewEffect(progress, item, rank + 1) : null };
}
