import * as THREE from './vendor/three/three.module.min.js';
import { CLOUDSTEP_COTTAGES } from './special-biomes.js?v=20261207-3';

const TAU = Math.PI * 2;
const axisY = [Math.PI / 2, 0, 0];
const crest = new THREE.CylinderGeometry(.41, 1, 1, 7);
const pane = new THREE.CylinderGeometry(.78, 1, 1, 6);
const fin = new THREE.CylinderGeometry(.04, 1, 1, 5);

function useMesh(group, geometry, material, x, y, z, sx, sy, sz, turn = 0) {
  const object = new THREE.Mesh(geometry, material);
  object.position.set(x, y, z);
  object.scale.set(sx, sy, sz);
  object.rotation.y = turn;
  object.receiveShadow = true;
  group.add(object);
  return object;
}

function ring(group, kit, material, radius, x, y, z, rotation = axisY) {
  return kit.mesh(group, 'ring', material, x, y, z, radius, radius, radius, rotation);
}

function strand(group, material, points, thickness, segments = 24) {
  const curve = new THREE.CatmullRomCurve3(points.map(point => new THREE.Vector3(...point)));
  const object = new THREE.Mesh(new THREE.TubeGeometry(curve, segments, thickness, 5, false), material);
  group.add(object);
  return object;
}

function platform(group, kit, stone, detail, radius) {
  kit.mesh(group, 'beam', stone, 0, .18, 0, radius, .36, radius, [0, Math.PI / 8, 0]);
  ring(group, kit, detail, radius * .82, 0, .39, 0);
}

function falls(group, tint, width, height, flow) {
  const water = new THREE.ShaderMaterial({
    side: THREE.DoubleSide, transparent: true, depthWrite: false,
    uniforms: { tint: { value: new THREE.Color(tint) }, travel: { value: 0 }, spread: { value: flow } },
    vertexShader: `
      varying vec2 ripple;
      void main() {
        ripple = uv;
        vec3 sheet = position;
        sheet.z += ripple.y * (1.0 - ripple.y) * 0.14;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(sheet, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 tint;
      uniform float travel;
      uniform float spread;
      varying vec2 ripple;
      void main() {
        float zig = sin(ripple.x * 62.0 + ripple.y * 5.0) * .15;
        float rippleBand = sin(ripple.y * 27.0 + travel + zig) * .11;
        float rim = smoothstep(0.0, .12, ripple.x) * (1.0 - smoothstep(.88, 1.0, ripple.x));
        float whitewater = smoothstep(.62, .87, sin(ripple.x * 173.0 - ripple.y * 10.0) * .5 + .5);
        vec3 prism = .20 + .14 * cos(vec3(0., 2.1, 4.2) + ripple.x * 9.0 + ripple.y * 5.0);
        vec3 color = tint * (.85 + rippleBand + whitewater * .19) + prism * spread;
        gl_FragColor = vec4(color, rim * (.66 + whitewater * .17));
        #include <colorspace_fragment>
      }
    `
  });
  const geometry = new THREE.PlaneGeometry(width, height, 12, 20);
  const pos = geometry.attributes.position;
  for (let index = 0; index < pos.count; index++) {
    const level = (pos.getY(index) + height / 2) / height;
    pos.setXYZ(index, pos.getX(index) * (1 + (1 - level) ** 3 * .27), pos.getY(index), .10 + .46 * (1 - level) ** 3);
  }
  geometry.computeVertexNormals();
  const sheet = new THREE.Mesh(geometry, water);
  sheet.position.set(0, height / 2, .44);
  group.add(sheet);
  return (time, moving) => { water.uniforms.travel.value = moving ? time * 4.6 : 1.2; };
}

