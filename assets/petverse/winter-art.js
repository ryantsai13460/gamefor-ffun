import * as THREE from './vendor/three/three.module.min.js';
import { WINTER_BIOME, WINTER_CANE_POSITIONS, WINTER_HOMES, WINTER_LANDMARKS, WINTER_OBSTACLES,
  WINTER_PINE_POSITIONS, WINTER_QUEST_SITES } from './winter-biome.js?v=20261202-7';

const tau = Math.PI * 2;
const white = '#fff1db';
const biscuit = '#975439';
const blueIce = '#8ec6df';
const peppermint = '#aa365b';
const softRose = '#e8a8b3';
const spruce = '#356e69';

function randomSource(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 0x100000000;
  };
}

function child(parent, x, y, z, name = '') {
  const group = new THREE.Group();
  group.name = name;
  group.position.set(x, y, z);
  parent.add(group);
  return group;
}

function mesh(parent, geometry, material) {
  const part = new THREE.Mesh(geometry, material);
  part.receiveShadow = true;
  parent.add(part);
  return part;
}

function bakedTexture() {
  const random = randomSource(811);
  const size = 48;
  const bytes = new Uint8Array(size * size * 4);
  for (let i = 0; i < bytes.length; i += 4) {
    const shade = random() < .12 ? 116 + 50 * random() : 187 + 62 * random();
    bytes[i] = shade;
    bytes[i + 1] = shade * .96;
    bytes[i + 2] = shade * .91;
    bytes[i + 3] = 255;
  }
  const texture = new THREE.DataTexture(bytes, size, size);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

function frostTrail(parent, floor, points, width, color) {
  const curve = new THREE.CatmullRomCurve3(points.map(([x, z]) => new THREE.Vector3(x, 0, z)));
  const steps = Math.ceil(curve.getLength() / .39);
  const vertices = [];
  const tones = [];
  const indices = [];
  const packed = new THREE.Color(color);
  const rim = new THREE.Color('#d3e2ec');
  const tone = new THREE.Color();
  for (let step = 0; step <= steps; step++) {
    const u = step / steps;
    const p = curve.getPointAt(u);
    const tangent = curve.getTangentAt(u);
    for (let column = 0; column < 5; column++) {
      const side = (column - 2) / 2;
      const offset = side * width * (.96 + .06 * Math.sin(u * 56));
      const x = p.x + tangent.z * offset;
      const z = p.z - tangent.x * offset;
      vertices.push(x, floor(x, z) + .035, z);
      tone.copy(packed).lerp(rim, .68 * Math.abs(side) ** 3 + .07 * Math.sin(step * 1.75 + side));
      tones.push(tone.r, tone.g, tone.b);
      if (column && step) {
        const i = step * 5 + column;
        indices.push(i, i - 5, i - 1, i - 1, i - 5, i - 6);
      }
    }
  }
  const shape = new THREE.BufferGeometry();
  shape.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  shape.setAttribute('color', new THREE.Float32BufferAttribute(tones, 3));
  shape.setIndex(indices);
  shape.computeVertexNormals();
  mesh(parent, shape, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .92, side: THREE.DoubleSide }));
}

function makeGabledRoof(group, kit, w, d, seam, angle) {
  const { mesh: put, paint } = kit;
  const icing = paint(white, .015, 0, 'soft');
  const tile = paint(seam, 0, .01, 'soft');
  for (const side of [-1, 1]) {
    const deck = child(group, side * w * .51, 3.0, 0);
    deck.rotation.z = -side * angle;
    put(deck, 'box', tile, 0, 0, 0, w * 1.28, .21, d * 2 + .48).castShadow = true;
    put(deck, 'box', icing, 0, .13, 0, w * 1.31, .12, d * 2 + .53);
    for (let row = 0; row < 5; row++) {
      put(deck, 'soft', icing, 0, .13, (row - 2) * (d + .1) / 2, w * .66, .115, .14);
    }
    for (let index = 0; index < 11; index++) {
      const z = (index - 5) * d / 5.3;
      put(deck, 'soft', icing, side * w * .59, .04, z, .088, .14 + .064 * (index % 3), .105);
    }
  }
  put(group, 'box', biscuit, -w * .59, 3.72, -d * .57, .48, 1.17, .49);
  put(group, 'soft', icing, -w * .59, 4.29, -d * .57, .35, .15, .34);
}

