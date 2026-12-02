import * as THREE from './vendor/three/three.module.min.js';

const TAU = Math.PI * 2;
const layouts = {
  blossom: {
    ground: ['#6c9e78', '#84b58e', '#adc785'], strata: ['#624f68', '#826273'],
    trail: '#d2b897', border: '#ecd4a6', accent: '#f4b7bf', copper: '#925b73',
    route: [[0, 15], [0, 9], [0, 4], [2.85, .75], [5.85, -1.4], [5, -5]],
    ridge: [[-13, -8, 7.8, 7, 2.4], [8, -13, 9, 6, 2.1], [11, 9, 5, 6, 1.15]]
  },
  jungle: {
    ground: ['#547f63', '#3f906f', '#83a262'], strata: ['#36485a', '#4d6861'],
    trail: '#9aa47c', border: '#677c66', accent: '#80e2ae', copper: '#3a7168',
    route: [[0, 15], [-2.95, 10.5], [-1.8, 5], [1.1, 1.3], [4.1, -.5], [5, -5]],
    ridge: [[-13, -6, 6, 11, 3.2], [7, -14, 9, 5.5, 3.9], [12.7, 7, 5.4, 8.2, 3.0]]
  },
  desert: {
    ground: ['#c89568', '#e3b17a', '#f3ce91'], strata: ['#7c5362', '#ab6c64'],
    trail: '#f2ca93', border: '#cc9068', accent: '#ffc67c', copper: '#93615a',
    route: [[0, 15], [4.9, 10.5], [3.4, 6.7], [-.85, 3.3], [1.8, -.75], [5, -5]],
    ridge: [[-10, 6, 8, 5, 2.05], [1, -14, 14, 5.5, 3.15], [13, -2, 5.8, 11, 2.65]]
  },
  mountain: {
    ground: ['#b4ccdf', '#dbe4ee', '#f2f6fc'], strata: ['#566782', '#76859e'],
    trail: '#b2cad6', border: '#dde7f1', accent: '#a9ebfa', copper: '#5a7a9a',
    route: [[0, 15], [3.6, 10.5], [4, 6.6], [1.4, 3.25], [2.1, -.9], [5, -5]],
    ridge: [[-12, -8, 7.6, 8, 5.0], [2.5, -15, 9.7, 7.25, 5.65], [12, 2.6, 7.1, 11, 3.5]]
  }
};

export const OVERWORLD_LIGHT = Object.freeze({
  'blossom-gardens': { sky: '#91b4dd', horizon: '#fce4db', fog: '#e7c6c9', ambient: '#fff0ed', sunlight: '#ffe3c2' },
  'emerald-jungle': { sky: '#6aafbc', horizon: '#d9f0ce', fog: '#a7cca9', ambient: '#e2f3cd', sunlight: '#eff2c1' },
  'amber-desert': { sky: '#87afd2', horizon: '#f9d7b0', fog: '#efc8a3', ambient: '#fff1cf', sunlight: '#ffe0ae' },
  'frostveil-mountains': { sky: '#8fb7dd', horizon: '#eff0fc', fog: '#d6e7f4', ambient: '#ecf6ff', sunlight: '#f3effe' }
});

const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
const smooth = (low, high, value) => THREE.MathUtils.smoothstep(value, low, high);
const anchorCache = new WeakMap();

function terrainRadius(region) {
  return region.radius + .5;
}

function localPoint(region, point) {
  return [point.x - region.x, point.z - region.z];
}

function anchorsFor(region) {
  if (!anchorCache.has(region)) {
    anchorCache.set(region, [localPoint(region, region.arrival), localPoint(region, region.egg),
      region.entry ? localPoint(region, region.entry) : [0, 16]]);
  }
  return anchorCache.get(region);
}

function sampleFloor(region, x, z, anchors) {
  const layout = layouts[region.theme];
  const radius = terrainRadius(region);
  const distance = Math.hypot(x, z);
  if (!layout || distance >= radius) return 0;
  let floor = .25;
  for (const [cx, cz, spreadX, spreadZ, height] of layout.ridge) {
    const slope = 1 - ((x - cx) / spreadX) ** 2 - ((z - cz) / spreadZ) ** 2;
    if (slope > 0) floor += height * slope ** 2.1;
  }
  if (region.theme === 'desert') floor += .45 * (1 + Math.sin(x * .67 + z * .22 + Math.sin(z * .35)));
  if (region.theme === 'mountain') floor += .39 * (1 + Math.cos(z * .39 - x * .18));
  if (region.theme === 'jungle') floor += .15 * (1 + Math.cos(x * .87 + z * .23));
  let blend = 1;
  for (const [ax, az] of anchors) blend = Math.min(blend, smooth(2.2, 6.2, Math.hypot(ax - x, az - z)));
  if (region.theme === 'mountain') {
    const basin = Math.hypot((x - 8.6) / 2.28, (z - 7.25) / 3.53);
    blend = Math.min(blend, smooth(1, 1.73, basin));
  }
  return (.18 + (floor - .18) * blend) * (1 - smooth(radius - 2, radius, distance));
}

export function overworldHeight(x, z, biomes) {
  for (const region of biomes) {
    const dx = x - region.x;
    const dz = z - region.z;
    if (dx * dx + dz * dz < terrainRadius(region) ** 2) return sampleFloor(region, dx, dz, anchorsFor(region));
  }
  return 0;
}

