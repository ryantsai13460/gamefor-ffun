import { petForm } from './pet-forms.js?v=20261207-1';
import { BLACKSMITH_SITE } from './realm16.js?v=20261203-2';

export const ARMORY_SLOTS = Object.freeze(['head', 'chest', 'legs', 'wings', 'tail', 'halo', 'equipment']);
export const ARMORY_PRESET_SLOTS = Object.freeze([1, 2, 3]);
const PRESET_ACTIONS = ['armorySavePreset', 'armoryApplyPreset', 'armoryDeletePreset'];
export const ARMORY_ACTIONS = Object.freeze(['armoryCraft', 'armoryEquip', 'armoryRemove', ...PRESET_ACTIONS]);

const themes = [
  ['forest', 'Forest Guardian', 1, 0, [
    ['trail-scarf', 'Trail Scarf', 'chest', 'scarf', 24, 0, 'A short woven scarf that leaves paws and wings clear.'],
    ['clover-crown', 'Clover Crown', 'head', 'crown', 52, 1, 'A crown of overlapping leaves with an emerald centerpiece.'],
    ['forest-guardian-plate', 'Forest Guardian Plate', 'chest', 'breastplate', 76, 3, 'Bentwood chest plates with vine-shaped trim.'],
    ['forest-explorer-pack', 'Forest Explorer Pack', 'chest', 'backpack', 68, 2, 'A small expedition pack with a rolled leaf cover.'],
    ['forest-trail-greaves', 'Forest Trail Greaves', 'legs', 'greaves', 95, 4, 'Thin bentwood gaiters that move with each leg.']
  ]],
  ['chrome', 'Chrome', 3, 0, [
    ['chrome-crown', 'Chrome Crown', 'head', 'crown', 165, 6, 'Polished silver bands around an angular mirror crest.'],
    ['chrome-silver-helmet', 'Chrome Silver Helmet', 'head', 'helmet', 210, 9, 'A silver helmet with an open face and a raised brow.'],
    ['chrome-wing-guards', 'Chrome Wing Guards', 'wings', 'wing-guards', 245, 12, 'Thin mirror plates along the wing joints.'],
    ['chrome-chest-plate', 'Chrome Chest Plate', 'chest', 'breastplate', 190, 8, 'Reflective chest armor with rolled edges.']
  ]],
  ['gold', 'Golden Royal', 4, 0, [
    ['royal-sun-helm', 'Royal Sun Helm', 'head', 'helmet', 285, 13, 'An open helmet with a richly engraved golden crest.'],
    ['royal-sun-shoulders', 'Royal Sun Shoulders', 'chest', 'shoulder', 320, 16, 'Layered shoulder pieces with gold filigree.'],
    ['ruby-royal-halo', 'Ruby Royal Halo', 'halo', 'halo', 370, 16, 'A suspended gold circlet with ruby settings.'],
    ['royal-crest-greaves', 'Royal Crest Greaves', 'legs', 'greaves', 410, 19, 'Open-backed gold plates with engraved crest lines.']
  ]],
  ['diamond', 'Diamond', 5, 1, [
    ['diamond-prism-crown', 'Diamond Prism Crown', 'head', 'crown', 435, 19, 'Cut crystals rising from a fine silver setting.'],
    ['diamond-prism-tail', 'Diamond Prism Tail Guard', 'tail', 'tail-guard', 480, 22, 'Low-profile crystalline insets that move with the tail.'],
    ['diamond-drift', 'Diamond Drift', 'halo', 'trail', 415, 20, 'A line of cut crystal drops behind the companion.']
  ]],
  ['obsidian', 'Obsidian', 6, 1, [
    ['obsidian-ember-helm', 'Obsidian Ember Helm', 'head', 'helmet', 575, 24, 'Black volcanic glass with a fine violet edge.'],
    ['obsidian-horn-ring', 'Obsidian Horn Ring', 'head', 'horns', 620, 25, 'Curved glass accents for compatible horns.'],
    ['obsidian-ember-guard', 'Obsidian Ember Guard', 'chest', 'breastplate', 640, 27, 'Layered dark plates with visible purple seams.']
  ]],
  ['titanium', 'Titanium', 7, 2, [
    ['titanium-crown', 'Titanium Crown', 'head', 'crown', 740, 30, 'A silver diadem with a lit center ridge.'],
    ['titanium-dragon-wings', 'Titanium Dragon Wings', 'wings', 'wing-guards', 880, 37, 'Articulated protective plates for dragon wings.', 'dragon'],
    ['titanium-crystal-halo', 'Titanium Crystal Halo', 'halo', 'halo', 825, 32, 'Silver loops and a crystal ring with warm light channels.'],
    ['titanium-mechanical-tail', 'Titanium Mechanical Tail', 'tail', 'mechanical-tail', 910, 41, 'Linked spine plates that track a moving tail.'],
    ['titanium-energy-core', 'Titanium Energy Core', 'chest', 'core', 810, 35, 'A forward core with rotating parts and energy channels.'],
    ['titanium-royal-helmet', 'Titanium Royal Helmet', 'head', 'helmet', 900, 42, 'An open-faced royal helm with protective temple plates.'],
    ['titanium-celestial-armor', 'Titanium Celestial Armor', 'chest', 'shoulder', 1050, 48, 'Pale shell shoulder plating with raised, flowing silver edges.'],
    ['titanium-colossal-set', 'Titanium Colossal Guardian Set', 'chest', 'core', 1250, 57, 'A broad, recessed core plate and silver collar for Giant companions.', 'giant'],
    ['titanium-thruster-greaves', 'Titanium Thruster Greaves', 'legs', 'greaves', 980, 44, 'Silver struts and lit seams follow each articulated leg.'],
    ['titanium-colossal-greaves', 'Titanium Colossal Greaves', 'legs', 'greaves', 1350, 59, 'Tall layers of titanium plates built for Giant companions.', 'giant'],
    ['titanium-infinity-wings', 'Titanium Infinity Wings', 'wings', 'mechanical-wings', 1550, 60, 'Interleaving metal wings with articulated root plates.']
  ]],
  ['galaxy', 'Galaxy', 7, 2, [
    ['galaxy-orbit-crown', 'Galaxy Orbit Crown', 'head', 'crown', 800, 35, 'Tinted metal swept upward around a star cluster.'],
    ['galaxy-orbit-trail', 'Galaxy Orbit Trail', 'halo', 'trail', 875, 38, 'Suspended star shapes with softly glowing edges.'],
    ['galaxy-orbit-core', 'Galaxy Orbit Core', 'chest', 'core', 925, 43, 'A nest of linked rings around an indigo center.']
  ]],
  ['chromatic', 'Chromatic', 6, 1, [
    ['chromatic-sail-guard', 'Chromatic Sail Guards', 'wings', 'wing-guards', 700, 30, 'Iridescent beveled guards on the leading edge of each wing.'],
    ['chromatic-spectrum-halo', 'Chromatic Spectrum Halo', 'halo', 'halo', 750, 33, 'A curve of prism plates angled to change color in the light.'],
    ['chromatic-saddle', 'Chromatic Saddle', 'chest', 'backpack', 680, 35, 'A compact faceted saddle with a shifting spectrum.']
  ]],
  ['celestial', 'Celestial', 7, 2, [
    ['celestial-ivory-helm', 'Celestial Ivory Helm', 'head', 'helmet', 845, 38, 'White and gold plates with a lifted center crest.'],
    ['celestial-ivory-wings', 'Celestial Ivory Wings', 'wings', 'wing-guards', 975, 42, 'Feather-shaped guards with fine gilded edges.'],
    ['celestial-moon-halo', 'Celestial Moon Halo', 'halo', 'halo', 910, 40, 'An ivory crescent circlet above the body.']
  ]],
  ['infinity', 'Infinity', 9, 3, [
    ['infinity-aureole', 'Infinity Aureole', 'halo', 'halo', 1500, 62, 'Nested arcs and crystal points inspired by the night sky.'],
    ['infinity-horn-spires', 'Infinity Horn Spires', 'head', 'horns', 1450, 60, 'Tapered spiral horn wraps with silver inlays.'],
    ['infinity-spine', 'Infinity Spine', 'tail', 'mechanical-tail', 1700, 68, 'A segmented tail piece with alternating energy conduits.']
  ]]
];

