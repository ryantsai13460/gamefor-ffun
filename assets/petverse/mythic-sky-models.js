import * as THREE from './vendor/three/three.module.min.js';

const pair = [-1, 1];
const tau = 2 * Math.PI;
const clamp = THREE.MathUtils.clamp;
const mix = THREE.MathUtils.lerp;
const smoothstep = THREE.MathUtils.smoothstep;
const vector = coordinates => new THREE.Vector3(...coordinates);

function hinge(parent, name, x = 0, y = 0, z = 0) {
  const joint = new THREE.Group();
  joint.name = name;
  joint.position.set(x, y, z);
  parent.add(joint);
  return joint;
}

function surface(kit, name, build) {
  return kit.geometries['sky-' + name] ||= build();
}

function vertexPaint(kit, material) {
  const key = 'sky-pigment:' + material.uuid;
  if (!kit.materials.has(key)) {
    const tinted = material.clone();
    tinted.vertexColors = true;
    kit.materials.set(key, tinted);
  }
  return kit.materials.get(key);
}

function coat(kit, color, finish = 'soft', metalness = .05, emissive = 0) {
  return kit.paint(color, emissive, metalness, finish);
}

function sculpt(parent, geometry, material, name) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = name;
  mesh.castShadow = mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function bead(kit, parent, name, material, x, y, z, w, h, d, tilt) {
  kit.geometries['sky-small-detail'] ||= new THREE.SphereGeometry(1, 8, 5);
  const part = kit.mesh(parent, 'sky-small-detail', material, x, y, z, w, h, d, tilt);
  part.name = name;
  part.castShadow = Math.max(w, h, d) > .10;
  return part;
}

function addRows(positions, colors, triangles, rows, sides, sample, isStrip = false) {
  const width = sides + 1;
  const stride = 1 / rows;
  for (let row = 0; row <= rows; row++) {
    for (let column = 0; column <= sides; column++) {
      const { point, pigment } = sample(row * stride, column / sides, row, column);
      positions.push(...point);
      colors.push(...(Array.isArray(pigment) ? pigment : [pigment, pigment, pigment]));
      if (row >= rows || column >= sides) continue;
      const at = row * width + column;
      if (isStrip) triangles.push(at, at + width, at + 1, at + 1, at + width, at + width + 1);
      else triangles.push(at, at + 1, at + width, at + 1, at + width + 1, at + width);
    }
  }
}

function coloredGeometry(positions, colors, triangles, uv) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(triangles);
  geometry.computeVertexNormals();
  return geometry;
}

function gridUV(rows, columns) {
  const uv = [];
  for (let row = 0; row <= rows; row++) for (let col = 0; col <= columns; col++) uv.push(col / columns, row / rows);
  return uv;
}

function smoothRingSeams(geometry, sides) {
  const normal = geometry.attributes.normal;
  const left = new THREE.Vector3();
  const right = new THREE.Vector3();
  for (let row = 0; row < normal.count; row += sides + 1) {
    left.fromBufferAttribute(normal, row);
    right.fromBufferAttribute(normal, row + sides);
    left.add(right).normalize();
    normal.setXYZ(row, left.x, left.y, left.z);
    normal.setXYZ(row + sides, left.x, left.y, left.z);
  }
  return geometry;
}

function interpolate(values, t) {
  const row = t * (values.length - 1);
  const first = Math.min(values.length - 2, Math.floor(row));
  return mix(values[first], values[first + 1], row - first);
}

function sculptedSection(values, t) {
  const row = t * (values.length - 1);
  const first = Math.min(values.length - 2, Math.floor(row));
  const weight = row - first;
  const from = values[first];
  const to = values[first + 1];
  const previous = values[Math.max(0, first - 1)];
  const next = values[Math.min(values.length - 1, first + 2)];
  const startSlope = (to - previous) * .5;
  const endSlope = (next - from) * .5;
  return mix(from, to, weight ** 2 * (3 - 2 * weight)) +
    weight * (1 - weight) * ((1 - weight) * startSlope - weight * endSlope);
}

/* Smooth curved forms with a longitudinal pigment value per ring. The ring loft also
   provides a skeleton rest pose with the same arc-length parameterization. */
function pipe(points, widths, heights, rows, sides, pigment = () => 1) {
  const curve = new THREE.CatmullRomCurve3(points.map(vector));
  const { normals, binormals } = curve.computeFrenetFrames(rows, false);
  const positions = [];
  const colors = [];
  const triangles = [];
  const center = new THREE.Vector3();
  const point = new THREE.Vector3();
  addRows(positions, colors, triangles, rows, sides, (t, u, row, column) => {
    if (!column) curve.getPointAt(t, center);
    point.copy(center)
      .addScaledVector(normals[row], Math.cos(u * tau) * interpolate(widths, t))
      .addScaledVector(binormals[row], Math.sin(u * tau) * interpolate(heights, t));
    return { point: point.toArray(), pigment: pigment(t, u, row, column) };
  });
  return smoothRingSeams(coloredGeometry(positions, colors, triangles, gridUV(rows, sides)), sides);
}

/* Cross-sections keep the torso's horizontal and vertical proportions explicit. */
function trunk(rings, ringsPerSection, sides, pigment) {
  const positions = [];
  const colors = [];
  const triangles = [];
  const features = rings[0].map((_, axis) => rings.map(ring => ring[axis]));
  const rows = (rings.length - 1) * ringsPerSection;
  let section;
  addRows(positions, colors, triangles, rows, sides, (t, u, row, column) => {
    const angle = u * tau;
    if (!column) section = [interpolate(features[0], t), ...features.slice(1).map(values => sculptedSection(values, t))];
    const [z, y, width, height] = section;
    return { point: [Math.cos(angle) * Math.max(.001, width), y + Math.sin(angle) * Math.max(.001, height), z],
      pigment: pigment(t, u, row, column) };
  });
  return smoothRingSeams(coloredGeometry(positions, colors, triangles, gridUV(rows, sides)), sides);
}

function scalePattern(t, u) {
  const band = Math.sin(u * tau);
  const seams = Math.cos(u * 8 * tau + Math.cos(t * 13 * tau) * .84);
  const overlap = Math.cos(t * 17 * tau + Math.sin(u * tau * 8) * .56);
  return clamp(.82 + .105 * band - .14 * Math.max(0, seams + overlap - .71), .48, .99);
}

