import * as THREE from './vendor/three/three.module.min.js';
import { CRYSTAL_FAMILIES } from './farming.js?v=20261207-4';
import { GIANT_MINE_ID } from './giant-mining.js?v=20261207-4';
import { GIANT_MINE_STATION } from './special-biomes.js?v=20261207-3';

const styles = [null,
  { name: 'Gleam', color: '#309d96', light: '#abf8e2', stone: '#4c7076' },
  { name: 'Exotic', color: '#8e6bc3', light: '#ffe1fa', stone: '#5c566f' }
];
const maximumShards = 90;
const maximumRings = 12;
const turn = Math.PI * 2;
const healthColors = ['#8de8b3', '#e5db79', '#ffac72', '#f27779'];
const giantStageLabels = ['', 'Discovered', 'Fracturing', 'Core exposed', 'Final fracture', 'Shattered'];
const fractureLines = [
  [[[.10, .17], [.23, .31], [.17, .48], [.24, .64]], [[.23, .31], [.37, .38]]],
  [[[.03, .48], [.20, .45], [.33, .28], [.48, .21], [.72, .12]], [[.33, .28], [.43, .44]],
    [[.48, .21], [.57, .09]]],
  [[[.09, .68], [.16, .56], [.32, .43], [.29, .27], [.52, .14]], [[.32, .43], [.47, .34]],
    [[.29, .27], [.08, .17]]]
];
const statusAmounts = new Intl.NumberFormat('en');

function fractureStage(ratio) {
  return Number(ratio <= .75) + Number(ratio <= .5) + Number(ratio <= .25);
}

function faceCracks(bottom, top, side, angle, routes, thickness) {
  const vertices = [];
  const point = ([u, v]) => bottom.map((coordinate, axis) => coordinate * (1 - u - v) + side[axis] * u +
    top[axis] * v + (axis === 0 ? Math.cos(angle) * .011 : axis === 2 ? Math.sin(angle) * .011 : 0));
  for (const route of routes) {
    const edges = route.map(([u, v], index) => {
      const from = route[Math.max(0, index - 1)];
      const to = route[Math.min(route.length - 1, index + 1)];
      const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
      const width = thickness * (index === 0 || index === route.length - 1 ? .34 : 1);
      const dx = (from[1] - to[1]) / length * width;
      const dy = (to[0] - from[0]) / length * width;
      return [point([u + dx, v + dy]), point([u - dx, v - dy])];
    });
    for (let index = 1; index < edges.length; index++) {
      const [left, right] = edges[index - 1];
      const [nextLeft, nextRight] = edges[index];
      vertices.push(...left, ...right, ...nextLeft, ...nextLeft, ...right, ...nextRight);
    }
  }
  return vertices;
}
const formations = {
  'excavation-laminate': { height: .94, width: 1.27, lean: .62, stone: '#4a3b50', sides: 5, aura: .28,
    shards: [[.48, .83, -.28, -.29, .10], [.43, 1.35, .31, .14, -.10], [.31, 1.01, .64, .35, .22],
      [.27, .51, -.21, -.44, -.23], [.21, .55, -.16, .24, -.49]] },
  'resonant-keystone': { height: 1.19, width: .97, lean: 1.08, stone: '#423552', sides: 7, aura: .55, spectrum: .22,
    shards: [[.43, 1.62, .12, -.06, -.04], [.36, 1.21, -.32, -.45, .07], [.32, 1.11, .28, .43, .14],
      [.22, .67, .19, .14, -.47], [.20, .73, -.21, -.29, .40]] },
  spore: { height: .82, width: 1.13, lean: 1.34, stone: '#466358', sides: 5, aura: .40,
    shards: [[.42, 1.06, .08, .03, .02], [.29, .88, .47, -.33, -.14], [.27, 1.21, -.27, -.13, .33],
      [.22, .65, .18, .37, .18], [.22, .77, .40, .25, -.25], [.18, .56, -.35, -.25, -.37]] },
  vane: { height: 1.17, width: .78, lean: 1.1, stone: '#62556c', sides: 4, aura: .30,
    shards: [[.48, 1.15, .12, -.08, .02], [.28, 1.14, -.32, -.46, .05], [.29, .90, .36, .39, .08],
      [.18, .73, .42, .19, .38], [.21, .73, -.26, -.12, -.28]] },
  'giant-discovery-crystal': {
    height: 1.28, width: 1.11, lean: .94, stone: '#41355d', sides: 6, aura: .80, spectrum: .38,
    shards: [[.47, 2.04, -.35, -.27, -.09], [.40, 1.74, .32, .30, -.14], [.32, 1.39, .49, .14, .30],
      [.23, 1.02, -.41, -.47, .23], [.21, .80, .28, .56, .05], [.16, 1.03, -.40, -.22, -.43]]
  },
  'sun-glass': { height: .92, width: 1.01, lean: 1.09, stone: '#776c57', sides: 5,
    shards: [[.34, 1.22, -.12, 0, .06], [.26, .80, .27, .31, -.2], [.16, .66, -.19, -.34, -.15], [.14, .37, .082, -.16, .38]] },
  'moss-opal': { height: .96, width: 1.04, lean: 1.05, stone: '#576956', sides: 7,
    shards: [[.42, 1.30, .226, .17, .04], [.40, 1.05, -.167, -.28, -.21], [.22, .63, .24, .23, .4],
      [.19, .50, -.20, -.4, .28], [.21, .69, -.06, .13, -.43]] },
  'honey-spire': { height: 1.20, width: .86, lean: 1.08, stone: '#7d6048', sides: 6,
    shards: [[.34, 1.54, -.058, .17, .01], [.28, 1.27, -.35, -.37, -.03], [.24, 1.11, .29, .45, .18],
      [.18, .85, .15, .07, .37], [.20, .88, .17, .01, -.37]] },
  'ember-crown': { height: 1.06, width: 1.18, lean: 1.4, stone: '#79585c', sides: 5,
    shards: [[.39, 1.18, .18, .04, 0], ...Array.from({ length: 6 }, (_, index) => {
      const angle = index * turn / 6;
      return [.23, .95 + index % 2 * .20, .21 * Math.cos(angle), Math.cos(angle) * .36, Math.sin(angle) * .36];
    })] },
  'star-quartz': { height: 1.18, width: .87, lean: .72, stone: '#6a6579', sides: 8,
    shards: [[.36, 1.72, .084, 0, 0], [.27, 1.04, -.25, -.38, -.24], [.25, 1.15, .18, .38, -.21],
      [.18, .72, .085, .39, .28], [.18, .78, -.12, -.36, .33], [.18, .52, .03, .075, .46]] },
  'tide-glass': { height: .85, width: 1.17, lean: 1.8, stone: '#53717a', sides: 7 },
  'pearl-stone': { height: .69, width: 1.21, lean: .53, stone: '#8c7387', sides: 8 },
  'rime-heart': { height: 1.40, width: .81, lean: .72, stone: '#57738a', sides: 5 },
  'cinder-geode': { height: 1.06, width: 1.09, lean: 1.4, stone: '#51354f', sides: 6 }
};
const regionalFormations = {
  petals: { height: .78, width: 1.0, lean: 1.3, stone: '#886a79',
    shards: [[.42, 1.20, -.05, 0, 0], ...Array.from({ length: 6 }, (_, index) => {
      const angle = index * turn / 6;
      return [.26, .66, .18, Math.cos(angle) * .36, Math.sin(angle) * .36];
    })] },
  growth: { height: 1.05, width: 1.04, lean: 1.26, stone: '#4c6e65',
    shards: [[.36, 1.52, -.28, -.22, -.24], [.30, 1.23, .24, .3, -.22],
      [.33, 1.37, -.12, .02, .36], [.18, .63, -.26, -.5, .15], [.18, .58, .19, .51, .13]] },
  needle: { height: 1.12, width: .83, lean: 1.35, stone: '#90664f',
    shards: [[.30, 1.72, .30, -.27, 0], [.31, 1.88, .33, .25, -.21],
      [.16, .73, .23, .40, .28], [.26, 1.05, .31, -.46, .25]] },
  pinnacle: { height: 1.30, width: 1.06, lean: .71, stone: '#637994',
    shards: [[.42, 1.54, -.11, 0, 0], [.21, 1.09, -.15, -.42, .29],
      [.25, 1.12, .10, .38, -.29], [.18, .95, -.03, -.37, -.35], [.20, .89, .16, .41, .31]] }
};