const festivals = [
  [1, 'frozen-crystal-armor', 'Frozen Crystal Armor', 'chest', 'breastplate', 'diamond'],
  [2, 'rose-guardian-armor', 'Rose Guardian Armor', 'chest', 'shoulder', 'celestial'],
  [3, 'emerald-clover-armor', 'Emerald Clover Armor', 'chest', 'breastplate', 'forest'],
  [4, 'sakura-blossom-armor', 'Sakura Blossom Armor', 'head', 'crown', 'celestial'],
  [5, 'forest-garden-armor', 'Forest Garden Armor', 'head', 'horns', 'forest'],
  [6, 'tropical-explorer-armor', 'Tropical Explorer Armor', 'chest', 'backpack', 'gold'],
  [7, 'ocean-guardian-armor', 'Ocean Guardian Armor', 'tail', 'tail-guard', 'diamond'],
  [8, 'solar-knight-armor', 'Solar Knight Armor', 'head', 'helmet', 'gold'],
  [9, 'maple-forest-armor', 'Maple Forest Armor', 'chest', 'scarf', 'forest'],
  [10, 'pumpkin-phantom-armor', 'Pumpkin Phantom Armor', 'head', 'hat', 'obsidian'],
  [11, 'golden-harvest-armor', 'Golden Harvest Armor', 'chest', 'shoulder', 'gold'],
  [12, 'gingerbread-armor', 'Gingerbread Armor', 'chest', 'breastplate', 'forest'],
  [12, 'candy-cane-wings', 'Candy Cane Wings', 'wings', 'candy-wings', 'chrome'],
  [12, 'nutcracker-armor', 'Nutcracker Armor', 'head', 'helmet', 'gold'],
  [12, 'frost-reindeer-decorations', 'Frost Reindeer Decorations', 'head', 'horns', 'diamond'],
  [12, 'titanium-winter-armor', 'Titanium Winter Armor', 'chest', 'core', 'titanium']
];