function featherGeometry(curve = .24, spread = .11) {
  const positions = [];
  const colors = [];
  const triangles = [];
  const uv = [];
  const segments = 8;
  const rows = 4;
  const stride = rows + 1;
  for (const underside of [false, true]) {
    const offset = positions.length / 3;
    for (let row = 0; row <= segments; row++) {
      const t = row / segments;
      const bow = Math.sin(Math.PI * t) ** .72;
      for (let col = 0; col <= rows; col++) {
        const side = 2 * col / rows - 1;
        const tips = Math.max(0, t - .65);
        const rib = (1 - Math.abs(side)) * bow;
        const edge = Math.abs(side);
        const x = t * curve + side * spread * bow * (1 - tips);
        const y = .10 * Math.sin(Math.PI * t) - .18 * t * t +
          (underside ? -.018 : .018) * Math.sin(Math.PI * t) + rib * .035;
        const z = -t;
        positions.push(x, y, z);
        uv.push(col / rows, t);
        const pigment = clamp(.48 + .24 * rib + .13 * (1 - edge) +
          .15 * Math.sin((t * 12 + edge * .6) * Math.PI) * edge + .26 * tips, .23, .99);
        colors.push(pigment * 1.11, pigment, pigment * (underside ? .83 : .95));
        if (row === segments || col === rows) continue;
        const at = offset + row * stride + col;
        if (underside) triangles.push(at, at + stride, at + 1, at + 1, at + stride, at + stride + 1);
        else triangles.push(at, at + 1, at + stride, at + 1, at + stride + 1, at + stride);
      }
    }
  }
  return coloredGeometry(positions, colors, triangles, uv);
}

function feathers(kit, root, key, material, placements) {
  const blade = surface(kit, 'feather-blade', () => featherGeometry());
  // Batch each physical wing section and color. The wing still has its own wrist hinge.
  const geometry = surface(kit, key, () => {
    const vertices = [];
    const colors = [];
    const triangles = [];
    const uv = [];
    const holder = new THREE.Object3D();
    const point = new THREE.Vector3();
    for (const [x, y, z, width, length, sweep, roll = 0] of placements) {
      holder.position.set(x, y, z);
      holder.rotation.set(0, sweep, roll);
      holder.scale.set(width, length, length);
      holder.updateMatrix();
      const offset = vertices.length / 3;
      for (let index = 0; index < blade.attributes.position.count; index++) {
        point.fromBufferAttribute(blade.attributes.position, index).applyMatrix4(holder.matrix);
        vertices.push(point.x, point.y, point.z);
      }
      for (const pigment of blade.attributes.color.array) colors.push(pigment);
      for (const index of blade.index.array) triangles.push(offset + index);
      for (const coordinate of blade.attributes.uv.array) uv.push(coordinate);
    }
    return coloredGeometry(vertices, colors, triangles, uv);
  });
  return sculpt(root, geometry, vertexPaint(kit, material), key);
}

function loft(kit, root, key, rings, material, pigment = scalePattern, subdivisions = 3) {
  const geometry = surface(kit, key, () => trunk(rings, subdivisions, 20, pigment));
  return sculpt(root, geometry, vertexPaint(kit, material), key);
}

function tube(kit, root, key, points, widths, heights, material, rows = 15, sides = 10, pigment = scalePattern) {
  const geometry = surface(kit, key, () => pipe(points, widths, heights, rows, sides, pigment));
  return sculpt(root, geometry, vertexPaint(kit, material), key);
}

function accentFor(kit, palette, normal, metal = '#a3c3d1') {
  return coat(kit, palette.accent?.isMaterial ? metal : normal, 'polished', .22);
}

function eyePair(kit, host, { spread, y, front, size, tilt = .29, iris }) {
  const eyes = host.userData.eyes ||= [];
  const rim = coat(kit, '#251f2e');
  const sheen = coat(kit, '#fff6da', 'polished', 0, .25);
  const lens = coat(kit, iris, 'polished', .07, .15);
  const pupil = coat(kit, '#14111c', 'polished');
  for (const side of pair) {
    const socket = hinge(host, 'Independent eyelid', side * spread, y, front);
    socket.rotation.set(0, side * tilt, -.15 * side);
    eyes.push(socket);
    bead(kit, socket, 'Dark eyelid', rim, 0, 0, 0, size, size * .80, .046);
    bead(kit, socket, 'Iris', lens, 0, 0, .027, size * .74, size * .66, .034);
    bead(kit, socket, 'Pupil', pupil, -.01, 0, .053, size * .24, size * .61, .014);
    bead(kit, socket, 'Catchlight', sheen, -.022, .024, .067, size * .18, size * .18, .007);
  }
  return eyes;
}

function legs(kit, body, key, shell, under, claw, frontOffset, rearOffset, birdFront = false) {
  const limbs = [];
  for (const side of pair) for (const front of [true, false]) {
    const feline = birdFront && !front;
    const raptor = birdFront && front;
    const shoulder = hinge(body, front ? 'Shoulder' : 'Hip',
      side * (front ? .25 : .31), front ? .61 : .53, front ? frontOffset : rearOffset);
    const elbow = hinge(shoulder, front ? 'Elbow' : 'Hock', 0, front ? -.30 : -.24, front ? -.07 : -.15);
    const foot = hinge(elbow, 'Paw', 0, front ? -.27 : -.25, .03);
    const part = front ? 'front' : 'rear';
    const girth = front ? .143 : .228;
    const thigh = tube(kit, shoulder, key + '-' + part + '-upper',
      [[0, .10, 0], [0, -.05, -.02], [0, -.22, front ? -.06 : -.12], [0, front ? -.31 : -.26, front ? -.07 : -.15]],
      [girth * .33, girth, girth * .68, .075], [.10, girth, girth * .76, .075], shell);
    thigh.scale.x = side;
    tube(kit, elbow, key + '-' + part + '-shin', [[0, .045, 0], [0, -.09, -.01], [0, -.189, .005], [0, -.263, .041]],
      [.073, .090, .063, .064], [.090, .09, .065, .073], raptor ? claw : under, 11, 10);
    bead(kit, foot, 'Weight-bearing pad', raptor ? claw : under, 0, .033, .052, .11, .060, .135);
    for (const toe of [-1, 0, 1]) {
      bead(kit, foot, 'Toe', raptor ? claw : under, toe * .07, .030, toe ? .118 : .154, .051, .044, .094);
      if (!feline) {
        const talon = hinge(foot, 'Talon', toe * .073, .043, toe ? .169 : .200);
        talon.rotation.y = toe * .22;
        tube(kit, talon, key + '-talon', [[0, 0, -.015], [0, .000, .045], [0, -.031, .088]],
          [.036, .026, .003], [.042, .025, .003], raptor ? coat(kit, '#3f2b2e', 'polished', .21) : claw, 8, 8);
      }
    }
    limbs.push({ joint: shoulder, elbow, foot, phase: front === (side > 0) ? 0 : Math.PI, front, side });
  }
  return limbs;
}

