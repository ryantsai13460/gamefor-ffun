import { METALLIC_SPECIES } from './metallic-roster.js?v=20261207-3';
import { petForm } from './pet-forms.js?v=20261207-1';
import { METALLIC_FORGE_SITE } from './special-biomes.js?v=20261207-3';
import { formatStoneCost, STONE_NAMES, spendUpgradeStone, stoneBalance } from './upgrade-stones.js?v=20261207-4';

export const METALLIC_TIERS = Object.freeze([
  ['chrome', 'Chrome', 'Chrome fragments', 'chrome-kingdom', 7, 2, 8, 11.5],
  ['gold', 'Gold', 'Gold fragments', 'golden-empire', 8, 2, 12, 17],
  ['diamond', 'Diamond', 'Diamond fragments', 'diamond-sanctuary', 9, 3, 18, 24],
  ['obsidian', 'Obsidian', 'Obsidian fragments', 'ancient-titan-sanctuary', 9, 3, 25, 34],
  ['titanium', 'Titanium', 'Titanium fragments', 'titanium-universe', 10, 3, 40, 50],
  ['elemental', 'Elemental', 'Elemental cores', 'elemental-kingdom', 10, 3, 48, 60],
  ['celestial', 'Celestial', 'Celestial cores', 'aetherwatch-outpost', 11, 3, 58, 71],
  ['cosmic', 'Cosmic', 'Cosmic energy', 'galaxy-universe', 12, 4, 68, 82],
  ['divine', 'Divine', 'Divine essence', 'chromatic-paradise', 13, 4, 78, 92],
  ['eternal', 'Eternal', 'Eternal shards', 'eternal-crystal-kingdom', 14, 5, 90, 110]
].map(([id, name, resourceName, areaId, level, rebirths, minDamage, maxDamage], index) =>
  Object.freeze({ id, name, resourceId: id, resourceName, areaId, level, rebirths, rank: index + 1, minDamage, maxDamage })));