function buildHome(layout, { at, kit, label, batch, texture }) {
  const { name, x, z, halfWidth: w, halfDepth: d, door, color } = layout;
  const home = at(x, z, name);
  const roof = child(home, 0, 0, 0, 'Removable roof');
  const outer = child(home, 0, 0, 0);
  const inside = child(home, 0, 0, 0);
  const { mesh: put, paint } = kit;
  const cookie = new THREE.MeshStandardMaterial({ map: texture, color, roughness: .88 });
  const trim = paint(white, .017, 0, 'soft');
  const floor = paint('#bf8459');
  const varnish = paint('#e9af70', .03, .06, 'soft');
  const jam = paint(peppermint, .02, .03, 'soft');
  const window = paint('#ffc986', .36, .02, 'polished');
  const wallHeight = 2.53;
  put(outer, 'box', floor, 0, .02, 0, w * 2.12, .11, d * 2.14);
  for (const side of [-1, 1]) {
    put(outer, 'box', cookie, side * (w - .1), wallHeight / 2, 0, .22, wallHeight, d * 2).castShadow = true;
    put(outer, 'box', trim, side * w, .12, 0, .26, .12, d * 2);
    const facing = child(outer, side * (w + .013), 1.48, 0);
    facing.rotation.y = side * Math.PI / 2;
    put(facing, 'box', trim, 0, 0, 0, .93, .93, .13);
    put(facing, 'box', window, 0, 0, .08, .77, .76, .06);
    put(facing, 'box', cookie, 0, 0, .123, .08, .74, .075);
    put(facing, 'box', cookie, 0, 0, .123, .74, .08, .075);
    batch(facing);
    const wing = (w - door) / 2;
    const inset = side * (door + wing);
    put(outer, 'box', cookie, inset, wallHeight / 2, d - .1, wing * 2, wallHeight, .22).castShadow = true;
    put(outer, 'box', trim, inset, .13, d + .02, wing * 2, .15, .13);
    put(outer, 'box', trim, side * (door + .024), .99, d + .051, .15, 1.96, .14);
    for (let index = 0; index < 4; index++) {
      put(outer, 'bead', index % 2 ? jam : trim, inset, .62 + index * .31, d + .071, .10, .095, .055);
    }
  }
  put(outer, 'box', cookie, 0, wallHeight / 2, -d + .09, w * 2, wallHeight, .20).castShadow = true;
  put(outer, 'box', cookie, 0, 2.27, d - .09, door * 2 + .10, .56, .25).castShadow = true;
  put(outer, 'box', trim, 0, 1.97, d + .063, door * 2.2, .12, .15);
  put(outer, 'soft', jam, 0, 2.24, d + .074, .23, .15, .075);
  put(outer, 'box', varnish, 0, .055, d + .22, door * 2.15, .105, .52);
  const interiorFloor = .086;
  for (let plank = 0; plank < 9; plank++) {
    put(inside, 'box', plank % 3 ? '#b1724a' : '#a26340', (plank - 4) * .428, interiorFloor, -.05, .413, .033, d * 1.83);
  }
  put(inside, 'soft', white, 0, interiorFloor + .05, .05, .77, .02, .87);
  put(inside, 'soft', peppermint, 0, interiorFloor + .059, .05, .68, .022, .77);
  put(inside, 'beam', biscuit, -1.27, .42, -.85, .13, .70, .13);
  put(inside, 'beam', varnish, -1.27, .78, -.85, .44, .105, .40);
  for (const side of [-1, 1]) {
    put(inside, 'beam', jam, -1.27 + side * .125, .91, -.83, .065, .13, .065);
    put(inside, 'ring', jam, -1.27 + side * .193, .92, -.83, .055, .057, .15);
  }
  put(inside, 'box', '#703e42', 1.38, .48, -1.27, .74, .9, .62);
  put(inside, 'box', varnish, 1.38, .98, -1.24, .82, .11, .62);
  put(inside, 'gem', paint('#ffc361', .75, .02), 1.38, .34, -.93, .14, .26, .088);
  put(inside, 'box', trim, 0, 1.29, -d + .26, 1.89, .095, .23);
  for (let jar = 0; jar < 5; jar++) {
    const x = (jar - 2) * .31;
    put(inside, 'soft', jar % 2 ? softRose : '#66a496', x, 1.48, -d + .28, .10, .15, .085);
    put(inside, 'beam', varnish, x, 1.61, -d + .28, .075, .065, .075);
  }
  makeGabledRoof(roof, kit, w, d, layout.roofColor, .54);
  const sign = label(outer, name, '#f9bd9a', 3.7, 'Walk through the doorway');
  for (const parent of [outer, inside, ...roof.children.filter(part => part.isGroup), roof]) batch(parent);
  const insideHome = position => {
    const localX = position.x - WINTER_BIOME.x - x;
    const localZ = position.z - WINTER_BIOME.z - z;
    return Math.abs(localX) < w - .27 && localZ > -d + .13 && localZ < d + .24;
  };
  return { roof, sign, insideHome, x, z };
}