function groundGeometry(radius, floor, layout, theme) {
  const sectors = 80;
  const rows = 42;
  const vertices = [];
  const indices = [];
  const colors = [];
  const [shade, midtone, high] = layout.ground.map(color => new THREE.Color(color));
  const rim = new THREE.Color(layout.strata[1]);
  const shadeAt = new THREE.Color();
  for (let row = 0; row <= rows; row++) {
    const distance = row / rows * (radius + .27);
    for (let sector = 0; sector < sectors; sector++) {
      const angle = sector / sectors * TAU;
      const x = Math.cos(angle) * distance;
      const z = Math.sin(angle) * distance;
      const rise = floor(x, z);
      vertices.push(x, rise, z);
      const noise = .5 + .5 * Math.sin(x * .37 + Math.cos(z * .32) + Math.sin((x + z) * .46) * .4);
      shadeAt.copy(midtone).lerp(shade, noise * .35).lerp(high, clamp(rise * .16 + (1 - noise) * .22, 0, .77));
      if (theme === 'desert') shadeAt.lerp(shade, .17 * (1 + Math.sin(x * .73 + z * .27)));
      if (theme === 'blossom') shadeAt.lerp(high, .16 * (1 + Math.cos(z * .52 - x * .52)));
      shadeAt.lerp(rim, smooth(radius - 1.25, radius + .26, distance) * .41);
      colors.push(shadeAt.r, shadeAt.g, shadeAt.b);
      if (row === 0) continue;
      const at = row * sectors + sector;
      const next = row * sectors + (sector + 1) % sectors;
      indices.push(at - sectors, next - sectors, next, at - sectors, next, at);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function landscapedTrail(parent, layout, floor, points, width, offset = .03) {
  const curve = new THREE.CatmullRomCurve3(points.map(([x, z]) => new THREE.Vector3(x, 0, z)));
  const rows = Math.ceil(curve.getLength() * 2.7);
  const columns = 6;
  const vertices = [];
  const indices = [];
  const colors = [];
  const road = new THREE.Color(layout.trail);
  const edge = new THREE.Color(layout.border);
  const roadColor = new THREE.Color();
  for (let row = 0; row <= rows; row++) {
    const span = row / rows;
    const point = curve.getPointAt(span);
    const direction = curve.getTangentAt(span);
    for (let column = 0; column <= columns; column++) {
      const side = column / columns * 2 - 1;
      const breadth = side * (.5 + .03 * Math.cos(row * .42)) * width;
      const x = point.x + direction.z * breadth;
      const z = point.z - direction.x * breadth;
      vertices.push(x, floor(x, z) + offset, z);
      roadColor.copy(road).lerp(edge, .7 * Math.abs(side) ** 4 + .11 * Math.sin((x + z) * 4.4));
      colors.push(roadColor.r, roadColor.g, roadColor.b);
      if (row && column) {
        const at = row * (columns + 1) + column;
        const previous = at - columns - 1;
        indices.push(at - 1, previous, at, at - 1, previous - 1, previous);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .97, side: THREE.DoubleSide });
  const trail = new THREE.Mesh(geometry, material);
  trail.receiveShadow = true;
  parent.add(trail);
  return trail;
}

function seededRandom(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 0x100000000;
  };
}

function artContext({ region, group, kit, floor, sites, batch, label, obstacles, animated }) {
  const layout = layouts[region.theme];
  const random = seededRandom(region.id.length * 11479);
  const decor = new THREE.Group();
  decor.name = `${region.id}-foliage`;
  group.add(decor);
  const safe = [
    ...anchorsFor(region).map(([x, z]) => [x, z, 2.75]),
    ...layout.route.map(([x, z]) => [x, z, 1.9]),
    ...sites.map(site => [site.x - region.x, site.z - region.z, 1.95])
  ];
  function at(x, z, name = '') {
    const parent = new THREE.Group();
    parent.position.set(x, floor(x, z), z);
    parent.name = name;
    group.add(parent);
    return parent;
  }
  function prop(shape, color, x, y, z, w, h, d, rotation) {
    return kit.mesh(decor, shape, color, x, y + floor(x, z), z, w, h, d, rotation);
  }
  function block(x, z, radius, height) {
    obstacles.push({ x: region.x + x, z: region.z + z, radius, height });
    safe.push([x, z, radius + 1.25]);
  }
  function scatter(quantity, radius, plant) {
    for (let index = 0; index < quantity; index++) {
      const angle = index * 2.39996 + random() * .32;
      const distance = Math.sqrt(random()) * radius;
      const x = Math.cos(angle) * distance;
      const z = Math.sin(angle) * distance;
      if (!safe.some(([ax, az, reserve]) => Math.hypot(ax - x, az - z) < reserve)) plant(x, z, index);
    }
  }
  return { region, group, kit, layout, floor, decor, random, at, prop, block, scatter, batch, label, animated };
}

function lamp(ctx, host, x, z, height, stone, color) {
  const { mesh, paint } = ctx.kit;
  mesh(host, 'beam', stone, x, height * .4, z, .10, height * .8, .10);
  mesh(host, 'box', stone, x, height * .82, z, .43, .13, .43);
  mesh(host, 'soft', paint(color, .28, .07), x, height * .98, z, .13, .19, .13);
  mesh(host, 'cone', stone, x, height * 1.15, z, .27, .22, .27, [0, Math.PI / 4, 0]);
}

function wall(ctx, host, x, y, z, width, color) {
  const { mesh } = ctx.kit;
  for (let row = 0; row < 3; row++) {
    for (let index = 0; index < 6; index++) {
      mesh(host, 'box', color, x + (index - 2.5 + row % 2 * .24) * width / 6,
        y + row * .38, z + (index % 3) * .045, width / 6 - .048, .34, .54, [0, 0, Math.sin(index * 2 + row) * .025]);
    }
  }
}

function water(ctx, x, z, rx, rz, color, trim, name, frozen = false) {
  const { mesh, paint } = ctx.kit;
  const pool = ctx.at(x, z, name);
  mesh(pool, 'beam', trim, 0, .035, 0, rx + .25, .18, rz + .28);
  mesh(pool, 'disc', paint(color, .07, .22, frozen ? 'polished' : 'soft'), 0, .14, 0, rx, 1, rz);
  if (frozen) return pool;
  const rings = [];
  for (let index = 0; index < 3; index++) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1, .012, 4, 31), new THREE.MeshBasicMaterial({
      color: '#f0f9eb', transparent: true, opacity: .12, depthWrite: false
    }));
    ring.rotation.x = -Math.PI / 2;
    ring.position.set((index - 1) * rx * .29, .16, (index % 2 - .5) * rz * .27);
    pool.add(ring);
    rings.push(ring);
  }
  ctx.animated.push((time, moving) => rings.forEach((ring, index) => {
    const phase = moving ? (time * (.26 + .04 * index) + index * .33) % 1 : .42 + index * .16;
    ring.scale.set(.27 + phase * rx * .29, .18 + phase * rz * .35, 1);
    ring.material.opacity = (1 - phase) * .25;
  }));
  return pool;
}

