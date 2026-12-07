import { RESEARCH_NPCS, RESEARCH_REALM } from './research-sites.js?v=20261203-5';
import { discoveryIndex } from './variant-research.js?v=20261207-1';
import { formatStoneCost, spendUpgradeStone, stoneBalance, stoneCostForUpgrade } from './upgrade-stones.js?v=20261207-4';

export const RESEARCH_HUB_ACTIONS = Object.freeze(['research-hub']);
export const RESEARCH_HUB_STEPS = Object.freeze(['talk', 'accept', 'claim', 'buy']);

const quests = {
  'giant-pet-researcher': [{
    id: 'giant-field-notes', title: 'Footprints in the meadow',
    description: 'Register a Giant form in your journal. A Giant form counts even if it later leaves your inventory.',
    source: 'giantForms', target: 1, objective: 'Giant species registered', reward: { crystals: 25, ascension: 1 }
  }, {
    id: 'giant-range-study', title: 'Crystals under pressure',
    description: 'Record successful crystal breaks after opening this study.',
    source: 'crystalsDestroyed', target: 40, trackNew: true, objective: 'Crystals broken',
    requires: { quest: 'giant-field-notes', level: 6 }, reward: { sunbeams: 1800, crystals: 40, ascension: 1 }
  }],
  'metallic-specialist': [{
    id: 'metal-samples', title: 'Metals of the meadow',
    description: 'Register three Metallic or Chromatic specimens. A species counts once for each finish you discover on it.',
    source: 'metalForms', target: 3, objective: 'Metallic and Chromatic specimens registered', reward: { crystals: 18, sunbeams: 300 }
  }],
  'traveling-merchant': [{
    id: 'trail-receipts', title: 'Supplies for the road',
    description: 'Collect eight resources after accepting. Pickups from both gathering nodes and crystal drops count.',
    source: 'resourcesCollected', target: 8, trackNew: true, objective: 'Resources collected', reward: { sunbeams: 140, crystals: 2 }
  }],
  'pet-fusion-scientist': [{
    id: 'fusion-scholarship', title: 'The resonance study',
    description: 'Complete four new fusions to unlock a permanent reward. Each successful fusion then returns one Crystal.',
    source: 'fusions', target: 4, trackNew: true, objective: 'Fusions completed',
    requires: { level: 5, rebirths: 1 }, reward: { crystals: 16, research: 'fusion-scholarship' }
  }],
  'upgrade-merchant': [{
    id: 'magnet-prototype', title: 'Test the magnet',
    description: 'Try the workshop’s collection routes by picking up 180 Gold after accepting. Gold paid by shops or quest rewards does not count.',
    source: 'goldEarned', target: 180, trackNew: true, objective: 'Gold picked up', reward: { crystals: 4, sunbeams: 60 }
  }],
  'endgame-merchant': [{
    id: 'outpost-survey', title: 'Aetherwatch field report',
    description: 'Document twelve new breaks of special crystals for the outpost archive.',
    source: 'specialCrystalsDestroyed', target: 12, trackNew: true, objective: 'Special crystals broken', reward: { crystals: 52, ascension: 3 }
  }],
  'collection-master': [{
    id: 'field-index', title: 'The first index',
    description: 'Discover twelve different species. Different forms of one species still share one entry.',
    source: 'uniquePets', target: 12, objective: 'Unique species discovered', reward: { sunbeams: 220, crystals: 5 }
  }, {
    id: 'keeper-index', title: 'The keeper’s index',
    description: 'Record fifty species from across the world.',
    source: 'uniquePets', target: 50, objective: 'Unique species discovered',
    requires: { quest: 'field-index' }, reward: { sunbeams: 850, crystals: 22, ascension: 1 }
  }, {
    id: 'curator-index', title: 'The curator’s ledger',
    description: 'Raise your collection score through discoveries and their forms.',
    source: 'collectionScore', target: 3_000, objective: 'Collection points',
    requires: { quest: 'keeper-index' }, reward: { sunbeams: 2200, crystals: 55, ascension: 3 }
  }]
};

