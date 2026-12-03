import * as THREE from './vendor/three/three.module.min.js';
import { beam, createRemasterRig, eye, joint, leaf, loft } from './remaster-rig.js?v=20261203-2';

const sides = [-1, 1];
const halfPi = Math.PI / 2;

// Named builds share motion controls, but their proportions and silhouettes
// come from separate profiles for each animal.
const builds = {
  pup: { frame: [.32, .32, .57, .54], head: [.96, .44, .93], ears: 'pup', tail: 'brush', step: .43 },
  fox: { frame: [.31, .31, .72, .58], head: [.94, .55, 1], ears: 'fox', tail: 'brush', step: .50 },
  hare: { frame: [.31, .39, .55, .43], head: [.94, .20, .93], ears: 'long', tail: 'bob', step: .42, gait: 'hop' },
  cat: { frame: [.30, .36, .65, .56], head: [1.02, .18, .85], ears: 'cat', tail: 'whip', step: .46 },
  bear: { frame: [.48, .45, .64, .49], head: [1.08, .29, 1], ears: 'round', tail: 'bob', step: .37 },
  deer: { frame: [.32, .37, .64, .70], head: [.74, .30, 1], ears: 'deer', tail: 'flick', horn: 'antlers', step: .54 },
  yak: { frame: [.49, .44, .78, .63], head: [.91, .28, 1.05], ears: 'round', tail: 'yak', horn: 'wide', step: .41 },
  stoat: { frame: [.25, .24, .86, .34], head: [.79, .36, .89], ears: 'round', tail: 'stoat', step: .44 },
  lynx: { frame: [.36, .39, .60, .63], head: [1.02, .16, .86], ears: 'lynx', tail: 'bob', step: .47 },
  ibex: { frame: [.35, .39, .66, .72], head: [.71, .34, 1.13], ears: 'deer', tail: 'flick', horn: 'scimitar', step: .52 },
  otter: { frame: [.30, .27, .83, .36], head: [.86, .29, .86], ears: 'small', tail: 'paddle', step: .42 },
  porcupine: { frame: [.40, .43, .60, .44], head: [.79, .27, .93], ears: 'small', tail: 'flick', step: .36 },
  'bell-fawn': { frame: [.29, .36, .56, .63], head: [.84, .25, .94], ears: 'deer', tail: 'flick', horn: 'buds', step: .49 },
  'vine-tapir': { frame: [.42, .41, .67, .57], head: [.94, .40, 1.12], ears: 'tapered', tail: 'flick', step: .40 },
  'sand-cat': { frame: [.34, .34, .64, .48], head: [1.03, .17, .75], ears: 'sand', tail: 'whip', step: .44 },
  'wind-gazelle': { frame: [.29, .37, .70, .77], head: [.71, .31, 1.11], ears: 'deer', tail: 'flick', horn: 'lyre', step: .56 },
  'snow-marmot': { frame: [.38, .43, .59, .43], head: [.96, .20, .94], ears: 'round', tail: 'stoat', step: .36 },
  'glacier-muskox': { frame: [.52, .46, .80, .55], head: [.97, .31, 1.05], ears: 'small', tail: 'bob', horn: 'muskox', step: .37 },
  'avalanche-ram': { frame: [.43, .42, .65, .69], head: [.84, .31, 1.1], ears: 'deer', tail: 'flick', horn: 'spiral', step: .47 },
  'rose-hedgehog': { frame: [.37, .41, .54, .37], head: [.73, .35, .91], ears: 'small', tail: 'bob', step: .32 }
};

const earProfiles = {
  pup: [.17, .31, .08, .24], fox: [.165, .40, .061, .31], long: [.107, .61, .062, .17],
  cat: [.158, .27, .078, .23], lynx: [.151, .30, .067, .24], round: [.142, .165, .073, .28],
  small: [.091, .105, .052, .31], deer: [.127, .31, .070, .76], sand: [.18, .238, .076, .49],
  tapered: [.107, .255, .06, .31]
};