function blossomGarden(ctx) {
  const { mesh, paint } = ctx.kit;
  const teaHouse = ctx.at(-5.2, -13.2, 'Petal Observatory');
  mesh(teaHouse, 'beam', '#d0b4a9', 0, .20, 0, 3.3, .42, 2.9);
  mesh(teaHouse, 'beam', '#efd4bd', 0, .41, 0, 3.0, .23, 2.66);
  for (let index = 0; index < 8; index++) {
    const angle = index * TAU / 8 + Math.PI / 8;
    const x = Math.cos(angle) * 2.25;
    const z = Math.sin(angle) * 2.05;
    mesh(teaHouse, 'beam', '#ae6174', x, 1.8, z, .17, 2.6, .17).castShadow = true;
    mesh(teaHouse, 'beam', '#e3a399', x, 2.73, z, .25, .20, .25);
    if (index % 2 === 0) lamp(ctx, teaHouse, x * .71, z * .71, 1.23, '#a4667e', '#ffe0b7');
  }
  mesh(teaHouse, 'cone', '#ad637e', 0, 3.42, 0, 3.08, 1.88, 2.68).castShadow = true;
  mesh(teaHouse, 'cone', '#d88d96', 0, 3.81, 0, 2.36, 1.36, 2.10);
  mesh(teaHouse, 'gem', paint('#ffd5a2', .18), 0, 4.64, 0, .32, .52, .31);
  ctx.label(teaHouse, 'Petal Observatory', '#f7c9cb', 5.50);
  ctx.block(-5.2, -13.2, 2.85, 4.94);
  ctx.batch(teaHouse);

  for (const [x, z] of [[-11, 12], [12, -10], [-12, -3], [10.5, 8.6]]) {
    ctx.prop('beam', '#82616a', x, 1.63, z, .29, 3.3, .32, [-.05, z, -.13]).castShadow = true;
    for (let crown = 0; crown < 6; crown++) {
      const angle = crown * TAU / 6 + x;
      const breadth = 1.16 + crown % 3 * .19;
      ctx.prop('soft', ['#c87591', '#efa7b7', '#ffd2cb'][crown % 3], x + Math.cos(angle) * 1.08,
        3.02 + (crown % 3) * .54, z + Math.sin(angle) * 1.12, breadth, .72, 1.14, [0, angle, .14]);
    }
    ctx.block(x, z, .52, 4.85);
  }

  const pond = water(ctx, 11.55, .8, 2.4, 3.1, '#73c0bc', '#9cae82', 'Koi Terrace');
  for (const [x, z, age] of [[-.78, 1.12, 0], [.65, -.9, .4], [-1.04, -.22, 1.8]]) {
    mesh(pond, 'disc', '#79ad89', x, .17, z, .37, 1, .31, [0, age, 0]);
    mesh(pond, 'soft', '#ffd2d6', x - .07, .22, z, .15, .08, .17);
  }
  ctx.batch(pond);
  const planter = (x, z, index) => {
    const angle = index * 2.1;
    const size = .34 + ctx.random() * .20;
    ctx.prop('disc', '#76a580', x, .011, z, size, 1, size * .86, [0, angle, 0]);
    ctx.prop('beam', '#6c946d', x, .16, z, .031, .32, .031, [.15, angle, .16]);
    for (let petal = 0; petal < 3; petal++) {
      const blade = angle + petal * TAU / 3;
      ctx.prop('bead', ['#f3c0bc', '#e68da7', '#f3d39d'][index % 3],
        x + Math.cos(blade) * .135, .35, z + Math.sin(blade) * .13, .17, .085, .14);
    }
    ctx.prop('bead', '#f4dba5', x, .40, z, .085, .05, .09);
  };
  ctx.scatter(104, 19.2, planter);
  for (const [x, z, radius] of [[11.6, .8, 3.45], [-5.2, -13.2, 3.82], [-10.95, 12, 1.45]]) {
    for (let index = 0; index < 9; index++) {
      const angle = index * TAU / 9;
      planter(x + Math.cos(angle) * radius, z + Math.sin(angle) * radius, index + 10);
    }
  }
  for (const x of [-2.7, 2.7]) {
    for (const z of [11.1, 8.4, 5.3, 2.35]) {
      const garden = ctx.at(x, z + (x > 0 ? .34 : 0));
      mesh(garden, 'beam', '#a68c78', 0, .12, 0, .89, .25, .96);
      mesh(garden, 'soft', '#7da983', 0, .38, 0, .70, .33, .78);
      lamp(ctx, garden, 0, 0, .9, '#836b69', '#ffe2a5');
      ctx.batch(garden);
    }
  }
}