const daily = [
  { id: 'daily-hatch', title: 'Hatchery rounds', source: 'eggsHatched', target: 3, objective: 'Eggs hatched', reward: { sunbeams: 110, crystals: 2 } },
  { id: 'daily-glint', title: 'Meadow glints', source: 'crystalsDestroyed', target: 10, objective: 'Crystals broken', reward: { sunbeams: 140, crystals: 3 } },
  { id: 'daily-pickup', title: 'Fresh supplies', source: 'resourcesCollected', target: 7, objective: 'Resources collected', reward: { sunbeams: 120, crystals: 2 } },
  { id: 'daily-patrol', title: 'Crystal patrol', source: 'crystalsDestroyed', target: 15, objective: 'Crystals broken', reward: { sunbeams: 180, crystals: 4 } },
  { id: 'daily-egg-log', title: 'A page of hatch notes', source: 'eggsHatched', target: 4, objective: 'Eggs hatched', reward: { sunbeams: 150, crystals: 3 } },
  { id: 'daily-trails', title: 'Supply trail', source: 'resourcesCollected', target: 9, objective: 'Resources collected', reward: { sunbeams: 150, crystals: 3 } }
].map(quest => ({ ...quest, description: 'Only new activity after accepting counts. Turn it in before midnight UTC.', trackNew: true }));

const rotatingOffers = [
  { id: 'trail-crystals', title: 'Trail Crystal pouch', description: 'Trade Gold for four earned Crystal materials.',
    cost: { sunbeams: 180 }, reward: { crystals: 4 } },
  { id: 'sunbeam-wallet', title: 'Wayfarer’s purse', description: 'A small Gold purse paid for with Crystals.',
    cost: { crystals: 6 }, reward: { sunbeams: 260 } },
  { id: 'traveler-budfinch', title: 'Traveling Budfinch', description: 'Adopt this exact Normal form.',
    cost: { sunbeams: 280 }, reward: { pet: { speciesId: 'budfinch', variant: 'normal' } }, requires: { level: 2 } },
  { id: 'survey-crystals', title: 'Survey Crystal crate', description: 'A larger bundle for experienced travelers.',
    cost: { sunbeams: 720 }, reward: { crystals: 12 }, requires: { level: 4 } },
  { id: 'traveler-puddlepop', title: 'Traveling Puddlepop', description: 'Adopt this exact Normal form.',
    cost: { sunbeams: 420 }, reward: { pet: { speciesId: 'puddlepop', variant: 'normal' } }, requires: { level: 3 } },
  { id: 'traveler-thimblehare', title: 'Traveling Thimblehare', description: 'Adopt this exact Shiny form.',
    cost: { sunbeams: 620, crystals: 3 }, reward: { pet: { speciesId: 'thimblehare', variant: 'shiny' } }, requires: { level: 4 } }
];