const designs = [
  [
    ['Chrome','a7bfcb','f4fbff','polish','none'], ['Silver','ccd6dc','ffffff','satin','none'],
    ['Platinum','8ba8be','e3f4ff','foil','none'], ['Mercury','768f9c','d9feff','flow','mist'],
    ['Cobalt','28559a','7abeff','circuit','spark'], ['Copper','ad6749','ffd09e','brushed','none'],
    ['Bronze','816045','ffda85','weave','none'], ['Steel','697888','d3edf6','brushed','none'],
    ['Iridium','7e779f','eacaef','lattice','spark'], ['Hyperchrome','c7deed','ffffff','rays','spark']
  ], [
    ['Gold','ba8d2d','ffdc6d','polish','none'], ['Rose Gold','a56875','ffd4bf','satin','none'],
    ['White Gold','bdbaa2','fff1c7','foil','none'], ['Royal Gold','846331','df99ff','runes','spark'],
    ['Amber Gold','a55c2e','ffc76e','flow','none'], ['Crimson Gold','983b45','ffbf60','weave','spark'],
    ['Emerald Gold','656d34','b3fb99','leaves','spark'], ['Sapphire Gold','70643f','9ae2ff','rings','mist'],
    ['Molten Gold','bd5629','ffbb45','cracks','flare'], ['Imperial Gold','cfa731','fff4a4','rays','spark']
  ], [
    ['Diamond','75b4c7','e9faff','facets','spark'], ['Blue Diamond','326aa5','9df2ff','facets','mist'],
    ['Pink Diamond','a86ea4','ffdffc','lattice','spark'], ['Emerald Diamond','2e896d','a9ffbf','facets','spark'],
    ['Ruby Diamond','8d364c','ffb3ba','cracks','spark'], ['Amethyst Diamond','6851a6','e4c7ff','weave','spark'],
    ['Aquamarine Diamond','348c98','b9fff7','waves','mist'], ['Prism Diamond','83b8cb','fff2d4','aurora','spark'],
    ['Frost Diamond','a9cbd7','edfdff','frost','mist'], ['Hyperdiamond','a7c8d3','ffffff','rays','comet']
  ], [
    ['Obsidian','27314b','9386d0','polish','none'], ['Midnight Obsidian','273a68','7bb6fb','satin','none'],
    ['Crimson Obsidian','432740','ff6b84','cracks','spark'], ['Emerald Obsidian','1d4b48','a0ff9e','circuit','spark'],
    ['Violet Obsidian','3a2c61','dc96ff','lattice','spark'], ['Magma Obsidian','4d2c31','ff9652','embers','flare'],
    ['Frost Obsidian','273a57','abe4ff','frost','mist'], ['Eclipse Obsidian','363148','ffe289','rings','flare'],
    ['Void Obsidian','272943','a58ef7','stars','mist'], ['Hyperobsidian','343456','ebadff','runes','comet']
  ], [
    ['Titanium','a6c1da','f8fdff','polish','spark'], ['Blue Titanium','527cae','95f6ff','circuit','spark'],
    ['Golden Titanium','a5965d','fff6c5','rays','flare'], ['Crimson Titanium','9f535f','ffd8d1','cracks','spark'],
    ['Emerald Titanium','4f907b','b9ffcd','leaves','spark'], ['Violet Titanium','716daa','ecd4ff','lattice','spark'],
    ['Frost Titanium','a4c4dc','f2fcff','frost','mist'], ['Prismatic Titanium','899ace','f0e9ff','aurora','comet'],
    ['Radiant Titanium','c2ceda','ffffff','foil','flare'], ['Hyper Titanium','a8c2e5','faffff','runes','comet']
  ], [
    ['Inferno','a4463a','ffc473','embers','flare'], ['Glacier','6c9fc9','e1fcff','frost','mist'],
    ['Thunder','4359a4','fff0aa','circuit','spark'], ['Nature','477c4c','d7ff8b','leaves','spark'],
    ['Oceanic','2f7e91','a1fcff','waves','mist'], ['Tempest','617ea6','caf2ff','rings','mist'],
    ['Magma','693745','ffab66','cracks','flare'], ['Toxic Emerald','3f804b','caff72','flow','spark'],
    ['Aurora','527593','a8ffda','aurora','comet'], ['Elemental Fusion','6f777e','ffe0a3','runes','flare']
  ], [
    ['Solar','ac843e','fff1ac','rays','flare'], ['Lunar','829cbb','e6f1ff','rings','mist'],
    ['Starlight','7673b2','f7ddff','stars','spark'], ['Nebula','6653a2','d2aefd','nebula','mist'],
    ['Comet','668aa9','e9faff','flow','comet'], ['Meteor','60526a','ffb58b','embers','flare'],
    ['Supernova','a29ec4','fff3c5','rays','comet'], ['Eclipse','424355','ffe3a1','rings','flare'],
    ['Constellation','424c81','d2f0ff','lattice','spark'], ['Celestial Crown','a79f9a','fff0ae','runes','spark']
  ], [
    ['Galaxy','494d8d','d0b3ff','nebula','mist'], ['Black Hole','25263e','c8a2ff','rings','comet'],
    ['Quasar','7491d0','e4f9ff','rays','comet'], ['Pulsar','7565a5','f5ceff','circuit','spark'],
    ['Antimatter','4b365a','ff8deb','flow','flare'], ['Dark Matter','303e64','b7a4ff','weave','mist'],
    ['Cosmic Prism','8c79b3','f9dfff','facets','spark'], ['Multiverse','57588e','bbfff1','aurora','comet'],
    ['Infinity','6d91b6','d6feff','runes','comet'], ['Hypercosmic','7a79b2','fbf0ff','stars','comet']
  ], [
    ['Angelic','b8af9a','fff2ca','satin','mist'], ['Seraphic','bdac78','fff6bb','rays','flare'],
    ['Divine Crystal','8cb1c9','fff7dc','facets','spark'], ['Divine Flame','b08a62','ffd08f','embers','flare'],
    ['Divine Frost','9cb9db','f7fdff','frost','mist'], ['Divine Storm','6d8cb2','cdf4ff','circuit','spark'],
    ['Divine Aurora','8ca6b0','d4ffe8','aurora','comet'], ['Divine Eclipse','494963','ffedb1','rings','flare'],
    ['Divine Radiance','c4c0a1','fffbdc','foil','flare'], ['Divine Sovereign','b09b65','fff3bd','runes','spark']
  ], [
    ['Eternal Chrome','b0c0d2','ffffff','brushed','spark'], ['Eternal Gold','b89445','fff0b1','rays','flare'],
    ['Eternal Diamond','8fbed2','eafcff','facets','spark'], ['Eternal Obsidian','30364e','f8d8ff','cracks','flare'],
    ['Eternal Titanium','b1c7dd','f4fdff','circuit','spark'], ['Eternal Aurora','8aa7c0','dfffea','aurora','comet'],
    ['Eternal Galaxy','6662a3','e4ccff','nebula','comet'], ['Eternal Infinity','8eaed2','dffcff','flow','comet'],
    ['Eternal Omniverse','8b81b4','ffdaf0','stars','comet'], ['Absolute Eternal','c7c0b1','fffde6','runes','flare']
  ]
];

