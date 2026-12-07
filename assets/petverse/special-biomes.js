import { CRYSTAL_RESEARCH_SITE } from './realm16.js?v=20261203-2';

const point = (x, z) => Object.freeze({ x, z });

function realm(id, label, x, z, level, rebirths, landmark, fieldLabel, description, accent, altitude) {
  return Object.freeze({
    id, label, theme: id, x, z, radius: 19.4, level, rebirths, description, fieldLabel, accent, altitude,
    eggId: id + '-egg',
    achievementId: id + '-field-guide',
    entry: point(x, z + 14.8),
    egg: point(x + 5, z - 5),
    arrival: Object.freeze({ x, z: z + 11.6, heading: Math.PI }),
    survey: Object.freeze({
      id: id + '-survey', areaId: id, label: landmark, x: x - 2.6, z: z - 6.5, radius: 3, crystals: level * 2
    })
  });
}

export const PERMANENT_BIOMES = Object.freeze([
  realm('cybernetic-empire', 'Cybernetic Empire', 0, 145, 6, 1, 'Clockwork Exchange', 'Dynamo Field',
    'Follow the current from the reactor canal to the Clockwork Exchange and its mechanical nursery.', '#75efd2', 1.5),
  realm('chromatic-paradise', 'Chromatic Paradise', 145, 0, 7, 2, 'Refraction Falls', 'Spectrum Field',
    'Survey the mineral terraces beneath Refraction Falls and search for rare rainbow formations.', '#ffd6ff', 3.3),
  realm('galaxy-universe', 'Galaxy Universe', 0, -145, 8, 2, 'Apogee Observatory', 'Starwell Field',
    'Cross a crater field to an observatory suspended beneath the rings of a nearby planet.', '#cbb7ff', 2.2),
  realm('elemental-kingdom', 'Elemental Kingdom', -145, 0, 6, 1, 'Four Currents', 'Confluence Field',
    'Discover the cooling fire, river stone, storm glass, and living roots that meet beneath Four Currents.', '#c0e9cf', 2.7),
  realm('ancient-titan-sanctuary', 'Ancient Titan Sanctuary', -68, -68, 8, 2, 'Elder Spine', 'Fossil Field',
    'Explore a weathered fossil arch and record the enormous ribs that shelter the old sanctuary.', '#f4cb91', 2.4),
  realm('chrome-kingdom', 'Chrome Kingdom', 145, 145, 7, 2, 'Mirror Citadel', 'Quicksilver Field',
    'A silver citadel rises over a mirror causeway mined for quicksilver and gleaming ore.', '#c4f6ff', 1.75),
  realm('golden-empire', 'Golden Empire', -145, 145, 8, 2, 'Gilded Aqueduct', 'Aureate Field',
    'Walk below sandstone arches and curtains of falling water fed by a golden ridge palace.', '#ffe0a2', 4.0),
  realm('diamond-sanctuary', 'Diamond Sanctuary', 145, -145, 9, 3, 'Prism Choir', 'Brilliant Field',
    'Follow a glacier trail to the tallest pillars of the Prism Choir and the brilliant quarry beyond.', '#baffff', 3.9),
  realm('titanium-universe', 'Titanium Universe', -145, -145, 10, 3, 'Titanium Sky Relay', 'Titan Core Field',
    'Reach a fortified relay where bands of luminous energy orbit a giant titanium core.', '#b6edff', 2.8),
  realm('luminous-grove', 'Luminous Grove', -68, 68, 4, 0, 'Mothlight Canopy', 'Lanterncap Veins',
    'Follow spore-lanterns beneath a living mushroom canopy to two shaded crystal clearings and the grove nursery.', '#d4f5bd', 2.2),
  realm('cloudstep-village', 'Cloudstep Village', 72, 117, 6, 1, 'The Waywind Belfry', 'Windglass Terraces',
    'Climb a terraced sky island past windcatcher sails and brass bells to the mountaintop nursery.', '#ffe1ad', 3.0)
]);