function wingPanel(start, tip, bottom, droop) {
  const at = vector(start);
  const end = vector(tip);
  const low = vector(bottom);
  const positions = [];
  const colors = [];
  const triangles = [];
  const point = new THREE.Vector3();
  const edge = new THREE.Vector3();
  const meshResolution = 12;
  addRows(positions, colors, triangles, meshResolution, meshResolution, (t, s) => {
    edge.copy(end).lerp(low, s);
    // Tension lifts the web only between its support fingers.
    point.copy(at).lerp(edge, t);
    point.y += (4 * s * (1 - s)) * (.022 + t * .072) * Math.sin(t * Math.PI) + t * s * droop;
    const vein = .13 * Math.cos((s * 5 + t * .8) * tau) ** 6 * (1 - t * .36);
    const seam = Math.sin(s * Math.PI);
    const scallop = Math.sin((s * 6 + 1.5 * Math.sin(t * 4)) * Math.PI) ** 2;
    const pigment = clamp(.47 + .26 * seam + .13 * t + vein, .28, .95);
    return { point: point.toArray(), pigment: [pigment * (1 + t * .11), pigment * (1 - t * .26 + .08 * scallop),
      pigment * (.92 - t * .27 + .13 * scallop)] };
  }, true);
  return coloredGeometry(positions, colors, triangles, gridUV(meshResolution, meshResolution));
}

function doubleFace(kit, color, key) {
  const toned = vertexPaint(kit, coat(kit, color, 'soft', .1));
  const id = 'sky-web:' + key + ':' + toned.uuid;
  if (!kit.materials.has(id)) {
    const reversible = toned.clone();
    reversible.side = THREE.DoubleSide;
    kit.materials.set(id, reversible);
  }
  return kit.materials.get(id);
}

function dragonWing(kit, body, side, shell, claw, webColor) {
  const shoulder = hinge(body, 'Flight shoulder', side * .32, .78, -.16);
  const mirror = hinge(shoulder, 'Wing root');
  mirror.scale.x = side;
  const tip = hinge(mirror, 'Folding wing wrist', .69, .11, .14);
  const web = doubleFace(kit, webColor, 'ember');
  const spans = [[.86, .03, -.12], [.65, -.05, -.64], [.33, -.08, -.85], [.01, -.04, -.76]];
  for (const [index, target] of spans.entries()) {
    const middle = [.5 * target[0], .12, .57 * target[2]];
    tube(kit, tip, 'dragon-finger-' + index, [[0, 0, 0], middle, target], [.072, .048, .003],
      [.069, .034, .003], index ? shell : claw, 11, 8);
    if (index) sculpt(tip, surface(kit, 'dragon-web-' + index,
      () => wingPanel([0, .015, -.01], spans[index - 1], target, -.027)), web, 'Scalloped wing membrane');
  }
  tube(kit, mirror, 'dragon-forewing-arm', [[0, 0, 0], [.27, .074, .08], [.69, .11, .14]], [.112, .083, .071],
    [.102, .080, .071], shell, 13, 12);
  tube(kit, tip, 'dragon-wrist-claw', [[0, .02, .02], [.046, .085, .07], [.064, .068, .136]],
    [.060, .043, .003], [.060, .039, .003], claw, 12, 9);
  sculpt(mirror, surface(kit, 'dragon-web-bridge', () =>
    wingPanel([.69, .11, .14], [.01, -.029, -.49], [.69, .02, -.62], -.034)), web, 'Proximal wing membrane');
  shoulder.rotation.z = .21 * side;
  tip.rotation.z = .12;
  return { shoulder, tip, side, rest: .21, curl: .12 };
}