function buildCandyCane(parent, kit, material, bands, size) {
  const bend = .51;
  const height = 2.65;
  const points = [new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, height * .52, 0), new THREE.Vector3(0, height, 0)];
  for (let index = 1; index < 12; index++) {
    const angle = Math.PI - index / 11 * (Math.PI * 1.03);
    points.push(new THREE.Vector3(bend + bend * Math.cos(angle), height + bend * Math.sin(angle), 0));
  }
  const shape = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points, false, 'centripetal'), 28, .225, 9);
  const uv = shape.attributes.uv;
  const color = [];
  for (let i = 0; i < uv.count; i++) {
    const u = uv.getX(i);
    const v = uv.getY(i);
    const ratio = (u * 7.8 + v + .055 * Math.sin(u * tau)) % 1;
    const tint = ratio > .53 && ratio < .83 ? bands[0] : ratio > .87 && ratio < .94 ? bands[1] : bands[2];
    color.push(tint.r, tint.g, tint.b);
  }
  shape.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
  const candy = mesh(parent, shape, material);
  candy.scale.setScalar(size);
  candy.castShadow = true;
  const { mesh: put } = kit;
  put(parent, 'soft', white, .02, .08, 0, .48 * size, .18, .46 * size);
}

function buildPines(decor, { kit, floor, random }) {
  const { mesh: put, paint } = kit;
  const gold = paint('#ffbb65', .42, .18, 'polished');
  const pink = paint('#d7558d', .16, .18, 'polished');
  const teal = paint('#8dede3', .27, .15, 'polished');
  for (const [x, z] of WINTER_PINE_POSITIONS) {
    const base = floor(x, z);
    const scale = .68 + random() * .37;
    put(decor, 'beam', '#694c51', x, base + .75 * scale, z, .21 * scale, 1.5 * scale, .23 * scale);
    for (let level = 0; level < 3; level++) {
      const center = 1.35 + level * .69;
      const width = 2.2 - level * .48;
      put(decor, 'cone', spruce, x, base + center * scale, z, width * scale, 1.78 * scale, width * .96 * scale).castShadow = true;
      put(decor, 'cone', '#dbeafa', x, base + (center + .2) * scale, z, width * .83 * scale, 1.53 * scale, width * .8 * scale);
      for (let ornament = 0; ornament < 6; ornament++) {
        const angle = ornament / 6 * tau + level * .6;
        const spread = (width * .44) * scale;
        put(decor, 'bead', [gold, pink, teal][ornament % 3], x + Math.cos(angle) * spread,
          base + (center - .47) * scale, z + Math.sin(angle) * spread, .085 * scale, .085 * scale, .085 * scale);
      }
    }
    put(decor, 'gem', gold, x, base + 3.71 * scale, z, .19 * scale, .30 * scale, .17 * scale);
  }
}

function buildLandmarkSign(parent, kit, label, title) {
  const { mesh: put } = kit;
  put(parent, 'beam', '#725864', 0, .65, 0, .075, 1.3, .075);
  put(parent, 'box', biscuit, 0, 1.27, 0, .75, .26, .16);
  put(parent, 'soft', white, 0, 1.43, 0, .40, .087, .115);
  const sign = label(parent, title, '#c8ecf8', 1.83);
  sign.scale.multiplyScalar(.82);
  return sign;
}

function lantern(decor, kit, x, y, z, size) {
  const { mesh: put, paint } = kit;
  put(decor, 'beam', '#654f61', x, y + size * .36, z, size * .055, size * .72, size * .055);
  put(decor, 'box', '#7c4a54', x, y + size * .76, z, size * .26, size * .13, size * .26);
  put(decor, 'box', paint('#ffbd6e', .48, .04, 'soft'), x, y + size * .91, z, size * .19, size * .27, size * .19);
  put(decor, 'cone', '#96545b', x, y + size * 1.13, z, size * .38, size * .21, size * .38);
  put(decor, 'soft', white, x, y + size * 1.25, z, size * .12, size * .071, size * .12);
}

