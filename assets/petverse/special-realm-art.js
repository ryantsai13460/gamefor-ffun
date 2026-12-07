import * as THREE from './vendor/three/three.module.min.js';
import { EXPEDITION_STATION_RADIUS, SPECIAL_BIOMES } from './biomes.js?v=20261207-3';
import { GIANT_CRYSTAL_MINE, METALLIC_FORGE_SITE, PERMANENT_OBSTACLE_OFFSETS, SPECIAL_RESEARCH_SITES } from './special-biomes.js?v=20261207-3';
import { WINTER_BIOME, WINTER_LIGHT, winterHeight } from './winter-biome.js?v=20261202-7';
import { dressRealmTerrain, realmMonuments } from './special-realm-scenes.js?v=20261207-3';
import { ETERNAL_CRYSTAL_BIOME, crystalKingdomHeight } from './realm16.js?v=20261203-2';
import { CRYSTAL_TRAILS, createCrystalKingdom } from './crystal-kingdom-art.js?v=20261203-2';
import { OUTPOST_TRAILS, createResearchOutpost } from './research-site-art.js?v=20261203-5';
import { RESEARCH_REALM, outpostHeight } from './research-sites.js?v=20261203-5';
import { createGiantMineStation } from './mine-art.js?v=20261207-4';
import { createGiantMineScenery } from './giant-mine-scenery.js?v=20261207-3';

const TAU = Math.PI * 2;
const { smoothstep, lerp } = THREE.MathUtils;

function style(sky, horizon, floor, path, accent, rim, sunlight = '#fff0d8') {
  const [dark, mid, bright] = floor;
  return Object.freeze({
    floor, path, accent, rim,
    light: { sky, horizon, fog: horizon, ambient: bright, sunlight },
    strata: [mid, dark, rim]
  });
}

const styles = {
  'cybernetic-empire': style('#467e8d', '#b2d1c6', ['#374f56', '#546a68', '#90b5a2'], '#909ba0', '#9ef8dd', '#3d5462'),
  'chromatic-paradise': style('#8890c8', '#edd2dd', ['#72698a', '#9783a4', '#d0b6ce'], '#bca7c7', '#ffe6f7', '#5f6a92'),
  'galaxy-universe': style('#251e42', '#625b8b', ['#302d51', '#453b63', '#a39cc6'], '#797094', '#cca8ff', '#3c3659'),
  'elemental-kingdom': style('#78a9b9', '#c9e3cc', ['#4b6851', '#877f54', '#b8c491'], '#b8a981', '#d7efc0', '#655c59'),
  'ancient-titan-sanctuary': style('#7ca9ae', '#efdbc0', ['#655649', '#957b61', '#d0ae81'], '#bb9c70', '#ffdb9e', '#504b47'),
  'chrome-kingdom': style('#5991b0', '#dae5eb', ['#495468', '#788f9d', '#bcd9e6'], '#a1b6c6', '#e0faff', '#4e6479'),
  'golden-empire': style('#6fa2c0', '#f2dab5', ['#877046', '#b58e5d', '#e8cea2'], '#d9b481', '#ffdb94', '#785945'),
  'diamond-sanctuary': style('#6098c3', '#d7edf4', ['#527f9c', '#7ab0c5', '#d1f3fc'], '#bccdd9', '#c9ffff', '#4a6b94'),
  'titanium-universe': style('#384f74', '#94bbc0', ['#394953', '#526876', '#82afae'], '#768c99', '#a2ffea', '#445368'),
  'luminous-grove': style('#244941', '#729b90', ['#1d4439', '#316650', '#97bda3'], '#ad8c74', '#e4efad', '#375a58', '#ffe5ce'),
  'cloudstep-village': style('#6283bc', '#c8dce9', ['#3d5474', '#607da7', '#b9cfe4'], '#e3cb9c', '#ffe19b', '#465f84', '#fff0dc'),
  [GIANT_CRYSTAL_MINE.id]: style('#424859', '#928b99', ['#403a4b', '#675e6b', '#c1ab9d'], '#97806e', '#f4cf9b', '#564a5e', '#ffe3c5'),
  [ETERNAL_CRYSTAL_BIOME.id]: style('#486798', '#a9bed6', ['#384d60', '#60888e', '#a9ccc9'], '#90b5bc', '#c0fff5', '#4a5d79'),
  [RESEARCH_REALM.id]: style('#516a9d', '#bbcadb', ['#3f5369', '#718ea1', '#b9d6d5'], '#9eacb4', '#d1f9f9', '#50667d'),
  winter: style('#6685bb', '#e1d6ec', ['#b3c9df', '#d4e5ec', '#edf7ff'], '#c4d6e3', '#f9f0d8', '#556487')
};