const radialShards = (count, radius, width, height, lean) =>
  Array.from({ length: count }, (_, index) => {
    const angle = index * turn / count;
    return [width, height * (1 + .16 * Math.sin(index * 2.1)), lean * Math.cos(angle),
      Math.cos(angle) * radius, Math.sin(angle) * radius];
  });

const exoticFormations = {
  rainbow: { height: .98, width: .93, lean: 1.65, sides: 6, stone: '#64606c', spectrum: .82,
    shards: [[.24, 1.53, -.48, -.32, .09], [.28, 1.86, -.18, -.03, 0], [.24, 1.6, .41, .28, -.12],
      [.18, 1, .22, .44, .17], [.19, .86, -.24, -.52, .27], [.15, .64, .13, .19, .42]] },
  chrome: { height: 1.1, width: 1.16, lean: .68, sides: 5, stone: '#586b71', aura: .32,
    shards: [[.42, 1.68, .12, 0, 0], [.29, 1.22, -.12, -.42, -.32],
      [.25, 1.49, -.07, .38, -.28], [.17, .72, .10, .14, .51]] },
  titanium: { height: 1.18, width: 1.08, lean: .73, sides: 7, stone: '#344751', aura: .48,
    shards: [[.36, 1.96, .12, .05, -.23], [.29, 1.43, -.26, -.30, -.13], [.27, 1.31, .39, .31, .33],
      [.16, .71, -.11, -.45, .35], [.13, .65, .18, .56, -.20]] },
  galaxy: { height: 1.06, width: 1.01, lean: 1.20, sides: 6, stone: '#36364b', spectrum: .30, aura: .68,
    shards: [[.35, 1.72, -.27, -.4, .2], [.30, 1.79, .26, -.10, -.3], [.26, 1.33, .52, .30, -.06],
      [.20, .87, .40, .46, .26], [.14, .69, -.24, -.08, .47]] },
  chromatic: { height: 1.12, width: .95, lean: .88, sides: 7, stone: '#67425f', spectrum: .66, aura: .50,
    shards: [[.40, 1.81, .08, 0, 0], ...radialShards(7, .48, .14, 1.03, .18)] },
  ancient: { height: .92, width: 1.12, lean: .23, sides: 4, stone: '#685443',
    shards: [[.45, 1.68, 0, 0, 0], [.29, 1.1, -.29, -.42, .22], [.30, .91, .21, .45, .24],
      [.23, .77, -.08, -.13, -.49]] },
  mechanical: { height: 1.06, width: 1.10, lean: .15, sides: 4, stone: '#343c4d', aura: .65,
    shards: [[.42, 1.66, .02, -.02, -.04], ...radialShards(4, .54, .16, 1.2, .12)] },
  colossal: { height: 1.34, width: 1.19, lean: .57, sides: 6, stone: '#534458', aura: .74,
    shards: [[.55, 1.96, .18, .02, -.05], [.30, 1.50, -.24, -.46, -.13], [.37, 1.47, .24, .44, .22],
      ...radialShards(4, .6, .16, .83, .24)] },
  celestial: { height: 1.08, width: 1.06, lean: 1.16, sides: 5, stone: '#4f5572', aura: .66,
    shards: [[.35, 1.71, 0, .03, -.21], [.19, 1.22, -.43, -.38, .04], [.18, 1.16, .42, .41, .03],
      [.16, .74, -.25, -.25, .37], [.16, .67, .21, .28, .37]] },
  infinity: { height: 1.39, width: 1.03, lean: 1.04, sides: 8, stone: '#403e60', spectrum: .44, aura: .89,
    shards: [[.45, 2.05, .14, .04, 0], ...radialShards(8, .53, .13, 1.00, .24)] }
};