const polished = new Set(['polish', 'foil', 'facets', 'rays']);
const prismatic = new Set(['aurora', 'facets', 'nebula']);
const round = value => Number(value.toFixed(3));
const slug = name => name.toLowerCase().replaceAll(' ', '-');
const canonicalForms = { chrome: 'chrome', gold: 'gold', diamond: 'diamond', obsidian: 'obsidian', titanium: 'titanium',
  'shiny-chrome': 'chrome', 'giant-titanium': 'titanium' };

export const METALLIC_PROFILES = Object.freeze(designs.flatMap((band, tierIndex) => band.map((design, index) => {
  const [name, base, glow, pattern, trail] = design;
  const tier = METALLIC_TIERS[tierIndex];
  const rank = index + 1;
  const id = slug(name);
  const baseColor = '#' + base;
  const emissiveColor = '#' + glow;
  const baseForm = index === 0 && tierIndex <= 4 ? tier.id : undefined;
  const recipe = Object.freeze({ resourceId: tier.resourceId, resourceName: tier.resourceName,
    quantity: 3 + tierIndex * 3 + rank * 2,
    sunbeams: 240 + tierIndex * 1600 + rank * (95 + tierIndex * 18),
    crystals: tierIndex * 2 + Math.floor(rank / 3),
    researchRank: rank < 5 ? 0 : rank < 9 ? 1 : rank === 9 ? 2 : 3,
    tierDiscoveries: rank === 10 ? 9 : rank > 5 ? rank - 5 : 0,
    previousTierId: tierIndex ? METALLIC_TIERS[tierIndex - 1].id : null,
    previousDiscoveries: tierIndex ? Math.min(9, 2 + tierIndex) : 0 });
  const damage = round(tier.minDamage + (tier.maxDamage - tier.minDamage) * index / 9);
  return Object.freeze({ id, name, number: tierIndex * 10 + rank, rank, tierId: tier.id, tierRank: tier.rank,
    family: tier.id, color: baseColor, accent: emissiveColor, damageMultiplier: damage, baseForm, recipe,
    appearance: Object.freeze({ baseColor, emissiveColor, particleColor: emissiveColor,
      metallicIntensity: round(.86 + index * .01 + (polished.has(pattern) ? .04 : 0)),
      roughness: round(pattern === 'satin' || pattern === 'brushed' ? .38 - index * .012 :
        (polished.has(pattern) ? .12 : .24) - index * .006),
      reflectionIntensity: round(.70 + tierIndex * .078 + index * .032 + (polished.has(pattern) ? .18 : 0)),
      emissiveIntensity: round(.13 + (tierIndex === 4 ? .40 : 0) + tierIndex * .12 + index * .045),
      edgeGlow: round(.16 + tierIndex * .10 + index * .056),
      bloom: round(.06 + tierIndex * .10 + index * .04),
      iridescence: round((prismatic.has(pattern) ? .45 : .03) + tierIndex * .022 + index * .014),
      sweep: round(.19 + tierIndex * .052 + (pattern === 'rays' || pattern === 'flow' ? .24 : 0) + index * .027),
      sparkleDensity: round(.18 + tierIndex * .07 + index * .039),
      pattern, animationSpeed: round(.28 + (index % 4) * .11 + tierIndex * .032), trail }) });
})));