const terrainProfiles = {
  'cybernetic-empire': [[-10, -12, 11, 6, .61], [12, -11, 6, 9, .86]],
  'chromatic-paradise': [[-8.6, -9.8, 8, 9, .94], [-13.4, 4.6, 5.7, 7.5, .43]],
  'galaxy-universe': [[8.9, -9.5, 8.1, 9.6, .42], [-12, -6, 5.4, 12.7, .49]],
  'elemental-kingdom': [[-10, -8, 5.3, 14, .87], [10.5, -5.8, 8, 8, .82]],
  'ancient-titan-sanctuary': [[-10.3, -12, 11.1, 6.5, .70], [10.7, 7.2, 6, 10, .61]],
  'chrome-kingdom': [[-9.9, -11.4, 9.9, 5.5, .62], [12, -7.8, 6, 9.5, .38]],
  'golden-empire': [[-2.4, -13, 13, 8.4, 1.20], [-13.3, -4.2, 6.3, 9.7, .66]],
  'diamond-sanctuary': [[11.9, -8.7, 6.8, 10.6, .73], [-7.9, -12, 9.1, 8.2, .92]],
  'titanium-universe': [[-12, -10.3, 5.3, 6.1, .99], [11.7, -9.5, 5.2, 8.2, .70]],
  'luminous-grove': [[-11.5, -9.5, 9.5, 8.1, .76], [7.1, -12.4, 10.2, 8.7, .92], [-11.3, 7.8, 6.7, 6.1, .31]],
  'cloudstep-village': [[-.6, -12.8, 13.5, 8.2, 1.13], [-9.1, -7.2, 10.1, 7.1, .65], [9.4, -2.7, 7.2, 8.3, .63]],
  [GIANT_CRYSTAL_MINE.id]: [[-6.1, -13.2, 10.7, 6.7, 1.04], [9.7, -10.4, 8.3, 7.2, .82]]
};

export const SPECIAL_REALM_LIGHT = Object.freeze(Object.fromEntries(SPECIAL_BIOMES.map(region => [
  region.id, region.id === WINTER_BIOME.id ? WINTER_LIGHT : styles[region.theme].light
])));

const local = (region, point) => [point.x - region.x, point.z - region.z];
const terrainRadius = region => region.radius + .5;

function floorAt(region, x, z) {
  if (region.id === WINTER_BIOME.id) return winterHeight(x, z);
  if (region.id === ETERNAL_CRYSTAL_BIOME.id) return crystalKingdomHeight(x, z);
  if (region.id === RESEARCH_REALM.id) return outpostHeight(x, z);
  const distance = Math.hypot(x, z);
  const edge = terrainRadius(region);
  if (distance > edge) return 0;
  let rise = 0;
  for (const [cx, cz, spanX, spanZ, height] of terrainProfiles[region.id]) {
    const radius = Math.hypot((x - cx) / spanX, (z - cz) / spanZ);
    rise += (1 - smoothstep(radius, 0, 1)) * height * region.altitude;
  }
  const paths = 1 - Math.max(1 - smoothstep(Math.abs(x), 1.2, 3.7),
    1 - smoothstep(Math.hypot(x - 5, z + 5), 1.9, 4.2), 1 - smoothstep(Math.hypot(x + 2.6, z + 6.5), 1.6, 3.9));
  const waves = .15 * (1 + Math.sin(x * .42 + z * .31) * Math.cos(z * .46));
  const terraceSteps = region.theme === 'golden-empire' ? .89 : region.theme === 'cloudstep-village' ? 1.53 : 0;
  const grade = terraceSteps ? lerp(Math.round(rise * terraceSteps) / terraceSteps, rise, .52) : rise;
  return (.27 + grade * (.35 + .65 * paths) + waves * paths) * (1 - smoothstep(distance, edge - 2.05, edge));
}