function reactor(ctx) {
  const { kit, monument: group, animated, at, label } = ctx;
  const { mesh, paint } = kit;
  const metal = kit.steel('#819a96');
  const ink = paint('#35434b', 0, .38);
  const active = paint('#6bfdd8', .35, .15);
  platform(group, kit, ink, active, 3.14);
  for (const side of [-1, 1]) {
    const machine = new THREE.Group();
    group.add(machine);
    machine.position.x = side * 1.63;
    useMesh(machine, pane, metal, 0, 1.9, 0, 1.28, 3.52, 1.25, Math.PI / 6);
    useMesh(machine, crest, ink, 0, 4.32, 0, 1.1, 1.42, 1.1);
    for (let vent = 0; vent < 5; vent++) mesh(machine, 'box', active, 0, 1.7 + vent * .31, 1.02, .54, .079, .04);
    ring(machine, kit, metal, .98, 0, 3.15, .12);
    strand(group, metal, [[side * 2.3, .25, 1.55], [side * 2.2, .25, 2.65], [side * 1.0, .25, 3], [0, .46, 3]], .123);
    strand(group, active, [[side * 2.3, .39, 1.55], [side * 2.2, .39, 2.65], [side * 1.0, .39, 3], [0, .60, 3]], .04);
  }
  const turbine = new THREE.Group();
  turbine.position.set(0, 2.85, 1.08);
  group.add(turbine);
  ring(turbine, kit, metal, 1.45, 0, 0, .05, [0, 0, 0]);
  ring(turbine, kit, active, 1.23, 0, 0, .14, [0, 0, 0]);
  for (let tooth = 0; tooth < 14; tooth++) {
    const angle = tooth * TAU / 14;
    mesh(turbine, 'box', tooth % 3 ? metal : active, Math.sin(angle) * 1.43, Math.cos(angle) * 1.43,
      0, .31, .43, .29, [0, 0, -angle]);
  }
  const core = mesh(group, 'gem', active, 0, 2.85, 1.16, .55, .72, .52);
  animated.push((time, moving) => {
    turbine.rotation.z = moving ? time * -.48 : .31;
    core.rotation.y = moving ? time * .81 : -.24;
  });
  const conduit = at(10.24, -1.7, 'Reactor conduits');
  for (let index = 0; index < 3; index++) {
    const offset = index * .31;
    strand(conduit, metal, [[-1.3, .43, offset], [-.65, .44, offset], [0, 1.4, offset], [1.1, 1.45, offset]], .105);
  }
  label(conduit, 'Dynamo Field', '#9bf7e0', 1.8);
}

function refraction(ctx) {
  const { kit, monument: group, animated, at } = ctx;
  const colors = ['#ea98cd', '#f4bacc', '#eeac89', '#b9e3c2', '#6da8d1', '#8581c9'];
  const mineral = kit.paint('#526183', 0, .3);
  const opal = kit.paint('#cbb2e7', .09, .37, 'polished');
  platform(group, kit, mineral, opal, 3.24);
  for (let index = 0; index < 6; index++) {
    const x = -2.37 + index * .93;
    const height = 4.2 + Math.sin(index * .68) * 2.45;
    const color = kit.paint(colors[index], .075, .38, 'polished');
    const pillar = useMesh(group, crest, color, x, height / 2, -.44, .85, height, .85, index * .45);
    pillar.rotation.z = (index - 2.8) * .075;
    useMesh(group, fin, color, x * .85, height + .52, -.44, .63, 1.18, .61);
    ring(group, kit, mineral, .73, x, .75 + index * .19, -.44);
  }
  const waterfall = new THREE.Group();
  waterfall.position.set(-.42, .45, 1.93);
  group.add(waterfall);
  animated.push(falls(waterfall, '#8cb8e7', 3.5, 4.72, .94));
  for (let index = 0; index < 5; index++) {
    const crystal = at(11.95 + Math.cos(index * TAU / 5) * .7, -.95 + Math.sin(index * TAU / 5) * .7);
    const light = kit.paint(colors[index], .09, .31, 'polished');
    kit.mesh(crystal, 'gem', light, 0, .65 + index * .09, 0, .32, 1.28 + index * .18, .44,
      [.13 * (index % 3), .8 * index, .18]);
  }
  for (let index = 0; index < colors.length; index++) {
    const material = kit.paint(colors[index], .26);
    const wave = (index - 2.5) * .16;
    strand(group, material, [[-2.6, .37, 1.8 + wave], [-1.3, .45, 2.3 + wave], [.5, .45, 2.4 + wave], [2.65, .36, 1.7 + wave]], .024);
  }
}

