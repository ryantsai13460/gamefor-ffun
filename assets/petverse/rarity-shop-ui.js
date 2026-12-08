import { formatHatchChance, giantCrystalChance, hatchGroupChance, HATCH_VARIANT_GROUPS, RARITY_SHOP_UPGRADES,
  rarityUpgradePreview } from './rarity-shop.js?v=20261207-4';
import { formatStoneCost, stoneBalance } from './upgrade-stones.js?v=20261207-4';

export function variantChanceLabel(records, group) {
  const { weight, total } = hatchGroupChance(records, group);
  return formatHatchChance(weight, total);
}

export function renderRarityShop(ui, { site, progress, position, level, onMark, onBuy, onHatch, odds }) {
  const { el, button, section, row, statLine, format, metric } = ui;
  const inRange = position && Math.hypot(position.x - site.x, position.z - site.z) <= site.radius;
  const area = section('Shiny Upgrade Shop', 'Keeper Opal · Sunstep Meadow');
  area.append(el('p', 'pv-summary', 'Spend Stones earned from crystal breaks alongside Gold or Crystals to improve hatch odds, pet movement, and resource pickup.'),
    row(button('Egg nursery', onHatch), ...(!inRange ? [button('Mark Opal’s shop', onMark, { primary: true })] : [])));

  const chances = el('dl', 'pv-workshop-stats pv-rare-odds');
  for (const { id, label } of HATCH_VARIANT_GROUPS) {
    if (id !== 'giant') metric(chances, label, variantChanceLabel(odds, id));
  }
  const giant = giantCrystalChance(progress.upgrades);
  metric(chances, 'Giant Crystal · per eligible mined respawn', formatHatchChance(giant.weight, giant.total));
  area.append(el('h3', '', 'Your current hatch odds'), chances,
    el('p', 'pv-summary', 'Egg odds apply to eggs with a random form. Giant Crystal odds apply to eligible respawns in Level 3+ fields.'));

  const cards = el('div', 'pv-cards');
  for (const upgrade of RARITY_SHOP_UPGRADES) {
    const plan = rarityUpgradePreview(progress, upgrade.id, { position, level });
    const card = el('article', 'pv-card pv-rarity-upgrade');
    card.append(el('h3', '', upgrade.name), el('p', 'pv-summary', upgrade.description));
    const rank = el('progress', 'pv-progress');
    rank.max = plan.maxRank;
    rank.value = plan.rank;
    rank.setAttribute('aria-label', `${upgrade.name} rank`);
    card.append(rank, statLine(`Rank ${format(plan.rank)} / ${format(plan.maxRank)}`));
    const steps = el('dl', 'pv-workshop-stats');
    metric(steps, 'Current', plan.current);
    if (plan.next) metric(steps, 'Next rank', plan.next);
    card.append(steps);
    if (plan.rank >= plan.maxRank) card.append(statLine('Fully upgraded'));
    else {
      const currency = plan.currency === 'sunbeams' ? 'Gold' : 'Crystals';
      card.append(statLine(`${format(plan.cost)} ${currency} · ${formatStoneCost(plan.stoneCost, format)}`),
        statLine(`You have ${formatStoneCost({ ...plan.stoneCost, amount: stoneBalance(progress, plan.stoneCost.stone) }, format)}.`));
      if (plan.message && !plan.available) card.append(el('p', 'pv-summary', plan.message));
      card.append(button('Buy rank', () => onBuy(upgrade.id), { label: `Buy ${upgrade.name}`, primary: true, disabled: !plan.available }));
    }
    cards.append(card);
  }
  area.append(cards);
  return area;
}