export function specialRealmHeight(x, z) {
  for (const region of SPECIAL_BIOMES) {
    const dx = x - region.x;
    const dz = z - region.z;
    if (dx ** 2 + dz ** 2 <= terrainRadius(region) ** 2) return floorAt(region, dx, dz);
  }
  return 0;
}

function land(region, floor, palette) {
  const sectors = 68;
  const rows = 42;
  const radius = terrainRadius(region);
  const positions = [];
  const colors = [];
  const indices = [];
  const [dark, mid, bright] = palette.floor.map(color => new THREE.Color(color));
  const tone = new THREE.Color();
  const gradient = {
    'chromatic-paradise': ['#739dc0', '#b777a3', '#b695cc', '#a79bc4'],
    'elemental-kingdom': ['#3d806d', '#ce9a68', '#939f69', '#658d9c'],
    'galaxy-universe': ['#634f8a', '#695680', '#52679c', '#493a67'],
    'luminous-grove': ['#22594f', '#386f5a', '#2c6e66', '#24585a'],
    'cloudstep-village': ['#597e9f', '#758bb5', '#7695bd', '#536c91'],
    [ETERNAL_CRYSTAL_BIOME.id]: ['#68a8a3', '#699cb5', '#646f88', '#8f87ae'],
    [RESEARCH_REALM.id]: ['#6e99a8', '#90a7b9', '#7e85a7', '#a393a9'],
    'golden-empire': ['#b9876a', '#d7ad64', '#c3955c', '#f0cf83']
  }[region.id]?.map(color => new THREE.Color(color));
  const blended = new THREE.Color();
  for (let row = 0; row <= rows; row++) {
    const distance = row / rows * radius;
    for (let sector = 0; sector < sectors; sector++) {
      const bearing = sector / sectors * TAU;
      const x = Math.cos(bearing) * distance;
      const z = Math.sin(bearing) * distance;
      const height = floor(x, z);
      const veins = .5 + .5 * Math.cos(x * .76 + z * .55 + Math.sin(z * .39) * .64);
      tone.copy(mid).lerp(dark, veins * .27 + smoothstep(distance, radius - 2.8, radius) * .12);
      if (gradient) {
        const tx = smoothstep(x + 2 * Math.sin(z * .34), -6, 6);
        const tz = smoothstep(z - 2 * Math.cos(x * .27), -8, 8);
        const top = blended.copy(gradient[0]).lerp(gradient[1], tx);
        tone.copy(gradient[2]).lerp(gradient[3], tx).lerp(top, tz).lerp(mid, .2 + veins * .26);
      }
      tone.lerp(bright, Math.min(.64, height * .14 + (1 - veins) * .23));
      positions.push(x, height, z);
      colors.push(tone.r, tone.g, tone.b);
      if (row) {
        const index = row * sectors + sector;
        const next = row * sectors + (sector + 1) % sectors;
        indices.push(index - sectors, next - sectors, next, index - sectors, next, index);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const surface = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .94 }));
  surface.receiveShadow = true;
  surface.name = region.id + '-heightfield';
  return surface;
}

