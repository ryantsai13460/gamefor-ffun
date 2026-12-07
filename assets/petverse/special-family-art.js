import * as THREE from './vendor/three/three.module.min.js';
import { specialPalette } from './special-family-surfaces.js?v=20261207-3';
import { companionAttackStyle, strikeMotion } from './companion-strikes.js?v=20261203-5';
import { gaitForSpecies, gaitFrame, jointedPaw, posePaw } from './remaster-rig.js?v=20261207-1';
import { sculptFlagshipCreature } from './flagship-creature-art.js?v=20261207-3';

const sides = [-1, 1];
const tau = 2 * Math.PI;
const { clamp, damp, lerp, smoothstep } = THREE.MathUtils;

function pivot(host, name, x = 0, y = 0, z = 0) {
  const joint = new THREE.Group();
  joint.name = name;
  joint.position.set(x, y, z);
  host.add(joint);
  return joint;
}

/** Elongated lofts have UVs for the painted coat and continuous normals at their seams. */
function hull(kit, host, name, material, rings, resolution = 12) {
  const key = 'pet-hull:' + resolution + ':' + JSON.stringify(rings);
  if (!kit.geometries[key]) {
    const curve = new THREE.CatmullRomCurve3(rings.map(([width, height, z]) => new THREE.Vector3(width, height, z)));
    const positions = [];
    const uv = [];
    const faces = [];
    const rows = (rings.length - 1) * 3;
    for (let row = 0; row <= rows; row++) {
      const v = row / rows;
      const point = curve.getPoint(v);
      for (let column = 0; column <= resolution; column++) {
        const u = column / resolution;
        const theta = u * tau;
        positions.push(Math.max(.002, point.x) * Math.cos(theta),
          Math.max(.002, point.y) * Math.sin(theta), point.z);
        uv.push(u, v);
        if (!row || !column) continue;
        const corner = row * (resolution + 1) + column;
        faces.push(corner - resolution - 2, corner - resolution - 1, corner - 1,
          corner - resolution - 1, corner, corner - 1);
      }
    }
    const mesh = new THREE.BufferGeometry();
    mesh.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    mesh.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    mesh.setIndex(faces);
    mesh.computeVertexNormals();
    const normals = mesh.attributes.normal;
    for (let row = 0; row <= rows; row++) {
      const left = row * (resolution + 1);
      const right = left + resolution;
      const blended = new THREE.Vector3().fromBufferAttribute(normals, left)
        .add(new THREE.Vector3().fromBufferAttribute(normals, right)).normalize();
      for (const index of [left, right]) normals.setXYZ(index, blended.x, blended.y, blended.z);
    }
    kit.geometries[key] = mesh;
  }
  const part = new THREE.Mesh(kit.geometries[key], material);
  part.name = name;
  part.castShadow = true;
  part.receiveShadow = true;
  host.add(part);
  return part;
}

function part(kit, host, name, shape, material, x, y, z, width, height, depth, rotation) {
  const mesh = kit.mesh(host, shape, material, x, y, z, width, height, depth, rotation);
  mesh.name = name;
  return mesh;
}

function span(kit, host, name, shape, material, start, end, width, depth = width) {
  const direction = new THREE.Vector3(...end).sub(new THREE.Vector3(...start));
  const center = new THREE.Vector3(...start).addScaledVector(direction, .5);
  const mesh = part(kit, host, name, shape, material, ...center, width, direction.length() * (shape === 'soft' ? .55 : 1), depth);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
  return mesh;
}

function sail(kit, host, name, material, coordinates, ridge = .12) {
  const key = 'pet-sail:' + JSON.stringify([coordinates, ridge]);
  if (!kit.geometries[key]) {
    const outline = coordinates.map(point => new THREE.Vector3(...point));
    const center = new THREE.Vector3();
    outline.forEach(point => center.add(point));
    center.divideScalar(outline.length);
    center.y += ridge;
    const positions = [...center];
    const uv = [.5, .5];
    const faces = [];
    for (const [index, point] of outline.entries()) {
      const previous = outline.at(index - 1);
      const next = outline[(index + 1) % outline.length];
      positions.push(...point.clone().multiplyScalar(.84).addScaledVector(previous, .08).addScaledVector(next, .08));
      uv.push(.5 + .49 * Math.cos(index * tau / outline.length), .5 + .49 * Math.sin(index * tau / outline.length));
      faces.push(0, index + 1, (index + 1) % outline.length + 1);
    }
    const mesh = new THREE.BufferGeometry();
    mesh.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    mesh.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    mesh.setIndex(faces);
    mesh.computeVertexNormals();
    kit.geometries[key] = mesh;
  }
  const mesh = new THREE.Mesh(kit.geometries[key], material);
  mesh.name = name;
  mesh.receiveShadow = true;
  host.add(mesh);
  return mesh;
}

function teethRing(kit) {
  const key = 'pet-gear';
  if (!kit.geometries[key]) {
    const shape = new THREE.Shape();
    for (let index = 0; index < 40; index++) {
      const angle = index / 40 * tau;
      const radius = index % 4 === 0 || index % 4 === 3 ? .79 : 1;
      const point = [Math.cos(angle) * radius, Math.sin(angle) * radius];
      if (index) shape.lineTo(...point);
      else shape.moveTo(...point);
    }
    shape.closePath();
    const hole = new THREE.Path();
    hole.absarc(0, 0, .43, 0, tau, true);
    shape.holes.push(hole);
    kit.geometries[key] = new THREE.ExtrudeGeometry(shape, { depth: .2, bevelEnabled: false, curveSegments: 10 });
  }
  return kit.geometries[key];
}

function gear(kit, host, rig, x, y, z, scale, axis, side) {
  const pulley = pivot(host, 'Articulated gear mount', x, y, z);
  if (axis === 'x') pulley.rotation.y = Math.PI * side / 2;
  const wheel = new THREE.Mesh(teethRing(kit), rig.palette.copper);
  wheel.name = 'Toothed rotating gear';
  wheel.scale.setScalar(scale);
  pulley.add(wheel);
  rig.gears.push(wheel);
  part(kit, pulley, 'Hinge energy bearing', 'bead', rig.palette.light, 0, 0, scale * .12, scale * .33, scale * .33, scale * .17);
}

function tail(kit, rig, host, x, y, z, length, width, curve, tip = 'tuft') {
  const root = pivot(host, 'Tail base', x, y, z);
  root.rotation.z = curve;
  const lower = pivot(root, 'Tail wrist', 0, .08, -length * .53);
  const { shell, trim, shade } = rig.palette;
  const proximal = hull(kit, root, 'Tapered tail base', shell,
    [[.055, .055, -.60], [.22, .17, -.36], [.25, .19, -.13], [.022, .022, .12]], 10);
  proximal.scale.set(width * 3.4, width * 3.4, length);
  const distal = hull(kit, lower, 'Tapered tail end', trim,
    [[.005, .007, -.53], [.16, .12, -.34], [.22, .17, -.14], [.11, .10, .10]], 10);
  distal.scale.set(width * 2.9, width * 3.1, length);
  if (tip === 'spike') part(kit, lower, 'Tail sting', 'gem', shade, 0, .02, -length * .48, .11, .13, .15,
    [-Math.PI / 2, 0, 0]);
  rig.tails.push({ root, lower, curve, yaw: 0, phase: x * 2.8 + curve });
  return { root, lower };
}

