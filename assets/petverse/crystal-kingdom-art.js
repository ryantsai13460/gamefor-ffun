import * as THREE from './vendor/three/three.module.min.js';
import { CRYSTAL_CAVERN, CRYSTAL_CHRONICLE, CRYSTAL_DISTRICTS, CRYSTAL_PALACE, CRYSTAL_TREES,
  ETERNAL_CRYSTAL_OBSTACLES } from './realm16.js?v=20261203-2';

const TAU = 2 * Math.PI;
const ion = ['#b4f6f7', '#97dec8', '#d3c0ff', '#a0c8fa'];
const opal = ['#7be1e4', '#d4a6ee', '#e2b6a2', '#a8b4f4', '#a8e4b0'];

export const CRYSTAL_TRAILS = Object.freeze([
  [[0, 23], [.1, 20], [1.3, 14], [.9, 7], [-1, 1], [0, -7], [-.2, -16.8]],
  [[-11, 13], [-7.8, 11.6], [0, 10.2], [7.1, 10.1], [12, 13]],
  [[-16, 1], [-10.9, 3.7], [-.7, 4.8], [7.5, 3.8], [13.3, 1.4], [16.3, -.9]],
  [[-11, -11], [-6.2, -8.3], [0, -7], [6.2, -8.1], [10.1, -10], [11, -12.9]]
]);

function shardGeometry() {
  const vertices = [];
  const uv = [];
  const sides = 7;
  for (let index = 0; index < sides; index++) {
    const side = index / sides;
    const next = (index + 1) / sides;
    const point = (angle, y, radius) => [Math.cos(angle * TAU) * radius, y, Math.sin(angle * TAU) * radius];
    const lower = point(side, 0, .65);
    const lower2 = point(next, 0, .65);
    const shoulder = point(side, .73 + Math.sin(index * 1.3) * .075, 1);
    const shoulder2 = point(next, .73 + Math.sin((index + 1) % sides * 1.3) * .075, 1);
    vertices.push(...lower, ...shoulder, ...lower2, ...lower2, ...shoulder, ...shoulder2, ...shoulder, .18, 1, -.06, ...shoulder2);
    uv.push(side, 0, side, .72, next, 0, next, 0, side, .72, next, .72, side, .72, (side + next) / 2, 1, next, .72);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.computeVertexNormals();
  return geometry;
}

function flowMaterial(color, vertical = false) {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide, transparent: vertical, depthWrite: !vertical,
    uniforms: { time: { value: 0 }, tone: { value: new THREE.Color(color) }, cascade: { value: +vertical } },
    vertexShader: `
      varying vec2 water;
      void main() {
        water = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec2 water;
      uniform float time;
      uniform vec3 tone;
      uniform float cascade;
      void main() {
        float fall = .5 + .5*sin(60.0*water.x + 6.0*sin(2.4*water.y + water.x*10.0) + time*2.0);
        float band = .5 + .5*cos(48.0*(water.y + time*.78) + 3.0*sin(water.x*12.0));
        float ripple = .5 + .5*sin(85.0*length(water - vec2(.26, .55))*length(water - vec2(.26, .55)) - time*4.0);
        float foam = mix(pow(ripple, 5.0), fall*mix(.3, 1.0, pow(band, 2.5)), cascade);
        gl_FragColor = vec4(mix(tone*.45, vec3(.72, .98, 1.0), .18 + foam*.68), mix(1.0, .57 + foam*.37, cascade));
        #include <colorspace_fragment>
      }
    `
  });
}