const materialFinish = {
  chrome: { metalness: .94, roughness: .085, mirror: true },
  titanium: { metalness: .73, roughness: .2, mirror: true },
  mechanical: { metalness: .56, roughness: .22, mirror: true },
  ancient: { metalness: .11, roughness: .43 },
  rainbow: { iridescence: .72 },
  chromatic: { iridescence: .61 },
  galaxy: { iridescence: .4 },
  celestial: { iridescence: .4 },
  infinity: { iridescence: .82 },
  'giant-relic': { metalness: .33, roughness: .19, iridescence: .40 },
  'giant-mine-ore': { metalness: .36, roughness: .27, iridescence: .22 }
};

function prism(radii, offset, faces, shardIndex) {
  const [width, height, lean] = radii;
  const vertices = [];
  const colors = [];
  const veins = [];
  const cracks = [[], [], []];
  const layers = [[-.04, .77], [.15, 1], [.66, .89], [.78, .62], [1, .08]].map(([y, radius], layer) =>
    Array.from({ length: faces }, (_, index) => {
      const angle = index * turn / faces + offset;
      const jag = 1 + .09 * Math.sin(index * 1.91 + offset + layer * .145);
      return [Math.cos(angle) * width * radius * jag + y * lean,
        y * height + Math.cos(angle + layer) * width * .13, Math.sin(angle) * width * radius * jag];
    }));
  function triangle(a, b, c, shade, level) {
    vertices.push(...a, ...b, ...c);
    colors.push(shade, level, 0, shade, level, 0, shade, level, 0);
  }
  for (let layer = 0; layer < layers.length - 1; layer++) {
    for (let i = 0; i < faces; i++) {
      const next = (i + 1) % faces;
      const bottom = layers[layer];
      const top = layers[layer + 1];
      const light = .53 + .31 * Math.cos(i * 1.19 + layer * .23 + offset);
      triangle(bottom[i], top[i], bottom[next], light, layer / 4);
      triangle(bottom[next], top[i], top[next], light + .08, (layer + .3) / 4);
      if (layer === 1 && i % 2 === 0) {
        const angle = (i + .5) * turn / faces + offset;
        const point = (first, third) => bottom[i].map((coordinate, axis) =>
          coordinate * first + top[i][axis] * (1 - first - third) + bottom[next][axis] * third +
          (axis === 0 ? Math.cos(angle) * .009 : axis === 2 ? Math.sin(angle) * .009 : 0));
        veins.push(...point(.35, .30), ...point(.045, .083), ...point(.24, .48));
      }
      if (layer === 1 || layer === 2) {
        const stage = layer === 2 ? 1 + i % 2 : (i + shardIndex) % 3;
        const angle = (i + .5) * turn / faces + offset;
        cracks[stage].push(...faceCracks(bottom[i], top[i], bottom[next], angle,
          fractureLines[stage], .019 + .009 * stage));
      }
    }
  }
  for (let i = 0; i < faces; i++) triangle(layers.at(-1)[i], [lean, height * 1.015, 0], layers.at(-1)[(i + 1) % faces], .91, 1);
  return { vertices, colors, veins, cracks };
}

