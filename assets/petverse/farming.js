import { EXPEDITION_BIOMES, EXPEDITION_LAND, isExpeditionLand, landGroup, OVERWORLD_BIOMES, PERMANENT_BIOMES, TRAVEL_BIOMES,
  WORLD_EXTENT } from './biomes.js?v=20261207-3';
import { CLOUDSTEP_COTTAGES, GIANT_CRYSTAL_MINE, GIANT_MINE_FIXTURES, GIANT_MINE_STATION, PERMANENT_CRYSTAL_OFFSETS, PERMANENT_OBSTACLE_OFFSETS,
  SPECIAL_RESEARCH_SITES } from './special-biomes.js?v=20261207-3';
import { WINTER_BIOME, WINTER_CRYSTAL_OFFSETS, WINTER_OBSTACLES } from './winter-biome.js?v=20261202-7';
import { petForm } from './pet-forms.js?v=20261207-1';
import { gearForPet } from './armory.js';
import { RESEARCH_REALM, RESEARCH_SCENERY_COLLIDERS } from './research-sites.js?v=20261203-5';
import { BLACKSMITH_OBSTACLES, ETERNAL_CRYSTAL_BIOME, ETERNAL_CRYSTAL_OBSTACLES, ETERNAL_CRYSTAL_SITES } from './realm16.js';
import { crystalResearchLuck, crystalRespawnMultiplier, crystalRewardMultiplier,
  crystalStrikeMultiplier } from './crystal-research.js';
import { eligibleGiantSpecies, GIANT_MINE_ID, giantMiningModifiers } from './giant-mining.js?v=20261207-4';
import { giantCrystalChance } from './rarity-shop.js?v=20261207-4';
import { metallicCrystalChance, metallicDepositTier } from './metallic-forge.js?v=20261207-4';

const field = (id, label, x, z, radius, level, rebirths) => Object.freeze({ id, label, x, z, radius, level, rebirths });

export const FARM_AREAS = Object.freeze([
  field('sunstep', 'Sunstep Field', 0, 16, 9, 1, 0),
  field('fernwild', 'Fernwild Grove', 17, -8, 8, 2, 0),
  field('ember-verge', 'Ember Verge', -2, -20, 8, 3, 1),
  ...TRAVEL_BIOMES
]);

const priority = (id, label) => Object.freeze({ id, label });
export const FARM_PRIORITIES = Object.freeze([
  priority('balanced', 'Balanced Farming'),
  priority('nearest', 'Nearest Crystal'),
  priority('value', 'Highest Value Crystal'),
  priority('low-health', 'Lowest Health Crystal'),
  priority('strongest', 'Strongest Crystal'),
  priority('special', 'Special Crystal Priority'),
  priority('giant', 'Giant Crystals First')
]);

const maximumCrystalValue = 5_000_000;
// The hit floor keeps a powerful team from breaking a fresh deposit in its first
// swing. Normal damage, specialties, attack rate, and teamwork still count.
const crystalBalance = {
  Starter: [1.9, 2, 4], Regular: [3.25, 3.8, 5], Large: [5.25, 5.4, 7], Exotic: [9.4, 11.4, 9],
  Giant: [9.4, 8.3, 9], Colossal: [13.5, 11.8, 12], Titanium: [40, 11.2, 12], Galaxy: [32.5, 12, 12], Infinity: [49, 15.5, 16]
};
const ordinaryTier = { Tiny: 'Starter', Small: 'Starter', Medium: 'Regular' };
const mineStrikeFloor = { Giant: 22, Colossal: 30 };
const crystalValue = (value, maximum = maximumCrystalValue) => Math.min(maximum, Math.round(value));

const family = (id, label, color, glow, baseHealth, baseGold, crystals, respawnMs, radius, slots, size, shape,
  material = 'quartz', tier = ordinaryTier[size] || size) => {
  const [healthScale, goldScale, minimumStrikes] = crystalBalance[tier];
  return Object.freeze({ id, label, color, glow, maxHealth: crystalValue(baseHealth * healthScale),
    gold: crystalValue(baseGold * goldScale, 1_000_000), crystals, respawnMs, radius, slots, size, shape, material, tier, minimumStrikes,
    baseHealth, baseGold });
};

const advancedFamilies = [
  family('rainbow-crystal', 'Rainbow Crystal', '#a168c2', '#ffe8a2', 17_000, 3900, 21, 13_800, 1.20, 4, 'Large', 'rainbow', 'rainbow'),
  family('chrome-crystal', 'Chrome Crystal', '#7797aa', '#f4fcfe', 23_000, 5600, 24, 14_400, 1.27, 5, 'Giant', 'chrome', 'chrome'),
  family('titanium-crystal', 'Titanium Crystal', '#476e7b', '#b2fff1', 41_000, 9600, 30, 15_400, 1.28, 5, 'Giant', 'titanium', 'titanium', 'Titanium'),
  family('galaxy-crystal', 'Galaxy Crystal', '#514b9e', '#eac7fd', 47_000, 10_000, 34, 16_600, 1.35, 5, 'Giant', 'galaxy', 'galaxy', 'Galaxy'),
  family('chromatic-crystal', 'Chromatic Crystal', '#a34a97', '#c8f6ff', 24_500, 4800, 23, 14_200, 1.24, 5, 'Giant', 'chromatic', 'chromatic'),
  family('ancient-crystal', 'Ancient Crystal', '#8c583e', '#ffd69c', 23_500, 4500, 22, 14_900, 1.26, 5, 'Giant', 'ancient', 'ancient'),
  family('mechanical-energy-crystal', 'Mechanical Energy Crystal', '#246c70', '#b6fbff', 11_500, 1900, 14, 13_300, 1.22, 5, 'Giant', 'mechanical', 'mechanical'),
  family('colossal-exotic-crystal', 'Colossal Exotic Crystal', '#843e85', '#ffe4ff', 60_000, 16_000, 36, 18_000, 1.45, 6, 'Colossal', 'colossal', 'colossal', 'Exotic'),
  family('celestial-crystal', 'Celestial Crystal', '#6c79aa', '#fff1c7', 39_000, 8900, 31, 16_500, 1.34, 5, 'Giant', 'celestial', 'celestial'),
  family('infinity-crystal', 'Infinity Crystal', '#56639d', '#f4e0ff', 102_000, 21_500, 40, 18_700, 1.56, 6, 'Colossal', 'infinity', 'infinity', 'Infinity')
];

const extraRealmFamilies = {
  'cybernetic-empire': 'mechanical-energy-crystal',
  'ancient-titan-sanctuary': 'ancient-crystal',
  'galaxy-universe': 'celestial-crystal'
};

