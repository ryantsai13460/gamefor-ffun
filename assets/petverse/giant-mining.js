import { GIANT_CRYSTAL_MINE } from './special-biomes.js?v=20261207-3';
import { metallicDiscoveredSpecies } from './metallic-forge.js?v=20261207-4';
import { spendUpgradeStone, stoneBalance } from './upgrade-stones.js?v=20261207-4';

export const GIANT_MINE_ID = GIANT_CRYSTAL_MINE.id;
export const GIANT_MINE_REQUIREMENT = Object.freeze({ level: GIANT_CRYSTAL_MINE.level, rebirths: GIANT_CRYSTAL_MINE.rebirths });

const claimCost = Object.freeze({ fragments: 150, sunbeams: 1_500_000, crystals: 2600 });
const max = 1_000_000_000;
const upgrade = (id, name, effect, costs) => Object.freeze({
  id, name, effect, costs: Object.freeze(costs.map(([sunbeams, crystals]) => Object.freeze({ sunbeams, crystals })))
});
export const GIANT_MINING_EQUIPMENT = Object.freeze([
  upgrade('hammer', 'Vibration hammer', '+16% mining damage per rank.', [[36_000, 100], [650_000, 950], [2_700_000, 3000], [7_200_000, 7600]]),
  upgrade('drive', 'Paired flywheel', '+9% mining attack frequency per rank.', [[50_000, 120], [810_000, 1150], [3_250_000, 3700], [8_500_000, 9200]]),
  upgrade('sieve', 'Fragment sieve', '+1 fragment per extraction per rank.', [[80_000, 200], [1_000_000, 1600], [4_000_000, 5100]]),
  upgrade('survey', 'Resonance scanner', '+10% rare Giant deposit odds per rank.', [[105_000, 280], [1_500_000, 2000], [5_700_000, 6800]])
]);
const milestones = Object.freeze([
  [4, 50, 5], [10, 160, 8], [22, 360, 12], [40, 700, 18], [72, 1_300, 25], [120, 2_350, 40]
].map(([breaks, strikes, fragments], index) => Object.freeze({ level: index + 1, breaks, strikes, fragments })));
const equipmentById = new Map(GIANT_MINING_EQUIPMENT.map(item => [item.id, item]));
const equipmentStoneCosts = Object.freeze([
  Object.freeze({ stone: 'mythical', amount: 4 }), Object.freeze({ stone: 'mythical', amount: 8 }),
  Object.freeze({ stone: 'chromatic', amount: 3 }), Object.freeze({ stone: 'chromatic', amount: 6 })
]);
const count = (value, limit = max) => Number.isSafeInteger(value) ? Math.min(limit, Math.max(0, value)) : 0;

export function restoreGiantMining(value) {
  const breaks = count(value?.breaks);
  const strikes = count(value?.strikes);
  const achieved = milestones.filter(milestone => breaks >= milestone.breaks && strikes >= milestone.strikes).length;
  return {
    fragments: count(value?.fragments), breaks, strikes, milestone: count(value?.milestone, achieved),
    equipment: Object.fromEntries(GIANT_MINING_EQUIPMENT.map(item => [item.id, count(value?.equipment?.[item.id], item.costs.length)]))
  };
}

export const createGiantMining = () => restoreGiantMining();

export function canUseGiantMine(progress) {
  const { level, rebirths } = GIANT_MINE_REQUIREMENT;
  return (progress?.xp || 0) >= 12 * level * (level - 1) && (progress?.rebirths || 0) >= rebirths;
}

export function eligibleGiantSpecies(progress) {
  if (!progress) return [];
  const natural = (progress.variantDiscoveries || []).flatMap(key =>
    typeof key === 'string' && /^[a-z0-9-]+:titanium$/.test(key) ? [key.slice(0, -':titanium'.length)] : []);
  return [...new Set([...natural, ...metallicDiscoveredSpecies(progress, 'titanium')])].sort();
}