function observatory(ctx, titanium = false) {
  const { kit, monument: group, animated, at } = ctx;
  const metal = kit.steel(titanium ? '#72849c' : '#625683');
  const energy = kit.paint(titanium ? '#82efd9' : '#b09dff', .32, .15);
  const base = kit.paint(titanium ? '#3c5064' : '#3a3457', 0, .34);
  platform(group, kit, base, energy, 3.3);
  for (let column = 0; column < 6; column++) {
    const bearing = column * Math.PI / 3;
    const leg = new THREE.Group();
    leg.rotation.y = bearing;
    group.add(leg);
    useMesh(leg, pane, metal, 0, 1.07, 2.67, .34, 1.95, .42);
    useMesh(leg, fin, metal, 0, 2.67, 1.98, .37, 2.1, .52).rotation.x = -.57;
    kit.mesh(leg, 'box', energy, 0, 1.28, 3.0, .08, .84, .08);
  }
  const core = new THREE.Group();
  core.position.y = 3.93;
  group.add(core);
  if (titanium) {
    kit.mesh(core, 'gem', energy, 0, 0, 0, 1.33, 1.88, 1.34);
    for (let panel = 0; panel < 6; panel++) {
      const bearing = panel * TAU / 6;
      kit.mesh(core, 'gem', metal, Math.sin(bearing) * .90, 0, Math.cos(bearing) * .90,
        .26, 1.49, .33, [0, bearing, .19]);
    }
  } else {
    kit.mesh(core, 'soft', kit.paint('#584e91', .14, .4, 'polished'), 0, 0, 0, 1.22, 1.22, 1.22);
    for (let line = 0; line < 5; line++) {
      const y = (line - 2) * .29;
      ring(core, kit, kit.paint(['#aebcee', '#8776c2', '#a898de'][line % 3], .16),
        Math.sqrt(1.27 ** 2 - y ** 2), 0, y, 0, [Math.PI / 2 - .15, 0, 0]);
    }
  }
  const orbit = new THREE.Group();
  orbit.position.y = 3.91;
  group.add(orbit);
  for (let i = 0; i < 3; i++) {
    const radius = 1.98 + i * .22;
    ring(orbit, kit, i % 2 ? energy : metal, radius, 0, 0, 0, [i * .73, -.26, .52]);
    const littleMoon = kit.mesh(orbit, 'facet', kit.paint('#e3c4fa', .19, .2),
      -.33 * i, Math.cos(i * .75) * radius, Math.sin(i * .75) * radius, .16, .16, .16);
    littleMoon.name = 'Relay satellite';
  }
  animated.push((time, moving) => {
    orbit.rotation.y = moving ? time * .19 : .51;
    core.rotation.y = moving ? time * -.13 : -.34;
  });

  if (!titanium) {
    const planet = at(8, -14, 'Axian gas giant');
    planet.position.set(13, 9.6, -26);
    planet.rotation.z = -.43;
    kit.mesh(planet, 'soft', kit.paint('#8c78bd', .48), 0, 0, 0, 4.1, 3.96, 4.1);
    for (let band = 0; band < 7; band++) {
      const radius = 4.8 + band * .28;
      ring(planet, kit, kit.paint(['#917cbb', '#a086c4', '#7978a5'][band % 3], .24),
        radius, 0, 0, 0, [1.46, 0, 0]);
    }
    let random = 0x841dcf;
    const stars = [];
    for (let i = 0; i < 95; i++) {
      random = (Math.imul(1664525, random) + 1013904223) >>> 0;
      const angle = random / 2 ** 32 * TAU;
      random = (Math.imul(1664525, random) + 1013904223) >>> 0;
      const height = 5 + random / 2 ** 32 * 29;
      stars.push(Math.cos(angle) * 54, height, Math.sin(angle) * 54);
    }
    const starfield = new THREE.BufferGeometry();
    starfield.setAttribute('position', new THREE.Float32BufferAttribute(stars, 3));
    group.parent.add(new THREE.Points(starfield, new THREE.PointsMaterial({
      color: '#d9c9ff', size: .38, transparent: true, opacity: .7, fog: false, depthWrite: false
    })));
  }
}