function base(group, kit, radius, palette) {
  const tiers = [[radius, radius * .96, .7, -.29], [radius * .96, radius * .85, 2.7, -1.98],
    [radius * .85, radius * .63, 3.7, -5.18]];
  for (const [index, [top, bottom, depth, y]] of tiers.entries()) {
    const geometry = new THREE.CylinderGeometry(top, bottom, depth, 44, 1, true);
    const band = new THREE.Mesh(geometry, kit.paint(palette.strata[index]));
    band.position.y = y;
    band.receiveShadow = true;
    group.add(band);
  }
}

function ribbon(group, floor, palette, points, width) {
  const curve = new THREE.CatmullRomCurve3(points.map(([x, z]) => new THREE.Vector3(x, 0, z)));
  const positions = [];
  const colors = [];
  const indices = [];
  const steps = Math.ceil(curve.getLength() * 2.7);
  const columns = 6;
  const base = new THREE.Color(palette.path);
  const shoulder = new THREE.Color(palette.floor[1]);
  const highlight = new THREE.Color(palette.accent);
  const tone = new THREE.Color();
  const point = new THREE.Vector3();
  const tangent = new THREE.Vector3();
  for (let step = 0; step <= steps; step++) {
    curve.getPointAt(step / steps, point);
    curve.getTangentAt(step / steps, tangent);
    for (let column = 0; column <= columns; column++) {
      const across = (column / columns - .5) * 2;
      const half = width * (.5 + .025 * Math.sin(step * .44));
      const x = point.x + tangent.z * across * half;
      const z = point.z - tangent.x * across * half;
      positions.push(x, floor(x, z) + .036, z);
      tone.copy(base).lerp(shoulder, smoothstep(Math.abs(across), .61, 1) * .61)
        .lerp(highlight, (1 + Math.cos(x * 3.14 + z * 1.66)) * .04);
      colors.push(tone.r, tone.g, tone.b);
      if (step && column) {
        const at = step * (columns + 1) + column;
        const back = at - columns - 1;
        indices.push(at - 1, back, at, at - 1, back - 1, back);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const trail = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .91, side: THREE.DoubleSide }));
  trail.receiveShadow = true;
  group.add(trail);
}

function terrainProps(ctx) {
  const { at, kit, region, palette, batch, floor, group } = ctx;
  const { mesh, paint } = kit;
  const shade = paint(palette.floor[0], 0, .16);
  const lit = paint(palette.floor[2], .08, .22, 'polished');
  const markers = new THREE.Group();
  markers.name = 'Mineral outcrops';
  group.add(markers);
  // Leave the trail, surveyed field, and all crystal sites open. These outcrops border the island.
  for (let index = 0; index < 32; index++) {
    const bearing = index * TAU / 32;
    const radius = 15.1 + (index % 3) * .85;
    const x = Math.cos(bearing) * radius;
    const z = Math.sin(bearing) * radius;
    if (Math.abs(x) < 3.8 && z > 0) continue;
    const height = .68 + (1 + Math.sin(index * 8.34)) * .73;
    const upright = region.theme === 'diamond-sanctuary' || region.theme === 'chromatic-paradise' ? 1.6 : 1;
    mesh(markers, 'facet', shade, x, height * .18 + floor(x, z), z, .74, height * upright, .49, [.12, bearing, .19]);
    mesh(markers, 'gem', lit, x + .55, height * .28 + floor(x + .55, z), z, .20, height * .48, .25, [.24, bearing, -.26]);
  }
  batch(markers);
  for (const [x, z, radius] of PERMANENT_OBSTACLE_OFFSETS.slice(1)) {
    const pillar = at(x, z);
    mesh(pillar, 'beam', shade, 0, .23, 0, radius * .93, .46, radius * .9);
    for (let i = 0; i < 3; i++) {
      const bearing = i * TAU / 3;
      mesh(pillar, 'gem', i % 2 ? shade : lit, Math.sin(bearing) * .36, (1.32 - i * .16) * radius, Math.cos(bearing) * .40,
        radius * .47, (1.61 - i * .22) * radius, radius * .45, [.19, bearing, .27 - .16 * i]);
    }
  }
}