export const METALLIC_BY_ID = new Map(METALLIC_PROFILES.map(profile => [profile.id, profile]));
const strongestFirst = [...METALLIC_PROFILES].sort((a, b) => b.damageMultiplier - a.damageMultiplier);
export function metallicProfile(pet) {
  const legacy = Object.hasOwn(canonicalForms, pet?.variant) ? canonicalForms[pet.variant] : null;
  return METALLIC_BY_ID.get(pet?.metallicId) || METALLIC_BY_ID.get(legacy) || null;
}

const tierById = new Map(METALLIC_TIERS.map(tier => [tier.id, tier]));
const tierByArea = new Map(METALLIC_TIERS.map(tier => [tier.areaId, tier]));
const speciesIndex = new Map(METALLIC_SPECIES.map((id, index) => [id, index]));
const bookSize = Math.ceil(METALLIC_SPECIES.length / 8);
const bookLimit = 4 * Math.ceil(bookSize / 3);
const maxResource = 1_000_000;
const emptyResources = () => Object.fromEntries(METALLIC_TIERS.map(tier => [tier.resourceId, 0]));
const maxRank = 3;

function readBits(encoded) {
  if (typeof encoded !== 'string' || encoded.length > bookLimit || encoded.length % 4 ||
      !/^[A-Za-z0-9+/]+={0,2}$/.test(encoded)) return '';
  try {
    const bytes = atob(encoded);
    if (bytes.length > bookSize || btoa(bytes) !== encoded ||
        (bytes.length === bookSize && METALLIC_SPECIES.length % 8 &&
          bytes.charCodeAt(bookSize - 1) >= 2 ** (METALLIC_SPECIES.length % 8))) return '';
    return bytes;
  } catch { return ''; }
}

function discoverBits(encoded, speciesId) {
  const index = speciesIndex.get(speciesId);
  if (index === undefined) return encoded;
  const old = readBits(encoded);
  const byte = Math.floor(index / 8);
  const original = old.charCodeAt(byte) | 0;
  const updated = original | (1 << index % 8);
  if (updated === original) return encoded;
  return btoa(old.slice(0, byte).padEnd(byte, '\0') + String.fromCharCode(updated) + old.slice(byte + 1));
}

function countBits(encoded) {
  let count = 0;
  for (const char of readBits(encoded)) {
    let byte = char.charCodeAt(0);
    while (byte) { byte &= byte - 1; count++; }
  }
  return count;
}

export function addMetallicDiscovery(forge, profileId, speciesId) {
  if (!METALLIC_BY_ID.has(profileId)) return forge;
  const encoded = discoverBits(forge.discoveries[profileId], speciesId);
  if (!encoded || encoded === forge.discoveries[profileId]) return forge;
  return { ...forge, discoveries: { ...forge.discoveries, [profileId]: encoded } };
}

export function hasMetallicDiscovery(progress, profileId, speciesId) {
  if (!METALLIC_BY_ID.has(profileId)) return false;
  const index = speciesIndex.get(speciesId);
  if (index === undefined) return false;
  return Boolean(readBits(progress.metallicForge?.discoveries?.[profileId]).charCodeAt(Math.floor(index / 8)) & (1 << index % 8));
}

export function metallicDiscoveredSpecies(progress, profileId) {
  const bytes = readBits(progress.metallicForge?.discoveries?.[profileId]);
  return METALLIC_SPECIES.slice(0, bytes.length * 8).filter((_, index) =>
    Boolean(bytes.charCodeAt(Math.floor(index / 8)) & (1 << index % 8)));
}

export function metallicProfileSummary(progress) {
  const book = progress.metallicForge?.discoveries || {};
  const profiles = METALLIC_PROFILES.map(({ id }) => {
    const count = countBits(book[id]);
    return { id, discovered: count > 0, count };
  });
  const tiers = METALLIC_TIERS.map(tier => {
    const entries = profiles.slice((tier.rank - 1) * 10, tier.rank * 10);
    return { ...tier, discovered: entries.filter(entry => entry.discovered).length, total: 10,
      combinations: entries.reduce((sum, entry) => sum + entry.count, 0) };
  });
  return { total: profiles.length, discovered: profiles.filter(entry => entry.discovered).length,
    combinations: tiers.reduce((sum, item) => sum + item.combinations, 0), profiles, tiers };
}

