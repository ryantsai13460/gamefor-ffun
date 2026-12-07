import { meetsBiomeProgression, EXPEDITION_BIOMES, expeditionEggAt, OVERWORLD_BIOMES, OVERWORLD_SURVEYS, PERMANENT_BIOMES, REGION_SURVEYS,
  TRAVEL_BIOMES, WORLD_EXTENT } from './biomes.js?v=20261207-3';
import { canFarmArea, crystalAtId, CRYSTAL_SITES, FARM_PRIORITIES, farmSettings, farmingAreaAt, isGiantCrystalSite } from './farming.js?v=20261207-4';
import { canOperateGenerator, createGeneratorProgress, GENERATOR_ACHIEVEMENTS, GENERATOR_UPGRADES,
  generatorAction, generatorEggCost, generatorPlan, restoreGeneratorProgress, spendGeneratorCharge } from './generator.js?v=20261202-7';
import { BESTIARY_EGGS, BESTIARY_HABITATS, BESTIARY_PETS, PET_RARITIES } from './bestiary.js?v=20261124-1';
import { OVERWORLD_EGGS, OVERWORLD_HABITATS, OVERWORLD_PETS } from './overworld-pets.js?v=20261202-1';
import { applyStoryAction, restoreStory, STORY_ACTIONS } from './story.js?v=20261207-4';
import { FORM_SCHEMA, migratePetForm, petForm, VARIANTS } from './pet-forms.js?v=20261207-1';
import { combatResearch, FAMILY_RESEARCH } from './family-research.js?v=20261202-7';
import { FLAGSHIP_PETS, SEASONAL_PETS, SPECIAL_EGGS, SPECIAL_PETS } from './special-families.js?v=20261207-3';
import { applySeasonAction, restoreSeasons, SEASON_ACTIONS } from './seasonal.js?v=20261207-3';
import { applyArmoryAction, ARMORY_ACTIONS, ARMORY_UPGRADES, armoryFormDamage, armoryUpgradeLock, equipmentBonuses,
  removePetLoadouts, restoreArmory } from './armory.js?v=20261207-3';
import { activateCrystalBuff, CRYSTAL_RESEARCH, crystalMagnetBonuses, restoreCrystalBuffs } from './crystal-research.js?v=20261207-3';
import { AETHERWATCH_COMPANION_EGG, GIANT_EGGS, GIANT_PETS } from './giant-pets.js?v=20261207-3';
import { applyResearchHubAction, fusionScholarReward, restoreResearchHub } from './research-hub.js?v=20261207-4';
import { discoveryIndex, giantPulse, metalTrait, VARIANT_RESEARCH, variantResearchLock } from './variant-research.js?v=20261207-1';
import { hatchInterval, hatchVariantWeights, RARITY_SHOP_UPGRADES, rarityShopMultiplier, rarityUpgradePreview } from './rarity-shop.js?v=20261207-4';
import { ATLAS_EGGS, ATLAS_PETS } from './wildlife-atlas.js?v=20261203-5';
import { addMetallicDiscovery, applyMetallicForge, awardMetallicFragments, createMetallicForge,
  metallicDamageMultiplier, metallicProfile, METALLIC_BY_ID, restoreMetallicForge } from './metallic-forge.js?v=20261207-4';
import { completeGiantMiningBreak, createGiantMining, eligibleGiantSpecies, prepareGiantFragmentClaim,
  prepareGiantMiningUpgrade, restoreGiantMining } from './giant-mining.js?v=20261207-4';
import { GIANT_MINE_STATION } from './special-biomes.js?v=20261207-3';
import { awardUpgradeStones, formatStoneCost, restoreUpgradeStones, spendUpgradeStone,
  stoneCostForUpgrade } from './upgrade-stones.js?v=20261207-4';

export { BESTIARY_HABITATS, OVERWORLD_HABITATS, PET_RARITIES, VARIANTS };

export const SAVE_VERSION = 1;
export const WORLD_LIMIT = WORLD_EXTENT;
export const SPAWN = Object.freeze({ x: 0, z: 11 });
export const HATCHERY = Object.freeze({ x: 0, z: -4 });
export const GATHER_DISTANCE = 3;
export const REBIRTH_ALTAR = Object.freeze({ x: -22, z: -19, radius: 3.2 });

function frozenCatalog(items) {
  return Object.freeze(items.map(Object.freeze));
}

const classicPets = frozenCatalog([
  { id: 'twigpup', name: 'Twigpup', rarity: 'common', power: 4, color: '#be8161', accent: '#ffe2a0', shape: 'pup' },
  { id: 'thimblehare', name: 'Thimblehare', rarity: 'common', power: 5, color: '#aa82dc', accent: '#f8d4e9', shape: 'hare' },
  { id: 'budfinch', name: 'Budfinch', rarity: 'common', power: 6, color: '#f3c76b', accent: '#fff6c6', shape: 'bird' },
  { id: 'mosswhisker', name: 'Mosswhisker', rarity: 'common', power: 7, color: '#77a87c', accent: '#e0f0a6', shape: 'cat' },
  { id: 'puddlepop', name: 'Puddlepop', rarity: 'uncommon', power: 9, color: '#72bcd8', accent: '#efb7d8', shape: 'axolotl' },
  { id: 'plumhop', name: 'Plumhop', rarity: 'uncommon', power: 10, color: '#78568a', accent: '#f6cb75', shape: 'frog' },
  { id: 'sundrop', name: 'Sundrop', rarity: 'rare', power: 13, color: '#de8d49', accent: '#ffe8ab', shape: 'bear' },
  { id: 'kiteroot', name: 'Kiteroot', rarity: 'rare', power: 15, color: '#d268a1', accent: '#ffd2b4', shape: 'moth' },
  { id: 'brambleflare', name: 'Brambleflare', rarity: 'epic', power: 19, color: '#ad4b46', accent: '#ffc469', shape: 'fox' },
  { id: 'daybreak', name: 'Daybreak', rarity: 'legendary', power: 25, color: '#eb8c73', accent: '#fffae0', shape: 'deer' },
  { id: 'fernskip', name: 'Fernskip', rarity: 'common', power: 10, color: '#588c78', accent: '#a6edd0', shape: 'deer' },
  { id: 'lanternslug', name: 'Lanternslug', rarity: 'common', power: 11, color: '#e2aa48', accent: '#f6f2ad', shape: 'slug' },
  { id: 'mistkit', name: 'Mistkit', rarity: 'common', power: 12, color: '#708ec1', accent: '#d7e9ff', shape: 'cat' },
  { id: 'pearlfin', name: 'Pearlfin', rarity: 'uncommon', power: 14, color: '#edd7d9', accent: '#6edbc9', shape: 'axolotl' },
  { id: 'starlint', name: 'Starlint', rarity: 'uncommon', power: 16, color: '#7a65ae', accent: '#e6d2f8', shape: 'owl' },
  { id: 'emberbrush', name: 'Emberbrush', rarity: 'rare', power: 19, color: '#a95966', accent: '#ffcc86', shape: 'fox' },
  { id: 'rainruby', name: 'Rainruby', rarity: 'rare', power: 22, color: '#2b9385', accent: '#ed7991', shape: 'frog' },
  { id: 'silverbun', name: 'Silverbun', rarity: 'epic', power: 25, color: '#a2adc7', accent: '#f6f2ff', shape: 'hare' },
  { id: 'moonmote', name: 'Moonmote', rarity: 'legendary', power: 31, color: '#5d73c2', accent: '#c3f5ff', shape: 'moth' },
  { id: 'auroracub', name: 'Auroracub', rarity: 'mythic', power: 42, color: '#3c5d92', accent: '#a4ffd7', shape: 'bear' },
  { id: 'cinderskip', name: 'Cinderskip', rarity: 'common', power: 24, color: '#955b50', accent: '#fecd8e', shape: 'hare', generation: 2 },
  { id: 'glowgill', name: 'Glowgill', rarity: 'uncommon', power: 33, color: '#6babb5', accent: '#fff394', shape: 'axolotl', generation: 2 },
  { id: 'flintowl', name: 'Flintowl', rarity: 'rare', power: 44, color: '#65728e', accent: '#e6d5a4', shape: 'owl', generation: 2 },
  { id: 'shardstoat', name: 'Shardstoat', rarity: 'epic', power: 54, color: '#b58c9a', accent: '#ffc6a8', shape: 'fox', generation: 2 },
  { id: 'forgeheart', name: 'Forgeheart', rarity: 'legendary', power: 69, color: '#783d55', accent: '#ffb873', shape: 'bear', generation: 2 },
  { id: 'tidecup', name: 'Tidecup', rarity: 'common', power: 22, color: '#db806a', accent: '#ffe0a4', shape: 'crab', biomeId: 'glasswater' },
  { id: 'reedwake', name: 'Reedwake', rarity: 'uncommon', power: 29, color: '#508b8b', accent: '#ebcea4', shape: 'otter', biomeId: 'glasswater' },
  { id: 'tesselshell', name: 'Tesselshell', rarity: 'rare', power: 37, color: '#66a796', accent: '#f9d897', shape: 'turtle', biomeId: 'glasswater' },
  { id: 'glassfin', name: 'Glassfin', rarity: 'legendary', power: 44, color: '#4daec5', accent: '#b2f9ec', shape: 'seahorse', biomeId: 'glasswater' },
  { id: 'mirrorwake', name: 'Mirrorwake', rarity: 'mythic', power: 61, color: '#5868a9', accent: '#d1fff5', shape: 'manta', biomeId: 'glasswater' },
  { id: 'thawhoof', name: 'Thawhoof', rarity: 'common', power: 52, color: '#91a6bb', accent: '#f1e8d9', shape: 'yak', generation: 2, biomeId: 'frostpine' },
  { id: 'snowstitch', name: 'Snowstitch', rarity: 'uncommon', power: 58, color: '#b5b8e1', accent: '#e4fbff', shape: 'hare', generation: 2, biomeId: 'frostpine' },
  { id: 'windquill', name: 'Windquill', rarity: 'rare', power: 70, color: '#5b83aa', accent: '#d6ecff', shape: 'owl', generation: 2, biomeId: 'frostpine' },
  { id: 'rimecoil', name: 'Rimecoil', rarity: 'legendary', power: 84, color: '#8cc6cb', accent: '#e8faf4', shape: 'stoat', generation: 2, biomeId: 'frostpine' },
  { id: 'aurorawing', name: 'Aurorawing', rarity: 'mythic', power: 107, color: '#6a81c7', accent: '#98ffce', shape: 'moth', generation: 2, biomeId: 'frostpine' },
  { id: 'coalfrill', name: 'Coalfrill', rarity: 'common', power: 89, color: '#a34e59', accent: '#ffb056', shape: 'salamander', generation: 3, biomeId: 'cinderbloom' },
  { id: 'clinkhide', name: 'Clinkhide', rarity: 'uncommon', power: 104, color: '#703f6a', accent: '#ff9761', shape: 'armadillo', generation: 3, biomeId: 'cinderbloom' },
  { id: 'cinderhorn', name: 'Cinderhorn', rarity: 'rare', power: 120, color: '#8d5042', accent: '#ffda7a', shape: 'yak', generation: 3, biomeId: 'cinderbloom' },
  { id: 'spindleflare', name: 'Spindleflare', rarity: 'legendary', power: 143, color: '#963d75', accent: '#ffbb88', shape: 'moth', generation: 3, biomeId: 'cinderbloom' },
  { id: 'embercoil', name: 'Embercoil', rarity: 'mythic', power: 175, color: '#562e63', accent: '#ffc747', shape: 'dragon', generation: 3, biomeId: 'cinderbloom' }
].map(pet => ({ generation: 1, ...pet })));

const relicEggId = 'caldera-relic';
const relicPets = frozenCatalog([
  { id: 'daystar-phoenix', name: 'Daystar Phoenix', rarity: 'mythic', power: 156, color: '#bd4c43', accent: '#ffe2a4',
    shape: 'phoenix', combatRole: 'scout', attackRate: 1.29, movementSpeed: 8.1,
    description: 'A phoenix with copper pinions and three streaming tail feathers. It nests in the warm cracks of the caldera.' },
  { id: 'basalt-hydra', name: 'Basalt Hydra', rarity: 'mythic', power: 168, color: '#3c6161', accent: '#dcf099',
    shape: 'hydra', combatRole: 'striker', attackRate: .96, movementSpeed: 6.2,
    description: 'Three inquisitive heads share a single low-slung body armored with sea-green basalt.' }
].map(pet => ({ ...pet, generation: 3, biomeId: 'cinderbloom', eggId: relicEggId })));

export const PETS = Object.freeze([...classicPets, ...BESTIARY_PETS, ...OVERWORLD_PETS, ...relicPets, ...SPECIAL_PETS,
  ...SEASONAL_PETS, ...GIANT_PETS, ...ATLAS_PETS, ...FLAGSHIP_PETS]);

export const GENERATIONS = frozenCatalog([
  { id: 1, name: 'Meadow', rebirths: 0, description: 'Collect woodland and shoreline companions from Sunstep Meadow and Glasswater Coast.' },
  { id: 2, name: 'Emberdeep', rebirths: 1, description: 'Your first rebirth opens the Emberdeep collection and the route toward Frostpine.' },
  { id: 3, name: 'Cinderbloom', rebirths: 2, description: 'Your second rebirth unlocks the third generation. Reach Level 7 to enter Cinderbloom Basin.' }
]);

function weightedPool(species, weights) {
  return frozenCatalog(weights.map((weight, index) => ({ speciesId: species[index].id, weight })));
}

const expeditionEggs = {
  glasswater: { name: 'Tideglass Egg', description: 'A salt-polished shell with swift shoreline pets.', cost: 112, color: '#72dfd0',
    weights: [4100, 2750, 1900, 1050, 200] },
  frostpine: { name: 'Rimebranch Egg', description: 'An icy shell that shelters sure-footed alpine pets.', cost: 215, color: '#a6d6f2',
    weights: [3950, 2780, 2010, 1040, 220] },
  cinderbloom: { name: 'Caldera Egg', description: 'A basalt shell that holds the expedition’s strongest pets.', cost: 375, color: '#f7a365',
    weights: [3800, 2810, 2050, 1100, 240] }
};

function advancedEggPrice(egg) {
  if (egg.id === relicEggId || egg.level < 5) return egg.cost;
  const byLevel = [1.8, 2.5, 3.4, 4.3, 5.6, 7.2, 8.5];
  const multiplier = byLevel[Math.min(byLevel.length - 1, egg.level - 5)];
  return Math.ceil(egg.cost * multiplier / 10) * 10;
}