export function giantMiningStatus(progress) {
  const { equipment, ...mining } = restoreGiantMining(progress?.giantMining);
  const available = canUseGiantMine(progress);
  return {
    ...mining, available, nextMilestone: milestones[mining.milestone] || null,
    equipment: GIANT_MINING_EQUIPMENT.map(item => {
      const rank = equipment[item.id];
      const cost = item.costs[rank] || null;
      const stoneCost = cost ? equipmentStoneCosts[rank] : null;
      const stoneAffordable = Boolean(stoneCost && stoneBalance(progress, stoneCost.stone) >= stoneCost.amount);
      const eligible = available && Boolean(cost) && mining.milestone >= rank;
      return { id: item.id, name: item.name, rank, maxRank: item.costs.length, cost, stoneCost, stoneAffordable, eligible,
        effect: item.effect, requiresMilestone: rank };
    }),
    eligibleSpecies: eligibleGiantSpecies(progress), claimCost
  };
}

export function giantMiningModifiers(progress) {
  const owned = progress?.giantMining?.equipment;
  const rank = id => count(owned?.[id], equipmentById.get(id).costs.length);
  const hammer = rank('hammer');
  const drive = rank('drive');
  const sieve = rank('sieve');
  const survey = rank('survey');
  return { damage: 1 + .16 * hammer, rate: 1 + .09 * drive, fragments: sieve, discovery: 1 + .10 * survey,
    equipmentTier: Math.max(hammer, drive, sieve, survey) };
}

function remainingWallet(wallet, cost) {
  if (!Number.isSafeInteger(wallet?.sunbeams) || !Number.isSafeInteger(wallet?.crystals) ||
      wallet.sunbeams < cost.sunbeams || wallet.crystals < cost.crystals) return null;
  return { ...wallet, sunbeams: wallet.sunbeams - cost.sunbeams, crystals: wallet.crystals - cost.crystals };
}

export function prepareGiantMiningUpgrade(progress, id) {
  if (!canUseGiantMine(progress)) return { error: 'giant-mining-locked' };
  const item = equipmentById.get(id);
  if (!item) return { error: 'unknown-giant-equipment' };
  const mining = restoreGiantMining(progress.giantMining);
  const rank = mining.equipment[id];
  const cost = item.costs[rank];
  if (!cost) return { error: 'giant-equipment-maxed' };
  if (mining.milestone < rank) return { error: 'giant-equipment-milestone' };
  const wallet = remainingWallet(progress.wallet, cost);
  if (!wallet) return { error: 'giant-equipment-funds' };
  const stoneCost = equipmentStoneCosts[rank];
  const upgradeStones = spendUpgradeStone(progress, stoneCost);
  if (!upgradeStones) return { error: 'giant-equipment-stones' };
  mining.equipment[id]++;
  return { mining, wallet, stoneCost, upgradeStones };
}

export function prepareGiantFragmentClaim(progress, speciesId) {
  if (!canUseGiantMine(progress)) return { error: 'giant-mining-locked' };
  if (!eligibleGiantSpecies(progress).includes(speciesId)) return { error: 'giant-titanium-required' };
  const mining = restoreGiantMining(progress.giantMining);
  if (mining.fragments < claimCost.fragments) return { error: 'giant-fragments-short' };
  const wallet = remainingWallet(progress.wallet, claimCost);
  if (!wallet) return { error: 'giant-equipment-funds' };
  mining.fragments -= claimCost.fragments;
  return { mining, wallet, speciesId };
}

export function completeGiantMiningBreak(progress, { areaId, strikes, specialTier = 0 } = {}) {
  if (areaId !== GIANT_MINE_ID || !canUseGiantMine(progress) || !Number.isSafeInteger(strikes) || strikes < 1) return null;
  const mining = restoreGiantMining(progress.giantMining);
  const strikesEarned = Math.min(strikes, 64);
  mining.breaks = count(mining.breaks + 1);
  mining.strikes = count(mining.strikes + strikesEarned);
  let fragmentsEarned = 2 + giantMiningModifiers(progress).fragments + (specialTier >= 2 ? 1 : 0);
  let milestoneReached = null;
  for (const milestone of milestones.slice(mining.milestone)) {
    if (mining.breaks < milestone.breaks || mining.strikes < milestone.strikes) break;
    mining.milestone = milestone.level;
    fragmentsEarned += milestone.fragments;
    milestoneReached = milestone;
  }
  mining.fragments = count(mining.fragments + fragmentsEarned);
  return { mining, fragmentsEarned, strikesEarned, milestoneReached };
}