const upgrade = (id, name, effect, amount, tierId = null) => Object.freeze({ id, name, effect, amount, tierId, maxRank });
export const METALLIC_FORGE_UPGRADES = Object.freeze([
  upgrade('craftEfficiency', 'Metallic Crafting Efficiency', 'cost', .08),
  upgrade('fragmentProduction', 'Metallic Fragment Production', 'fragments', 1),
  upgrade('metallicDamage', 'Metallic Damage', 'damage', .04),
  upgrade('metallicCrystalDiscovery', 'Metallic Crystal Discovery', 'crystal', .04),
  ...METALLIC_TIERS.map(tier => upgrade(tier.id + 'Research', tier.name + ' Research', 'research', .025, tier.id))
]);
const upgradesById = new Map(METALLIC_FORGE_UPGRADES.map(upgrade => [upgrade.id, upgrade]));
const validCount = (value, max) => Number.isSafeInteger(value) && value >= 0 ? Math.min(value, max) : 0;
export const createMetallicForge = () => ({ resources: emptyResources(), upgrades: {}, discoveries: {}, crafted: 0 });

export function restoreMetallicForge(value, inventory = [], legacyDiscoveries = []) {
  let restored = createMetallicForge();
  for (const tier of METALLIC_TIERS) restored.resources[tier.id] = validCount(value?.resources?.[tier.id], maxResource);
  for (const upgrade of METALLIC_FORGE_UPGRADES) {
    const rank = validCount(value?.upgrades?.[upgrade.id], maxRank);
    if (rank) restored.upgrades[upgrade.id] = rank;
  }
  for (const profile of METALLIC_PROFILES) {
    const encoded = value?.discoveries?.[profile.id];
    if (readBits(encoded)) restored.discoveries[profile.id] = encoded;
  }
  restored.crafted = validCount(value?.crafted, maxResource);
  for (const key of legacyDiscoveries) {
    const [speciesId, variant] = key.split(':');
    const profile = metallicProfile({ variant });
    if (profile) restored = addMetallicDiscovery(restored, profile.id, speciesId);
  }
  for (const pet of inventory) {
    const profile = metallicProfile(pet);
    if (profile) restored = addMetallicDiscovery(restored, profile.id, pet.speciesId);
  }
  return restored;
}

export function metallicDepositTier(site) {
  return tierById.get(site?.metallicTier) || tierByArea.get(site?.areaId) || null;
}

function levelOf(progress) {
  return Math.max(1, Math.floor((1 + Math.sqrt(1 + (progress.xp || 0) / 3)) / 2));
}

export function metallicCrystalChance(progress) {
  return .04 * (progress.metallicForge?.upgrades?.metallicCrystalDiscovery || 0);
}

export function awardMetallicFragments(progress, site, { specialTier = 0, metallicRich = false } = {}) {
  const tier = metallicDepositTier(site);
  if (!tier || levelOf(progress) < tier.level || (progress.rebirths || 0) < tier.rebirths) return null;
  const forge = progress.metallicForge || createMetallicForge();
  const amount = (tier.rank <= 3 ? 2 : 1) + (specialTier > 0 ? 1 : 0) +
    (metallicRich ? 2 : 0) + (forge.upgrades.fragmentProduction || 0);
  const prior = forge.resources[tier.resourceId];
  const balance = Math.min(maxResource, prior + amount);
  return { forge: { ...forge, resources: { ...forge.resources, [tier.resourceId]: balance } },
    resourceId: tier.resourceId, amount: balance - prior, tierId: tier.id, resourceName: tier.resourceName };
}

function atForge(position) {
  const site = METALLIC_FORGE_SITE;
  return Number.isFinite(position?.x) && Number.isFinite(position?.z) &&
    Math.hypot(position.x - site.x, position.z - site.z) <= site.radius;
}