function eyesOn(kit, rig, head, spread, y, z, size, flank = false) {
  const pupil = kit.paint('#241b31', 0, 0, 'polished');
  for (const side of sides) {
    const eye = pivot(head, 'Blinking eye', side * spread, y, z);
    eye.rotation.y = side * .33;
    part(kit, eye, 'Sculpted eyelid', 'bead', rig.palette.dark, 0, 0, -.015, size * 1.14, size * 1.24, size * .55);
    part(kit, eye, 'Colored iris', 'bead', rig.palette.light, 0, 0, size * .30, size * .76, size * .93, size * .34);
    part(kit, eye, 'Pupil', 'bead', pupil, 0, 0, size * .58, size * .42, size * .71, size * .22);
    if (!flank) part(kit, eye, 'Eye glint', 'bead', '#fffaf0', -.022, .028, size * .78, size * .20, size * .20, size * .08);
    rig.eyes.push(eye);
  }
}

function antlers(kit, rig, head, spread, scale, crystalline = false) {
  const { trim, light } = rig.palette;
  for (const side of sides) {
    const rack = pivot(head, 'Branched antler', side * spread, .25, -.05);
    const s = value => value * scale;
    span(kit, rack, 'Antler main tine', 'soft', trim, [0, 0, 0], [s(side * .16), s(.51), s(-.19)], s(.043));
    for (let index = 0; index < 3; index++) {
      const y = s(.19 + index * .11);
      const x = s(side * (.045 + index * .035));
      const z = s(-.08 - index * .032);
      span(kit, rack, 'Antler branch', crystalline ? 'cone' : 'soft', index === 2 ? light : trim,
        [x, y, z], [x + s(side * (.17 - index * .03)), y + s(.15), z + s(.075)], s(.031 - index * .005));
    }
  }
}

function headArt(kit, rig, host, x, y, z, kind, size = 1, flank = false) {
  const head = pivot(host, 'Articulated head', x, y, z);
  head.scale.setScalar(size);
  const { shell, trim, light, shade, under, dark, family, theme } = rig.palette;
  const feline = ['lynx', 'lion', 'tiger'].includes(kind);
  const bird = ['phoenix', 'griffin', 'bird', 'penguin', 'parrot', 'dove'].includes(kind);
  const horned = ['dragon', 'hydra', 'wyvern', 'serpent', 'kirin'].includes(kind);
  const cervid = kind === 'stag' || kind === 'kirin';
  const reptile = horned && !cervid;
  const aquatic = ['leviathan', 'dolphin', 'shark'].includes(kind);
  const mechanical = family === 'mechanical' || theme === 'nutcracker';
  const long = horned || aquatic || kind === 'wolf' || kind === 'fox' || cervid;
  const wide = kind === 'bear' || feline;
  const beaked = bird;
  const extent = wide ? .34 : cervid || kind === 'fox' ? .235 : .28;
  const brow = reptile || aquatic ? .26 : .211;
  const forward = reptile || aquatic ? .31 : .22;
  hull(kit, head, 'Sculpted cranium', shell, [
    [.008, .012, -.29], [extent * .79, .205, -.16], [extent, cervid ? .229 : .257, .08],
    [extent * .77, .178, forward], [.04, .055, forward + .043]
  ]);
  const muzzle = beaked ? .25 : aquatic ? .35 : reptile ? .44 : long ? .30 : .20;
  const nose = forward - .06 + muzzle;
  const snout = pivot(head, beaked ? 'Curved divisional beak' : 'Chiseled muzzle', 0, -.079, forward - .06);
  const snoutWidth = reptile ? .226 : cervid || kind === 'fox' ? .130 : .171;
  hull(kit, snout, 'Upper muzzle', beaked ? trim : reptile || aquatic ? shell : under,
    [[snoutWidth, .105, -.052], [snoutWidth * .96, .102, muzzle * .48],
      [beaked ? .082 : snoutWidth * (kind === 'fox' ? .57 : .72), .065, muzzle],
      [.001, .002, muzzle + .05]]);
  const jaw = pivot(head, 'Hinged jaw', 0, -.144, forward - .07);
  if (reptile || aquatic) hull(kit, jaw, 'Lower hinged jaw', under,
    [[snoutWidth, .045, -.110], [snoutWidth * .82, .058, muzzle * .43], [snoutWidth * .65, .042, muzzle * .9], [.006, .002, muzzle]]);
  else part(kit, jaw, 'Lower muzzle', 'bead', beaked ? shade : under, 0, -.02, muzzle * .55, beaked ? .076 : .116, .050, muzzle * .74);
  if (!beaked && !reptile && !aquatic) {
    part(kit, head, 'Glossy nose leather', 'bead', dark, 0, -.054, nose - .016, .062, .036, .044);
  }
  eyesOn(kit, rig, head, extent * (reptile || aquatic ? .78 : .70), .071, brow, reptile ? .063 : wide ? .078 : .073, flank);
  for (const side of sides) {
    const angled = side * .16;
    if (!flank) span(kit, head, 'Brow ridge', mechanical ? 'facet' : 'soft', shade,
      [side * extent * .53, .153, brow + .035], [side * extent, .172, brow - .043], .046);
    const ear = pivot(head, 'Articulated ear or crest', side * extent * .70, .16, -.074);
    ear.rotation.z = -angled;
    rig.ears.push({ ear, side, angled });
    if (bird) {
      span(kit, ear, 'Crest feather', 'cone', trim, [0, 0, 0], [side * .075, .29, -.17], .083);
      if (kind === 'phoenix' || kind === 'parrot') {
        span(kit, ear, 'Longer trailing crest feather', 'soft', light, [0, .09, -.02], [side * .03, .34, -.26], .039);
      }
    } else if (reptile) {
      const crescent = /crescent|plume|plasma/.test(rig.detail);
      const hornEnd = [side * (crescent ? .055 : .17), crescent ? .58 : .36, crescent ? -.24 : -.30];
      span(kit, ear, 'Curved horn base', 'soft', trim, [0, 0, 0], [side * .10, .19, -.105], .088);
      span(kit, ear, 'Sculpted crown horn', 'cone', light, [side * .09, .13, -.069], hornEnd, .071);
      span(kit, head, 'Scalloped cheek spur', 'cone', trim, [side * .183, -.018, .03], [side * .35, .123, -.244], .077);
      if (!flank) part(kit, head, 'Reptilian nostril', 'bead', dark, side * .105, -.002, nose - .015, .030, .019, .025);
      if (!flank && kind !== 'hydra' && kind !== 'serpent' && theme !== 'gingerbread') {
        span(kit, head, 'Pearly visible tooth', 'cone', trim, [side * .147, -.121, nose - .09],
          [side * .131, -.207, nose - .077], .029);
      }
    } else if (aquatic) {
      sail(kit, ear, 'Articulated ear fin', shell, [[0, 0, 0], [side * .23, .21, -.02],
        [side * .37, .30, -.24], [side * .15, -.09, -.22]], .019);
      part(kit, head, 'Lateral gill groove', 'bead', shade, side * .246, -.089, .091, .025, .10, .049,
        [-.20, 0, side * -.14]);
    } else {
      const height = kind === 'hare' || /antenna/.test(rig.detail) ? .38 : wide && kind !== 'lynx' ? .13 :
        kind === 'fox' || kind === 'lynx' ? .31 : .24;
      const earKind = kind === 'bear' ? 'soft' : 'cone';
      span(kit, ear, 'Outer ear', earKind, !theme ? shell : trim, [0, 0, 0], [side * .102, height, -.028], .118, .054);
      span(kit, ear, 'Inner ear', 'soft', trim, [0, .039, .035], [side * .042, height * .76, .037], .049, .017);
    }
  }
  if (cervid || /antlers/.test(rig.detail)) {
    antlers(kit, rig, head, .16, kind === 'kirin' ? 1.20 : cervid ? 1.06 : .55,
      kind === 'kirin' || theme === 'frost' || /prism|frost/.test(rig.detail));
  }
  if (mechanical && !flank) {
    const facePlate = part(kit, head, 'Jointed brow armor', 'facet', rig.palette.copper, 0, .169, .056, .21, .105, .20, [0, .22, 0]);
    facePlate.castShadow = true;
  }
  rig.heads.push({ head, jaw, phase: x * 8, baseline: y });
  return head;
}