export const EGGS = frozenCatalog([
  { id: 'sunmeadow', name: 'Sunmeadow Egg', description: 'Warm shells from Sunstep Meadow. A gentle start with two elusive finds.', cost: 18, level: 1, color: '#ffcb78',
    pool: weightedPool(PETS.slice(0, 10), [2400, 1900, 1700, 1450, 1000, 680, 470, 240, 120, 40]) },
  { id: 'moonbloom', name: 'Moonbloom Egg', description: 'An evening bloom with a stronger collection and the chance to meet Auroracub.', cost: 62, level: 3, color: '#b7a2ff',
    pool: weightedPool(PETS.slice(10, 20), [2150, 1800, 1550, 1350, 1100, 850, 600, 370, 180, 50]) },
  { id: 'embergeode', name: 'Ember Geode Egg', description: 'A warm geode from the Rebirth Cave. Its companions have stronger gathering power.', cost: 85, level: 3, color: '#ea8b63', generation: 2,
    pool: weightedPool(PETS.slice(20, 25), [4100, 3000, 1900, 850, 150]) },
  ...EXPEDITION_BIOMES.map(({ id: biomeId, eggId: id, level, rebirths }) => {
    const { weights, ...details } = expeditionEggs[biomeId];
    return { id, biomeId, level, generation: rebirths + 1, ...details,
      pool: weightedPool(classicPets.filter(pet => pet.biomeId === biomeId), weights) };
  }),
  { id: relicEggId, name: 'Caldera Relic Egg', description: 'A fossil shell from Cinderbloom with two ancient mythical companions.',
    biomeId: 'cinderbloom', generation: 3, level: 7, color: '#f89468', cost: 1750, pool: weightedPool(relicPets, [6500, 3500]) },
  ...BESTIARY_EGGS,
  ...OVERWORLD_EGGS,
  ...SPECIAL_EGGS,
  ...GIANT_EGGS,
  AETHERWATCH_COMPANION_EGG,
  ...ATLAS_EGGS
].map(egg => ({ generation: 1, ...egg, cost: advancedEggPrice(egg) })));

export const NODES = frozenCatalog([
  { id: 'path-bloom', x: -3.8, z: 8, kind: 'bloom', label: 'Pathbloom', reward: 10, cooldownMs: 4600 },
  { id: 'sun-bloom', x: 6, z: 7, kind: 'bloom', label: 'Sunbloom', reward: 10, cooldownMs: 4600 },
  { id: 'reed-bloom', x: -10, z: 2, kind: 'bloom', label: 'Reedbloom', reward: 12, cooldownMs: 5000 },
  { id: 'orchard-bloom', x: 11, z: -2, kind: 'bloom', label: 'Orchardbloom', reward: 12, cooldownMs: 5000 },
  { id: 'ridge-stone', x: 15, z: 5.5, kind: 'stone', label: 'Ridge pebble', reward: 15, cooldownMs: 6000 },
  { id: 'clover-stone', x: -14, z: 12, kind: 'stone', label: 'Clover pebble', reward: 15, cooldownMs: 6000 },
  { id: 'fern-stone', x: -10, z: -10.5, kind: 'stone', label: 'Fern pebble', reward: 16, cooldownMs: 6500 },
  { id: 'brook-crystal', x: -18, z: -7, kind: 'crystal', label: 'Brook crystal', reward: 19, crystals: 2, cooldownMs: 8500 },
  { id: 'ridge-crystal', x: 15, z: -11, kind: 'crystal', label: 'Ridge crystal', reward: 19, crystals: 2, cooldownMs: 8500 },
  { id: 'crown-crystal', x: 5, z: -17, kind: 'crystal', label: 'Crown crystal', reward: 22, crystals: 3, cooldownMs: 10000 }
]);

const upgradeData = [
  { id: 'petDamage', name: 'Pet damage', description: 'Adds 18% to each hit per rank.', costs: [38, 150, 690, 3500], level: 1 },
  { id: 'attackRate', name: 'Pet attack rate', description: 'Adds 12% to attack frequency per rank.', costs: [45, 175, 760, 3700], level: 2 },
  { id: 'petSpeed', name: 'Pet movement', description: 'Adds 0.8 m/s to trips between crystals per rank.', costs: [32, 130, 580], level: 1 },
  { id: 'specialCrystalLuck', name: 'Rare crystal luck', description: 'Each rank adds 1.1 percentage points to Gleam and 0.2 to unlocked Exotic respawns.', costs: [62, 260, 1450], level: 2 },
  { id: 'magnetRange', name: 'Magnet range', description: 'Adds 1.1 steps of reach for collecting nearby resource drops.', costs: [24, 50, 85, 125, 175], level: 1 },
  { id: 'magnetSpeed', name: 'Magnet speed', description: 'Shortens pickup time and speeds up flying rewards.', costs: [30, 65, 105], level: 1 },
  { id: 'magnetEfficiency', name: 'Magnet efficiency', description: 'Raises Gold rewards by 10% per rank together with other permanent bonuses.', costs: [42, 165, 720], level: 2 },
  { id: 'magnetSlots', name: 'Magnet capacity', description: 'Attracts two additional Gold piles at once per rank.', costs: [46, 100, 172], level: 2 },
  { id: 'remoteMagnet', name: 'Remote magnet', description: 'Collects Gold from the unlocked field your companions are assigned to while you are away.', costs: [90], level: 2 },
  { id: 'autoHatch', name: 'Auto Hatch', description: 'Unlocks a repeat hatch you start yourself each session.', costs: [36], level: 2 },
  { id: 'eggLuck', name: 'Egg species luck', description: 'Adds 15% to the draw weight of rare and stronger species per rank.', costs: [64, 132, 216], level: 3 },
  { id: 'variantLuck', name: 'Variant discovery', description: 'Adds 20% to the draw weight of rare variants per rank.', costs: [72, 150, 250], level: 3 },
  { id: 'hatchSpeed', name: 'Hatch speed', description: 'Shortens the time between hatches.', costs: [42, 98, 180], level: 2 },
  { id: 'multiHatch', name: 'Multi-Hatch', description: 'Unlocks hatching up to three eggs at a time.', costs: [70], level: 3 },
  { id: 'autoCollect', name: 'Auto Collect', description: 'Unlocks the automatic Gold pickup setting and grants it 1.75 m of extra reach.', costs: [58], level: 3 },
  { id: 'harvest', name: 'Harvest bonus', description: 'Collects two more Gold per resource for each rank.', costs: [32, 145, 575], level: 2 },
  { id: 'teamSize', name: 'Team size', description: 'Adds one equipped pet slot per rank.', costs: [52, 135], level: 3 },
  { id: 'capacity', name: 'Habitat space', description: 'Adds twelve inventory spaces per rank.', costs: [4, 9, 16], currency: 'crystals', level: 2 },
  { id: 'habitatAnnex', name: 'Habitat annex', description: 'Adds 56 more pet slots per rank.',
    costs: [15, 24, 36, 50, 68, 90, 115, 140], currency: 'crystals', level: 3 },
  { id: 'habitatReserve', name: 'Habitat reserve', description: 'Adds 64 more pet slots per rank for permanent and festival companions.',
    costs: [38, 55, 75, 100, 130], currency: 'crystals', level: 5 },
  { id: 'wildlifeVault', name: 'Wildlife vault', description: 'Adds 128 more companion slots per rank for expanded collections.',
    costs: [48, 70, 95, 125, 160, 205], currency: 'crystals', level: 6 },
  { id: 'ascensionReach', name: 'Ascension reach', description: 'Adds 1.6 permanent steps of magnet reach per rank.', costs: [2, 4, 7], currency: 'ascension', level: 3, rebirths: 1 },
  { id: 'ascensionYield', name: 'Ascension yield', description: 'Increases Gold rewards by 12% per rank.', costs: [2, 4, 7], currency: 'ascension', level: 3, rebirths: 1 },
  ...GENERATOR_UPGRADES,
  ...FAMILY_RESEARCH,
  ...ARMORY_UPGRADES,
  ...CRYSTAL_RESEARCH,
  ...VARIANT_RESEARCH,
  ...RARITY_SHOP_UPGRADES
];

export const UPGRADES = frozenCatalog(upgradeData.map(upgrade => ({
  currency: 'sunbeams', ...upgrade, costs: Object.freeze(upgrade.costs)
})));

const byId = items => new Map(items.map(item => [item.id, item]));
const petById = byId(PETS);
const variantById = byId(VARIANTS);
const eggById = byId(EGGS);
const nodeById = byId(NODES);
const upgradeById = byId(UPGRADES);
const rarityById = byId(PET_RARITIES);
const variantIds = VARIANTS.slice(1).map(variant => variant.id);
const scarceRarities = new Set(PET_RARITIES.slice(2).map(rarity => rarity.id));
const maxNumber = 1_000_000_000;
const maxPetSerial = 999_999_999_999;
const maxDrops = 8;
const dropLifetime = 30_000;
const maxRebirths = 12;
const maxHatchHistory = 24;
const maxMiningReceipts = 512;
const maxPendingGiants = 128;
const validProgressKey = /^pet-[1-9]\d{0,11}$/;
const validDropKey = /^drop-[1-9]\d{0,11}$/;
const validMiningId = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/;
const statsKeys = ['eggsHatched', 'sunbeamsSpent', 'resourcesCollected', 'shinies', 'rareVariants',
  'goldEarned', 'crystalsDestroyed', 'specialCrystalsDestroyed', 'giantCrystalsBroken', 'fusions', 'assignedAreas', 'crankGold'];
const variantScores = { shiny: 18, metallic: 30, chrome: 36, 'shiny-chrome': 42, gold: 48, diamond: 70,
  obsidian: 100, titanium: 140, chromatic: 140, mythic: 200, giant: 250, 'shiny-giant': 280,
  'giant-titanium': 300, 'giant-chromatic': 300 };
const collectionBonuses = { glasswater: [30, 90], frostpine: [50, 150], cinderbloom: [80, 240],
  'blossom-gardens': [20, 65], 'emerald-jungle': [35, 115], 'amber-desert': [50, 165], 'frostveil-mountains': [70, 215] };
const originalBiomes = new Set(EXPEDITION_BIOMES.map(area => area.id));
const oldOverworldBiomes = new Set(OVERWORLD_BIOMES.map(area => area.id));
const surveyById = byId(REGION_SURVEYS);
const bestiaryEggsById = byId([...BESTIARY_EGGS, ...ATLAS_EGGS]);
const bestiaryFullSetBonus = egg => 60 + egg.level * 8;
const fusionTiers = { normal: 'shiny', shiny: 'metallic', metallic: 'chrome', chrome: 'shiny-chrome',
  'shiny-chrome': 'gold', gold: 'diamond', diamond: 'obsidian', obsidian: 'titanium',
  titanium: 'giant', chromatic: 'giant-chromatic', mythic: 'giant', giant: 'giant-titanium' };
const shapeCombat = {
  pup: [1.2, 6.4], hare: [1.45, 7.5], bird: [1.35, 7.8], cat: [1.35, 6.6], axolotl: [1.05, 5.8],
  frog: [1.15, 6.7], bear: [.86, 5.6], moth: [1.36, 7.7], fox: [1.24, 7.2], deer: [.96, 7],
  slug: [.93, 5.5], owl: [1.1, 7], crab: [1.14, 6.3], otter: [1.39, 8.4], turtle: [.86, 5.9],
  seahorse: [1.42, 7.3], manta: [1.25, 8.25], yak: [.91, 6.2], stoat: [1.49, 8.3], salamander: [1.25, 7.1],
  armadillo: [.95, 6.4], dragon: [1.2, 8]
};

export const PET_COMBAT_ROLES = Object.freeze({
  balanced: Object.freeze({ label: 'Balanced', damage: 1, rate: 1, speed: 1 }),
  scout: Object.freeze({ label: 'Scout', damage: .84, rate: 1.16, speed: 1.22 }),
  striker: Object.freeze({ label: 'Striker', damage: 1.23, rate: .84, speed: .9 })
});

