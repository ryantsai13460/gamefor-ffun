const x = 117;
const z = 68;
const id = 'aetherwatch-outpost';
const relative = (dx, dz) => Object.freeze({ x: x + dx, z: z + dz });

export const RESEARCH_REALM = Object.freeze({
  id, theme: id, label: 'Aetherwatch Outpost', x, z, radius: 21, level: 10, rebirths: 3,
  eggId: 'giant-resonance-egg', egg: relative(6, -3), entry: relative(0, 17.6),
  arrival: Object.freeze({ ...relative(0, 14.2), heading: Math.PI }),
  fieldLabel: 'Skyglass Deposits', description: 'Cross the observatory terraces to the Giant nursery and trade with the Endgame Merchant.',
  accent: '#d1f9f9'
});
export const OUTPOST_OBSERVATORY = Object.freeze({ ...relative(0, -11.35), radius: .92, height: 3.2 });

export const RESEARCH_DISTRICTS = Object.freeze({
  market: Object.freeze({ label: 'Wayfarer Market', x: -22, z: 6.65, radius: 5.4, heading: 'Follow the main trail west.' }),
  grounds: Object.freeze({ label: 'Companion Training Grounds', x: 10.37, z: -.6, radius: 5.6, heading: 'Head northeast from the arrival point.' }),
  lab: Object.freeze({ label: 'Fusion Annex', x: -13.9, z: -.1, radius: 2.15, heading: 'Take the path north from the market trail.' }),
  collection: Object.freeze({ label: 'Collector’s Court', x: 10, z: 20.1, radius: 3.15, heading: 'Follow the creekside trail south past the rankings.' })
});

function npc(id, name, label, x, z, role, accent, district, heading = 0, areaId = 'meadow') {
  const covered = ['market', 'upgrade', 'endgame'].includes(role);
  return Object.freeze({ id, name, label, x, z, radius: 2.7, areaId, district, role, accent, heading, covered });
}

export const RESEARCH_NPCS = Object.freeze([
  npc('giant-pet-researcher', 'Dr. Lark', 'Giant Pet Researcher', 10.1, -4.8, 'research', '#cad7a4', 'grounds'),
  npc('metallic-specialist', 'Iona', 'Metallic Specialist', 12.5, 2.35, 'metals', '#a4d9d6', 'grounds', -.25),
  npc('traveling-merchant', 'Perrin', 'Traveling Merchant', -24.7, 4.0, 'market', '#e9ac79', 'market', .37),
  npc('daily-quest-master', 'Captain Sol', 'Daily Quest Master', -23.6, 10.3, 'quests', '#e9c984', 'market', -.64),
  npc('pet-fusion-scientist', 'Dr. Vale', 'Pet Fusion Scientist', -14, -.20, 'fusion', '#c2adf0', 'lab'),
  npc('upgrade-merchant', 'Bram', 'Upgrade Merchant', -18.7, 7.45, 'upgrade', '#b8d297', 'market', -.52),
  npc('endgame-merchant', 'Vega', 'Endgame Merchant', x - 6.5, z - 4.5, 'endgame', '#f6db9f', 'exchange', .15, id),
  npc('collection-master', 'Neri', 'Collection Master', 10.3, 20.0, 'collection', '#e6bd9a', 'collection', -.25)
]);

export const RARITY_SHOP_SITE = Object.freeze({
  id: 'shiny-upgrade-shop', name: 'Opal', label: 'Shiny Upgrade Shop', x: -6.6, z: 2.7,
  radius: 2.7, areaId: 'meadow', role: 'rarity', accent: '#f3d48c', heading: .15, covered: true
});

export const SUNSTEP_RESEARCH_SITES = Object.freeze([
  ...RESEARCH_NPCS.filter(site => site.areaId === 'meadow'), RARITY_SHOP_SITE
]);

export function researchStationObstacles(npc) {
  const yaw = npc.heading;
  const c = Math.cos(yaw), s = Math.sin(yaw);
  const barrier = (x, z, radius, height) => Object.freeze({
    x: npc.x + x * c + z * s, z: npc.z + z * c - x * s, radius, height
  });
  const rows = [-2, -1, 0, 1, 2].map(index => barrier(index * (npc.covered ? .54 : .49), npc.covered ? -1.33 : -1.48, .36, 1.2));
  const supports = npc.covered
    ? [-1.91, 1.91].flatMap(x => [-1.74, .42].map(z => barrier(x, z, .22, 2.45)))
    : [-1.42, 1.42].map(x => barrier(x, -1.88, .25, 2.25));
  return [...rows, ...supports];
}

export const RESEARCH_SCENERY_COLLIDERS = Object.freeze([
  ...[...RESEARCH_NPCS, RARITY_SHOP_SITE].flatMap(researchStationObstacles), OUTPOST_OBSERVATORY,
  Object.freeze({ ...RESEARCH_REALM.egg, radius: .83, height: 1.93 })
].map(({ x, z, radius, height }) => Object.freeze([x, z, radius, height])));

const hills = [[-13, -6, 6, 8, 1.58], [10, -11, 7, 5, 2.06], [10.8, 6.4, 5.9, 7, 1.25], [-3, -13, 5.5, 5.5, .87]];
const clearings = [[6, -3, 3.35], [-6.5, -4.5, 3.05], [0, 0, 4.6]];

function smooth(value, min, max) {
  const t = Math.max(0, Math.min(1, (value - min) / (max - min)));
  return t * t * (3 - 2 * t);
}

export function outpostHeight(x, z) {
  const slope = 1 - smooth(Math.hypot(x, z), 19.2, 21.5);
  if (!slope) return 0;
  const height = hills.reduce((sum, [cx, cz, width, depth, height]) =>
    sum + (1 - smooth(Math.hypot((x - cx) / width, (z - cz) / depth), 0, 1)) * height, 0);
  const blend = Math.min(...clearings.map(([cx, cz, radius]) => smooth(Math.hypot(x - cx, z - cz), radius, radius + 2.8)));
  return (.30 + blend * (height + .1 * Math.sin(x * .54 + Math.cos(z * .49)))) * slope;
}