function buildCavern(at, kit, batch) {
  const { mesh: put, paint } = kit;
  const cave = at(-15.6, -4.5, 'Peppermint cavern arch and frozen waterfall');
  const rock = '#777c9e';
  const ice = paint(blueIce, .09, .26, 'polished');
  const chilly = paint('#c6eeff', .12, .23, 'polished');
  const crystal = paint('#f0a6cf', .23, .29, 'polished');
  for (const side of [-1, 1]) {
    put(cave, 'facet', rock, -.1, 1.4, side * 2.22, 1.7, 2.41, 1.18, [0, side * .33, side * .22]).castShadow = true;
    put(cave, 'facet', '#99adcc', .66, 2.76, side * 1.48, 1.25, 1.63, 1.02, [.28, side * .27, side * .35]);
    put(cave, 'facet', '#e7f2fb', .37, 3.79, side * .84, 1.07, .89, .84);
    for (let shard = 0; shard < 5; shard++) {
      const x = (shard - 2) * .54;
      const z = side * (1.56 + .19 * Math.sin(shard * 1.9));
      put(cave, 'gem', shard % 2 ? crystal : chilly, x, .45 + .19 * (shard % 3), z, .26, .77 + .37 * (shard % 3), .23,
        [.17 * side, shard * .55, (shard - 2) * .12]);
    }
  }
  put(cave, 'facet', rock, .20, 3.22, 0, 1.87, 1.14, 1.67, [.12, .45, .18]);
  put(cave, 'facet', '#dce9f3', .2, 4.08, .11, 1.41, .52, 1.17);
  put(cave, 'facet', '#9cacc8', -2.8, 2.2, -.64, 1.85, 3.30, 2.0, [.22, .43, .27]).castShadow = true;
  put(cave, 'facet', '#dae7f1', -3.0, 3.88, -.71, 1.67, 2.24, 1.71, [.22, .43, .27]);
  for (let strip = 0; strip < 10; strip++) {
    const z = -.75 + (strip - 4.5) * .235;
    const h = 2.7 + .56 * Math.sin(strip * .81);
    const x = -1.59 + .15 * Math.cos(strip * 2.13);
    put(cave, 'gem', strip % 4 ? ice : chilly, x, 1.72 + strip * .072, z, .35, h, .27, [.12, strip * .32, -.14]);
    put(cave, 'facet', chilly, x + .3, .33, z + .05, .44, .23, .24);
  }
  batch(cave);
}

function buildLake(at, kit, decor) {
  const lake = at(7.9, .45, 'Reflective frozen lake');
  const { mesh: put, paint } = kit;
  put(lake, 'disc', paint('#8ccadf', .05, .31, 'polished'), 0, .043, 0, 3.78, 1, 3.44);
  put(lake, 'disc', paint('#a9d9eb', .045, .32, 'polished'), -.11, .045, -.12, 3.51, 1, 3.20);
  for (let index = 0; index < 13; index++) {
    const angle = index * tau / 13;
    const x = Math.cos(angle) * 3.52;
    const z = Math.sin(angle) * 3.22;
    put(lake, 'soft', '#d7eef8', x, .06, z, .48 + (index % 4) * .11, .035, .24, [0, -angle, 0]);
  }
  for (let index = 0; index < 6; index++) {
    const x = 6.5 + .54 * (index % 3);
    const z = -.98 + (index % 2) * 2.09 + (index % 3) * .39;
    put(decor, 'box', paint('#d9f6fc', .16, .1, 'polished'), x, .125, z, .38 + index * .066, .004, .019, [0, .42 - index * .24, 0]);
  }
  return lake;
}