function embercoil(kit, anatomy, palette) {
  const { shell, hue } = palette;
  const body = hinge(anatomy, 'Scaled dragon body');
  const head = hinge(body, 'Expressive dragon head', 0, 1.12, .40);
  const jaw = hinge(head, 'Hinged lower jaw', 0, -.18, .06);
  const tail = hinge(body, 'Tail root', 0, .503, -.68);
  const tailTip = hinge(tail, 'Tail tip', .07, -.02, -.61);
  const dark = coat(kit, hue.clone().multiplyScalar(.46));
  const scute = coat(kit, hue.clone().lerp(new THREE.Color(palette.accent?.isMaterial ? '#91bcc7' : '#b35b7c'), .62),
    'polished', .26);
  const warm = accentFor(kit, palette, '#ba6d3f');
  const ivory = coat(kit, '#ffdca3', 'polished', .14);
  const cinder = coat(kit, '#ffb256', 'polished', .14, .62);
  const membrane = hue.clone().lerp(new THREE.Color(palette.accent?.isMaterial ? '#629799' : '#b16b57'), .74);
  const basePattern = (t, u) => {
    const scale = .92 * scalePattern(t, u) + .06;
    const flame = smoothstep(Math.sin(u * tau) + .19 * Math.cos(t * 17), .09, .92);
    return [scale * (.84 + .22 * flame), scale * (.93 - .33 * flame), scale * (.95 - .125 * flame)];
  };
  loft(kit, body, 'embercoil-trunk', [[-.88, .52, .010, .010], [-.73, .52, .25, .26], [-.43, .62, .40, .40],
    [-.15, .64, .38, .426], [.14, .71, .34, .41], [.42, .84, .30, .37], [.65, 1.00, .19, .25],
    [.79, 1.05, .05, .08]], shell, basePattern, 6);
  loft(kit, head, 'embercoil-skull', [[-.31, .033, .011, .016], [-.24, .04, .21, .24], [-.05, .07, .33, .28],
    [.16, .04, .31, .235], [.32, -.01, .26, .167], [.53, -.044, .19, .108], [.59, -.050, .120, .073],
    [.652, -.051, .002, .020]], shell, basePattern, 4);
  loft(kit, jaw, 'embercoil-jaw', [[-.04, .0, .035, .015], [.09, -.017, .23, .070], [.32, -.028, .185, .066],
    [.51, -.003, .11, .046], [.548, 0, .004, .011]], dark, () => .87);
  const eyes = eyePair(kit, head, { spread: .228, y: .113, front: .334, size: .083, iris: '#f5bd64' });
  anatomy.userData.eyes = eyes;
  for (const side of pair) {
    const horn = hinge(head, 'Crown horn', side * .186, .228, -.12);
    horn.scale.x = side;
    tube(kit, horn, 'embercoil-crown-horn', [[0, 0, 0], [.107, .156, -.097], [.180, .315, -.19],
      [.169, .454, -.29], [.130, .483, -.386]], [.102, .086, .058, .028, .002],
    [.113, .077, .049, .026, .002], ivory, 33, 16, t => .69 + .26 * t - .10 * Math.cos(t * tau * 8));
    const cheek = hinge(head, 'Swept cheek spurs', side * .27, -.03, -.025);
    cheek.scale.x = side;
    for (const index of [0, 1, 2]) {
      tube(kit, cheek, 'embercoil-cheek-' + index, [[0, .08 * index, 0], [.10, .09 * index, -.13],
        [.15 + index * .04, .11 + .08 * index, -.28 - index * .065]], [.061, .046, .002], [.072, .049, .002],
      index > 0 ? warm : dark, 10, 8);
    }
    bead(kit, head, 'Brow ridge', dark, side * .222, .221, .276, .131, .046, .093, [-.15, side * .25, -.22 * side]);
    bead(kit, head, 'Nostril', dark, side * .113, .031, .575, .030, .017, .024, [-.17, side * .16, 0]);
    for (const [index, z] of [.38, .51].entries()) {
      const fang = hinge(head, 'Exposed fang', side * (.185 - index * .03), -.133, z);
      tube(kit, fang, 'embercoil-fang', [[0, 0, 0], [0, -.046, .016], [0, -.088, .004]],
        [.025, .019, .002], [.028, .018, .002], ivory, 9, 7);
    }

    const armor = hinge(body, 'Layered flank scutes', side * .35, .68, .16);
    armor.rotation.z = -side * (Math.PI / 2 + .08);
    const mirror = hinge(armor, 'Mirrored flank scutes');
    mirror.scale.x = side;
    feathers(kit, mirror, 'embercoil-flank-scutes', scute, Array.from({ length: 9 }, (_, index) => {
      const row = Math.floor(index / 3);
      const column = index % 3;
      const x = .153 - row * .159;
      return [x, .030 - .036 * row + .043 * column, -.19 * column - .078 * row,
        .59 - column * .089, .226 - column * .019, .27, -.32 * Math.sign(x)];
    }));
  }
  bead(kit, body, 'Ventral scutes', warm, 0, .682, .456, .241, .373, .184, [.45, 0, 0]);
  for (let index = 0; index < 6; index++) {
    const top = index / 5;
    bead(kit, body, 'Ventral shield edge', top > .55 ? ivory : warm, 0, .462 + top * .511,
      .540 + top * .070, .25 - top * .087, .025, .089, [.2, 0, 0]);
    const crest = hinge(body, 'Dorsal crest plate', 0, .87 + .10 * top, -.71 + top * .97);
    tube(kit, crest, 'embercoil-crest-' + index, [[0, 0, .05], [0, .105 + top * .093, -.01],
      [0, .149 + top * .085, -.082]], [.089, .058, .002], [.093, .065, .002], index > 2 ? warm : dark, 7, 7);
  }
  tube(kit, tail, 'embercoil-tail-trunk', [[0, 0, .04], [0, -.067, -.15], [.01, -.07, -.41], [.07, -.02, -.61]],
    [.165, .137, .108, .080], [.132, .122, .096, .077], shell, 19, 16);
  tube(kit, tailTip, 'embercoil-tail-whip', [[0, 0, .05], [.13, .061, -.25], [.30, .211, -.50], [.28, .32, -.71]],
    [.084, .059, .037, .009], [.078, .058, .041, .010], shell, 20, 14);
  const blade = hinge(tailTip, 'Emberpoint tail', .28, .32, -.68);
  tube(kit, blade, 'embercoil-tail-blade', [[0, -.012, .06], [.02, .064, 0], [.02, .132, -.093],
    [-.025, .166, -.183]], [.008, .097, .053, .003], [.024, .052, .032, .002], cinder, 17, 12).userData.bloom = true;
  const joints = legs(kit, body, 'embercoil', shell, dark, warm, .29, -.49);
  const wings = pair.map(side => dragonWing(kit, body, side, shell, warm, membrane));
  const breath = Array.from({ length: 5 }, (_, index) => {
    const mote = kit.mesh(head, 'gem', index % 2 ? cinder : ivory, 0, 0, .72, .02, .02, .02);
    mote.name = 'Ember breath';
    mote.visible = false;
    mote.userData.bloom = true;
    return mote;
  });
  return { type: 'dragon', body, head, jaw, tail, tailTip, joints, wings, breath, faceEyes: eyes,
    y: .67, z: -.18, scale: .94, stride: .22 };
}

function featheredWing(kit, body, key, side, colors, long = false) {
  const [dark, primary, covert] = colors;
  const shoulder = hinge(body, 'Feathered shoulder', side * (long ? .24 : .30), long ? .87 : .84, -.10);
  const mirror = hinge(shoulder, 'Mirrored feather frame');
  mirror.scale.x = side;
  const tip = hinge(mirror, 'Primary feather wrist', long ? .82 : .73, .035, .085);
  const rest = long ? .24 : .16;
  const curl = long ? .26 : .16;
  shoulder.rotation.z = rest * side;
  tip.rotation.z = curl;
  tube(kit, mirror, key + '-shoulder', [[-.075, 0, -.06], [.28, .057, .02], [.61, .045, .075], [.83, .037, .086]],
    [.125, .125, .113, .015], [.158, .169, .115, .016], dark, 14, 12, () => 1);
  feathers(kit, mirror, key + '-secondaries', primary, Array.from({ length: 7 }, (_, index) =>
    [.075 + index * .093, -.037, .015 + index * .013, .60 + index * .075,
      (long ? .61 : .58) + index * .027, -.11 - index * .058]));
  feathers(kit, mirror, key + '-coverts', covert, Array.from({ length: 6 }, (_, index) =>
    [.07 + index * .118, .084 - index * .008, .045 + index * .014, .43 + index * .052,
      .29 + index * .028, -.29 - index * .057]));
  feathers(kit, tip, key + '-primaries', primary, Array.from({ length: long ? 8 : 7 }, (_, index) =>
    [.015 + index * .044, .008 - index * .008, .012 - index * .043, .86 + index * .048,
      (long ? .80 : .70) + index * (long ? .101 : .079), -.35 - index * .147]));
  feathers(kit, tip, key + '-wrist-color', covert, Array.from({ length: 5 }, (_, index) =>
    [-.025 + index * .044, .067 - index * .007, .045 - index * .035, .57 + index * .056,
      .40 + index * .043, -.59 - index * .128]));
  return { shoulder, tip, side, rest, curl };
}