const realmFamilies = {
  'luminous-grove': [
    family('spore-beryl', 'Spore Beryl', '#337d75', '#f1ffc1', 3850, 590, 10, 11600, 1.07, 4, 'Large', 'spore'),
    family('lantern-fluorite', 'Lantern Fluorite', '#7c6175', '#ffe2b0', 8250, 1210, 14, 13700, 1.25, 5, 'Giant', 'spore')
  ],
  'cloudstep-village': [
    family('vane-calcite', 'Vane Calcite', '#7a78a3', '#ffe9be', 3950, 575, 10, 11600, 1.07, 4, 'Large', 'vane'),
    family('cloudgear-vault', 'Cloudgear Vault', '#71608c', '#fbd696', 7900, 1200, 14, 13700, 1.25, 5, 'Giant', 'vane')
  ],
  'cybernetic-empire': [
    family('dynamo-silicate', 'Dynamo Silicate', '#21938b', '#aefff4', 4800, 710, 9, 11300, 1.10, 4, 'Large', 'needle'),
    family('reactor-core', 'Reactor Core', '#3b7e93', '#adf4ff', 9200, 1470, 13, 14100, 1.32, 5, 'Giant', 'pinnacle')
  ],
  'chromatic-paradise': [
    family('opal-band', 'Opal Band', '#b35db9', '#f5bfff', 7500, 1150, 12, 12300, 1.14, 4, 'Large', 'petals'),
    family('refraction-spire', 'Refraction Spire', '#617ab9', '#d7c1ff', 15400, 2530, 17, 15200, 1.36, 5, 'Giant', 'pinnacle')
  ],
  'galaxy-universe': [
    family('lunar-glass', 'Lunar Glass', '#4f57b7', '#b5d2ff', 14400, 2290, 16, 13300, 1.20, 4, 'Large', 'needle', 'galaxy', 'Large'),
    family('nebula-heart', 'Nebula Heart', '#7545a8', '#f0c0ff', 28700, 4860, 22, 16200, 1.45, 5, 'Giant', 'petals', 'galaxy', 'Galaxy')
  ],
  'elemental-kingdom': [
    family('current-opal', 'Current Opal', '#408675', '#b4ffe1', 5200, 780, 9, 11500, 1.10, 4, 'Large', 'growth'),
    family('confluence-prism', 'Confluence Prism', '#a87a68', '#ffdbad', 10800, 1670, 14, 14300, 1.30, 5, 'Giant', 'petals')
  ],
  'ancient-titan-sanctuary': [
    family('fossil-amber', 'Fossil Amber', '#ad7339', '#ffe49e', 13800, 2110, 15, 13100, 1.20, 4, 'Large', 'growth'),
    family('elder-calcite', 'Elder Calcite', '#927d6a', '#fff1b7', 26000, 4380, 21, 16000, 1.40, 5, 'Giant', 'pinnacle')
  ],
  'chrome-kingdom': [
    family('silver-quartz', 'Silver Quartz', '#688dac', '#d8f5ff', 8800, 1330, 12, 12400, 1.12, 4, 'Large', 'needle', 'chrome'),
    family('mirror-column', 'Mirror Column', '#7babbf', '#e3faff', 17000, 2760, 18, 15000, 1.36, 5, 'Giant', 'pinnacle', 'chrome')
  ],
  'golden-empire': [
    family('sun-silver', 'Sun Silver', '#bb8428', '#fff292', 14500, 2360, 16, 13300, 1.18, 4, 'Large', 'petals'),
    family('aureate-crown', 'Aureate Crown', '#b47932', '#ffe5a0', 30300, 5110, 23, 16400, 1.45, 5, 'Giant', 'needle')
  ],
  'diamond-sanctuary': [
    family('blue-diamond', 'Blue Diamond', '#398fbe', '#a8f7ff', 23000, 3830, 21, 14800, 1.26, 4, 'Large', 'needle'),
    family('brilliant-vault', 'Brilliant Vault', '#629fbb', '#d3f7ff', 46600, 7850, 29, 17800, 1.52, 5, 'Giant', 'pinnacle')
  ],
  'titanium-universe': [
    family('titan-silicate', 'Titan Silicate', '#596c90', '#b1dcff', 42000, 7080, 27, 15500, 1.28, 5, 'Giant', 'needle', 'titanium', 'Titanium'),
    family('titan-core', 'Titan Core', '#63888e', '#bfffe8', 88000, 15100, 38, 18100, 1.61, 6, 'Colossal', 'pinnacle', 'titanium', 'Titanium')
  ]
};
const winterFamilies = [
  family('peppermint-shard', 'Peppermint Shard', '#c56985', '#ffcadb', 230, 38, 2, 8100, .80, 3, 'Small', 'needle'),
  family('winter-prism', 'Winter Prism', '#689fbb', '#cbfaff', 560, 91, 4, 10400, 1.10, 4, 'Medium', 'pinnacle')
];
const giantMineFamilies = [
  family('excavation-laminate', 'Laminate Vein', '#635081', '#ffd4b5', 23_500, 3580, 32, 19_800, 1.19, 5,
    'Giant', 'excavation-laminate', 'giant-mine-ore'),
  family('resonant-keystone', 'Resonant Keystone', '#554581', '#bdffdc', 42_000, 7400, 53, 33_200, 1.47, 6,
    'Colossal', 'resonant-keystone', 'giant-mine-ore', 'Titanium')
];
const giantDiscoveryFamily = family('giant-discovery-crystal', 'Giant Crystal', '#56439c', '#fff1b0', 880, 115,
  9, 14_500, 1.68, 6, 'Giant', 'giant-discovery', 'giant-relic');
const GIANT_DISCOVERY_TIER = 3;

export const CRYSTAL_FAMILIES = Object.freeze([
  family('sun-glass', 'Sunglass', '#edac71', '#fff1b5', 100, 15, 1, 5_800, .58, 2, 'Tiny'),
  family('moss-opal', 'Moss Opal', '#62b685', '#ccffd0', 190, 30, 2, 6_800, .83, 3, 'Small'),
  family('honey-spire', 'Honeyspire', '#c98852', '#ffd17d', 325, 52, 2, 8_000, .99, 3, 'Small'),
  family('ember-crown', 'Ember Crown', '#b4666b', '#ffbb86', 500, 72, 3, 9_600, 1.12, 4, 'Small'),
  family('star-quartz', 'Star Quartz', '#9774bd', '#e7ceff', 1100, 155, 4, 11_200, 1.24, 4, 'Medium'),
  family('tide-glass', 'Tideglass', '#147f8a', '#a9f2e3', 440, 63, 3, 8_800, .96, 3, 'Small'),
  family('pearl-stone', 'Pearlstone', '#a774aa', '#fff0c8', 960, 150, 5, 10_400, 1.15, 4, 'Medium'),
  family('rime-heart', 'Rime Heart', '#437cb3', '#c5f5ff', 1450, 235, 6, 11_800, 1.17, 4, 'Medium'),
  family('cinder-geode', 'Cinder Geode', '#73375b', '#ffae5b', 3200, 370, 8, 13_200, 1.29, 5, 'Giant'),
  family('petal-flint', 'Petal Flint', '#bd5c7e', '#ffd6b9', 240, 37, 2, 7100, .81, 3, 'Small', 'petals'),
  family('rose-halo', 'Rose Halo', '#9d598f', '#ffcbe5', 560, 85, 3, 9800, 1.13, 3, 'Medium', 'petals'),
  family('vine-beryl', 'Vine Beryl', '#3c8b62', '#c0eab1', 440, 68, 3, 8600, .90, 3, 'Small', 'growth'),
  family('canopy-jade', 'Canopy Jade', '#296b69', '#95eb9f', 940, 144, 5, 11_700, 1.15, 4, 'Medium', 'growth'),
  family('amber-thread', 'Amber Thread', '#bd723d', '#ffd472', 740, 113, 4, 9000, .99, 3, 'Medium', 'needle'),
  family('sunstone-vault', 'Sunstone Vault', '#a56549', '#ffe29a', 1550, 255, 6, 12_500, 1.25, 4, 'Large', 'needle'),
  family('hoarfrost', 'Hoarfrost', '#508fbe', '#c9f7ff', 1200, 198, 5, 11_200, 1.02, 3, 'Medium', 'pinnacle'),
  family('glacier-eye', 'Glacier Eye', '#5360ad', '#b4ecff', 2600, 440, 8, 13_600, 1.30, 5, 'Large', 'pinnacle'),
  ...Object.values(realmFamilies).flat(), ...winterFamilies, ...advancedFamilies, ...giantMineFamilies, giantDiscoveryFamily
]);

const overworldFamilies = [
  ['petal-flint', 'rose-halo'], ['vine-beryl', 'canopy-jade'],
  ['amber-thread', 'sunstone-vault'], ['hoarfrost', 'glacier-eye']
];
const overworldSiteOffsets = [[-5, 1, 0], [1, -8, 1], [-7, -6, 0], [8, 3, 1], [-8, 7, 0]];