function buildSanctuary(at, kit, batch, animations) {
  const sanctuary = at(13, 9.5, 'Reindeer shelter');
  const { mesh: put } = kit;
  put(sanctuary, 'box', '#a5886b', .98, .18, .21, 2.68, .36, 1.44);
  for (const side of [-1, 1]) {
    for (const x of [-.37, 2.26]) {
      put(sanctuary, 'beam', biscuit, x, 1.28, side * .94, .11, 2.56, .11, [0, 0, .035]);
    }
    put(sanctuary, 'box', '#72515c', .94, 2.69, side * .54, 3.05, .13, 1.25, [side * .28, 0, 0]);
    put(sanctuary, 'box', white, .94, 2.8, side * .54, 3.12, .13, 1.29, [side * .28, 0, 0]);
  }
  const stag = child(sanctuary, 1.02, .37, .2, 'Resting frost reindeer');
  const head = child(stag, 0, .96, .59);
  const fur = '#ac8e87';
  put(stag, 'soft', fur, 0, .51, -.10, .31, .30, .69);
  put(stag, 'soft', '#ddd5d8', 0, .66, .35, .28, .31, .39, [.25, 0, 0]);
  put(head, 'soft', fur, 0, .04, .08, .24, .27, .30);
  put(head, 'soft', '#ded6d9', 0, -.054, .24, .18, .122, .248);
  put(head, 'bead', '#533e4d', 0, -.025, .424, .095, .061, .045);
  for (const side of [-1, 1]) {
    put(head, 'facet', fur, side * .23, .17, -.05, .19, .10, .078, [0, 0, side * .35]);
    put(head, 'bead', '#512d40', side * .184, .10, .25, .056, .076, .044);
    put(head, 'beam', '#d0b8ae', side * .152, .36, -.03, .034, .36, .034, [.19, 0, -side * .24]);
    put(head, 'beam', '#d0b8ae', side * .242, .50, -.104, .024, .32, .024, [.4, 0, -side * .55]);
    put(head, 'beam', '#d0b8ae', side * .228, .50, .004, .023, .22, .023, [-.73, 0, -side * .43]);
    for (const z of [-.46, .32]) put(stag, 'soft', fur, side * .22, .19, z, .12, .19, .27);
  }
  const scarf = put(stag, 'ring', peppermint, 0, .79, .46, .267, .26, .28, [-.25, 0, 0]);
  scarf.castShadow = true;
  animations.push((time, moving) => { head.rotation.x = moving ? .09 * Math.sin(time * 1.7) : 0; });
  batch(head);
  batch(stag);
  batch(sanctuary);
}

function buildFactory(at, kit, batch, animations) {
  const factory = at(15.4, -5.5, 'Nutcracker workshop');
  const { mesh: put, paint, steel } = kit;
  const trim = '#ce7777';
  const body = '#614860';
  const copper = steel('#b88562');
  put(factory, 'box', body, 0, 1.27, -.28, 4.10, 2.54, 3.26).castShadow = true;
  put(factory, 'box', trim, 0, 2.50, -.30, 4.48, .31, 3.58);
  put(factory, 'box', white, 0, 2.68, -.30, 4.53, .14, 3.63);
  put(factory, 'beam', body, 1.21, 3.19, -1.12, .31, 1.20, .31);
  put(factory, 'beam', trim, 1.21, 3.79, -1.12, .43, .21, .43);
  put(factory, 'soft', white, 1.21, 3.93, -1.12, .41, .15, .41);
  put(factory, 'box', '#402e47', 0, .81, 1.36, 1.75, 1.62, .149);
  put(factory, 'box', paint('#e5bb80', .29, .10), 0, .91, 1.45, 1.30, 1.24, .093);
  for (let index = 0; index < 4; index++) {
    put(factory, 'box', body, (index - 1.5) * .27, .98, 1.51, .08, 1.28, .104);
  }
  for (const side of [-1, 1]) {
    const gear = child(factory, side * 1.27, 1.96 + side * .22, 1.43, 'Turning workshop gear');
    const scale = side < 0 ? .64 : .48;
    put(gear, 'ring', copper, 0, 0, 0, scale * .81, scale * .81, .45);
    put(gear, 'beam', copper, 0, 0, 0, scale * .58, .14, scale * .58, [Math.PI / 2, 0, 0]);
    for (let tooth = 0; tooth < 12; tooth++) {
      const phase = tooth / 12 * tau;
      put(gear, 'box', copper, scale * .68 * Math.cos(phase), scale * .68 * Math.sin(phase), 0,
        scale * .31, scale * .26, .19, [0, 0, phase]);
    }
    animations.push((time, moving) => { gear.rotation.z = moving ? time * .42 * side : 0; });
    batch(gear);
  }
  batch(factory);
}

