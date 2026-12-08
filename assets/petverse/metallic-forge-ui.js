import { METALLIC_PROFILES, METALLIC_TIERS, METALLIC_BY_ID, METALLIC_FORGE_UPGRADES, hasMetallicDiscovery, metallicCrystalChance,
  metallicForgePlan, metallicForgeUpgradePlan, metallicProfile, metallicProfileSummary } from './metallic-forge.js?v=20261207-4';
import { CHROMATIC_STONE_REGION, STONE_NAMES, stoneBalance } from './upgrade-stones.js?v=20261207-4';

export function renderMetallicForge(ui, { progress, position, speciesById, areaById, selection, nearForge, inChrome, canTravel,
  onRefresh, onCraft, onResearch, onTravel, onVisitMine, onInspect }) {
  const { el, section, button, statLine, row, select, format, petPortrait } = ui;
  const region = section(selection.view === 'collection' ? 'Metallic Index' : 'Metallic Forge', 'Chrome Kingdom');
  const collection = metallicProfileSummary(progress);
  region.classList.add('pv-forge');
  region.append(row(button(nearForge ? 'Forge station nearby' : inChrome ? 'Mark the forge' : 'Travel to Chrome Kingdom', onTravel,
    { disabled: nearForge || !canTravel }),
    ...[['collection', 'Collection'], ['craft', 'Transform'], ['research', 'Research']].map(([id, label]) =>
      button(label, () => { selection.view = id; onRefresh(); }, { pressed: selection.view === id }))));
  function meter(label, value, total) {
    const bar = el('progress', 'pv-forge-meter');
    bar.setAttribute('aria-label', label);
    bar.max = total;
    bar.value = value;
    return bar;
  }
  const finish = METALLIC_BY_ID.get(selection.profileId) || METALLIC_PROFILES[0];
  const chosen = progress.inventory.find(item => item.id === selection.petId) || progress.inventory[0];
  function depositRoute(tier) {
    const location = areaById.get(tier.areaId)?.label;
    return row(statLine(`${tier.resourceName} · ${location}`),
      button(`Visit ${location}`, () => onVisitMine(tier.areaId), { disabled: !canTravel }));
  }
  const previewSpecies = speciesById.get(chosen?.speciesId) || speciesById.values().next().value;
  const showPreview = (profile, species = previewSpecies, variant = chosen?.variant || 'normal') => {
    const card = el('article', 'pv-forge-specimen');
    card.dataset.metalTier = profile.tierId;
    card.append(petPortrait(species, variant, true, profile.id),
      el('div', 'pv-forge-specimen-copy'));
    card.lastElementChild.append(el('small', '', species.name), el('h3', '', profile.name),
      statLine('×' + format(profile.damageMultiplier) + ' base damage'),
      button('Inspect in 3D', () => onInspect(species, variant, profile.id)));
    return card;
  };
  const inventoryOptions = () => progress.inventory.map(pet => {
    const label = pet.nickname || speciesById.get(pet.speciesId)?.name || 'Companion';
    const material = metallicProfile(pet);
    return [pet.id, label + ' · ' + (material?.name || pet.variant) + ' · #' + pet.id.replace('pet-', '')];
  });
  const pickPet = () => select('Companion', chosen?.id, inventoryOptions(), id => {
    selection.petId = id;
    onRefresh();
  });
  function showCosts(cost, stoneCost) {
    const balances = progress.metallicForge?.resources || {};
    const names = new Map(METALLIC_TIERS.map(tier => [tier.resourceId, tier.resourceName]));
    names.set('sunbeams', 'Gold');
    names.set('crystals', 'Crystals');
    names.set('ascension', 'Ascension');
    const items = el('dl', 'pv-forge-costs');
    if (!cost) return items;
    const { resourceId, quantity, ...currency } = cost;
    const entries = [...Object.entries(currency), ...(resourceId ? [[resourceId, quantity]] : [])];
    for (const [id, amount] of entries) {
      const held = progress.wallet[id] ?? balances[id] ?? 0;
      items.append(el('dt', '', names.get(id) || id), el('dd', '', `${format(held)} / ${format(amount)}`));
      items.lastElementChild.dataset.complete = String(held >= amount);
    }
    if (stoneCost) {
      const held = stoneBalance(progress, stoneCost.stone);
      items.append(el('dt', '', STONE_NAMES[stoneCost.stone]), el('dd', '', `${format(held)} / ${format(stoneCost.amount)}`));
      items.lastElementChild.dataset.complete = String(held >= stoneCost.amount);
    }
    return items;
  }
  if (selection.view === 'research') {
    const richChance = new Intl.NumberFormat(undefined, { style: 'percent', maximumFractionDigits: 1 }).format(metallicCrystalChance(progress));
    region.append(statLine(`Metallic-rich deposits · ${richChance} per eligible respawn`));
    region.append(row(statLine('Earn Chromatic Stones from crystal breaks in Chromatic Paradise.'),
      button('Visit Chromatic Paradise', () => onVisitMine(CHROMATIC_STONE_REGION), { disabled: !canTravel })));
    const list = el('div', 'pv-cards');
    for (const upgrade of METALLIC_FORGE_UPGRADES) {
      const plan = metallicForgeUpgradePlan(progress, upgrade.id, { position });
      const card = el('article', 'pv-card');
      const rank = plan.rank ?? 0;
      const max = plan.maxRank ?? upgrade.costs?.length ?? 1;
      card.append(el('h3', '', upgrade.name), statLine(`Rank ${rank} / ${max}`), meter(upgrade.name + ' progress', rank, max));
      if (upgrade.description) card.append(el('p', 'pv-summary', upgrade.description));
      if (plan.current) card.append(statLine('Current · ' + plan.current));
      if (plan.next) card.append(statLine('Next · ' + plan.next));
      if (plan.cost) card.append(showCosts(plan.cost, plan.stoneCost));
      if (plan.message) card.append(el('p', 'pv-summary', plan.message));
      card.append(button(rank >= max ? 'Fully researched' : 'Research rank', () => onResearch(upgrade.id),
        { label: 'Research ' + upgrade.name, disabled: !(plan.available ?? plan.eligible) }));
      list.append(card);
    }
    region.append(list);
    return region;
  }
  if (selection.view === 'craft') {
    if (!chosen) {
      region.append(statLine('Collect a companion before using the forge.'));
      return region;
    }
    const costPlan = metallicForgePlan(progress, chosen.id, finish.id, { position });
    region.append(pickPet(), select('Finish', finish.id, METALLIC_PROFILES.map(profile =>
      [profile.id, String(profile.number).padStart(3, '0') + ' · ' + profile.name]), id => {
      selection.profileId = id;
      onRefresh();
    }), showPreview(finish), showCosts(costPlan.cost || costPlan.costs));
    region.append(depositRoute(METALLIC_TIERS.find(tier => tier.id === finish.tierId)));
    const requirements = el('ul', 'pv-list pv-forge-requirements');
    for (const requirement of costPlan.requirements || []) {
      const text = typeof requirement === 'string' ? requirement : requirement.label || requirement.text;
      if (text) requirements.append(el('li', '', typeof requirement.required === 'number' ?
        `${text} · ${format(requirement.current)} / ${format(requirement.required)}` : text));
      if (text && typeof requirement.met === 'boolean') requirements.lastElementChild.dataset.complete = String(requirement.met);
    }
    region.append(requirements);
    if (costPlan.message) region.append(el('p', 'pv-summary', costPlan.message));
    const craft = button('Transform companion', () => {
      const confirm = el('dialog', 'pv-dialog');
      confirm.setAttribute('aria-label', 'Confirm metallic transformation');
      confirm.append(el('h2', '', 'Apply ' + finish.name + '?'),
        el('p', 'pv-summary', 'The companion keeps its species, size, and equipment. This replaces its active finish. Your previous discoveries stay registered.'),
        showCosts(costPlan.cost || costPlan.costs),
        row(button('Cancel', () => confirm.close()), button('Confirm transformation', () => {
          confirm.close();
          onCraft(chosen.id, finish.id);
        }, { primary: true })));
      confirm.addEventListener('close', () => { confirm.remove(); if (craft.isConnected) craft.focus(); }, { once: true });
      document.querySelector('#petverse').append(confirm);
      confirm.showModal();
    }, { disabled: !(costPlan.available ?? costPlan.eligible), primary: true });
    region.append(craft);
    return region;
  }
  const tier = METALLIC_TIERS.find(item => item.id === selection.tierId) || METALLIC_TIERS[0];
  const found = new Map(collection.profiles.map(entry => [entry.id, entry]));
  region.append(statLine(`${format(collection.discovered)} / ${format(collection.total)} finishes · ${format(collection.combinations)} species and finish discoveries`),
    meter('Metallic finishes discovered', collection.discovered, collection.total),
    select('Metallic tier', tier.id, METALLIC_TIERS.map(item => {
      const details = collection.tiers.find(entry => entry.id === item.id);
      return [item.id, item.name + (details ? ` · ${details.discovered}/${details.total}` : '')];
    }), id => {
      selection.tierId = id;
      selection.profileId = METALLIC_PROFILES.find(profile => profile.tierId === id).id;
      onRefresh();
    }));
  region.append(depositRoute(tier));
  if (chosen) region.append(pickPet());
  const profiles = METALLIC_PROFILES.filter(profile => profile.tierId === tier.id);
  const open = profiles.find(profile => profile.id === finish.id) || profiles[0];
  const cards = el('div', 'pv-forge-index');
  for (const profile of profiles) {
    const entry = found.get(profile.id);
    const control = button(profile.name, () => {
      selection.profileId = profile.id;
      onRefresh();
    }, { key: 'forge-' + profile.id, pressed: profile.id === open.id });
    control.append(el('small', '', `${String(profile.number).padStart(3, '0')} · ${format(entry?.count)} species`));
    cards.append(control);
  }
  const recorded = hasMetallicDiscovery(progress, open.id, previewSpecies.id);
  const preview = showPreview(open);
  preview.lastElementChild.append(statLine(recorded ? 'Discovered for this species' : 'Preview · Undiscovered for this species'));
  region.append(cards, preview, button('View recipe', () => {
    selection.profileId = open.id;
    selection.view = 'craft';
    onRefresh();
  }));
  return region;
}