const hornProfiles = {
  buds: [[0, 0, 0, .060], [.06, .10, -.04, .051], [.10, .17, -.075, .003]],
  antlers: [[0, 0, 0, .061], [.065, .21, -.042, .047], [.155, .40, -.082, .031], [.20, .50, -.18, .003]],
  wide: [[0, 0, 0, .102], [.15, .02, .018, .090], [.27, .098, .006, .063], [.34, .222, -.052, .036], [.31, .31, -.11, .003]],
  scimitar: [[0, 0, 0, .079], [.053, .19, -.035, .07], [.099, .36, -.15, .053],
    [.095, .48, -.31, .033], [.048, .48, -.49, .003]],
  lyre: [[0, 0, 0, .058], [.042, .14, -.025, .051], [.096, .36, -.080, .035],
    [.072, .54, -.102, .020], [.105, .63, -.14, .003]],
  muskox: [[0, 0, 0, .123], [.117, -.025, .035, .104], [.206, -.185, .063, .080],
    [.335, -.14, .061, .043], [.382, -.036, .055, .003]],
  spiral: [[0, 0, 0, .102], [.16, .113, -.085, .104], [.255, .07, -.27, .089], [.27, -.13, -.30, .074],
    [.28, -.28, -.147, .057], [.303, -.20, .017, .038], [.30, -.079, .046, .003]]
};

const tailProfiles = {
  brush: [[0, 0, 0, .13], [.01, .04, -.21, .178], [.042, .17, -.48, .188], [.064, .23, -.67, .13],
    [.081, .20, -.86, .013]],
  whip: [[0, 0, 0, .086], [.016, -.046, -.24, .074], [.048, .004, -.53, .057], [.085, .19, -.71, .047],
    [.11, .38, -.72, .038], [.14, .47, -.60, .004]],
  bob: [[0, 0, 0, .060], [0, .018, -.083, .128], [0, .045, -.16, .097], [0, .068, -.24, .004]],
  flick: [[0, 0, 0, .072], [0, .02, -.112, .098], [0, .08, -.23, .077], [0, .12, -.33, .004]],
  yak: [[0, 0, 0, .09], [.02, -.16, -.115, .062], [.03, -.32, -.13, .051],
    [.05, -.47, -.18, .082], [.07, -.50, -.34, .015]],
  stoat: [[0, 0, 0, .10], [.018, -.09, -.21, .102], [.062, -.08, -.395, .085], [.13, .08, -.61, .021]],
  paddle: [[0, 0, 0, .15], [.028, -.057, -.22, .139], [.092, -.10, -.41, .113],
    [.14, -.08, -.62, .074], [.22, -.019, -.85, .005]]
};

const styleShift = { leaf: -.12, fin: -.05, tuft: .08, horn: .04, gem: .12 };

function hash(id) {
  let out = 17;
  for (const char of id) out = (Math.imul(out, 37) + char.charCodeAt(0)) >>> 0;
  return out;
}

function isMaterial(value) {
  return value?.isMaterial;
}

function paletteFor(kit, base) {
  const dye = new THREE.Color(base.accent?.color || base.accent || '#efe1ca');
  const shell = base.shell;
  const tone = base.hue;
  const contrast = new THREE.Color('#393445');
  return {
    shell, dye,
    cocoa: kit.paint('#322831', 0, .05, 'soft'),
    nose: kit.paint(contrast.clone().lerp(tone, .20), 0, .04, 'polished'),
    belly: kit.paint(tone.clone().lerp(dye, .64), 0, 0, 'soft'),
    cream: kit.paint(dye.clone().lerp(new THREE.Color('#fff1e1'), .27), 0, 0, 'soft'),
    shade: kit.paint(tone.clone().lerp(contrast, .34), 0, .03, 'soft'),
    light: kit.paint(tone.clone().lerp(dye, .36), 0, .02, 'soft'),
    ear: kit.paint(dye.clone().lerp(new THREE.Color('#92515f'), .31), 0, .03, 'soft'),
    trim: isMaterial(base.accent) ? base.accent : kit.paint(dye, 0, .09, 'soft')
  };
}