const offers = {
  'giant-pet-researcher': [{
    id: 'resonance-field-calibration', title: 'Giant Resonance calibration',
    description: 'Install Giant Resonance rank 1. Each Giant companion’s fourth landed crystal strike gains 14 percentage points of bonus damage.',
    cost: { sunbeams: 300, crystals: 14 }, reward: { upgrade: { id: 'giantResonance', rank: 1 } },
    requires: { quest: 'giant-field-notes', level: 6, rebirths: 1 }
  }],
  'metallic-specialist': [{
    id: 'archive-budfinch', title: 'Metallic Budfinch', description: 'Adopt an original Metallic form from the specialist’s reserve.',
    cost: { sunbeams: 1500, crystals: 18 }, reward: { pet: { speciesId: 'budfinch', variant: 'metallic' } },
    requires: { quest: 'metal-samples', level: 5 }
  }],
  'daily-quest-master': [{
    id: 'patrol-magnet-requisition', title: 'Patrol magnet requisition',
    description: 'Install Magnet Capacity rank 1 to attract two additional Gold piles at a time. Each save can requisition it once.',
    cost: { sunbeams: 40 }, reward: { upgrade: { id: 'magnetSlots', rank: 1 } },
    requires: { level: 2, dailyClaim: true }
  }],
  'pet-fusion-scientist': [{
    id: 'fusion-reserve-enclosure', title: 'Fusion reserve enclosure',
    description: 'Install Habitat Reserve rank 1 and keep up to 64 more companions while assembling matching fusion groups.',
    cost: { sunbeams: 550, crystals: 32 }, reward: { upgrade: { id: 'habitatReserve', rank: 1 } },
    requires: { quest: 'fusion-scholarship', level: 5, rebirths: 1 }
  }],
  'upgrade-merchant': [{
    id: 'magnet-tuning', title: 'Magnet speed rank 1', description: 'Install the first magnet speed rank and shorten the time it takes to collect nearby drops.',
    cost: { sunbeams: 26 }, reward: { upgrade: { id: 'magnetSpeed', rank: 1 } }
  }, {
    id: 'habitat-shelves', title: 'Habitat space rank 1', description: 'Add 12 spaces to your habitat by buying the first capacity rank.',
    cost: { sunbeams: 175 }, reward: { upgrade: { id: 'capacity', rank: 1 } }, requires: { level: 2 }
  }],
  'endgame-merchant': [{
    id: 'outpost-stock', title: 'Deep-field Crystal stock', description: 'Use earned Ascension Crystals to bring 58 Crystals back from the outpost.',
    cost: { sunbeams: 3500, ascension: 2 }, reward: { crystals: 58 }
  }, {
    id: 'outpost-daybreak', title: 'Titanium Daybreak', description: 'Adopt this exact Titanium form from the meadow’s roster.',
    cost: { sunbeams: 18_000, crystals: 95, ascension: 4 }, reward: { pet: { speciesId: 'daybreak', variant: 'titanium' } },
    requires: { quest: 'outpost-survey' }
  }],
  'collection-master': [{
    id: 'curator-brambleflare', title: 'Shiny Brambleflare', description: 'Adopt a Shiny Brambleflare once the registrar has checked your field index.',
    cost: { sunbeams: 2800, crystals: 20 }, reward: { pet: { speciesId: 'brambleflare', variant: 'shiny' } },
    requires: { quest: 'keeper-index' }
  }]
};

const dialogue = {
  'giant-pet-researcher': ['Look at the width of this footprint. Our notes track the Giant form that left it.', 'Bring a verified journal record and I can calibrate a stronger resonance for your Giants.'],
  'metallic-specialist': ['The five Metallic finishes reflect the lamp differently. Chromatic companions carry a spectrum of their own.', 'Register different specimens in your Metallic or Chromatic Index and I’ll open the specialist reserve.'],
  'traveling-merchant': ['I bring two offers each day. Today’s prices and forms are written below.', 'The stock sheet changes at midnight UTC.'],
  'daily-quest-master': ['Pick a task, do the work, then come back for your payment and the patrol requisition.', 'The log resets at midnight UTC. Only progress after acceptance counts.'],
  'pet-fusion-scientist': ['Fusion tells me how the same species carries a stronger form.', 'Finish my resonance study to earn one Crystal after each future fusion and access the reserve enclosure.'],
  'upgrade-merchant': ['The workshop takes Gold and earned Stones for its entry-level fittings.', 'If you already installed a rank, you don’t have to buy it here.'],
  'endgame-merchant': ['These supplies travel out of Aetherwatch in small batches.', 'The outpost requires Level 10 and three rebirths. Show the field report to access our reserve companion.'],
  'collection-master': ['This ledger counts species even if you no longer own the pet that introduced them.', 'Record several forms of the same species to raise your score and keep that species in one index entry.']
};

