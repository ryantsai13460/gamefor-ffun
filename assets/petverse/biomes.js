import { PERMANENT_BIOMES } from './special-biomes.js?v=20261203-2';
import { CRYSTAL_CHRONICLE, ETERNAL_CRYSTAL_BIOME } from './realm16.js?v=20261203-2';
import { RESEARCH_REALM } from './research-sites.js?v=20261203-3';
import { WINTER_BIOME } from './winter-biome.js?v=20261202-7';

export { PERMANENT_BIOMES };

export const WORLD_EXTENT = 168;
export const BIOME_BOUNDARY = 11.6;
export const EXPEDITION_STATION_RADIUS = 3.4;
export const MEADOW_ARRIVAL = Object.freeze({ x: 0, z: 11, heading: 0 });

const point = (x, z) => Object.freeze({ x, z });
const arrival = (x, z, heading) => Object.freeze({ x, z, heading });

export const EXPEDITION_BIOMES = Object.freeze([
  Object.freeze({ id: 'glasswater', label: 'Glasswater Coast', theme: 'coast', x: 43, z: 11, radius: 9, level: 3, rebirths: 0,
    eggId: 'glasswater-shell', entry: point(31, 11), egg: point(45, 5), arrival: arrival(38, 11, Math.PI / 2),
    description: 'Tidal pools, pearlstone outcrops, and five shoreline companions.' }),
  Object.freeze({ id: 'frostpine', label: 'Frostpine Reach', theme: 'frost', x: 3, z: -42, radius: 9, level: 5, rebirths: 1,
    eggId: 'frostpine-egg', entry: point(3, -30), egg: point(9, -43), arrival: arrival(3, -37, Math.PI),
    description: 'Snowy pines, frozen rime hearts, and quick alpine companions.' }),
  Object.freeze({ id: 'cinderbloom', label: 'Cinderbloom Basin', theme: 'cinder', x: -43, z: 5, radius: 9, level: 7, rebirths: 2,
    eggId: 'cinderbloom-egg', entry: point(-31, 5), egg: point(-44, -1), arrival: arrival(-38, 5, -Math.PI / 2),
    description: 'Basalt spires, glowing geodes, and the strongest expedition companions.' })
]);

function overworldBiome({ id, label, theme, x, z, level, rebirths = 0, eggId, description, survey }) {
  const [name, dx, dz, crystals] = survey;
  return Object.freeze({ id, label, theme, x, z, radius: 21.5, level, rebirths, eggId, description,
    achievementId: id + '-field-guide',
    survey: Object.freeze({ id: id + '-survey', areaId: id, label: name, x: x + dx, z: z + dz, crystals, radius: 3 }),
    entry: point(x, z + 16), egg: point(x + 5, z - 5), arrival: arrival(x, z + 13, Math.PI) });
}

export const OVERWORLD_BIOMES = Object.freeze([
  overworldBiome({ id: 'blossom-gardens', label: 'Blossom Gardens', theme: 'blossom', x: 0, z: 96,
    level: 2, eggId: 'blossom-canopy-egg',
    description: 'Follow the petal walks past the reflecting pool to the blossom canopy nursery.',
    survey: ['Petal Observatory', -5.1, -9.1, 2] }),
  overworldBiome({ id: 'emerald-jungle', label: 'Emerald Jungle', theme: 'jungle', x: 96, z: 0,
    level: 3, eggId: 'emerald-canopy-egg',
    description: 'Cross the forest floor beneath enormous roots and find the egg at the vine shrine.',
    survey: ['Rainkeeper Ruins', -9.8, -9.3, 3] }),
  overworldBiome({ id: 'amber-desert', label: 'Amber Desert', theme: 'desert', x: 0, z: -96,
    level: 4, eggId: 'amber-sunstone-egg',
    description: 'Explore wind-cut sandstone and the shaded ruins of a sunstone observatory.',
    survey: ['Sunstone Observatory', -.5, -9, 4] }),
  overworldBiome({ id: 'frostveil-mountains', label: 'Frostveil Mountains', theme: 'mountain', x: -96, z: 0,
    level: 5, rebirths: 1, eggId: 'frostveil-aurora-egg',
    description: 'Climb a snowy pass beneath the glacial wall to reach the aurora egg.',
    survey: ['Glacier Ridge Lookout', -7.6, -11.9, 5] })
]);