const sitesByArea = {
  sunstep: [
    [2.1, 12.8, 'sun-glass'], [1.85, 8.9, 'sun-glass'], [-3.8, 14.5, 'sun-glass'],
    [7.4, 15.0, 'moss-opal'], [-6.1, 18.9, 'moss-opal'], [4.6, 20.3, 'sun-glass'],
    [-.1, 23.8, 'honey-spire']
  ],
  fernwild: [
    [17, -7, 'moss-opal'], [13.2, -6.6, 'moss-opal'], [19.8, -4.25, 'moss-opal'],
    [20.9, -10.8, 'honey-spire'], [17.2, -13.6, 'honey-spire'], [23.6, -6.9, 'honey-spire'],
    [12.65, -11.75, 'ember-crown']
  ],
  'ember-verge': [
    [-6.3, -19, 'ember-crown'], [0, -22.7, 'ember-crown'], [3.2, -20.7, 'honey-spire'],
    [-5.1, -24.9, 'star-quartz'], [.4, -16.5, 'honey-spire'], [-3, -15.5, 'honey-spire'],
    [3.6, -24, 'star-quartz']
  ],
  glasswater: [
    [39, 8.6, 'tide-glass'], [44.3, 14.9, 'pearl-stone'], [47, 8.6, 'tide-glass'],
    [40, 15.1, 'tide-glass'], [47.3, 15.6, 'pearl-stone'], [36.8, 13.8, 'tide-glass'],
    [49.1, 11.9, 'pearl-stone']
  ],
  frostpine: [
    [.2, -38.2, 'rime-heart'], [5.8, -38.6, 'star-quartz'], [0, -44.6, 'rime-heart'],
    [5.9, -46.7, 'rime-heart'], [-3.4, -42, 'star-quartz'], [-.8, -48, 'rime-heart'],
    [7.4, -48.4, 'rime-heart']
  ],
  cinderbloom: [
    [-38.7, 2.2, 'cinder-geode'], [-44.7, 8.1, 'cinder-geode'], [-47.8, 2.2, 'ember-crown'],
    [-41.5, 10.2, 'cinder-geode'], [-48, 9.2, 'cinder-geode'], [-36.8, 8.5, 'ember-crown'],
    [-50.6, 4.9, 'cinder-geode']
  ],
  ...Object.fromEntries(OVERWORLD_BIOMES.map(({ id, x, z }, index) => [id,
    overworldSiteOffsets.map(([dx, dz, tier]) => [x + dx, z + dz, overworldFamilies[index][tier]])])),
  ...Object.fromEntries(PERMANENT_BIOMES.map(({ id, x, z }) => [id,
    PERMANENT_CRYSTAL_OFFSETS.map(([dx, dz, tier], index) => [x + dx, z + dz,
      (tier === 1 && index === 5 && extraRealmFamilies[id]) || realmFamilies[id][tier].id])])),
  [ETERNAL_CRYSTAL_BIOME.id]: ETERNAL_CRYSTAL_SITES.map(({ x, z, family }) =>
    [ETERNAL_CRYSTAL_BIOME.x + x, ETERNAL_CRYSTAL_BIOME.z + z, family]),
  [RESEARCH_REALM.id]: [
    [-10.9, 1.6, 'ancient-crystal'], [10.4, 2.6, 'chromatic-crystal'],
    [-7.1, -10.2, 'celestial-crystal'], [8.4, -11.3, 'titanium-crystal']
  ].map(([x, z, family]) => [RESEARCH_REALM.x + x, RESEARCH_REALM.z + z, family]),
  [WINTER_BIOME.id]: WINTER_CRYSTAL_OFFSETS.map(([dx, dz, tier]) =>
    [WINTER_BIOME.x + dx, WINTER_BIOME.z + dz, winterFamilies[tier].id]),
  [GIANT_MINE_ID]: [[-7, 4, 0], [-9, -4, 1], [-.5, -5, 0], [7, -4, 1], [11, 1, 1], [7.5, 5.5, 0]]
    .map(([dx, dz, tier]) => [GIANT_CRYSTAL_MINE.x + dx, GIANT_CRYSTAL_MINE.z + dz, giantMineFamilies[tier].id])
};

export const CRYSTAL_SITES = Object.freeze(FARM_AREAS.flatMap(({ id: areaId }) =>
  (sitesByArea[areaId] || []).map(([x, z, familyId], index) => Object.freeze({ id: `${areaId}-${index + 1}`, areaId, x, z, familyId }))));

const siteById = new Map(CRYSTAL_SITES.map(site => [site.id, site]));
const areaById = new Map(FARM_AREAS.map(area => [area.id, area]));
const familyById = new Map(CRYSTAL_FAMILIES.map(spec => [spec.id, spec]));
const priorityIds = new Set(FARM_PRIORITIES.map(option => option.id));

const WORKSHOP_OBSTACLES = [[-14.08, 20.72, 1.46], [-16.93, 19.24, .28], [-11.07, 19.24, .28], [-11.80, 21.25, .70]];
const CAVE_OBSTACLES = [
  [-22, -19, .94], [-19.45, -20.4, .48],
  ...[-1, 1].flatMap(side => [-3.88, -2.28, -.68, .92, 2.52, 4.06].map(z =>
    [-22 + side * (z > 2.4 ? 3.38 : 3.85), -19 + z, .91])),
  ...[-3.1, -1.55, 0, 1.55, 3.1].map(x => [-22 + x, -23.88, .89])
];
const cloudstepVillage = PERMANENT_BIOMES.find(region => region.id === 'cloudstep-village');

export const FARM_OBSTACLES = Object.freeze([
  [-12.2, -6, 2.4], [-3.08, -2.75, .82], [3.08, -2.75, .82],
  [7.06, 13.51, .34], [10.41, 12.52, .34], [8.8, 12.99, .63],
  [51.2, 5.2, .82], [51.2, 9.6, .82], [3.2, -52, 1.75], [-49, -3.1, 2.15],
  ...EXPEDITION_BIOMES.flatMap(area => {
    const { entry, egg } = area;
    const angle = Math.atan2(area.z - entry.z, area.x - entry.x);
    return [[egg.x, egg.z, .8], ...[-1, 1].map(side =>
      [entry.x - Math.sin(angle) * side * 2.1, entry.z + Math.cos(angle) * side * 2.1, .52])];
  }),
  ...OVERWORLD_BIOMES.map(({ egg }) => [egg.x, egg.z, .85]),
  ...PERMANENT_BIOMES.flatMap(({ x, z, egg, entry }) => [
    [egg.x, egg.z, .83], [entry.x - 1.63, entry.z, .46], [entry.x + 1.63, entry.z, .46],
    ...PERMANENT_OBSTACLE_OFFSETS.map(([dx, dz, radius]) => [x + dx, z + dz, radius])
  ]),
  ...WINTER_OBSTACLES.map(([dx, dz, radius]) => [WINTER_BIOME.x + dx, WINTER_BIOME.z + dz, radius]),
  ...CLOUDSTEP_COTTAGES.map(({ x, z, radius }) => [cloudstepVillage.x + x, cloudstepVillage.z + z, radius]),
  ...Object.values(SPECIAL_RESEARCH_SITES).map(({ x, z }) => [x, z, .64]),
  [GIANT_MINE_STATION.x, GIANT_MINE_STATION.z, 1.26],
  ...[...GIANT_MINE_FIXTURES.cliffs, ...GIANT_MINE_FIXTURES.lamps, GIANT_MINE_FIXTURES.cart]
    .map(([x, z, radius]) => [GIANT_CRYSTAL_MINE.x + x, GIANT_CRYSTAL_MINE.z + z, radius]),
  ...WORKSHOP_OBSTACLES, ...CAVE_OBSTACLES, ...ETERNAL_CRYSTAL_OBSTACLES, ...BLACKSMITH_OBSTACLES, ...RESEARCH_SCENERY_COLLIDERS
].map(([x, z, radius]) => Object.freeze({ x, z, radius })));