export const ACHIEVEMENTS = frozenCatalog([
  { id: 'first-hatch', name: 'First Hatch', description: 'Hatch an egg in the meadow.', source: 'eggsHatched', target: 1, reward: 1, points: 10 },
  { id: 'meadow-naturalist', name: 'Meadow Naturalist', description: 'Discover ten different species.', source: 'uniquePets', target: 10, reward: 2, points: 30 },
  { id: 'first-shiny', name: 'A Little Brighter', description: 'Discover a Shiny companion.', source: 'shiny', target: 1, reward: 2, points: 30 },
  { id: 'first-titanium', name: 'A Giant Among Pets', description: 'Discover a Titanium or Chromatic companion.', source: 'titaniumOrChromatic', target: 1, reward: 5, points: 90 },
  { id: 'first-chromatic', name: 'Prism Companion', description: 'Discover a Chromatic companion.', source: 'chromaticSpecies', target: 1, reward: 5, points: 90 },
  { id: 'chromatic-five', name: 'Prism Naturalist', description: 'Register five species in the Chromatic Index.', source: 'chromaticSpecies', target: 5, reward: 12, points: 180 },
  { id: 'first-giant', name: 'Skyline Companion', description: 'Discover a Giant companion.', source: 'giant', target: 1, reward: 5, points: 120 },
  { id: 'giant-index-five', name: 'Footprints on the Ridge', description: 'Register five distinct Giant species in the Giant Index.',
    source: 'giantSpecies', target: 5, reward: 9, points: 100 },
  { id: 'giant-resonance-complete', name: 'Keepers of Aetherwatch', description: 'Discover every species in the Giant Resonance collection.',
    source: 'giantExclusives', target: GIANT_PETS.length, reward: 16, points: 200 },
  { id: 'metal-index-complete', name: 'Every Colour of Metal', description: 'Register four metal tiers and the original Metallic form, plus either Titanium or Chromatic.',
    source: 'metalMilestoneTiers', target: 6, reward: 12, points: 155 },
  { id: 'first-crystal', name: 'The First Fracture', description: 'Have your pets break a crystal.', source: 'crystalsDestroyed', target: 1, reward: 1, points: 10 },
  { id: 'crystal-century', name: 'Steady Work', description: 'Have your pets break a hundred crystals.', source: 'crystalsDestroyed', target: 100, reward: 3, points: 45 },
  { id: 'crystal-master', name: 'Master of the Fields', description: 'Have your pets break ten thousand crystals.', source: 'crystalsDestroyed', target: 10_000, reward: 12, points: 280 },
  { id: 'special-crystal', name: 'Rare Vein', description: 'Have your pets break their first rare crystal.', source: 'specialCrystalsDestroyed', target: 1, reward: 2, points: 35 },
  { id: 'first-fusion', name: 'Joining Forces', description: 'Fuse three eligible duplicate companions.', source: 'fusions', target: 1, reward: 2, points: 30 },
  { id: 'damage-bench', name: 'Field Strength', description: 'Equip a team with at least 50 damage per second.', source: 'teamDamageRate', target: 50, reward: 3, points: 40 },
  { id: 'fieldwork', name: 'Fieldwork', description: 'Collect twenty-five resource rewards.', source: 'resourcesCollected', target: 25, reward: 2, points: 30 },
  { id: 'magnet-makers', name: 'Magnet Maker', description: 'Purchase three Magnet Range ranks.', source: 'magnetRange', target: 3, reward: 2, points: 30 },
  { id: 'cave-pledge', name: 'Keeper of the Ember', description: 'Complete a rebirth at the cave altar.', source: 'rebirths', target: 1, reward: 3, points: 50 },
  { id: 'meadow-complete', name: 'Meadow Field Guide', description: 'Discover every Meadow species.', source: 'meadowSpecies', target: 20, reward: 5, points: 70 },
  { id: 'ember-complete', name: 'Emberdeep Field Guide', description: 'Discover every Emberdeep species.', source: 'emberSpecies', target: 5, reward: 5, points: 70 },
  { id: 'coast-complete', name: 'Shoreline Field Guide', description: 'Discover all five pets from Glasswater Coast.', source: 'glasswaterSpecies', target: 5, reward: 4, points: 55 },
  { id: 'frost-complete', name: 'Snowline Field Guide', description: 'Discover all five pets from Frostpine Reach.', source: 'frostpineSpecies', target: 5, reward: 6, points: 80 },
  { id: 'cinder-complete', name: 'Caldera Field Guide', description: 'Discover all five pets from Cinderbloom Basin.', source: 'cinderbloomSpecies', target: 5, reward: 8, points: 105 },
  { id: 'expedition-complete', name: 'Grand Expedition', description: 'Complete all three expedition collections.', source: 'biomesCompleted', target: 3, reward: 12, points: 150 },
  ...OVERWORLD_BIOMES.map(({ id, achievementId, label, eggId }, index) => ({
    id: achievementId, name: label + ' Field Guide', description: 'Discover every species from the ' +
      eggById.get(eggId).name + '.', source: id + 'Species', target: eggById.get(eggId).pool.length,
    reward: 4 + index * 2, points: 55 + index * 25
  })),
  { id: 'overworld-complete', name: 'Overworld Collector', description: 'Complete the Meadow Field Guide and all four Overworld egg collections.',
    source: 'overworldAreasCompleted', target: OVERWORLD_BIOMES.length + 1, reward: 20, points: 230 },
  { id: 'overworld-surveyor', name: 'Overworld Surveyor', description: 'Survey all four regional landmarks.',
    source: 'overworldSurveys', target: OVERWORLD_SURVEYS.length, reward: 8, points: 120 },
  { id: 'collection-five-hundred', name: 'Collector’s Notebook', description: 'Reach 500 collection points.', source: 'collectionScore', target: 500, reward: 3, points: 30 },
  { id: 'collection-twelve-hundred', name: 'Collector’s Field Guide', description: 'Reach 1,200 collection points.', source: 'collectionScore', target: 1_200, reward: 6, points: 60 },
  { id: 'collection-twenty-four-hundred', name: 'Collector’s Atlas', description: 'Reach 2,400 collection points.', source: 'collectionScore', target: 2_400, reward: 10, points: 100 },
  { id: 'bestiary-fifty', name: 'Fifty Familiar Faces', description: 'Discover 50 different species.', source: 'uniquePets', target: 50, reward: 5, points: 65 },
  { id: 'bestiary-century', name: 'One Hundred Companions', description: 'Discover 100 different species.', source: 'uniquePets', target: 100, reward: 10, points: 100 },
  { id: 'bestiary-midpoint', name: 'The Living Library', description: 'Discover 250 different species.', source: 'uniquePets', target: 250, reward: 20, points: 180 },
  { id: 'bestiary-complete', name: 'The Complete Bestiary', description: 'Discover all 500 species from the original Bestiary.', source: 'originalSpecies', target: 500, reward: 40, points: 400 },
  { id: 'bestiary-full-clutch', name: 'A Complete Clutch', description: 'Discover every species in one Bestiary egg.', source: 'bestiaryEggsCompleted', target: 1, reward: 5, points: 50 },
  ...GENERATOR_ACHIEVEMENTS,
  ...PERMANENT_BIOMES.map(realm => ({ id: realm.achievementId, name: realm.label + ' Field Guide',
    description: 'Survey ' + realm.survey.label + ' and discover three companions from this realm.',
    source: realm.id + 'Guide', target: 4, reward: 3, points: 45 }))
]);
const achievementById = byId(ACHIEVEMENTS);

const defaultSettings = Object.freeze({
  stopVariants: Object.freeze(Object.fromEntries(variantIds.map(id => [id, id === 'shiny']))),
  stopOnNew: false,
  stopOnNewVariant: false,
  stopOnFull: true,
  autoEquip: true,
  lockRare: true,
  multiHatch: false,
  autoCollect: false,
  autoCollectGold: false
});

function integer(value, min = 0, max = maxNumber) {
  return Number.isSafeInteger(value) && value >= min && value <= max ? value : min;
}

function timestamp(value) {
  return integer(value, 0, Number.MAX_SAFE_INTEGER);
}

function updateSettings(current, patch) {
  const preferences = { ...current, stopVariants: { ...current.stopVariants } };
  for (const name of Object.keys(current)) {
    if (name !== 'stopVariants' && typeof patch?.[name] === 'boolean') preferences[name] = patch[name];
  }
  for (const id of variantIds) {
    if (typeof patch?.stopVariants?.[id] === 'boolean') preferences.stopVariants[id] = patch.stopVariants[id];
  }
  return preferences;
}

function petSerial(id) {
  return typeof id === 'string' && validProgressKey.test(id) ? Number(id.slice(4)) : 0;
}

function seasonOrigin(speciesId, acquiredAt, origin) {
  if (!petById.get(speciesId)?.seasonMonth) return null;
  if (Number.isInteger(origin?.year) && origin.year >= 2020 && origin.year <= 9999 &&
      Number.isInteger(origin?.month) && origin.month >= 1 && origin.month <= 12) return { year: origin.year, month: origin.month };
  const date = new Date(acquiredAt);
  const year = date.getUTCFullYear();
  return year >= 2020 && year <= 9999 ? { year, month: date.getUTCMonth() + 1 } : null;
}