function emeraldJungle(ctx) {
  const { mesh, paint } = ctx.kit;
  const shrine = ctx.at(-5.7, -13.3, 'Rainkeeper Ruins');
  for (let step = 0; step < 5; step++) {
    mesh(shrine, 'box', ['#59706a', '#688476'][step % 2], 0, .24 + step * .42, -.13 * step,
      6.9 - step * 1.02, .46, 4.35 - step * .59);
  }
  wall(ctx, shrine, 0, .28, 2.1, 5.0, '#7c8b73');
  for (const side of [-1, 1]) {
    for (let index = 0; index < 6; index++) {
      mesh(shrine, 'box', ['#749078', '#6a8973'][index % 2], side * 2.16, 1.45 + index * .47, .8,
        .94, .42, 1.13, [0, (index % 3 - 1) * .11, side * .043]);
    }
    mesh(shrine, 'cone', '#456f67', side * 2.16, 4.61, .80, .76, 1.87, .79);
    mesh(shrine, 'gem', paint('#b3e4ae', .36, .16), side * 2.16, 4.23, 1.34, .26, .31, .16);
    for (let branch = 0; branch < 5; branch++) {
      const z = 1.68 - branch * .27;
      mesh(shrine, 'soft', '#557c54', side * (2.07 + branch * .12), 2.05 + Math.cos(branch) * .22,
        z, .45, .11, .22, [.1, .86 * branch, .28]);
    }
  }
  mesh(shrine, 'box', '#506961', 0, 4.34, .56, 3.95, .42, .92);
  mesh(shrine, 'gem', paint('#85d2ad', .30, .19), 0, 5.22, .70, .54, .75, .29);
  ctx.label(shrine, 'Rainkeeper Ruins', '#b4ebc4', 6.35);
  ctx.block(-5.7, -13.3, 3.6, 5.8);
  ctx.batch(shrine);

  const path = [[12.4, -10.5], [11.6, -7.5], [10.8, -3.1], [12.3, .35], [12.9, 4.2], [14.6, 7.9], [13.4, 11.45]];
  landscapedTrail(ctx.group, { trail: '#75b2a1', border: '#527e71' }, ctx.floor, path, 2.55, .062);
  landscapedTrail(ctx.group, { trail: '#81cabc', border: '#6ba494' }, ctx.floor, path, 1.38, .078);
  const fall = ctx.at(12.4, -10.6, 'Emerald Run');
  for (let index = 0; index < 6; index++) {
    const x = (index % 3 - 1) * 1.35;
    const z = -1.25 + Math.floor(index / 3) * .83;
    const height = 1.65 + (index % 4) * .54;
    mesh(fall, 'facet', ['#648481', '#4b6b75'][index % 2], x, height * .53, z,
      1.22, height, .90, [.29, index, .16]);
  }
  const waterSheet = new THREE.Mesh(new THREE.PlaneGeometry(1.46, 3.15, 1, 1),
    new THREE.MeshStandardMaterial({ color: '#a5e3c9', emissive: '#85d3ba', emissiveIntensity: .23, opacity: .81,
      transparent: true, depthWrite: false, side: THREE.DoubleSide, roughness: .34 }));
  waterSheet.position.set(.05, 1.57, .26);
  waterSheet.rotation.x = -.14;
  fall.add(waterSheet);
  ctx.animated.push((time, moving) => {
    waterSheet.material.opacity = moving ? .78 + .06 * Math.sin(time * 3.3) : .82;
  });
  for (let index = 0; index < 6; index++) {
    mesh(fall, 'soft', '#d3ecd3', (index - 2.5) * .31, .16 + index % 2 * .12,
      .92 + index % 2 * .29, .34, .12, .31);
  }
  ctx.block(12.4, -11.0, 2.05, 4.0);
  ctx.batch(fall);

  for (const [x, z, height] of [[-10.5, 7.9, 8.4], [8, 11.8, 7.7], [-13, -3.1, 9.2], [11.3, -9.0, 8.6],
    [-2.9, -15.9, 8.1], [4.5, -16.6, 7.65], [-16, 4.6, 7.3]]) {
    ctx.prop('beam', '#5c6656', x, height * .42, z, .68, height * .84, .56, [.055, z, -.17]).castShadow = true;
    ctx.prop('beam', '#786957', x + .24, height * .26, z, .47, height * .54, .43, [0, x, .2]);
    for (let index = 0; index < 3; index++) {
      const angle = (index + x) * TAU / 3;
      ctx.prop('beam', '#5e6c53', x + Math.cos(angle) * .55, .48, z + Math.sin(angle) * .60,
        .20, 1.42, .26, [Math.sin(angle) * .82, angle, -Math.cos(angle) * .82]);
    }
    for (let crown = 0; crown < 8; crown++) {
      const angle = crown * TAU / 8;
      ctx.prop('soft', ['#41846f', '#50977a', '#709e70'][crown % 3],
        x + Math.sin(angle) * 1.68 + .4, height * .83 + Math.sin(crown * 2) * .98,
        z + Math.cos(angle) * 1.51, 1.83, .78, 1.54, [.15, angle, -.21]);
    }
    ctx.block(x, z, .74, height);
  }
  ctx.scatter(88, 19.7, (x, z, index) => {
    const size = .64 + ctx.random() * .42;
    for (let leaf = 0; leaf < 4; leaf++) {
      const angle = index + leaf * TAU / 4;
      ctx.prop('round', ['#70a978', '#8ab47e', '#64a18a'][index % 3],
        x + Math.cos(angle) * .24, .29 * size, z + Math.sin(angle) * .25,
        .14 * size, .12 * size, .39 * size, [-.54, Math.PI / 2 - angle, .21]);
    }
    if (index % 8 === 0) ctx.prop('gem', paint('#aee4a4', .21, .10), x, .41, z, .10, .27, .11, [.14, index, -.16]);
  });
}