const equipment = [
  ['training-drive', 'Training Drive', 2, 0, 90, 3, 0, { damage: .08 }],
  ['swift-sockets', 'Swift Sockets', 3, 0, 150, 7, 0, { rate: .08, speed: .10 }],
  ['prospector-lens', 'Prospector Lens', 4, 0, 260, 13, 0, { gold: .14 }],
  ['titanium-drive', 'Titanium Drive', 7, 2, 840, 38, 3, { damage: .15, rate: .07 }],
  ['titanium-harvester', 'Titanium Harvester', 8, 2, 1070, 45, 4, { damage: .08, gold: .20 }],
  ['infinity-flywheel', 'Infinity Flywheel', 10, 3, 1850, 70, 6, { damage: .12, rate: .11, speed: .12 }]
];

const freezeItem = item => Object.freeze({ ...item, cost: Object.freeze(item.cost), requires: Object.freeze(item.requires) });

export const ARMORY_ITEMS = Object.freeze([
  ...themes.flatMap(([collection, , level, rebirths, items]) => items.map(
    ([id, name, slot, style, sunbeams, crystals, description, fit]) => ({
      id, name, collection, slot, style, kind: 'cosmetic', description, cost: { sunbeams, crystals },
      requires: { level, rebirths, ...(collection === 'infinity' && { upgrade: 'giantEquipment' }) }, fit
    })
  )),
  ...festivals.map(([seasonMonth, id, name, slot, style, finish]) => ({
    id, name, collection: 'seasonal', slot, style, finish, seasonMonth, kind: 'cosmetic',
    description: 'A keepsake from the festival collection. Its recipe remains available through the archive.',
    cost: { sunbeams: id === 'titanium-winter-armor' ? 740 : 140,
      crystals: id === 'titanium-winter-armor' ? 30 : 5 },
    requires: id === 'titanium-winter-armor' ? { level: 7, rebirths: 2, seasonMonth, seasonDiscoveries: 3 } :
      { level: 2, seasonMonth, seasonDiscoveries: 1 },
    ...(id === 'frost-reindeer-decorations' && { fit: 'antlers' })
  })),
  ...equipment.map(([id, name, level, rebirths, sunbeams, crystals, ascension, bonuses]) => ({
    id, name, collection: 'equipment', slot: 'equipment', style: 'gear', kind: 'equipment',
    description: 'Statistical equipment. One copy can be fitted to one companion at a time.',
    cost: { sunbeams, crystals, ...(ascension > 0 && { ascension }) },
    requires: { level, rebirths, ...(id === 'infinity-flywheel' && { upgrade: 'giantEquipment' }) },
    bonuses: Object.freeze(bonuses)
  }))
].map(freezeItem));