export function metallicDamageMultiplier(progress, pet) {
  const profile = metallicProfile(pet);
  const base = petForm(pet.variant);
  const isExplicit = METALLIC_BY_ID.has(pet.metallicId);
  const physical = base.size === 'giant' ? 1.30 : base.shiny ? 1.08 : 1;
  if (!profile && base.size !== 'giant') return null;
  // A Giant's resonance can set a floor. It never multiplies the equipped finish.
  const strongest = base.size === 'giant' && progress?.metallicForge && strongestFirst.find(item =>
    hasMetallicDiscovery(progress, item.id, pet.speciesId));
  const floor = strongest ? strongest.damageMultiplier * .76 : 0;
  const material = isExplicit ? profile.damageMultiplier * physical : base.damageMultiplier;
  const damage = Math.max(material, floor);
  const effectiveTier = floor > material ? strongest.tierId : profile?.tierId;
  if (!effectiveTier) return damage;
  return damage * (1 + (progress?.metallicForge?.upgrades?.metallicDamage || 0) * .04 +
    (progress?.metallicForge?.upgrades?.[effectiveTier + 'Research'] || 0) * .025);
}

function requirement(id, label, current, required) {
  return { id, label, current, required, met: current >= required };
}

function getRequirements(progress, profile, forge, level) {
  const tier = tierById.get(profile.tierId);
  const recipe = profile.recipe;
  const summary = metallicProfileSummary(progress);
  const known = id => summary.tiers.find(item => item.id === id)?.discovered || 0;
  return [
    requirement('level', 'Player level', level, tier.level),
    requirement('rebirths', 'Rebirths', progress.rebirths || 0, tier.rebirths),
    requirement('research', tier.name + ' research rank', forge.upgrades[tier.id + 'Research'] || 0, recipe.researchRank),
    requirement('tier-discoveries', 'Discovered in ' + tier.name, known(tier.id), recipe.tierDiscoveries),
    ...(recipe.previousTierId ? [requirement('previous-discoveries', 'Discovered in ' + tierById.get(recipe.previousTierId).name,
      known(recipe.previousTierId), recipe.previousDiscoveries)] : [])
  ].filter(item => item.required > 0);
}

function walletRequirements(progress, forge, cost) {
  return [
    requirement(cost.resourceId, tierById.get(cost.resourceId).resourceName, forge.resources[cost.resourceId] || 0, cost.quantity),
    requirement('sunbeams', 'Gold', progress.wallet.sunbeams, cost.sunbeams),
    requirement('crystals', 'Crystals', progress.wallet.crystals, cost.crystals)
  ];
}

function planResult(requirements, position, priorError = null) {
  const unmet = requirements.find(item => !item.met);
  const code = priorError?.[0] || (unmet ? 'metallic-requirement' : !atForge(position) ? 'metallic-forge-distance' : null);
  let message = 'Ready at the Metallic Forge.';
  if (priorError) message = priorError[1];
  else if (unmet && Object.hasOwn(STONE_NAMES, unmet.id)) {
    message = 'Requires ' + formatStoneCost({ stone: unmet.id, amount: unmet.required }) + '.';
  } else if (unmet) message = unmet.label + ' requires ' + unmet.required + '.';
  else if (code) message = 'Approach the Metallic Forge in Chrome Kingdom.';
  return { requirements, available: !code, code, message };
}

export function metallicForgePlan(progress, petId, profileId, { position, level = levelOf(progress) } = {}) {
  const profile = METALLIC_BY_ID.get(profileId);
  const pet = progress.inventory.find(entry => entry.id === petId);
  const forge = progress.metallicForge || createMetallicForge();
  if (!profile || !pet) return { available: false, code: 'metallic-selection', message: 'Choose an owned pet and a Metallic finish.', requirements: [] };
  const efficiency = 1 - (forge.upgrades.craftEfficiency || 0) * .08;
  const cost = { resourceId: profile.recipe.resourceId, quantity: Math.ceil(profile.recipe.quantity * efficiency),
    sunbeams: Math.ceil(profile.recipe.sunbeams * efficiency), crystals: Math.ceil(profile.recipe.crystals * efficiency) };
  const requirements = [...getRequirements(progress, profile, forge, level), ...walletRequirements(progress, forge, cost)];
  const current = metallicProfile(pet);
  const same = current?.id === profile.id ? ['metallic-already-active', 'This companion already wears this finish.'] : null;
  return { pet, profile, cost, previousProfile: current,
    damageMultiplier: metallicDamageMultiplier(progress, { ...pet, metallicId: profile.id }),
    ...planResult(requirements, position, same) };
}