function shrine(ctx, type) {
  const { kit, monument: group, animated, at } = ctx;
  const { mesh, paint } = kit;
  const diamond = type === 'diamond';
  const gilded = type === 'gold';
  const stone = paint(diamond ? '#5a8eaa' : gilded ? '#a47a4c' : '#5d768d', 0, .2);
  const polished = type === 'chrome' ? kit.steel('#c4dce6', true) :
    paint(diamond ? '#9bd6ee' : '#ffcb71', .10, .55, 'polished');
  const light = paint(diamond ? '#96faff' : gilded ? '#ffeaad' : '#bcf8ff', .24, .16);
  platform(group, kit, stone, polished, 3.34);
  for (let index = 0; index < 5; index++) {
    const x = (index - 2) * 1.09;
    const height = 3.0 + (2 - Math.abs(index - 2)) * 1.26;
    const z = Math.abs(index - 2) * .35 - 0.60;
    const pillar = useMesh(group, diamond ? pane : crest, index % 2 ? stone : polished, x, height / 2 + .43,
      z, .75, height, diamond ? .80 : .68, index * .34);
    if (diamond) pillar.rotation.z = (index - 2) * -.10;
    useMesh(group, fin, polished, x, height + 1.03, z, .54, 1.34, .52);
    mesh(group, 'box', light, x, height * .49 + .42, z + .49, .08, height * .78, .055);
    if (!diamond) ring(group, kit, polished, .72, x, .59, z);
  }
  for (let i = 0; i < 3; i++) {
    mesh(group, 'box', stone, 0, .16 + i * .16, 2.81 - i * .38, 3.12 - i * .33, .32, .91);
    mesh(group, 'box', polished, 0, .30 + i * .16, 3.22 - i * .38, 3.12 - i * .33, .04, .093);
  }
  const finial = mesh(group, 'gem', light, 0, 6.72, 0, .28, .42, .28);
  animated.push((time, moving) => { finial.rotation.y = moving ? time * .58 : .63; });

  if (!gilded) return;
  const arch = new THREE.Mesh(new THREE.TorusGeometry(1.48, .27, 7, 26, Math.PI), stone);
  arch.position.set(0, 3.02, .84);
  group.add(arch);
  const water = new THREE.Group();
  water.position.set(0, .43, 1.84);
  group.add(water);
  animated.push(falls(water, '#b9e4cf', 2.47, 3.47, .24));
  for (const x of [-12.6, 12.6]) {
    const pier = at(x, -1.4, 'Aqueduct pier');
    for (let block = 0; block < 6; block++) {
      mesh(pier, 'box', block % 2 ? stone : paint('#b68a57'), 0, .28 + block * .48, 0, 1.17 - block * .066, .45, .84);
    }
  }
}

function currents(ctx) {
  const { kit, monument: group, animated } = ctx;
  const stone = kit.paint('#4f746c', 0, .24);
  platform(group, kit, stone, kit.paint('#dddb9e', .11, .16), 3.15);
  const colors = ['#e79370', '#73c9e2', '#d8c487', '#a5d689'];
  for (let side = 0; side < 4; side++) {
    const vent = new THREE.Group();
    vent.rotation.y = side * Math.PI / 2;
    group.add(vent);
    const ambient = kit.paint(colors[side], .21, .22);
    useMesh(vent, pane, stone, 0, 1.47, 1.68, .68, 2.54, .79);
    useMesh(vent, crest, ambient, .24, 2.53, 1.68, .53, .85, .57);
    const gem = kit.mesh(vent, 'gem', ambient, 0, 3.2, 1.68, .68, .98, .68);
    ring(vent, kit, ambient, .77, 0, 1.28, 1.78, [Math.PI / 2 - .46, 0, .22]);
    strand(vent, ambient, [[0, 1.1, 1.5], [0, .54, .95], [0, .54, 0], [.4, .54, -.4]], .081);
    animated.push((time, moving) => {
      gem.position.y = 3.19 + (moving ? Math.sin(time * 1.35 + side) * .12 : .02);
      gem.rotation.y = moving ? time * .63 + side : .34;
    });
  }
}

function fossils(ctx) {
  const { kit, monument: group } = ctx;
  const limestone = kit.paint('#c7ab80', 0, .12);
  const marrow = kit.paint('#e3cda5', 0, .07);
  const ground = kit.paint('#7a6559');
  platform(group, kit, ground, limestone, 3.27);
  for (let rib = 0; rib < 5; rib++) {
    const z = (rib - 2) * .81;
    const span = (1.75 - Math.abs(rib - 1.5) * .11);
    const height = 4.23 - Math.abs(rib - 2) * .48;
    const thickness = .19 - rib * .011;
    for (const side of [-1, 1]) {
      strand(group, rib % 2 ? marrow : limestone,
        [[side * span, .36, z], [side * (span + .48), 1.32, z], [side * span, 2.36, z + .1],
          [side * .96, height - .39, z + .14], [0, height, z + .28]], thickness);
      kit.mesh(group, 'facet', ground, side * span, .45, z, .46, .23, .38, [0, rib * .41, .08]);
    }
    kit.mesh(group, 'facet', marrow, 0, height + .05, z + .27, .37, .26, .55);
  }
  strand(group, marrow, [[0, 3.08, 2.13], [0, 4.16, .45], [0, 4.13, -.45], [0, 3.34, -1.45], [0, 2.41, -2.42]], .23);
  for (const side of [-1, 1]) {
    useMesh(group, pane, limestone, side * 2.58, 1.01, -.9, .4, 1.81, .43, .41);
    kit.mesh(group, 'box', marrow, side * 2.58, 1.72, -.9, .98, .17, .83, [.03, .14, -.05 * side]);
  }
}