export const GIANT_CRYSTAL_MINE = Object.freeze({
  id: 'giant-crystal-mine', label: 'Giant Crystal Mine', theme: 'giant-crystal-mine',
  x: 68, z: -124, radius: 19.4, level: 12, rebirths: 2, altitude: 1.9, accent: '#e4b4ff',
  entry: point(68, -109.2), arrival: Object.freeze({ x: 68, z: -112.4, heading: Math.PI }),
  fieldLabel: 'Giant Crystal Veins',
  description: 'An excavated ridge with a survey control station and exposed formations. Bring mining companions to break the giant crystals.'
});

export const GIANT_MINE_STATION = Object.freeze({ id: 'giant-mine-control', type: 'giant-mine', areaId: GIANT_CRYSTAL_MINE.id,
  label: 'Giant Crystal Mine controls', x: 73.7, z: -115, radius: 2.8 });

export const CLOUDSTEP_COTTAGES = Object.freeze([
  [-12.05, 3.05, 1.1, .57], [11.82, -3.76, .93, -.51], [-7.9, -10.5, .83, .64]
].map(([x, z, scale, yaw]) => Object.freeze({ x, z, scale, yaw, radius: scale * 1.22 })));

// Mine props and farming share these footprints so both people and pets route around them.
export const GIANT_MINE_FIXTURES = Object.freeze({
  cliffs: Object.freeze([[-6.55, -12.65, 2.35], [-3.05, -14, 2.14], [0, -14.6, 2.18],
    [3.24, -13.8, 2.30], [6.45, -12.2, 2.22]].map(Object.freeze)),
  lamps: Object.freeze([[-3.6, -.9, .32], [4, 1.2, .32], [-2.32, -10.55, .33], [2.32, -10.55, .33]].map(Object.freeze)),
  cart: Object.freeze([-4.8, 8.6, 1.15])
});

const chrome = PERMANENT_BIOMES.find(region => region.id === 'chrome-kingdom');
export const METALLIC_FORGE_SITE = Object.freeze({ id: 'metallic-forge', type: 'metallic-forge', areaId: chrome.id,
  label: 'Metallic Forge', x: chrome.x + 6.4, z: chrome.z + 7.6, radius: 2.8 });

export const PERMANENT_CRYSTAL_OFFSETS = Object.freeze([
  Object.freeze([-4.5, 2.4, 0]), Object.freeze([5.5, 1.7, 1]), Object.freeze([10.2, 5, 0]),
  Object.freeze([-10.4, 5.7, 1]), Object.freeze([-8.25, -4.1, 0]), Object.freeze([9.6, -8.7, 1])
]);

export const PERMANENT_OBSTACLE_OFFSETS = Object.freeze([
  Object.freeze([-.7, -11.5, 3.45, 8]),
  Object.freeze([-12.6, -1, 1.05, 4]),
  Object.freeze([12.6, -1.5, 1.1, 4]),
  Object.freeze([-11.8, -9.5, 1.35, 5.2])
]);

const researchSites = [
  ['mechanical', 'Mechanical', 'cybernetic-empire', 'Mechanical Research Laboratory'],
  ['chromatic', 'Chromatic', 'chromatic-paradise', 'Chromatic Prism Laboratory'],
  ['galaxy', 'Galaxy', 'galaxy-universe', 'Galaxy Research Observatory']
].map(([family, group, areaId, label]) => {
  const region = PERMANENT_BIOMES.find(item => item.id === areaId);
  const id = 'research-' + family;
  return [id, Object.freeze({ id, type: 'research', group, areaId, label, x: region.x + 3.55, z: region.z + 8.85, radius: 2.85 })];
});

export const SPECIAL_RESEARCH_SITES = Object.freeze(Object.fromEntries([
  ...researchSites, [CRYSTAL_RESEARCH_SITE.id, CRYSTAL_RESEARCH_SITE]
]));