function returnGate(ctx) {
  const { kit, region, palette, at, label, animated, batch, obstacles } = ctx;
  const [x, z] = local(region, region.entry);
  const gate = at(x, z, 'Sunstep Return Gate');
  const { mesh, paint } = kit;
  const trim = paint(palette.accent, .31, .31);
  const stone = paint(palette.rim, .04, .34);
  mesh(gate, 'beam', stone, 0, .074, 0, 2.04, .15, 1.23, [0, Math.PI / 8, 0]);
  for (const side of [-1, 1]) {
    mesh(gate, 'beam', stone, side * 1.63, 1.33, 0, .40, 2.6, .40, [0, Math.PI / 8, 0]);
    mesh(gate, 'beam', trim, side * 1.63, .30, 0, .44, .22, .44, [0, Math.PI / 8, 0]);
    mesh(gate, 'box', trim, side * 1.63, 1.64, .35, .072, 1.53, .06);
    obstacles.push({ x: region.entry.x + side * 1.63, z: region.entry.z, radius: .46, height: 2.65 });
  }
  for (const [material, radius, depth] of [[stone, 1.63, .21], [trim, 1.59, .06]]) {
    const arc = new THREE.Mesh(new THREE.TorusGeometry(radius, depth, 7, 34, Math.PI), material);
    arc.position.set(0, 2.6, material === trim ? .17 : 0);
    gate.add(arc);
  }
  const key = mesh(gate, 'gem', trim, 0, 4.26, .17, .35, .40, .31);
  label(gate, 'Sunstep Meadow', palette.accent, 5.16, 'Return gate');
  batch(gate);
  animated.push((time, moving) => { key.rotation.y = moving ? time * .55 : .47; });
  return { ...region.entry, id: 'return-to-sunstep', type: 'travel', label: 'Return to Sunstep Meadow', radius: 2.55, group: gate };
}

function arrivalMarker({ kit, region, palette, at, label, batch }) {
  const [x, z] = local(region, region.arrival);
  const pad = at(x, z, region.label + ' arrival marker');
  const ground = kit.paint(palette.rim);
  const edge = kit.paint(palette.accent, .18, .24);
  for (const size of [1.48, 1.21]) {
    kit.mesh(pad, 'ring', edge, 0, .044, 0, size, size, size, [Math.PI / 2, 0, 0]);
  }
  const sign = at(x - 2.48, z - 1.28, region.label + ' entrance sign');
  for (const side of [-1, 1]) {
    kit.mesh(sign, 'box', ground, side * .59, .71, 0, .13, 1.33, .15);
    kit.mesh(sign, 'box', edge, side * .59, 1.48, .024, .17, .16, .19);
  }
  kit.mesh(sign, 'box', ground, 0, 1.26, 0, 1.43, .45, .16);
  kit.mesh(sign, 'box', edge, 0, 1.046, .092, 1.21, .04, .025);
  label(sign, region.label, palette.accent, 2.16, region.fieldLabel || 'Look for the marked trails');
  batch(sign);
}