export const ARMORY_COLLECTIONS = Object.freeze([
  ...themes.map(([id, label]) => ({ id, label })), { id: 'seasonal', label: 'Seasonal Archive' },
  { id: 'equipment', label: 'Field Equipment' }
].map(Object.freeze));

const store = new Map(ARMORY_ITEMS.map(item => [item.id, item]));
export const armoryItem = id => store.get(id);

export const ARMORY_BLACKSMITH = Object.freeze({
  ...BLACKSMITH_SITE, label: 'Sunstep Blacksmith'
});

export function nearBlacksmith(position) {
  return Number.isFinite(position?.x) && Number.isFinite(position?.z) &&
    Math.hypot(position.x - ARMORY_BLACKSMITH.x, position.z - ARMORY_BLACKSMITH.z) <= ARMORY_BLACKSMITH.radius;
}

const titaniumPowerPerRank = .08;
const titaniumEfficiencyPerRank = .12;
const giantEfficiencyPerRank = .10;

export const ARMORY_UPGRADES = Object.freeze([
  { id: 'titaniumPower', name: 'Titanium Power', label: 'Titanium and Chromatic damage', effect: 'damage', amount: titaniumPowerPerRank,
    level: 7, rebirths: 2, costs: [8, 15, 30], currency: 'crystals',
    description: 'Increases damage by 8% per rank for Titanium and Chromatic companions, including Giants.' },
  { id: 'titaniumEfficiency', name: 'Titanium Armor Efficiency', label: 'Titanium equipment bonuses',
    effect: 'equipment', amount: titaniumEfficiencyPerRank, level: 8, rebirths: 2, costs: [3, 6, 12], currency: 'ascension',
    description: 'Increases the bonuses from a fitted Titanium Drive or Titanium Harvester by 12% of their listed value per rank.' },
  { id: 'giantEquipment', name: 'Giant Equipment Research', label: 'Giant equipment bonuses',
    effect: 'equipment', amount: giantEfficiencyPerRank, level: 8, rebirths: 2, costs: [4, 8, 15], currency: 'ascension',
    description: 'Increases fitted equipment bonuses for Giants by 10% of their listed value per rank. Its first rank unlocks Infinity recipes.' }
].map(upgrade => Object.freeze({ ...upgrade, group: 'Armory', costs: Object.freeze(upgrade.costs) })));

const titaniumEquip = new Set(['titanium-drive', 'titanium-harvester']);
const winged = new Set(['bird', 'blossom-bee', 'butterfly', 'canopy-toucan', 'dove', 'dragon', 'griffin', 'hummingbird',
  'ice-tern', 'iris-moth', 'magpie', 'mesa-griffin', 'moth', 'owl', 'parrot', 'petal-drake', 'phoenix', 'wyvern']);
const tailed = new Set(['armadillo', 'axolotl', 'cat', 'deer', 'dragon', 'dune-skink', 'fox', 'gecko', 'jade-serpent',
  'lion', 'lynx', 'otter', 'petal-drake', 'pup', 'rime-wyrm', 'salamander', 'sand-cat', 'serpent', 'stoat', 'tiger', 'wolf', 'wyvern', 'yak']);
const horned = new Set(['avalanche-ram', 'bell-fawn', 'deer', 'dragon', 'glacier-muskox', 'ibex', 'kirin',
  'petal-drake', 'stag', 'wind-gazelle', 'wyvern', 'yak']);
const antlered = new Set(['bell-fawn', 'deer', 'kirin', 'stag']);
const drakes = new Set(['dragon', 'petal-drake', 'wyvern']);
const greaveFit = new Set(['armadillo', 'avalanche-ram', 'bear', 'bell-fawn', 'cat', 'deer', 'dragon', 'fox', 'gecko',
  'glacier-muskox', 'guardian', 'hare', 'ibex', 'kirin', 'lion', 'lynx', 'petal-drake', 'porcupine', 'pup', 'sand-cat',
  'snow-marmot', 'stag', 'stoat', 'tiger', 'vine-tapir', 'wind-gazelle', 'wolf', 'wyvern', 'yak']);