function amberDesert(ctx) {
  const { mesh, paint } = ctx.kit;
  const observatory = ctx.at(-.3, -13.65, 'Sunstone Observatory');
  observatory.rotation.y = -.12;
  for (let step = 0; step < 4; step++) {
    mesh(observatory, 'beam', ['#b77e65', '#e0ae86'][step % 2], 0, .21 + step * .31, 0,
      4.6 - step * .61, .34, 3.40 - step * .34, [0, Math.PI / 8, 0]);
  }
  for (const side of [-1, 1]) {
    for (let row = 0; row < 5; row++) {
      mesh(observatory, 'box', ['#c8926d', '#e0af85', '#cd916e'][row % 3],
        side * (2.51 - row * .06), 1.54 + row * .50, .65, .82, .51, 1.42, [0, .04 * row, .02 * side]);
    }
    mesh(observatory, 'facet', '#ecba83', side * 2.30, 4.34, .65, .59, 1.24, .79);
    mesh(observatory, 'gem', paint('#ffce83', .27, .17), side * 2.33, 3.55, 1.40, .22, .40, .16);
  }
  for (const [radius, tube, color, angle] of [[2.25, .115, '#a96962', 0], [1.73, .085, '#e5ba83', .27],
    [1.38, .06, '#f0cf9d', -.44]]) {
    const orbit = new THREE.Mesh(new THREE.TorusGeometry(radius, tube, 6, 42), paint(color, .13, .34));
    orbit.position.y = 4.13;
    orbit.rotation.set(angle, angle * 1.2, .15);
    observatory.add(orbit);
  }
  const sphere = mesh(observatory, 'gem', paint('#f7c37d', .32, .35, 'polished'), 0, 4.13, 0, .65, .87, .62);
  ctx.animated.push((time, moving) => { sphere.rotation.y = moving ? time * .25 : .34; });
  ctx.label(observatory, 'Sunstone Observatory', '#ffcf91', 7.05);
  ctx.block(-.3, -13.65, 3.38, 6.45);
  ctx.batch(observatory);

  for (const [x, z, scale] of [[-14.6, -9.1, 1.11], [-15.6, -.88, .83], [10, -15, .73], [14, -8.15, 1.16],
    [15.5, 4.45, 1.08], [-14, 9.05, .88]]) {
    for (let row = 0; row < 6; row++) {
      const shape = 2.1 - row * .235 + Math.sin(row * 3 + x) * .21;
      ctx.prop('facet', ['#ae786b', '#c38e73', '#dcab7d', '#b97d6c'][row % 4],
        x + row * .13, (.59 + row * .79) * scale, z - row * .10,
        shape * scale, (.74 + Math.cos(row) * .08) * scale, shape * scale * .87, [.035, x + row * .17, .09]);
    }
    ctx.block(x, z, 1.45 * scale, 5.3 * scale);
  }
  const shelter = ctx.at(-10.85, 9.95, 'Amber Trail Shelter');
  shelter.rotation.y = .22;
  for (const side of [-1, 1]) {
    mesh(shelter, 'beam', '#956756', side * 1.57, 1.12, 0, .105, 2.23, .11);
    mesh(shelter, 'beam', '#956756', side * 1.57, .96, -1.28, .105, 1.92, .11);
  }
  mesh(shelter, 'box', '#ba7565', 0, 2.15, -.64, 3.64, .14, 1.81, [.13, 0, 0]);
  mesh(shelter, 'box', '#e5b185', 0, 1.59, -.64, 2.96, .56, .06);
  mesh(shelter, 'box', '#a97462', 0, .45, -.48, 1.56, .19, .55);
  ctx.batch(shelter);
  ctx.scatter(82, 19.9, (x, z, index) => {
    const size = .21 + ctx.random() * .29;
    if (index % 4) {
      ctx.prop('facet', ['#c29c75', '#c18571', '#e5ac7a'][index % 3], x, .13 * size, z,
        size, .48 * size, size * .77, [index, z, .37]);
      return;
    }
    for (let frond = 0; frond < 5; frond++) {
      const angle = frond * TAU / 5 + index;
      ctx.prop('gem', ['#75886b', '#8a9270'][frond % 2], x + Math.cos(angle) * .22, .27,
        z + Math.sin(angle) * .22, .09, .55, .11, [Math.sin(angle) * .61, angle, -Math.cos(angle) * .67]);
    }
  });
}

function alpinePeak(ctx, x, z, radius, height, angle) {
  const peak = ctx.at(x, z, 'Frostveil ridge');
  const rock = new THREE.Color('#7d8eac');
  const light = new THREE.Color('#a5b9cc');
  const snow = new THREE.Color('#edf5fd');
  const ice = new THREE.Color('#c1dce9');
  const levels = [
    [1, 0], [.80, .22], [.53, .47], [.38, .63],
    [.31, .71], [.16, .88], [0, 1]
  ];
  const count = 9;
  const vertex = (ring, index) => {
    const [spread, y] = levels[ring];
    const bearing = angle + index * TAU / count;
    const serration = .81 + .27 * Math.cos(index * 3.9 + angle) + .13 * Math.sin(index * 1.9 + ring * .33);
    return [Math.cos(bearing) * radius * spread * serration + y * radius * .22,
      y * height - (ring > 1 && ring < 6 ? Math.cos(index * 2.3 + angle) * .49 : 0),
      Math.sin(bearing) * radius * spread * serration - y * radius * .14];
  };
  const positions = [];
  const colors = [];
  for (let ring = 0; ring < levels.length - 1; ring++) {
    for (let index = 0; index < count; index++) {
      const next = (index + 1) % count;
      const color = (ring < 3 || (ring === 3 && index % 3 === 1) ? rock : snow).clone()
        .lerp(ring < 3 ? light : ice, .37 + .36 * Math.sin(index * 4 + ring));
      for (const [layer, corner] of [[ring, index], [ring + 1, index], [ring + 1, next],
        [ring, index], [ring + 1, next], [ring, next]]) {
        positions.push(...vertex(layer, corner));
        colors.push(color.r, color.g, color.b);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .88, flatShading: true }));
  mesh.castShadow = mesh.receiveShadow = true;
  peak.add(mesh);
  ctx.block(x, z, radius * .67, height * .88);
}