function hooved(kind) { return kind === 'kirin' || kind === 'stag'; }

function legs(kit, rig, kind, body, front, rear, height, width) {
  const { shell, shade, trim, theme, family } = rig.palette;
  const bird = ['bird', 'griffin', 'phoenix', 'dove', 'parrot', 'penguin'].includes(kind);
  const mechanical = family === 'mechanical' || theme === 'nutcracker';
  for (const end of rear == null ? [1] : [1, -1]) for (const side of sides) {
    const baseline = height * .86 + .098;
    const upper = pivot(body, 'Ground gait hip', side * width, baseline, end > 0 ? front : rear);
    const knee = pivot(upper, 'Ground gait knee', 0, -height * .43, end * .07);
    const paw = pivot(knee, 'Ground gait foot', 0, -height * .43, -end * .05);
    const radius = bird ? .067 : hooved(kind) ? .088 : .119;
    const jointColor = mechanical ? trim : shell;
    span(kit, upper, 'Anatomical hindquarter or shoulder', 'soft', jointColor, [0, .055, 0], [0, -height * .48, end * .065], radius * 1.25);
    span(kit, knee, 'Tapered shin', mechanical ? 'beam' : 'soft', mechanical ? shade : shell,
      [0, .035, 0], [0, -height * .46, -end * .05], radius * .78);
    const toe = part(kit, paw, 'Padded foot', hooved(kind) ? 'facet' : 'soft', bird || hooved(kind) ? trim : shade,
      0, -.031, .048, radius, .070, bird ? .132 : .147);
    toe.castShadow = true;
    if (bird) {
      for (const digit of [-1, 0, 1]) {
        span(kit, paw, 'Curved talon', 'cone', trim, [digit * .034, -.016, .065], [digit * .061, -.055, .20], .025);
      }
    }
    if (mechanical) gear(kit, knee, rig, side * .045, .016, 0, radius * .72, 'x', side);
    rig.legs.push({ ...jointedPaw(upper, knee, paw, { side, end, stride: rig.stride }), upper, paw });
  }
}

function feather(kit, host, rig, name, x, y, z, width, depth, roll, index) {
  const { shell, trim, under } = rig.palette;
  const hinge = pivot(host, name, x, y, z);
  const vane = hull(kit, hinge, 'Tapered feather vane', index % 3 === 0 ? trim : index % 3 === 1 ? shell : under,
    [[.003, .004, -.95], [.21, .037, -.61], [.29, .083, -.25], [.09, .026, .055]], 8);
  vane.scale.set(width, width, depth);
  hinge.rotation.z = roll;
  rig.feathers.push({ hinge, roll, phase: index * .34 });
  return hinge;
}

function wings(kit, rig, kind, profile = {}) {
  const { body, palette } = rig;
  const { shell, shade, trim, family } = palette;
  const bird = ['phoenix', 'bird', 'griffin', 'dove', 'parrot'].includes(kind);
  const butterfly = kind === 'butterfly';
  const fin = ['leviathan', 'shark', 'dolphin', 'turtle'].includes(kind);
  const dragon = ['dragon', 'hydra', 'wyvern'].includes(kind);
  const mechanical = family === 'mechanical' || palette.theme === 'nutcracker';
  const spanScale = profile.wingspan;
  for (const side of sides) {
    const shoulder = pivot(body, 'Articulated wing shoulder', side * .22, profile.y, .09);
    const wrist = pivot(shoulder, 'Articulated wing wrist', side * .55 * spanScale, dragon ? .15 : .06, dragon ? .14 : .02);
    const rootSpan = spanScale * (dragon ? .75 : .56);
    const material = mechanical ? trim : shell;
    if (bird) {
      const feathers = kind === 'phoenix' ? 6 : 4;
      for (let index = 0; index < feathers; index++) {
        feather(kit, index < 2 ? shoulder : wrist, rig, 'Layered primary feather',
          side * (index < 2 ? .10 + .18 * index : -.17 + .14 * (index - 2)) * spanScale,
          .04 + .011 * index, -.07 - .019 * index, .48, (.51 + index * .14) * spanScale, side * index * .025, index);
      }
    }
    const panel = butterfly ? [[0, 0, 0], [side * rootSpan, .14, .42], [side * rootSpan * 1.37, .08, .07],
      [side * rootSpan, -.04, -.50], [side * rootSpan * .39, -.06, -.77], [0, 0, -.21]] :
      dragon ? [[0, 0, .03], [side * rootSpan * .73, .15, .14], [side * rootSpan * .88, .05, -.34],
        [side * rootSpan * .62, -.035, -.61], [side * rootSpan * .34, .02, -.45], [0, -.02, -.62]] :
      [[0, 0, 0], [side * rootSpan, .08, .10], [side * rootSpan * .86, -.01, -.28], [side * rootSpan * .44, 0, -.23], [0, -.02, -.58]];
    sail(kit, shoulder, fin ? 'Cambered steering fin' : 'Cambered inner wing', material, panel);
    if (!fin) {
      const wingShape = dragon ?
        [[0, 0, .025], [side * rootSpan, .085, .11], [side * rootSpan * .82, .025, -.21],
          [side * rootSpan * .69, -.026, -.58], [side * rootSpan * .49, .011, -.44], [side * rootSpan * .29, -.055, -.76],
          [side * rootSpan * .14, .012, -.55], [0, -.037, -.51]] :
        [[0, 0, .11], [side * rootSpan, -.03, .09], [side * rootSpan * .86, -.02, -.21], [side * rootSpan * .54, -.03, -.18],
          [side * rootSpan * .39, -.06, -.46], [side * rootSpan * .14, -.03, -.34], [0, -.02, -.43]];
      sail(kit, wrist, 'Scalloped outer flight surface', bird ? material : shell, wingShape, .085);
      span(kit, shoulder, 'Wing spar', 'soft', shade, [0, 0, .03],
        dragon ? [side * rootSpan * .74, .18, .16] : [side * rootSpan, .08, .08], dragon ? .055 : .048);
      span(kit, wrist, 'Wingtip spar', mechanical ? 'beam' : 'soft', trim, [0, 0, .09], [side * rootSpan, -.03, .08], .026);
      if (dragon) {
        for (const index of kind === 'hydra' ? [5] : [3, 5, 7]) {
          const [x, y, z] = wingShape[index];
          span(kit, wrist, 'Sculpted membrane rib', mechanical ? 'beam' : 'soft', index === 3 ? trim : shade,
            [0, .055, .025], [x * .92, y + .023, z * .87], .028 - index * .0018);
        }
      }
      if (mechanical) gear(kit, wrist, rig, 0, .026, .025, .088, 'z', side);
      if ((butterfly && rig.id !== 'evening-lanternfly') || family === 'chromatic') {
        const gem = part(kit, shoulder, 'Luminous wing eyespot', 'gem', trim, side * rootSpan * .7, .097, -.14, .071, .023, .092);
        gem.rotation.y = side * .38;
      }
    }
    rig.wings.push({ shoulder, wrist, side, fin, butterfly, rest: fin ? .12 : bird ? .27 : .31 });
  }
}