function vermilionPlume(kit, anatomy, palette) {
  const { shell, hue } = palette;
  const body = hinge(anatomy, 'Feline griffin torso');
  const head = hinge(body, 'Eagle head', 0, 1.18, .41);
  const tail = hinge(body, 'Lion tail', 0, .47, -.72);
  const plum = coat(kit, hue.clone().multiplyScalar(.67));
  const biscuit = coat(kit, '#c59463');
  const bright = accentFor(kit, palette, '#e9ac61');
  const fawn = coat(kit, palette.accent?.isMaterial ? '#e2ddc5' : '#fbe0ad');
  const chest = coat(kit, palette.accent?.isMaterial ? '#a2c2be' : '#f0c181');
  const ink = coat(kit, '#4c3536', 'polished');
  loft(kit, body, 'griffin-body', [[-.91, .49, .011, .016], [-.74, .51, .252, .242], [-.55, .57, .36, .30],
    [-.28, .59, .306, .31], [-.04, .63, .288, .37], [.24, .71, .34, .395], [.48, .81, .275, .33],
    [.61, .98, .127, .17], [.638, 1.075, .009, .011]], shell, (t, u) =>
    .83 + .12 * Math.sin(u * tau) + .05 * Math.cos(t * tau * 7), 5);
  loft(kit, head, 'griffin-skull', [[-.28, -.055, .013, .010], [-.21, -.023, .155, .194], [-.106, .028, .275, .259],
    [.091, .016, .279, .236], [.222, -.017, .239, .166], [.306, -.05, .149, .098], [.341, -.054, .023, .039]],
  fawn, (t, u) => .78 + .18 * Math.sin(u * tau) + .05 * Math.cos(u * 6 * tau), 4);
  tube(kit, head, 'griffin-beak', [[0, -.031, .239], [0, -.065, .357], [0, -.103, .439],
    [0, -.182, .453], [0, -.208, .387]], [.115, .127, .083, .047, .002],
  [.107, .102, .067, .030, .003], bright, 24, 18, (t, u) => .91 - t * .15 + .085 * Math.sin(u * tau));
  bead(kit, head, 'Beak parting line', ink, 0, -.174, .374, .068, .015, .065, [.36, 0, 0]);
  const eyes = eyePair(kit, head, { spread: .205, y: .056, front: .272, size: .076, tilt: .47, iris: '#ec9b42' });
  anatomy.userData.eyes = eyes;
  for (const side of pair) {
    const mantle = hinge(body, 'Cheek mantle', side * .136, 1.05, .382);
    mantle.scale.x = side;
    mantle.rotation.x = -.65;
    mantle.rotation.z = .44 * side;
    feathers(kit, mantle, 'griffin-mantle', chest, Array.from({ length: 4 }, (_, index) =>
      [.045 + index * .047, -.033 - index * .010, .19 - index * .064, .45, .30 + index * .083, .34 - index * .19]));
    const tufts = hinge(head, 'Pointed feather crest', side * .147, .178, -.041);
    tufts.scale.x = side;
    tufts.rotation.x = .63;
    feathers(kit, tufts, 'griffin-crest', plum, [[.045, .04, 0, .71, .43, -.28, .16],
      [.061, .015, -.04, .50, .37, -.5, .13], [.071, -.021, -.06, .42, .29, -.58, .08]]);
    bead(kit, head, 'Feather brow', plum, side * .197, .139, .231, .138, .036, .058, [-.085, side * .44, side * -.12]);
    bead(kit, head, 'Nostril', ink, side * .102, -.043, .363, .014, .011, .018, [-.34, side * .32, 0]);
    bead(kit, body, 'Haunch', shell, side * .257, .474, -.45, .21, .211, .28, [.25, .15 * side, .31 * side]);
    for (let index = 0; index < 3; index++) {
      bead(kit, body, 'Haunch markings', plum, side * (.336 - index * .010), .64 - index * .087,
        -.53 - index * .023, .049, .018, .113 - index * .016, [0, side * .34, side * .41]);
    }
  }
  bead(kit, body, 'Chest bib', fawn, 0, .775, .478, .246, .316, .145, [.46, 0, 0]);
  const wing = pair.map(side => featheredWing(kit, body, 'griffin-wing', side, [plum, shell, bright]));
  tube(kit, tail, 'griffin-tail', [[0, 0, .05], [0, -.013, -.23], [.10, .052, -.49],
    [.24, .21, -.69], [.25, .37, -.75]], [.09, .08, .064, .045, .026], [.09, .072, .052, .044, .028],
  biscuit, 22, 14, (t, u) => .74 + .17 * Math.cos(u * tau) + .09 * Math.sin(t * tau * 7));
  const tuft = hinge(tail, 'Tail tassel', .245, .366, -.745);
  tube(kit, tuft, 'griffin-tail-tassel', [[0, -.03, .01], [.03, .046, -.025], [.045, .15, -.068], [.023, .235, -.074]],
    [.038, .097, .047, .003], [.058, .088, .047, .002], plum, 16, 12, (t, u) => .8 + .11 * Math.sin(u * tau * 7));
  const joints = legs(kit, body, 'griffin', shell, biscuit, bright, .35, -.51, true);
  return { type: 'griffin', body, head, tail, tailTip: tuft, wings: wing, joints, faceEyes: eyes,
    y: .65, z: -.21, scale: .91, stride: .22 };
}