function raised(kit, host, name, material, points, width = .014, flatten = 1, fluting = 0) {
  // The horn, tail, and quill sweeps have continuous normals and tapered tips.
  const slices = 11;
  const around = 8;
  const key = 'land-sweep:' + JSON.stringify([points, width, flatten, fluting]);
  if (!kit.geometries[key]) {
    const curve = new THREE.CatmullRomCurve3(points.map(([x, y, z]) => new THREE.Vector3(x, y, z)), false, 'catmullrom', .46);
    const frames = curve.computeFrenetFrames(slices, false);
    const pos = [];
    const uv = [];
    const indices = [];
    for (let row = 0; row <= slices; row++) {
      const t = row / slices;
      const center = curve.getPoint(t);
      const along = t * (points.length - 1);
      const i = Math.min(points.length - 2, Math.floor(along));
      const radius = THREE.MathUtils.lerp(points[i][3] ?? width, points[i + 1][3] ?? width, along - i);
      for (let column = 0; column <= around; column++) {
        const angle = column * Math.PI * 2 / around;
        const surface = radius * (1 + fluting * Math.cos(t * Math.PI * 20) * (1 - t));
        const point = center.clone()
          .addScaledVector(frames.normals[row], Math.cos(angle) * surface)
          .addScaledVector(frames.binormals[row], Math.sin(angle) * surface * flatten);
        pos.push(...point);
        uv.push(column / around, t);
        if (row && column) {
          const index = row * (around + 1) + column;
          indices.push(index - around - 2, index - around - 1, index - 1, index - around - 1, index, index - 1);
        }
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    const normal = geometry.attributes.normal;
    for (let line = 0; line <= slices; line++) {
      const first = line * (around + 1);
      const last = first + around;
      const direction = new THREE.Vector3().fromBufferAttribute(normal, first)
        .add(new THREE.Vector3().fromBufferAttribute(normal, last)).normalize();
      normal.setXYZ(first, direction.x, direction.y, direction.z);
      normal.setXYZ(last, direction.x, direction.y, direction.z);
    }
    kit.geometries[key] = geometry;
  }
  const surface = new THREE.Mesh(kit.geometries[key], material);
  surface.name = name;
  surface.castShadow = true;
  surface.receiveShadow = true;
  host.add(surface);
  return surface;
}

function sculptEars(kit, rig, head, profile, shade, variation) {
  const [width, length, depth, spread] = earProfiles[profile];
  const rounded = profile === 'round' || profile === 'small' || profile === 'sand';
  for (const side of sides) {
    const ear = joint(head, 'Attentive ear', side * (profile === 'small' ? .23 : .205), .195, profile === 'deer' ? -.12 : -.11);
    const extent = length * (1 + variation * .07 * side);
    const shape = loft(kit, ear, 'Folded outer ear', shade.shell, [
      [width * .55, depth * .67, 0], [width, depth, extent * .34], [width * (rounded ? .89 : .47), depth * .47, extent * .73],
      [width * (rounded ? .46 : .24), depth * .24, extent * .89],
      [.004, .004, extent]
    ]);
    shape.rotation.x = -halfPi;
    const fold = loft(kit, ear, 'Inner ear cushion', shade.ear, [
      [.005, .003, extent * .13], [width * .69, depth * .25, extent * .43],
      [width * (rounded ? .46 : .21), depth * .18, extent * .72], [.002, .002, extent * .93]
    ]);
    fold.rotation.x = -halfPi;
    fold.position.z = depth * .86;
    if (profile === 'lynx') {
      raised(kit, ear, 'Black ear pencil', shade.shade, [[0, extent * .76, 0, .032], [side * .025, extent * 1.25, -.028, .018],
        [side * .074, extent * 1.40, -.05, .003]]);
    }
    const rest = -side * (spread + variation * .07);
    ear.rotation.z = rest;
    ear.rotation.x = rounded ? -.17 : -.24;
    rig.feelers.push({ joint: ear, axis: 'z', rest, amplitude: .07, offset: side * .7 });
  }
}

function sculptHorns(kit, head, profile, shade, variation) {
  const curve = hornProfiles[profile];
  for (const side of sides) {
    const mount = joint(head, 'Horn root', side * .187, .232, -.102);
    mount.rotation.y = side * variation * .34;
    const mirrored = curve.map(([x, y, z, radius]) => [x * side, y, z, radius]);
    raised(kit, mount, profile === 'antlers' ? 'Swept antler beam' : 'Ribbed curling horn', shade.trim, mirrored, .02, .86,
      ['scimitar', 'spiral', 'lyre'].includes(profile) ? .14 : .035);
    if (profile === 'antlers') {
      raised(kit, mount, 'Outer tine', shade.trim, [[side * .046, .156, -.033, .036],
        [side * .138, .255, .035, .024], [side * .192, .370, .027, .002]]);
      raised(kit, mount, 'Brow tine', shade.trim, [[side * .111, .305, -.061, .026],
        [side * .230, .388, -.017, .017], [side * .263, .452, -.029, .003]]);
    }
  }
}

function muzzleArt(kit, rig, head, profile, color) {
  const [size, jaw, faceHeight] = profile.head;
  const long = jaw > .38;
  const slender = Boolean(profile.horn) || profile.ears === 'long';
  const cheek = slender ? .89 : ['cat', 'lynx', 'sand'].includes(profile.ears) ? 1.10 : 1;
  const brow = joint(head, 'Forehead', 0, .023, 0);
  loft(kit, brow, 'Contoured cranium', color.shell, [
    [.015, .021, -.32], [.215 * cheek, .209 * faceHeight, -.26], [.309 * cheek, .291 * faceHeight, -.095],
    [.302 * cheek, .275 * faceHeight, .085], [.228 * cheek, .213 * faceHeight, .25, -.026],
    [.100 + jaw * .08, .091, .37 + jaw * .20, -.080], [.014, .012, .40 + jaw * .24, -.088]
  ], 16);
  const chin = joint(head, 'Flexible chin', 0, -.098, .16);
  const reach = .219 + jaw * .13;
  loft(kit, chin, 'Tucked lower jaw', long ? color.belly : color.cream, [
    [.007, .006, -.13], [.137, .076, .01, -.048], [.132, .053, .111, -.056],
    [.081, .021, reach, -.020], [.006, .003, reach + .024, -.015]
  ]);
  if (profile.ears === 'tapered') {
    raised(kit, head, 'Tapir’s curved snout', color.shade, [
      [0, -.035, .285, .14], [0, -.054, .408, .121], [0, -.134, .549, .097], [0, -.242, .592, .075],
      [0, -.255, .629, .022]
    ], .07, .78);
  } else {
    loft(kit, head, long ? 'Slender sculpted muzzle' : 'Rounded cheek and muzzle', color.belly, [
      [.135, .107, .135, -.084], [.178, .101, .247, -.084], [long ? .143 : .155, .074, .336, -.089],
      [.095, .052, .382 + jaw * .16, -.071], [.025, .019, .417 + jaw * .19, -.069]
    ]);
  }
  const tip = profile.ears === 'tapered' ? [0, -.231, .605] : [0, -.052, .411 + jaw * .18];
  const nose = loft(kit, head, 'Sculpted nose pad', color.nose, [
    [.061, .043, -.024], [.082, .048, .008], [.054, .03, .041], [.004, .003, .056]
  ]);
  nose.position.set(...tip);
  for (const side of sides) {
    const spread = (profile.horn ? .213 : profile.ears === 'small' ? .179 : .169) * cheek;
    eye(kit, rig, head, { x: side * spread, y: .075 * faceHeight, z: long ? .191 : .210, radius: slender ? .080 : .087,
      yaw: side * (profile.horn ? .56 : .37), iris: color.dye });
    const lip = raised(kit, chin, 'Mouth line', color.cocoa, [[0, .019, reach], [side * .094, .006, .155],
      [side * .126, .018, .098]], .0085);
    lip.receiveShadow = false;
    if (profile.ears === 'cat' || profile.ears === 'lynx' || profile.ears === 'sand' ||
        ['paddle', 'stoat'].includes(profile.tail)) {
      for (let index = 0; index < 2; index++) {
        raised(kit, head, 'Swept tactile whisker', color.cream,
          [[side * .120, -.067 - index * .035, .385, .008],
            [side * .256, -.045 - index * .042, .414, .006],
            [side * .324, -.047 - index * .077, .368, .002]]);
      }
    }
    if (profile.ears === 'fox' || profile.ears === 'lynx') {
      for (let index = 0; index < 3; index++) {
        const y = -.025 - index * .058;
        const z = .034 + index * .043;
        leaf(kit, head, 'Sculpted lateral fur sweep', index ? color.belly : color.shade, [
          [side * .22, y + .055, z + .13], [side * .331, y + .045, z + .04],
          [side * (.429 - index * .027), y - .034, z - .15], [side * .283, y - .073, z - .02]
        ], .023);
      }
    }
  }
  head.scale.setScalar(size);
  rig.heads.at(-1).jaw = chin;
}

function drawTorso(kit, rig, profile, shade, dimensions) {
  const { body } = rig;
  const { width: w, depth: d, length: l, height: y } = dimensions;
  const hooved = Boolean(profile.horn);
  const longBack = profile.tail === 'stoat' || profile.tail === 'paddle';
  const hump = ['wide', 'muskox', 'spiral'].includes(profile.horn);
  const rump = profile.ears === 'long' ? 1.11 : 1;
  loft(kit, body, 'Sculpted shoulders, flank, and hips', shade.shell, [
    [.014, .016, -l * 1.11, y], [w * .72, d * .69, -l * .89, y],
    [w * .98 * rump, d * .89 * rump, -l * .52, y + (longBack ? -.018 : .026)],
    [w * (longBack ? .98 : .81), d * (longBack ? .88 : .77), -l * .08, y - .014],
    [w, d * (hump ? 1.16 : 1), l * .36, y + (hump ? .086 : .006)],
    [w * .72, d * .78, l * .72, y + .015], [.016, .015, l * .90, y + .02]
  ], 14);
  loft(kit, body, 'Continuous softer belly', shade.belly, [
    [.004, .004, -l * .85, y - d * .31], [w * .58, d * .31, -l * .52, y - d * .53],
    [w * .67, d * .36, -l * .04, y - d * .53], [w * .63, d * .42, l * .43, y - d * .58],
    [w * .48, d * .73, l * .64, y - d * .18], [.005, .005, l * .82, y - d * .22]
  ]);
  if (hooved) {
    beam(kit, body, 'Rising tapered neck', shade.shell,
      [0, y + d * .31, l * .45], [0, y + d * (hump ? .82 : 1.22), l * .82], w * .63, w * .62);
  }
  if (hump) {
    for (const side of sides) {
      for (let index = 0; index < 6; index++) {
        const z = l * (.56 - index * .224);
        const ruffle = joint(body, 'Falling mantle fringe', side * (w * .71), y + d * .40, z);
        const bottom = -.41 + index % 3 * .063;
        leaf(kit, ruffle, 'Layered longhair mantle', index % 3 === 0 ? shade.light : shade.shade, [
          [side * .055, .07, .071], [side * .133, .06, -.022], [side * .146, -.13, -.075],
          [side * .092, bottom, -.073], [side * .047, bottom + .093, .033]
        ], .055);
        rig.sweeps.push({ joint: ruffle, axis: 'z', rest: 0, amplitude: .046, offset: index * .5 + side });
      }
    }
  }
}

function paws(kit, rig, profile, shade, dimensions) {
  const { body } = rig;
  const { width: w, length: l, height: y } = dimensions;
  const hooved = Boolean(profile.horn);
  const waddle = ['paddle', 'stoat'].includes(profile.tail);
  const hopping = profile.ears === 'long';
  for (const side of sides) {
    for (const end of sides) {
      const rear = end < 0;
      const top = y - (hooved ? .021 : .026);
      const pad = hooved ? .070 : waddle ? .066 : .064;
      const length = Math.max(.13, top - pad);
      const first = length * (rear && hopping ? .59 : .52);
      const lowerLength = length * (rear && hopping ? .47 : .54);
      const root = joint(body, rear ? 'Hip socket' : 'Shoulder socket', side * w * (hooved ? .58 : .70),
        top, (rear ? -.55 : .49) * l);
      const knee = joint(root, rear ? 'Hock hinge' : 'Elbow hinge', 0, -first, 0);
      const foot = joint(knee, 'Planted foot', 0, -lowerLength, 0);
      const thigh = w * (rear && hopping ? .53 : waddle ? .38 : hooved ? .32 : .42);
      beam(kit, root, 'Tapered connected upper limb', shade.shell, [0, .165, 0],
        [0, -first - .058, 0], thigh, thigh * (rear ? 1.2 : .90));
      beam(kit, knee, 'Contoured lower limb', rear ? shade.shade : shade.light, [0, .04, 0],
        [0, -lowerLength - .053, 0], thigh * .71, thigh * .70);
      const toe = thigh * (hooved ? .91 : .86);
      const toeDepth = rear && hopping ? toe * 2.05 : waddle ? toe * 1.61 : toe * 1.43;
      const sole = [.018, toe * .71, toe, toe * .85, .004];
      loft(kit, foot, hooved ? 'Shaped split hoof' : 'Padded foot and toes', hooved ? shade.shade : shade.belly,
        [-toeDepth * .58, -.025, toeDepth * .46, toeDepth * .84, toeDepth].map((z, i) =>
          [sole[i], [.005, pad * .76, pad * .80, pad * .58, .002][i], z, -.004]), 10);
      if (hooved) {
        raised(kit, foot, 'Hoof cleft', shade.cocoa, [[0, pad * .30, toeDepth * .85, .009],
          [0, pad * .05, toeDepth * .99, .007], [0, -.019, toeDepth * .94, .004]]);
      } else {
        for (const offset of [-.45, .45]) {
          raised(kit, foot, 'Small toe ridge', shade.light, [[toe * offset, .006, toeDepth * .58, .018],
            [toe * offset, .004, toeDepth * .89, .015], [toe * offset * .93, -.006, toeDepth * .985, .003]]);
        }
      }
      rig.paws.push({ hip: root, knee, foot, upperLength: first, lowerLength, neutralY: -length,
        neutralZ: rear && hopping ? -.046 : 0, side, end, stride: profile.step,
        offset: hopping ? (rear ? 0 : .44) + (side + 1) * .025 : side === end ? 0 : .5, bend: rear ? -1 : 1 });
    }
  }
}

function addTail(kit, rig, profile, shade, variation, dimensions) {
  const { length: l, height: y } = dimensions;
  const root = joint(rig.body, 'Flexible tail base', 0, y + .026, -l * .93);
  const curve = tailProfiles[profile.tail];
  const tailColor = profile.tail === 'bob' ? shade.cream : shade.shell;
  const shell = raised(kit, root, 'Swept tail contour', tailColor, curve, .018, profile.tail === 'paddle' ? .62 : .87);
  shell.rotation.y = variation * .15;
  if (profile.tail !== 'bob') {
    const end = curve.at(-2);
    const tip = curve.at(-1);
    const plume = joint(root, 'Tail sweep tip', end[0], end[1], end[2]);
    const dipped = profile.tail === 'stoat' ? shade.shade : shade.cream;
    raised(kit, plume, 'Tapered tail tip', dipped, [[-.012, -.035, .090, end[3] * .81], [0, .003, .009, end[3] * 1.025],
      [tip[0] - end[0], tip[1] - end[1], tip[2] - end[2] - .017, .004]], .007,
    profile.tail === 'paddle' ? .64 : .88);
    rig.sweeps.push({ joint: plume, axis: 'y', rest: 0, amplitude: .12, offset: .65 });
  }
  const rest = profile.tail === 'brush' ? .27 : 0;
  root.rotation.x = rest;
  rig.sweeps.push({ joint: root, axis: 'y', rest: variation * .20, amplitude: profile.tail === 'whip' ? .24 : .16, offset: .48 });
}

function backCover(kit, body, shape, shade, variation, dimensions) {
  const { width: w, depth: d, length: l, height: y } = dimensions;
  const petals = shape === 'rose-hedgehog';
  const thick = shape === 'porcupine';
  if (!petals && !thick) return;
  loft(kit, body, 'Protective raised bristle coat', shade.shade, [
    [.012, .015, -l * 1.04, y + d * .28], [w * .66, d * .57, -l * .83, y + d * .48], [w * .82, d * .71, -l * .35, y + d * .52],
    [w * .79, d * .63, l * .19, y + d * .51], [.014, .012, l * .66, y + d * .43]
  ]);
  const rows = thick ? 5 : 4;
  for (let row = 0; row < rows; row++) {
    for (let index = -2; index <= 2; index++) {
      const z = l * (.29 - row * .224);
      const arch = 1 - Math.abs(index) * .18;
      const lateral = index * w * .33 + (row % 2 ? Math.sign(index) * w * .055 : 0);
      const quill = joint(body, petals ? 'Layered petals' : 'Keratin quill',
        lateral, y + d * (.63 + arch * .51) - row * .017, z + (Math.abs(index) % 2) * .026);
      quill.rotation.z = -index * (.34 + row * .032) + variation * .11;
      quill.rotation.y = -index * (.16 + row * .028);
      quill.scale.setScalar(.79 + arch * .18 + row * .035);
      if (thick) {
        raised(kit, quill, 'Swept hollow quill', (row + index + 6) % 3 ? shade.light : shade.trim,
          [[0, 0, .036, .068], [0, .104, -.095, .062], [0, .205, -.235, .035], [0, .23, -.338 + row * .021, .004]], .06, .72);
      } else {
        leaf(kit, quill, 'Velvet petal spike', row % 2 ? shade.trim : shade.light, [
          [-.046, .019, .044], [-.088, .148, -.089], [-.008, .242, -.24], [.089, .144, -.112], [.041, .05, .026]
        ], .053);
      }
    }
  }
}

function crownAccent(kit, head, spec, shade, variation) {
  const crest = spec.appearance?.crest;
  if (!crest) return;
  const lift = crest === 'leaf' || crest === 'tuft' ? .188 : .146;
  if (crest === 'gem') {
    loft(kit, head, 'Embedded forehead stone', shade.trim, [
      [.014, .018, .174, .208], [.057, .059, .210, .225], [.049, .050, .258, .217], [.002, .004, .282, .208]
    ], 7);
  } else {
    for (const side of sides) {
      const outward = .161 + variation * .04 * side;
      leaf(kit, head, 'Swept crown detail', crest === 'horn' ? shade.trim : shade.light, [
        [side * .032, .217, .067], [side * .145, .233, .048], [side * outward, .212 + lift, -.145],
        [side * .068, .270, -.184], [side * .002, .235, -.12]
      ], .061);
    }
  }
}

// Exact same builder is used by the live companion, inspection studio, hatch
// sequence, and catalog preview. It never modifies the species record.
function buildLand(kit, host, base, spec) {
  const shape = spec.shape;
  const profile = builds[shape];
  const [w, d, l, y] = profile.frame;
  const seed = hash(spec.id);
  const crestShift = styleShift[spec.appearance?.crest] || 0;
  const deviation = (seed % 21 - 10) / 10;
  const dimensions = {
    width: w * (1 + deviation * .072 + crestShift * .21),
    depth: d * (1 + deviation * .046),
    length: l * (1 + ((seed >>> 5) % 13 - 6) * .012),
    height: y * (1 + deviation * .031)
  };
  const color = paletteFor(kit, base);
  const rig = createRemasterRig(host, spec, { stride: profile.step, kind: profile.gait || 'walk' });
  drawTorso(kit, rig, profile, color, dimensions);
  backCover(kit, rig.body, shape, color, deviation, dimensions);
  const head = joint(rig.body, 'Articulated head',
    0, dimensions.height + dimensions.depth * (profile.horn ? 1.03 : .57),
    dimensions.length * (profile.horn ? .80 : .64));
  const pitch = profile.horn ? -.12 : 0;
  rig.heads.push({ joint: head, pitch, yaw: deviation * .037 });
  muzzleArt(kit, rig, head, profile, color);
  sculptEars(kit, rig, head, profile.ears, color, deviation);
  if (profile.horn) sculptHorns(kit, head, profile.horn, color, deviation);
  else crownAccent(kit, head, spec, color, deviation);
  paws(kit, rig, profile, color, dimensions);
  addTail(kit, rig, profile, color, deviation, dimensions);
  return rig;
}

export const landModels = Object.freeze(Object.fromEntries(Object.keys(builds).map(shape => [shape, buildLand])));