export function dressRealmTerrain({ region, group, palette, floor, kit, batch }) {
  const trim = kit.paint(palette.accent, .17, .17);
  const shade = kit.paint(palette.rim, .005, .16);
  const surfaces = new THREE.Group();
  group.add(surfaces);
  if (region.id === 'cybernetic-empire' || region.id === 'titanium-universe' || region.id === 'chrome-kingdom') {
    const polished = kit.steel(palette.floor[1], region.id === 'chrome-kingdom');
    for (const side of [-1, 1]) {
      for (let index = 0; index < 12; index++) {
        const z = 11.34 - index * 1.34;
        const x = side * (7.10 + Math.sin(index * .35) * .45);
        const tile = kit.mesh(surfaces, 'box', polished, x, floor(x, z) + .04, z,
          region.id === 'chrome-kingdom' ? 1.1 : .76, .09, 1.16, [0, side * .07, 0]);
        tile.name = 'Metallic ground tiles';
        kit.mesh(surfaces, 'box', index % 3 ? shade : trim, x, floor(x, z) + .096, z,
          .12, .03, .75);
      }
      const x = side * 7.48;
      const bridge = [[x, 11], [x + side * .39, 5], [x + side * .20, -.46], [x + side * .14, -4.4]];
      const points = bridge.map(([gx, gz]) => [gx, floor(gx, gz) + .18, gz]);
      strand(surfaces, shade, points, .113);
      strand(surfaces, trim, points.map(([gx, gy, gz]) => [gx, gy + .09, gz]), .034);
    }
  } else if (region.id === 'galaxy-universe') {
    const rim = kit.paint('#7e709e', .03, .13);
    for (const [x, z, size] of [[-6.6, 8.1, 1.4], [10.6, 8.6, 1.55], [-10.45, -.45, 1.75], [11.42, 1.26, 1.7]]) {
      const height = floor(x, z) + .06;
      kit.mesh(surfaces, 'disc', shade, x, height, z, size, 1, size * .86);
      kit.mesh(surfaces, 'ring', rim, x, height + .051, z, size, size * .91, size, axisY);
      for (let pebble = 0; pebble < 6; pebble++) {
        const angle = pebble * TAU / 6;
        const px = x + Math.cos(angle) * size * 1.02;
        const pz = z + Math.sin(angle) * size;
        const scale = .125 + .14 * Math.abs(Math.cos(pebble * 1.24));
        kit.mesh(surfaces, 'facet', pebble % 3 ? rim : trim, px, floor(px, pz) + scale * .62, pz,
          scale * 1.26, scale, scale, [angle, pz, .43]);
      }
    }
  } else if (region.id === 'chromatic-paradise' || region.id === 'diamond-sanctuary') {
    const prism = ['#dba2c7', '#af8fc1', '#87b1d0', '#accad4'].map(color => kit.paint(color, .08, .35, 'polished'));
    for (let i = 0; i < 23; i++) {
      const z = 11.2 - i * .78;
      for (const side of [-1, 1]) {
        const x = side * (2.1 + Math.sin(i * .23) * .91) + i * .05;
        kit.mesh(surfaces, 'gem', prism[i % prism.length], x, floor(x, z) + .14, z,
          .14, .24 + (i % 4) * .062, .13, [i * .11, i * .4, -.12 * side]);
      }
    }
  } else if (region.id === 'ancient-titan-sanctuary' || region.id === 'golden-empire') {
    const stone = kit.paint(palette.floor[0]);
    const sand = kit.paint(palette.floor[2]);
    for (let i = 0; i < 22; i++) {
      const angle = i * 2.39996;
      const radius = 10.5 + (i % 6) * .9;
      const x = Math.cos(angle) * radius;
      const z = Math.sin(angle) * radius;
      const size = .21 + Math.abs(Math.sin(i * 39.1)) * .31;
      kit.mesh(surfaces, 'facet', i % 2 ? sand : stone, x, floor(x, z) + .076, z, size * 1.91, size * .48, size, [.02, i, .22]);
    }
  }
  batch(surfaces);
}