function annotate(ctx, at, region) {
  const markers = new Map();
  const interactables = [];
  const { mesh, paint } = ctx.kit;
  const light = paint('#b7ffe5', .34, .23, 'polished');
  for (const chapter of CRYSTAL_CHRONICLE) {
    const pillar = at(chapter.x - region.x, chapter.z - region.z, chapter.label);
    let beacon;
    let sign;
    if (!chapter.requires) {
      mesh(pillar, 'soft', '#729ba4', 0, .80, 0, .29, .56, .24);
      mesh(pillar, 'soft', '#dfb998', 0, 1.51, .01, .24, .26, .22);
      mesh(pillar, 'soft', '#296770', 0, 1.73, -.037, .26, .15, .23);
      mesh(pillar, 'round', '#fbddaa', 0, 1.731, .12, .26, .031, .14);
      mesh(pillar, 'box', '#a1d2b7', .18, .98, .2, .19, .23, .056, [0, .31, .18]);
      for (const side of [-1, 1]) {
        mesh(pillar, 'soft', '#566d7f', side * .14, .29, .01, .111, .23, .13);
        mesh(pillar, 'soft', '#2e4d57', side * .14, .12, .095, .123, .12, .18);
        mesh(pillar, 'soft', '#9ccacc', side * .30, .89, .031, .088, .219, .085, [0, 0, side * .12]);
        mesh(pillar, 'round', '#394a58', side * .087, 1.53, .217, .028, .029, .014);
      }
      beacon = mesh(pillar, 'gem', light, 0, 2.12, 0, .104, .18, .105);
      sign = ctx.label(pillar, chapter.label, '#c4fff2', 2.64, 'Talk to the expedition keeper');
    } else {
      mesh(pillar, 'beam', '#485569', 0, .14, 0, .62, .27, .64);
      mesh(pillar, 'box', '#788793', 0, .48, 0, .36, .58, .37);
      mesh(pillar, 'box', '#b3c3c8', 0, .80, -.026, .59, .12, .49, [.32, 0, 0]);
      beacon = mesh(pillar, 'gem', light, 0, 1.00, 0, .14, .24, .15);
      sign = ctx.label(pillar, chapter.label, '#c4fff2', 1.77, 'Crystal chronicle');
    }
    markers.set(chapter.id, { sign, beacon });
    interactables.push({ ...chapter, type: 'survey', label: chapter.requires ? 'Read ' + chapter.label : 'Talk to Keeper Aster',
      group: pillar });
  }
  return { interactables, markers };
}