function cleanNickname(value) {
  if (typeof value !== 'string' || value.length > 80) return null;
  const name = value.trim().normalize('NFC');
  return /^[\p{L}\p{M}\p{N} '’\-]{0,24}$/u.test(name) ? name : null;
}

function cleanPet(value, migrate = false) {
  if (!value || !petSerial(value.id) || !petById.has(value.speciesId) || !variantById.has(value.variant)) return null;
  const obtainedAt = timestamp(value.obtainedAt);
  const restoredForm = migrate ? migratePetForm(value.variant) : value.variant;
  const variant = restoredForm;
  const origin = seasonOrigin(value.speciesId, obtainedAt, value.seasonOrigin);
  const nickname = cleanNickname(value.nickname);
  return { id: value.id, speciesId: value.speciesId, variant,
    favorite: value.favorite === true, locked: value.locked === true, obtainedAt,
    ...(METALLIC_BY_ID.has(value.metallicId) && { metallicId: value.metallicId }),
    ...(nickname && { nickname }),
    ...(origin && { seasonOrigin: origin }) };
}

function discoveryKey(pet) {
  return `${pet.speciesId}:${pet.variant}`;
}

function rememberChromaticDate(progress, key, time) {
  if (!Number.isSafeInteger(time) || time < 1 || time > 8.64e15 ||
      !(key.endsWith(':chromatic') || key.endsWith(':giant-chromatic'))) return;
  const prior = progress.chromaticDiscoveredAt?.[key];
  if (!prior || time < prior) progress.chromaticDiscoveredAt = { ...progress.chromaticDiscoveredAt, [key]: time };
}

export function createProgress() {
  const starter = { id: 'pet-1', speciesId: 'twigpup', variant: 'normal', favorite: false, locked: false, obtainedAt: 0 };
  return {
    version: SAVE_VERSION,
    formSchema: FORM_SCHEMA,
    wallet: { sunbeams: 40, crystals: 0, ascension: 0 },
    upgradeStones: restoreUpgradeStones(),
    xp: 0,
    rebirths: 0,
    inventory: [starter],
    equipped: [starter.id],
    discovered: [starter.speciesId],
    variantDiscoveries: [discoveryKey(starter)],
    chromaticDiscoveredAt: {},
    minedGiants: { pending: [], receipts: [] },
    giantMining: createGiantMining(),
    metallicForge: createMetallicForge(),
    upgrades: Object.fromEntries(UPGRADES.map(item => [item.id, 0])),
    settings: updateSettings(defaultSettings),
    farming: farmSettings({}),
    favoriteFarmAreas: [],
    armory: restoreArmory(),
    researchHub: restoreResearchHub(),
    crystalBuffs: restoreCrystalBuffs(),
    assignedFarmAreas: [],
    generator: createGeneratorProgress(),
    stats: Object.fromEntries(statsKeys.map(key => [key, 0])),
    achievements: [],
    story: restoreStory(),
    seasonal: restoreSeasons(),
    surveyed: [],
    nodeReadyAt: {},
    drops: [],
    magnetBusyUntil: [],
    nextDropId: 1,
    hatchReadyAt: 0,
    hatchHistory: [],
    nextPetId: 2
  };
}

function storageCapacity(upgrades) {
  return 48 + (upgrades.capacity || 0) * 12 + (upgrades.habitatAnnex || 0) * 56 + (upgrades.habitatReserve || 0) * 64 +
    (upgrades.wildlifeVault || 0) * 128;
}

const baseTeamSlots = 2;

function teamCapacity(upgrades) {
  return baseTeamSlots + (upgrades.teamSize || 0);
}

export function teamSlotStatus(progress) {
  const upgrade = upgradeById.get('teamSize');
  const ownedSlots = teamCapacity(progress.upgrades);
  return Array.from({ length: baseTeamSlots + upgrade.costs.length }, (_, index) => {
    const number = index + 1;
    if (number <= ownedSlots) return { number, petId: progress.equipped[index] ?? null };
    const rank = number - baseTeamSlots;
    return { number, requirement: { rank, level: upgrade.level, stoneCost: stoneCostForUpgrade(upgrade, rank - 1) } };
  });
}

export function petPower(pet) {
  const base = petById.get(pet?.speciesId)?.power || 0;
  const variant = variantById.get(pet?.variant)?.multiplier || 1;
  const finish = METALLIC_BY_ID.get(pet?.metallicId);
  return Math.round(base * (finish ? Math.max(variant, Math.min(4.2, Math.sqrt(finish.damageMultiplier))) : variant));
}

function combatForm(pet) {
  const form = petForm(pet.variant);
  const finish = METALLIC_BY_ID.get(pet.metallicId);
  return finish ? { ...form, material: finish.tierId } : form;
}

export function petCombatStats(pet, progress) {
  const species = petById.get(pet?.speciesId);
  if (!species) return { damage: 0, attackRate: 0, moveSpeed: 0, attackRange: 0, farmingPower: 0 };
  const upgrades = progress?.upgrades || {};
  const [shapeRate, shapeSpeed] = shapeCombat[species.shape] || [1.13, 6.7];
  const rate = species.attackRate ?? shapeRate;
  const speed = species.movementSpeed ?? shapeSpeed;
  const role = PET_COMBAT_ROLES[species.combatRole] || PET_COMBAT_ROLES.balanced;
  const form = combatForm(pet);
  const heavy = form.material === 'titanium' || form.material === 'chromatic' || form.size === 'giant';
  const research = combatResearch(upgrades, species.family, form.size === 'giant');
  const gear = equipmentBonuses(progress, pet);
  const trait = metalTrait(form, upgrades);
  const baseDamage = Math.round(species.power * 2.5 * role.damage);
  const damage = Math.round(baseDamage * (metallicDamageMultiplier(progress, pet) ?? form.damageMultiplier) *
    (1 + (upgrades.petDamage || 0) * .18) * research.damage * armoryFormDamage(progress, pet, form.material) * (1 + gear.damage));
  const attackRate = Number((rate * role.rate * (1 + (upgrades.attackRate || 0) * .12) * (heavy ? .8 : 1) * research.rate *
    (1 + gear.rate) * (1 + (trait?.effect === 'rate' ? trait.bonus : 0))).toFixed(2));
  const moveSpeed = Number(((speed * role.speed * (heavy ? .82 : 1) + (upgrades.petSpeed || 0) * .8) * research.speed *
    (1 + gear.speed) * rarityShopMultiplier(upgrades, 'companionPace')).toFixed(2));
  const ranged = /dragon|drake|wyrm|wyvern|serpent|leviathan|phoenix|griffin|hydra/.test(species.shape);
  const airborne = /bird|owl|moth|bee|tern|toucan|manta|wing/.test(species.shape);
  const defaultRange = (ranged ? 1.95 : airborne ? 1.35 : .78) + (heavy ? .50 : species.combatRole === 'scout' ? .10 : 0);
  const attackRange = Number(((species.attackRange ?? defaultRange) + (trait?.effect === 'reach' ? trait.bonus : 0)).toFixed(2));
  // Compare pets over small, medium and advanced crystals so damage upgrades
  // still matter when multiple forms can already break the small ones in one hit.
  const healthSamples = [100, 500, 2500, 25_000];
  const attackCount = healthSamples.reduce((hits, health) => hits + Math.ceil(health / damage), 0);
  const pulse = giantPulse(form, upgrades);
  const cycleSeconds = attackCount / (attackRate * (1 + pulse / 4)) + 3 * (5 - attackRange) / moveSpeed;
  return { damage, attackRate, moveSpeed, attackRange, farmingPower: 28100 / cycleSeconds, giantPulse: pulse,
    ...(trait && ['crystalForce', 'fractureForce', 'alloyForce'].includes(trait.effect) && { [trait.effect]: trait.bonus }) };
}

export function progression(progress) {
  const { xp, upgrades } = progress;
  const level = Math.floor((1 + Math.sqrt(1 + xp / 3)) / 2);
  const rebirths = progress.rebirths || 0;
  const equipped = progress.inventory.filter(pet => progress.equipped.includes(pet.id));
  const teamDamageRate = equipped.reduce((total, pet) => {
    const { damage, attackRate } = petCombatStats(pet, progress);
    return total + damage * attackRate;
  }, 0);
  return {
    level, xp,
    rebirths,
    generation: GENERATIONS.findLast(generation => rebirths >= generation.rebirths).id,
    rewardMultiplier: magnetStats(progress).efficiency,
    levelStartXp: 12 * level * (level - 1),
    nextLevelXp: 12 * level * (level + 1),
    hatchInterval: hatchInterval(upgrades),
    capacity: storageCapacity(upgrades),
    equipSlots: teamCapacity(upgrades),
    power: equipped.reduce((total, pet) => total + petPower(pet), 0),
    teamDamageRate: Math.round(teamDamageRate * 10) / 10
  };
}

export function magnetStats(progress, buffsPaused = false) {
  const { upgrades, rebirths = 0 } = progress;
  const autoCollect = Boolean(upgrades.autoCollect && progress.settings?.autoCollectGold);
  const crystal = crystalMagnetBonuses(buffsPaused ? { ...progress, crystalBuffs: null } : progress);
  const radius = 3.3 + (upgrades.magnetRange || 0) * 1.1 + (upgrades.ascensionReach || 0) * 1.6 + rebirths * .55 + (autoCollect ? 1.75 : 0) + crystal.range;
  const speed = (7.5 + (upgrades.magnetSpeed || 0) * 3 + crystal.speed) * rarityShopMultiplier(upgrades, 'collectPace');
  const efficiency = 1 + (upgrades.magnetEfficiency || 0) * .10 + (upgrades.ascensionYield || 0) * .12 + rebirths * .18;
  return { radius: Math.round(radius * 100) / 100, speed, efficiency: Math.round(efficiency * 100) / 100,
    maxSimultaneous: 2 + (upgrades.magnetSlots || 0) * 2, remote: Boolean(upgrades.remoteMagnet), autoCollect };
}

export function generationStatus(progress) {
  const unlocked = progression(progress).generation;
  return GENERATIONS.map(generation => {
    const species = PETS.filter(pet => pet.generation === generation.id);
    return { ...generation, unlocked: unlocked >= generation.id, total: species.length,
      discovered: species.filter(pet => progress.discovered.includes(pet.id)).length };
  });
}

export function rebirthPlan(progress) {
  const count = progress.rebirths || 0;
  const requirements = { level: 3 + count, sunbeams: 95 + count * 55, crystals: 4 + count * 2 };
  let reason = null;
  if (count >= maxRebirths) reason = 'rebirth-maxed';
  else if (progression(progress).level < requirements.level) reason = 'rebirth-level';
  else if (progress.wallet.sunbeams < requirements.sunbeams) reason = 'insufficient-sunbeams';
  else if (progress.wallet.crystals < requirements.crystals) reason = 'insufficient-crystals';
  const rewards = { ascension: 2 + count,
    generation: GENERATIONS.findLast(generation => count + 1 >= generation.rebirths).id,
    resourceBonus: .18, magnetBonus: .55 };
  return { count, requirements, rewards, available: reason === null, reason };
}

function scoreCollection(progress) {
  const species = new Set(progress.discovered);
  const regions = new Map(TRAVEL_BIOMES.filter(biome => eggById.has(biome.eggId)).map(({ id, label, eggId }) => {
    const [partialBonus, possibleBonus] = collectionBonuses[id] ?? [55, 180];
    return [id, { id, label, eggId, discovered: 0, total: eggById.get(eggId).pool.length,
      points: 0, bonus: 0, partialBonus, possibleBonus }];
  }));
  const regionFor = pet => {
    const region = regions.get(pet.biomeId);
    return region && (!pet.eggId || pet.eggId === region.eggId) ? region : undefined;
  };
  let discoveryPoints = 0;
  let uniquePets = 0;
  let meadowSpecies = 0;
  let emberSpecies = 0;
  let bestiarySpecies = 0;
  let originalSpecies = 0;
  const eggDiscoveries = new Map();
  for (const id of species) {
    const pet = petById.get(id);
    if (!pet) continue;
    uniquePets++;
    const points = rarityById.get(pet.rarity).points
      + (pet.family === 'chromatic' ? 5 * (progress.upgrades.chromaticCollection || 0) : 0)
      + (pet.family === 'galaxy' ? 5 * (progress.upgrades.galaxyCollection || 0) : 0)
      + (pet.seasonMonth ? 5 * (progress.upgrades.seasonalCollection || 0) : 0);
    discoveryPoints += points;
    const region = regionFor(pet);
    if (!pet.family && !pet.seasonMonth && !pet.giantExclusive && !pet.wildlifeAtlas && !oldOverworldBiomes.has(pet.biomeId)) originalSpecies++;
    if (pet.bestiary) {
      bestiarySpecies++;
      eggDiscoveries.set(pet.eggId, (eggDiscoveries.get(pet.eggId) || 0) + 1);
    } else if (region) {
      region.discovered++;
      region.points += points;
    } else if (!pet.family && !pet.seasonMonth && pet.generation === 1) meadowSpecies++;
    else if (!pet.family && !pet.seasonMonth && pet.generation === 2) emberSpecies++;
  }
  const variants = Object.fromEntries(variantIds.map(id => [id, 0]));
  for (const key of new Set(progress.variantDiscoveries)) {
    const [id, variant] = key.split(':');
    const pet = petById.get(id);
    if (!pet || key !== `${id}:${variant}` || !species.has(id) || !Object.hasOwn(variants, variant)) continue;
    variants[variant]++;
    const points = variantScores[variant];
    discoveryPoints += points;
    const region = regionFor(pet);
    if (region) region.points += points;
  }
  const collections = [...regions.values()];
  let expeditionBonus = 0;
  let overworldBonus = 0;
  let biomesCompleted = 0;
  let overworldAreasCompleted = Number(meadowSpecies >= 20);
  let overworldSpecies = 0;
  let specialRealmBonus = 0;
  for (const region of collections) {
    if (region.discovered === region.total) {
      region.bonus = region.possibleBonus;
      if (originalBiomes.has(region.id)) biomesCompleted++;
      else if (oldOverworldBiomes.has(region.id)) overworldAreasCompleted++;
    } else if (region.discovered >= 3) region.bonus = region.partialBonus;
    if (originalBiomes.has(region.id)) expeditionBonus += region.bonus;
    else if (oldOverworldBiomes.has(region.id)) {
      overworldSpecies += region.discovered;
      overworldBonus += region.bonus;
    } else specialRealmBonus += region.bonus;
  }
  const counts = Object.fromEntries(collections.map(region => [`${region.id}Species`, region.discovered]));
  const habitatCollections = new Map(BESTIARY_HABITATS.map(({ id, label }) => [id, {
    id, label, discovered: 0, total: 0, bonus: 0, possibleBonus: 0, completeEggs: 0, totalEggs: 0
  }]));
  let bestiaryBonus = 0;
  let bestiaryEggsCompleted = 0;
  for (const egg of bestiaryEggsById.values()) {
    const habitat = habitatCollections.get(egg.habitatId);
    const count = eggDiscoveries.get(egg.id) || 0;
    const complete = count === egg.pool.length;
    const possible = bestiaryFullSetBonus(egg);
    const bonus = complete ? possible : count >= 12 ? Math.floor(possible / 3) : 0;
    habitat.discovered += count;
    habitat.total += egg.pool.length;
    habitat.bonus += bonus;
    habitat.possibleBonus += possible;
    habitat.completeEggs += Number(complete);
    habitat.totalEggs++;
    bestiaryBonus += bonus;
    bestiaryEggsCompleted += Number(complete);
  }
  return { collections, bestiary: [...habitatCollections.values()],
    metrics: { collectionScore: discoveryPoints + expeditionBonus + overworldBonus + specialRealmBonus + bestiaryBonus,
      discoveryPoints, expeditionBonus, specialRealmBonus,
      bestiaryBonus, bestiarySpecies, bestiaryEggsCompleted, biomesCompleted, uniquePets,
      originalSpecies, overworldBonus, overworldSpecies, overworldAreasCompleted,
      meadowSpecies, emberSpecies, ...counts, ...variants } };
}

export function expeditionCollections(progress) {
  return scoreCollection(progress).collections.filter(region => originalBiomes.has(region.id));
}

export function overworldCollections(progress) {
  return scoreCollection(progress).collections.filter(region => !originalBiomes.has(region.id));
}

export function bestiaryCollections(progress) {
  return scoreCollection(progress).bestiary;
}

function trackedMetrics(progress) {
  const { stats } = progress;
  const { metrics } = scoreCollection(progress);
  const { generation, rebirths, teamDamageRate } = progression(progress);
  const generator = progress.generator || createGeneratorProgress();
  const index = discoveryIndex(progress, petById);
  const fieldGuides = Object.fromEntries(PERMANENT_BIOMES.map(realm =>
    [realm.id + 'Guide', Math.min(3, metrics[realm.id + 'Species'] || 0) + Number(progress.surveyed?.includes(realm.survey?.id))]));
  return { ...metrics,
    eggsHatched: stats.eggsHatched, resourcesCollected: stats.resourcesCollected, rebirths, generation,
    giantSpecies: index.giants.size, giantExclusives: index.exclusive.size, metallicTiers: index.materialTiers,
    chromaticSpecies: index.chromatics.size,
    titaniumOrChromatic: (metrics.titanium || 0) + index.chromatics.size,
    metalMilestoneTiers: index.materialTiers + Number(!index.materials.get('titanium').size && index.chromatics.size > 0),
    goldEarned: stats.goldEarned || 0, crystalsDestroyed: stats.crystalsDestroyed || 0,
    giantCrystalsBroken: stats.giantCrystalsBroken || 0,
    specialCrystalsDestroyed: stats.specialCrystalsDestroyed || 0, fusions: stats.fusions || 0,
    assignedAreas: stats.assignedAreas || 0, crankGold: stats.crankGold || 0, teamDamageRate,
    generatorOperations: generator.operations || 0, generatorEnergy: Math.floor((generator.produced || 0) / 1000),
    generatorHatches: generator.hatches || 0, rebirthGeneratorHatches: generator.rebirthHatches || 0,
    generatorUpgradeRanks: GENERATOR_UPGRADES.reduce((sum, item) => sum + (progress.upgrades[item.id] || 0), 0),
    generatorTier: generatorPlan(progress).tier,
    magnetRange: progress.upgrades.magnetRange || 0,
    overworldSurveys: OVERWORLD_SURVEYS.filter(site => progress.surveyed?.includes(site.id)).length, ...fieldGuides };
}

export function collectionMetrics(progress) {
  const { meadowSpecies, emberSpecies, originalSpecies, magnetRange, ...publicMetrics } = trackedMetrics(progress);
  const achievementPoints = ACHIEVEMENTS.reduce((sum, achievement) =>
    sum + ((progress.achievements || []).includes(achievement.id) ? achievement.points : 0), 0);
  return { ...publicMetrics, achievementPoints };
}

export function achievementStatus(progress) {
  const metrics = trackedMetrics(progress);
  const claimed = new Set(progress.achievements);
  return ACHIEVEMENTS.map(({ source, ...achievement }) => ({ ...achievement, current: metrics[source],
    isClaimed: claimed.has(achievement.id), isReady: !claimed.has(achievement.id) && metrics[source] >= achievement.target }));
}

function dropSerial(id) {
  return typeof id === 'string' && validDropKey.test(id) ? Number(id.slice(5)) : 0;
}

function restoreDrops(progress, value, now) {
  const drops = new Map();
  const nodes = new Set();
  let legacyDrops = 0;
  if (Array.isArray(value.drops)) {
    for (const drop of value.drops.slice(0, maxDrops + CRYSTAL_SITES.length)) {
      if (drop?.kind === 'crystal-gold') {
        const site = crystalAtId(drop.crystalId);
        if (!site || !dropSerial(drop.id) || drops.has(drop.id) || nodes.has(site.id)) continue;
        const readyAt = timestamp(drop.readyAt);
        const sunbeams = integer(drop.sunbeams);
        if (!sunbeams) continue;
        drops.set(drop.id, { id: drop.id, kind: 'crystal-gold', nodeId: site.id, crystalId: site.id, areaId: site.areaId,
          x: site.x, z: site.z, sunbeams, crystals: integer(drop.crystals), count: integer(drop.count, 1),
          readyAt: Math.min(readyAt, now + 1250), expiresAt: Number.MAX_SAFE_INTEGER });
        nodes.add(site.id);
        continue;
      }
      const node = nodeById.get(drop?.nodeId);
      if (legacyDrops >= maxDrops) continue;
      if (!node || !dropSerial(drop.id) || drops.has(drop.id) || nodes.has(node.id)) continue;
      const readyAt = timestamp(drop.readyAt);
      const expiresAt = timestamp(drop.expiresAt);
      if (expiresAt <= now || expiresAt <= readyAt || expiresAt - readyAt > dropLifetime || expiresAt > now + dropLifetime) continue;
      const sunbeams = integer(drop.sunbeams, 0, 1000);
      if (!sunbeams) continue;
      const crystals = integer(drop.crystals, 0, node.crystals || 0);
      drops.set(drop.id, { id: drop.id, nodeId: node.id, x: node.x, z: node.z, sunbeams, crystals, readyAt, expiresAt });
      nodes.add(node.id);
      legacyDrops++;
    }
  }
  progress.drops = [...drops.values()];
  progress.nextDropId = Math.max(integer(value.nextDropId, 1, maxPetSerial + 1), ...progress.drops.map(drop => dropSerial(drop.id) + 1));
  if (Array.isArray(value.magnetBusyUntil)) {
    progress.magnetBusyUntil = value.magnetBusyUntil.slice(0, magnetStats(progress).maxSimultaneous)
      .filter(time => Number.isSafeInteger(time) && time > now && time <= now + 1250);
  }
}

export function restoreProgress(value, { now = Date.now(), strict = false } = {}) {
  if (!value || value.version !== SAVE_VERSION || !Array.isArray(value.inventory)) return strict ? null : createProgress();
  if (strict && value.formSchema !== undefined && value.formSchema !== FORM_SCHEMA) return null;
  const migrate = value.formSchema === undefined;
  const progress = createProgress();
  progress.story = restoreStory(value.story);
  progress.seasonal = restoreSeasons(value.seasonal);
  progress.researchHub = restoreResearchHub(value.researchHub);
  if (Array.isArray(value.surveyed)) {
    progress.surveyed = REGION_SURVEYS.filter(item => value.surveyed.includes(item.id)).map(item => item.id);
  }
  progress.wallet = { sunbeams: integer(value.wallet?.sunbeams), crystals: integer(value.wallet?.crystals),
    ascension: integer(value.wallet?.ascension) };
  progress.upgradeStones = restoreUpgradeStones(value.upgradeStones);
  progress.xp = integer(value.xp);
  progress.rebirths = integer(value.rebirths, 0, maxRebirths);
  for (const upgrade of UPGRADES) progress.upgrades[upgrade.id] = integer(value.upgrades?.[upgrade.id], 0, upgrade.costs.length);
  const inventory = new Map();
  for (const item of value.inventory.slice(0, storageCapacity(progress.upgrades))) {
    const pet = cleanPet(item, migrate);
    if (pet && !inventory.has(pet.id)) inventory.set(pet.id, pet);
  }
  if (!inventory.size || strict && inventory.size !== value.inventory.length) return strict ? null : createProgress();
  progress.inventory = [...inventory.values()];
  progress.armory = restoreArmory(value.armory, progress.inventory, petById);
  progress.crystalBuffs = restoreCrystalBuffs(value.crystalBuffs);
  progress.nextPetId = Math.max(integer(value.nextPetId, 1, maxPetSerial + 1), ...progress.inventory.map(pet => petSerial(pet.id) + 1));
  progress.equipped = Array.isArray(value.equipped)
    ? [...new Set(value.equipped.slice(0, 72).filter(id => inventory.has(id)))].slice(0, teamCapacity(progress.upgrades))
    : [];
  const discovered = new Set(progress.inventory.map(pet => pet.speciesId));
  if (Array.isArray(value.discovered)) {
    for (const id of value.discovered.slice(0, PETS.length)) if (petById.has(id)) discovered.add(id);
  }
  const discoveryKeys = new Set(progress.inventory.map(discoveryKey));
  const variantLimit = PETS.length * VARIANTS.length;
  if (Array.isArray(value.variantDiscoveries)) {
    for (const key of value.variantDiscoveries.slice(0, variantLimit)) {
      if (typeof key !== 'string' || key.length > 80) continue;
      const [id, variant, trailing] = key.split(':');
      if (!trailing && petById.has(id) && variantById.has(variant) && key === `${id}:${variant}`) {
        discovered.add(id);
        discoveryKeys.add(migrate ? `${id}:${migratePetForm(variant)}` : key);
      }
    }
  }
  progress.discovered = [...discovered];
  progress.variantDiscoveries = [...discoveryKeys];
  progress.metallicForge = restoreMetallicForge(value.metallicForge, progress.inventory, progress.variantDiscoveries);
  progress.settings = updateSettings(defaultSettings, value.settings);
  if (migrate) {
    for (const id of ['titanium', 'giant-titanium']) {
      if (value.settings?.stopVariants?.[id] === true) progress.settings.stopVariants[migratePetForm(id)] = true;
    }
  }
  for (const key of discoveryKeys) rememberChromaticDate(progress, key, value.chromaticDiscoveredAt?.[key]);
  for (const pet of progress.inventory) {
    if (pet.variant === 'chromatic') rememberChromaticDate(progress, discoveryKey(pet), pet.obtainedAt);
  }
  for (const key of statsKeys) progress.stats[key] = integer(value.stats?.[key]);
  progress.minedGiants = restoreMinedGiants(value.minedGiants);
  progress.giantMining = restoreGiantMining(value.giantMining);
  progress.farming = farmSettings({ ...progress, farming: value.farming });
  if (Array.isArray(value.favoriteFarmAreas)) {
    progress.favoriteFarmAreas = [...new Set(value.favoriteFarmAreas.slice(0, 50).filter(id => canFarmArea(progress, id)))];
  }
  if (Array.isArray(value.assignedFarmAreas)) {
    progress.assignedFarmAreas = [...new Set(value.assignedFarmAreas.slice(0, 50).filter(areaId => canFarmArea(progress, areaId)))];
  }
  progress.stats.assignedAreas = progress.assignedFarmAreas.length;
  progress.generator = restoreGeneratorProgress(value.generator, EGGS.filter(egg => !egg.giantExclusive && !egg.stationOnly));
  if (Array.isArray(value.achievements)) {
    progress.achievements = [...new Set(value.achievements.slice(0, ACHIEVEMENTS.length).filter(id => achievementById.has(id)))];
  }
  for (const node of NODES) {
    const time = timestamp(value.nodeReadyAt?.[node.id]);
    if (time) progress.nodeReadyAt[node.id] = time;
  }
  progress.hatchReadyAt = timestamp(value.hatchReadyAt);
  restoreDrops(progress, value, timestamp(now));
  if (Array.isArray(value.hatchHistory)) {
    progress.hatchHistory = value.hatchHistory.slice(0, maxHatchHistory).flatMap(item => {
      if (item?.type !== 'hatch' || !eggById.has(item.eggId) || !Array.isArray(item.pets)) return [];
      const pets = item.pets.slice(0, 3).map(pet => cleanPet(pet, migrate)).filter(Boolean);
      for (const pet of pets) {
        const key = discoveryKey(pet);
        if (discoveryKeys.has(key)) rememberChromaticDate(progress, key, pet.obtainedAt || timestamp(item.at));
      }
      return pets.length ? [{ type: 'hatch', eggId: item.eggId, at: timestamp(item.at), spent: integer(item.spent), pets }] : [];
    });
  }
  return progress;
}

function addNumber(value, extra) {
  return Math.min(value + extra, maxNumber);
}

function validMiningReceipt(value) {
  return typeof value === 'string' && validMiningId.test(value);
}

function restoreMinedGiants(value) {
  const seen = new Set();
  const pending = Array.isArray(value?.pending) ? value.pending.slice(0, maxPendingGiants).flatMap(reward => {
    if (!validMiningReceipt(reward?.id) || seen.has(reward.id) || !petById.has(reward.speciesId)) return [];
    seen.add(reward.id);
    return [{ id: reward.id, speciesId: reward.speciesId, earnedAt: timestamp(reward.earnedAt) }];
  }) : [];
  const history = Array.isArray(value?.receipts) ? value.receipts.slice(-maxMiningReceipts).filter(validMiningReceipt) : [];
  return { pending, receipts: [...new Set(history)] };
}

function pickWeighted(records, random, randomTicket) {
  const total = records.reduce((sum, item) => sum + item.weight, 0);
  let ticket;
  if (randomTicket) ticket = randomTicket(total);
  else {
    const sample = random();
    ticket = Number.isFinite(sample) ? Math.min(total - 1, Math.max(0, Math.floor(sample * total))) : 0;
  }
  for (const item of records) {
    if (ticket < item.weight) return item;
    ticket -= item.weight;
  }
  return records.at(-1);
}

const giantAwakeningCost = Object.freeze({ sunbeams: 800, crystals: 12 });
const giantAwakeningRequirement = Object.freeze({ level: 6, rebirths: 1 });

const messages = {
  'unknown-egg': 'That egg is unavailable.',
  'giant-already-awarded': 'This Giant Crystal reward has already been recorded.',
  'giant-reward-unavailable': 'That Giant Crystal reward is unavailable.',
  'giant-reward-space': 'Make room in your pet storage and claim a saved Giant reward first.',
  'giant-mining-distance': 'Approach the Giant Mine control station.',
  'giant-mining-locked': 'Reach the Giant Crystal Mine’s level and rebirth requirements first.',
  'unknown-giant-equipment': 'Choose a Giant mining upgrade.',
  'giant-equipment-maxed': 'This Giant mining equipment is fully upgraded.',
  'giant-equipment-milestone': 'Complete the next mining milestone before upgrading this equipment.',
  'giant-equipment-funds': 'Earn more Gold and Crystals for this mining purchase.',
  'giant-equipment-stones': 'Earn the required upgrade stones before purchasing this mining rank.',
  'insufficient-upgrade-stones': 'Earn more upgrade stones by breaking crystals with your pets.',
  'giant-titanium-required': 'Register the Titanium form of this species before unlocking its Giant form.',
  'giant-fragments-short': 'Collect more Giant Crystal fragments before claiming this companion.',
  'egg-locked': 'Level up to unlock this egg.',
  'egg-out-of-range': 'Move closer to this egg’s station before hatching.',
  'generation-locked': 'Rebirth at the cave altar to unlock this generation.',
  'auto-hatch-locked': 'Unlock Auto Hatch in Upgrades first.',
  'auto-collect-locked': 'Unlock Auto Collect and turn it on first.',
  'no-equipped-pets': 'Equip a pet before using Auto Collect.',
  'hatch-cooldown': 'The hatchery is still preparing the next egg.',
  'inventory-full': 'Your habitat is full.',
  'insufficient-sunbeams': 'Collect more Gold first.',
  'insufficient-crystals': 'Collect more crystals first.',
  'insufficient-ascension': 'Earn more Ascension Crystals first.',
  'unknown-node': 'This resource is unavailable.',
  'landmark-out-of-range': 'Move closer to an unlocked landmark to survey it.',
  'landmark-recorded': 'You already surveyed this landmark.',
  'landmark-story-locked': 'Follow the earlier landmark in this expedition first.',
  'invalid-pet-name': 'Use up to 24 letters, numbers, spaces, apostrophes, or hyphens.',
  'resource-out-of-range': 'Move closer to the resource.',
  'node-cooldown': 'This resource is regrowing.',
  'magnet-pending': 'Collect the pending resource reward first.',
  'drop-unavailable': 'This resource reward has expired or was already collected.',
  'drop-cooldown': 'The reward is moving out of the resource.',
  'drop-out-of-range': 'Move into magnet range to collect this reward.',
  'gold-wallet-full': 'Make room in your wallet before collecting this Gold pile.',
  'unknown-pet': 'That pet is unavailable.',
  'unknown-upgrade': 'That upgrade is unavailable.',
  'upgrade-locked': 'Level up to unlock this upgrade.',
  'upgrade-rebirth-locked': 'Complete a rebirth to unlock this upgrade.',
  'upgrade-discovery-locked': 'Discover more companions from this collection first.',
  'upgrade-complete': 'This upgrade is already complete.',
  'team-full': 'Your pet team is full.',
  'release-unconfirmed': 'Confirm that you want to release this pet.',
  'pet-protected': 'Unequip and unprotect this pet before releasing it.',
  'last-pet': 'Keep at least one pet in your habitat.',
  'fusion-unconfirmed': 'Confirm the companions you want to fuse.',
  'fusion-unavailable': 'Choose three matching available companions of the same species and variant.',
  'fusion-maxed': 'This variant is at the highest fusion tier.',
  'giant-awakening-unconfirmed': 'Confirm the companion you want to awaken.',
  'giant-awakening-already': 'This companion is already a Giant.',
  'giant-awakening-level': `Reach Level ${giantAwakeningRequirement.level} to awaken a Giant.`,
  'giant-awakening-rebirth': 'Complete one rebirth to awaken a Giant.',
  'giant-awakening-gold': `Awakening requires ${giantAwakeningCost.sunbeams} Gold.`,
  'giant-awakening-crystals': `Awakening requires ${giantAwakeningCost.crystals} Crystals.`,
  'farm-area-locked': 'Unlock this field before assigning pets to it.',
  'farm-outside-area': 'Enter an unlocked crystal field before assigning your pets here.',
  'invalid-farm-policy': 'Choose an available targeting priority.',
  'unknown-crystal': 'This crystal reward is unavailable.',
  'generator-out-of-range': 'Approach the generator crank first.',
  'generator-unready': 'Fill a generator charge before hatching.',
  'generator-egg-changed': 'The selected egg changed. Check the generator before hatching.',
  'trade-unavailable': 'Both offers must contain available, unequipped, unlocked pets.',
  'trade-generation-locked': 'Both explorers must unlock the generations of the companions they receive.',
  'trade-biome-locked': 'Both explorers must unlock the expedition biomes of the companions they receive.',
  'trade-egg-locked': 'Both explorers must reach the Bestiary egg level of the companions they receive.',
  'trade-giant-locked': 'Register the matching Titanium form before trading for a new Giant species.',
  'unknown-achievement': 'This achievement is unavailable.',
  'achievement-incomplete': 'Complete this achievement before claiming its reward.',
  'achievement-claimed': 'You already collected this achievement reward.',
  'rebirth-unconfirmed': 'Confirm that you want to spend the altar offering.',
  'rebirth-out-of-range': 'Approach the Rebirth Cave altar first.',
  'rebirth-level': 'Reach the next rebirth level requirement first.',
  'rebirth-maxed': 'You have reached the final altar rank for this region.',
  'unknown-action': 'That action is unavailable.'
};

function failure(progress, code, detail = {}) {
  return { progress, event: { type: 'error', code, message: messages[code], ...detail } };
}

export function hatchPlan(progress, eggId, { mode = 'manual', now = Date.now(), count } = {}) {
  const egg = eggById.get(eggId);
  const limits = progression(progress);
  const capacity = Math.min(limits.capacity - progress.inventory.length, maxPetSerial - progress.nextPetId + 1);
  const unitCost = egg ? (mode === 'generator' ? generatorEggCost(egg) : egg.cost) : 0;
  const affordable = egg ? Math.floor(progress.wallet.sunbeams / unitCost) : 0;
  const maxBatch = mode !== 'generator' && progress.upgrades.multiHatch ? 3 : 1;
  const preference = progress.settings.multiHatch ? maxBatch : 1;
  const request = count === undefined ? preference : Math.max(1, Math.min(maxBatch, integer(count, 1, 3)));
  let code;
  if (!egg) code = 'unknown-egg';
  else if (limits.generation < egg.generation) code = 'generation-locked';
  else if (limits.level < egg.level || (egg.biomeId && !meetsBiomeProgression(progress, egg.biomeId)) ||
    mode === 'generator' && (egg.giantExclusive || egg.stationOnly)) code = 'egg-locked';
  else if (egg.giantExclusive && !eligibleGiantPool(progress, egg).length) code = 'giant-titanium-required';
  else if (mode === 'auto' && !progress.upgrades.autoHatch) code = 'auto-hatch-locked';
  else if (capacity < 1) code = 'inventory-full';
  else if (!affordable) code = 'insufficient-sunbeams';
  else if (progress.hatchReadyAt > now) code = 'hatch-cooldown';
  const quantity = code ? 0 : Math.min(request, capacity, affordable);
  return { quantity, unitCost, spent: quantity * unitCost, code,
    retryAt: code === 'hatch-cooldown' ? progress.hatchReadyAt : undefined };
}

export function generatorEggs(progress) {
  const { level, generation } = progression(progress);
  return EGGS.filter(egg => !egg.giantExclusive && !egg.stationOnly && level >= egg.level && generation >= egg.generation &&
    (!egg.special || meetsBiomeProgression(progress, egg.biomeId)));
}

function eligibleGiantPool(progress, egg) {
  const eligible = new Set(eligibleGiantSpecies(progress));
  return egg.pool.filter(candidate => eligible.has(candidate.speciesId));
}

export function hatchOdds(progress, eggId) {
  const egg = eggById.get(eggId);
  if (!egg) return { pool: [], variants: [], rarities: [] };
  const speciesRank = progress.upgrades.eggLuck || 0;
  const boosted = (records, applies, multiplier) => records.map(record => applies(record)
    ? { ...record, weight: Math.round(record.weight * multiplier) } : record);
  const eligible = egg.giantExclusive ? eligibleGiantPool(progress, egg) : egg.pool;
  const pool = speciesRank ? boosted(eligible, record => scarceRarities.has(petById.get(record.speciesId).rarity), 1 + speciesRank * .15) : eligible;
  const variants = hatchVariantWeights(progress.upgrades, { giantExclusive: egg.giantExclusive });
  const weights = new Map();
  for (const entry of pool) {
    const rarity = petById.get(entry.speciesId).rarity;
    const tally = weights.get(rarity) || { weight: 0, speciesCount: 0 };
    tally.weight += entry.weight;
    tally.speciesCount++;
    weights.set(rarity, tally);
  }
  const rarities = PET_RARITIES.filter(rarity => weights.has(rarity.id)).map(rarity => ({ ...rarity, ...weights.get(rarity.id) }));
  return { pool, variants, rarities };
}

function isRare(pet) {
  return pet.variant !== 'normal' || METALLIC_BY_ID.has(pet.metallicId) || scarceRarities.has(petById.get(pet.speciesId)?.rarity);
}

function equipBest(progress) {
  progress.equipped = progress.inventory.map(pet => ({ pet, score: petCombatStats(pet, progress).farmingPower }))
    .sort((first, second) => second.score - first.score || petSerial(first.pet.id) - petSerial(second.pet.id))
    .slice(0, teamCapacity(progress.upgrades)).map(({ pet }) => pet.id);
}

function registerMetallic(pet, progress) {
  const profile = metallicProfile(pet);
  if (profile) progress.metallicForge = addMetallicDiscovery(progress.metallicForge || createMetallicForge(), profile.id, pet.speciesId);
}

function receivePet(progress, speciesId, variant, now, preservedOrigin, metallicId) {
  const pet = { id: `pet-${progress.nextPetId++}`, speciesId, variant,
    favorite: false, locked: false, obtainedAt: now };
  const origin = seasonOrigin(speciesId, now, preservedOrigin);
  if (origin) pet.seasonOrigin = origin;
  if (METALLIC_BY_ID.has(metallicId)) pet.metallicId = metallicId;
  pet.locked = progress.settings.lockRare && isRare(pet);
  progress.inventory.push(pet);
  const fresh = !progress.discovered.includes(speciesId);
  const key = discoveryKey(pet);
  const knownVariant = progress.variantDiscoveries.includes(key);
  if (fresh) progress.discovered.push(speciesId);
  if (!knownVariant) progress.variantDiscoveries.push(key);
  if (!knownVariant || !progress.chromaticDiscoveredAt?.[key]) rememberChromaticDate(progress, key, now);
  registerMetallic(pet, progress);
  return { pet, fresh, freshVariant: variant !== 'normal' && !knownVariant };
}

function hatch(progress, action, now, random, position, randomTicket) {
  const automatic = action.mode === 'auto';
  const plan = hatchPlan(progress, action.eggId, { mode: action.mode, count: action.count, now });
  if (plan.code) {
    const canWait = plan.code === 'hatch-cooldown' || (plan.code === 'inventory-full' && !progress.settings.stopOnFull);
    return failure(progress, plan.code, { retryAt: plan.retryAt,
      stopReason: automatic && !canWait ? plan.code : null });
  }
  const egg = eggById.get(action.eggId);
  if (egg.biomeId && action.mode !== 'generator' && !expeditionEggAt(position, egg.biomeId)) {
    return failure(progress, 'egg-out-of-range', { stopReason: automatic ? 'egg-out-of-range' : null });
  }
  const odds = hatchOdds(progress, action.eggId);
  const next = structuredClone(progress);
  const pets = [];
  const newSpecies = [];
  const newVariants = [];
  const stopReasons = [];
  for (let index = 0; index < plan.quantity; index++) {
    const { speciesId } = pickWeighted(odds.pool, random);
    const { id: variant } = pickWeighted(odds.variants, random, randomTicket);
    const { pet, fresh, freshVariant } = receivePet(next, speciesId, variant, now);
    pets.push(pet);
    if (fresh) newSpecies.push(speciesId);
    if (freshVariant) newVariants.push(pet.id);
    if (petForm(variant).shiny) next.stats.shinies = addNumber(next.stats.shinies, 1);
    if (variant !== 'normal') next.stats.rareVariants = addNumber(next.stats.rareVariants, 1);
    if (!automatic) continue;
    if (next.settings.stopVariants[variant]) stopReasons.push(`variant:${variant}`);
    if (fresh && next.settings.stopOnNew) stopReasons.push('new-discovery');
    if (freshVariant && next.settings.stopOnNewVariant) stopReasons.push('new-variant');
    if (stopReasons.length) break;
  }
  const spent = pets.length * plan.unitCost;
  next.wallet.sunbeams -= spent;
  next.xp = addNumber(next.xp, pets.length * 7);
  next.stats.eggsHatched = addNumber(next.stats.eggsHatched, pets.length);
  next.stats.sunbeamsSpent = addNumber(next.stats.sunbeamsSpent, spent);
  next.hatchReadyAt = now + hatchInterval(next.upgrades);
  if (next.settings.autoEquip) equipBest(next);
  next.hatchHistory.unshift({ type: 'hatch', eggId: egg.id, at: now, spent, pets: pets.map(pet => ({ ...pet })) });
  next.hatchHistory.length = Math.min(next.hatchHistory.length, maxHatchHistory);
  if (automatic && next.settings.stopOnFull && next.inventory.length >= storageCapacity(next.upgrades)) stopReasons.push('inventory-full');
  if (automatic && next.wallet.sunbeams < egg.cost) stopReasons.push('insufficient-sunbeams');
  return { progress: next, event: { type: 'hatch', eggId: egg.id, pets, newSpecies, newVariants, spent,
    stopReason: stopReasons[0] || null, stopReasons } };
}

function validPosition(position) {
  return Number.isFinite(position?.x) && Number.isFinite(position?.z) &&
    Math.abs(position.x) <= WORLD_LIMIT && Math.abs(position.z) <= WORLD_LIMIT;
}

function withinRange(position, target, distance) {
  return validPosition(position) && Math.hypot(position.x - target.x, position.z - target.z) <= distance;
}

function surveyLandmark(progress, id, position) {
  const landmark = surveyById.get(id);
  if (!landmark || !meetsBiomeProgression(progress, landmark.areaId) || !withinRange(position, landmark, landmark.radius)) {
    return failure(progress, 'landmark-out-of-range');
  }
  const surveyed = progress.surveyed || [];
  if (surveyed.includes(id)) return failure(progress, 'landmark-recorded');
  if (landmark.requires && !surveyed.includes(landmark.requires)) return failure(progress, 'landmark-story-locked');
  const wallet = { ...progress.wallet, crystals: addNumber(progress.wallet.crystals, landmark.crystals) };
  return { progress: { ...progress, surveyed: [...surveyed, id], wallet },
    event: { type: 'landmark-surveyed', id, name: landmark.label, crystals: landmark.crystals, ...(landmark.story && { story: landmark.story }) } };
}

function gather(progress, action, now, position) {
  const node = nodeById.get(action.nodeId);
  if (!node) return failure(progress, 'unknown-node');
  if (position !== undefined && !withinRange(position, node, GATHER_DISTANCE + .65)) return failure(progress, 'resource-out-of-range');
  if (action.mode === 'auto') {
    if (!progress.upgrades.autoCollect || !progress.settings.autoCollect) return failure(progress, 'auto-collect-locked');
    if (!progress.equipped.length) return failure(progress, 'no-equipped-pets');
  }
  const retryAt = progress.nodeReadyAt[node.id] || 0;
  if (retryAt > now) return failure(progress, 'node-cooldown', { retryAt });
  const pending = (progress.drops || []).filter(drop => drop.expiresAt > now);
  const serial = progress.nextDropId || 1;
  if (pending.filter(drop => drop.kind !== 'crystal-gold').length >= maxDrops ||
      pending.some(drop => drop.nodeId === node.id) || serial > maxPetSerial) {
    return failure(progress, 'magnet-pending');
  }
  const magnet = magnetStats(progress);
  const base = node.reward + Math.floor(Math.sqrt(progression(progress).power) * 1.45) + progress.upgrades.harvest * 2;
  const sunbeams = Math.round(base * magnet.efficiency);
  const crystals = node.crystals || 0;
  const drop = { id: `drop-${serial}`, nodeId: node.id, x: node.x, z: node.z, sunbeams, crystals,
    readyAt: now + Math.ceil(3000 / magnet.speed), expiresAt: now + dropLifetime };
  const readyAt = now + node.cooldownMs;
  const next = { ...progress, drops: [...pending, drop], nextDropId: serial + 1,
    nodeReadyAt: { ...progress.nodeReadyAt, [node.id]: readyAt } };
  return { progress: next, event: { type: 'gather', nodeId: node.id, drop, readyAt } };
}

function hasPetStorage(progress) {
  return progress.inventory.length < storageCapacity(progress.upgrades) && progress.nextPetId <= maxPetSerial;
}

function collectMinedGiant(progress, reward) {
  const next = structuredClone(progress);
  const obtained = receivePet(next, reward.speciesId, 'giant', reward.earnedAt);
  if (next.settings.autoEquip) equipBest(next);
  return { next, receipt: { ...reward, ...obtained, pending: false } };
}

function claimMinedGiant(progress, id) {
  const reward = progress.minedGiants?.pending.find(entry => entry.id === id);
  if (!reward) return failure(progress, 'giant-reward-unavailable');
  if (!hasPetStorage(progress)) return failure(progress, 'giant-reward-space');
  const { next, receipt } = collectMinedGiant(progress, reward);
  next.minedGiants.pending = next.minedGiants.pending.filter(entry => entry.id !== id);
  return { progress: next, event: { type: 'giant-claimed', ...receipt } };
}

function giantMineAction(progress, action, now, position) {
  if (!withinRange(position, GIANT_MINE_STATION, GIANT_MINE_STATION.radius)) return failure(progress, 'giant-mining-distance');
  if (action.type === 'upgrade-giant-mining') {
    const result = prepareGiantMiningUpgrade(progress, action.id);
    if (result.error) return failure(progress, result.error);
    return { progress: { ...progress, giantMining: result.mining, wallet: result.wallet, upgradeStones: result.upgradeStones },
      event: { type: 'giant-mining-upgrade', id: action.id, rank: result.mining.equipment[action.id], stoneCost: result.stoneCost } };
  }
  if (!petById.has(action.speciesId)) return failure(progress, 'unknown-pet');
  const result = prepareGiantFragmentClaim(progress, action.speciesId);
  if (result.error) return failure(progress, result.error);
  if (!hasPetStorage(progress)) return failure(progress, 'giant-reward-space');
  const { next, receipt } = collectMinedGiant({ ...progress, giantMining: result.mining, wallet: result.wallet },
    { speciesId: result.speciesId, earnedAt: now });
  return { progress: next, event: { type: 'giant-claimed', ...receipt, fromFragments: true } };
}

// Only the crystal simulation calls this after a player's equipped pets earn a break.
export function awardCrystalBreak(progress, { crystalId, areaId, petId, gold, crystals = 0, specialTier = 0,
  giantDiscovery, miningStrikes, metallicRich = false, now: occurredAt } = {}, { now = occurredAt ?? Date.now(), buffsPaused = false } = {}) {
  const site = crystalAtId(crystalId);
  if (!site || areaId !== site.areaId || !canFarmArea(progress, areaId) || !integer(gold) ||
      !Number.isSafeInteger(crystals) || crystals < 0 || !Number.isSafeInteger(specialTier) || specialTier < 0 || specialTier > 3 ||
      (specialTier === 3 && !isGiantCrystalSite(site)) || (specialTier !== 3 && giantDiscovery)) {
    return failure(progress, 'unknown-crystal');
  }
  const mining = progress.minedGiants || { pending: [], receipts: [] };
  if (giantDiscovery) {
    if (!validMiningReceipt(giantDiscovery.id) || !petById.has(giantDiscovery.speciesId) ||
        !eligibleGiantSpecies(progress).includes(giantDiscovery.speciesId)) {
      return failure(progress, 'unknown-crystal');
    }
    if (mining.receipts.includes(giantDiscovery.id) || mining.pending.some(reward => reward.id === giantDiscovery.id)) {
      return failure(progress, 'giant-already-awarded');
    }
    if (!hasPetStorage(progress) && mining.pending.length >= maxPendingGiants) return failure(progress, 'giant-reward-space');
  }
  const pending = (progress.drops || []).filter(drop => drop.expiresAt > now);
  const stack = pending.find(drop => drop.kind === 'crystal-gold' && drop.crystalId === site.id);
  const serial = progress.nextDropId || 1;
  if (!stack && serial > maxPetSerial) return failure(progress, 'magnet-pending');
  const magnet = magnetStats(progress, buffsPaused);
  const contributor = progress.equipped.includes(petId) && progress.inventory.find(pet => pet.id === petId);
  const gearGold = contributor ? equipmentBonuses(progress, contributor).gold : 0;
  const trait = contributor && metalTrait(combatForm(contributor), progress.upgrades);
  const metalGold = trait?.effect === 'gold' ? trait.bonus : 0;
  const sunbeams = Math.round((gold + (progress.upgrades.harvest || 0) * 2) * magnet.efficiency * (1 + gearGold + metalGold));
  const drop = { id: stack?.id || `drop-${serial}`, kind: 'crystal-gold', nodeId: site.id, crystalId: site.id, areaId: site.areaId,
    x: site.x, z: site.z, sunbeams: addNumber(stack?.sunbeams || 0, sunbeams), crystals: addNumber(stack?.crystals || 0, crystals),
    count: addNumber(stack?.count || 0, 1), readyAt: stack?.readyAt ?? timestamp(now) + Math.ceil(3000 / magnet.speed),
    expiresAt: Number.MAX_SAFE_INTEGER };
  const stats = { ...progress.stats, crystalsDestroyed: addNumber(progress.stats.crystalsDestroyed || 0, 1),
    specialCrystalsDestroyed: addNumber(progress.stats.specialCrystalsDestroyed || 0, specialTier > 0 ? 1 : 0) };
  const { upgradeStones, stonesEarned } = awardUpgradeStones(progress, site, specialTier);
  let next = { ...progress, stats, upgradeStones, drops: stack ? pending.map(entry => entry.id === stack.id ? drop : entry) : [...pending, drop],
    nextDropId: stack ? serial : serial + 1 };
  const giantMine = completeGiantMiningBreak(progress, { areaId, strikes: miningStrikes, specialTier });
  if (giantMine) next.giantMining = giantMine.mining;
  const fragments = awardMetallicFragments(progress, site, { specialTier, metallicRich });
  if (fragments) next.metallicForge = fragments.forge;
  let receipt;
  if (specialTier === 3) stats.giantCrystalsBroken = addNumber(stats.giantCrystalsBroken || 0, 1);
  if (giantDiscovery) {
    const reward = { id: giantDiscovery.id, speciesId: giantDiscovery.speciesId, earnedAt: timestamp(now) };
    next.minedGiants = { ...mining, receipts: [...mining.receipts, reward.id].slice(-maxMiningReceipts) };
    if (hasPetStorage(next)) ({ next, receipt } = collectMinedGiant(next, reward));
    else {
      next.minedGiants.pending = [...mining.pending, reward];
      receipt = { ...reward, pending: true };
    }
  }
  return { progress: next, event: { type: 'crystal-break', crystalId: site.id, areaId, specialTier, drop, stonesEarned,
    ...(giantMine && { mining: { fragmentsEarned: giantMine.fragmentsEarned, strikesEarned: giantMine.strikesEarned,
      milestoneReached: giantMine.milestoneReached } }),
    ...(fragments?.amount && { metallicFragments: { resourceId: fragments.resourceId, amount: fragments.amount } }),
    ...(receipt && { giantDiscovery: receipt }) } };
}

function collect(progress, dropId, now, position, { remote = false, cranking = false, buffsPaused = false } = {}) {
  const drop = (progress.drops || []).find(entry => entry.id === dropId);
  if (!drop || drop.expiresAt <= now) return failure(progress, 'drop-unavailable');
  if (drop.readyAt > now) return failure(progress, 'drop-cooldown', { retryAt: drop.readyAt });
  const magnet = magnetStats(progress, buffsPaused);
  if (!remote && !withinRange(position, drop, magnet.radius)) return failure(progress, 'drop-out-of-range');
  const crystalDrop = drop.kind === 'crystal-gold';
  let magnetBusyUntil = progress.magnetBusyUntil || [];
  if (crystalDrop) {
    if (progress.wallet.sunbeams + drop.sunbeams > maxNumber) return failure(progress, 'gold-wallet-full');
    magnetBusyUntil = magnetBusyUntil.filter(time => time > now);
    if (magnetBusyUntil.length >= magnet.maxSimultaneous) return failure(progress, 'drop-cooldown', { retryAt: Math.min(...magnetBusyUntil) });
    magnetBusyUntil.push(now + Math.ceil(3000 / magnet.speed));
  }
  const count = drop.count || 1;
  const wallet = { ...progress.wallet,
    sunbeams: addNumber(progress.wallet.sunbeams, drop.sunbeams), crystals: addNumber(progress.wallet.crystals, drop.crystals) };
  const stats = { ...progress.stats, resourcesCollected: addNumber(progress.stats.resourcesCollected, count),
    goldEarned: addNumber(progress.stats.goldEarned || 0, wallet.sunbeams - progress.wallet.sunbeams),
    crankGold: addNumber(progress.stats.crankGold || 0, crystalDrop && cranking ? wallet.sunbeams - progress.wallet.sunbeams : 0) };
  const next = { ...progress, wallet, xp: addNumber(progress.xp, (drop.crystals ? 8 : 6) * count), stats, magnetBusyUntil,
    drops: progress.drops.filter(entry => entry.id !== drop.id && entry.expiresAt > now) };
  const { id, nodeId, x, z } = drop;
  return { progress: next, event: { type: 'collect', dropId: id, nodeId, x, z, sunbeams: wallet.sunbeams - progress.wallet.sunbeams,
    crystals: wallet.crystals - progress.wallet.crystals, ...(crystalDrop ? { crystalId: drop.crystalId, areaId: drop.areaId, remote, count } : {}) } };
}

export function collectEligibleDrops(progress, { now = Date.now(), position, cranking = false, autoOnly = true, buffsPaused = false } = {}) {
  const events = [];
  const magnet = magnetStats(progress, buffsPaused);
  const area = farmSettings(progress).area;
  if (!validPosition(position) || autoOnly && !magnet.autoCollect && !(magnet.remote && area)) return { progress, events };
  let next = progress;
  const candidates = (progress.drops || []).filter(drop => drop.kind === 'crystal-gold' && drop.readyAt <= now)
    .sort((first, second) => first.readyAt - second.readyAt);
  for (const drop of candidates) {
    if (events.length >= magnet.maxSimultaneous) break;
    const local = withinRange(position, drop, magnet.radius);
    const remote = !local && Boolean(magnet.remote && area && drop.areaId === area && now >= drop.readyAt + 550);
    if (!remote && !(local && (magnet.autoCollect || !autoOnly))) continue;
    const result = collect(next, drop.id, timestamp(now), position, { remote, cranking, buffsPaused });
    if (result.event.type !== 'collect') continue;
    next = result.progress;
    events.push(result.event);
  }
  return { progress: next, events };
}

function rebirth(progress, action, position) {
  if (action.confirm !== true) return failure(progress, 'rebirth-unconfirmed');
  if (!withinRange(position, REBIRTH_ALTAR, REBIRTH_ALTAR.radius)) return failure(progress, 'rebirth-out-of-range');
  const plan = rebirthPlan(progress);
  if (!plan.available) return failure(progress, plan.reason);
  const wallet = { sunbeams: progress.wallet.sunbeams - plan.requirements.sunbeams,
    crystals: progress.wallet.crystals - plan.requirements.crystals,
    ascension: addNumber(progress.wallet.ascension || 0, plan.rewards.ascension) };
  const next = { ...progress, wallet, rebirths: plan.count + 1 };
  return { progress: next, event: { type: 'rebirth', rebirths: next.rebirths, ...plan.rewards, x: REBIRTH_ALTAR.x, z: REBIRTH_ALTAR.z } };
}

function claim(progress, id) {
  if (!achievementById.has(id)) return failure(progress, 'unknown-achievement');
  const achievement = achievementStatus(progress).find(entry => entry.id === id);
  if (achievement.isClaimed) return failure(progress, 'achievement-claimed');
  if (!achievement.isReady) return failure(progress, 'achievement-incomplete');
  const wallet = { ...progress.wallet, ascension: addNumber(progress.wallet.ascension || 0, achievement.reward) };
  return { progress: { ...progress, wallet, achievements: [...progress.achievements, id] },
    event: { type: 'claim', achievementId: id, ascension: achievement.reward, points: achievement.points } };
}

function buyUpgrade(progress, id, position) {
  const upgrade = upgradeById.get(id);
  if (!upgrade) return failure(progress, 'unknown-upgrade');
  const rank = progress.upgrades[id] || 0;
  const cost = upgrade.costs[rank];
  if (upgrade.shop) {
    const status = rarityUpgradePreview(progress, id, { position, level: progression(progress).level });
    if (!status.available) return failure(progress, status.code, { message: status.message });
  }
  if (cost === undefined) return failure(progress, 'upgrade-complete');
  if (upgrade.rebirths && (progress.rebirths || 0) < upgrade.rebirths) return failure(progress, 'upgrade-rebirth-locked');
  if (progression(progress).level < upgrade.level) return failure(progress, 'upgrade-locked');
  const armoryLock = armoryUpgradeLock(progress, upgrade);
  if (armoryLock) return { progress, event: { type: 'error', code: 'armory-upgrade-locked', message: armoryLock } };
  const researchLock = variantResearchLock(progress, upgrade, petById);
  if (researchLock) return { progress, event: { type: 'error', code: 'variant-research-locked', message: researchLock } };
  if (upgrade.family && researchDiscoveries(progress, upgrade.family) < upgrade.discoveries) {
    return failure(progress, 'upgrade-discovery-locked');
  }
  const stoneCost = stoneCostForUpgrade(upgrade, rank);
  const upgradeStones = spendUpgradeStone(progress, stoneCost);
  if (!upgradeStones) return failure(progress, 'insufficient-upgrade-stones', { message: `Requires ${formatStoneCost(stoneCost)}.` });
  const next = structuredClone(progress);
  next.upgradeStones = upgradeStones;
  if (upgrade.shop) next.wallet[upgrade.currency] -= cost;
  next.upgrades[id] = rank + 1;
  if (next.settings.autoEquip && (['teamSize', 'petDamage', 'attackRate', 'petSpeed'].includes(id) ||
      ['damage', 'rate', 'speed'].includes(upgrade.effect) || upgrade.research === 'material' || upgrade.research === 'giant-resonance')) equipBest(next);
  return { progress: next, event: { type: 'upgrade', id, rank: next.upgrades[id], stoneCost,
    spent: upgrade.shop ? cost : stoneCost.amount, currency: upgrade.shop ? upgrade.currency : stoneCost.stone } };
}

export function researchDiscoveries(progress, family) {
  if (family === 'giant') return progress.variantDiscoveries.filter(key => petForm(key.split(':')[1]).size === 'giant').length;
  return progress.discovered.filter(id => {
    const species = petById.get(id);
    return family === 'seasonal' ? Boolean(species?.seasonMonth) : species?.family === family;
  }).length;
}

function updatePet(progress, action) {
  const index = progress.inventory.findIndex(pet => pet.id === action.petId);
  if (index < 0) return failure(progress, 'unknown-pet');
  const active = progress.equipped.includes(action.petId);
  if (action.type === 'equip' && !active && progress.equipped.length >= teamCapacity(progress.upgrades)) {
    return failure(progress, 'team-full');
  }
  const next = structuredClone(progress);
  const pet = next.inventory[index];
  let enabled;
  if (action.type === 'equip') {
    if (active) next.equipped = next.equipped.filter(id => id !== pet.id);
    else next.equipped.push(pet.id);
    enabled = !active;
  } else {
    const flag = action.type === 'favorite' ? 'favorite' : 'locked';
    pet[flag] = !pet[flag];
    enabled = pet[flag];
  }
  return { progress: next, event: { type: action.type, petId: pet.id, enabled } };
}

function releasePet(progress, action) {
  const pet = progress.inventory.find(entry => entry.id === action.petId);
  if (!pet) return failure(progress, 'unknown-pet');
  if (action.confirm !== true) return failure(progress, 'release-unconfirmed');
  if (pet.favorite || pet.locked || progress.equipped.includes(pet.id)) return failure(progress, 'pet-protected');
  if (progress.inventory.length === 1) return failure(progress, 'last-pet');
  return { progress: { ...progress, inventory: progress.inventory.filter(entry => entry.id !== pet.id),
    armory: removePetLoadouts(progress.armory, [pet.id]) },
    event: { type: 'release', petId: pet.id } };
}

function canFusePet(progress, pet) {
  return pet && !pet.favorite && !pet.locked && !progress.equipped.includes(pet.id);
}

export function fusionPlan(progress, petIds) {
  if (!Array.isArray(petIds) || petIds.length !== 3 || new Set(petIds).size !== 3) return { code: 'fusion-unavailable' };
  const consumed = petIds.map(id => progress.inventory.find(pet => pet.id === id));
  if (!consumed.every(pet => canFusePet(progress, pet))) return { code: 'fusion-unavailable' };
  const { speciesId, variant, metallicId } = consumed[0];
  if (!consumed.every(pet => pet.speciesId === speciesId && pet.variant === variant && pet.metallicId === metallicId)) return { code: 'fusion-unavailable' };
  const resultVariant = fusionTiers[variant];
  if (!resultVariant) return { code: 'fusion-maxed' };
  if (petForm(resultVariant).size === 'giant' && petForm(variant).size !== 'giant' &&
      !eligibleGiantSpecies(progress).includes(speciesId)) return { code: 'giant-titanium-required' };
  if (progress.nextPetId > maxPetSerial) return { code: 'inventory-full' };
  return { petIds: [...petIds], consumed, result: { speciesId, variant: resultVariant, ...(metallicId && { metallicId }) } };
}

export function fusionOptions(progress) {
  const duplicates = new Map();
  for (const pet of progress.inventory) {
    if (!canFusePet(progress, pet) || !fusionTiers[pet.variant]) continue;
    const key = discoveryKey(pet) + ':' + (pet.metallicId || '');
    if (!duplicates.has(key)) duplicates.set(key, []);
    const group = duplicates.get(key);
    if (group.length < 3) group.push(pet.id);
  }
  return [...duplicates.values()].filter(ids => ids.length === 3)
    .map(ids => fusionPlan(progress, ids)).filter(plan => !plan.code);
}

export function giantAwakeningPlan(progress, petId) {
  const pet = progress.inventory.find(entry => entry.id === petId);
  const form = petForm(pet?.variant);
  const result = pet && form.size !== 'giant' ?
    (form.material === 'titanium' ? 'giant-titanium' : form.material === 'chromatic' ? 'giant-chromatic' : form.shiny ? 'shiny-giant' : 'giant') : undefined;
  const { level, rebirths } = giantAwakeningRequirement;
  let code;
  if (!pet) code = 'unknown-pet';
  else if (!result) code = 'giant-awakening-already';
  else if (progress.xp < 12 * level * (level - 1)) code = 'giant-awakening-level';
  else if ((progress.rebirths || 0) < rebirths) code = 'giant-awakening-rebirth';
  else if (!eligibleGiantSpecies(progress).includes(pet.speciesId)) code = 'giant-titanium-required';
  else if (progress.wallet.sunbeams < giantAwakeningCost.sunbeams) code = 'giant-awakening-gold';
  else if (progress.wallet.crystals < giantAwakeningCost.crystals) code = 'giant-awakening-crystals';
  return { available: !code, ...(code && { code }), message: code ? messages[code] : 'Ready to awaken.',
    pet, result, cost: giantAwakeningCost, requirement: giantAwakeningRequirement };
}

function awakenGiant(progress, action, now) {
  if (action.confirm !== true) return failure(progress, 'giant-awakening-unconfirmed');
  const plan = giantAwakeningPlan(progress, action.petId);
  if (!plan.available) return failure(progress, plan.code);
  const { cost, result } = plan;
  const pet = { ...plan.pet, variant: result };
  const key = discoveryKey(pet);
  const wallet = { ...progress.wallet, sunbeams: progress.wallet.sunbeams - cost.sunbeams,
    crystals: progress.wallet.crystals - cost.crystals };
  const next = { ...progress, wallet, inventory: progress.inventory.map(entry => entry.id === pet.id ? pet : entry),
    variantDiscoveries: progress.variantDiscoveries.includes(key) ? progress.variantDiscoveries : [...progress.variantDiscoveries, key] };
  if (!progress.chromaticDiscoveredAt?.[key]) rememberChromaticDate(next, key, now);
  registerMetallic(pet, next);
  return { progress: next, event: { type: 'giant-awakened', pet, previousVariant: plan.pet.variant, cost } };
}

function fuse(progress, action, now) {
  if (action.confirm !== true) return failure(progress, 'fusion-unconfirmed');
  const plan = fusionPlan(progress, action.petIds);
  if (plan.code) return failure(progress, plan.code);
  const next = structuredClone(progress);
  next.inventory = next.inventory.filter(pet => !plan.petIds.includes(pet.id));
  next.armory = removePetLoadouts(progress.armory, plan.petIds);
  const originalPet = plan.consumed.filter(pet => pet.seasonOrigin)
    .sort((a, b) => a.seasonOrigin.year - b.seasonOrigin.year || a.seasonOrigin.month - b.seasonOrigin.month)[0];
  const { pet } = receivePet(next, plan.result.speciesId, plan.result.variant, now, originalPet?.seasonOrigin, plan.result.metallicId);
  const researchCrystals = fusionScholarReward(progress);
  next.wallet.crystals = addNumber(next.wallet.crystals, researchCrystals);
  next.stats.fusions = addNumber(next.stats.fusions || 0, 1);
  if (next.settings.autoEquip) equipBest(next);
  return { progress: next, event: { type: 'fuse', pet, consumed: plan.petIds, ...(researchCrystals && { researchCrystals }) } };
}

function farmAction(progress, action, position) {
  const settings = action.type === 'assign-farm-here' ? { area: farmingAreaAt(position)?.id, enabled: true } : action.settings;
  if (action.type === 'assign-farm-here' && !settings.area) return failure(progress, 'farm-outside-area');
  if (!settings || typeof settings !== 'object') return failure(progress, 'unknown-action');
  const area = settings.area;
  if (area !== undefined && area !== null && !canFarmArea(progress, area)) return failure(progress, 'farm-area-locked');
  if (settings.policy !== undefined && !FARM_PRIORITIES.some(policy => policy.id === settings.policy)) {
    return failure(progress, 'invalid-farm-policy');
  }
  const current = farmSettings(progress);
  const farming = { ...current };
  if (area !== undefined) farming.area = area;
  for (const key of ['enabled', 'preferSpecial']) {
    if (typeof settings[key] === 'boolean') farming[key] = settings[key];
  }
  if (settings.policy !== undefined) farming.policy = settings.policy;
  const history = progress.assignedFarmAreas || [];
  const assignedFarmAreas = farming.area && !history.includes(farming.area) ? [...history, farming.area] : history;
  const stats = { ...progress.stats, assignedAreas: assignedFarmAreas.length };
  return { progress: { ...progress, farming, stats, assignedFarmAreas }, event: { type: 'farm-settings', farming } };
}

function generatorHatch(progress, action, now, position, random, randomTicket) {
  if (!canOperateGenerator(position)) return failure(progress, 'generator-out-of-range');
  const plan = generatorPlan(progress);
  if (!plan.ready) return failure(progress, 'generator-unready');
  if (action.eggId !== undefined && action.eggId !== plan.eggId) return failure(progress, 'generator-egg-changed');
  const result = hatch(progress, { eggId: plan.eggId, mode: 'generator', count: 1 }, now, random, position, randomTicket);
  if (result.event.type !== 'hatch') return result;
  return spendGeneratorCharge(result.progress, result.event, { now });
}

export function applyAction(progress, action, { now = Date.now(), random = Math.random, randomTicket, position,
  cranking = false, buffsPaused = false } = {}) {
  if (action?.type === 'metallic-craft' || action?.type === 'metallic-research') {
    const result = applyMetallicForge(progress, action, { position });
    if (result.progress !== progress && result.progress.settings.autoEquip) equipBest(result.progress);
    return result;
  }
  if (action?.type === 'research-hub') {
    return applyResearchHubAction(progress, action, { position, now: timestamp(now), level: progression(progress).level,
      speciesById: petById, metrics: collectionMetrics(progress),
      canReceivePet: state => state.inventory.length < storageCapacity(state.upgrades) && state.nextPetId <= maxPetSerial,
      receivePet(state, speciesId, variant, at) {
        const result = receivePet(state, speciesId, variant, at);
        if (state.settings.autoEquip) equipBest(state);
        return result;
      }
    });
  }
  if (ARMORY_ACTIONS.includes(action?.type)) {
    const result = applyArmoryAction(progress, action, { level: progression(progress).level, speciesById: petById, position });
    if (result.progress !== progress && result.progress.settings.autoEquip &&
      ['armoryEquip', 'armoryRemove', 'armoryApplyPreset'].includes(action.type)) equipBest(result.progress);
    return result;
  }
  if (STORY_ACTIONS.includes(action?.type)) return applyStoryAction(progress, action, position);
  if (SEASON_ACTIONS.includes(action?.type)) {
    return applySeasonAction(progress, action, { now: timestamp(now), random, position, addNumber, receivePet,
      level: progression(progress).level, speciesById: petById,
      canReceivePet: state => state.inventory.length < storageCapacity(state.upgrades) && state.nextPetId <= maxPetSerial,
      rollVariant(state, speciesId, rng) {
        const preferred = petById.get(speciesId)?.preferredVariant;
        if (preferred === 'giant') {
          if (eligibleGiantSpecies(state).includes(speciesId) && !state.variantDiscoveries.includes(`${speciesId}:giant`)) return 'giant';
        } else if (preferred && !state.discovered.includes(speciesId)) return preferred;
        const variants = hatchVariantWeights(state.upgrades, { seasonal: true });
        return pickWeighted(variants, rng, randomTicket).id;
      }
    });
  }
  switch (action?.type) {
    case 'hatch': return hatch(progress, { ...action, mode: action.mode === 'auto' ? 'auto' : 'manual' },
      timestamp(now), random, position, randomTicket);
    case 'gather': return gather(progress, action, timestamp(now), position);
    case 'collect': return collect(progress, action.dropId, timestamp(now), position, { cranking, buffsPaused });
    case 'claim-mined-giant': return claimMinedGiant(progress, action.id);
    case 'upgrade-giant-mining':
    case 'claim-giant-fragments': return giantMineAction(progress, action, timestamp(now), position);
    case 'activate-crystal-buff': return activateCrystalBuff(progress, action.id);
    case 'rename-pet': {
      const pet = progress.inventory.find(entry => entry.id === action.petId);
      if (!pet) return failure(progress, 'unknown-pet');
      const nickname = cleanNickname(action.nickname);
      if (nickname === null) return failure(progress, 'invalid-pet-name');
      const next = { ...pet };
      if (nickname) next.nickname = nickname;
      else delete next.nickname;
      return { progress: { ...progress, inventory: progress.inventory.map(entry => entry === pet ? next : entry) },
        event: { type: 'pet-renamed', petId: pet.id, nickname } };
    }
    case 'survey-landmark': return surveyLandmark(progress, action.id, position);
    case 'farm-settings':
    case 'assign-farm-here': return farmAction(progress, action, position);
    case 'favorite-farm-field': {
      if (!canFarmArea(progress, action.id)) return failure(progress, 'farm-area-locked');
      const current = progress.favoriteFarmAreas || [];
      const favorite = !current.includes(action.id);
      return { progress: { ...progress, favoriteFarmAreas: favorite ? [...current, action.id] : current.filter(id => id !== action.id) },
        event: { type: 'farm-field-favorite', id: action.id, favorite } };
    }
    case 'generatorSelect': {
      return generatorAction(progress, action, generatorEggs(progress));
    }
    case 'generatorClaim': return generatorHatch(progress, action, timestamp(now), position, random, randomTicket);
    case 'rebirth': return rebirth(progress, action, position);
    case 'claim': return claim(progress, action.achievementId);
    case 'upgrade': return buyUpgrade(progress, action.id, position);
    case 'release': return releasePet(progress, action);
    case 'fuse': return fuse(progress, action, timestamp(now));
    case 'awaken-giant': return awakenGiant(progress, action, timestamp(now));
    case 'equip':
    case 'favorite':
    case 'lock': return updatePet(progress, action);
    case 'equip-best': {
      const next = structuredClone(progress);
      equipBest(next);
      return { progress: next, event: { type: 'equip-best' } };
    }
    case 'unequip-all': {
      const count = progress.equipped.length;
      return { progress: count ? { ...progress, equipped: [] } : progress, event: { type: 'unequip-all', count } };
    }
    case 'protect-pets': {
      if (!Array.isArray(action.petIds) || action.petIds.length < 1 || action.petIds.length > 64) return failure(progress, 'unknown-pet');
      const ids = new Set(action.petIds);
      if (progress.inventory.filter(pet => ids.has(pet.id)).length !== ids.size) return failure(progress, 'unknown-pet');
      const inventory = progress.inventory.map(pet => ids.has(pet.id) && !pet.locked ? { ...pet, locked: true } : pet);
      return { progress: { ...progress, inventory }, event: { type: 'pets-protected', count: ids.size } };
    }
    case 'settings': {
      const next = structuredClone(progress);
      next.settings = updateSettings(progress.settings, action.settings);
      if (next.settings.autoEquip && !progress.settings.autoEquip) equipBest(next);
      if (next.settings.lockRare && !progress.settings.lockRare) {
        for (const pet of next.inventory) if (isRare(pet)) pet.locked = true;
      }
      return { progress: next, event: { type: 'settings' } };
    }
    default: return failure(progress, 'unknown-action');
  }
}

function offeredPets(progress, ids) {
  if (!Array.isArray(ids) || ids.length < 1 || ids.length > 4 || new Set(ids).size !== ids.length) return null;
  const pets = ids.map(id => progress.inventory.find(pet => pet.id === id));
  return pets.every(pet => pet && !pet.locked && !pet.favorite && !progress.equipped.includes(pet.id)) ? pets : null;
}

function hasUnopenedBiomePet(pets, progress) {
  return pets.some(pet => {
    const { biomeId } = petById.get(pet.speciesId);
    return biomeId && !meetsBiomeProgression(progress, biomeId);
  });
}

function hasUnopenedBestiaryEgg(pets, level) {
  return pets.some(pet => (bestiaryEggsById.get(petById.get(pet.speciesId).eggId)?.level || 0) > level);
}

function hasUnregisteredGiant(pets, progress) {
  const giants = pets.filter(pet => petForm(pet.variant).size === 'giant');
  if (!giants.length) return false;
  const eligible = new Set(eligibleGiantSpecies(progress));
  return giants.some(({ speciesId }) => !eligible.has(speciesId) && !progress.variantDiscoveries.some(key => {
    const [species, variant] = key.split(':');
    return species === speciesId && petForm(variant).size === 'giant';
  }));
}

export function exchangePets(first, second, { firstIds, secondIds } = {}, { now = Date.now() } = {}) {
  const sends = offeredPets(first, firstIds);
  const receives = offeredPets(second, secondIds);
  const fail = code => ({ first, second, event: { type: 'error', code, message: messages[code] } });
  if (first === second || !sends || !receives) return fail('trade-unavailable');
  const firstRequirements = progression(first);
  const secondRequirements = progression(second);
  if (receives.some(pet => petById.get(pet.speciesId).generation > firstRequirements.generation) ||
      sends.some(pet => petById.get(pet.speciesId).generation > secondRequirements.generation)) return fail('trade-generation-locked');
  if (hasUnopenedBiomePet(receives, first) || hasUnopenedBiomePet(sends, second)) return fail('trade-biome-locked');
  if (hasUnregisteredGiant(receives, first) || hasUnregisteredGiant(sends, second)) return fail('trade-giant-locked');
  if (hasUnopenedBestiaryEgg(receives, firstRequirements.level) ||
      hasUnopenedBestiaryEgg(sends, secondRequirements.level)) return fail('trade-egg-locked');
  if (first.inventory.length - sends.length + receives.length > storageCapacity(first.upgrades) ||
      second.inventory.length - receives.length + sends.length > storageCapacity(second.upgrades) ||
      first.nextPetId + receives.length - 1 > maxPetSerial || second.nextPetId + sends.length - 1 > maxPetSerial) {
    return fail('inventory-full');
  }
  const firstNext = structuredClone(first);
  const secondNext = structuredClone(second);
  firstNext.inventory = firstNext.inventory.filter(pet => !firstIds.includes(pet.id));
  secondNext.inventory = secondNext.inventory.filter(pet => !secondIds.includes(pet.id));
  firstNext.armory = removePetLoadouts(first.armory, firstIds);
  secondNext.armory = removePetLoadouts(second.armory, secondIds);
  const receivedAt = timestamp(now);
  const firstReceived = receives.map(pet => receivePet(firstNext, pet.speciesId, pet.variant, receivedAt, pet.seasonOrigin, pet.metallicId).pet);
  const secondReceived = sends.map(pet => receivePet(secondNext, pet.speciesId, pet.variant, receivedAt, pet.seasonOrigin, pet.metallicId).pet);
  if (firstNext.settings.autoEquip) equipBest(firstNext);
  if (secondNext.settings.autoEquip) equipBest(secondNext);
  return { first: firstNext, second: secondNext, event: { type: 'trade', firstReceived, secondReceived } };
}