function mane(kit, rig, head, positions, length, name, size) {
  for (const [index, [x, y, z]] of positions.entries()) {
    const angle = index * tau / positions.length;
    const material = index % 2 ? rig.palette.trim : rig.palette.shade;
    span(kit, head, name, 'soft', material, [x, y, z],
      [x * 1.31, y + Math.sin(angle) * length, z - length], size, size * .56);
  }
}

function quadruped(kit, rig, spec, kind, anatomy) {
  const { body, palette } = rig;
  const { shell, trim, shade, under } = palette;
  const { long, breadth, height, wingspan } = anatomy;
  const mounted = ['dragon', 'wyvern', 'hydra', 'griffin'].includes(kind);
  const hooves = hooved(kind);
  const feline = ['lion', 'lynx', 'tiger'].includes(kind);
  const turtle = kind === 'turtle';
  const hind = kind === 'hare' || kind === 'bear' ? .19 : .10;
  const hipHeight = turtle ? .22 : height * (hooves ? .84 : hind + .61);
  const torso = hull(kit, body, 'Contour of torso', shell, [
    [.015, .012, -.81], [.30, .31, -.57], [.40, .365, -.29],
    [.38, .29, .05], [.43, .37, .38], [.24, .26, .59], [.010, .012, .70]
  ]);
  torso.position.y = height;
  torso.scale.set(breadth * (hooves ? .76 : 1), turtle ? .73 : hooves ? .78 : 1, long);
  part(kit, body, 'Modeled breast patch', 'soft', under, 0, height - .118, long * .311, (hooves ? .209 : .29) * breadth,
    hooves ? .23 : .29, .38);
  if (turtle) {
    const dome = part(kit, body, 'Domed carapace', 'soft', trim, 0, height + .15, -.10, .53, .40, .68);
    dome.castShadow = true;
    for (let index = 0; index < 5; index++) {
      part(kit, body, 'Sculpted dorsal carapace seam', 'facet', shade, 0, height + .499 - .025 * Math.abs(index - 2),
        -.54 + index * .19, .135, .068, .124, [0, index * .28, 0]);
    }
  }
  if (kind === 'hydra') {
    for (const offset of [-1, 0, 1]) {
      const neck = pivot(body, 'Hydra neck joint', offset * .265, height + .074, .30);
      neck.rotation.z = -offset * .17;
      span(kit, neck, 'Heavy graduated hydra neck', 'soft', shell, [0, 0, 0], [offset * .11, .52 + .18 * (1 - Math.abs(offset)), .36], .145);
      headArt(kit, rig, neck, offset * .12, .55 + .18 * (1 - Math.abs(offset)), .39, kind, .69, offset !== 0);
      rig.necks.push({ neck, offset });
    }
  } else {
    if (hooves || mounted) {
      span(kit, body, 'Sloped neck profile', 'soft', shell, [0, height + .08, .28 * long],
        [0, height + (hooves ? .55 : .39), .64 * long], hooves ? .178 : .22);
    }
    const head = headArt(kit, rig, body, 0, height + (hooves ? .52 : mounted ? .37 : .17),
      .64 * long, kind, turtle ? .79 : feline ? 1.06 : 1);
    if (kind === 'lion' || kind === 'kirin' || kind === 'wolf') {
      mane(kit, rig, head, [[-.23, .06, -.04], [-.20, -.09, -.07], [-.13, -.17, -.09], [0, -.20, -.11],
        [.13, -.17, -.09], [.20, -.09, -.07], [.23, .06, -.04]], kind === 'wolf' ? .18 : .25, 'Swept neck ruff', .109);
    }
  }
  const hindLegs = kind === 'wyvern' ? null : -.50 * long;
  legs(kit, rig, kind, body, kind === 'wyvern' ? -.33 * long : .32 * long, hindLegs, hipHeight, .27 * breadth);
  if (mounted || /manticore|falcon/.test(spec.id)) wings(kit, rig, kind === 'lion' ? 'griffin' : kind, { y: height + .25, wingspan });
  if (/nine[- ]tails?|nine[- ]tailed/.test(`${spec.id} ${spec.anatomyDetail || ''}`)) {
    for (let index = -4; index <= 4; index++) {
      const { root } = tail(kit, rig, body, index * .065, height + .1, -.54 * long, 1.08 - .075 * Math.abs(index), .22, index * .13);
      const tailRig = rig.tails.at(-1);
      tailRig.yaw = root.rotation.y = -index * .25;
      root.rotation.x = 1.04 - .118 * Math.abs(index);
    }
  } else {
    const length = turtle || kind === 'hare' ? .39 : mounted || feline ? .97 : .75;
    const tip = /manticore|scorpion/.test(spec.id + spec.anatomyDetail) ? 'spike' : 'tuft';
    const brush = tail(kit, rig, body, 0, height -.04, -.66 * long, length * (kind === 'fox' ? 1.23 : 1),
      kind === 'fox' ? .37 : .19, .12, tip);
    if (kind === 'fox') brush.root.rotation.x = .32;
  }
}

function airborne(kit, rig, kind, anatomy) {
  const { body, palette } = rig;
  const { shell, under, trim, light, shade } = palette;
  const { wingspan, breadth } = anatomy;
  if (kind === 'butterfly') {
    hull(kit, body, 'Moth spindle thorax', shell, [[.008, .008, -.59], [.13, .13, -.41], [.117, .097, -.18], [.139, .13, .13],
      [.08, .09, .32], [.012, .013, .39]]);
    body.position.y = .78;
    rig.lift = .78;
    const head = pivot(body, 'Butterfly head', 0, .043, .29);
    part(kit, head, 'Rounded head', 'bead', under, 0, 0, 0, .115, .10, .092);
    eyesOn(kit, rig, head, .076, .036, .066, .046);
    for (const side of sides) {
      span(kit, head, 'Clubbed feeler', 'soft', trim, [side * .04, .067, .03], [side * .129, .22, .109], .026);
      part(kit, head, 'Antenna club', 'bead', light, side * .136, .225, .109, .032, .033, .027);
    }
    wings(kit, rig, kind, { y: .03, wingspan: wingspan * 1.18 });
    return;
  }
  rig.flight = kind !== 'penguin';
  const height = kind === 'penguin' ? .54 : .66;
  const loft = hull(kit, body, 'Keel and flight shoulders', shell, [
    [.01, .015, -.66], [.20, .189, -.43], [.336, .303, -.13], [.300, .319, .19], [.17, .213, .43], [.009, .008, .52]
  ]);
  loft.position.y = height;
  loft.scale.set(breadth, kind === 'penguin' ? 1.26 : 1, 1);
  part(kit, body, 'Layered plumage around breast', 'soft', under, 0, height -.062, .24, .26, .27, .30);
  const head = headArt(kit, rig, body, 0, height + (kind === 'phoenix' ? .51 : .37), .36, kind, kind === 'phoenix' ? .84 : .94);
  span(kit, body, 'Feathered neck', 'soft', shell, [0, height + .03, .11], [0, height + .41, .33], .205);
  legs(kit, rig, kind, body, -.02, null, height * .73, .15 * breadth);
  wings(kit, rig, kind, { y: height + .14, wingspan: wingspan * (kind === 'penguin' ? .48 : 1) });
  const train = pivot(body, 'Articulated feather train', 0, height + .12, -.39);
  const plumes = rig.id === 'chimeswift' ? 0 : kind === 'phoenix' || kind === 'bird' && /turkey/.test(rig.id) ? 7 : 3;
  for (let index = 0; index < plumes; index++) {
    const relative = index - (plumes - 1) / 2;
    const plume = feather(kit, train, rig, 'Tail train feather', relative * .092, 0, 0, .50,
      kind === 'phoenix' ? 1.33 - Math.abs(relative) * .09 : .53 + Math.abs(relative) * .026, relative * .035, index);
    plume.rotation.y = relative * -.26;
    plume.rotation.x = /turkey/.test(rig.id) ? 1.03 : .14 + Math.abs(relative) * .041;
  }
  rig.tails.push({ root: train, lower: new THREE.Group(), curve: 0, phase: 0 });
  if (kind === 'penguin') part(kit, head, 'Penguin cheek', 'soft', light, 0, -.02, .19, .24, .14, .038);
  if (kind === 'parrot') part(kit, head, 'Colored crown', 'facet', shade, 0, .21, -.11, .21, .17, .19);
}