const WORLD_SPAN = WORLD_EXTENT;
const FOLLOW_RADIUS = 6.7;
const MAX_TICK_SECONDS = .25;
const GRID_SIDE = 2 * WORLD_SPAN + 1;
const GRID_SIZE = GRID_SIDE ** 2;
// Grid offsets carry the reverse link index so a cached edge can serve both directions.
const GRID_NEIGHBORS = [[1, 0, 2], [0, 1, 3], [-1, 0, 0], [0, -1, 1], [1, 1, 6], [-1, 1, 7], [-1, -1, 4], [1, -1, 5]];
const ROUTES_PER_TICK = 4;
const ROUTE_CACHE_SIZE = 96;
const ANGLE_STEP = Math.PI / 6;
const DEFAULT_ATTACK_RANGE = .65;
const RESPAWN_RECHECK_MS = 500;
const GIANT_PULSE_INTERVAL = 4;
const GIANT_PULSE_LIMIT = .8;
const defaultStats = () => ({ damage: 10, attackRate: 1.2, moveSpeed: 6.4, attackRange: DEFAULT_ATTACK_RANGE });
const gap = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const bounded = ({ x, z }) => isExpeditionLand(x, z);
const rounded = value => Math.round(value * 100) / 100;

export function crystalAtId(id) {
  return siteById.get(id);
}

export function isGiantCrystalSite(site) {
  const reference = siteById.get(site?.id);
  if (!reference || site.areaId !== reference.areaId || site.x !== reference.x || site.z !== reference.z ||
      areaById.get(site.areaId).level < 3) return false;
  const clearance = giantDiscoveryFamily.radius + .56;
  return bounded(site) &&
    Array.from({ length: 8 }, (_, index) => index * Math.PI / 4).every(angle =>
      bounded({ x: site.x + Math.cos(angle) * clearance, z: site.z + Math.sin(angle) * clearance })) &&
    FARM_OBSTACLES.every(obstacle => gap(site, obstacle) > obstacle.radius + clearance) &&
    CRYSTAL_SITES.every(neighbor => neighbor === reference ||
      gap(site, neighbor) >= giantDiscoveryFamily.radius + familyById.get(neighbor.familyId).radius + .24);
}

export function farmingAreaAt(position) {
  if (!position || !bounded(position)) return null;
  return FARM_AREAS.find(area => gap(position, area) <= area.radius) ?? null;
}

export function canFarmArea(progress, areaId) {
  const area = areaById.get(areaId);
  if (!area || !progress) return false;
  const minimumXp = 12 * area.level * (area.level - 1);
  return (progress.xp || 0) >= minimumXp && (progress.rebirths || 0) >= area.rebirths;
}

export function farmSettings(progress) {
  const farm = progress?.farming;
  return {
    area: canFarmArea(progress, farm?.area) ? farm.area : null,
    enabled: farm?.enabled !== false,
    policy: priorityIds.has(farm?.policy) ? farm.policy : 'balanced',
    preferSpecial: farm?.preferSpecial === true
  };
}

function gridPoint(index) {
  return { x: index % GRID_SIDE - WORLD_SPAN, z: Math.floor(index / GRID_SIDE) - WORLD_SPAN };
}

function segmentOnLand(from, to, dx, dz, lengthSquared) {
  const intervals = [];
  for (const land of EXPEDITION_LAND) {
    const x = from.x - land.x;
    const z = from.z - land.z;
    const radiusSquared = land.radius ** 2;
    if (x ** 2 + z ** 2 <= radiusSquared && (to.x - land.x) ** 2 + (to.z - land.z) ** 2 <= radiusSquared) return true;
    if (!lengthSquared) continue;
    const center = -(x * dx + z * dz) / lengthSquared;
    const distanceSquared = (x + dx * center) ** 2 + (z + dz * center) ** 2;
    if (distanceSquared > radiusSquared) continue;
    const reach = Math.sqrt((radiusSquared - distanceSquared) / lengthSquared);
    if (center + reach >= 0 && center - reach <= 1) intervals.push([center - reach, center + reach]);
  }

  // Each interval is a section of the route inside one land circle. Gaps are water.
  intervals.sort(([left], [right]) => left - right);
  let covered = 0;
  for (const [start, end] of intervals) {
    if (start > covered + 1e-8) return false;
    covered = Math.max(covered, end);
    if (covered >= 1 - 1e-8) return true;
  }
  return false;
}

function navigator(obstacles) {
  const grids = new Map();

  function segmentOpen(from, to, margin) {
    if (!bounded(to)) return false;
    const dx = to.x - from.x;
    const dz = to.z - from.z;
    const lengthSquared = dx * dx + dz * dz;
    if (!segmentOnLand(from, to, dx, dz, lengthSquared)) return false;
    return obstacles.every(block => {
      const bx = block.x - from.x;
      const bz = block.z - from.z;
      const distance = (bx * dx + bz * dz) / (lengthSquared || 1);
      const ratio = Math.max(0, Math.min(1, distance));
      return (bx - dx * ratio) ** 2 + (bz - dz * ratio) ** 2 >= (block.radius + margin) ** 2;
    });
  }

  function grid(margin) {
    if (!grids.has(margin)) {
      const open = new Uint8Array(GRID_SIZE);
      for (const land of EXPEDITION_LAND) {
        for (let z = Math.max(-WORLD_SPAN, Math.ceil(land.z - land.radius)); z <= Math.min(WORLD_SPAN, land.z + land.radius); z++) {
          const span = Math.sqrt(land.radius ** 2 - (z - land.z) ** 2);
          for (let x = Math.max(-WORLD_SPAN, Math.ceil(land.x - span)); x <= Math.min(WORLD_SPAN, land.x + span); x++) {
            open[(z + WORLD_SPAN) * GRID_SIDE + x + WORLD_SPAN] = Number(obstacles.every(block =>
              (block.x - x) ** 2 + (block.z - z) ** 2 >= (block.radius + margin) ** 2));
          }
        }
      }
      grids.set(margin, { open, links: new Int16Array(GRID_SIZE).fill(-1), paths: new Map(),
        source: new Int32Array(GRID_SIZE), queue: new Int32Array(GRID_SIZE) });
    }
    return grids.get(margin);
  }

  function closestCell(point, margin, connect) {
    const { open } = grid(margin);
    let result = -1;
    let nearest = Infinity;
    for (let z = Math.max(-WORLD_SPAN, Math.round(point.z) - 2); z <= Math.min(WORLD_SPAN, Math.round(point.z) + 2); z++) {
      for (let x = Math.max(-WORLD_SPAN, Math.round(point.x) - 2); x <= Math.min(WORLD_SPAN, Math.round(point.x) + 2); x++) {
        const index = (z + WORLD_SPAN) * GRID_SIDE + x + WORLD_SPAN;
        if (!open[index]) continue;
        const cell = { x, z };
        const distance = gap(point, cell);
        if (distance >= nearest || connect && !segmentOpen(point, cell, margin)) continue;
        nearest = distance;
        result = index;
      }
    }
    return result;
  }

  function freePoint(point, margin) {
    if (segmentOpen(point, point, margin)) return point;
    const cell = closestCell(point, margin, false);
    return cell >= 0 ? gridPoint(cell) : null;
  }

  function gridLinks(grid, index, margin) {
    if (grid.links[index] >= 0) return grid.links[index];
    const point = gridPoint(index);
    let links = 0;
    for (let bit = 0; bit < GRID_NEIGHBORS.length; bit++) {
      const [dx, dz, opposite] = GRID_NEIGHBORS[bit];
      const next = { x: point.x + dx, z: point.z + dz };
      const destination = index + dx + dz * GRID_SIDE;
      if (Math.max(Math.abs(next.x), Math.abs(next.z)) > WORLD_SPAN || !grid.open[destination]) continue;
      const reverse = grid.links[destination];
      if (reverse >= 0 ? reverse & (1 << opposite) : segmentOpen(point, next, margin)) links |= 1 << bit;
    }
    return grid.links[index] = links;
  }

  function gridRoute(start, finish, margin) {
    const map = grid(margin);
    const routeId = start * GRID_SIZE + finish;
    if (map.paths.has(routeId)) return map.paths.get(routeId);
    const { source, queue } = map;
    source.fill(-1);
    let head = 0;
    let tail = 1;
    source[start] = start;
    queue[0] = start;
    while (head < tail && source[finish] < 0) {
      const index = queue[head++];
      const links = gridLinks(map, index, margin);
      for (let bit = 0; bit < GRID_NEIGHBORS.length; bit++) {
        if (!(links & (1 << bit))) continue;
        const [dx, dz] = GRID_NEIGHBORS[bit];
        const key = index + dx + dz * GRID_SIDE;
        if (source[key] >= 0) continue;
        source[key] = index;
        queue[tail++] = key;
      }
    }
    let route = null;
    if (source[finish] >= 0) {
      route = [gridPoint(finish)];
      for (let index = finish; index !== start; index = source[index]) route.push(gridPoint(source[index]));
      route.reverse();
    }
    if (map.paths.size >= ROUTE_CACHE_SIZE) map.paths.delete(map.paths.keys().next().value);
    map.paths.set(routeId, route);
    return route;
  }

  function route(from, to, margin) {
    const start = closestCell(from, margin, true);
    const finish = closestCell(to, margin, true);
    if (start < 0 || finish < 0) return null;
    const cells = gridRoute(start, finish, margin);
    if (!cells) return null;
    const path = [...cells, to];
    const waypoints = [];
    let last = from;
    for (let index = 0; index < path.length;) {
      let furthest = path.length - 1;
      while (furthest > index && !segmentOpen(last, path[furthest], margin)) furthest--;
      last = path[furthest];
      waypoints.push(last);
      index = furthest + 1;
    }
    return waypoints;
  }

  return { segmentOpen, freePoint, route };
}