function clusterGeometry(color, light, formation, tier) {
  const chunks = formation?.shards?.map(([width, height, lean, x, z], index) =>
    ({ shape: [width, height, lean], x, z, spin: index * .42 })) || [
    { shape: [.39, 1.52, -.10], spin: .04, x: 0, z: 0 },
    { shape: [.25, .94, -.23], spin: .36, x: -.32, z: .18 },
    { shape: [.27, 1.12, .23], spin: .24, x: .37, z: -.17 },
    { shape: [.19, .64, .09], spin: .81, x: .25, z: .37 },
    { shape: [.16, .55, -.09], spin: .59, x: -.24, z: -.39 }
  ];
  const positions = [];
  const tint = [];
  const veins = [];
  const cracks = [[], [], []];
  const base = new THREE.Color(color);
  const tip = new THREE.Color(light);
  const face = new THREE.Color();
  const spectrum = formation?.spectrum || 0;
  const hue = new THREE.Color();
  if (tier === 2 && formation !== exoticFormations.colossal) {
    chunks.push({ shape: [.19, 1.06, .32], x: -.55, z: .23, spin: .39 },
      { shape: [.17, .92, -.23], x: .52, z: -.19, spin: .73 });
  }
  for (const [index, { shape, spin, x, z }] of chunks.entries()) {
    const [width, height, lean] = shape;
    const radii = formation ? [width * formation.width, height * formation.height, lean * formation.lean] : shape;
    const { vertices, colors, veins: lines, cracks: splits } = prism(radii, spin, formation?.sides || 6, index);
    for (let i = 0; i < vertices.length; i += 3) {
      positions.push(vertices[i] + x, vertices[i + 1], vertices[i + 2] + z);
      const band = colors[i + 1];
      face.copy(base).lerp(tip, Math.min(1, colors[i] * .68 + band * .46 + index % 3 * .055));
      if (spectrum) {
        hue.setHSL((index * .156 + band * .39 + colors[i] * .16) % 1, .48 + spectrum * .25, .55 + band * .16);
        face.lerp(hue, spectrum * (.28 + band * .58));
      }
      tint.push(face.r, face.g, face.b);
    }
    for (let i = 0; i < lines.length; i += 3) veins.push(lines[i] + x, lines[i + 1], lines[i + 2] + z);
    for (let stage = 0; stage < splits.length; stage++) {
      const split = splits[stage];
      for (let i = 0; i < split.length; i += 3) cracks[stage].push(split[i] + x, split[i + 1], split[i + 2] + z);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(tint, 3));
  geometry.computeVertexNormals();
  geometry.computeBoundingBox();
  const channel = new THREE.BufferGeometry();
  channel.setAttribute('position', new THREE.Float32BufferAttribute(veins, 3));
  const fractures = cracks.map(positions => {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    return geometry;
  });
  return { geometry, channel, ...Object.fromEntries(fractures.map((shape, index) => ['crack' + index, shape])) };
}

function bedGeometry(stone, mineral, shape) {
  const rock = shape.attributes.position;
  const vertices = [];
  const colors = [];
  const slate = new THREE.Color(stone);
  const tint = new THREE.Color(mineral);
  const paint = new THREE.Color();
  const matrix = new THREE.Object3D();
  const point = new THREE.Vector3();
  for (let index = 0; index < 9; index++) {
    const angle = index * 2.39996;
    const distance = index ? .69 + .17 * Math.sin(index * 1.152) : .015;
    matrix.position.set(Math.cos(angle) * distance, .027 + index % 4 * .018, Math.sin(angle) * distance);
    matrix.rotation.set(.10 * Math.cos(angle), angle, .18 * Math.sin(angle));
    matrix.scale.set(index ? .23 + index % 4 * .069 : .82, .105 + (index % 4) * .028, index ? .26 : .68);
    matrix.updateMatrix();
    for (let ix = 0; ix < rock.count; ix++) {
      point.fromBufferAttribute(rock, ix).applyMatrix4(matrix.matrix);
      vertices.push(point.x, point.y, point.z);
      paint.copy(slate).lerp(tint, .07 + index % 3 * .09 + Math.max(0, point.y) * .45);
      paint.multiplyScalar(1 + .17 * Math.sin(ix * .79 + index));
      colors.push(paint.r, paint.g, paint.b);
    }
  }
  const bed = new THREE.BufferGeometry();
  bed.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  bed.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  bed.computeVertexNormals();
  return bed;
}

function healthTag(host, id) {
  const label = document.createElement('span');
  label.dataset.crystalId = id;
  label.style.cssText = 'position:absolute;z-index:1;transform:translate(-50%,-100%);min-width:5.2rem;padding:.25rem .43rem;background:#142f2cf0;color:#fff6df;border:1px solid #f9e4afaa;border-radius:7px;pointer-events:none;text-align:center;white-space:nowrap;font:720 .67rem system-ui;box-shadow:0 3px 10px #132c365e';
  const title = document.createElement('span');
  const size = document.createElement('small');
  size.style.cssText = 'margin-left:.35rem;color:#f2d9a0;font-size:.56rem;font-weight:650';
  const health = document.createElement('meter');
  health.style.cssText = 'position:absolute;inset:0;opacity:0;width:100%;height:100%';
  const track = document.createElement('span');
  track.style.cssText = 'position:relative;display:block;height:.39rem;margin:.22rem 0 .12rem;border-radius:5px;background:#091c19;overflow:hidden';
  const hpFill = document.createElement('span');
  hpFill.dataset.crystalHealthFill = '';
  hpFill.setAttribute('aria-hidden', 'true');
  hpFill.style.cssText = 'display:block;height:100%;border-radius:inherit;background:#8de8b3;transform-origin:left;box-shadow:inset 0 1px #ffffff4b';
  track.append(health, hpFill);
  const fraction = document.createElement('span');
  fraction.style.cssText = 'display:block;color:#f1f7dd;font-size:.65rem;font-variant-numeric:tabular-nums';
  label.append(title, size, track, fraction);
  label.hidden = true;
  host.append(label);
  return { label, title, size, health, hpFill, fraction };
}

export function createGiantMineStation({ at, kit, label }) {
  const { mesh, paint } = kit;
  const platform = at(5.7, 9, 'Giant Mine survey gantry');
  const steel = paint('#414c58', 0, .72, 'polished');
  const iron = paint('#2e3040', 0, .66, 'polished');
  const enamel = paint('#d89452', 0, .31, 'polished');
  const signal = paint('#a5f5d2', .32, .16);
  mesh(platform, 'beam', iron, 0, .11, 0, 1.16, .22, 1.16);
  mesh(platform, 'beam', steel, 0, .24, 0, 1.04, .11, 1.04);
  mesh(platform, 'box', iron, 0, .62, -.21, 1.43, .68, .96);
  mesh(platform, 'box', enamel, 0, .97, -.17, 1.36, .20, .87, [.08, 0, 0]);
  const display = mesh(platform, 'box', iron, 0, 1.27, -.39, 1.29, .64, .17, [-.20, 0, 0]);
  mesh(display, 'box', signal, 0, 0, .61, .73, .61, .15);
  for (const side of [-1, 1]) {
    mesh(platform, 'box', steel, side * .88, 1.12, -.36, .17, 1.68, .2);
    mesh(platform, 'box', enamel, side * .88, 1.88, -.36, .24, .23, .26);
    mesh(platform, 'gem', signal, side * .88, 2.1, -.36, .09, .18, .09);
    mesh(platform, 'beam', enamel, side * .47, 1.12, .15, .12, .12, .12);
  }
  mesh(platform, 'box', iron, 0, 1.9, -.36, 1.83, .17, .19);
  label(platform, 'Giant Mine controls', '#ffe2b3', 2.48, 'Excavation and equipment');
  const station = { ...GIANT_MINE_STATION, group: platform };
  return { interactables: [station], obstacles: [{ x: station.x, z: station.z, radius: 1.26 }] };
}

/** Scene geometry and screen labels are projections of the farming simulator's authoritative state. */
export function createMineView(scene, kit, host, { groundHeight, projectLabel }) {
  const families = new Map(CRYSTAL_FAMILIES.map(family => [family.id, family]));
  const geometry = new Map();
  const veinMaterials = new Map();
  const materials = new Map();
  const views = new Map();
  const bursts = [];
  const ripples = [];
  const numbers = [];
  const ownerTargets = new Set();
  const poses = new Map();
  const shards = new THREE.InstancedMesh(kit.geometries.gem,
    new THREE.MeshStandardMaterial({ flatShading: true, roughness: .72, metalness: .22 }), maximumShards);
  const shockShape = new THREE.RingGeometry(.72, .85, 28).rotateX(-Math.PI / 2);
  const shockMaterial = new THREE.MeshBasicMaterial({ color: '#fff4ce', side: THREE.DoubleSide,
    transparent: true, opacity: .74, depthWrite: false });
  const shockRings = new THREE.InstancedMesh(shockShape, shockMaterial, maximumRings);
  const transform = new THREE.Object3D();
  const glint = new THREE.Color();
  const rockMaterial = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .91, flatShading: true });
  const crackMaterial = new THREE.MeshBasicMaterial({ color: '#302638', side: THREE.DoubleSide, toneMapped: false,
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  const giantCrackMaterial = new THREE.MeshBasicMaterial({ color: '#ffe7a6', side: THREE.DoubleSide, toneMapped: false,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const giantSparkMaterial = new THREE.MeshBasicMaterial({ color: '#e8ffce', toneMapped: false });
  const giantCoreMaterial = new THREE.MeshBasicMaterial({ color: '#ffd486', toneMapped: false });
  const giantEggSkin = new THREE.MeshPhysicalMaterial({ color: '#e3ae79', emissive: '#ffb46d', emissiveIntensity: .18,
    roughness: .31, metalness: .48, iridescence: .43, clearcoat: .72 });
  const giantEggGeometry = new THREE.SphereGeometry(1, 20, 16);
  const eggVertices = giantEggGeometry.attributes.position;
  for (let index = 0; index < eggVertices.count; index++) {
    const taper = 1 - eggVertices.getY(index) * .20;
    eggVertices.setX(index, eggVertices.getX(index) * taper);
    eggVertices.setZ(index, eggVertices.getZ(index) * taper);
  }
  giantEggGeometry.computeVertexNormals();
  const giantBeamMaterial = new THREE.MeshBasicMaterial({ color: '#a2d2ff', transparent: true, opacity: .10,
    depthWrite: false });
  const giantBeamGeometry = new THREE.CylinderGeometry(.17, .39, 5.8, 12, 1, true);
  for (const mesh of [shards, shockRings]) {
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false;
    mesh.count = 0;
    scene.add(mesh);
  }

  function texture(state) {
    const family = families.get(state.familyId);
    const ore = state.metallicRich ? { name: 'Rich', color: '#617f9d', light: '#fff0d1', stone: '#57526d' } : null;
    const rare = ore || (family?.material === 'colossal' ? null : styles[state.specialTier]);
    const formation = formations[state.familyId] || formations[family?.shape] ||
      exoticFormations[family?.shape] || regionalFormations[family?.shape];
    return {
      color: rare ? new THREE.Color(family?.color || '#bc8b75').lerp(new THREE.Color(rare.color), .58) : family?.color || '#bc8b75',
      light: rare?.light || family?.glow || '#ffd4ab',
      name: rare ? `${rare.name} ${family?.label || 'crystal'}` : family?.label || 'Meadow crystal',
      sizeLabel: rare && state.specialTier === 2 ? 'Exotic' : family?.size,
      formation, mineral: family?.material || 'quartz', aura: formation?.aura || 0,
      stone: rare?.stone || formation?.stone || '#696962', radius: family?.radius || .9
    };
  }

  function materialFor(look) {
    if (!materials.has(look.mineral)) {
      const { metalness = .13, roughness = .25, iridescence = 0, mirror } = materialFinish[look.mineral] || {};
      materials.set(look.mineral, new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness, metalness,
        clearcoat: .65, clearcoatRoughness: roughness * .82, emissive: '#789d90',
        emissiveIntensity: .055 + look.aura * .11, flatShading: true,
        envMap: mirror ? kit.steel('#fffafa', true, look.mineral === 'chrome').envMap : null, envMapIntensity: 1.16,
        iridescence, iridescenceIOR: 1.45, iridescenceThicknessRange: [125, 390]
      }));
    }
    return materials.get(look.mineral);
  }

  function buildGiantEffects(group, height) {
    const floaters = new THREE.Group();
    floaters.name = 'Drifting Giant Crystal fragments';
    const fragments = Array.from({ length: 8 }, (_, index) => {
      const fragment = new THREE.Mesh(kit.geometries.gem, index % 2 ? giantCoreMaterial : giantSparkMaterial);
      const scale = index % 3 === 0 ? .16 : .068;
      fragment.scale.set(scale, scale * 1.6, scale * .66);
      fragment.userData.bloom = true;
      floaters.add(fragment);
      return fragment;
    });
    const beam = new THREE.Mesh(giantBeamGeometry, giantBeamMaterial);
    beam.position.set(-.26, height + 2.0, -.18);
    beam.name = 'Giant Crystal beacon';
    floaters.add(beam);
    floaters.visible = false;
    group.add(floaters);
    const core = new THREE.Group();
    core.name = 'Exposed Giant Crystal core';
    core.position.set(.14, height * .46, .68);
    core.scale.set(.61, .96, .58);
    core.add(new THREE.Mesh(giantEggGeometry, giantEggSkin));
    for (const y of [-.52, .34, .56]) {
      const width = Math.sqrt(1 - y ** 2) * (1 - y * .20);
      kit.mesh(core, 'ring', giantCoreMaterial, 0, y, 0, width, width, .42, [-Math.PI / 2, 0, 0]);
    }
    core.visible = false;
    group.add(core);
    return { floaters, fragments, core };
  }

  function buildExcavator(group, radius) {
    const rig = new THREE.Group();
    rig.name = 'Vehicle-mounted extraction hammer';
    rig.position.set(radius * .84, .10, radius * .41);
    rig.rotation.y = -.38;
    group.add(rig);
    const metal = kit.paint('#3e444d', 0, .66, 'polished');
    const enamel = kit.paint('#c58b50', 0, .4, 'polished');
    const light = kit.paint('#ffcf8b', .39, .15);
    kit.mesh(rig, 'box', metal, 0, .09, 0, .48, .17, .57);
    kit.mesh(rig, 'box', metal, .17, .29, 0, .20, .45, .36);
    const pivot = new THREE.Group();
    pivot.position.set(.10, .43, 0);
    rig.add(pivot);
    kit.mesh(pivot, 'box', enamel, -.29, .05, 0, .73, .17, .22);
    kit.mesh(pivot, 'box', metal, -.68, -.09, 0, .20, .39, .32);
    kit.mesh(pivot, 'gem', light, -.70, -.31, 0, .09, .16, .12);
    pivot.userData.tiers = [
      kit.mesh(pivot, 'box', enamel, -.66, -.08, .20, .34, .29, .10),
      kit.mesh(pivot, 'ring', kit.paint('#d5aa67', 0, .68, 'polished'), -.23, .07, .18, .19, .19, .66),
      kit.mesh(pivot, 'beam', kit.paint('#a8bbca', .04, .64, 'polished'), -.37, .20, 0, .08, .56, .09, [0, 0, Math.PI / 2]),
      kit.mesh(pivot, 'gem', kit.paint('#a5f5d2', .37, .26), -.35, .26, .03, .09, .13, .075)
    ];
    pivot.userData.tiers.forEach((attachment, index) => {
      attachment.name = `Excavator attachment ${index + 1}`;
      attachment.visible = false;
    });
    return pivot;
  }

  function build(state) {
    const look = texture(state);
    const group = new THREE.Group();
    group.name = `Mineral formation ${state.id}`;
    const ground = groundHeight(state.x, state.z);
    group.position.set(state.x, ground, state.z);
    const radius = look.radius * 1.23;
    const key = `${state.familyId}:${state.specialTier}:${Boolean(state.metallicRich)}`;
    if (!geometry.has(key)) {
      const parts = clusterGeometry(look.color, look.light, look.formation, state.specialTier);
      parts.bed = bedGeometry(look.stone, look.color, kit.geometries.facet);
      geometry.set(key, parts);
    }
    const parts = geometry.get(key);
    const base = new THREE.Mesh(parts.bed, rockMaterial);
    base.position.y = .067;
    base.rotation.y = state.x + state.z;
    base.scale.set(radius, 1 + radius * .2, radius * .91);
    base.receiveShadow = true;
    group.add(base);
    const rim = kit.mesh(group, 'ring', kit.paint(look.light, state.specialTier ? .25 : .10 + look.aura * .20, .19), 0, .10, 0,
      radius * .93, radius * .93, radius * .28, [-Math.PI / 2, 0, .2]);
    rim.userData.bloom = state.specialTier > 0 || look.aura >= .5;
    const crystal = new THREE.Mesh(parts.geometry, materialFor(look));
    const scale = (.46 + radius * .63) * (state.specialTier ? 1.19 : 1);
    crystal.position.y = .11;
    crystal.rotation.y = state.x * .63 - state.z * .12;
    crystal.scale.setScalar(scale);
    crystal.castShadow = true;
    crystal.receiveShadow = true;
    if (!veinMaterials.has(key)) veinMaterials.set(key, new THREE.MeshBasicMaterial({
      color: look.light, transparent: true, opacity: state.specialTier ? .81 : .46 + look.aura * .35, depthWrite: false
    }));
    const channels = new THREE.Mesh(parts.channel, veinMaterials.get(key));
    channels.userData.bloom = state.specialTier > 0 || look.aura >= .46;
    crystal.add(channels);
    const fractures = Array.from({ length: 3 }, (_, index) => {
      const crack = new THREE.Mesh(parts['crack' + index], state.giantCrystal ? giantCrackMaterial : crackMaterial);
      crack.name = 'Fracture stage ' + (index + 1);
      crack.visible = false;
      crystal.add(crack);
      return crack;
    });
    const chips = new THREE.InstancedMesh(kit.geometries.gem, veinMaterials.get(key), 8);
    chips.name = 'Loose crystal fragments';
    for (let index = 0; index < 8; index++) {
      const angle = index * 2.39996;
      const distance = radius * (1.05 + index % 3 * .13);
      const span = radius * (.11 + (index % 3) * .025);
      transform.position.set(Math.cos(angle) * distance, span * .64 + .03, Math.sin(angle) * distance);
      transform.rotation.set(.61 * Math.sin(angle), angle, 1.28 * Math.cos(angle));
      transform.scale.set(span, span * 1.38, span * .79);
      transform.updateMatrix();
      chips.setMatrixAt(index, transform.matrix);
    }
    chips.visible = false;
    group.add(chips);
    group.add(crystal);
    const height = scale * parts.geometry.boundingBox.max.y + .4;
    const giantFx = state.giantCrystal ? buildGiantEffects(group, height) : null;
    const extractor = state.areaId === GIANT_MINE_ID ? buildExcavator(group, look.radius) : null;
    scene.add(group);
    return { group, crystal, channels, rim, fractures, chips, scale, look, height, giantFx, extractor,
      ...healthTag(host, state.id) };
  }

  function disposeView(view) {
    scene.remove(view.group);
    view.chips.dispose();
    view.label.remove();
  }

  function sync(snapshot, ownerId) {
    const records = snapshot?.crystals || [];
    const active = new Set(records.map(record => record.id));
    poses.clear();
    ownerTargets.clear();
    for (const pet of snapshot?.pets || []) {
      if (pet.ownerId === ownerId && pet.targetId) ownerTargets.add(pet.targetId);
      if (!poses.has(pet.ownerId)) poses.set(pet.ownerId, new Map());
      poses.get(pet.ownerId).set(pet.id, pet);
    }
    for (const [id, view] of views) if (!active.has(id)) {
      disposeView(view);
      views.delete(id);
    }
    for (const state of records) {
      let view = views.get(state.id);
      if (!view || view.state.familyId !== state.familyId || view.state.specialTier !== state.specialTier ||
          view.state.metallicRich !== state.metallicRich) {
        if (view) disposeView(view);
        view = build(state);
        views.set(state.id, view);
        view.title.textContent = view.look.name;
        if (state.giantCrystal) {
          view.label.dataset.giantCrystal = '';
          view.label.style.color = '#fff4c3';
          view.label.style.background = '#231c38f2';
          view.label.style.borderColor = '#d2b7f4';
        }
        if (view.look.sizeLabel) {
          view.label.dataset.crystalSize = view.look.sizeLabel;
          if (view.look.sizeLabel !== 'Exotic') view.size.textContent = view.look.sizeLabel;
        }
        view.health.setAttribute('aria-label', view.look.name + ' health');
      }
      if (view.giantFx && view.state?.giantStage !== state.giantStage) {
        view.size.textContent = giantStageLabels[state.giantStage] || '';
        view.label.dataset.giantStage = String(state.giantStage);
        view.giantFx.core.visible = state.health > 0 && state.giantStage >= 3;
      }
      if (view.extractor && !view.giantFx && view.state?.miningStrikes !== state.miningStrikes) {
        const hits = Number(state.miningStrikes) || 0;
        view.size.textContent = hits > 0 ? `${statusAmounts.format(hits)} ${hits === 1 ? 'strike' : 'strikes'}` : 'Excavation';
        view.label.dataset.miningStrikes = String(hits);
      }
      if (view.extractor && view.state?.miningEquipmentTier !== state.miningEquipmentTier) {
        const tier = Number(state.miningEquipmentTier) || 0;
        view.extractor.userData.tiers.forEach((attachment, index) => { attachment.visible = index < tier; });
      }
      if (view.state?.health !== state.health || view.state?.maxHealth !== state.maxHealth) {
        const ratio = THREE.MathUtils.clamp(state.health / state.maxHealth, 0, 1);
        const stage = fractureStage(ratio);
        if (!view.state || state.health > view.state.health) view.displayRatio = ratio;
        view.healthRatio = ratio;
        view.health.max = state.maxHealth;
        view.health.value = state.health;
        view.fraction.textContent = statusAmounts.format(state.health) + ' / ' + statusAmounts.format(state.maxHealth);
        view.hpFill.style.backgroundColor = healthColors[stage];
        view.label.dataset.fractureStage = String(stage);
        for (const [index, crack] of view.fractures.entries()) crack.visible = index < stage;
        view.chips.visible = state.health > 0 && stage >= 2;
        view.chips.count = stage >= 3 ? 8 : 4;
      }
      view.state = state;
      view.crystal.visible = state.health > 0;
      view.rim.visible = state.health > 0 && Boolean(state.targeted || state.specialTier || view.look.aura >= .5);
    }
  }

  function emit(events, graphics, ownerId, traveler) {
    for (const event of events) {
      const view = views.get(event.crystalId);
      if (!view || Math.hypot(event.x - traveler.x, event.z - traveler.z) > 26 ||
          !['damage', 'break'].includes(event.type)) continue;
      const breaking = event.type === 'break';
      const pulse = event.ability === 'giant-pulse';
      view.hit = breaking ? 0 : pulse ? .34 : .20;
      const amount = graphics.particles === 'low' ? 6 : graphics.particles === 'high' ? 17 : 11;
      const excavation = Boolean(view.extractor && event.excavation);
      if (excavation) view.hammer = .24;
      const subdued = graphics.reducedMotion || graphics.particles === 'off' ||
        (view.giantFx || excavation) && graphics.reducedEffects;
      const density = subdued ? 0 : breaking && view.giantFx ? amount + 6 : breaking || pulse ? amount :
        Math.ceil(amount / (excavation ? 2 : 4));
      const attacker = poses.get(event.ownerId)?.get(event.petId);
      const angleOfHit = attacker ? Math.atan2(attacker.z - event.z, attacker.x - event.x) : event.id * 2.17;
      if (density) {
        if (ripples.length >= maximumRings) ripples.shift();
        ripples.push({ x: event.x, z: event.z, y: view.group.position.y + .15, age: 0,
          radius: view.look.radius * (pulse ? 1.46 : 1), life: breaking || pulse ? .46 : .24,
          breaking: breaking || pulse, color: pulse ? '#dec1ff' : view.look.light });
      }
      for (let index = 0; index < density; index++) {
        if (bursts.length >= maximumShards) bursts.shift();
        const angle = breaking ? index * turn / density + angleOfHit : angleOfHit + (index / density - .5) * 1.9;
        const speed = (breaking ? 1.8 : .9) + Math.random() * 2.6;
        bursts.push({
          x: event.x + Math.cos(angle) * (breaking ? .32 : .55), y: view.group.position.y + view.height * .43,
          z: event.z + Math.sin(angle) * (breaking ? .32 : .55), ground: view.group.position.y,
          dx: Math.cos(angle) * speed, dy: 1 + Math.random() * (breaking ? 3.5 : 1.8), dz: Math.sin(angle) * speed,
          color: excavation && index % 5 === 0 ? '#ad856e' : view.look.formation?.spectrum && index % 3 === 0 ?
            new THREE.Color().setHSL((event.id * .127 + index / density) % 1, .76, .66) :
            index % 3 ? view.look.light : view.look.color,
          life: (breaking ? .95 : .43) + view.look.aura * .14,
          scale: (breaking ? .09 : .043) + Math.random() * .09, spin: Math.random() * 3.1
        });
      }
      if (breaking || !graphics.collectionNumbers || !Number.isFinite(event.damage) ||
          event.ownerId !== ownerId && !ownerTargets.has(event.crystalId)) continue;
      const recent = numbers.find(number => number.crystalId === event.crystalId);
      if (recent) {
        recent.damage = recent.elapsed < .22 ? recent.damage + event.damage : event.damage;
        recent.elapsed = 0;
        if (pulse) recent.label.dataset.giantPulse = '';
        else delete recent.label.dataset.giantPulse;
        recent.label.textContent = (pulse ? 'Resonance · −' : '−') + statusAmounts.format(recent.damage);
        continue;
      }
      if (numbers.length >= 14) numbers.shift().label.remove();
      const label = document.createElement('span');
      label.dataset.crystalDamage = event.crystalId;
      if (pulse) label.dataset.giantPulse = '';
      label.setAttribute('aria-hidden', 'true');
      label.textContent = (pulse ? 'Resonance · −' : '−') + statusAmounts.format(event.damage);
      label.style.cssText = 'position:absolute;z-index:2;transform:translate(-50%,-100%);pointer-events:none;white-space:nowrap;color:#fff4bc;text-shadow:0 2px 3px #502913,0 0 4px #502913;font:850 1.05rem system-ui;font-variant-numeric:tabular-nums';
      host.append(label);
      numbers.push({ label, crystalId: event.crystalId, damage: event.damage, elapsed: 0,
        position: { x: event.x + .48, y: view.group.position.y, z: event.z }, height: view.height + .65 });
    }
  }

  function animate(dt, time, traveler, graphics) {
    for (const view of views.values()) {
      const targeted = view.state.targeted || ownerTargets.has(view.state.id);
      const distance = Math.hypot(view.state.x - traveler.x, view.state.z - traveler.z);
      const visible = (targeted || view.giantFx) && view.state.health > 0 && distance <= (view.giantFx ? 27 : 20);
      projectLabel(view.group.position, view.label, view.height, visible);
      if (graphics.reducedMotion || Math.abs(view.displayRatio - view.healthRatio) < .001) view.displayRatio = view.healthRatio;
      else view.displayRatio = THREE.MathUtils.damp(view.displayRatio, view.healthRatio, 13, dt);
      if (visible) view.hpFill.style.transform = 'scaleX(' + view.displayRatio + ')';
      view.hit = Math.max(0, (view.hit || 0) - dt);
      view.crystal.rotation.z = graphics.reducedMotion ? 0 : Math.sin(view.hit * 42) * view.hit * .48;
      if (view.extractor) {
        view.hammer = Math.max(0, (view.hammer || 0) - dt);
        view.extractor.rotation.z = graphics.reducedMotion || graphics.reducedEffects ? -.15 : -.15 + view.hammer * 4.1;
        view.extractor.parent.visible = view.state.health > 0;
      }
      const pulse = Math.sin(time * (2.4 + view.look.aura) + view.state.x * .15 - view.state.z * .11);
      const ringScale = view.look.radius * (1.06 + (graphics.reducedMotion ? 0 : pulse * (.03 + view.look.aura * .06)));
      view.rim.scale.set(ringScale, ringScale, ringScale * .26);
      view.channels.visible = graphics.quality !== 'low' || view.state.specialTier > 0;
      const scale = view.scale * (1 + view.hit * .13);
      view.crystal.scale.set(scale * (1 + view.hit * .16), scale * (1 - view.hit * .11), scale);
      if (view.giantFx) {
        const { floaters, fragments, core } = view.giantFx;
        const effects = !graphics.reducedMotion && !graphics.reducedEffects && graphics.particles !== 'off';
        floaters.visible = effects && view.state.health > 0 && distance < 38;
        if (floaters.visible) for (const [index, fragment] of fragments.entries()) {
          fragment.visible = graphics.particles !== 'low' || index < 4;
          const angle = index * turn / fragments.length + time * .36;
          const radius = view.look.radius * (1.02 + view.state.giantStage * .055 + index % 3 * .09);
          const height = view.height * (.23 + index % 4 * .15) + Math.sin(time * 1.28 + index) * .22;
          fragment.position.set(Math.cos(angle) * radius, height, Math.sin(angle) * radius);
          fragment.rotation.set(.4 + index, angle, time * .54 + index);
        }
        core.rotation.y = effects ? time * .44 : .16;
      }
    }
    for (let i = numbers.length - 1; i >= 0; i--) {
      const number = numbers[i];
      number.elapsed += dt;
      if (number.elapsed >= .8) {
        number.label.remove();
        numbers.splice(i, 1);
        continue;
      }
      const lift = graphics.reducedMotion ? 0 : THREE.MathUtils.smoothstep(number.elapsed, 0, .72) * 1.18;
      projectLabel(number.position, number.label, number.height + lift, graphics.collectionNumbers);
      number.label.style.opacity = String(Math.min(1, (.8 - number.elapsed) * 3.8));
    }
    for (let i = bursts.length - 1; i >= 0; i--) {
      const shard = bursts[i];
      shard.life -= dt;
      if (shard.life <= 0 || shard.y < shard.ground) {
        bursts.splice(i, 1);
        continue;
      }
      shard.x += shard.dx * dt;
      shard.y += shard.dy * dt;
      shard.z += shard.dz * dt;
      shard.dy -= 8.1 * dt;
    }
    shards.count = graphics.reducedMotion || graphics.particles === 'off' ? 0 : bursts.length;
    for (let index = 0; index < shards.count; index++) {
      const shard = bursts[index];
      const size = shard.scale * Math.min(1, shard.life * 5);
      transform.position.set(shard.x, shard.y, shard.z);
      transform.rotation.set(shard.spin + time * 3.4, time * 4.6 - index, shard.spin + time * 6);
      transform.scale.set(size * .81, size * 1.47, size);
      transform.updateMatrix();
      shards.setMatrixAt(index, transform.matrix);
      shards.setColorAt(index, glint.set(shard.color));
    }
    if (shards.count) {
      shards.instanceMatrix.needsUpdate = true;
      shards.instanceColor.needsUpdate = true;
    }
    for (let index = ripples.length - 1; index >= 0; index--) {
      const ripple = ripples[index];
      ripple.age += dt;
      if (ripple.age >= ripple.life) ripples.splice(index, 1);
    }
    shockRings.count = graphics.reducedMotion || graphics.particles === 'off' ? 0 : ripples.length;
    for (let index = 0; index < shockRings.count; index++) {
      const { x, y, z, radius, age, life, breaking, color } = ripples[index];
      const p = age / life;
      const span = 1 + p * (breaking ? 1.28 : .63);
      transform.position.set(x, y - p * .02, z);
      transform.rotation.set(0, 0, 0);
      transform.scale.set(radius * span, 1, radius * span);
      transform.updateMatrix();
      shockRings.setMatrixAt(index, transform.matrix);
      shockRings.setColorAt(index, glint.set(color).multiplyScalar((1 - p) * (breaking ? .95 : .67)));
    }
    if (shockRings.count) {
      shockRings.instanceMatrix.needsUpdate = true;
      shockRings.instanceColor.needsUpdate = true;
    }
  }

  function destroy() {
    for (const view of views.values()) disposeView(view);
    for (const number of numbers) number.label.remove();
    for (const parts of geometry.values()) for (const shape of Object.values(parts)) shape.dispose();
    for (const vein of veinMaterials.values()) vein.dispose();
    for (const mesh of [shards, shockRings]) {
      scene.remove(mesh);
      mesh.dispose();
      mesh.material.dispose();
    }
    shockShape.dispose();
    for (const material of materials.values()) material.dispose();
    rockMaterial.dispose();
    crackMaterial.dispose();
    giantCrackMaterial.dispose();
    giantSparkMaterial.dispose();
    giantCoreMaterial.dispose();
    giantEggSkin.dispose();
    giantEggGeometry.dispose();
    giantBeamMaterial.dispose();
    giantBeamGeometry.dispose();
  }

  return { sync, emit, animate, destroy, poses, get active() { return Boolean(bursts.length || ripples.length || numbers.length); } };
}