function buildFortress(at, kit, batch, x, z, cookie) {
  const landmark = at(x, z, cookie ? 'Giant gingerbread architecture' : 'Carved ice palace');
  const { mesh: put, paint } = kit;
  const wall = cookie ? '#ac664d' : paint('#a1bfdf', .04, .16, 'soft');
  const tile = cookie ? '#ad4562' : '#879fd2';
  const bright = paint(cookie ? '#ffbc72' : '#adeeff', cookie ? .40 : .34, .06, 'polished');
  put(landmark, 'box', wall, 0, 1.94, -1, 4.6, 3.88, 3.38).castShadow = true;
  put(landmark, 'box', tile, 0, 4.05, -1, 4.84, .38, 3.65).castShadow = true;
  put(landmark, 'box', white, 0, 4.24, -1, 4.9, .14, 3.7);
  put(landmark, 'box', '#63495f', 0, 1.13, .73, 1.23, 2.25, .12);
  put(landmark, 'box', bright, 0, 1.19, .81, .91, 1.88, .09);
  put(landmark, 'beam', white, 0, 2.52, .78, .55, .18, .24, [Math.PI / 2, 0, 0]);
  for (const side of [-1, 1]) {
    const column = side * 2.13;
    const height = 3.78 + (side + 1) * .16;
    put(landmark, 'beam', wall, column, height / 2, .18, .72, height, .81).castShadow = true;
    put(landmark, 'beam', white, column, height - .06, .18, .85, .20, .93);
    put(landmark, 'cone', tile, column, height + .67, .18, 1.82, 1.59, 1.92).castShadow = true;
    put(landmark, 'cone', white, column, height + .83, .18, 1.45, 1.31, 1.64);
    put(landmark, 'gem', bright, column, height + 1.66, .18, .24, .36, .24);
    for (let window = 0; window < 3; window++) {
      put(landmark, 'soft', bright, column - side * window * .42, 2.89 - window * .08, .96, .12, .30, .064);
    }
  }
  if (cookie) {
    for (let index = 0; index < 7; index++) {
      const x = (index - 3) * .61;
      put(landmark, 'box', wall, x, 4.48, -.20, .43, .65, .48);
      put(landmark, 'soft', white, x, 4.82, -.19, .28, .12, .29);
    }
  } else {
    for (let index = 0; index < 6; index++) {
      const angle = index / 6 * tau;
      const x = Math.cos(angle);
      const y = Math.sin(angle);
      put(landmark, 'gem', bright, x * .64, 4.86 + y * .64, -.27, .113, .65, .097, [0, 0, angle - Math.PI / 2]);
      put(landmark, 'gem', white, x * 1.08, 4.86 + y * 1.08, -.27, .134, .24, .14);
    }
  }
  batch(landmark);
}

function makeNpc(group, kit, batch, animations, caretaker) {
  const { mesh: put, paint } = kit;
  const coat = caretaker ? '#a74f64' : '#367974';
  const skin = caretaker ? '#d59678' : '#b97a5d';
  const hair = caretaker ? '#625164' : '#493e53';
  const fur = '#fae6cc';
  const glove = '#76536a';
  const trim = paint(caretaker ? '#f7bd79' : '#aadbd2', .06, .05, 'soft');
  const face = child(group, 0, 1.63, 0, 'Animated face');
  put(group, 'soft', coat, 0, .91, -.025, .42, .51, .31);
  put(group, 'soft', coat, 0, .60, -.019, .40, .14, .29);
  put(group, 'box', trim, 0, .77, .274, .060, .34, .072);
  put(group, 'ring', fur, 0, 1.235, .023, .291, .27, .28, [Math.PI / 2, 0, 0]);
  put(face, 'soft', coat, 0, .025, -.095, .347, .395, .32);
  put(face, 'soft', fur, 0, .03, .059, .296, .308, .238);
  put(face, 'soft', skin, 0, .005, .117, .252, .244, .226);
  put(face, 'soft', hair, -.043, .180, .192, .203, .115, .125, [0, 0, -.23]);
  put(face, 'soft', coat, 0, .386, -.12, .13, .12, .12);
  put(face, 'bead', '#c68268', 0, -.014, .354, .04, .038, .035);
  for (const side of [-1, 1]) {
    put(group, 'soft', glove, side * .175, .155, .064, .153, .18, .244);
    put(group, 'beam', fur, side * .175, .287, -.003, .13, .08, .123);
    put(group, 'soft', coat, side * .167, .405, -.012, .13, .2, .13);
    put(face, 'bead', '#493852', side * .096, .047, .321, .037, .052, .019);
    put(face, 'bead', '#fff3df', side * .090, .068, .335, .012, .014, .007);
    put(face, 'bead', '#e39489', side * .150, -.065, .298, .066, .034, .015, [0, side * .34, 0]);
    const arm = child(group, side * .328, 1.16, -.03);
    put(arm, 'soft', coat, side * .071, -.14, 0, .129, .226, .138, [0, 0, side * .43]);
    put(arm, 'bead', glove, side * .135, -.285, .05, .095, .119, .098);
    if (side > 0) animations.push((time, moving) => {
      arm.rotation.x = moving ? -.18 - Math.max(0, Math.sin(time * 1.27 + (caretaker ? 0 : 2.2))) * .39 : -.18;
    });
    batch(arm);
  }
  put(face, 'soft', '#9c555c', 0, -.102, .303, .078, .016, .023);
  animations.push((time, moving) => { face.rotation.y = moving ? Math.cos(time * 1.1) * .21 : 0; });
  batch(face);
  batch(group);
}