const sites = new Map(RESEARCH_NPCS.map(npc => [npc.id, npc]));
const permanentQuestIds = Object.values(quests).flat().map(quest => quest.id);
const permanentOfferIds = Object.values(offers).flat().map(offer => offer.id);
const dayMs = 86_400_000;
const maxWallet = 1_000_000_000;
const currencies = { sunbeams: 'Gold', crystals: 'Crystals', ascension: 'Ascension Crystals' };
const safeNumber = value => Number.isSafeInteger(value) && value >= 0 ? Math.min(value, maxWallet) : 0;
const safeDay = value => Number.isSafeInteger(value) && value >= 0 && value < 100_000_000 ? value : 0;
const utcDay = now => safeDay(Math.floor(now / dayMs));

function datedEntries(list, day, offset) {
  const index = day % list.length;
  return [list[index], list[(index + offset) % list.length]].map(entry => ({ ...entry, id: entry.id + '-' + day }));
}

function restoreQuests(value, ids) {
  const records = {};
  for (const id of ids) {
    if (!value || !Object.hasOwn(value, id)) continue;
    const entry = value[id];
    if (!entry || !Number.isSafeInteger(entry.baseline) || entry.baseline < 0 || entry.baseline > maxWallet) continue;
    records[id] = { baseline: entry.baseline, claimed: entry.claimed === true };
  }
  return records;
}

function restoreOwned(value, ids) {
  return Array.isArray(value) ? ids.filter(id => value.includes(id)) : [];
}

export function restoreResearchHub(value) {
  const dailyDay = safeDay(value?.daily?.day);
  const marketDay = safeDay(value?.market?.day);
  return {
    introduced: restoreOwned(value?.introduced, [...sites.keys()]),
    quests: restoreQuests(value?.quests, permanentQuestIds),
    purchased: restoreOwned(value?.purchased, permanentOfferIds),
    daily: { day: dailyDay, quests: restoreQuests(value?.daily?.quests, datedEntries(daily, dailyDay, 1).map(item => item.id)) },
    market: { day: marketDay, purchased: restoreOwned(value?.market?.purchased, datedEntries(rotatingOffers, marketDay, 3).map(item => item.id)) }
  };
}

export const fusionScholarReward = progress => Number(progress?.researchHub?.quests?.['fusion-scholarship']?.claimed === true);

function npcLock(progress, npc, level) {
  const { id, level: minimumLevel, rebirths } = RESEARCH_REALM;
  if (npc.areaId === id && (level < minimumLevel || (progress.rebirths || 0) < rebirths)) {
    return `Requires Level ${minimumLevel} and ${rebirths} rebirths to visit the outpost.`;
  }
  return '';
}

function entryLock(progress, hub, entry, level, day) {
  const requirement = entry.requires;
  if (!requirement) return '';
  if (requirement.level && level < requirement.level) return 'Requires Level ' + requirement.level + '.';
  if (requirement.rebirths && (progress.rebirths || 0) < requirement.rebirths) return 'Requires ' + requirement.rebirths + ' rebirth.';
  if (requirement.dailyClaim && (hub.daily.day !== day || !Object.values(hub.daily.quests).some(quest => quest.claimed))) {
    return 'Claim a quest from today’s log first.';
  }
  if (requirement.quest && !hub.quests[requirement.quest]?.claimed) {
    const related = Object.values(quests).flat().find(quest => quest.id === requirement.quest);
    return 'Claim “' + related.title + '” first.';
  }
  return '';
}

function metric(progress, { metrics, speciesById }, id) {
  if (speciesById && (id === 'giantForms' || id === 'metalForms')) {
    const index = discoveryIndex(progress, speciesById);
    return id === 'giantForms' ? index.giants.size :
      [...index.materials.values()].reduce((total, entries) => total + entries.size, index.chromatics.size);
  }
  return safeNumber(metrics?.[id] ?? progress.stats?.[id]);
}

function walletLock(progress, reward, cost = {}) {
  for (const [currency, label] of Object.entries(currencies)) {
    const balance = safeNumber(progress.wallet?.[currency]);
    const fee = cost[currency] || 0;
    if (balance < fee) return 'Requires ' + fee + ' ' + label + '.';
    if (balance - fee + (reward[currency] || 0) > maxWallet) return 'Make room in your ' + label + ' balance.';
  }
  return '';
}

