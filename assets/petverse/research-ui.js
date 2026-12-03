import { RESEARCH_NPCS, RESEARCH_REALM } from './research-sites.js?v=20261203-3';
import { METAL_TRAITS, metalTrait, traitDescription } from './variant-research.js?v=20261203-3';

const locations = { research: 'Training Grounds', metals: 'Training Grounds', market: 'Wayfarer Market', quests: 'Wayfarer Market',
  fusion: 'Fusion Annex', upgrade: 'Wayfarer Market', endgame: RESEARCH_REALM.label, collection: 'Collector’s Court' };
const currencies = { sunbeams: 'Gold', crystals: 'Crystals', ascension: 'Ascension' };
const statuses = { active: 'In progress', ready: 'Ready to claim', claimed: 'Claimed', purchased: 'Purchased', locked: 'Locked' };

function amounts(value, format) {
  return Object.entries(currencies).filter(([key]) => value?.[key]).map(([key, label]) => `${format(value[key])} ${label}`);
}

export function renderResearchDirectory(ui, { introduced, onSelect }) {
  const { el, section, button, statLine } = ui;
  const area = section('Researchers and merchants');
  const cards = el('div', 'pv-cards pv-research-grid');
  for (const npc of RESEARCH_NPCS) {
    const card = el('article', 'pv-card pv-research-card');
    card.style.setProperty('--pv-npc-accent', npc.accent);
    card.append(statLine(npc.label), el('h3', '', npc.name), el('p', 'pv-summary', locations[npc.role] || 'Sunstep Meadow'),
      button(introduced?.includes(npc.id) ? 'View journal' : 'View details', () => onSelect(npc.id), { label: 'View ' + npc.label }));
    cards.append(card);
  }
  area.append(cards);
  return area;
}

export function renderResearchNpc(ui, { view, speciesById, upgradesById, onAction, onRoute, shortcuts, canRoute = true, nextRefresh }) {
  const { el, section, button, statLine, format, row } = ui;
  const { npc, dialogue, quests, offers, inRange } = view;
  const area = section(npc.name, npc.label + ' · ' + (locations[npc.role] || 'Sunstep Meadow'));
  area.classList.add('pv-npc-profile');
  area.style.setProperty('--pv-npc-accent', npc.accent);
  for (const line of dialogue) area.append(el('p', 'pv-summary pv-npc-dialogue', line));
  if (nextRefresh) area.append(statLine('New stock and daily tasks refresh at 00:00 UTC.'));
  if (!inRange) area.append(el('p', 'pv-summary', view.lock || 'Visit this character to accept quests, collect rewards, or shop.'),
    button('Show location', onRoute, { primary: true, disabled: !canRoute }));
  if (shortcuts.length) area.append(row(...shortcuts.map(([label, action]) => button(label, action))));

  const rewardLine = reward => [...amounts(reward, format),
    ...(reward?.pet ? [(speciesById.get(reward.pet.speciesId)?.name || 'Companion') + ' companion'] : []),
    ...(reward?.research === 'fusion-scholarship' ? ['+1 Crystal per successful fusion'] : []),
    ...(reward?.upgrade ? [upgradesById.get(reward.upgrade.id)?.name + ' rank ' + reward.upgrade.rank] : [])].join(' · ');
  const cards = el('div', 'pv-cards pv-research-grid');
  for (const quest of quests) {
    const card = el('article', 'pv-card pv-research-card');
    card.append(el('h4', '', quest.title), el('p', 'pv-summary', quest.description), statLine(quest.objective));
    if (quest.target > 0 && quest.status !== 'claimed') {
      const bar = el('progress', 'pv-progress');
      bar.max = quest.target;
      bar.value = Math.min(quest.target, quest.current || 0);
      bar.setAttribute('aria-label', quest.title + ' quest progress');
      card.append(bar, statLine(`${format(bar.value)} / ${format(bar.max)}`));
    }
    if (quest.message || statuses[quest.status]) card.append(statLine(quest.message || statuses[quest.status]));
    if (rewardLine(quest.reward)) card.append(statLine('Reward · ' + rewardLine(quest.reward)));
    if (['available', 'ready'].includes(quest.status)) {
      const step = quest.status === 'ready' ? 'claim' : 'accept';
      const title = step === 'claim' ? 'Claim ' : 'Accept ';
      card.append(button(title + 'quest', () => onAction(step, quest.id), { primary: true, label: title + quest.title, disabled: !inRange }));
    }
    cards.append(card);
  }
  area.append(el('h3', '', 'Quests'), cards);
  const shop = el('div', 'pv-cards pv-research-grid');
  for (const offer of offers) {
    const card = el('article', 'pv-card pv-research-card');
    card.append(el('h4', '', offer.title), el('p', 'pv-summary', offer.description), statLine(amounts(offer.cost, format).join(' · ')));
    if (rewardLine(offer.reward)) card.append(statLine('Includes · ' + rewardLine(offer.reward)));
    if (offer.message || statuses[offer.status]) card.append(statLine(offer.message || statuses[offer.status]));
    if (offer.status !== 'purchased') card.append(button('Buy', () => onAction('buy', offer.id),
      { label: 'Buy ' + offer.title, primary: true, disabled: !inRange || offer.status !== 'available' }));
    shop.append(card);
  }
  area.append(el('h3', '', 'Shop'), shop);
  return area;
}