function frostveil(ctx) {
  const { mesh } = ctx.kit;
  for (const [x, z, radius, height] of [[-8.5, -17, 4.1, 12.8], [-3, -19.2, 3.7, 15.8], [2.5, -18.45, 4.2, 12.2],
    [8.55, -16.5, 4.5, 11.25], [-15.9, -10.3, 3.5, 8.45], [14.2, -10.4, 4.0, 9.2]]) {
    alpinePeak(ctx, x, z, radius, height, x * .17);
  }
  const chalet = ctx.at(-7.25, -2.1, 'Frostveil Trail House');
  chalet.rotation.y = .20;
  mesh(chalet, 'box', '#7691a5', 0, .16, 0, 3.8, .32, 2.75);
  for (let index = 0; index < 6; index++) {
    mesh(chalet, 'box', ['#91796d', '#9b8579'][index % 2], 0, .47 + index * .32, 0,
      3.29, .30, 2.38);
  }
  for (const side of [-1, 1]) {
    mesh(chalet, 'box', '#536c86', side * .92, 2.75, 0, 2.29, .17, 3.0, [0, 0, -side * .68]).castShadow = true;
    mesh(chalet, 'box', '#ecf5f7', side * .92, 2.84, 0, 2.28, .147, 2.96, [0, 0, -side * .68]);
    mesh(chalet, 'box', '#7a6f70', side * 1.13, 1.15, 1.22, .64, .65, .079);
    mesh(chalet, 'box', '#f3cf94', side * 1.13, 1.15, 1.27, .43, .43, .055);
  }
  mesh(chalet, 'box', '#5f6876', 0, .89, 1.23, .75, 1.35, .10);
  mesh(chalet, 'box', '#c0d4df', 0, .17, 1.72, 1.12, .17, .71);
  ctx.label(chalet, 'Frostveil Trail House', '#c0e9f6', 4.34);
  ctx.block(-7.25, -2.1, 1.83, 3.85);
  ctx.batch(chalet);

  const tarn = water(ctx, 8.6, 7.25, 2.10, 3.35, '#91c4d8', '#b3cedc', 'Mirror Ice Tarn', true);
  for (const [x, z, yaw] of [[-.62, .12, .38], [.42, -.44, -.67], [.68, 1.09, -.27], [-.41, 1.72, 1.27]]) {
    mesh(tarn, 'box', '#d4edf7', x, .154, z, 1.18, .012, .041, [0, yaw, 0]);
  }
  ctx.batch(tarn);
  for (const [x, z, scale] of [[-11.5, 10.7, 1.05], [7.0, 12.8, .79], [-13.4, -3.1, .93], [-3.7, 13.7, .69],
    [11.7, -4.60, 1.0], [15.8, -.61, .94], [-14, 5.1, .66]]) {
    ctx.prop('beam', '#7b797e', x, .88 * scale, z, .18, 1.76 * scale, .18);
    for (let crown = 0; crown < 4; crown++) {
      const breadth = (1.43 - .25 * crown) * scale;
      ctx.prop('cone', ['#4d7585', '#608e9b'][crown % 2], x, (1.29 + .65 * crown) * scale, z,
        breadth, 1.78 * scale, breadth, [.06, crown, .025]);
      ctx.prop('cone', '#e7f0f7', x, (1.66 + .65 * crown) * scale, z,
        breadth * .72, 1.28 * scale, breadth * .73, [.06, crown, .025]);
    }
    ctx.block(x, z, .40, 4.1 * scale);
  }
  ctx.scatter(88, 19.7, (x, z, index) => {
    const size = .27 + ctx.random() * .41;
    ctx.prop('facet', ['#a2b9cb', '#c5d6e3', '#ebf0f6'][index % 3], x, .085, z,
      size, .181, size * .75, [index, x, .25]);
    if (index % 5 === 0) ctx.prop('gem', '#add2e2', x + .3, .25, z - .16, .18, .47, .22, [.27, index, .14]);
  });
}

const landmarkBuilders = {
  blossom: blossomGarden,
  jungle: emeraldJungle,
  desert: amberDesert,
  mountain: frostveil
};

const nurseryArchitecture = {
  blossom: ['#d4a69b', '#8f696e', '#f1ceaf'],
  jungle: ['#8a9980', '#526d64', '#b8d9a9'],
  desert: ['#d2a47f', '#99685d', '#f8d298'],
  mountain: ['#c2d8e3', '#6f8aa3', '#e2f4fc']
};