export const OVERWORLD_SURVEYS = Object.freeze(OVERWORLD_BIOMES.map(area => area.survey));
export const SEASONAL_BIOMES = Object.freeze([WINTER_BIOME]);
export const SPECIAL_BIOMES = Object.freeze([...PERMANENT_BIOMES, ETERNAL_CRYSTAL_BIOME, RESEARCH_REALM, ...SEASONAL_BIOMES]);
export const SPECIAL_SURVEYS = Object.freeze([...SPECIAL_BIOMES.map(area => area.survey).filter(Boolean), ...CRYSTAL_CHRONICLE]);
export const REGION_SURVEYS = Object.freeze([...OVERWORLD_SURVEYS, ...SPECIAL_SURVEYS]);
export const TRAVEL_BIOMES = Object.freeze([...EXPEDITION_BIOMES, ...OVERWORLD_BIOMES, ...SPECIAL_BIOMES]);
const byId = new Map(TRAVEL_BIOMES.map(biome => [biome.id, biome]));

export const EXPEDITION_LAND = Object.freeze([Object.freeze({ x: 0, z: 0, radius: 38.2 }),
  ...EXPEDITION_BIOMES.map(({ x, z }) => Object.freeze({ x, z, radius: 13 })),
  ...[...OVERWORLD_BIOMES, ...SPECIAL_BIOMES].map(({ x, z, id, radius }) => Object.freeze({ x, z, id, radius }))]);

export function biomeAt(position) {
  if (!Number.isFinite(position?.x) || !Number.isFinite(position.z)) return null;
  return TRAVEL_BIOMES.find(biome => Math.hypot(position.x - biome.x, position.z - biome.z) <=
    (biome.radius === 9 ? BIOME_BOUNDARY : biome.radius)) || null;
}

export function landGroup(position) {
  return EXPEDITION_LAND.find(land => Math.hypot(position.x - land.x, position.z - land.z) <= land.radius)?.id || 'meadow';
}

export function canEnterBiome(progress, id) {
  if (id === 'meadow') return true;
  const biome = byId.get(id);
  return Boolean(biome && (progress?.xp || 0) >= 12 * biome.level * (biome.level - 1) &&
    (progress?.rebirths || 0) >= biome.rebirths);
}

export function isExpeditionLand(x, z) {
  if (!Number.isFinite(x) || !Number.isFinite(z) || Math.abs(x) > WORLD_EXTENT || Math.abs(z) > WORLD_EXTENT) return false;
  return EXPEDITION_LAND.some(land => Math.hypot(x - land.x, z - land.z) <= land.radius);
}

export function mayEnterExpeditionBiome(progress, x, z, from) {
  if (!isExpeditionLand(x, z)) return false;
  if (from && landGroup(from) !== landGroup({ x, z })) return false;
  const biome = biomeAt({ x, z });
  if (!biome || canEnterBiome(progress, biome.id)) return true;
  // An existing position can leave a locked biome by moving outward.
  return biomeAt(from) === biome && Math.hypot(x - biome.x, z - biome.z) > Math.hypot(from.x - biome.x, from.z - biome.z);
}

export function expeditionDestination(progress, id) {
  if (id === 'meadow') return MEADOW_ARRIVAL;
  const biome = byId.get(id);
  return biome && canEnterBiome(progress, id) ? biome.arrival : null;
}

export function expeditionEggAt(position, id) {
  const egg = byId.get(id)?.egg;
  return Boolean(egg && Number.isFinite(position?.x) && Number.isFinite(position.z) &&
    Math.hypot(position.x - egg.x, position.z - egg.z) <= EXPEDITION_STATION_RADIUS);
}