function swimmer(kit, rig, kind, anatomy) {
  const { body, palette } = rig;
  const { shell, under, trim, shade } = palette;
  const wide = kind === 'leviathan' ? .53 : .38;
  const thin = kind === 'serpent';
  rig.flight = true;
  const length = thin ? 6 : 4;
  const spacing = thin ? .36 : .43;
  const lift = thin ? .88 : .66;
  const root = pivot(body, 'Traveling flexible body', 0, lift, .20);
  for (let index = 0, host = root; index < length; index++) {
    const joint = pivot(host, 'Overlapping articulated spine', 0, 0, index ? -spacing : 0);
    const girth = wide * (1 - index / (length + .5));
    const lobe = hull(kit, joint, `Sculpted spine section ${index + 1}`, shell, [
      [.018, .018, -.64], [girth * .67, girth * .56, -.35], [girth, girth * .69, .035],
      [girth * 1.02, girth * .66, .18], [.011, .011, .29]
    ]);
    lobe.scale.z = thin ? .80 : 1;
    rig.spine.push(joint);
    host = joint;
    if (!index) {
      const head = headArt(kit, rig, joint, 0, .078, .25, kind, thin ? .83 : 1.10);
      part(kit, head, 'Underside gill guard', 'soft', under, 0, -.101, -.011, .245, .12, .18);
      if (!thin) wings(kit, { ...rig, body: joint }, kind, { y: -.10, wingspan: anatomy.wingspan * (kind === 'leviathan' ? 1.29 : .82) });
    }
    if (thin || kind === 'leviathan') part(kit, joint, 'Raised fin or dorsal ridge', 'facet', index % 2 ? shade : trim,
      0, girth * .82, -.14, girth * .20, girth * .57, .18, [-.37, 0, 0]);
  }
  const last = rig.spine.at(-1);
  const fin = pivot(last, 'Articulated forked tail fin', 0, 0, -.38);
  for (const side of sides) sail(kit, fin, 'Tail fluke', shell, [[0, 0, .12], [side * .36, .03, -.13],
    [side * .49, .04, -.39], [side * .13, -.03, -.22], [0, 0, -.31]]);
  if (!thin) sail(kit, rig.spine[1], 'Dorsal fin blade', shell, [[0, .19, .14], [0, .56, -.16], [0, .26, -.32], [0, .16, -.40]]);
  rig.tails.push({ root: fin, lower: new THREE.Group(), curve: 0, phase: 1 });
}

function guardian(kit, rig, anatomy) {
  const { body, palette } = rig;
  const { shell, under, trim, dark, light, theme, family } = palette;
  const snow = theme === 'snowman';
  const tree = theme === 'tree-guardian';
  const cookie = theme === 'gingerbread';
  const carved = theme === 'pumpkin';
  const stone = family === 'ancient' || family === 'elemental';
  const baseShape = stone ? 'facet' : 'soft';
  const torso = part(kit, body, snow ? 'Rolled powder snow torso' : 'Overlapping guardian breastplate',
    baseShape, shell, 0, snow ? .60 : .98, 0, .49 * anatomy.breadth, snow ? .55 : .50, cookie ? .21 : .35);
  torso.castShadow = true;
  part(kit, body, 'Underbelly and lower torso plating', baseShape, under, 0, snow ? .34 : .62, -.02, .42, .31, .31);
  if (tree) {
    for (let index = 0; index < 4; index++) {
      part(kit, body, 'Layered branch whorl', 'cone', index % 2 ? shell : under, 0, .57 + index * .28, 0, .68 - index * .145, .64, .55 - index * .115);
    }
    part(kit, body, 'Star-shaped treetop crystal', 'gem', light, 0, 1.81, 0, .13, .22, .13);
  }
  const head = pivot(body, 'Guardian head articulation', 0, snow ? 1.25 : 1.57, .065);
  part(kit, head, 'Guardian head', carved ? 'facet' : 'soft', shell, 0, 0, 0, carved ? .43 : .33, .30, cookie ? .16 : .31);
  eyesOn(kit, rig, head, .12, .053, cookie ? .159 : .274, .065);
  rig.heads.push({ head, phase: 0, baseline: head.position.y });
  if (snow) {
    part(kit, head, 'Tapered carrot nose', 'cone', kit.paint('#f3a650'), 0, -.043, .38, .050, .21, .047, [Math.PI / 2, 0, 0]);
    part(kit, body, 'Wrapped knitted scarf', 'ring', trim, 0, .99, .033, .329, .329, 1.1, [Math.PI / 2, 0, 0]);
    const scarf = pivot(body, 'Flexible scarf end', .258, .97, .14);
    span(kit, scarf, 'Scarf tail', 'soft', trim, [0, 0, 0], [.05, -.22, .11], .075, .036);
    rig.tails.push({ root: scarf, lower: new THREE.Group(), curve: 0, phase: 1 });
    for (let index = -2; index <= 2; index++) {
      part(kit, head, 'Coal smile pebble', 'facet', dark, index * .057, -.145 + index * index * .009,
        .269 - index * index * .004, .024, .022, .019);
    }
  }
  const socket = part(kit, body, 'Energy or ornament socket', 'facet', dark, 0, .95, .275, .24, .23, .13);
  socket.visible = !snow && !tree;
  const core = part(kit, body, snow || tree ? 'Polished decorative button' : 'Inset guardian energy core', 'gem', light,
    0, snow ? .71 : .95, .391, .13, .18, .084);
  core.userData.bloom = !snow && !tree;
  rig.cores.push({ core, size: core.scale.clone() });
  for (const side of sides) {
    const arm = pivot(body, 'Articulated guardian shoulder', side * .427, snow ? .82 : 1.16, 0);
    const elbow = pivot(arm, 'Articulated guardian elbow', side * .19, -.27, .02);
    span(kit, arm, 'Scapula and upper arm', 'soft', snow ? dark : shell, [0, 0, 0], [side * .18, -.29, .02], snow ? .055 : .149);
    span(kit, elbow, 'Sculpted articulated forearm', stone || /shield|piston/.test(rig.detail) ? 'facet' : 'soft',
      snow ? dark : under, [0, .023, 0], [side * .04, -.25, .16], snow ? .046 : .123);
    part(kit, elbow, snow ? 'Knitted mitten' : 'Guardian glove', 'soft', trim, side * .052, -.25, .19, .127, .107, .10);
    if (family === 'mechanical') gear(kit, arm, rig, side * .06, -.05, .12, .165, 'z', side);
    rig.arms.push({ arm, elbow, side });
  }
  if (!snow && !tree) legs(kit, rig, 'bear', body, .072, null, .43, .23);
}

