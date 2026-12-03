const centerX = 68;
const centerZ = 68;
const radius = 26;
const point = (x, z) => Object.freeze({ x: centerX + x, z: centerZ + z });

export const WINTER_BIOME = Object.freeze({ id: 'winter-wonderland', label: 'Winter Wonderland',
  theme: 'winter', x: centerX, z: centerZ, radius, level: 1, rebirths: 0, seasonMonth: 12,
  description: 'Restore the Winter Crystal and explore lantern-lit gingerbread homes, peppermint caverns, and the palace.',
  arrival: Object.freeze({ ...point(0, 17), heading: Math.PI }), entry: point(0, 21) });

export const WINTER_LIGHT = Object.freeze({ sky: '#6685bb', horizon: '#e1d6ec', fog: '#c6d5eb',
  ambient: '#d7e5ff', sunlight: '#ffead4' });

export const WINTER_LANDMARKS = Object.freeze({
  village: Object.freeze({ label: 'Gingerbread Village', x: 0, z: 10 }),
  forest: Object.freeze({ label: 'Candy Cane Forest', x: -13.1, z: 11.6 }),
  caverns: Object.freeze({ label: 'Peppermint Crystal Caverns', x: -14.6, z: -4.5 }),
  reindeer: Object.freeze({ label: 'Frozen Reindeer Sanctuary', x: 13, z: 9.5 }),
  factory: Object.freeze({ label: 'Nutcracker Mechanical Factory', x: 15.2, z: -5.3 }),
  palace: Object.freeze({ label: 'Snowflake Palace', x: 7.8, z: -15.3 }),
  castle: Object.freeze({ label: 'Giant Gingerbread Castle', x: -8.7, z: -14.5 })
});

function site(label, landmark, x, z, greeting) {
  return Object.freeze({ label, landmark, ...point(x, z), radius: 2.8, areaId: WINTER_BIOME.id, greeting });
}

export const WINTER_QUEST_SITES = Object.freeze({
  'winter-caretaker': site('Talk to Tansy, village caretaker', 'Gingerbread Village', 0, 11.4,
    'Tansy checks the lanterns. The sanctuary is just east of the village.'),
  'winter-keeper': site('Talk to Rowan, reindeer keeper', 'Frozen Reindeer Sanctuary', 11.5, 9.2,
    'A reindeer stirs under the shelter. Rowan keeps the last lantern warm.'),
  'winter-crystal': site('Restore the Winter Crystal', 'Winter Crystal plaza', 0, -2.2,
    'The Winter Crystal is cold. The villagers may know how to restore its glow.')
});

export const WINTER_HOMES = Object.freeze([
  Object.freeze({ name: 'Spicewood Cottage', x: -4.8, z: 7.9, halfWidth: 2.05, halfDepth: 1.86, door: .82,
    color: '#ad6445', roofColor: '#785147' }),
  Object.freeze({ name: 'Starlight Bakery', x: 4.8, z: 7.9, halfWidth: 2.05, halfDepth: 1.86, door: .82,
    color: '#a65b51', roofColor: '#975257' })
]);

export const WINTER_PINE_POSITIONS = Object.freeze([
  [19.8, .2], [17.4, 7.4], [18, 14], [11.2, 17], [-8.5, 19.3], [-20, 1.5], [-17, -12.2], [16.2, -11.8],
  [2.8, -20], [-3.8, -22], [10.6, -18.5], [-1.9, 22.4]
].map(Object.freeze));

export const WINTER_CANE_POSITIONS = Object.freeze([
  [-14.8, 13], [-15.8, 8.5], [-12.1, 7.4], [-17.2, 5.9], [-14.5, 16.0]
].map(Object.freeze));

// Crystals occupy open clearings, including two beside the walk-through cavern.
export const WINTER_CRYSTAL_OFFSETS = Object.freeze([
  [-4.5, 1.7, 0], [-8.4, 1, 0], [-12.0, -1.5, 1], [-12.0, -6, 0],
  [-2, -9.8, 1], [7.8, -7.3, 0], [13.6, 2.7, 0], [-9.8, 14.4, 0]
].map(Object.freeze));

function homeWalls(home) {
  const { x, z, halfWidth: w, halfDepth: d, door } = home;
  const front = [door + .25, w - .23];
  return [
    ...[-w + .16, w - .16].flatMap(dx => [-1.52, -.91, -.30, .30, .91, 1.52].map(dz => [x + dx, z + dz, .34, 2.48])),
    ...[-1.77, -1.18, -.59, 0, .59, 1.18, 1.77].map(dx => [x + dx, z - d + .1, .34, 2.48]),
    ...[-1, 1].flatMap(side => front.map(dx => [x + side * dx, z + d - .13, .34, 2.48])),
    [x - 1.27, z - .85, .46, .8], [x + 1.38, z - 1.21, .39, .92]
  ];
}

// Local bounding circles are shared by player and companion pathing.
export const WINTER_OBSTACLES = Object.freeze([
  ...WINTER_HOMES.flatMap(homeWalls),
  [-8.7, -15.0, 3.0, 7.0], [7.8, -15.3, 2.75, 6.6], [15.4, -5.5, 2.3, 4.8],
  [-18.4, -4.5, 2.0, 6.4], [-15.3, -7.2, .75, 2.5], [-15.6, -1.8, .7, 2.5],
  [0, -2.2, .58, 1.85],
  ...WINTER_CANE_POSITIONS.map(([x, z]) => [x, z, .43, 4.8]),
  ...WINTER_PINE_POSITIONS.map(([x, z]) => [x, z, .47, 4.0])
].map(Object.freeze));

const smooth = (from, to, value) => {
  const t = Math.max(0, Math.min(1, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
};
const snowbanks = [[-19, -7, 5.5, 1.42], [-6, -19, 6, .87], [18, -13, 5, 1.26]];
const flatClearings = Object.values(WINTER_LANDMARKS);

export function winterHeight(x, z) {
  const edge = Math.hypot(x, z);
  if (edge >= radius + .5) return 0;
  // Keep thresholds, stairs and the pond rim level while shaping the outlying snowbanks.
  const base = .24;
  const bowl = Math.hypot((x - 7.9) / 4.1, (z - .45) / 3.8);
  if (bowl < 1) return .075 + (base - .075) * smooth(.70, 1, bowl);
  let rise = .13 * (1 + Math.sin(x * .40 - z * .37) * Math.cos(z * .39));
  for (const [dx, dz, spread, height] of snowbanks) {
    rise += height * (1 - smooth(0, spread, Math.hypot(x - dx, z - dz)));
  }
  const levelPaths = 1 - Math.max(1 - smooth(1.8, 3.8, Math.abs(x)),
    1 - smooth(2.7, 4.9, Math.abs(z - 8.4)), 1 - smooth(1.3, 2.6, Math.abs(z + 4.4)));
  let aroundScene = 1;
  for (const { x: dx, z: dz } of flatClearings) {
    aroundScene = Math.min(aroundScene, smooth(3.1, 4.8, Math.hypot(x - dx, z - dz)));
  }
  return (base + rise * levelPaths * aroundScene) * (1 - smooth(radius - 1.5, radius + .5, edge));
}