function flowingSpine(kit, root, key, material, points, width, tall, pigment) {
  const boneCount = 9;
  const rows = 60;
  const sides = 16;
  const geom = surface(kit, key, () => {
    const geometry = pipe(points, width, tall, rows, sides, pigment);
    const joints = [];
    const weights = [];
    for (let row = 0; row <= rows; row++) {
      const at = row / rows * (boneCount - 1);
      const index = Math.min(boneCount - 2, Math.floor(at));
      const fraction = at - index;
      for (let column = 0; column <= sides; column++) {
        joints.push(index, index + 1, 0, 0);
        weights.push(1 - fraction, fraction, 0, 0);
      }
    }
    geometry.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(joints, 4));
    geometry.setAttribute('skinWeight', new THREE.Float32BufferAttribute(weights, 4));
    return geometry;
  });
  const model = new THREE.SkinnedMesh(geom, vertexPaint(kit, material));
  model.name = 'Continuous weighted wyrm spine';
  model.castShadow = model.receiveShadow = true;
  model.frustumCulled = false; // The last bone can extend beyond the static rest bounds.
  const joints = [];
  const curve = new THREE.CatmullRomCurve3(points.map(vector));
  const previous = new THREE.Vector3();
  for (let index = 0; index < boneCount; index++) {
    const bone = new THREE.Bone();
    bone.name = 'Wyrm spine ' + (index + 1);
    const at = curve.getPointAt(index / (boneCount - 1));
    bone.position.copy(at).sub(previous);
    (joints.at(-1) || model).add(bone);
    joints.push(bone);
    previous.copy(at);
  }
  root.add(model);
  // Binding at the creature's local origin keeps cached geometry reusable with the same rest pose.
  model.updateMatrixWorld(true);
  model.bind(new THREE.Skeleton(joints));
  model.computeBoundingBox();
  return joints;
}

function leafFin(kit, root, key, mat, length, width) {
  const mesh = surface(kit, key, () => {
    const geometry = wingPanel([0, 0, 0], [.20 * width, length, -.56 * length], [.75 * width, .39 * length, -.24 * length], .02);
    const positions = geometry.attributes.position;
    const pigments = geometry.attributes.color;
    for (let index = 0; index < positions.count; index++) {
      const t = Math.floor(index / 10) / 9;
      const across = index % 10 / 9;
      positions.setX(index, positions.getX(index) + .24 * width * Math.sin(t * Math.PI) * Math.sin(across * Math.PI));
      positions.setZ(index, positions.getZ(index) - length * .35 * t * across * across);
      const stripe = .23 * Math.sin(t * Math.PI) * Math.exp(-40 * (across - .62) ** 2);
      pigments.setXYZ(index, pigments.getX(index) + stripe, pigments.getY(index) + stripe, pigments.getZ(index) + stripe);
    }
    geometry.computeVertexNormals();
    return geometry;
  });
  return sculpt(root, mesh, mat, 'Streamlined aurora ribbon');
}

function auroraSkein(kit, anatomy, palette) {
  const { shell, hue } = palette;
  const body = hinge(anatomy, 'Coiling aurora wyrm');
  const head = hinge(body, 'Wyrm crown', 0, 1.32, .62);
  const jaw = hinge(head, 'Wyrm jaw', 0, -.109, .027);
  const dorsal = doubleFace(kit, palette.accent?.isMaterial ? '#8ac4e3' : '#a6e2db', 'aurora');
  const ice = coat(kit, '#c4f4ef', 'polished', .14, .18);
  const inner = coat(kit, hue.clone().lerp(new THREE.Color('#6a8bbb'), .67), 'polished', .26);
  const dark = coat(kit, '#303c63', 'polished', .13);
  const luminous = coat(kit, '#b9fff0', 'polished', .10, .39);
  const marking = (t, u) => {
    const edge = Math.sin(u * tau);
    const band = Math.cos((u * 4 + t * 4.2) * tau);
    const scintillation = Math.cos(t * 44 * tau + u * tau * 4);
    const paler = Math.max(0, .8 - Math.abs(u - .35) * 4);
    return [.64 + .20 * edge + .13 * band + paler * .13, .65 + .13 * edge + .10 * band + .07 * scintillation,
      .76 + .10 * edge + .13 * band + paler * .14].map(value => clamp(value, .36, 1));
  };
  const spine = flowingSpine(kit, body, 'aurora-spine', shell,
    [[0, 1.278, .54], [0, 1.08, .35], [.22, .69, .10], [.35, .48, -.23], [.25, .383, -.53],
      [-.19, .36, -.76], [-.51, .49, -.97], [-.53, .76, -1.15], [-.30, .99, -1.40], [.17, 1.04, -1.55],
      [.51, .86, -1.75], [.62, .66, -1.89]],
    [.08, .163, .176, .150, .129, .110, .081, .042, .014], [.07, .160, .162, .148, .126, .092, .066, .047, .012], marking);
  loft(kit, head, 'aurora-skull', [[-.181, -.011, .02, .028], [-.112, .016, .153, .175],
    [.018, .032, .224, .181], [.143, .012, .204, .146], [.264, -.035, .146, .111],
    [.359, -.062, .101, .058], [.384, -.067, .008, .017]], shell, marking, 4);
  loft(kit, jaw, 'aurora-jaw', [[-.023, -.01, .009, .02], [.052, -.023, .156, .055], [.214, -.043, .137, .049],
    [.337, -.033, .061, .019], [.363, -.02, .002, .003]], inner, marking, 3);
  const eyes = eyePair(kit, head, { spread: .165, y: .041, front: .234, size: .064, iris: '#9bf0e0' });
  anatomy.userData.eyes = eyes;
  const ears = [];
  for (const side of pair) {
    const ribbon = hinge(head, 'Articulated cheek fin', side * .174, .03, -.03);
    ribbon.scale.x = side;
    ribbon.rotation.z = -.56 * side;
    leafFin(kit, ribbon, 'aurora-cheek-fin', dorsal, .52, .46);
    tube(kit, ribbon, 'aurora-cheek-frame', [[0, 0, 0], [.097, .19, -.115], [.14, .36, -.196], [.17, .465, -.291]],
      [.043, .038, .017, .004], [.040, .033, .014, .003], ice, 14, 9);
    const horn = hinge(head, 'Backward sweep of ice', side * .121, .156, -.086);
    horn.scale.x = side;
    tube(kit, horn, 'aurora-horn', [[0, 0, 0], [.06, .112, -.091], [.078, .246, -.114], [.039, .318, -.159]],
      [.061, .046, .022, .003], [.056, .043, .022, .002], ice, 17, 10);
    bead(kit, head, 'Moonlit brow', ice, side * .15, .121, .176, .090, .022, .046, [.03, side * .29, -.35 * side]);
    bead(kit, head, 'Nostril', dark, side * .065, -.012, .362, .017, .008, .014);
    ears.push({ ribbon, side });
  }
  for (let index = 2; index < spine.length; index += 2) {
    const fin = hinge(spine[index], 'Dorsal ice vane', 0, index > 5 ? .067 : .122);
    const span = 1 - index * .045;
    fin.scale.setScalar(span);
    leafFin(kit, fin, 'aurora-dorsal-fin', dorsal, .38, .10);
    const chip = kit.mesh(fin, 'gem', luminous, 0, .075, -.031, .039, .083, .051, [-.45, 0, 0]);
    chip.name = 'Luminescent alignment';
    chip.userData.bloom = true;
    for (const side of pair) {
      const fleck = bead(kit, spine[index], 'Pearl flank chevron', ice, side * (.189 - .018 * index), .037, .045,
        .015, .030 - .002 * index, .074 - .005 * index, [.13, 0, .33 * side]);
      fleck.userData.bloom = true;
    }
  }
  const streamer = hinge(spine.at(-1), 'Forked tail fin', 0, .018, 0);
  leafFin(kit, streamer, 'aurora-tail-fin', dorsal, .40, .42);
  const mirror = hinge(streamer, 'Forked tail fin');
  mirror.scale.x = -1;
  leafFin(kit, mirror, 'aurora-tail-fin', dorsal, .40, .42);
  const markingStone = kit.mesh(head, 'gem', luminous, 0, .157, .185, .041, .074, .025, [-.52, .11, 0]);
  markingStone.name = 'Ice crown ridge';
  markingStone.userData.bloom = true;
  return { type: 'wyrm', body, head, jaw, spine, ears, faceEyes: eyes,
    y: .67, z: -.22, scale: .86, stride: .08 };
}

