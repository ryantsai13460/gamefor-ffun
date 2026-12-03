import { formatHatchChance, hatchGroupChance, RARITY_SHOP_UPGRADES, rarityUpgradePreview } from './rarity-shop.js?v=20261203-5';

const labels = { shiny: 'Shiny', metallic: 'Metallic', giant: 'Giant' };

export function variantChanceLabel(records, group) {
  const { weight, total } = hatchGroupChance(records, group);
  return formatHatchChance(weight, total);
}

export function renderRarityShop(ui, { site, progress, position, level, onMark, onBuy, onHatch, odds }) {
  const { el, button, section, row, statLine, format, metric } = ui;
  const inRange = position && Math.hypot(position.x - site.x, position.z - site.z) <= site.radius;
  const area = section('Shiny Upgrade Shop', 'Keeper Opal · Sunstep Meadow');
  area.append(el('p', 'pv-summary', 'Improve hatch odds, pet movement, and resource pickup with permanent upgrades.'),
    row(button('Egg nursery', onHatch), ...(!inRange ? [button('Mark Opal’s shop', onMark, { primary: true })] : [])));

  const chances = el('dl', 'pv-workshop-stats pv-rare-odds');
  for (const [group, title] of Object.entries(labels)) metric(chances, title, variantChanceLabel(odds, group));
  area.append(el('h3', '', 'Your current hatch odds'), chances,
    el('p', 'pv-summary', 'Per egg with a random form. A combined form counts in each of its groups.'));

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
      card.append(statLine(`${format(plan.cost)} ${plan.currency === 'sunbeams' ? 'Gold' : plan.currency === 'crystals' ? 'Crystals' : 'Ascension'}`));
      if (plan.message && !plan.available) card.append(el('p', 'pv-summary', plan.message));
      card.append(button('Buy rank', () => onBuy(upgrade.id), { label: `Buy ${upgrade.name}`, primary: true, disabled: !plan.available }));
    }
    cards.append(card);
  }
  area.append(cards);
  return area;
}