export function createCrystalKingdom(ctx) {
  const { region, kit, label, batch, floor, at, animated } = ctx;
  const { mesh, paint, steel } = kit;
  const geometry = shardGeometry();
  const silver = steel('#8dabb8', true, true);
  const hardStone = paint('#444a65');
  const tessera = paint('#91b7c4', .02, .22, 'polished');
  const sun = paint('#ffe5aa', .28, .16, 'polished');

  function crystal(parent, color, x, y, z, height, width, tilt = 0, spin = 0, finish = 'enamel') {
    const material = finish === 'chrome' ? steel(color, true, true) : paint(color, .16, .37, 'polished');
    const part = new THREE.Mesh(geometry, material);
    part.position.set(x, y, z);
    part.scale.set(width, height, width);
    part.rotation.set(.10 * Math.sin(spin), spin, tilt);
    part.receiveShadow = true;
    parent.add(part);
    return part;
  }

  function ledge(parent, x, y, z, w, h, d, color = hardStone, rotation) {
    const meshPart = mesh(parent, 'box', color, x, y, z, w, h, d, rotation);
    meshPart.receiveShadow = true;
    return meshPart;
  }

  // Chrome forest. Polished veins branch beneath the luminous canopy.
  const forest = at(0, 0, 'Chrome Crystal Forest');
  forest.position.y = 0;
  for (const [index, [x, z]] of CRYSTAL_TREES.entries()) {
    const y = floor(x, z);
    const h = 2.05 + index % 4 * .41;
    const angle = index * 2.39996;
    mesh(forest, 'beam', silver, x, y + h * .5, z, .23, h, .235, [0, angle, .086]);
    for (let branch = 0; branch < 4; branch++) {
      const spin = angle + branch * 1.65;
      const dx = Math.sin(spin);
      const dz = Math.cos(spin);
      mesh(forest, 'beam', silver, x + dx * .42, y + h * .83, z + dz * .42, .073, 1.10, .079,
        [Math.cos(spin) * .66, spin * .3, -Math.sin(spin) * .62]);
      const color = ion[(index + branch) % ion.length];
      mesh(forest, 'facet', paint(color, .11, .27, 'polished'), x + dx * .72, y + h + .17, z + dz * .72,
        .92, .53 + branch % 2 * .15, .78, [0, spin, .23]);
    }
    crystal(forest, '#d1fcff', x - .06, y + h, z, .95, .39, .16, angle, 'chrome');
    for (let i = 0; i < 3; i++) {
      const dx = Math.sin(angle + 2.1 * i) * .64;
      const dz = Math.cos(angle + 2.1 * i) * .64;
      crystal(forest, ion[index % ion.length], x + dx, floor(x + dx, z + dz), z + dz, .48, .11, .30, angle + i);
    }
  }
  batch(forest);

  // Waterfall. A land-anchored pool and animated ribbons sit behind the walkable valley.
  const falls = at(16.55, 10.23, 'Diamond Waterfall Valley');
  const water = flowMaterial('#3fadd0');
  const cascade = flowMaterial('#7cd9ea', true);
  const pool = new THREE.Mesh(new THREE.CircleGeometry(1, 48), water);
  pool.position.y = .23;
  pool.rotation.x = -Math.PI / 2;
  pool.scale.set(3.2, 2.26, 1);
  falls.add(pool);
  for (const [x, z, width, height] of [[2.40, 1.31, 2.1, 6.1], [2.11, -2.7, 1.58, 4.5], [3.53, -.93, 1.27, 5.1]]) {
    const bankY = floor(x + 16.55, z + 10.23) - falls.position.y;
    mesh(falls, 'facet', '#627385', x, bankY + height * .26, z, width, height * .68, width * .98, [.17, .5, .31]);
    crystal(falls, '#baf1ff', x, bankY + height * .48, z, height * .68, width * .35, -.13, x);
  }
  for (const [length, width, z] of [[4.15, 1.19, .73], [3.45, .48, -.48], [2.36, .51, -1.25]]) {
    const stream = new THREE.Mesh(new THREE.PlaneGeometry(width, length), cascade);
    stream.rotation.set(0, -.66, -.12);
    stream.position.set(1.16 - z * .29, .24 + length / 2, z);
    falls.add(stream);
  }
  for (let i = 0; i < 13; i++) {
    const t = i / 13 * TAU;
    const x = 3.14 * Math.cos(t);
    const z = 2.15 * Math.sin(t);
    const bankY = floor(x + 16.55, z + 10.23) - falls.position.y;
    mesh(falls, 'facet', i % 2 ? '#6d8d99' : '#a4c7d1', x, bankY + .15, z, .48, .28, .45, [0, t, .18]);
    if (i % 3 === 1) crystal(falls, '#baf1ff', x, bankY + .17, z, .93 + i % 4 * .23, .22, .29, t);
  }
  batch(falls);
  animated.push((time, moving) => {
    cascade.uniforms.time.value = moving ? time : 0;
    water.uniforms.time.value = moving ? time : 0;
  });

  const mountain = at(0, 0, 'Titanium Crystal Mountains');
  mountain.position.y = 0;
  for (const [x, z, width, height] of [[-19.6, -1.3, 2.2, 6], [-20.78, 1.21, 1.85, 6.3],
    [-17.9, -3.16, 1.3, 4.1], [-21.7, .42, 1.4, 4.25]]) {
    const y = floor(x, z);
    mesh(mountain, 'facet', hardStone, x, y + height * .34, z, width, height * .58, width * .82, [.17, .67, -.15]);
    crystal(mountain, '#82b8d2', x + .13, y + height * .32, z + .21, height, width * .43, -.17, .56, 'chrome');
    for (const side of [-1, 1]) {
      crystal(mountain, '#79d8e9', x + side * width * .31, y + height * .28, z + width * .52,
        height * .40, width * .18, side * -.33, x);
    }
  }
  batch(mountain);

  const cavern = at(CRYSTAL_CAVERN.x, CRYSTAL_CAVERN.z, 'Chromatic Caverns');
  const cavernRoof = new THREE.Group();
  cavern.add(cavernRoof);
  const cw = CRYSTAL_CAVERN.width / 2;
  const cd = CRYSTAL_CAVERN.depth / 2;
  const canyon = paint('#554e70');
  ledge(cavern, 0, .092, 0, 2 * cw + .12, .18, 2 * cd + .35, canyon);
  ledge(cavern, 0, 1.56, -cd, 2 * cw, 2.99, .61, canyon);
  for (const side of [-1, 1]) {
    ledge(cavern, side * cw, 1.53, 0, .60, 2.92, 2 * cd, canyon);
    for (let index = 0; index < 5; index++) {
      const z = -2.12 + index * 1.03;
      const color = opal[(index + +(side === 1) * 2) % opal.length];
      mesh(cavern, 'facet', hardStone, side * cw, 1.40, z, .86, 1.55, .91, [.33, index * .57, .23]);
      crystal(cavern, color, side * (cw - .56), .19, z, 1.10 + index % 3 * .38, .31, side * .41, index * .74);
      crystal(cavernRoof, color, side * (cw - .18), 2.7, z, .95 + index % 3 * .21, .24, side * -.22, index);
    }
    ledge(cavern, side * (cw + CRYSTAL_CAVERN.doorway / 2) / 2, 1.55, cd, cw - CRYSTAL_CAVERN.doorway / 2,
      3.02, .58, canyon);
    ledge(cavernRoof, side * 1.64, 3.43, 0, 3.6, .52, 2 * cd + .55, canyon, [0, 0, side * -.30]);
  }
  batch(cavern);
  batch(cavernRoof);

  const sanctuary = at(0, 0, 'Galaxy Crystal Sanctuary');
  sanctuary.position.y = 0;
  for (const [index, [x, z, h]] of [[-15.5, -12.5, 2.5], [-13.95, -16, 2.2], [-11, -17, 2.7],
    [-8.2, -16, 2.45], [-6.65, -13.3, 2.67]].entries()) {
    const y = floor(x, z);
    mesh(sanctuary, 'beam', hardStone, x, y + .16, z, .78, .29, .78);
    mesh(sanctuary, 'beam', '#787da2', x, y + h * .5, z, .43, h, .43, [0, index + .1, .054]);
    crystal(sanctuary, '#b996fa', x, y + h, z, .65, .31, .18, index * .88);
  }
  const chart = at(-11.4, -14.2, 'Stellar chart');
  const starRing = mesh(chart, 'ring', paint('#c8b8ff', .35, .36, 'polished'), 0, 2.85, 0, 1.45, 1.45, 1.45, [.31, .2, .21]);
  mesh(chart, 'ring', '#7984b8', 0, 3.12, 0, 1.04, 1.04, 1.04, [.58, .58, .1]);
  const star = crystal(chart, '#d3ccff', 0, 2.73, 0, .79, .22, .10, 0);
  animated.push((time, moving) => {
    starRing.rotation.y = moving ? time * .31 : .2;
    star.rotation.y = moving ? time * .63 : .5;
  });
  batch(sanctuary);

  const palace = at(CRYSTAL_PALACE.x, CRYSTAL_PALACE.z, 'Colossal Crystal Palace');
  const palaceRoof = new THREE.Group();
  palace.add(palaceRoof);
  const pw = CRYSTAL_PALACE.width / 2;
  const pd = CRYSTAL_PALACE.depth / 2;
  const doorway = CRYSTAL_PALACE.doorway / 2;
  const masonry = paint('#8e8da2');
  const ashlar = paint('#bec2c6', .025, .15, 'polished');
  ledge(palace, 0, .088, .02, 2 * pw + .64, .17, 2 * pd + .48, ashlar);
  ledge(palace, 0, 1.62, -pd, 2 * pw, 3.08, .28, masonry);
  for (const side of [-1, 1]) {
    ledge(palace, side * pw, 1.64, 0, .30, 3.10, 2 * pd, masonry);
    ledge(palace, side * (pw + doorway) / 2, 1.63, pd, pw - doorway, 3.11, .29, masonry);
    for (const px of [side * doorway, side * pw]) {
      ledge(palace, px, .27, pd + .025, .50, .26, .55, ashlar);
      mesh(palace, 'beam', ashlar, px, 1.70, pd + .091, .22, 2.68, .25);
      ledge(palace, px, 3.12, pd + .023, .68, .15, .72, ashlar);
    }
    for (const px of [side * 1.84, side * 2.87]) {
      ledge(palace, px, 1.75, pd + .177, .45, 1.35, .055, sun);
      ledge(palace, px, .96, pd + .172, .54, .075, .075, tessera);
    }
    ledge(palaceRoof, side * 1.76, 3.71, -.035, 4.15, .235, 2 * pd + .47, hardStone, [0, 0, side * -.317]);
    crystal(palaceRoof, '#f3d694', side * 2.9, 3.34, pd + .09, 1.1, .33, -.14 * side, .78);
    for (let part = 0; part < 7; part++) {
      ledge(palace, side * .96, .191, 2.27 - part * .73, .100, .038, .49, sun);
      ledge(palace, side * 2.31, .27 + .036 * (part % 2), -.55 + part * .23, .68, .17, .16, masonry);
    }
  }
  ledge(palace, 0, 3.15, pd, 2 * pw + .24, .26, .32, ashlar);
  ledge(palaceRoof, 0, 4.34, 0, .22, .25, 2 * pd + .60, sun);
  crystal(palaceRoof, '#d6f9ff', 0, 4.26, pd - .39, 1.43, .48, .08, .1);
  batch(palace);
  batch(palaceRoof);

  const seedstone = at(-.2, -19.2, 'Infinity Crystal Core');
  mesh(seedstone, 'beam', hardStone, 0, .145, 0, 1.63, .29, 1.63, [0, Math.PI / 8, 0]);
  mesh(seedstone, 'beam', tessera, 0, .36, 0, 1.23, .23, 1.23, [0, Math.PI / 8, 0]);
  const heart = crystal(seedstone, '#aefef2', 0, .51, 0, 3.1, .52, .10, .17, 'chrome');
  const rings = [];
  for (let i = 0; i < 3; i++) {
    rings.push(mesh(seedstone, 'ring', paint(ion[i], .45, .34, 'polished'), 0, 1.67 + .27 * i, 0,
      1.46 + .38 * i, 1.46 + .38 * i, 1.46 + .38 * i, [Math.PI / 2 - .58 * i, .55 * i, .25]));
  }
  for (let i = 0; i < 8; i++) {
    const t = i * TAU / 8;
    ledge(seedstone, Math.sin(t) * 1.14, .51, Math.cos(t) * 1.14, .059, .044, .29,
      paint(ion[i % ion.length], .36, .38, 'polished'), [0, t, 0]);
  }
  animated.push((time, moving) => {
    heart.rotation.y = moving ? time * .48 : .17;
    rings.forEach((ring, i) => { ring.rotation.y = .55 * i + (moving ? time * (.18 + .13 * i) : 0); });
  });

  const signposts = [
    [-10, 16.2], [11.4, 16.9], [-12.5, 3.7], [11.2, 1.8], [-8, -9.3], [8.55, -9.7], [1.6, -14.7]
  ];
  CRYSTAL_DISTRICTS.forEach((district, index) => {
    const [x, z] = signposts[index];
    const marker = at(x, z, district.label + ' waypost');
    const stone = paint(district.accent, .27, .23, 'polished');
    mesh(marker, 'beam', hardStone, 0, .53, 0, .107, 1.05, .107);
    crystal(marker, district.accent, 0, 1.10, 0, .35, .13, -.10, index);
    mesh(marker, 'box', stone, 0, .83, 0, .38, .068, .10, [0, 0, .17]);
    label(marker, district.label, district.accent, 1.99);
  });

  const shore = at(0, 0, 'Gem reeds and lamplights');
  shore.position.y = 0;
  for (let i = 0; i < 42; i++) {
    const angle = i * 2.39996;
    const radius = 20.2 + i % 4 * 1.02;
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;
    const y = floor(x, z);
    if (Math.abs(x) < 3) continue;
    const color = i % 3 ? '#619a8d' : '#7cc9a5';
    for (let stem = -1; stem <= 1; stem++) {
      const height = .36 + (i + stem + 5) % 4 * .10;
      mesh(shore, 'cone', color, x + stem * .15, y + height / 2, z + stem * .055, .17, height, .076,
        [.18 * stem, angle, -.27 * stem]);
    }
    if (i % 2 === 0) crystal(shore, opal[i % opal.length], x + .42, y, z - .31, .64 + .16 * (i % 3), .138, .25, angle);
  }
  for (const [x, z] of [[3.4, 13.5], [-2.7, 9.7], [3.2, 5.3], [-3, -.5], [1.8, -4.8], [3.4, -9.9], [-2.6, -13.1]]) {
    const y = floor(x, z);
    mesh(shore, 'beam', tessera, x, y + .35, z, .105, .70, .105);
    crystal(shore, '#b6fed7', x, y + .69, z, .34, .135, .08, x);
  }
  batch(shore);

  const { interactables, markers } = annotate(ctx, at, region);
  const obstacles = ETERNAL_CRYSTAL_OBSTACLES.map(([x, z, radius, height]) => ({ x, z, radius, height }));
  const within = (building, position) => position &&
    Math.abs(position.x - region.x - building.x) < building.width / 2 - .23 &&
    Math.abs(position.z - region.z - building.z) < building.depth / 2 - .22;
  function updateScenery(time, graphics, position) {
    palaceRoof.visible = !within(CRYSTAL_PALACE, position);
    cavernRoof.visible = !within(CRYSTAL_CAVERN, position);
  }
  return { interactables, markers, obstacles, updateScenery };
}
