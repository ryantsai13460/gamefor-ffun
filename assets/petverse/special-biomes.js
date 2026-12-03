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
    'Reach a fortified relay where bands of luminous energy orbit a giant titanium core.', '#b6edff', 2.8)
]);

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