function familyDetails(kit, rig, spec, variant, y) {
  const { body, palette } = rig;
  const { shell, dark, trim, light, copper, theme, family } = palette;
  const mechanical = family === 'mechanical' || theme === 'nutcracker';
  const cosmic = family === 'galaxy' || family === 'infinity';
  const chromatic = family === 'chromatic';
  const giant = ['giant', 'giant-titanium'].includes(variant);
  const plated = giant || ['titanium', 'giant-titanium', 'chrome', 'shiny-chrome'].includes(variant);
  const gem = (host, name, material, x, height, z, size, angle) => {
    const piece = part(kit, host, name, 'gem', material, x, height, z, size, size * 1.69, size * .78, [-.30, 0, angle]);
    piece.userData.bloom = material === light;
    return piece;
  };
  const recipeDetails = theme === 'gingerbread' || theme === 'hot-chocolate';
  if (recipeDetails) {
    const candy = ['#f68b9e', '#84cfb2', '#eaa75d'].map(color => kit.paint(color, .14, .13, 'polished'));
    const icing = kit.paint('#ffe9cf', .04, 0, 'soft');
    for (const side of sides) {
      const hip = rig.legs.find(leg => leg.side === side)?.upper || body;
      const foot = hip === body ? y : -.14;
      span(kit, hip, 'Waved icing hem', 'soft', icing, [side * .087, foot, .09], [side * .097, foot - .041, .056], .039);
      const head = rig.heads.find(({ head }) => Math.sign(head.position.x || 1) === side)?.head || rig.heads[0]?.head;
      if (head) part(kit, head, theme === 'hot-chocolate' ? 'Soft marshmallow cheek' : 'Icing cheek',
        'bead', icing, side * .19, -.092, .198, .071, .038, .040, [0, side * .20, side * .10]);
    }
    for (let index = 0; index < 3; index++) part(kit, body, 'Glossy candy buttons', 'bead', candy[index],
      0, y + .043, .50 - index * .21, .068, .061, .062);
  }
  if (theme === 'peppermint' || theme === 'candy-cane') {
    const glaze = kit.paint('#df526f', .17, .13, 'polished');
    const white = kit.paint('#fff2d9', .10, .05, 'polished');
    for (const [index, section] of rig.spine.entries()) {
      part(kit, section, 'Spun sugar dorsal accents', 'bead', index % 2 ? glaze : white,
        0, .087 * (rig.spine.length - index), -.01, .085, .061, .055);
    }
    if (!rig.spine.length) {
      const head = rig.heads[0]?.head || body;
      part(kit, head, 'Peppermint crest disc', 'ring', glaze, 0, .24, -.095, .105, .105, .077);
      part(kit, head, 'Peppermint crest sweet', 'bead', white, 0, .24, -.095, .078, .078, .043);
    }
  }
  if (theme === 'pumpkin') {
    for (const { head } of rig.heads) {
      part(kit, head, 'Pumpkin stem curl', 'gem', kit.paint('#597950'), 0, .334, -.044, .064, .134, .064, [0, 0, .2]);
    }
  }

  if (mechanical || plated) {
    for (const side of sides) {
      const panel = pivot(body, 'Sliding shoulder plate', side * .34, y + .057, .043);
      const plate = part(kit, panel, 'Beveled shoulder plating', 'facet', copper, 0, .06, 0, giant ? .24 : .18, .23, .35, [.18, side * .22, side * .34]);
      plate.castShadow = true;
      const piston = part(kit, panel, 'Luminous articulated shoulder piston', 'box', trim,
        side * .13, .084, .019, .029, .032, .226, [.08, side * .21, 0]);
      piston.userData.bloom = true;
      rig.plates.push({ panel, side });
      if (mechanical) gear(kit, panel, rig, side * .133, -.035, -.13, .147, 'x', side);
      if (giant) gem(panel, 'Giant resonance spike', light, side * .104, .249, -.102, .103, -side * .28);
    }
    if (mechanical) {
      const socket = part(kit, body, 'Flush energy core housing', 'facet', dark, 0, y + .27, -.043, .20, .11, .22);
      socket.rotation.y = .35;
      const core = gem(body, 'Rotating energy core', light, 0, y + .36, -.048, .131, .23);
      rig.cores.push({ core, size: core.scale.clone() });
    }
  }
  if (cosmic || family === 'celestial' || spec.anatomyDetail === 'moon-crest') {
    const orbit = part(kit, body, 'Broken light orbit', 'ring', trim, 0, y + .47, -.22, .29, .29, .16, [Math.PI / 2.7, 0, .24]);
    orbit.userData.bloom = cosmic;
    rig.orbits.push(orbit);
    for (const side of sides) {
      gem(body, 'Constellation inset', light, side * .291, y + .18, -.24, .054, side * .45);
    }
  }
  if (chromatic || family === 'ancient' || family === 'elemental' || family === 'void') {
    for (let index = 0; index < 3; index++) {
      const x = .18 * (index - 1);
      const yOffset = index === 1 ? .29 : .22;
      gem(body, 'Inlaid dorsal prism', index === 1 ? light : trim, x, y + yOffset, -.22 - .13 * Math.abs(x),
        index === 1 ? .091 : .060, -x * 2.6);
    }
  }
  if (family === 'dream' || family === 'spectral') {
    for (const side of sides) {
      const tuft = part(kit, body, 'Loose floating wisp', 'bead', light, side * .414, y + .07, -.20, .055, .096, .048);
      rig.wisps.push({ tuft, rest: tuft.position.y, side });
    }
  }
  if (theme === 'tree-guardian') {
    for (const side of sides) for (let index = 0; index < 3; index++) {
      gem(body, 'Cut glass bough ornament', index % 2 ? shell : trim,
        side * (.45 - index * .083), .57 + index * .28, .25, .058, side * .23);
    }
  }
}

