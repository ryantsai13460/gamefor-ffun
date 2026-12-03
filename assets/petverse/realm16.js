const x = 75;
const z = -67;
const id = 'eternal-crystal-kingdom';
const radius = 26;

export const ETERNAL_CRYSTAL_BIOME = Object.freeze({
  id, x, z, radius, theme: id, label: 'Eternal Crystal Kingdom', level: 9, rebirths: 3,
  accent: '#c0fff5', fieldLabel: 'Crystal Kingdom Deposits',
  description: 'Follow the old survey route through seven districts and discover where the first crystal carried its light.',
  entry: Object.freeze({ x, z: z + 23 }),
  arrival: Object.freeze({ x, z: z + 20, heading: Math.PI })
});

export const CRYSTAL_DISTRICTS = Object.freeze([
  { id: 'chrome-forest', label: 'Chrome Crystal Forest', x: -11, z: 13, accent: '#c6fbf2',
    description: 'A silver-barked canopy hides seamstone deposits and the first trails into the kingdom.' },
  { id: 'diamond-valley', label: 'Diamond Waterfall Valley', x: 12, z: 13, accent: '#8cf1ff',
    description: 'Water pours between diamond cliffs into a deep turquoise basin.' },
  { id: 'titanium-mountains', label: 'Titanium Crystal Mountains', x: -16, z: 1, accent: '#bbd9ed',
    description: 'Blue mineral veins run through the tall, almost black ridges.' },
  { id: 'chromatic-caverns', label: 'Chromatic Caverns', x: 15, z: 0, accent: '#f4adfb',
    description: 'Walk through a stone mouth into a cavern lit by shards of colored glass.' },
  { id: 'galaxy-sanctuary', label: 'Galaxy Crystal Sanctuary', x: -11, z: -11, accent: '#c9afff',
    description: 'A ring of weathered standing stones charts the movement of the night sky.' },
  { id: 'colossal-palace', label: 'Colossal Crystal Palace', x: 11, z: -11, accent: '#ffdba2',
    description: 'Enter the old survey archive through the palace colonnade.' },
  { id: 'infinity-core', label: 'Infinity Crystal Core', x: 4, z: -17, accent: '#9affdf',
    description: 'The luminous rings around the first crystal still turn.' }
].map(Object.freeze));

export const ETERNAL_CRYSTAL_SITES = Object.freeze(CRYSTAL_DISTRICTS.map((district, index) => Object.freeze({
  x: district.id === 'colossal-palace' ? district.x + 3 : district.x,
  z: district.id === 'colossal-palace' ? district.z + 1.85 : district.z,
  family: ['chrome-crystal', 'rainbow-crystal', 'titanium-crystal', 'chromatic-crystal',
    'galaxy-crystal', 'colossal-exotic-crystal', 'infinity-crystal'][index]
})));

function chapter(id, label, dx, dz, crystals, story, requires) {
  return Object.freeze({ id, areaId: ETERNAL_CRYSTAL_BIOME.id, label, x: x + dx, z: z + dz,
    crystals, radius: 2.6, story, requires });
}

export const CRYSTAL_CHRONICLE = Object.freeze([
  chapter('crystal-chronicle-aster', 'Keeper Aster', 2.6, 17, 8,
    'Keeper Aster: Our lights came from a single seedstone. The first surveyors left their record inside the Colossal Crystal Palace. Follow the lamp trail and read it before you head to the core.'),
  chapter('crystal-chronicle-archive', 'The Survey Archive', 11, -15.6, 14,
    'Archive record: The seedstone grew while the ground vibrated with the tides. Its sound split into seven notes, and each note laid a different mineral seam. The miners built a ring around it so the deep note would never go silent.',
    'crystal-chronicle-aster'),
  chapter('crystal-chronicle-core', 'The Seedstone', -.2, -17.8, 24,
    'Your survey lens catches the deep note. Thin lines of light leave the seedstone and run toward each of the seven districts. Aster was right. The kingdom is one crystal, growing in seven different directions.',
    'crystal-chronicle-archive')
]);

export const CRYSTAL_RESEARCH_SITE = Object.freeze({
  id: 'research-crystals', type: 'research', group: 'Crystals', areaId: id,
  label: 'Crystal Research Bench', x: x + 5.7, z: z + 16.8, radius: 2.5
});

export const BLACKSMITH_SITE = Object.freeze({
  id: 'armory-blacksmith', type: 'armory', label: 'Talk to Blacksmith Rowan',
  x: -10, z: 11, radius: 2.35
});