function eggNursery(ctx, egg) {
  const { kit, at, label, palette, region, animated, obstacles } = ctx;
  const [x, z] = local(region, region.egg);
  const nest = at(x, z, egg.name);
  const { mesh, paint } = kit;
  const accent = paint(palette.accent, .22, .34);
  const plinth = paint(palette.rim, .04, .37);
  mesh(nest, 'beam', plinth, 0, .12, 0, 1.01, .24, 1.01, [0, Math.PI / 8, 0]);
  mesh(nest, 'beam', plinth, 0, .38, 0, .82, .28, .82, [0, Math.PI / 8, 0]);
  mesh(nest, 'ring', accent, 0, .54, 0, .80, .80, .80, [Math.PI / 2, 0, 0]);
  const shell = mesh(nest, 'soft', paint(egg.color || palette.accent, .07, .28, 'polished'), 0, 1.22, 0, .53, .73, .52);
  for (let index = 0; index < 8; index++) {
    const bearing = index * TAU / 8;
    const x = Math.cos(bearing), z = Math.sin(bearing);
    if (region.id === 'luminous-grove') {
      mesh(shell, 'soft', accent, .79 * x, -.56, .79 * z, .31, .29, .22, [-.26, bearing, x * .14]);
      mesh(shell, 'gem', accent, .72 * x, .50 + .16 * Math.cos(index * 3.14), .73 * z, .075, .10, .065);
    } else if (region.id === 'cloudstep-village') {
      mesh(shell, 'gem', accent, .88 * x, -.26, .87 * z, .17, .43, .17, [.11, bearing, x * .27]);
    } else mesh(shell, 'gem', accent, .92 * x, .14 * Math.cos(index), .91 * z, .20, .14, .20);
  }
  if (region.id === 'cloudstep-village') {
    const brass = kit.steel('#bf9362');
    mesh(shell, 'ring', brass, 0, -.42, 0, .98, .98, .98, [Math.PI / 2, 0, .08]);
    mesh(shell, 'gem', brass, 0, .99, 0, .28, .21, .27);
  }
  label(nest, egg.name, palette.accent, 2.60);
  obstacles.push({ ...region.egg, radius: .83, height: 1.93 });
  animated.push((time, moving) => {
    shell.rotation.y = moving ? time * .44 : .53;
    shell.position.y = 1.26 + (moving ? Math.sin(time * 1.45) * .064 : 0);
  });
  return { ...region.egg, id: egg.id, areaId: region.id, type: 'egg', label: egg.name,
    radius: EXPEDITION_STATION_RADIUS, group: nest };
}

function markField(ctx, sites) {
  const { kit, at, label, palette, region, group, batch, floor } = ctx;
  const { mesh, paint } = kit;
  const trim = paint(palette.accent, .12, .15);
  const ground = paint(palette.rim, .04, .25);
  const circles = new THREE.Group();
  group.add(circles);
  for (const site of sites) {
    const [x, z] = local(region, site);
    const y = floor(x, z);
    mesh(circles, 'disc', ground, x, y + .031, z, 1.34, 1, 1.34);
    mesh(circles, 'ring', trim, x, y + .041, z, 1.21, 1.21, 1.21, [Math.PI / 2, 0, 0]);
  }
  batch(circles);
  const marker = at(-4.5, 7.3, 'Crystal Field Marker');
  mesh(marker, 'beam', ground, 0, .65, 0, .123, 1.29, .123, [0, 0, -.11]);
  mesh(marker, 'gem', trim, .11, 1.39, 0, .29, .31, .23);
  return label(marker, region.fieldLabel || 'Peppermint Fields', palette.accent, 2.17);
}

function researchStation(ctx, site) {
  const { kit, at, label, palette, region, animated, obstacles, batch } = ctx;
  const [x, z] = local(region, site);
  const console = at(x, z, site.label);
  console.rotation.y = -.36;
  const { mesh, paint } = kit;
  const housing = kit.steel(palette.floor[0]);
  const trim = paint(palette.path, .09, .31);
  const emission = paint(palette.accent, .32, .21, 'polished');
  mesh(console, 'beam', housing, 0, .115, 0, .68, .23, .64, [0, Math.PI / 8, 0]);
  mesh(console, 'box', housing, 0, .56, -.12, .67, .87, .61, [-.20, 0, 0]);
  mesh(console, 'box', trim, 0, 1.08, .14, 1.06, .27, .68, [.24, 0, 0]);
  mesh(console, 'box', trim, 0, 1.38, -.13, .83, .56, .15, [.23, 0, 0]);
  mesh(console, 'box', emission, 0, 1.41, -.046, .66, .37, .021, [.23, 0, 0]);
  for (let key = 0; key < 5; key++) {
    mesh(console, 'box', key % 3 ? housing : emission, (key - 2) * .145, 1.219, .31, .125, .033, .13, [.24, 0, 0]);
  }
  const specimen = mesh(console, 'gem', emission, .36, 1.89, -.11, .23, .31, .23);
  mesh(console, 'ring', trim, .36, 1.74, -.11, .35, .35, .35, [Math.PI / 2, 0, 0]);
  label(console, site.label, palette.accent, 2.55);
  batch(console);
  animated.push((time, moving) => {
    specimen.position.y = 1.89 + (moving ? Math.sin(time * 1.31) * .074 : 0);
    specimen.rotation.y = moving ? time * .43 : .38;
  });
  obstacles.push({ x: site.x, z: site.z, radius: .64, height: 1.92 });
  return { ...site, group: console };
}