function questView(entry, record, value, lock, progress) {
  const current = entry.trackNew ? Math.max(0, value - (record?.baseline ?? value)) : value;
  if (record?.claimed) return { ...entry, current, status: 'claimed', message: 'Reward collected.' };
  if (lock) return { ...entry, current, status: 'locked', message: lock };
  if (!record) return { ...entry, current, status: 'available', message: 'Ready to accept.' };
  const ready = current >= entry.target;
  const full = ready && walletLock(progress, entry.reward);
  if (full) return { ...entry, current, status: 'locked', message: full };
  return { ...entry, current, status: ready ? 'ready' : 'active',
    message: ready ? 'Return to collect your reward.' : 'Quest underway.' };
}

function offerView(entry, bought, progress, speciesById, lock) {
  const { pet, upgrade } = entry.reward;
  const stoneCost = upgrade ? stoneCostForUpgrade({ id: upgrade.id, level: entry.requires?.level ?? 1,
    rebirths: entry.requires?.rebirths }, upgrade.rank - 1) : null;
  const offer = { ...entry, stoneCost };
  if (bought) return { ...offer, status: 'purchased', message: 'Already purchased.' };
  if (!lock && pet && !speciesById?.has(pet.speciesId)) lock = 'This companion is temporarily unavailable.';
  if (!lock && upgrade && (progress.upgrades?.[upgrade.id] || 0) >= upgrade.rank) lock = 'This upgrade is already installed.';
  const stoneLock = stoneCost && stoneBalance(progress, stoneCost.stone) < stoneCost.amount ?
    'Requires ' + formatStoneCost(stoneCost) + '.' : '';
  const reason = lock || walletLock(progress, entry.reward, entry.cost) || stoneLock;
  return reason ? { ...offer, status: 'locked', message: reason } : { ...offer, status: 'available', message: 'In stock.' };
}

export function researchNpcView(progress, npcId, { now = Date.now(), level = 1, speciesById, metrics, position } = {}) {
  const npc = sites.get(npcId);
  if (!npc) return null;
  const hub = progress.researchHub || restoreResearchHub();
  const day = utcDay(now);
  const dailyNpc = npcId === 'daily-quest-master';
  const traveling = npcId === 'traveling-merchant';
  const inRange = Number.isFinite(position?.x) && Number.isFinite(position?.z) &&
    Math.hypot(position.x - npc.x, position.z - npc.z) <= npc.radius;
  const lock = npcLock(progress, npc, level);
  const questEntries = dailyNpc ? datedEntries(daily, day, 1) : quests[npcId] || [];
  const questRecords = dailyNpc ? hub.daily.day === day ? hub.daily.quests : {} : hub.quests;
  const offerEntries = traveling ? datedEntries(rotatingOffers, day, 3) : offers[npcId] || [];
  const purchased = traveling ? hub.market.day === day ? hub.market.purchased : [] : hub.purchased;
  const rotationLock = dailyNpc && hub.daily.day > day || traveling && hub.market.day > day
    ? 'This schedule resumes when the game clock reaches the recorded day.' : '';
  return {
    npc, dialogue: dialogue[npcId], inRange, lock, introduced: hub.introduced.includes(npcId),
    ...(dailyNpc || traveling ? { resetAt: (day + 1) * dayMs } : {}),
    quests: questEntries.map(entry => questView(entry, questRecords[entry.id],
      metric(progress, { metrics, speciesById }, entry.source), lock || rotationLock || entryLock(progress, hub, entry, level, day), progress)),
    offers: offerEntries.map(entry => offerView(entry, purchased.includes(entry.id), progress, speciesById,
      lock || rotationLock || entryLock(progress, hub, entry, level, day)))
  };
}

const denied = (progress, code, message) => ({ progress, event: { type: 'error', code, message } });

function withReward(progress, reward, cost = {}) {
  const wallet = { ...progress.wallet };
  for (const currency of Object.keys(currencies)) {
    wallet[currency] = Math.min(maxWallet, safeNumber(wallet[currency]) - (cost[currency] || 0) + (reward[currency] || 0));
  }
  if (!reward.upgrade) return { ...progress, wallet };
  const { id, rank } = reward.upgrade;
  return { ...progress, wallet, upgrades: { ...progress.upgrades, [id]: rank } };
}