function signatureDetails(kit, rig) {
  const { body, kind, detail, palette, heads, arms, necks, wings } = rig;
  const { trim, light, copper, shell, shade } = palette;
  const head = heads[0]?.head;
  if (/crescent|orbit-crown|atlas-horns|bone-crown/.test(detail) && head) {
    const key = 'pet-crown-arc';
    kit.geometries[key] ||= new THREE.TorusGeometry(1, .083, 6, 22, Math.PI * 1.44);
    const halo = new THREE.Mesh(kit.geometries[key], light);
    halo.name = 'Carved crescent crown';
    halo.position.set(0, .36, -.16);
    halo.rotation.set(-.28, .06, -.52);
    halo.scale.setScalar(.26);
    halo.userData.bloom = true;
    head.add(halo);
  }
  if (/brass|clock-turret|thrusters/.test(detail)) {
    for (const { shoulder, side } of wings) gear(kit, shoulder, rig, side * .255, .107, .12, .147, 'x', side);
  }
  if (detail === 'gear-collars') {
    const neck = necks.find(segment => segment.offset === 0)?.neck;
    if (neck) gear(kit, neck, rig, 0, .25, .20, .16, 'z', 1);
  }
  if (/planet-core|prism-core/.test(detail)) {
    for (const side of sides) {
      part(kit, body, 'Nested heart orbit', 'ring', side < 0 ? shade : trim,
        0, .95, .393, .24, .19, .11, [-.19, side * .61, side * .37]);
    }
  }
  if (/visor|shield-arms|piston-arms/.test(detail) && head) {
    part(kit, head, 'Upper visor rim', 'facet', copper, 0, .115, .267, .251, .073, .113, [0, .16, 0]);
    for (const { elbow, side } of arms) {
      part(kit, elbow, 'Beveled forearm shield', 'facet', shell, side * .098, -.10, .17,
        .13, .258, .128, [-.32, side * -.25, side * .10]);
    }
  }
  if (/plasma-coil|void-rings|eclipse-frill/.test(detail)) {
    for (const [index, node] of rig.spine.entries()) {
      if (index % 2) continue;
      const radius = .32 * (1 - index * .11);
      const ring = part(kit, node, 'Inlaid orbit collar', 'ring', index === 0 ? light : trim,
        0, 0, .045, radius, radius * .75, .190);
      ring.userData.bloom = index === 0;
    }
  }
  if (/prism-mane|frost-mane|nebula-mane|veil-mane/.test(detail) && head) {
    for (const side of sides) for (let index = 0; index < 3; index++) {
      span(kit, head, 'Layered shaped mane ridge', kind === 'kirin' ? 'cone' : 'soft', index % 2 ? light : trim,
        [side * .16, .13 - index * .11, -.131], [side * .201, .17 - index * .11, -.36 - index * .043],
        .074 - index * .011);
    }
  }
  if (/circuit-stripes|star-stripes/.test(detail)) {
    for (const side of sides) for (let index = 0; index < 3; index++) {
      const height = rig.y + .23 - index * .08;
      const z = .11 - index * .25;
      span(kit, body, 'Patterned flank inlay', 'soft', trim, [side * .271, height, z],
        [side * .38, height - .137, z - .059], .028);
    }
  }
  if (/crystal-pinions|lightning-tips|prism-fins/.test(detail)) {
    for (const { wrist, side } of wings) {
      for (const [index, x] of [.17, .31, .47].entries()) {
        const tip = part(kit, wrist, 'Faceted flight pinion', 'gem', index % 2 ? light : trim,
          side * x, .008 + .018 * index, -.21 - .050 * index, .075, .15 + .04 * index, .068,
          [-Math.PI * .34, side * -.48, side * -.26]);
        tip.userData.bloom = index === 2;
      }
    }
  }
  if (/nebula-fins|orbital-fins|veil-fins/.test(detail)) {
    const joints = rig.spine.slice(1, 3);
    for (const [index, joint] of joints.entries()) {
      const span = .36 - index * .088;
      for (const side of sides) sail(kit, joint, 'Layered flexible nebula fin', shell,
        [[0, .029, .11], [side * span, .12, -.02], [side * span * 1.33, .03, -.32], [side * .15, -.029, -.26]], .047);
    }
  }
  if (/mirror-plates|shield-arms/.test(detail)) {
    for (const { panel, side } of rig.plates) {
      part(kit, panel, 'Reflective interlocking plate', 'facet', copper, side * .059, .043, -.21, .14, .17, .23,
        [.31, side * .46, side * .28]);
    }
  }
}

const swimmers = new Set(['dolphin', 'shark', 'leviathan', 'serpent', 'seahorse', 'manta']);
const fliers = new Set(['phoenix', 'bird', 'dove', 'parrot', 'penguin', 'butterfly', 'owl', 'falcon', 'hummingbird', 'moth']);
const takeoff = new Set(['dragon', 'wyvern', 'griffin', 'hydra']);
const aliases = { manticore: 'lion', wyvern: 'wyvern', deer: 'stag', reindeer: 'stag', rabbit: 'hare',
  owl: 'bird', falcon: 'bird', hummingbird: 'bird', turkey: 'bird', moth: 'butterfly', manta: 'leviathan',
  seahorse: 'serpent', colossus: 'guardian', spirit: 'guardian', mech: 'guardian', golem: 'guardian' };

export function makeSpecialCreature(kit, group, spec, variant, base) {
  const palette = specialPalette(spec, variant, kit, base);
  const id = String(spec.id);
  const name = (id + ' ' + spec.anatomyDetail).toLowerCase();
  const rawShape = spec.shape || 'guardian';
  const kind = aliases[rawShape] || rawShape;
  const body = pivot(group, 'Creature motion root');
  const seed = [...id].reduce((hash, letter) => (Math.imul(hash, 37) + letter.charCodeAt(0)) >>> 0, 0);
  const style = name.includes('colossal') ? 1.21 : name.includes('slender') ? .81 : 1;
  const anatomy = {
    long: style * (.94 + (seed % 7) * .026),
    breadth: style * (.91 + ((seed >>> 4) % 7) * .033),
    height: ['hare', 'turtle'].includes(kind) ? .49 : kind === 'kirin' ? .82 : .72 + ((seed >>> 8) % 5) * .029,
    wingspan: .89 + ((seed >>> 10) % 6) * .035 + (/wing|wyvern|storm|sky/.test(name) ? .17 : 0)
  };
  const rig = {
    id, kind, detail: spec.anatomyDetail || '', body, palette, eyes: [], heads: [], ears: [], tails: [],
    legs: [], wings: [], feathers: [], necks: [], spine: [],
    arms: [], gears: [], plates: [], cores: [], orbits: [], wisps: [], lift: 0, handlesRootMotion: true,
    stride: kind === 'turtle' ? .25 : ['hare', 'fox', 'lynx'].includes(kind) ? .52 : .43,
    gait: gaitForSpecies(spec), attack: companionAttackStyle(spec), scale: 1, y: anatomy.height, z: 0,
    heavy: ['giant', 'titanium', 'giant-titanium'].includes(variant)
  };
  if (swimmers.has(rawShape)) swimmer(kit, rig, kind, anatomy);
  else if (fliers.has(rawShape) || kind === 'bird') airborne(kit, rig, kind, anatomy);
  else if (kind === 'guardian') guardian(kit, rig, anatomy);
  else quadruped(kit, rig, spec, kind, anatomy);
  familyDetails(kit, rig, spec, variant, kind === 'guardian' ? .95 :
    kind === 'butterfly' ? .05 : kind === 'serpent' ? .87 : anatomy.height);
  signatureDetails(kit, rig);
  sculptFlagshipCreature(kit, rig, variant, { part, span, sail, feather });
  group.userData.eyes = rig.eyes;
  return rig;
}