const capProfile = new THREE.SplineCurve([
  [0, .04], [.35, -.04], [.68, -.012], [.92, .099], [1, .23], [.96, .34], [.81, .50], [.54, .65], [.29, .72], [0, .75]
].map(([x, y]) => new THREE.Vector2(x, y)));
const capGeometry = new THREE.LatheGeometry(capProfile.getPoints(21), 46);

function mushroom(group, kit, tint, x, y, z, scale, tilt = 0) {
  const cream = kit.paint('#d6bb99');
  const shade = kit.paint('#a6818e', .025, .20);
  const spores = kit.paint('#f8ca9e', .145, .05);
  const body = new THREE.Group();
  body.position.set(x, y, z);
  body.rotation.z = tilt;
  body.scale.setScalar(scale);
  group.add(body);
  strand(body, cream, [[0, 0, 0], [-.09, .26, .03], [-.14, .63, .05], [.02, .95, 0]], .117, 17);
  useMesh(body, capGeometry, tint, .01, .89, 0, .79, .60, .74, .15);
  kit.mesh(body, 'disc', cream, .01, .916, 0, .68, 1, .64);
  for (let index = 0; index < (scale >= 1.4 ? 9 : 0); index++) {
    const angle = index * TAU / 9;
    const dx = Math.cos(angle), dz = Math.sin(angle);
    strand(body, shade, [[dx * .16, .906, dz * .16], [dx * .39, .895, dz * .38], [dx * .60, .928, dz * .56]], .013, 6);
  }
  for (let index = 0; index < (scale >= 1.4 ? 15 : 0); index++) {
    const turn = index * 2.39996;
    const profile = capProfile.getPoint(.54 + index % 6 * .06);
    const x = Math.cos(turn) * profile.x;
    const z = Math.sin(turn) * profile.x;
    const size = .026 + index % 4 * .007;
    kit.mesh(body, 'soft', spores, .01 + x * .79, .898 + profile.y * .60, z * .74, size * 1.3, size * .42, size,
      [z * .56, turn, -x * .58]);
  }
}

function mushroomCanopy({ monument, group, kit, floor, batch, animated }) {
  const colors = ['#b44462', '#8c4169', '#dc805e', '#479181'].map(color => kit.paint(color, .045, .075));
  mushroom(monument, kit, colors[0], -.68, 0, .14, 4.68, -.12);
  mushroom(monument, kit, colors[1], 2.19, 0, -1.24, 3.04, .28);
  mushroom(monument, kit, colors[2], -2.93, 0, .86, 2.09, -.28);
  const undergrowth = new THREE.Group();
  group.add(undergrowth);
  for (const [index, [x, z]] of [[-5.25, 10.5], [5.3, 13.1], [-8.4, 9.8], [-11.8, 1.9], [-12.4, -5.7], [-9.7, -12.4], [-5.8, -13.8],
    [3.2, -13.1], [8.6, -11.9], [13.8, -4.8], [11.9, 8.5], [8.1, 10.7], [4.8, 14.9]].entries()) {
    for (const [dx, dz, size] of [[0, 0, .96], [.73, -.28, .53], [-.51, -.48, .62]]) {
      mushroom(undergrowth, kit, colors[(index + Math.round(size * 4)) % colors.length], x + dx, floor(x + dx, z + dz), z + dz,
        size * (index < 2 ? 1.33 : 1), .15 * Math.sin(index + dx));
    }
  }
  const moss = ['#567958', '#607c5d', '#388364', '#8c9667'].map(color => kit.paint(color));
  for (const [index, [x, z]] of [[-3.4, 11.05], [2.6, 11.5], [-3.8, 8.5], [4.3, 8.2],
    [-6.9, 5.5], [6.8, 6.15], [-3.2, 4], [3.72, 2.4], [-8.8, -4.4], [8.65, -.80]].entries()) {
    const color = moss[index % moss.length];
    for (let sprig = 0; sprig < 6; sprig++) {
      const yaw = sprig * 2.397 + index;
      const size = .38 + sprig % 3 * .17;
      const tx = x + Math.cos(yaw) * (.12 + sprig * .1);
      const tz = z + Math.sin(yaw) * (.12 + sprig * .1);
      kit.mesh(undergrowth, 'soft', color, tx, floor(tx, tz) + size * .19, tz,
        .13, size, .045, [.64, yaw, -.17]);
    }
  }
  batch(undergrowth);
  const dust = new THREE.Group();
  const gleam = new THREE.MeshBasicMaterial({ color: '#dcf6aa', transparent: true, opacity: .61 });
  for (let index = 0; index < 18; index++) {
    const angle = index * 2.39996;
    const radius = 1.2 + index % 6 * .47;
    const firefly = kit.mesh(dust, 'gem', gleam, Math.cos(angle) * radius, .9 + index % 7 * .34, Math.sin(angle) * radius, .024, .045, .024);
    firefly.userData.home = firefly.position.clone();
  }
  monument.add(dust);
  animated.push((time, moving) => {
    dust.visible = moving;
    if (!moving) return;
    dust.children.forEach((petal, index) => {
      const home = petal.userData.home;
      petal.position.set(home.x + Math.sin(time * .74 + index) * .24, home.y + Math.sin(time * .62 + index * 2.1) * .4,
        home.z + Math.cos(time * .91 + index) * .34);
    });
  });
}