const fragileFit = new Set(['crab', 'manta', 'octopus', 'seahorse', 'slug', 'butterfly', 'moth', 'iris-moth',
  'blossom-bee', 'orchid-mantis', 'beetle', 'sun-scarab']);

export function canWear(item, species, pet) {
  if (!item || !species) return false;
  const shape = species.shape;
  if (item.fit === 'giant' && petForm(pet?.variant).size !== 'giant') return false;
  if (item.fit === 'dragon' && !drakes.has(shape)) return false;
  if (item.fit === 'antlers' && !antlered.has(shape)) return false;
  if (item.slot === 'legs') return greaveFit.has(shape) && !['snowman', 'evergreen'].includes(species.anatomyDetail);
  if (item.slot === 'wings') return winged.has(shape);
  if (item.slot === 'tail') return tailed.has(shape);
  if (item.style === 'horns') return horned.has(shape);
  if (item.slot === 'chest' || item.style === 'helmet') return !fragileFit.has(shape);
  return ARMORY_SLOTS.includes(item.slot);
}

export function createArmory() {
  return { unlocked: [], loadouts: {}, presets: {} };
}

function restoreLoadouts(saved, inventory, speciesById, owned) {
  if (!saved || typeof saved !== 'object') return {};
  const loadouts = [];
  const usedEquipment = new Set();
  for (const pet of inventory) {
    if (!Object.hasOwn(saved, pet.id)) continue;
    const entry = saved[pet.id];
    if (!entry || typeof entry !== 'object') continue;
    const species = speciesById?.get(pet.speciesId);
    const fitted = {};
    for (const slot of ARMORY_SLOTS) {
      const item = armoryItem(entry[slot]);
      if (!item || item.slot !== slot || !owned.has(item.id) || !canWear(item, species, pet)) continue;
      if (item.kind === 'equipment') {
        if (usedEquipment.has(item.id)) continue;
        usedEquipment.add(item.id);
      }
      fitted[slot] = item.id;
    }
    if (Object.keys(fitted).length) loadouts.push([pet.id, fitted]);
  }
  return Object.fromEntries(loadouts);
}

export function restoreArmory(saved, inventory = [], speciesById) {
  const owned = new Set(Array.isArray(saved?.unlocked) ? saved.unlocked : []);
  const unlocked = ARMORY_ITEMS.filter(item => owned.has(item.id)).map(item => item.id);
  const loadouts = restoreLoadouts(saved?.loadouts, inventory, speciesById, owned);
  const presets = {};
  for (const slot of ARMORY_PRESET_SLOTS) {
    const savedLoadouts = saved?.presets?.[slot]?.loadouts;
    if (!savedLoadouts || typeof savedLoadouts !== 'object' || Array.isArray(savedLoadouts)) continue;
    presets[slot] = { loadouts: restoreLoadouts(savedLoadouts, inventory, speciesById, owned) };
  }
  return { unlocked, loadouts, presets };
}

export function removePetLoadouts(armory, petIds) {
  if (!armory) return createArmory();
  const prune = current => {
    if (!petIds.some(id => Object.hasOwn(current, id))) return current;
    const next = { ...current };
    for (const id of petIds) delete next[id];
    return next;
  };
  const loadouts = prune(armory.loadouts);
  const presets = { ...armory.presets };
  let changed = loadouts !== armory.loadouts;
  for (const [slot, preset] of Object.entries(presets)) {
    const next = prune(preset.loadouts);
    if (next === preset.loadouts) continue;
    presets[slot] = { loadouts: next };
    changed = true;
  }
  return changed ? { ...armory, loadouts, presets } : armory;
}

export function gearForPet(progress, pet) {
  const id = typeof pet === 'string' ? pet : pet?.id;
  const loadouts = progress?.armory?.loadouts;
  if (!loadouts || !Object.hasOwn(loadouts, id)) return [];
  const fitted = loadouts[id];
  return ARMORY_SLOTS.flatMap(slot => {
    const item = armoryItem(fitted[slot]);
    return item?.slot === slot ? [item] : [];
  });
}