function buildShrine(group, kit, batch, animations) {
  const { mesh: put, paint } = kit;
  const stone = '#807b9e';
  const accent = paint('#bdeaff', .51, .17, 'polished').clone();
  const inner = paint('#e3b1f0', .46, .16, 'polished').clone();
  for (const [y, width, height] of [[.095, 1.22, .19], [.28, .99, .19], [.46, .73, .17]]) {
    put(group, 'beam', y < .4 ? stone : blueIce, 0, y, 0, width, height, width);
  }
  for (let index = 0; index < 6; index++) {
    const angle = index * tau / 6;
    const x = Math.cos(angle) * .76;
    const z = Math.sin(angle) * .76;
    put(group, 'gem', accent, x, .61 + (index % 3) * .11, z, .112, .30, .137, [x * .35, angle, z * .35]);
  }
  const heart = child(group, 0, 1.25, 0, 'Winter Crystal');
  put(heart, 'gem', accent, 0, 0, 0, .48, .75, .41, [0, 0, .14]);
  put(heart, 'gem', inner, -.28, -.22, .13, .21, .39, .23, [.12, .35, -.31]);
  put(heart, 'gem', inner, .26, -.16, -.11, .19, .36, .21, [.2, -.25, .38]);
  animations.push((time, moving, progress) => {
    const restored = (progress?.seasonal?.winterStage || 0) >= 3;
    heart.rotation.y = moving ? time * (restored ? .36 : .16) : 0;
    heart.position.y = 1.19 + (restored ? .27 : 0) + (moving ? Math.sin(time * 1.32) * .08 : 0);
    accent.emissiveIntensity = restored ? .85 : .23;
    inner.emissiveIntensity = restored ? .73 : .18;
  });
  batch(heart);
  batch(group);
}

function createSnow(parent, random) {
  const count = 165;
  const coords = new Float32Array(count * 3);
  const start = [];
  const alpha = new Uint8Array(16 * 16 * 4);
  for (let i = 0; i < alpha.length; i += 4) {
    const x = (i / 4 % 16 - 7.5) / 7.7;
    const y = (Math.floor(i / 64) - 7.5) / 7.7;
    alpha[i] = alpha[i + 1] = alpha[i + 2] = 255;
    alpha[i + 3] = Math.max(0, 1 - Math.hypot(x, y)) ** .63 * 255;
  }
  const dot = new THREE.DataTexture(alpha, 16, 16);
  dot.magFilter = THREE.LinearFilter;
  dot.needsUpdate = true;
  for (let index = 0; index < count; index++) {
    const radius = 26 * Math.sqrt(random());
    const angle = random() * tau;
    start.push([Math.cos(angle) * radius, random() * 10, Math.sin(angle) * radius, .31 + random() * .42]);
  }
  const geometry = new THREE.BufferGeometry();
  const positions = new THREE.BufferAttribute(coords, 3).setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('position', positions);
  const cloud = new THREE.Points(geometry, new THREE.PointsMaterial({ color: '#f6fbff', map: dot, size: .14,
    opacity: .84, alphaTest: .025, transparent: true, depthWrite: false }));
  cloud.name = 'Slow falling snow';
  cloud.frustumCulled = false;
  parent.add(cloud);
  let wasMoving;
  return (time, moving, particles) => {
    cloud.visible = particles !== 'off';
    geometry.setDrawRange(0, particles === 'low' ? 92 : count);
    if (!cloud.visible || (!moving && wasMoving === false)) return;
    wasMoving = moving;
    const elapsed = moving ? time : 0;
    for (let i = 0; i < count; i++) {
      const [x, y, z, speed] = start[i];
      positions.setXYZ(i, x + Math.sin(elapsed * .55 + i) * .55,
        .42 + THREE.MathUtils.euclideanModulo(y - elapsed * speed, 10), z + Math.cos(elapsed * .22 + i) * .31);
    }
    positions.needsUpdate = true;
  };
}