function metallicForge({ kit, at, label, animated, batch, region, obstacles }) {
  const site = METALLIC_FORGE_SITE;
  const [x, z] = local(region, site);
  const forge = at(x, z, site.label);
  const steel = kit.steel('#617890', true);
  const edge = kit.steel('#b5d2dc', true);
  const copper = kit.paint('#c89772', .18, .24, 'polished');
  const heat = new THREE.MeshBasicMaterial({ color: '#ffb67b' });
  kit.mesh(forge, 'beam', steel, 0, .17, -.85, 1.34, .34, 1.06);
  kit.mesh(forge, 'box', edge, 0, .53, -.71, 1.99, .39, .95);
  kit.mesh(forge, 'beam', steel, 0, 1.01, -.73, .53, .69, .42);
  kit.mesh(forge, 'box', edge, .05, 1.37, -.69, 1.34, .24, .62);
  kit.mesh(forge, 'box', heat, .1, 1.49, -.68, .56, .05, .34);
  for (const side of [-1, 1]) {
    kit.mesh(forge, 'box', steel, side * 1.01, 1.54, -1.3, .22, 2.81, .38);
    kit.mesh(forge, 'box', copper, side * 1.01, 2.79, -1.28, .28, .2, .47);
    kit.mesh(forge, 'ring', edge, side * 1.01, 1.55, -1.08, .23, .23, .23);
  }
  kit.mesh(forge, 'box', steel, 0, 2.90, -1.30, 2.25, .28, .42);
  kit.mesh(forge, 'box', copper, 0, 2.73, -1.04, 1.44, .11, .20);
  const worked = kit.mesh(forge, 'gem', heat, 0, 1.60, -.74, .11, .09, .11);
  label(forge, site.label, '#d8f7ff', 3.59, 'Refine a Metallic finish');
  batch(forge);
  animated.push((time, moving) => {
    worked.rotation.y = moving ? time * .7 : .29;
    worked.position.y = moving ? 1.63 + Math.cos(time * 1.8) * .028 : 1.63;
  });
  obstacles.push({ x: site.x, z: site.z - .83, radius: .93, height: 2.7 });
  return { ...site, group: forge };
}

function buildRealm({ region, group, kit, batch, label, obstacles, animated, floor, palette }) {
  function at(x, z, name = '') {
    const anchored = new THREE.Group();
    anchored.position.set(x, floor(x, z), z);
    anchored.name = name;
    group.add(anchored);
    return anchored;
  }
  return { region, group, kit, batch, label, obstacles, animated, floor, palette, at };
}