export function armoryFormDamage(progress, pet) {
  const material = petForm(pet?.variant).material;
  return material === 'titanium' || material === 'chromatic' ? 1 + (progress?.upgrades?.titaniumPower || 0) * titaniumPowerPerRank : 1;
}

export function armoryUpgradeLock(progress, upgrade) {
  const variants = progress.variantDiscoveries || [];
  const discovered = form => variants.some(key => form(petForm(key.slice(key.indexOf(':') + 1))));
  if (upgrade.id === 'titaniumPower' && !discovered(form => form.material === 'titanium' || form.material === 'chromatic')) {
    return 'Discover a Titanium or Chromatic companion first.';
  }
  if (upgrade.id === 'titaniumEfficiency' && !progress.armory?.unlocked?.some(id => titaniumEquip.has(id))) {
    return 'Craft a Titanium Drive or Titanium Harvester first.';
  }
  if (upgrade.id === 'giantEquipment' && !discovered(form => form.size === 'giant')) {
    return 'Discover a Giant companion first.';
  }
  return '';
}

const noBonuses = Object.freeze({ damage: 0, rate: 0, speed: 0, gold: 0 });

export function equipmentBonuses(progress, pet) {
  const item = armoryItem(progress?.armory?.loadouts?.[pet?.id]?.equipment);
  if (item?.kind !== 'equipment') return noBonuses;
  const efficiency = titaniumEquip.has(item.id) ? (progress.upgrades?.titaniumEfficiency || 0) * titaniumEfficiencyPerRank : 0;
  const giant = petForm(pet.variant).size === 'giant' ? (progress.upgrades?.giantEquipment || 0) * giantEfficiencyPerRank : 0;
  const factor = 1 + efficiency + giant;
  const bonuses = item.bonuses;
  return { damage: (bonuses.damage || 0) * factor, rate: (bonuses.rate || 0) * factor,
    speed: (bonuses.speed || 0) * factor, gold: (bonuses.gold || 0) * factor };
}

const currencyNames = { sunbeams: 'Gold', crystals: 'Crystals', ascension: 'Ascension Crystals' };
const monthNames = Object.freeze(['January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December']);

function unavailable(code, message) {
  return { available: false, owned: false, code, message };
}

export function craftStatus(progress, item, { level = 1, position, speciesById, seasonDiscoveries } = {}) {
  if (!item) return unavailable('unknown-armory-item', 'Choose an available armory recipe.');
  if (progress.armory?.unlocked?.includes(item.id)) return { available: false, owned: true, message: 'Already crafted.' };
  const needs = item.requires;
  if (level < needs.level) return unavailable('armory-level-locked', 'Requires Level ' + needs.level + '.');
  if ((progress.rebirths || 0) < (needs.rebirths || 0)) {
    return unavailable('armory-rebirth-locked', 'Requires ' + needs.rebirths + ' rebirths.');
  }
  if (needs.upgrade && !progress.upgrades?.[needs.upgrade]) {
    const research = ARMORY_UPGRADES.find(entry => entry.id === needs.upgrade)?.name;
    return unavailable('armory-research-locked', 'Requires ' + research + ' rank 1.');
  }
  if (needs.seasonMonth) {
    const count = typeof seasonDiscoveries === 'number' ? seasonDiscoveries : (progress.discovered || [])
      .filter(id => speciesById?.get(id)?.seasonMonth === needs.seasonMonth).length;
    if (count < needs.seasonDiscoveries) {
      const label = monthNames[needs.seasonMonth - 1] + ' Festival collection';
      return unavailable('armory-season-locked', needs.seasonDiscoveries === 1 ?
        'Discover one companion in the ' + label + '.' : 'Discover ' + needs.seasonDiscoveries + ' companions in the ' + label + '.');
    }
  }
  for (const [currency, amount] of Object.entries(item.cost)) {
    if ((progress.wallet?.[currency] || 0) < amount) {
      return unavailable('armory-materials', 'This recipe requires ' + amount + ' ' + currencyNames[currency] + '.');
    }
  }
  if (!nearBlacksmith(position)) return unavailable('armory-out-of-range', 'Bring these materials to the Sunstep Blacksmith.');
  return { available: true, owned: false, message: 'Ready to craft.' };
}