function daystarPhoenix(kit, anatomy, palette) {
  const { shell, hue } = palette;
  const body = hinge(anatomy, 'Phoenix breast and haunches');
  const head = hinge(body, 'Phoenix head', 0, 1.31, .34);
  const tail = hinge(body, 'Layered phoenix tail', 0, .65, -.45);
  const brightGold = coat(kit, '#ffd99b', 'polished', .10, .13);
  const ochre = accentFor(kit, palette, '#c87a4a', '#8ab7cf');
  const edge = coat(kit, palette.accent?.isMaterial ? '#a9efff' : '#ec7645', 'soft', .11, .10);
  const dark = coat(kit, hue.clone().multiplyScalar(.58));
  const beak = coat(kit, '#f0b66a', 'polished', .27);
  const crown = hinge(head, 'Swept-back phoenix crest', 0, .162, -.027);
  crown.rotation.x = .96;
  const streak = (t, u) => {
    const belly = Math.max(0, -Math.sin(tau * u));
    return [.81 + .18 * belly, .69 + .13 * belly + .16 * Math.sin(t * tau * 9) ** 2,
      .62 + .25 * belly].map(value => clamp(value, .41, 1));
  };
  loft(kit, body, 'phoenix-torso', [[-.72, .59, .015, .020], [-.57, .65, .167, .177], [-.33, .72, .263, .244],
    [-.08, .81, .308, .316], [.11, .84, .293, .329], [.31, .90, .218, .248], [.45, 1.05, .143, .201],
    [.50, 1.26, .068, .051], [.51, 1.31, .008, .010]], shell, streak, 5);
  loft(kit, head, 'phoenix-head', [[-.191, .032, .011, .016], [-.140, .061, .122, .128],
    [-.01, .041, .179, .177], [.166, .02, .152, .148], [.241, -.026, .084, .084], [.286, -.036, .001, .013]],
  shell, streak, 4);
  tube(kit, head, 'phoenix-beak', [[0, -.028, .200], [0, -.041, .312], [0, -.073, .415], [0, -.109, .411]],
    [.084, .080, .034, .001], [.078, .061, .024, .004], beak, 19, 14, t => .84 + .14 * (1 - t));
  const eyes = eyePair(kit, head, { spread: .120, y: .058, front: .195, size: .058, tilt: .47, iris: '#ffe888' });
  anatomy.userData.eyes = eyes;
  for (const side of pair) {
    bead(kit, head, 'Eye blaze', brightGold, side * .133, .113, .081, .066, .028, .105, [.23, .10, side * -.18]);
    bead(kit, body, 'Warmer chest plumage', edge, side * .07, .913, .384, .115, .270, .073, [.47, side * .09, .16 * side]);
  }
  feathers(kit, crown, 'phoenix-crest-gold', brightGold, [[0, .0, .025, .85, .45, 0], [.052, -.017, 0, .62, .375, -.48],
    [-.065, -.017, 0, .62, .375, .48]]);
  feathers(kit, crown, 'phoenix-crest-rust', edge, [[.108, -.039, -.08, .62, .29, -.62],
    [-.103, -.036, -.08, .62, .29, .62]]);
  const wings = pair.map(side => featheredWing(kit, body, 'phoenix-wing', side, [shell, edge, brightGold], true));
  feathers(kit, body, 'phoenix-feathered-collar', ochre, Array.from({ length: 7 }, (_, index) => {
    const fan = index - 3;
    return [fan * .044, .90 - .041 * Math.abs(fan), .423 - .032 * Math.abs(fan), .55, .34,
      fan * -.24, fan * .29];
  }));
  feathers(kit, tail, 'phoenix-train', edge, Array.from({ length: 7 }, (_, index) => {
    const offset = index - 3;
    return [offset * .057, -.022 * Math.abs(offset), -.014 * Math.abs(offset), .85, 1.45 - .16 * Math.abs(offset),
      -.144 * offset, .12 * offset];
  }));
  feathers(kit, tail, 'phoenix-tail-inlay', brightGold, [[0, .086, -.040, .58, 1.26, -.09],
    [-.12, .068, -.042, .57, 1.09, .43], [.14, .070, -.025, .59, 1.07, -.49]]);
  const legs = pair.map(side => {
    const foot = hinge(body, 'Raptor foot', side * .135, .475, .057);
    tube(kit, foot, 'phoenix-shin', [[0, .07, -.015], [0, -.08, -.03], [0, -.19, .048]],
      [.046, .045, .035], [.051, .041, .041], ochre, 12, 10);
    for (const toe of [-1, 0, 1]) {
      bead(kit, foot, 'Talon segment', ochre, toe * .054, -.183, .105, .025, .029, .065, [0, -.38 * toe, 0]);
      bead(kit, foot, 'Talon point', dark, toe * .071, -.187, .150, .016, .020, .044, [.39, -.38 * toe, 0]);
    }
    return { joint: foot, phase: side > 0 ? 0 : Math.PI, front: false, side };
  });
  const flares = Array.from({ length: 3 }, (_, index) => {
    const ring = kit.mesh(body, 'ring', kit.paint(index ? '#ffa95e' : '#ffdec0', .75, .06, 'polished'),
      0, .75, .56, .026, .026, .026);
    ring.name = 'Radiant pulse on impact';
    ring.userData.bloom = true;
    ring.visible = false;
    return ring;
  });
  return { type: 'phoenix', body, head, tail, crown, wings, joints: legs, flares, faceEyes: eyes,
    y: .76, z: -.30, scale: .85, stride: .12 };
}