export function createSpecialRealms(kit, { groupAt, label, batch, sites, eggs, winterScenery }) {
  const interactables = [];
  const obstacles = [];
  const fieldViews = new Map();
  const markers = new Map();
  const scenes = [];
  for (const region of SPECIAL_BIOMES) {
    const group = groupAt(region.x, 0, region.z);
    group.position.y = 0;
    group.name = region.id;
    group.visible = false;
    const palette = styles[region.theme];
    const floor = (x, z) => floorAt(region, x, z);
    group.add(land(region, floor, palette));
    base(group, kit, terrainRadius(region), palette);
    const localSites = sites.filter(site => site.areaId === region.id);
    const animated = [];
    const ctx = buildRealm({ region, group, kit, batch, label, obstacles, animated, floor, palette });
    const gate = returnGate(ctx);
    arrivalMarker(ctx);
    interactables.push(gate);
    const open = markField(ctx, localSites);
    fieldViews.set(region.id, { open, gate: gate.group, gateLocation: gate });

    let ownScenery;
    if (region.id === ETERNAL_CRYSTAL_BIOME.id) {
      CRYSTAL_TRAILS.forEach((points, index) => ribbon(group, floor, palette, points, index === 0 ? 2.14 : 1.64));
      ownScenery = createCrystalKingdom(ctx);
      obstacles.push(...ownScenery.obstacles);
      interactables.push(...ownScenery.interactables, researchStation(ctx, SPECIAL_RESEARCH_SITES['research-crystals']));
      for (const [id, marker] of ownScenery.markers) markers.set(id, marker);
    } else if (region.id === RESEARCH_REALM.id) {
      OUTPOST_TRAILS.forEach((points, index) => ribbon(group, floor, palette, points, index === 0 ? 2.45 : 1.52));
      const outpost = createResearchOutpost(ctx);
      interactables.push(...outpost.interactables);
      obstacles.push(...outpost.obstacles);
      const egg = eggs.find(item => item.id === region.eggId);
      if (egg) interactables.push(eggNursery(ctx, egg));
    } else if (region.id === GIANT_CRYSTAL_MINE.id) {
      const station = createGiantMineStation(ctx);
      interactables.push(...station.interactables);
      obstacles.push(...station.obstacles);
      ribbon(group, floor, palette, [local(region, region.entry), [0, 9.6], [.4, 4.1], [0, .1], [-.3, -6.8]], 2.65);
      ribbon(group, floor, palette, [[0, 8.1], [2.95, 7.75], [5.7, 10.62]], 1.72);
      ribbon(group, floor, palette, [[.1, 3.4], [-4.3, 2.1], [-6.4, -.1], [-7.3, -3.45]], 1.81);
      createGiantMineScenery(ctx);
      terrainProps(ctx);
    } else if (region.id === WINTER_BIOME.id) {
      ownScenery = winterScenery?.({ ...ctx, sites: localSites });
      if (ownScenery) {
        obstacles.push(...ownScenery.obstacles);
        interactables.push(...ownScenery.interactables);
      }
    } else {
      const [ax, az] = local(region, region.arrival);
      ribbon(group, floor, palette, [local(region, region.entry), [ax, az], [1.05, 6.9], [.9, .65], local(region, region.egg)], 2.08);
      ribbon(group, floor, palette, [[.6, 2], [-1.42, -.82], local(region, region.survey)], 1.56);
      const [x, z] = PERMANENT_OBSTACLE_OFFSETS[0];
      const monument = ctx.at(x, z, region.survey.label);
      realmMonuments[region.id]({ ...ctx, monument });
      batch(monument);
      terrainProps(ctx);
      dressRealmTerrain(ctx);
      obstacles.push(...PERMANENT_OBSTACLE_OFFSETS.map(([dx, dz, radius, height]) => ({
        x: region.x + dx, z: region.z + dz, radius, height
      })));
      const egg = eggs.find(item => item.id === region.eggId);
      if (egg) interactables.push(eggNursery(ctx, egg));
      const research = Object.values(SPECIAL_RESEARCH_SITES).find(site => site.areaId === region.id);
      if (research) interactables.push(researchStation(ctx, research));
      if (region.id === METALLIC_FORGE_SITE.areaId) interactables.push(metallicForge(ctx));
    }
    scenes.push({ region, group, animated, ownScenery });
  }
  function updateScenery(time, graphics, position, progress) {
    for (const { region, group, animated, ownScenery } of scenes) {
      group.visible = !position || Math.hypot(position.x - region.x, position.z - region.z) < 34;
      if (!group.visible) continue;
      for (const animation of animated) animation(time, !graphics.reducedMotion, position);
      ownScenery?.updateScenery(time, graphics, position, progress);
    }
  }
  return { interactables, obstacles, fieldViews, updateScenery, markers };
}