function belfry({ monument, group, kit, floor, batch, animated, obstacles, region }) {
  const stone = kit.paint('#586386', .025, .33);
  const pearl = kit.paint('#c0c9d9');
  const brass = kit.steel('#c28a52');
  const glass = kit.paint('#eaaf77', .18, .32);
  const wood = kit.paint('#8a435f');
  platform(monument, kit, stone, brass, 3.14);
  for (const side of [-1, 1]) {
    for (const z of [-1.48, 1.48]) {
      useMesh(monument, crest, pearl, side * 1.48, 2.18, z, .21, 3.48, .24, Math.PI / 4);
      kit.mesh(monument, 'beam', stone, side * 1.48, .46, z, .54, .32, .54);
    }
    kit.mesh(monument, 'box', wood, side * .67, 4.29, 0, 1.74, .18, 3.24, [0, 0, side * -.29]);
    kit.mesh(monument, 'box', brass, side * 1.5, 4.01, 0, .083, .08, 3.23);
  }
  useMesh(monument, crest, wood, 0, 4.71, 0, 1.89, 1.09, 1.90, Math.PI / 4);
  const bell = new THREE.Group();
  bell.position.y = 3.82;
  monument.add(bell);
  strand(bell, brass, [[0, 0, 0], [.05, -.27, 0], [0, -.50, 0]], .035, 8);
  useMesh(bell, crest, brass, 0, -1.08, 0, .79, 1.22, .79);
  kit.mesh(bell, 'ring', glass, 0, -1.67, 0, .80, .80, .80, axisY);
  kit.mesh(bell, 'soft', stone, 0, -1.76, 0, .19, .18, .19);
  animated.push((time, moving) => { bell.rotation.z = moving ? Math.sin(time * .84) * .12 : 0; });

  const sails = new THREE.Group();
  const linen = new THREE.MeshStandardMaterial({ color: '#eac199', roughness: .83, side: THREE.DoubleSide });
  const blue = new THREE.MeshStandardMaterial({ color: '#6d99bd', roughness: .83, side: THREE.DoubleSide });
  group.add(sails);
  for (const [index, [x, z, height, axis]] of [[-7.1, 9.8, 2.9, -.42], [11.3, 7.4, 3.2, .38],
    [-12.5, -.8, 3.75, -.22], [13, -5.6, 3.12, .27]].entries()) {
    const mast = new THREE.Group();
    mast.position.set(x, floor(x, z), z);
    mast.rotation.y = axis;
    sails.add(mast);
    kit.mesh(mast, 'beam', wood, 0, height / 2, 0, .105, height, .105);
    kit.mesh(mast, 'beam', brass, 0, .19, 0, .34, .26, .34);
    strand(mast, wood, [[0, height - 1.25, 0], [.80, height - .63, 0], [1.7, height - .84, 0]], .049, 12);
    const sail = new THREE.PlaneGeometry(1.75, 1.1, 12, 8);
    const position = sail.getAttribute('position');
    for (let index = 0; index < position.count; index++) {
      const u = sail.getAttribute('uv').getX(index), v = sail.getAttribute('uv').getY(index);
      position.setXYZ(index, .035 + u * 1.7, height - 1.35 + v * (1.27 - .69 * u),
        Math.sin(u * Math.PI) * (.13 + Math.sin(v * Math.PI) * .28));
    }
    sail.computeVertexNormals();
    mast.add(new THREE.Mesh(sail, index % 2 ? blue : linen));
  }
  batch(sails);

  const village = new THREE.Group();
  village.name = 'Skyglass terraces and windkeepers’ cottages';
  group.add(village);
  const plaster = kit.paint('#c7b8a2');
  const slate = kit.paint('#475a81');
  const teal = kit.paint('#53849b', .03, .10);
  const lamp = kit.paint('#ffc17a', .36, .11);
  const gableShape = new THREE.Shape();
  gableShape.moveTo(-1.06, 0);
  gableShape.lineTo(1.06, 0);
  gableShape.lineTo(0, .46);
  gableShape.closePath();
  const gable = new THREE.ExtrudeGeometry(gableShape, { bevelEnabled: false, depth: 1.88 });
  for (const [index, { x, z, scale: size, yaw, radius }] of CLOUDSTEP_COTTAGES.entries()) {
    const house = new THREE.Group();
    house.position.set(x, floor(x, z), z);
    house.rotation.y = yaw;
    house.scale.setScalar(size);
    village.add(house);
    obstacles.push({ x: region.x + x, z: region.z + z, radius, height: size * 2.52 });
    kit.mesh(house, 'box', stone, 0, .19, 0, 2.51, .38, 2.36);
    kit.mesh(house, 'box', plaster, 0, 1.20, 0, 2.18, 1.72, 1.90);
    useMesh(house, gable, plaster, 0, 1.96, -.94, 1, 1, 1);
    kit.mesh(house, 'box', slate, 0, 1.02, .957, .63, 1.20, .07);
    kit.mesh(house, 'box', teal, 0, 1.02, 1.01, .48, 1.09, .065);
    kit.mesh(house, 'soft', brass, .16, 1.0, 1.061, .038, .045, .033);
    for (const side of [-1, 1]) {
      kit.mesh(house, 'box', slate, side * .71, 1.44, .974, .45, .55, .115);
      kit.mesh(house, 'box', lamp, side * .71, 1.44, 1.04, .28, .38, .045);
      kit.mesh(house, 'box', slate, side * .71, 1.44, 1.08, .30, .044, .024);
      kit.mesh(house, 'box', index === 1 ? teal : wood, side * .63, 2.15, 0, 1.42, .21, 2.31, [0, 0, side * -.41]);
      kit.mesh(house, 'box', brass, side * 1.248, 1.884, 0, .076, .10, 2.36);
    }
    kit.mesh(house, 'box', slate, -.68, 2.38, -.45, .31, .75, .34);
    kit.mesh(house, 'box', pearl, -.68, 2.77, -.45, .40, .16, .44);
    kit.mesh(house, 'box', brass, 0, 2.46, 0, .12, .071, 2.34);
    batch(house);
  }

  const cobbles = new THREE.Group();
  group.add(cobbles);
  const path = [[0, 11.17], [.22, 8.8], [.77, 6.1], [.90, 3.35], [.9, .9]];
  for (const edge of [-1, 1]) {
    const curve = new THREE.CatmullRomCurve3(path.map(([x, z]) => new THREE.Vector3(x + edge * 1.14, 0, z)));
    for (let index = 0; index < 16; index++) {
      const p = curve.getPointAt(index / 15);
      kit.mesh(cobbles, 'beam', index % 4 === 0 ? brass : pearl, p.x, floor(p.x, p.z) + .029, p.z, .15, .052, .36, [0, edge * .12, 0]);
    }
  }
  batch(cobbles);
}

export const realmMonuments = Object.freeze({
  'cybernetic-empire': reactor,
  'chromatic-paradise': refraction,
  'galaxy-universe': observatory,
  'elemental-kingdom': currents,
  'ancient-titan-sanctuary': fossils,
  'chrome-kingdom': ctx => shrine(ctx, 'chrome'),
  'golden-empire': ctx => shrine(ctx, 'gold'),
  'diamond-sanctuary': ctx => shrine(ctx, 'diamond'),
  'titanium-universe': ctx => observatory(ctx, true),
  'luminous-grove': mushroomCanopy,
  'cloudstep-village': belfry
});