export function metallicForgeUpgradePlan(progress, id, { position, level = levelOf(progress) } = {}) {
  const item = upgradesById.get(id);
  if (!item) return { available: false, code: 'metallic-selection', message: 'Choose a Metallic research upgrade.', requirements: [] };
  const forge = progress.metallicForge || createMetallicForge();
  const rank = forge.upgrades[id] || 0;
  const tier = tierById.get(item.tierId || 'chrome');
  const cost = rank < maxRank ? { resourceId: tier.id, quantity: (7 + 3 * tier.rank) * (rank + 1),
    sunbeams: (650 + 350 * tier.rank) * (rank + 1) ** 2, crystals: (2 + tier.rank) * (rank + 1) } : null;
  const stoneCost = !cost ? null : tier.rank >= 5 || rank >= 2 ?
    { stone: 'chromatic', amount: 1 + rank * 2 + Math.floor(tier.rank / 3) } :
    { stone: 'mythical', amount: 3 + rank * 2 + tier.rank };
  const requirements = [requirement('level', 'Player level', level, tier.level),
    requirement('rebirths', 'Rebirths', progress.rebirths || 0, tier.rebirths),
    ...(item.tierId ? [requirement('tier-discoveries', 'Discovered in ' + tier.name,
      metallicProfileSummary(progress).tiers[tier.rank - 1].discovered, rank + 2)] : []),
    ...(cost ? [...walletRequirements(progress, forge, cost),
      requirement(stoneCost.stone, STONE_NAMES[stoneCost.stone], stoneBalance(progress, stoneCost.stone), stoneCost.amount)] : [])];
  const effect = value => item.effect === 'fragments' ? '+' + value + ' fragment per break' :
    Math.round(value * 1000) / 10 + '%';
  return { item, id, rank, maxRank, cost, stoneCost, current: effect(item.amount * rank),
    next: rank === maxRank ? null : effect(item.amount * (rank + 1)),
    ...planResult(requirements, position, cost ? null : ['metallic-research-complete', 'This research is complete.']) };
}

function pay(progress, cost) {
  const forge = progress.metallicForge || createMetallicForge();
  return { wallet: { ...progress.wallet, sunbeams: progress.wallet.sunbeams - cost.sunbeams, crystals: progress.wallet.crystals - cost.crystals },
    forge: { ...forge, resources: { ...forge.resources, [cost.resourceId]: (forge.resources[cost.resourceId] || 0) - cost.quantity } } };
}

export function applyMetallicForge(progress, action, options) {
  const craft = action.type === 'metallic-craft';
  if (craft && action.confirm !== true) return { progress, event: { type: 'error', code: 'metallic-unconfirmed', message: 'Confirm the Metallic transformation.' } };
  const plan = craft ? metallicForgePlan(progress, action.petId, action.profileId, options) : metallicForgeUpgradePlan(progress, action.id, options);
  if (!plan.available) return { progress, event: { type: 'error', code: plan.code, message: plan.message } };
  const { wallet, forge } = pay(progress, plan.cost);
  if (craft) {
    const { profile } = plan;
    const pet = { ...plan.pet, metallicId: profile.id };
    if (progress.settings.lockRare) pet.locked = true;
    const discovery = !hasMetallicDiscovery(progress, profile.id, pet.speciesId);
    return { progress: { ...progress, wallet, inventory: progress.inventory.map(item => item.id === pet.id ? pet : item),
      metallicForge: { ...addMetallicDiscovery(forge, profile.id, pet.speciesId), crafted: Math.min(maxResource, forge.crafted + 1) } },
    event: { type: 'metallic-crafted', pet, previousPet: plan.pet, profileId: profile.id, previousProfileId: plan.previousProfile?.id || null,
      discovery, freshVariant: discovery, cost: plan.cost } };
  }
  const rank = plan.rank + 1;
  const upgradeStones = spendUpgradeStone(progress, plan.stoneCost);
  return { progress: { ...progress, wallet, upgradeStones, metallicForge: { ...forge, upgrades: { ...forge.upgrades, [action.id]: rank } } },
    event: { type: 'metallic-researched', id: action.id, rank, cost: plan.cost, stoneCost: plan.stoneCost } };
}