function denied(progress, code, message) {
  return { progress, event: { type: 'error', code, message } };
}

function applyPresetAction(progress, armory, { type, slot }, speciesById) {
  if (!ARMORY_PRESET_SLOTS.includes(slot)) return denied(progress, 'armory-preset-slot', 'Choose preset 1, 2, or 3.');
  const presets = { ...armory.presets };
  const itemIds = new Set(armory.unlocked);
  if (type === 'armorySavePreset') {
    presets[slot] = { loadouts: restoreLoadouts(armory.loadouts, progress.inventory, speciesById, itemIds) };
    return { progress: { ...progress, armory: { ...armory, presets } },
      event: { type: 'armory-preset-saved', slot, message: 'Preset ' + slot + ' saved.' } };
  }
  if (!presets[slot]) return denied(progress, 'armory-preset-empty', 'This preset has not been saved yet.');
  if (type === 'armoryDeletePreset') {
    delete presets[slot];
    return { progress: { ...progress, armory: { ...armory, presets } },
      event: { type: 'armory-preset-deleted', slot, message: 'Preset ' + slot + ' cleared.' } };
  }
  const loadouts = restoreLoadouts(presets[slot].loadouts, progress.inventory, speciesById, itemIds);
  return { progress: { ...progress, armory: { ...armory, loadouts } },
    event: { type: 'armory-preset-applied', slot, message: 'Preset ' + slot + ' equipped.' } };
}

export function applyArmoryAction(progress, action, { position, level, speciesById } = {}) {
  const armory = progress.armory || createArmory();
  if (PRESET_ACTIONS.includes(action.type)) return applyPresetAction(progress, armory, action, speciesById);
  const item = armoryItem(action.itemId);
  if (action.type === 'armoryCraft') {
    const plan = craftStatus(progress, item, { position, level, speciesById });
    if (!plan.available) return denied(progress, plan.owned ? 'armory-owned' : plan.code, plan.message);
    const wallet = { ...progress.wallet };
    for (const [currency, amount] of Object.entries(item.cost)) wallet[currency] = (wallet[currency] || 0) - amount;
    return { progress: { ...progress, wallet, armory: { ...armory, unlocked: [...armory.unlocked, item.id] } },
      event: { type: 'armory-crafted', itemId: item.id, message: item.name + ' crafted.' } };
  }

  const pet = progress.inventory.find(entry => entry.id === action.petId);
  if (!pet) return denied(progress, 'unknown-pet', 'Choose a companion you own.');
  const fitted = { ...armory.loadouts[pet.id] };
  let event;
  if (action.type === 'armoryEquip') {
    if (!item || !armory.unlocked.includes(item.id)) return denied(progress, 'armory-unowned', 'Craft this item before equipping it.');
    if (!canWear(item, speciesById?.get(pet.speciesId), pet)) {
      return denied(progress, 'armory-fit', 'This item does not fit the selected companion.');
    }
    if (fitted[item.slot] === item.id) return denied(progress, 'armory-already-equipped', 'This item is already fitted to this companion.');
    if (item.kind === 'equipment' && Object.values(armory.loadouts).some(loadout => loadout.equipment === item.id)) {
      return denied(progress, 'armory-equipment-in-use', 'Remove this equipment from its current companion first.');
    }
    fitted[item.slot] = item.id;
    event = { type: 'armory-equipped', petId: pet.id, itemId: item.id, slot: item.slot, message: item.name + ' equipped.' };
  } else if (action.type === 'armoryRemove' && ARMORY_SLOTS.includes(action.slot) && fitted[action.slot]) {
    const itemId = fitted[action.slot];
    delete fitted[action.slot];
    event = { type: 'armory-removed', petId: pet.id, itemId, slot: action.slot, message: armoryItem(itemId).name + ' removed.' };
  } else {
    return denied(progress, 'armory-slot-unavailable', 'Choose a fitted item to remove.');
  }
  const loadouts = { ...armory.loadouts };
  if (Object.keys(fitted).length) loadouts[pet.id] = fitted;
  else delete loadouts[pet.id];
  return { progress: { ...progress, armory: { ...armory, loadouts } }, event };
}