function nest(ctx, egg, x, z, radius) {
  const { region, layout, kit, at, label, batch, block } = ctx;
  const { mesh, paint } = kit;
  const [stone, stem, inlay] = nurseryArchitecture[region.theme];
  const pedestal = at(x, z, egg.name);
  const octagon = Math.PI / 8;
  for (const [breadth, height, top, color] of [[1.25, .24, .155, stone], [.92, .22, .38, inlay], [.69, .36, .64, stem]]) {
    mesh(pedestal, 'beam', color, 0, top, 0, breadth, height, breadth, [0, octagon, 0]);
  }
  const eggMaterial = paint(egg.color, .13, .22, 'polished');
  const shell = new THREE.Group();
  shell.position.y = 1.43;
  pedestal.add(shell);
  mesh(shell, 'soft', eggMaterial, 0, 0, 0, .48, .70, .49).castShadow = true;
  for (let index = 0; index < 8; index++) {
    const angle = index * TAU / 8;
    const ornament = region.theme === 'blossom' ? 'bead' : 'gem';
    const lift = region.theme === 'mountain' ? .44 : .29;
    mesh(pedestal, ornament, paint(inlay, .18, .13), Math.cos(angle) * .82, .68 + (index % 2) * .07, Math.sin(angle) * .82,
      .16, lift, .16, [Math.sin(angle) * .34, angle, -Math.cos(angle) * .34]);
  }
  const rail = new THREE.Mesh(new THREE.TorusGeometry(.95, .026, 5, 38),
    paint(inlay, .26, .17, 'polished'));
  rail.position.y = .565;
  rail.rotation.x = -Math.PI / 2;
  pedestal.add(rail);

  const shellAt = (angle, latitude) => new THREE.Vector3(
    Math.cos(angle) * Math.cos(latitude) * .489, Math.sin(latitude) * .711, Math.sin(angle) * Math.cos(latitude) * .500);
  function emboss(form, material, angle, latitude, width, height, depth, tilt = 0) {
    const { x, y, z } = shellAt(angle, latitude);
    mesh(shell, form, material, x, y, z, width, height, depth, [-latitude, Math.PI / 2 - angle, tilt]);
  }
  function inlayLine(material, sample, { closed = false, width = .015, segments = 28 } = {}) {
    const line = new THREE.CatmullRomCurve3(Array.from({ length: segments + Number(!closed) }, (_, index) =>
      shellAt(...sample(index / segments))), closed);
    shell.add(new THREE.Mesh(new THREE.TubeGeometry(line, segments, width, 5, closed), material));
  }
  if (region.theme === 'blossom') {
    const petal = paint('#ffd9cb', .22, .08, 'soft');
    const center = paint('#bd597a', .15, .14, 'polished');
    const vine = paint('#bd9d77', .10, .12);
    inlayLine(vine, t => [t * TAU, -.43 + Math.sin(t * TAU * 3) * .11], { closed: true, width: .017 });
    for (const angle of [0, TAU / 3, TAU * 2 / 3]) {
      for (let index = 0; index < 5; index++) {
        const bearing = index * TAU / 5;
        emboss('bead', petal, angle + Math.sin(bearing) * .19, .11 + Math.cos(bearing) * .145,
          .058, .09, .023, -bearing);
      }
      emboss('round', center, angle, .11, .063, .066, .035);
    }
  } else if (region.theme === 'jungle') {
    const leaf = paint('#bbf1b8', .19, .16, 'soft');
    const rib = paint('#245e5a', .08, .23);
    for (let index = 0; index < 5; index++) {
      const angle = index * TAU / 5;
      inlayLine(rib, t => [angle + t * .78, -1.16 + t * 2.38], { segments: 16, width: .017 });
      for (const side of [-1, 1]) for (const latitude of [-.52, -.16, .24, .54]) {
        const curve = (latitude + 1.16) * .78 / 2.38;
        emboss('gem', leaf, angle + curve + side * .16, latitude, .057, .17, .022, side * .48);
      }
    }
  } else if (region.theme === 'desert') {
    const fossil = paint('#fbe4aa', .21, .13, 'polished');
    const iron = paint('#8b554c', .09, .16);
    for (const angle of [Math.PI / 2, Math.PI * 1.5]) {
      inlayLine(fossil, t => {
        const width = .65 * t;
        return [angle + Math.cos(t * TAU * 1.95) * width, Math.sin(t * TAU * 1.95) * width * .74];
      }, { width: .022, segments: 52 });
    }
    inlayLine(iron, t => [t * TAU, -.69 + .047 * Math.cos(t * TAU * 5)], { closed: true, width: .014 });
    for (let index = 0; index < 12; index++) emboss('gem', iron, index * TAU / 12, -.81, .035, .062, .021);
  } else {
    const ribbon = ['#ced5ff', '#82f3dd', '#f2ebff'].map(color => paint(color, .24, .30, 'polished'));
    for (const [index, material] of ribbon.entries()) {
      const height = -.41 + index * .31;
      inlayLine(material, t => [t * TAU, height + .20 * Math.sin(t * TAU * 2 + index * .91)],
        { closed: true, width: .014 + index * .003, segments: 40 });
    }
    for (let index = 0; index < 8; index++) {
      emboss('gem', ribbon[index % 3], index * TAU / 8, .67 + (index % 2) * .25, .039, .081, .029);
    }
  }
  ctx.animated.push((time, moving) => {
    shell.position.y = 1.43 + (moving ? Math.cos(time * 1.5) * .083 : 0);
    shell.rotation.y = moving ? time * .34 : .34;
  });
  block(x, z, .85, 1.75);
  label(pedestal, egg.name, layout.accent, 2.73);
  batch(pedestal);
  batch(shell);
  return { type: 'egg', id: egg.id, areaId: region.id, label: egg.name, x: region.x + x, z: region.z + z, radius, group: pedestal };
}

function returnGate(ctx, x, z) {
  const { region, kit, layout, at, label, batch, block } = ctx;
  const { mesh, paint } = kit;
  const portal = at(x, z, 'Return Gate');
  const glow = paint(layout.accent, .40, .07);
  const frame = paint(layout.copper, .06, .15);
  const base = layouts[region.theme].ground[0];
  mesh(portal, 'beam', base, 0, .05, 0, 2.15, .14, 1.57, [0, Math.PI / 8, 0]);
  for (const side of [-1, 1]) {
    const position = x + side * 1.75;
    mesh(portal, 'beam', frame, side * 1.75, 1.27, 0, .24, 2.49, .28, [0, Math.PI / 8, 0]);
    mesh(portal, 'beam', frame, side * 1.75, .24, 0, .57, .48, .54, [0, Math.PI / 8, 0]);
    mesh(portal, 'beam', glow, side * 1.75, 2.40, 0, .37, .22, .37, [0, Math.PI / 8, 0]);
    block(position, z, .40, 2.62);
  }
  const arch = new THREE.Mesh(new THREE.TorusGeometry(1.75, .185, 8, 38, Math.PI), frame);
  arch.position.y = 2.42;
  portal.add(arch);
  for (const front of [-1, 1]) {
    const trace = new THREE.Mesh(new THREE.TorusGeometry(1.72, .049, 5, 38, Math.PI), glow);
    trace.position.set(0, 2.41, front * .14);
    portal.add(trace);
  }
  const stone = mesh(portal, 'gem', glow, 0, 4.23, 0, .35, .5, .35, [0, Math.PI / 4, 0]);
  ctx.animated.push((time, moving) => { stone.rotation.y = moving ? time * .40 : .67; });
  label(portal, 'Sunstep Meadow', layout.accent, 5.10, 'Return gate');
  batch(portal);
  return { type: 'travel', id: 'return-to-sunstep', label: 'Return to Sunstep Meadow',
    x: region.x + x, z: region.z + z, radius: 2.55, group: portal };
}