function newCrystal(site) {
  const spec = familyById.get(site.familyId);
  return { site, spec, health: spec.maxHealth, maxHealth: spec.maxHealth, gold: spec.gold,
    crystals: spec.crystals, slots: spec.slots, readyAt: 0,
    specialTier: spec.material === 'colossal' ? 2 : 0, contributions: new Map(),
    luck: 0, specialUnlocked: false, chromaticLuck: 0, researchLuck: {} };
}

export function crystalRespawnOdds(rank = 0, exoticUnlocked = false, chromaticRank = 0, researchLuck = {}) {
  const luck = Number.isFinite(rank) ? Math.min(5, Math.max(0, Math.floor(rank))) : 0;
  const spectrum = Number.isFinite(chromaticRank) ? Math.min(5, Math.max(0, Math.floor(chromaticRank))) : 0;
  const gleam = (25 + luck * 11) / 1000;
  const bonus = Number.isFinite(researchLuck.exotic) ? Math.max(0, Math.min(.05, researchLuck.exotic)) : 0;
  const exotic = exoticUnlocked ? (6 + luck * 2 + spectrum * 8) / 1000 + bonus : 0;
  return { standard: 1 - gleam - exotic, gleam, exotic };
}

export function canSpawnExotic(progress) {
  return progress.rebirths > 0 || progress.xp >= 144;
}

function nextCrystal(crystal, roll) {
  const { gleam, exotic } = crystalRespawnOdds(crystal.luck, crystal.specialUnlocked, crystal.chromaticLuck, crystal.researchLuck);
  const original = familyById.get(crystal.site.familyId);
  if (original.material === 'colossal' || roll < exotic) return { spec: original, specialTier: 2 };
  if (roll < exotic + gleam) return { spec: original, specialTier: 1 };
  if (crystal.researchLuck.metallic && roll < exotic + gleam + crystal.researchLuck.metallic &&
      areaById.get(crystal.site.areaId).level >= 5 && ['quartz', 'chromatic'].includes(original.material)) {
    return { spec: familyById.get('chrome-crystal'), specialTier: 1 };
  }
  return { spec: original, specialTier: 0 };
}

function readyCrystal(crystal, { spec, specialTier, giantDiscovery = null, metallicRich = false }) {
  // Rare rolls are measured against the original base, so an Exotic roll
  // cannot multiply the late-field balance twice.
  const original = familyById.get(crystal.site.familyId);
  const health = giantDiscovery ? Math.max(spec.maxHealth, original.maxHealth * 2.7) :
    spec.material === 'colossal' ? spec.maxHealth : specialTier === 2 ? Math.max(spec.maxHealth * 1.35, spec.baseHealth * 5) :
    spec.maxHealth * (specialTier === 1 ? 1.65 : 1);
  const gold = giantDiscovery ? Math.max(spec.gold, original.gold * 2.35) :
    spec.material === 'colossal' ? spec.gold : specialTier === 2 ? Math.max(spec.gold * 1.8, spec.baseGold * 8) :
    spec.gold * (specialTier === 1 ? 2.35 : 1);
  crystal.spec = spec;
  crystal.specialTier = specialTier;
  crystal.health = crystal.maxHealth = crystalValue(health);
  crystal.gold = crystalValue(gold, 1_000_000);
  crystal.crystals = giantDiscovery ? Math.max(spec.crystals, original.crystals * 2) :
    spec.crystals + (spec.material === 'colossal' ? 0 : [0, 1, 3][specialTier]);
  crystal.slots = spec.slots + Number(specialTier > 0 && spec.material !== 'colossal' && !giantDiscovery);
  crystal.giantDiscovery = giantDiscovery;
  crystal.giantStage = giantDiscovery ? 1 : null;
  crystal.metallicRich = metallicRich;
  crystal.miningStrikes = 0;
  crystal.readyAt = 0;
  crystal.next = null;
}

function attackRadius(pet, crystal) {
  return crystal.spec.radius + Math.max(pet.margin + .29, pet.combat.attackRange ?? DEFAULT_ATTACK_RANGE);
}

function travelSeconds(pet, crystal) {
  let distance = Math.max(0, gap(pet, crystal.site) - attackRadius(pet, crystal));
  const path = pet.crystal === crystal && pet.goal === pet.attackGoal && pet.waypoints;
  if (path?.length) {
    distance = gap(pet, path[0]);
    for (let index = 1; index < path.length; index++) distance += gap(path[index - 1], path[index]);
  }
  return distance / Math.max(.1, pet.combat.moveSpeed);
}

function strikeDamage(pet, crystal) {
  const { size, material } = crystal.spec;
  const traits = pet.combat;
  let materialDamage = 0;
  if (crystal.specialTier > 0 || size === 'Giant' || size === 'Colossal') materialDamage += traits.crystalForce || 0;
  if (crystal.health <= crystal.maxHealth * .4) materialDamage += traits.fractureForce || 0;
  if (material === 'chrome' || material === 'titanium' || material === 'mechanical') materialDamage += traits.alloyForce || 0;
  return Math.max(1, Math.floor(traits.damage * (1 + materialDamage) *
    crystalStrikeMultiplier(pet.context.owner.progress, crystal.spec) * (pet.context.mining?.damage || 1)));
}

function strikeLimit(crystal) {
  const { spec, specialTier } = crystal;
  const formationFloor = crystal.giantDiscovery ? Math.max(8, spec.minimumStrikes) : spec.minimumStrikes + specialTier;
  const mineFloor = crystal.site.areaId === GIANT_MINE_ID ? mineStrikeFloor[spec.size] || mineStrikeFloor.Giant : 0;
  return Math.ceil(crystal.maxHealth / Math.max(formationFloor, crystal.slots + 1, mineFloor));
}

const attackInterval = pet => 1000 / Math.max(.05, pet.combat.attackRate * (pet.context.mining?.rate || 1));
const attackWindup = pet => Math.min(180, attackInterval(pet) / 5);
const pulseFraction = pet => pet.isGiant && Number.isFinite(pet.combat.giantPulse)
  ? Math.min(GIANT_PULSE_LIMIT, Math.max(0, pet.combat.giantPulse)) : 0;
const pulseDamage = (pet, baseDamage) => Math.floor(baseDamage * pulseFraction(pet));