export function renderVariantIndex(ui, { progress, index, active, onVariant, onResearch, onInspect, onTrack,
  onClaim, speciesById, giantPets, variantById, variantsFor, odds, achievements, filter, onFilter }) {
  const { el, section, button, statLine, format, row, select, percent, petPortrait } = ui;
  const giant = active === 'Giant Index';
  const area = section(active, giant ? `${format(index.giants.size)} Giant species registered · ${index.exclusive.size}/${giantPets.length} Aetherwatch Giants` :
    `${index.materialTiers}/${METAL_TRAITS.length} material tiers registered`);
  area.append(row(button(giant ? 'Giant research' : 'Metallic research', onResearch, { primary: true }),
    button(giant ? 'Find Dr. Lark' : 'Find Iona', onTrack),
    button(giant ? 'Metallic Index' : 'Giant Index', onVariant)));
  const summary = el('div', 'pv-cards pv-research-grid');
  if (!giant) {
    for (const trait of METAL_TRAITS) {
      const card = el('article', 'pv-card pv-research-card');
      const form = variantById.get(trait.id);
      card.style.setProperty('--pv-npc-accent', form.color);
      const current = metalTrait(form, progress.upgrades);
      const known = index.materials.get(trait.id).size;
      const standardChance = odds.filter(item => item.material === trait.id).reduce((sum, item) => sum + item.weight, 0) /
        odds.reduce((sum, item) => sum + item.weight, 0);
      card.append(el('h3', '', trait.name), statLine(`${format(known)} registered · ${percent.format(standardChance)} hatch chance`),
        el('p', 'pv-summary', `${trait.trait} · ${traitDescription(current)}`),
        button('View registered', () => onFilter(trait.id), { label: 'View registered ' + trait.name, pressed: filter === trait.id }));
      summary.append(card);
    }
  } else {
    const strength = .36 + (progress.upgrades.giantResonance || 0) * .14;
    area.append(statLine(`Resonance · +${percent.format(strength)} damage on every fourth landed crystal hit.`),
      el('p', 'pv-summary', 'Hatch an exclusive Giant at Aetherwatch Outpost from Level 10 and 3 rebirths.'));
  }
  area.append(summary);
  const choices = giant ? [['exclusive', 'Aetherwatch exclusives'], ['giant', 'All registered Giants']] :
    METAL_TRAITS.map(trait => [trait.id, trait.name]);
  area.append(select('Index entries', filter, choices, onFilter));
  const species = filter === 'exclusive' ? giantPets : [...(giant ? index.giants : index.materials.get(filter) || [])]
    .map(id => speciesById.get(id)).filter(Boolean).sort((first, second) => first.name.localeCompare(second.name));
  if (!species.length) area.append(el('p', 'pv-summary', 'No discoveries in this tier yet.'));
  const list = el('div', 'pv-cards pv-research-grid');
  const pageSize = 24;
  let page = 0;
  const pageStatus = statLine('');
  const previous = button('Previous entries', () => { page--; paintEntries(); });
  const next = button('Next entries', () => { page++; paintEntries(); });
  function paintEntries() {
    const first = page * pageSize;
    list.replaceChildren();
    for (const pet of species.slice(first, first + pageSize)) {
      const variants = variantsFor(pet.id).filter(form => giant ? form.size === 'giant' : form.material === filter);
      const appearance = variants[0]?.id || 'giant';
      const card = el('article', 'pv-card pv-research-card');
      const head = el('div', 'pv-card-head');
      head.append(petPortrait(pet, appearance, Boolean(variants.length)), el('h3', '', variants.length ? pet.name : 'Undiscovered Giant'));
      card.append(head, el('p', 'pv-summary', variants.length ? variants.map(variant => variant.name).join(' · ') : 'Giant Resonance Egg'));
      if (variants.length) card.append(button('Inspect', () => onInspect(pet, variants.map(form => form.id)), { label: 'Inspect ' + pet.name }));
      list.append(card);
    }
    previous.disabled = !page;
    next.disabled = first + pageSize >= species.length;
    pageStatus.textContent = `Page ${page + 1} of ${Math.ceil(species.length / pageSize)}`;
    if (document.activeElement === previous && previous.disabled) next.focus();
    else if (document.activeElement === next && next.disabled) previous.focus();
  }
  paintEntries();
  if (species.length > pageSize) area.append(row(previous, pageStatus, next));
  area.append(list);
  const rewards = section('Collection rewards');
  for (const item of achievements) rewards.append(el('h3', '', item.name), statLine(`${item.current}/${item.target} · ${item.reward} Ascension`),
    button(item.isClaimed ? 'Claimed' : 'Claim reward', () => onClaim(item.id), { label: 'Claim ' + item.name, disabled: !item.isReady }));
  return [area, rewards];
}