function roundedBase(group, layout, radius, rng) {
  const [lower, upper] = layout.strata;
  const count = 42;
  const vertices = [];
  const indices = [];
  const colors = [];
  const shape = Array.from({ length: count }, (_, index) => {
    const angle = index * TAU / count;
    return [Math.cos(angle), Math.sin(angle), rng()];
  });
  const shade = new THREE.Color(lower);
  const pale = new THREE.Color(upper);
  const layers = [[1, 0], [.96, -1.95], [.85, -4.1], [.69, -6.6], [.49, -8.27]];
  for (let layer = 0; layer < layers.length; layer++) {
    const [scale, depth] = layers[layer];
    for (let index = 0; index < count; index++) {
      const [cos, sin, value] = shape[index];
      const spread = (radius + .255) * scale * (1 - (layer ? value * .075 : 0));
      const offset = layer ? (value - .45) * (1.2 + layer * .53) : 0;
      vertices.push(cos * spread, depth + offset, sin * spread);
      const color = shade.clone().lerp(pale, clamp(.88 + value * .4 - layer * .18, 0, 1));
      colors.push(color.r, color.g, color.b);
      if (layer) {
        const at = layer * count + index;
        const next = layer * count + (index + 1) % count;
        indices.push(at, at - count, next - count, at, next - count, next);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: .93, flatShading: true
  }));
  mesh.receiveShadow = true;
  group.add(mesh);
}

function fieldMarkers(ctx, sites) {
  const { group, kit, floor, layout, at, label, region } = ctx;
  const colors = [layout.copper, layout.accent];
  const material = kit.paint(colors[0], .012, .09);
  const tile = new THREE.RingGeometry(1.14, 1.41, 13).rotateX(-Math.PI / 2);
  const marks = new THREE.InstancedMesh(tile, material, sites.length);
  const matrix = new THREE.Matrix4();
  for (let index = 0; index < sites.length; index++) {
    const site = sites[index];
    const x = site.x - region.x;
    const z = site.z - region.z;
    const y = floor(x, z) + .036;
    const dx = floor(x + .5, z) - floor(x - .5, z);
    const dz = floor(x, z + .5) - floor(x, z - .5);
    const normal = new THREE.Vector3(-dx, 1, -dz).normalize();
    const rotation = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), normal);
    matrix.compose(new THREE.Vector3(x, y, z), rotation, new THREE.Vector3(1, 1, 1));
    marks.setMatrixAt(index, matrix);
  }
  if (sites.length) group.add(marks);
  else tile.dispose();
  const post = at(-3.45, 7.75, 'Crystal trail sign');
  kit.mesh(post, 'beam', colors[0], 0, .68, 0, .12, 1.38, .12, [0, .43, -.08]);
  kit.mesh(post, 'gem', kit.paint(colors[1], .15, .1), 0, 1.37, 0, .25, .33, .23);
  const open = label(post, ({
    blossom: 'Petalstone Field', jungle: 'Heartwood Field', desert: 'Sunstone Field', mountain: 'Glacier Field'
  })[region.theme], layout.accent, 1.96);
  return { open };
}

export function createOverworldTerrain(kit, { groupAt, label, batch, sites, eggs, biomes, stationRadius = 3.4 }) {
  const interactables = [];
  const obstacles = [];
  const fieldViews = new Map();
  const scenes = [];
  for (const region of biomes) {
    const layout = layouts[region.theme];
    const radius = terrainRadius(region);
    const anchors = anchorsFor(region);
    const floor = (x, z) => sampleFloor(region, x, z, anchors);
    const group = groupAt(region.x, 0, region.z);
    group.position.y = 0;
    group.name = region.id;
    group.visible = false;
    const mesh = new THREE.Mesh(groundGeometry(radius, floor, layout, region.theme),
      new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .94 }));
    mesh.name = `${region.id}-heightfield`;
    mesh.receiveShadow = true;
    group.add(mesh);

    const localSites = sites.filter(site => site.areaId === region.id);
    const animated = [];
    const context = artContext({ region, group, kit, floor, sites: localSites, batch, label, obstacles, animated });
    roundedBase(group, layout, radius, context.random);
    const [arriveX, arriveZ] = anchors[0];
    const [eggX, eggZ] = anchors[1];
    const [gateX, gateZ] = anchors[2];
    landscapedTrail(group, layout, floor,
      [[gateX, gateZ], [arriveX, arriveZ], ...layout.route.slice(1, -1), [eggX, eggZ]], 2.55, .042);
    const detours = {
      blossom: [[0, 5.1], [-2.6, .9], [-4.55, -3.75], [-5.45, -10.35]],
      jungle: [[-1.8, 5], [-4.3, .4], [-6.2, -4.1], [-8.6, -9.2]],
      desert: [[3.4, 6.7], [-2.65, 6.6], [-4.1, .6], [-4.2, -5.35], [-.45, -9.65]],
      mountain: [[1.4, 3.25], [-1.9, 3.3], [-4.12, .7], [-5.12, -.64]]
    };
    landscapedTrail(group, layout, floor, detours[region.theme], 1.49, .037);
    landmarkBuilders[region.theme](context);
    batch(context.decor);
    const egg = eggs.find(item => item.id === region.eggId);
    if (egg) interactables.push(nest(context, egg, eggX, eggZ, stationRadius));
    const gate = returnGate(context, gateX, gateZ);
    interactables.push(gate);
    fieldViews.set(region.id, { ...fieldMarkers(context, localSites), gate: gate.group, gateLocation: gate });
    scenes.push({ region, group, animated });
  }

  function updateScenery(time, graphics, position) {
    const moving = !graphics.reducedMotion;
    for (const { region, group, animated } of scenes) {
      group.visible = !position || Math.hypot(position.x - region.x, position.z - region.z) < 48;
      if (group.visible) for (const apply of animated) apply(time, moving);
    }
  }
  return { interactables, obstacles, fieldViews, updateScenery };
}