function miningDamageRate(pet, crystal, limit) {
  const base = strikeDamage(pet, crystal);
  const strike = Math.min(base, limit);
  const extraPulse = Math.min(limit - strike, pulseDamage(pet, base));
  return (strike + extraPulse / GIANT_PULSE_INTERVAL) * 1000 / attackInterval(pet);
}

function firstStrikeAt(pet, crystal, now, deadlines) {
  const aimed = pet.crystal === crystal && pet.aimedCrystal === crystal;
  const travel = aimed ? 0 : travelSeconds(pet, crystal) * 1000 + attackWindup(pet);
  return Math.max(now + travel, deadlines.get(pet.runtimeId) || 0);
}

function soonCovered(crystal, pet, group, now, deadlines) {
  const deadline = firstStrikeAt(pet, crystal, now, deadlines);
  const limit = strikeLimit(crystal);
  let reserved = 0;
  for (const other of group) {
    if (other === pet) continue;
    const first = firstStrikeAt(other, crystal, now, deadlines);
    // Let an established attacker finish if a new arrival would save less than half a strike.
    const reserveUntil = other.aimedCrystal === crystal && pet.crystal !== crystal
      ? deadline + attackInterval(pet) / 2 : deadline;
    if (first > reserveUntil || first === reserveUntil && other.runtimeId >= pet.runtimeId) continue;
    const hits = 1 + Math.floor((reserveUntil - first) / attackInterval(other));
    const damage = strikeDamage(other, crystal);
    const strike = Math.min(limit, damage);
    const extraPulse = Math.min(limit - strike, pulseDamage(other, damage));
    reserved += hits * strike + Math.floor((hits + (other.pulseCharge || 0)) / GIANT_PULSE_INTERVAL) * extraPulse;
    if (reserved >= crystal.health) return true;
  }
  return false;
}

function targetMetric(policy, pet, crystal, occupants) {
  const distance = gap(pet, crystal.site);
  if (policy === 'nearest') return distance;
  if (policy === 'value') return -crystal.gold;
  if (policy === 'low-health') return crystal.health;
  if (policy === 'strongest') return -crystal.maxHealth;
  if (policy === 'special') return -crystal.specialTier * 100 + distance;
  const limit = strikeLimit(crystal);
  const team = occupants.reduce((dps, other) => dps + miningDamageRate(other, crystal, limit),
    miningDamageRate(pet, crystal, limit));
  const clearSeconds = crystal.health / Math.max(1, team);
  return travelSeconds(pet, crystal) + occupants.length * 1.45 + Math.log1p(clearSeconds) * .85;
}