export const BLACKSMITH_BUILDING = Object.freeze({
  x: BLACKSMITH_SITE.x, z: 12.5, width: 6.5, depth: 6.1, doorway: 1.8
});

const hills = [
  [-19, .7, 5.8, 7.3, 3.05],
  [-14, -5.3, 4.9, 4.5, 1.38],
  [18.6, 11, 6.2, 6.9, 2.41],
  [17.7, -3.4, 7, 6.6, 1.56],
  [-11.2, -14.2, 6.6, 7.5, .79],
  [1.8, -17.6, 7.3, 6.8, .81]
];

function smooth(value, min, max) {
  const t = Math.max(0, Math.min(1, (value - min) / (max - min)));
  return t * t * (3 - 2 * t);
}

export function crystalKingdomHeight(x, z) {
  const edge = radius + .5;
  const distance = Math.hypot(x, z);
  if (distance > edge) return 0;
  let height = .22 + .085 * (1 + Math.cos(.44 * x + z * .37) * Math.sin(z * .61));
  for (const [cx, cz, w, d, rise] of hills) {
    height += (1 - smooth(Math.hypot((x - cx) / w, (z - cz) / d), 0, 1)) * rise;
  }
  const palace = 1 - smooth(Math.max(Math.abs(x - CRYSTAL_PALACE.x) / 4.9, Math.abs(z - CRYSTAL_PALACE.z) / 4.7), .75, 1);
  const cave = 1 - smooth(Math.max(Math.abs(x - CRYSTAL_CAVERN.x) / 4.6, Math.abs(z - CRYSTAL_CAVERN.z) / 4.3), .75, 1);
  const pond = 1 - smooth(Math.hypot((x - 16.3) / 4.35, (z - 10.2) / 3.2), .60, 1.05);
  return ((height * (1 - palace - cave) + .48 * palace + .70 * cave) * (1 - .70 * pond)) *
    (1 - smooth(distance, edge - 1.35, edge));
}

export const CRYSTAL_PALACE = Object.freeze({ x: 11, z: -15.3, width: 6.9, depth: 5.55, doorway: 3.30 });
export const CRYSTAL_CAVERN = Object.freeze({ x: 16.3, z: -4.75, width: 6.7, depth: 5.9, doorway: 3.5 });

function walls({ x, z, width, depth, doorway }, height) {
  const barriers = [];
  const left = x - width / 2;
  const right = x + width / 2;
  const back = z - depth / 2;
  const front = z + depth / 2;
  for (let dz = back; dz < front + .15; dz += .48) {
    barriers.push([left, dz, .38, height], [right, dz, .38, height]);
  }
  for (let dx = left; dx <= right + .10; dx += .48) {
    barriers.push([dx, back, .38, height]);
    if (Math.abs(dx - x) >= doorway / 2 + .10) barriers.push([dx, front, .38, height]);
  }
  return barriers;
}

export const BLACKSMITH_OBSTACLES = Object.freeze([
  ...walls(BLACKSMITH_BUILDING, 3.3), [-7.91, 10.57, .53, 1.7], [-11.6, 10.17, .66, 2.32],
  [BLACKSMITH_SITE.x, BLACKSMITH_SITE.z, .35, 1.7]
].map(Object.freeze));

export const CRYSTAL_TREES = Object.freeze([
  [-13.5, 16.9], [-17.2, 14.3], [-17.8, 10.8], [-9.55, 17.4],
  [-15.6, 7.9], [-9.5, 9.5], [-7.3, 14.7], [-18.5, 6.5],
  [-19.5, 8.3], [-12.6, 6.3], [-11.1, 19.2]
].map(Object.freeze));

export const ETERNAL_CRYSTAL_OBSTACLES = Object.freeze([
  ...walls(CRYSTAL_PALACE, 4.15), ...walls(CRYSTAL_CAVERN, 4.15),
  ...CRYSTAL_TREES.map(([treeX, treeZ]) => [treeX, treeZ, .38, 4.8]),
  [16.55, 10.23, 2.4, .9], [19.18, 11.4, 1.6, 6.7], [18.7, 6.9, 1.1, 5.3],
  [-19.6, -1.3, 1.32, 7], [-20.78, 1.21, 1.25, 7.1],
  [-17.9, -3.16, 1, 5], [-21.7, .42, .85, 4.8],
  [-15.5, -12.5, .63, 3.4], [-13.95, -16, .63, 3],
  [-11, -17, .63, 3.4], [-8.2, -16, .63, 3], [-6.65, -13.3, .63, 3.5],
  [-.2, -19.2, 1.05, 4.25]
].map(([dx, dz, clearance, height]) => Object.freeze([x + dx, z + dz, clearance, height])));