export function applyResearchHubAction(progress, action, { position, now = Date.now(), level, speciesById, metrics,
  canReceivePet, receivePet } = {}) {
  if (!RESEARCH_HUB_STEPS.includes(action?.step)) return denied(progress, 'research-hub-action', 'Choose an available research action.');
  const view = researchNpcView(progress, action.npcId, { position, now, level, speciesById, metrics });
  if (!view) return denied(progress, 'research-hub-npc', 'Choose a research contact.');
  if (view.lock) return denied(progress, 'research-hub-locked', view.lock);
  if (!view.inRange) return denied(progress, 'research-hub-distance', 'Visit ' + view.npc.name + ' before using this service.');
  const hub = progress.researchHub || restoreResearchHub();
  const { npcId, id, step } = action;
  if (step === 'talk') {
    const newlyMet = !hub.introduced.includes(npcId);
    return { progress: newlyMet ? { ...progress, researchHub: { ...hub, introduced: [...hub.introduced, npcId] } } : progress,
      event: { type: 'research-hub-talked', npcId, message: view.dialogue[0] } };
  }
  const day = utcDay(now);
  if (step === 'buy') {
    const item = view.offers.find(entry => entry.id === id);
    if (!item || item.status !== 'available') return denied(progress, 'research-hub-offer', item?.message || 'This offer has expired or is unavailable.');
    const { pet } = item.reward;
    if (pet && (!receivePet || !canReceivePet?.(progress))) {
      return denied(progress, 'research-hub-capacity', 'Make room in your habitat before adopting this companion.');
    }
    const rotating = npcId === 'traveling-merchant';
    const nextHub = rotating ? { ...hub, market: { day, purchased: [...(hub.market.day === day ? hub.market.purchased : []), id] } } :
      { ...hub, purchased: [...hub.purchased, id] };
    const upgradeStones = item.stoneCost ? spendUpgradeStone(progress, item.stoneCost) : progress.upgradeStones;
    let next = { ...withReward(progress, item.reward, item.cost), researchHub: nextHub,
      ...(item.stoneCost && { upgradeStones }) };
    let adopted;
    if (pet) {
      next = { ...next, inventory: [...next.inventory], discovered: [...next.discovered],
        variantDiscoveries: [...next.variantDiscoveries] };
      adopted = receivePet(next, pet.speciesId, pet.variant, now).pet;
    }
    return { progress: next, event: { type: 'research-hub-purchased', npcId, id,
      reward: item.reward, cost: item.cost, ...(item.stoneCost && { stoneCost: item.stoneCost }),
      ...(adopted && { pet: adopted }), message: item.title + ' purchased.' } };
  }
  const entry = view.quests.find(quest => quest.id === id);
  const accepting = step === 'accept';
  if (!entry || entry.status !== (accepting ? 'available' : 'ready')) {
    return denied(progress, 'research-hub-quest', entry?.message || 'This quest has expired or is unavailable.');
  }
  const isDaily = npcId === 'daily-quest-master';
  const records = isDaily ? hub.daily.day === day ? hub.daily.quests : {} : hub.quests;
  const record = accepting ? { baseline: entry.trackNew ? metric(progress, { metrics, speciesById }, entry.source) : 0, claimed: false } :
    { ...records[id], claimed: true };
  const updated = { ...records, [id]: record };
  const nextHub = isDaily ? { ...hub, daily: { day, quests: updated } } : { ...hub, quests: updated };
  const next = { ...(accepting ? progress : withReward(progress, entry.reward)), researchHub: nextHub };
  return { progress: next, event: { type: accepting ? 'research-hub-accepted' : 'research-hub-claimed', npcId, id,
    ...(!accepting && { reward: entry.reward }), message: accepting ? 'Accepted “' + entry.title + '”.' : 'Reward collected for “' + entry.title + '”.' } };
}