export function animateSpecialCreature(rig, time, phase, { activity = 0, working = false, strikeAge = Infinity,
  celebration = 0, reducedMotion = false, travel, turn = 0, state, greeting = 0, scale = 1, ground, dt, pace } = {}) {
  const attack = rig.attack;
  const strike = reducedMotion ? 0 : strikeMotion(strikeAge, attack.duration + (rig.heavy ? .10 : 0));
  const move = reducedMotion ? 0 : clamp(activity, 0, 1);
  const cheer = reducedMotion ? 0 : clamp(celebration, 0, 1);
  const greet = reducedMotion ? 0 : clamp(greeting, 0, 1);
  const hover = rig.flight || rig.kind === 'butterfly';
  const rest = state === 'resting' || state === 'rest';
  const lean = reducedMotion ? 0 : clamp(turn, -3, 3);
  const step = gaitFrame(rig, { time, activity: move, travel, turn: lean, pace, dt, state, scale, reducedMotion });
  const motion = Math.max(smoothstep(move, .02, .44), Math.abs(lean) * .075);
  const gait = step.clock * tau;
  const cycle = time * (rig.heavy ? 3.6 : 5.7) + phase;
  const sway = reducedMotion ? 0 : Math.sin(time * 2.4 + phase);
  const wingBeat = reducedMotion ? 0 : Math.sin(cycle * 1.65);
  const stretch = reducedMotion || rest ? 0 : Math.max(0, Math.sin(time * .61 + phase)) ** 12 * (1 - move) ** 2;
  const flyer = takeoff.has(rig.kind) && !reducedMotion && !rest && !working;
  const flightTarget = hover ? Number(!rest || !rig.legs.length) : flyer ? Math.max(smoothstep(pace ?? move * 5, 3.6, 5.4), cheer * .52) : 0;
  const flying = rig.airAmount = !reducedMotion && Number.isFinite(dt) ? damp(rig.airAmount ?? Number(hover), flightTarget, 5.4, dt) : flightTarget;
  const pitch = strike * attack.pitch;
  const bunch = Math.max(0, Math.sin(gait));
  const leap = rig.kind === 'hare' ? bunch * motion * .077 : !rig.legs.length && rig.kind === 'guardian' ? bunch * motion * .041 : 0;
  const grounded = (rest ? -.056 : -.042 * motion) + leap;
  const airborne = hover ? .11 + sway * .046 : .39 + .047 * wingBeat;
  const happyHop = hover ? .08 : rig.heavy || rig.kind === 'kirin' || rig.kind === 'guardian' ? .036 : .12;
  const rise = lerp(grounded, airborne, flying) + cheer * happyHop + strike * (rig.legs.length && !working ? .065 : .02);
  rig.body.position.y = rig.lift + (reducedMotion ? (rest && !hover ? -.056 : 0) : rise);
  rig.body.rotation.z = lean * lerp(.049, .077, flying) + .014 * move * Math.cos(gait) * (1 - flying) + strike * attack.lean * .59;
  rig.body.rotation.x = pitch + move * lerp(.009, .063, flying) + .027 * stretch - cheer * .12;
  rig.body.scale.y = 1 + (sway + stretch * 1.6) * .009;
  for (const { head, jaw, phase: headPhase, baseline } of rig.heads) {
    head.rotation.y = reducedMotion ? 0 : -lean * .14 + Math.sin(time * 1.13 + phase + headPhase) * (.025 + .087 * (1 - move));
    head.rotation.x = -pitch * .67 + sway * .034 - greet * .16 - cheer * .102 - stretch * .058;
    head.position.y = baseline + (reducedMotion ? 0 : sway * .011);
    if (jaw) {
      const bite = rig.kind === 'hydra' && !reducedMotion ? strikeMotion(strikeAge - Math.abs(headPhase) * .023) : strike;
      jaw.rotation.x = bite * (rig.spine.length || rig.kind === 'dragon' || rig.kind === 'hydra' ? .45 : .11) + cheer * .062;
    }
  }
  for (const { ear, side, angled } of rig.ears) {
    const flick = reducedMotion ? 0 : Math.max(0, Math.sin(time * 1.76 + phase + side * .8)) ** 12 * .16;
    ear.rotation.z = -angled + side * (sway * .049 + flick + strike * .12 - greet * .10 - cheer * .08);
  }
  const pawStrike = attack.kind === 'breath' || attack.kind === 'beam' ? 0 : strike * (attack.kind === 'swipe' ? 1 : .45);
  const pawPose = { rig, activity: motion, strike: pawStrike, rest, ground, bodyPitch: rig.body.rotation.x, bodyLift: grounded, blend: flying };
  for (const leg of rig.legs) {
    if (reducedMotion && !rest) {
      leg.upper.rotation.x = 0;
      leg.knee.rotation.x = 0;
      leg.paw.rotation.x = 0;
    } else {
      posePaw(leg, step, pawPose);
    }
  }
  for (const { root, lower, curve, yaw = 0, phase: tailPhase } of rig.tails) {
    root.rotation.z = curve + (reducedMotion ? 0 : Math.sin(cycle * .56 + tailPhase) * (.047 + .052 * move));
    root.rotation.y = yaw + sway * .11 + lean * .10;
    lower.rotation.y = reducedMotion ? 0 : Math.sin(cycle + tailPhase) * (.10 + .18 * move + .19 * cheer + .17 * greet);
  }
  for (const { shoulder, wrist, side, fin, butterfly, rest: angle } of rig.wings) {
    const glide = fin || butterfly ? 0 : smoothstep(move, .42, .94) * flying;
    const effort = fin ? .11 : butterfly ? .75 : lerp(.095, .47, flying) * (1 - glide * .64);
    const beat = wingBeat * effort + strike * .28 + cheer * .25;
    shoulder.rotation.z = side * (angle + beat + glide * .085);
    shoulder.rotation.y = reducedMotion ? 0 : side * (.08 + (hover || fin || butterfly ? 0 : (1 - flying) * .22) + sway * .051 + strike * .22) + lean * .027;
    wrist.rotation.z = side * (fin ? -.081 : -.13 + beat * .57);
    wrist.rotation.x = butterfly ? .10 * wingBeat : sway * .12;
  }
  for (const { hinge, roll, phase: delay } of rig.feathers) {
    hinge.rotation.z = roll + (reducedMotion ? 0 : Math.sin(cycle * 1.65 - delay) * (.022 + .071 * flying));
    hinge.rotation.x = reducedMotion ? 0 : sway * .028 + strike * .14 - cheer * .063;
  }
  for (const [index, joint] of rig.spine.entries()) {
    joint.rotation.y = reducedMotion ? 0 : Math.sin(cycle * .79 - index * .56) * (.09 + move * .13);
    joint.rotation.x = reducedMotion ? 0 : Math.sin(cycle * .60 - index * .51) * .075;
  }
  for (const { neck, offset } of rig.necks) {
    neck.rotation.y = reducedMotion ? 0 : offset * .18 + Math.sin(cycle * .37 + offset) * .14 - strike * .12 * offset;
  }
  for (const { arm, elbow, side } of rig.arms) {
    arm.rotation.x = reducedMotion ? 0 : Math.cos(gait + side * Math.PI / 2) * move * .32 - strike * .68;
    arm.rotation.z = side * (.12 + sway * .023 + strike * .27 + greet * .37 + cheer * .19);
    elbow.rotation.x = reducedMotion ? 0 : -.16 - .18 * sway - strike * .38;
  }
  for (const [index, gear] of rig.gears.entries()) {
    gear.rotation.z = reducedMotion ? 0 : cycle * (index % 2 ? -.69 : .66) - strike;
  }
  for (const { panel, side } of rig.plates) {
    panel.rotation.z = side * (sway * .042 + strike * .32);
    panel.rotation.x = strike * -.13;
  }
  for (const { core, size } of rig.cores) {
    core.rotation.y = reducedMotion ? .23 : .23 + time * 1.12 + strike * .67;
    core.scale.copy(size).multiplyScalar(1 + sway * .046 + strike * .13 + cheer * .11);
  }
  for (const orbit of rig.orbits) orbit.rotation.y = reducedMotion ? 0 : Math.sin(cycle * .49) * .28;
  for (const { tuft, rest: restY, side } of rig.wisps) tuft.position.y = restY + sway * .069 * side;
  if (rig.palette.shell.userData.starlight) rig.palette.shell.userData.starlight.value = reducedMotion ? 0 : time;
}