export function createWinterScenery({ region, group, kit, floor, label, batch }) {
  const { mesh: put } = kit;
  const random = randomSource(121224);
  const animations = [];
  const decor = child(group, 0, 0, 0);
  const at = (x, z, name) => child(group, x, floor(x, z), z, name);
  const texture = bakedTexture();
  const homes = WINTER_HOMES.map(layout => buildHome(layout, { at, kit, label, batch, texture }));
  frostTrail(group, floor, [[0, 20.8], [0, 14.9], [0, 8.2], [-.85, 3.8], [0, -2.2], [0, -7.7], [4, -10.9], [7.8, -12.4]], 1.22, '#c3c8d5');
  frostTrail(group, floor, [[-14.2, 11.1], [-9.2, 10.7], [-4.8, 10.3], [0, 10.9], [5, 10.3], [10.4, 9.0], [13, 9.1]], .81, '#c9c6d6');
  frostTrail(group, floor, [[-14.45, -4.5], [-11.4, -4.3], [-6.7, -4.6], [0, -4.35], [7, -5.3], [11.4, -4.3], [14.4, -3.5]], .92, '#bbc9d8');
  frostTrail(group, floor, [[-.25, -7.5], [-3.7, -10.6], [-8.7, -12.0]], .79, '#d0c4d7');
  buildPines(decor, { kit, floor, random });
  const canePaint = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: .16, roughness: .27 });
  const caneColors = ['#a82c5f', '#e998ad', '#fff5e6'].map(color => new THREE.Color(color));
  for (const [x, z] of WINTER_CANE_POSITIONS) {
    const cane = at(x, z, 'Striped candy cane trunk');
    cane.rotation.y = random() * tau;
    buildCandyCane(cane, kit, canePaint, caneColors, .79 + random() * .47);
  }
  buildCavern(at, kit, batch);
  batch(buildLake(at, kit, decor));
  buildSanctuary(at, kit, batch, animations);
  buildFactory(at, kit, batch, animations);
  buildFortress(at, kit, batch, 7.8, -15.3, false);
  buildFortress(at, kit, batch, -8.7, -15.0, true);

  const signage = [];
  const signPositions = [[-1.81, 13.45], [-12.9, 13.1], [-13.6, -2.82], [11.3, 11.32], [14.9, -2.30], [7.5, -11.8], [-8.7, -11.4]];
  Object.values(WINTER_LANDMARKS).forEach(({ label: title }, index) => {
    const [x, z] = signPositions[index];
    const marker = at(x, z, title);
    signage.push({ sprite: buildLandmarkSign(marker, kit, label, title), x, z });
  });
  for (const [x, z, s] of [[-2.4, 18.8, .94], [2.4, 18.8, .91], [-2.98, 10.75, .91], [2.98, 10.75, .91],
    [-12.37, 10.4, .85], [-4.0, -4.9, .95], [2.8, -4.3, 1.02], [-11.8, -3.8, .79], [9.0, -11.5, 1.16],
    [-8.1, -10.9, .87], [10.1, 10.3, .88], [13.65, -2.1, .99]]) lantern(decor, kit, x, floor(x, z), z, s);

  const interactables = Object.entries(WINTER_QUEST_SITES).map(([id, site]) => {
    const x = site.x - region.x;
    const z = site.z - region.z;
    const prop = at(x, z, site.label);
    const crystal = id === 'winter-crystal';
    const caretaker = id === 'winter-caretaker';
    if (crystal) buildShrine(prop, kit, batch, animations);
    else makeNpc(prop, kit, batch, animations, caretaker);
    signage.push({ sprite: label(prop, crystal ? 'Winter Crystal' : caretaker ? 'Tansy' : 'Rowan', '#ffc994', 2.53), x, z, distance: 8.9 });
    return { ...site, id, type: 'winter-quest', group: prop };
  });

  for (let i = 0; i < 42; i++) {
    const angle = random() * tau;
    const radius = 21.5 + random() * 3.8;
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;
    const size = .18 + random() * .46;
    put(decor, 'soft', i % 3 ? '#dbe8f4' : '#bdcce1', x, floor(x, z) + .025, z, size * 1.88, size * .28, size);
  }
  batch(decor);

  const obstacles = WINTER_OBSTACLES.map(([x, z, radius, height]) => ({ x: x + region.x, z: z + region.z, radius, height }));
  const snow = createSnow(group, random);
  return { interactables, obstacles, updateScenery(time, graphics, position, progress) {
    const moving = !graphics.reducedMotion;
    for (const animate of animations) animate(time, moving, progress);
    snow(time, moving, graphics.particles);
    for (const home of homes) {
      const entering = Boolean(position && home.insideHome(position));
      home.roof.visible = !entering;
      home.sign.visible = Boolean(position && !entering && Math.hypot(position.x - region.x - home.x, position.z - region.z - home.z) < 9.8);
    }
    for (const { sprite, x, z, distance = 11.8 } of signage) {
      sprite.visible = Boolean(position && Math.hypot(position.x - region.x - x, position.z - region.z - z) < distance);
    }
  } };
}