export const skyModels = Object.freeze({
  embercoil,
  'vermilion-plume': vermilionPlume,
  'aurora-skein': auroraSkein,
  'daystar-phoenix': daystarPhoenix
});

function strideLegs(rig, phase, movement, strike) {
  for (const { joint, elbow, foot, phase: offset, front, side } of rig.joints || []) {
    const beat = phase + offset;
    const excursion = Math.sin(beat);
    const recoil = side > 0 && front && rig.type === 'griffin' ? strike * -.52 : strike * .15;
    joint.rotation.x = excursion * movement * .40 + recoil;
    if (elbow) elbow.rotation.x = Math.max(0, -Math.cos(beat)) * movement * .37 + recoil * .6;
    if (foot) foot.rotation.x = -movement * excursion * .19 - recoil * .2;
  }
}

function markedBreathe(rig, time, motion, enabled) {
  for (const [index, spark] of (rig.breath || []).entries()) {
    const radius = (motion - .057) * (6.2 + .44 * index);
    spark.visible = enabled && radius > 0 && radius < 1.85;
    if (!spark.visible) continue;
    const swirl = index * 2.39 + time * 4;
    const scale = .04 + Math.sin(Math.PI * radius / 1.85) * (.108 - index * .013);
    spark.position.set(Math.sin(swirl) * radius * .159, -.159 + Math.cos(swirl) * radius * .118, .65 + radius);
    spark.rotation.set(time * 3, swirl, time);
    spark.scale.set(scale, scale * .91, scale * 2.47);
  }
}

export function animateSkyCreature(rig, time, phase = 0, { activity = 0, working = false, strikeAge = Infinity,
  celebration = 0, reducedMotion = false, attackEffects = true } = {}) {
  const movement = reducedMotion ? 0 : clamp(activity, 0, 1);
  const stillness = working ? .4 : 1;
  const huge = rig.heavy ? .72 : 1;
  const stride = time * 11.4 * huge + phase;
  const flight = time * 7.7 * huge + phase;
  const curious = reducedMotion ? 0 : Math.sin(time * 1.82 + phase);
  const breathing = reducedMotion ? 0 : Math.sin(time * 2.47 + phase);
  const strikeTime = reducedMotion ? Infinity : strikeAge;
  const strike = strikeTime >= 0 && strikeTime < .41 ? Math.sin(Math.PI * strikeTime / .41) : 0;
  const { body, head, tail, tailTip, jaw, ears, spine, wings, crown, flares } = rig;
  strideLegs(rig, stride, movement, strike);
  const avian = rig.type === 'phoenix' || rig.type === 'griffin';
  const hover = rig.type === 'phoenix' || rig.type === 'wyrm';
  const lift = hover ? .11 + .18 * movement : (avian && !working ? .28 * movement : .025 * movement);
  body.position.y = reducedMotion ? 0 : Math.max(0, lift + .024 * breathing + strike * (avian ? .115 : .033));
  body.rotation.x = reducedMotion ? 0 : movement * .06 * Math.sin(flight) + strike * (avian ? .13 : .06);
  body.rotation.z = movement * .037 * Math.sin(flight) + (reducedMotion ? 0 : celebration * .077);
  head.rotation.x = .058 * breathing - strike * (avian ? -.27 : .105);
  head.rotation.y = .133 * curious * stillness;
  head.rotation.z = .066 * curious * stillness;
  if (jaw) jaw.rotation.x = strike * (rig.type === 'dragon' ? .54 : .38);
  if (tail) {
    tail.rotation.y = curious * .21 + movement * .22 * Math.sin(flight * .74) - strike * .26;
    tail.rotation.x = .081 * breathing + strike * .129;
  }
  if (tailTip) tailTip.rotation.z = .28 * curious + movement * Math.sin(flight * .92) * .18;
  for (const { shoulder, tip, side, rest, curl } of wings || []) {
    const amplitude = avian ? .15 + movement * .52 : .045 + movement * .25;
    const flap = reducedMotion ? 0 : amplitude * Math.sin(flight);
    shoulder.rotation.z = side * (rest + flap + strike * (avian ? .51 : .24));
    shoulder.rotation.y = side * (movement * .115 + strike * .24 + .052 * curious);
    shoulder.rotation.x = strike * .17;
    // The wrist sits inside a mirrored coordinate frame for the left wing.
    tip.rotation.z = curl + (reducedMotion ? 0 : Math.sin(flight - .72) * amplitude * .62 + strike * .11);
    tip.rotation.y = movement * .15 * Math.sin(flight - .58) - strike * .18;
  }
  if (crown) crown.rotation.x = .96 + .071 * breathing + strike * .33;
  for (const { ribbon, side } of ears || []) ribbon.rotation.z = side * (-.56 + .19 * breathing + strike * .20);
  spine?.forEach((bone, index) => {
    const wave = reducedMotion ? 0 : Math.sin(flight * (.45 + movement * .18) - index * .92);
    bone.rotation.y = index ? wave * (.052 + movement * .15) : 0;
    bone.rotation.z = index ? wave * (.041 + movement * .052) + strike * (index > 3 ? -.051 : .074) : 0;
    bone.rotation.x = index ? wave * .025 : 0;
  });
  markedBreathe(rig, time, strikeTime, attackEffects && !reducedMotion);
  for (const [index, ring] of (flares || []).entries()) {
    const ripple = (strikeTime - index * .048) * 3.42;
    ring.visible = attackEffects && !reducedMotion && ripple > 0 && ripple < 1;
    if (!ring.visible) continue;
    ring.position.z = .61 + ripple * 1.25;
    ring.rotation.z = time * .52;
    ring.scale.setScalar(.14 + .54 * ripple);
  }
}
