export const STONE_NAMES = Object.freeze({ mythical: 'Mythical Stones', chromatic: 'Chromatic Stones' });
export const CHROMATIC_STONE_REGION = 'chromatic-paradise';
const maxStones = 1_000_000_000;

export function stoneBalance(progress, stone) {
  const amount = progress?.upgradeStones?.[stone];
  return Number.isSafeInteger(amount) ? Math.min(maxStones, Math.max(0, amount)) : 0;
}

export function restoreUpgradeStones(value) {
  const progress = { upgradeStones: value };
  return { mythical: stoneBalance(progress, 'mythical'), chromatic: stoneBalance(progress, 'chromatic') };
}

export function stoneCostForUpgrade(upgrade, rank = 0) {
  const chromatic = upgrade.level >= 7 || upgrade.rebirths >= 2 || (upgrade.level >= 3 && rank >= 3);
  const tier = chromatic ? Math.max(0, (upgrade.level || 1) - 7) : Math.floor(((upgrade.level || 1) - 1) / 2);
  return { stone: chromatic ? 'chromatic' : 'mythical', amount: 1 + tier + (rank + 1) * rank };
}

export function formatStoneCost({ stone, amount }, format = String) {
  const name = STONE_NAMES[stone];
  return `${format(amount)} ${amount === 1 ? name.slice(0, -1) : name}`;
}

export function spendUpgradeStone(progress, cost) {
  if (!cost || !Object.hasOwn(STONE_NAMES, cost.stone) || !Number.isSafeInteger(cost.amount) || cost.amount < 1) return null;
  const balance = restoreUpgradeStones(progress.upgradeStones);
  if (balance[cost.stone] < cost.amount) return null;
  balance[cost.stone] -= cost.amount;
  return balance;
}

export function awardUpgradeStones(progress, site, specialTier) {
  const balance = restoreUpgradeStones(progress.upgradeStones);
  const mythical = 1 + Number(site.areaId !== 'sunstep') + Number(specialTier >= 2);
  const chromatic = Number(site.areaId === CHROMATIC_STONE_REGION) + (specialTier === 3 ? 2 : Number(specialTier === 2));
  const upgradeStones = { mythical: Math.min(maxStones, balance.mythical + mythical),
    chromatic: Math.min(maxStones, balance.chromatic + chromatic) };
  return { upgradeStones, stonesEarned: { mythical: upgradeStones.mythical - balance.mythical,
    chromatic: upgradeStones.chromatic - balance.chromatic } };
}