export function createFarmingWorld({
  stats = defaultStats, random = Math.random, obstacles = FARM_OBSTACLES,
  metallicRandom = Math.random,
  giantRandom = Math.random, giantSpeciesRandom = Math.random, giantId = () => globalThis.crypto.randomUUID(),
  giantProbability = upgrades => giantCrystalChance(upgrades).probability
} = {}) {
  const crystals = new Map(CRYSTAL_SITES.map(site => [site.id, newCrystal(site)]));
  const crystalsByArea = new Map(FARM_AREAS.map(area => [area.id, CRYSTAL_SITES.filter(site => site.areaId === area.id)
    .map(site => crystals.get(site.id))]));
  const giantSites = new Set(CRYSTAL_SITES.filter(isGiantCrystalSite));
  const pets = new Map();
  const attackReadyAt = new Map();
  const nav = navigator(obstacles);
  let nextEvent = 1;
  let lastTick;
  let targeted = new Map();
  let routeBudget = 0;

  function emit(events, type, crystal, detail = {}) {
    events.push({ id: nextEvent++, type, crystalId: crystal.site.id, areaId: crystal.site.areaId,
      familyId: crystal.spec.id, x: crystal.site.x, z: crystal.site.z, specialTier: crystal.specialTier,
      ...(crystal.metallicRich ? { metallicRich: true } : {}), ...detail });
  }

  function movePet(pet, goal, dt, now) {
    if (!goal) return false;
    const distance = gap(pet, goal);
    if (distance < .08) return true;
    if (goal !== pet.goal) {
      pet.goal = goal;
      pet.waypoints = null;
      pet.retryAt = 0;
    }
    if (!dt) return false;
    if (!pet.waypoints && now >= pet.retryAt) {
      if (nav.segmentOpen(pet, goal, pet.margin)) pet.waypoints = [goal];
      else {
        if (!routeBudget) return false;
        routeBudget--;
        pet.waypoints = nav.route(pet, goal, pet.margin);
        if (!pet.waypoints && pet.crystal && goal === pet.attackGoal) {
          const id = pet.crystal.site.id;
          let blocked = pet.blockedGoals.get(id);
          if (!blocked || blocked.until <= now) blocked = { until: now + 2300, angles: new Set() };
          blocked.angles.add(pet.attackGoal.angle);
          pet.blockedGoals.set(id, blocked);
          pet.crystal = null;
          pet.aimedCrystal = null;
        }
      }
      pet.retryAt = now + 900;
    }
    if (!pet.waypoints) return false;
    let allowance = Math.max(.1, pet.combat.moveSpeed) * dt;
    while (allowance > 0 && pet.waypoints.length) {
      const next = pet.waypoints[0];
      const dx = next.x - pet.x;
      const dz = next.z - pet.z;
      const distance = Math.hypot(dx, dz);
      if (distance > .001) {
        const ratio = Math.min(1, allowance / distance);
        pet.x += dx * ratio;
        pet.z += dz * ratio;
        pet.heading = Math.atan2(dx, dz);
      }
      if (distance > allowance) break;
      allowance -= distance;
      pet.waypoints.shift();
    }
    return gap(pet, goal) < .08;
  }

  function assignTarget(pet, crystal, occupied, now) {
    const { site } = crystal;
    const angle = Math.atan2(pet.z - site.z, pet.x - site.x);
    const radius = attackRadius(pet, crystal);
    const blocked = pet.blockedGoals.get(site.id);
    if (blocked?.until <= now) pet.blockedGoals.delete(site.id);
    let goal;
    for (let attempt = 0; attempt < 12; attempt++) {
      const offset = Math.ceil(attempt / 2) * (attempt % 2 ? 1 : -1) * ANGLE_STEP;
      const bearing = angle + offset;
      const slot = ((Math.round(bearing / ANGLE_STEP) % 12) + 12) % 12;
      if (blocked?.until > now && blocked.angles.has(slot)) continue;
      const candidate = { x: site.x + Math.cos(bearing) * radius, z: site.z + Math.sin(bearing) * radius, angle: slot };
      if (!nav.segmentOpen(candidate, candidate, pet.margin) || !nav.segmentOpen(candidate, site, 0)) continue;
      if (occupied.some(other => gap(other.attackGoal, candidate) < other.margin + pet.margin + .18)) continue;
      goal ||= candidate;
      if (nav.segmentOpen(pet, candidate, pet.margin)) {
        goal = candidate;
        break;
      }
    }
    if (!goal) return false;
    pet.crystal = crystal;
    pet.attackGoal = goal;
    occupied.push(pet);
    return true;
  }

  function eligible(crystal, context) {
    return crystal.health > 0 && (context.fixed || gap(crystal.site, context.owner.position) <= FOLLOW_RADIUS);
  }

  function roster(players) {
    const owners = new Map();
    const present = new Set();
    for (const owner of players) {
      if (typeof owner?.id !== 'string' || !bounded(owner.position || {}) || owners.has(owner.id)) continue;
      owners.set(owner.id, owner);
      const settings = farmSettings(owner.progress);
      const fixed = areaById.get(settings.area);
      const area = fixed || farmingAreaAt(owner.position);
      if (!area || !canFarmArea(owner.progress, area.id) || !settings.enabled && !fixed) continue;
      const { equipped, inventory } = owner.progress;
      const equippedIds = new Set(equipped);
      const context = { owner, settings, fixed, area,
        mining: area.id === GIANT_MINE_ID ? giantMiningModifiers(owner.progress) : null };
      const ownerLand = landGroup(owner.position);
      const fieldLand = fixed ? landGroup(fixed) : ownerLand;
      const key = `${area.id}/${Boolean(fixed)}/${settings.enabled}/${settings.policy}/${settings.preferSpecial}`;
      for (const spec of inventory) {
        if (!equippedIds.has(spec.id)) continue;
        const id = `${owner.id}/${spec.id}`;
        present.add(id);
        const { material, size } = petForm(spec.variant);
        const margin = material === 'titanium' || size === 'giant' ? .76 : .30;
        let pet = pets.get(id);
        if (!pet || landGroup(pet) !== fieldLand) {
          const spawn = nav.freePoint(fieldLand === ownerLand ? owner.position : fixed, margin);
          if (!spawn) continue;
          pet = { x: spawn.x, z: spawn.z, heading: owner.position.heading || 0, id: spec.id, ownerId: owner.id,
            runtimeId: id, state: 'wait', retryAt: 0, blockedGoals: new Map() };
          pets.set(id, pet);
        }
        const combat = stats(spec, owner.progress);
        if (pet.key !== key || pet.margin !== margin || pet.combat?.attackRange !== combat.attackRange) {
          pet.crystal = null;
          pet.aimedCrystal = null;
        }
        pet.key = key;
        pet.margin = margin;
        pet.spec = spec;
        pet.context = context;
        pet.combat = combat;
        pet.isGiant = size === 'giant';
        if (!pulseFraction(pet)) pet.pulseCharge = 0;
      }
    }
    for (const id of pets.keys()) if (!present.has(id)) pets.delete(id);
    for (const crystal of crystals.values()) {
      for (const ownerId of crystal.contributions.keys()) if (!owners.has(ownerId)) crystal.contributions.delete(ownerId);
    }
    return owners;
  }

  function chooseTargets(now) {
    const occupied = new Map();
    const covered = (crystal, pet, group) => soonCovered(crystal, pet, group, now, attackReadyAt);
    for (const pet of pets.values()) {
      const crystal = pet.crystal;
      if (!crystal) continue;
      const group = occupied.get(crystal.site.id) || [];
      if (!pet.context.settings.enabled || !eligible(crystal, pet.context) || group.length >= crystal.slots) {
        pet.crystal = null;
        pet.aimedCrystal = null;
        continue;
      }
      group.push(pet);
      occupied.set(crystal.site.id, group);
    }
    for (const pet of pets.values()) {
      const { settings, area } = pet.context;
      if (!settings.enabled) continue;
      const prior = pet.crystal;
      const overbooked = prior && pet.state !== 'attack' && covered(prior, pet, occupied.get(prior.site.id));
      const giantFirst = settings.policy === 'giant';
      const hunt = settings.preferSpecial || settings.policy === 'special' || giantFirst;
      if (prior && !overbooked && !hunt) continue;
      const options = [];
      for (const crystal of crystalsByArea.get(area.id)) {
        if (!eligible(crystal, pet.context) || crystal === prior ||
            prior && !overbooked && crystal.specialTier <= prior.specialTier) continue;
        const group = occupied.get(crystal.site.id) || [];
        if (group.length >= crystal.slots) continue;
        const overkill = Number(covered(crystal, pet, group));
        if (overbooked && overkill) continue;
        options.push({ crystal, group, overkill, giantPriority: Number(giantFirst && Boolean(crystal.giantDiscovery)),
          specialTier: settings.preferSpecial ? crystal.specialTier : 0,
          score: targetMetric(settings.policy, pet, crystal, group) });
      }
      options.sort((left, right) => right.giantPriority - left.giantPriority || left.overkill - right.overkill || right.specialTier - left.specialTier ||
        left.score - right.score || left.crystal.site.id.localeCompare(right.crystal.site.id));
      for (const { crystal, group } of options) {
        if (!assignTarget(pet, crystal, group, now)) continue;
        if (prior) occupied.set(prior.site.id, occupied.get(prior.site.id).filter(member => member !== pet));
        occupied.set(crystal.site.id, group);
        break;
      }
    }
    return occupied;
  }

  function damageCrystal(pet, crystal, now, scheduledAt, owners, award, events) {
    const strike = strikeDamage(pet, crystal);
    const pulse = pulseFraction(pet) && (pet.pulseCharge || 0) + 1 === GIANT_PULSE_INTERVAL ? pulseDamage(pet, strike) : 0;
    const damage = Math.min(crystal.health, strike + pulse, strikeLimit(crystal));
    const interval = attackInterval(pet);
    attackReadyAt.set(pet.runtimeId, Math.max(scheduledAt, now - Math.min(MAX_TICK_SECONDS * 1000, interval * .4)) + interval);
    const contribution = crystal.contributions.get(pet.ownerId) || { total: 0, strikes: 0, pets: new Map() };
    const priorPetDamage = contribution.pets.get(pet.id) || 0;
    let applied = damage;
    let ownerId;
    let rewardedGold = 0;
    let giantReward;
    if (damage === crystal.health) {
      const totals = Array.from(crystal.contributions, ([id, other]) => [id, other.total])
        .filter(([id]) => id !== pet.ownerId && owners.has(id));
      totals.push([pet.ownerId, contribution.total + damage]);
      totals.sort(([first, firstScore], [second, secondScore]) => secondScore - firstScore || first.localeCompare(second));
      ownerId = totals[0][0];
      const winningPets = new Map((ownerId === pet.ownerId ? contribution : crystal.contributions.get(ownerId)).pets);
      if (ownerId === pet.ownerId) winningPets.set(pet.id, priorPetDamage + damage);
      const [winningPet] = [...winningPets].sort(([first, firstScore], [second, secondScore]) =>
        secondScore - firstScore || first.localeCompare(second));
      const { progress } = owners.get(ownerId);
      rewardedGold = crystalValue(crystal.gold * crystalRewardMultiplier(progress, crystal.spec, crystal.specialTier), 1_000_000);
      const reward = { crystalId: crystal.site.id, areaId: crystal.site.areaId, x: crystal.site.x, z: crystal.site.z,
        gold: rewardedGold, crystals: crystal.crystals, specialTier: crystal.specialTier, now };
      reward.petId = winningPet[0];
      if (crystal.metallicRich) reward.metallicRich = true;
      if (crystal.site.areaId === GIANT_MINE_ID) reward.miningStrikes = ownerId === pet.ownerId ?
        contribution.strikes + 1 : crystal.contributions.get(ownerId).strikes;
      if (crystal.giantDiscovery) {
        const eligible = eligibleGiantSpecies(progress);
        if (eligible.length) {
          const { id, speciesRoll } = crystal.giantDiscovery;
          giantReward = { id, speciesId: eligible[Math.floor(speciesRoll * eligible.length)] };
          reward.giantDiscovery = giantReward;
        }
      }
      try {
        if (award(ownerId, reward) === false) applied = damage - 1;
      } catch {
        applied = damage - 1;
      }
    }
    if (!applied) return;
    crystal.health -= applied;
    contribution.total += applied;
    contribution.strikes++;
    crystal.miningStrikes = (crystal.miningStrikes || 0) + 1;
    contribution.pets.set(pet.id, priorPetDamage + applied);
    crystal.contributions.set(pet.ownerId, contribution);
    if (pulseFraction(pet)) pet.pulseCharge = ((pet.pulseCharge || 0) + 1) % GIANT_PULSE_INTERVAL;
    emit(events, 'damage', crystal, { damage: applied, ownerId: pet.ownerId, petId: pet.id,
      ...(crystal.site.areaId === GIANT_MINE_ID ? { excavation: true, miningStrikes: crystal.miningStrikes } : {}),
      ...(pulse && applied > strike ? { ability: 'giant-pulse' } : {}) });
    if (crystal.giantDiscovery) {
      const stage = 5 - Math.ceil(4 * crystal.health / crystal.maxHealth);
      if (stage > crystal.giantStage) {
        crystal.giantStage = stage;
        emit(events, 'giant-stage', crystal, { giantStage: stage });
      }
    }
    if (crystal.health > 0) return;
    const { progress } = owners.get(ownerId);
    crystal.luck = Math.max(0, Math.min(5, progress.upgrades?.specialCrystalLuck || 0));
    crystal.chromaticLuck = crystal.site.areaId === 'chromatic-paradise' ? progress.upgrades?.chromaticCrystalLuck || 0 : 0;
    crystal.specialUnlocked = canSpawnExotic(progress);
    crystal.researchLuck = crystalResearchLuck(progress);
    const discoveryBoost = crystal.site.areaId === GIANT_MINE_ID ? giantMiningModifiers(progress).discovery : 1;
    crystal.giantChance = giantSites.has(crystal.site) ? Math.min(1, giantProbability(progress.upgrades) * discoveryBoost) : 0;
    const metalTier = metallicDepositTier(crystal.site);
    crystal.metallicChance = metalTier && (progress.xp || 0) >= 12 * metalTier.level * (metalTier.level - 1) &&
      (progress.rebirths || 0) >= metalTier.rebirths ? metallicCrystalChance(progress) : 0;
    crystal.readyAt = now + Math.round(crystal.spec.respawnMs * crystalRespawnMultiplier(progress));
    crystal.contributions.clear();
    emit(events, 'break', crystal, { ownerId, attackerId: pet.ownerId, petId: pet.id, gold: rewardedGold,
      ...(giantReward ? { giantDiscovery: giantReward } : {}) });
  }

  function advance(players, now, award = () => false) {
    if (!Number.isFinite(now) || lastTick !== undefined && now < lastTick) return [];
    const dt = lastTick === undefined ? 0 : Math.min(MAX_TICK_SECONDS, (now - lastTick) / 1000);
    lastTick = now;
    routeBudget = ROUTES_PER_TICK;
    const tickStart = now - dt * 1000;
    for (const [id, deadline] of attackReadyAt) if (deadline < tickStart) attackReadyAt.delete(id);
    const owners = roster(players);
    const activePlayers = [...owners.values()];
    const events = [];
    for (const crystal of crystals.values()) {
      if (!crystal.readyAt || crystal.readyAt > now) continue;
      const { site } = crystal;
      let next = crystal.next;
      if (!next) {
        next = nextCrystal(crystal, random());
        if (next.spec.id !== site.familyId && !nav.segmentOpen(site, site, next.spec.radius * .55)) {
          next = { spec: familyById.get(site.familyId), specialTier: 1 };
        }
        crystal.next = next;
      }
      const { spec } = next;
      if (!nav.segmentOpen(site, site, spec.radius * .55) ||
          activePlayers.some(owner => gap(owner.position, site) < spec.radius + .42)) {
        crystal.readyAt = now + RESPAWN_RECHECK_MS;
        continue;
      }
      if (crystal.giantChance > 0 && crystal.giantChance <= 1 &&
          nav.segmentOpen(site, site, giantDiscoveryFamily.radius + .32) &&
          !activePlayers.some(owner => gap(owner.position, site) < giantDiscoveryFamily.radius + .42) &&
          !crystalsByArea.get(site.areaId).some(other => other !== crystal && other.health > 0 &&
            gap(site, other.site) < other.spec.radius + giantDiscoveryFamily.radius + .24)) {
        const roll = giantRandom();
        if (roll >= 0 && roll < crystal.giantChance) {
          const speciesRoll = giantSpeciesRandom();
          if (speciesRoll >= 0 && speciesRoll < 1) next = { spec: giantDiscoveryFamily, specialTier: GIANT_DISCOVERY_TIER,
            giantDiscovery: Object.freeze({ id: giantId(), speciesRoll }) };
        }
      }
      if (crystal.metallicChance > 0 && !next.giantDiscovery) {
        const roll = metallicRandom();
        if (roll >= 0 && roll < crystal.metallicChance) next = { ...next, metallicRich: true };
      }
      readyCrystal(crystal, next);
      emit(events, 'respawn', crystal);
      if (crystal.giantDiscovery) emit(events, 'giant-discovery', crystal, { giantStage: 1 });
    }
    targeted = chooseTargets(now);
    const resting = new Map();
    for (const pet of pets.values()) {
      const crystal = pet.crystal;
      if (!crystal || !crystal.health) {
        pet.crystal = null;
        pet.aimedCrystal = null;
        pet.state = 'wait';
        const { fixed, owner } = pet.context;
        if (fixed) {
          const index = resting.get(pet.ownerId) || 0;
          resting.set(pet.ownerId, index + 1);
          if (!pet.rest || pet.rest.area !== fixed.id || pet.rest.index !== index) {
            const angle = index * Math.PI * .764;
            const span = pet.margin * 1.9 + 1.32;
            pet.rest = { area: fixed.id, index, goal: nav.freePoint({ x: fixed.x + Math.cos(angle) * span,
              z: fixed.z + Math.sin(angle) * span }, pet.margin) };
          }
          movePet(pet, pet.rest.goal, dt, now);
        } else {
          // Following is rendered separately. Start the next trip from the current party.
          const follow = nav.freePoint(owner.position, pet.margin);
          if (follow) { pet.x = follow.x; pet.z = follow.z; }
          pet.goal = null;
        }
        continue;
      }
      pet.state = 'travel';
      if (!movePet(pet, pet.attackGoal, dt, now)) continue;
      if (gap(pet, crystal.site) > attackRadius(pet, crystal) + .08 || !nav.segmentOpen(pet, crystal.site, 0)) {
        pet.crystal = null;
        pet.aimedCrystal = null;
        continue;
      }
      pet.heading = Math.atan2(crystal.site.x - pet.x, crystal.site.z - pet.z);
      pet.state = 'attack';
      if (pet.aimedCrystal !== crystal) {
        pet.aimedCrystal = crystal;
        const windup = attackWindup(pet);
        attackReadyAt.set(pet.runtimeId, Math.max(now + windup, attackReadyAt.get(pet.runtimeId) || 0));
        continue;
      }
      const scheduledAt = attackReadyAt.get(pet.runtimeId) ?? now;
      // Preserve fractional cadence between ticks. Time spent away cannot stack attacks.
      if (scheduledAt <= now) damageCrystal(pet, crystal, now, scheduledAt, owners, award, events);
    }
    return events;
  }

  function snapshot() {
    return {
      crystals: Array.from(crystals.values(), crystal => ({ ...crystal.site, familyId: crystal.spec.id, health: crystal.health,
        maxHealth: crystal.maxHealth, readyAt: crystal.readyAt, targeted: crystal.health ? (targeted.get(crystal.site.id)?.length || 0) : 0,
        specialTier: crystal.specialTier,
        ...(crystal.metallicRich ? { metallicRich: true } : {}),
        ...(crystal.giantDiscovery ? { giantCrystal: true, giantStage: crystal.giantStage } : {}),
        ...(crystal.site.areaId === GIANT_MINE_ID ? { miningStrikes: crystal.miningStrikes || 0,
          miningEquipmentTier: Math.max(0, ...(targeted.get(crystal.site.id) || [])
            .map(pet => pet.context.mining?.equipmentTier || 0)) } : {}) })),
      pets: Array.from(pets.values()).filter(pet => pet.crystal || pet.context.fixed).map(pet => ({
        ownerId: pet.ownerId, id: pet.id, speciesId: pet.spec.speciesId, variant: pet.spec.variant,
        ...(pet.spec.metallicId && { metallicId: pet.spec.metallicId }),
        gear: gearForPet(pet.context.owner.progress, pet.spec).map(item => item.id),
        x: rounded(pet.x), z: rounded(pet.z), heading: rounded(pet.heading), state: pet.state,
        targetId: pet.crystal?.health > 0 ? pet.crystal.site.id : null
      }))
    };
  }

  return { advance, snapshot };
}
