import * as THREE from './vendor/three/three.module.min.js';
import { animateRemasterRig, createRemasterRig, eye, joint, loft } from './remaster-rig.js?v=20261207-1';

const sides = [-1, 1];
const tau = Math.PI * 2;
const { clamp, lerp } = THREE.MathUtils;
const xAxis = new THREE.Vector3(1, 0, 0);
const yAxis = new THREE.Vector3(0, 1, 0);
const zAxis = new THREE.Vector3(0, 0, 1);

// Cross sections travel along a curve rather than starting and stopping at ball joints.
function swept(kit, host, name, skin, sections, { across = 'x', radial = 10, bones } = {}) {
  const key = 'water-sweep:' + JSON.stringify([sections, across, radial, bones]);
  let geo = kit.geometries[key];
  if (!geo) {
    const centers = sections.map(point => new THREE.Vector3(...point.slice(0, 3)));
    const curve = new THREE.CatmullRomCurve3(centers, false, 'centripetal');
    const rows = (sections.length - 1) * 4;
    const vertices = [], uv = [], indices = [], skinIndex = [], skinWeight = [];
    const origin = new THREE.Vector3(), tangent = new THREE.Vector3();
    const cross = new THREE.Vector3(), up = new THREE.Vector3();
    const acrossAxis = across === 'y' ? yAxis : across === 'z' ? zAxis : xAxis;
    for (let row = 0; row <= rows; row++) {
      const param = row / rows;
      const segment = Math.min(sections.length - 2, Math.floor(row / 4));
      const blend = row / 4 - segment;
      const a = sections[segment];
      const b = sections[segment + 1];
      const width = lerp(a[3], b[3], blend);
      const thickness = lerp(a[4], b[4], blend);
      curve.getPoint(param, origin);
      curve.getTangent(param, tangent);
      const guide = Math.abs(acrossAxis.dot(tangent)) > .96
        ? (Math.abs(yAxis.dot(tangent)) < .96 ? yAxis : zAxis)
        : acrossAxis;
      cross.copy(guide).addScaledVector(tangent, -guide.dot(tangent)).normalize();
      up.crossVectors(tangent, cross).normalize();
      let left = 0, mix = 0;
      if (bones) {
        while (left < bones.length - 2 && param > bones[left + 1]) left++;
        mix = clamp((param - bones[left]) / (bones[left + 1] - bones[left]), 0, 1);
      }
      for (let side = 0; side <= radial; side++) {
        const u = side / radial;
        const cx = Math.cos(u * tau) * width;
        const cy = Math.sin(u * tau) * thickness;
        vertices.push(origin.x + cross.x * cx + up.x * cy, origin.y + cross.y * cx + up.y * cy,
          origin.z + cross.z * cx + up.z * cy);
        uv.push(u, param);
        if (bones) {
          skinIndex.push(left, left + 1, 0, 0);
          skinWeight.push(1 - mix, mix, 0, 0);
        }
        if (row && side) {
          const d = row * (radial + 1) + side;
          const c = d - 1;
          const b = d - radial - 1;
          const a = b - 1;
          indices.push(a, b, c, b, d, c);
        }
      }
    }
    geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    if (bones) {
      geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndex, 4));
      geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeight, 4));
    }
    geo.setIndex(indices);
    geo.computeVertexNormals();
    const normals = geo.getAttribute('normal');
    for (let row = 0; row <= rows; row++) {
      const a = row * (radial + 1);
      const b = a + radial;
      cross.fromBufferAttribute(normals, a).add(up.fromBufferAttribute(normals, b)).normalize();
      normals.setXYZ(a, cross.x, cross.y, cross.z);
      normals.setXYZ(b, cross.x, cross.y, cross.z);
    }
    kit.geometries[key] = geo;
  }
  const mesh = bones ? new THREE.SkinnedMesh(geo, skin) : new THREE.Mesh(geo, skin);
  host.add(mesh);
  mesh.name = name;
  mesh.castShadow = mesh.receiveShadow = true;
  if (bones) mesh.frustumCulled = false;
  return mesh;
}

function articulated(kit, rig, parent, name, skin, sections, fractions, { across, axis = 'y', amplitude = .2,
  phase = 0, attack = 0, radial, tempo = 1 } = {}) {
  const points = sections.map(point => new THREE.Vector3(...point.slice(0, 3)));
  const curve = new THREE.CatmullRomCurve3(points, false, 'centripetal');
  const mesh = swept(kit, parent, name, skin, sections, { across, radial, bones: fractions });
  const bones = [];
  const previous = new THREE.Vector3();
  for (const [index, fraction] of fractions.entries()) {
    const at = curve.getPoint(fraction);
    const bone = new THREE.Bone();
    bone.position.copy(at).sub(previous);
    bone.name = name + ' joint ' + (index + 1);
    (bones.at(-1) || mesh).add(bone);
    previous.copy(at);
    bones.push(bone);
    if (index) rig.waterMotion.push({ node: bone, axis, phase: phase - .64 * index,
      amplitude: amplitude * (.52 + .48 * fraction), attack: attack * fraction, tempo });
  }
  mesh.updateMatrixWorld(true);
  mesh.bind(new THREE.Skeleton(bones));
  return { bones };
}

// A compressed ribbon widens into each fin blade and narrows again at its outer edge.
function fin(kit, host, name, skin, from, to, width, thickness = .05) {
  const mid = from.map((v, i) => lerp(v, to[i], .43));
  const upper = from.map((v, i) => lerp(v, to[i], .77));
  return swept(kit, host, name, skin, [[...from, .008, .008], [...mid, width, thickness],
    [...upper, width * .72, thickness * .58], [...to, .004, .004]], { across: 'z', radial: 8 });
}

function pigment(kit, palette) {
  let accent = palette.accent;
  if (!accent?.isMaterial) accent = kit.paint(accent, 0, 0, 'soft');
  const hue = new THREE.Color(palette.hue);
  return {
    shell: palette.shell,
    fin: accent,
    under: kit.paint(accent.color.clone().lerp(hue, .22), 0, .025, 'soft'),
    edge: kit.paint(hue.clone().multiplyScalar(.79).lerp(accent.color, .13), 0, .04, 'soft'),
    crease: kit.paint(hue.clone().multiplyScalar(.38), 0, 0, 'soft'),
    eye: accent.color.clone().lerp(hue, .27)
  };
}

function start(kit, host, palette, spec, config) {
  const rig = createRemasterRig(host, spec, config);
  rig.waterMotion = [];
  rig.skin = pigment(kit, palette);
  const seed = [...spec.id].reduce((hash, c) => (Math.imul(hash ^ c.charCodeAt(0), 16777619) >>> 0), 2166136261);
  rig.profile = { width: .91 + (seed % 6) * .023, length: .92 + ((seed >>> 4) % 6) * .027,
    lobe: .86 + ((seed >>> 8) % 6) * .05, scallop: (seed >>> 17) % 3 };
  return rig;
}

function face(kit, rig, x, y, z, spread, level, front, radius, options = {}) {
  const head = joint(rig.body, options.name || 'Articulated head', x, y, z);
  rig.heads.push({ joint: head, pitch: options.pitch || 0, yaw: 0 });
  head.userData.waterSockets = [];
  for (const side of sides) {
    head.userData.waterSockets.push(eye(kit, rig, head, { x: side * spread, y: level, z: front,
      radius, yaw: side * (options.yaw ?? .43), iris: rig.skin.eye }));
  }
  return head;
}

function lips(kit, head, skin, width, depth, height = 0) {
  swept(kit, head, 'Curved mouth seam', skin, [
    [-width, height + .033, depth - .041, .003, .003],
    [-width * .55, height + .009, depth + .022, .010, .010],
    [0, height, depth + .038, .010, .010],
    [width * .55, height + .009, depth + .022, .010, .010],
    [width, height + .033, depth - .041, .003, .003]
  ], { across: 'y', radial: 6 });
}

function webbedFeet(kit, rig, { width = .27, span = .45, legs = .24, frog = false, disks = false, paddle = false, insetHips = false }) {
  const { body, skin } = rig;
  for (const side of sides) {
    for (const end of [-1, 1]) {
      const rear = end < 0;
      const hip = joint(body, rear ? 'Rear thigh pivot' : 'Forward shoulder pivot', side * width, legs, end * span);
      const knee = joint(hip, 'Flexing ankle and elbow', side * (rear && frog ? .245 : .148), -.107, rear ? -.08 : .035);
      const foot = joint(knee, paddle ? 'Flipper wrist' : 'Webbed wrist', side * .07, -.108, rear ? -.05 : .067);
      const heel = side * .024;
      const haunchRoot = rear && insetHips ? [-side * .13, .135, -.018, .064, .089] : [0, .018, -.022, .052, .067];
      swept(kit, hip, 'Sculpted haunch', skin.shell, [
        haunchRoot, [side * .061, -.025, .004, rear && frog ? .179 : .105, rear && frog ? .132 : .085],
        [side * (rear && frog ? .235 : .146), -.104, rear ? -.075 : .033, .072, .064]
      ], { across: 'y' });
      swept(kit, knee, 'Tapered shin', skin.shell, [[-.004, .019, -.01, .071, .073],
        [side * .04, -.048, .04, .056, .059], [side * .078, -.105, rear ? -.044 : .059, .048, .043]], { across: 'z' });
      if (paddle) {
        fin(kit, foot, 'Broad veined flipper', skin.edge, [0, 0, 0], [side * .36, -.018, rear ? -.26 : .22], .122, .048);
        fin(kit, foot, 'Flipper leading rim', skin.fin, [.03 * side, .028, .045],
          [.29 * side, .015, rear ? -.177 : .215], .044, .026);
      } else {
        swept(kit, foot, 'Soft webbing between toes', skin.under, [[heel, .002, -.031, .061, .020],
          [heel, -.002, .052, .119, .017], [heel, -.012, .156, .102, .010], [heel, -.013, .196, .013, .003]]);
        for (const finger of [-1, 0, 1]) {
          const x = heel + finger * .053;
          const tip = .205 - Math.abs(finger) * .046;
          swept(kit, foot, disks ? 'Toe with climbing pad' : 'Tapered webbed toe', skin.edge, [
            [x * .6, .014, .015, .032, .016], [x, .004, tip * .7, .023, .014],
            [x * 1.34, -.005, tip, disks ? .034 : .014, disks ? .018 : .009],
            [x * 1.39, -.007, tip + .028, .002, .003]
          ], { radial: 8 });
        }
      }
      rig.paws.push({ hip, knee, foot, side, end, offset: side * end > 0 ? 0 : .5, stride: rear && frog ? .64 : .46 });
    }
  }
}

function axolotl(kit, host, palette, spec) {
  const rig = start(kit, host, palette, spec, { kind: 'crawl', stride: .47 });
  const { skin, body, profile: { width, length, lobe, scallop } } = rig;
  loft(kit, body, 'Countershaded swimming torso', skin.shell, [[.061, .057, -.83, .37], [.299, .175, -.59, .409],
    [.39, .258, -.15, .446], [.35, .213, .28, .449], [.206, .174, .56, .46], [.035, .042, .65, .47]], 16)
    .scale.set(width, 1, length);
  loft(kit, body, 'Soft underside', skin.under, [[.009, .009, -.55, .285], [.19, .075, -.28, .251],
    [.255, .089, .131, .263], [.17, .073, .49, .305], [.009, .01, .55, .31]]);
  const head = face(kit, rig, 0, .49, .48, .268 * width, .123, .202, .085, { yaw: .57 });
  loft(kit, head, 'Wide smiling newt skull', skin.shell, [[.133, .145, -.27], [.30, .231, -.13], [.414 * width, .243, .08],
    [.356 * width, .176, .292, -.019], [.236 * width, .10, .394, -.051], [.009, .007, .435, -.044]], 16);
  loft(kit, head, 'Rounded lower cheek and throat', skin.under, [[.064, .02, .011, -.155],
    [.25, .070, .148, -.148], [.262, .068, .29, -.125], [.165, .045, .386, -.101], [.008, .004, .42, -.075]], 14);
  lips(kit, head, skin.crease, .19, .357, -.086);
  for (const side of sides) {
    for (let blade = 0; blade < 3; blade++) {
      const branch = joint(head, 'Pulsing outer gill ' + (blade + 1), side * (.292 + blade * .025), .09 + blade * .056, -.105 - blade * .063);
      const reach = (.36 + .057 * blade) * lobe;
      const tipHeight = .067 + blade * .066 + .013 * scallop;
      swept(kit, branch, 'Veined gill blade', skin.fin, [[0, 0, 0, .049, .054],
        [side * reach * .35, tipHeight * .25, -.085, .078 - blade * .008, .047], [side * reach * .73, tipHeight * .65, -.174, .054, .035],
        [side * reach, tipHeight, -.25, .003, .004]], { across: 'y' });
      for (let branchlet = 0; branchlet < 3; branchlet++) {
        const root = [side * reach * (.36 + branchlet * .15), tipHeight * (.40 + .17 * branchlet), -.088 - .038 * branchlet];
        fin(kit, branch, 'Gill fringe', skin.edge, root, [root[0] + side * .062, root[1] + .084 - .013 * branchlet, root[2] - .132], .032, .018);
      }
      rig.waterMotion.push({ node: branch, axis: 'z', phase: blade * .68 + side * .2, amplitude: side * (.09 + .03 * blade), attack: side * .23 });
    }
  }
  webbedFeet(kit, rig, { width: .29, span: .32, legs: .235, insetHips: true });
  articulated(kit, rig, body, 'Continuous ribbon tail', skin.shell, [
    [0, .37, -.65, .22, .13], [0, .36, -.88, .19, .145], [.07, .375, -1.16, .13, .172],
    [.12, .41, -1.44, .088, .18 * lobe], [.235, .47, -1.69, .038, .119], [.305, .48, -1.83, .004, .004]
  ], [0, .32, .61, .88], { amplitude: .24, attack: .26, radial: 14 });
  return rig;
}

function frog(kit, host, palette, spec) {
  const rig = start(kit, host, palette, spec, { kind: 'hop', stride: .62 });
  const { skin, body, profile: { width, lobe, scallop } } = rig;
  const tree = spec.shape === 'canopy-treefrog';
  loft(kit, body, 'Ribbed frog body', skin.shell, [[.055, .05, -.6, .46], [.32, .222, -.45, .432],
    [.383 * width, .293, -.15, .431], [.347 * width, .27, .15, .465], [.133, .13, .37, .51], [.008, .008, .43, .51]], 16);
  const head = face(kit, rig, 0, .55, .215, .261 * width, .23, .254, tree ? .11 : .101, { yaw: .44 });
  loft(kit, head, 'Frog face and broad jaw', skin.shell, [[.021, .029, -.26], [.252, .192, -.14],
    [.383 * width, .247, .08], [.355 * width, .152, .31, -.027], [.198, .087, .423, -.051],
    [.008, .008, .457, -.057]], 18);
  for (const side of sides) {
    loft(kit, head, 'Raised eye hood', skin.shell, [[.008, .008, .01, .165], [.14, .148, .089, .185],
      [.142, .154, .165, .196], [.088, .116, .246, .182], [.01, .011, .275, .167]], 12).position.x = side * .244 * width;
    if (tree || scallop > 0) {
      swept(kit, head, 'Brow-to-mouth pigment edge', skin.edge, [[side * .298, .097, .231, .004, .004],
        [side * .343, .072, .259, .023, .014], [side * .321, .013, .335, .016, .012],
        [side * .276, -.041, .355, .005, .004]], { across: 'y', radial: 8 });
    }
  }
  const throat = joint(head, 'Breathing throat sac', 0, -.129, .139);
  loft(kit, throat, 'Sculpted pale throat', skin.under, [[.093, .032, -.21, -.026], [.23, .111, -.096, -.035],
    [.271, .128, .061, -.028], [.22, .101, .202, -.007], [.006, .005, .281, .035]], 16);
  lips(kit, head, skin.crease, .231, .374, -.066);
  rig.waterMotion.push({ node: throat, axis: 'y', size: true, phase: .8, amplitude: .125, attack: .21, tempo: .38 });
  webbedFeet(kit, rig, { width: .25, legs: .244 * lobe, span: .28, frog: true, disks: tree });
  return rig;
}

function taperedLizard(kit, host, palette, spec) {
  const rig = start(kit, host, palette, spec, { kind: 'crawl', stride: .58 });
  const { skin, body, profile: { length, width, lobe, scallop } } = rig;
  const salamander = spec.shape === 'salamander';
  const gecko = spec.shape === 'gecko';
  const lengthScale = length * (gecko ? .95 : 1.06);
  loft(kit, body, salamander ? 'Smooth amphibian trunk' : 'Plated reptile trunk', skin.shell,
    [[.035, .039, -.88, .33], [.158, .117, -.71, .32], [.226, .153, -.49, .348],
      [.277 * width, .172, -.11, .382], [.237 * width, .151, .27, .391], [.169, .118, .56, .421],
      [.048, .046, .66, .44]], 16).scale.z = lengthScale;
  const chin = loft(kit, body, 'Countershaded throat and belly', skin.under, [[.06, .029, -.62, .239], [.164, .066, -.3, .236],
    [.176, .078, .06, .251], [.154, .073, .383, .268], [.133, .05, .566, .346], [.05, .019, .683, .39]], 12);
  chin.scale.z = lengthScale;
  const head = face(kit, rig, 0, .427, .53 * lengthScale, gecko ? .202 : .181, .073, .158, gecko ? .087 : .073, { yaw: .7 });
  loft(kit, head, gecko ? 'Soft gecko brow and muzzle' : 'Wedge-shaped nostril brow', skin.shell,
    [[.072, .058, -.24], [.226, .173, -.055, .005], [.274 * width, .176, .13, -.004],
      [.228 * width, .113, .29, -.035], [.157, .052, .401, -.056], [.009, .009, .424, -.056]], 16);
  lips(kit, head, skin.crease, .144, .371, -.087);
  const tail = articulated(kit, rig, body, 'Flexible lizard tail', skin.shell, [
    [0, .335, -.64 * lengthScale, .164, .102], [-.025, .309, -.92 * lengthScale, .125, .091],
    [.065, .233, -1.201 * lengthScale, .088, .083], [.213, .162, -1.472 * lengthScale, .048, .072 * lobe],
    [.369, .17, -1.729 * lengthScale, .023, .038], [.448, .198, -1.837 * lengthScale, .003, .004]
  ], [0, .28, .62, .88], { amplitude: .28, attack: -.32, radial: 12 });
  if (spec.appearance?.crest === 'fin' || salamander && scallop !== 0) {
    for (const [index, knot] of tail.bones.slice(0, 3).entries()) {
      fin(kit, knot, 'Tail crest lobe ' + (index + 1), skin.fin, [0, .064, -.05], [.011, .175 - index * .025, -.257], .073, .018);
    }
  }
  webbedFeet(kit, rig, { width: .18, span: .39, legs: .23, disks: gecko, insetHips: true });
  return rig;
}

function crab(kit, host, palette, spec) {
  const rig = start(kit, host, palette, spec, { kind: 'crawl', stride: .43 });
  const { skin, body, profile: { width, length, lobe, scallop } } = rig;
  loft(kit, body, 'Rolled edge of carapace', skin.edge, [[.05, .042, -.51, .483],
    [.44 * width, .123, -.38, .47], [.595 * width, .135, -.10, .46], [.547 * width, .117, .31, .467],
    [.31 * width, .086, .465, .467], [.012, .016, .501, .462]], 18).scale.z = length;
  loft(kit, body, 'Ribbed shoulder carapace', skin.shell, [[.016, .018, -.51, .548],
    [.402 * width, .173, -.36, .567], [.569 * width, .236, -.075, .592], [.53 * width, .19, .25, .597],
    [.29 * width, .084, .432, .541], [.012, .014, .472, .535]], 18).scale.z = length;
  const head = face(kit, rig, 0, .56, .364, .196, .243, .064, .078, { yaw: .37, name: 'Eyestalk pair' });
  for (const side of sides) {
    swept(kit, head, 'Flexible eyestalk', skin.shell, [[side * .121, -.04, -.045, .062, .053],
      [side * .161, .095, .002, .051, .049], [side * .192, .224, .033, .051, .055]], { across: 'z' });
    for (let index = 0; index < 3; index++) {
      const location = .238 - index * .268;
      const hip = joint(body, 'Scuttling walking leg', .40 * width * side, .441, location);
      const knee = joint(hip, 'Raised walking knee', side * .26, -.091, .04 - .06 * index);
      const foot = joint(knee, 'Pointed crab toe', side * .182, -.238, -.136 - .009 * index);
      swept(kit, hip, 'Rounded upper leg armor', skin.shell, [
        [0, 0, 0, .078, .060], [side * .10, .004, -.034, .088, .067],
        [side * .26, -.093, .040 - .06 * index, .038, .048]
      ], { across: 'y' });
      swept(kit, knee, 'Segmented bent leg', skin.edge, [
        [-side * .02, .019, .008, .042, .048], [side * .095, -.087, -.055, .051, .036],
        [side * .184, -.24, -.146, .026, .021], [side * .204, -.253, -.149, .011, .012]
      ], { across: 'z', radial: 8 });
      swept(kit, foot, 'Shell-covered claw tip', skin.edge, [
        [0, .017, .009, .026, .024], [side * .026, -.023, .002, .020, .018],
        [side * .044, -.073, -.010, .004, .005]
      ], { across: 'z', radial: 8 });
      rig.waterMotion.push({ node: hip, axis: 'y', phase: index * 1.94 + (side === 1 ? Math.PI : 0),
        amplitude: side * .265, gait: true, attack: side * .23 });
      rig.waterMotion.push({ node: knee, axis: 'z', phase: index * 1.94 + side * 1.3,
        amplitude: side * .24, gait: true, attack: side * .10 });
      rig.waterMotion.push({ node: foot, axis: 'z', phase: index * 1.94 + side * 1.3, amplitude: side * -.18, gait: true });
    }
    const claw = joint(body, 'Powerful articulated claw', side * .416, .454, .319);
    const jaw = joint(claw, 'Hinged pincer finger', side * .144, .091, .382 * lobe);
    swept(kit, claw, 'Carved shoulder and palm', skin.shell, [
      [0, .006, -.016, .067, .071], [side * .153, .104, .139, .125, .101],
      [side * .159, .115, .264 * lobe, .172, .107], [side * .139, .106, .382 * lobe, .123, .064],
      [side * .077, .073, .425 * lobe, .026, .024]
    ], { radial: 12 });
    swept(kit, claw, 'Fixed outer pincer blade', skin.fin, [
      [side * .23, .11, .277 * lobe, .09, .065], [side * .251, .10, .425 * lobe, .067, .054],
      [side * .204, .092, .564 * lobe, .035, .03], [side * .128, .067, .591 * lobe, .004, .006]
    ], { radial: 10 });
    swept(kit, jaw, 'Moving inner pincer blade', skin.edge,
      [[-.036 * side, -.011, -.041, .072, .058], [-.098 * side, -.029, .103, .053, .04],
        [-.048 * side, -.051, .201, .031, .029], [.021 * side, -.075, .217, .003, .006]], { radial: 10 });
    rig.waterMotion.push({ node: jaw, axis: 'y', rest: side * (.30 + .035 * scallop), attack: side * -.54, phase: side,
      amplitude: .13, tempo: .71 });
    rig.waterMotion.push({ node: claw, axis: 'x', phase: side + .043, amplitude: .13, attack: -.44, tempo: .73 });
  }
  lips(kit, head, skin.crease, .122, .082, -.073);
  return rig;
}

function turtle(kit, host, palette, spec) {
  const rig = start(kit, host, palette, spec, { kind: 'crawl', stride: .42 });
  const { skin, body, profile: { width, length, scallop } } = rig;
  const carapace = swept(kit, body, 'Sculpted domed carapace', skin.shell,
    [[0, .53, -.817 * length, .013, .013], [0, .543, -.676 * length, .323 * width, .171],
      [0, .563, -.404 * length, .495 * width, .315], [0, .566, -.09, .53 * width, .373],
      [0, .549, .246, .464 * width, .288], [0, .497, .513, .313 * width, .153],
      [0, .47, .691, .015, .016]], { radial: 22 });
  carapace.receiveShadow = true;
  swept(kit, body, 'Beveled shell lip', skin.edge,
    [[0, .465, -.82 * length, .01, .01], [0, .448, -.65 * length, .34 * width, .086],
      [0, .451, -.345, .51 * width, .102], [0, .454, -.05, .548 * width, .106],
      [0, .452, .259, .466 * width, .089], [0, .45, .55, .295 * width, .058],
      [0, .437, .706, .013, .013]], { radial: 22 });
  loft(kit, body, 'Rounded lower plastron', skin.under, [[.02, .016, -.713, .384],
    [.334, .114, -.488, .368], [.426 * width, .156, -.138, .357], [.406 * width, .133, .2, .37],
    [.272, .086, .49, .401], [.002, .003, .643, .422]], 16);
  const ridge = [
    [0, .753, -.674 * length], [0, .886, -.401 * length], [0, .945, -.077], [0, .834, .27], [0, .654, .53]
  ];
  for (const side of sides) {
    for (const [index, [x, y, z]] of ridge.slice(0, -1).entries()) {
      const [, nextY, nextZ] = ridge[index + 1];
      const outer = (index === 0 ? .316 : index === 3 ? .338 : .445) * width;
      swept(kit, body, 'Pigmented scute division', scallop === 2 ? skin.under : skin.edge, [
        [x, y, z, .004, .004], [side * outer * .4, lerp(y, nextY, .36), lerp(z, nextZ, .42), .020, .015],
        [side * outer * .79, lerp(y, nextY, .33) - .077, lerp(z, nextZ, .72), .019, .017],
        [side * outer, lerp(y, nextY, .61) - .178, lerp(z, nextZ, .82), .003, .005]
      ], { across: 'y', radial: 8 });
    }
  }
  const head = face(kit, rig, 0, .44, .573, .176, .126, .20, .076, { yaw: .58, name: 'Extensible turtle neck' });
  loft(kit, head, 'Curved turtle skull and neck', skin.shell, [[.074, .073, -.22, -.03], [.153, .119, -.066, -.017],
    [.212, .178, .09, .038], [.206, .148, .227, .026], [.147, .09, .339, -.012], [.01, .012, .373, -.022]], 16);
  loft(kit, head, 'Pale hooked jaw', skin.under, [[.045, .022, .01, -.071],
    [.16, .066, .128, -.068], [.178, .051, .244, -.066], [.087, .045, .337, -.057],
    [.003, .003, .367, -.043]], 14);
  lips(kit, head, skin.crease, .143, .30, -.051);
  rig.waterMotion.push({ node: head, axis: 'z', rest: .573, offset: true, amplitude: .032, attack: .15, tempo: .39 });
  webbedFeet(kit, rig, { width: .281, span: .36, paddle: true, legs: .246 });
  articulated(kit, rig, body, 'Long flexible turtle tail', skin.shell, [[0, .344, -.648, .085, .065], [.02, .322, -.792, .061, .052],
    [.077, .31, -.965, .039, .041], [.143, .355, -1.057, .002, .003]], [0, .43, .78], { amplitude: .19, attack: .18 });
  return rig;
}

function seahorse(kit, host, palette, spec) {
  const rig = start(kit, host, palette, spec, { kind: 'swim', stride: .62 });
  const { skin, body, profile: { width, lobe, scallop } } = rig;
  const trunk = articulated(kit, rig, body, 'Curved seahorse and coiling tail', skin.shell, [
    [0, 1.425, .114, .113 * width, .139], [0, 1.23, -.088, .150 * width, .224],
    [0, .916, -.133, .246 * width, .287], [0, .671, -.134, .201 * width, .234],
    [0, .457, -.256, .103 * width, .115], [0, .247, -.321, .064 * width, .079],
    [.029, .124, -.212, .047 * width, .055], [.028, .137, -.028, .036 * width, .044],
    [.009, .249, .031, .023 * width, .031], [0, .329, -.036, .004, .004]
  ], [0, .39, .53, .66, .79, .92], { across: 'x', axis: 'x', amplitude: .14, attack: .39, radial: 16, tempo: .81 });
  const belly = swept(kit, body, 'Shaped ventral belly', skin.under, [
    [0, .602, .048, .012, .015], [0, .708, .126, .153 * width, .049],
    [0, .891, .144, .163 * width, .072], [0, 1.12, .084, .111, .046], [0, 1.245, .074, .006, .008]
  ], { radial: 14 });
  belly.scale.x = .97;
  const head = face(kit, rig, 0, 1.461, .094, .141, .16, .143, .073, { yaw: .66, name: 'Puppet seahorse head' });
  swept(kit, head, 'Seahorse angled brow and tubular mouth', skin.shell, [
    [0, -.021, -.245, .019, .018], [0, .122, -.132, .143, .145],
    [0, .129, .025, .213 * width, .201], [0, .096, .169, .163 * width, .153],
    [0, .021, .273 * lobe, .083, .074], [0, -.055, .473 * lobe, .065, .060],
    [0, -.047, .51 * lobe, .038, .026]
  ], { radial: 16 });
  lips(kit, head, skin.crease, .039, .465 * lobe, -.054);
  const coronet = joint(head, 'Flexible serrated head crown', 0, .21, -.12);
  for (let index = 0; index < 4; index++) {
    fin(kit, coronet, 'Coronet fin lobe', skin.fin, [0, .016 - index * .055, -.02 - index * .095],
      [0, .239 - index * .047 + scallop * .019, -.069 - index * .088], .071, .027);
  }
  rig.waterMotion.push({ node: coronet, axis: 'x', phase: .55, amplitude: .13, attack: -.22 });
  const rear = joint(trunk.bones[1], 'Fanning translucent dorsal fin', 0, .31, -.24);
  for (let lobe = 0; lobe < 5; lobe++) {
    fin(kit, rear, 'Separate dorsal fin vein', skin.fin, [0, -.091 * lobe, .031], [0, .056 - .109 * lobe, -.263 - .017 * lobe], .063, .025);
  }
  rig.waterMotion.push({ node: rear, axis: 'y', amplitude: .48, attack: .45, phase: .2, tempo: 2.3 });
  for (const side of sides) {
    const finRoot = joint(body, 'Pectoral swimmer', side * .141 * width, 1.134, -.016);
    fin(kit, finRoot, 'Scalloped steering fin', skin.fin, [0, 0, 0], [side * .285, -.154, -.092], .137, .024);
    for (const offset of [.044, -.021]) fin(kit, finRoot, 'Rib of pectoral membrane', skin.edge, [0, .016, 0],
      [side * .258, -.143 + offset, -.078 + offset], .026, .012);
    rig.waterMotion.push({ node: finRoot, axis: 'z', amplitude: side * .26, attack: side * .27, phase: side * .19, tempo: 1.51 });
  }
  return rig;
}

function manta(kit, host, palette, spec) {
  const rig = start(kit, host, palette, spec, { kind: 'swim', stride: .75 });
  const { skin, body, profile: { width, length, lobe, scallop } } = rig;
  loft(kit, body, 'Streamlined ray disc', skin.shell, [[.03, .027, -.63 * length, .541],
    [.21, .077, -.45, .546], [.37 * width, .129, -.21, .572], [.378 * width, .172, .065, .59],
    [.362 * width, .139, .392, .593], [.28 * width, .098, .576, .57], [.015, .011, .687, .54]], 18);
  loft(kit, body, 'Countershaded underside and gills', skin.under, [[.015, .011, -.54, .501],
    [.235, .079, -.283, .461], [.36 * width, .098, .021, .456], [.318 * width, .085, .35, .461],
    [.186, .061, .545, .498], [.008, .009, .66, .521]], 16);
  const head = face(kit, rig, 0, .595, .392, .342 * width, .035, .121, .07, { yaw: .95, name: 'Broad mantle brow' });
  for (const side of sides) {
    const finRoot = joint(body, 'Broad pectoral wing root', side * .255 * width, .572, -.035);
    const shellFin = articulated(kit, rig, finRoot, 'Crescent flight fin with flexing outer lobes', skin.shell, [
      [-side * .064, 0, .05, .58, .12], [side * .223, .007, .017, .56, .106],
      [side * .51, .009, -.066 * length, .454, .083], [side * .798 * lobe, .029, -.199, .32, .061],
      [side * 1.075 * lobe, .092 + scallop * .021, -.327, .157, .037],
      [side * 1.283 * lobe, .146 + scallop * .03, -.459, .009, .008]
    ], [0, .34, .60, .83], { across: 'z', axis: 'z', amplitude: side * .33, attack: side * .32, phase: side * .18, radial: 16 });
    fin(kit, shellFin.bones[1], 'Pectoral band', skin.fin, [0, .08, .243], [side * .34, .068, .07], .091, .019);
    fin(kit, shellFin.bones[2], 'Outer wing marking', skin.edge, [0, .066, .091], [side * .242, .085, -.15], .085, .017);
    rig.waterMotion.push({ node: finRoot, axis: 'z', phase: side * .19, amplitude: side * .29, attack: side * .24, tempo: 1.16 });
    const lobeJoint = joint(head, 'Curled cephalic feeding lobe', side * .244, -.048, .146);
    swept(kit, lobeJoint, 'Rounded fin fold by mouth', skin.edge, [
      [0, 0, 0, .082, .06], [side * .048, -.029, .125, .068, .057], [side * .016, -.018, .248, .045, .042],
      [-side * .014, .025, .31, .003, .005]
    ], { radial: 12 });
    rig.waterMotion.push({ node: lobeJoint, axis: 'y', phase: side, amplitude: .12, attack: side * .29 });
  }
  lips(kit, head, skin.crease, .168, .266, -.065);
  articulated(kit, rig, body, 'Supple ray tail', skin.edge, [
    [0, .512, -.512, .079, .066], [0, .51, -.832, .061, .048], [.038, .57, -1.119, .042, .038],
    [.139, .625, -1.43 * length, .026, .028], [.253, .691, -1.687 * length, .002, .003]
  ], [0, .33, .67, .89], { amplitude: .29, attack: -.26, phase: .23, radial: 10 });
  return rig;
}

function octopus(kit, host, palette, spec) {
  const rig = start(kit, host, palette, spec, { kind: 'swim', stride: .55, height: .085 });
  const { skin, body, profile: { width, length, lobe, scallop } } = rig;
  const mantle = joint(body, 'Breathing mantle', 0, .532, -.184);
  loft(kit, mantle, 'Dorsal bulb and gathered mantle folds', skin.shell, [[.017, .019, -.537 * length, .34],
    [.256 * width, .263, -.428, .324], [.416 * width, .426, -.188, .326], [.405 * width, .405, .15, .318],
    [.322 * width, .279, .345, .283], [.164 * width, .148, .443, .191], [.022, .026, .49, .113]], 18);
  rig.waterMotion.push({ node: mantle, axis: 'y', size: true, phase: .79, amplitude: .10, attack: .16, tempo: .60 });
  const head = face(kit, rig, 0, .543, .281, .287 * width, .145, .20, .09, { yaw: .75, name: 'Watching octopus brow' });
  loft(kit, head, 'Rounded bridge above the beak', skin.shell,
    [[.148, .114, -.302], [.313 * width, .216, -.101, .068], [.357 * width, .209, .05, .058],
      [.311 * width, .151, .201, .036], [.174, .077, .283, -.009], [.008, .01, .309, -.027]], 16);
  loft(kit, head, 'Warm underside of face', skin.under, [[.054, .033, -.15, -.093], [.262, .084, -.02, -.103],
    [.285, .087, .156, -.084], [.168, .054, .266, -.079], [.005, .006, .288, -.065]], 14);
  lips(kit, head, skin.crease, .10, .255, -.065);
  for (let i = 0; i < 8; i++) {
    const angle = (i + .5) * tau / 8;
    const arm = joint(body, 'Independent arm attachment', Math.sin(angle) * .19, .389, Math.cos(angle) * .255);
    arm.rotation.y = angle;
    const reach = lobe * (.95 + .08 * Math.sin(angle * 3 + scallop));
    const continuous = articulated(kit, rig, arm, 'Flexible curled octopus arm', skin.shell,
      [[0, 0, -.112, .146, .107], [.032, -.136, .125, .138, .102], [.075, -.266, .392 * reach, .102, .075],
        [.205, -.331, .68 * reach, .074, .060], [.35, -.252, .89 * reach, .051, .045],
        [.394, -.136 + .035 * scallop, .966 * reach, .033, .037], [.351, -.074, .95 * reach, .004, .004]],
      [0, .27, .52, .76, .95], { amplitude: .35, attack: .51 + .055 * (i % 3), phase: i * .69, radial: 10, tempo: .88 });
    for (const [index, bone] of continuous.bones.slice(1, 4).entries()) {
      const radius = .069 - index * .010;
      const cup = swept(kit, bone, 'Raised underside sucker', skin.under,
        [[0, -.035, .021, radius * .9, radius * .9], [0, -.057, .022, radius, radius],
          [0, -.070, .024, radius * .71, radius * .71], [0, -.076, .024, radius * .22, radius * .22]], { radial: 8 });
      cup.castShadow = false;
    }
    rig.waterMotion.push({ node: arm, axis: 'x', amplitude: .10 + .021 * (i % 3), attack: -.25 - .06 * (i % 2),
      phase: i * .74, tempo: .79 });
  }
  return rig;
}

function slug(kit, host, palette, spec) {
  const rig = start(kit, host, palette, spec, { kind: 'crawl', stride: .29 });
  const { skin, body } = rig;
  loft(kit, body, 'Creeping muscular foot', skin.fin, [[.009, .009, -1.03, .09], [.201, .098, -.827, .111],
    [.326, .118, -.65, .128], [.359, .125, -.23, .144], [.342, .124, .24, .157],
    [.193, .096, .59, .138], [.009, .01, .725, .121]], 16);
  const mantle = joint(body, 'Mantle breath', 0, 0, 0);
  loft(kit, mantle, 'Translucence-shaped mantle folds', skin.shell, [[.019, .02, -.94, .216], [.188, .149, -.733, .279],
    [.318, .246, -.459, .34], [.322, .282, -.069, .365], [.307, .239, .215, .379],
    [.207, .182, .498, .341], [.029, .036, .683, .272]], 18);
  rig.waterMotion.push({ node: mantle, axis: 'x', size: true, amplitude: .12, phase: .42, attack: -.18, tempo: .59 });
  const head = face(kit, rig, 0, .365, .419, .228, .518, .207, .078, { yaw: .71, name: 'Eyestalk mount' });
  loft(kit, head, 'Broad smiling slug brow', skin.shell, [[.055, .062, -.213, -.017], [.237, .196, -.067],
    [.265, .192, .101, -.017], [.205, .138, .244, -.026], [.116, .083, .318, -.052],
    [.009, .009, .342, -.064]], 16);
  for (const [index, side] of sides.entries()) {
    const base = joint(head, 'Independent ocular stalk', 0, 0, 0);
    swept(kit, base, 'Tapering eyestalk', skin.shell,
      [[side * .139, .074, .084, .066, .057], [side * .177, .243, .104, .047, .043],
        [side * .217, .418, .134, .044, .040], [side * .228, .53, .179, .076, .069]], { radial: 10 });
    base.add(head.userData.waterSockets[index]);
    rig.waterMotion.push({ node: base, axis: 'z', phase: side * .32, amplitude: .12, attack: side * .28, tempo: .83 });
    const feeler = joint(head, 'Lower sensory feeler', side * .146, -.05, .212);
    swept(kit, feeler, 'Sensory whisker', skin.under,
      [[0, 0, 0, .044, .039], [side * .096, -.059, .11, .032, .027],
        [side * .181, -.041, .157, .024, .022], [side * .198, -.026, .168, .003, .004]], { radial: 8 });
    rig.waterMotion.push({ node: feeler, axis: 'x', phase: side * .33, amplitude: .25, attack: -.46, tempo: .82 });
    for (let i = 0; i < 4; i++) {
      swept(kit, mantle, 'Long ribbed sensory fold', skin.edge, [
        [side * .289, .277 - i * .013, .078 - i * .194, .004, .003],
        [side * .316, .322 - i * .013, -.066 - i * .194, .021, .014],
        [side * .29, .393 - i * .012, -.178 - i * .194, .009, .007]
      ], { radial: 8 });
    }
  }
  lips(kit, head, skin.crease, .129, .291, -.081);
  return rig;
}

function jadeSerpent(kit, host, palette, spec) {
  const rig = start(kit, host, palette, spec, { kind: 'swim', stride: .71 });
  const { skin, body } = rig;
  articulated(kit, rig, body, 'Continuous serpentine belly and S-tail', skin.shell, [
    [0, 1.071, .368, .169, .143], [0, .856, .219, .189, .172], [-.179, .573, .091, .228, .196],
    [-.341, .309, -.215, .210, .196], [-.299, .182, -.611, .173, .146],
    [.058, .155, -.94, .136, .137], [.411, .244, -1.112, .104, .102],
    [.517, .332, -1.393, .061, .075], [.381, .413, -1.588, .028, .038],
    [.187, .452, -1.625, .003, .005]
  ], [0, .28, .48, .68, .85, .97], { amplitude: .26, attack: .36, phase: .32, radial: 18 });
  const head = face(kit, rig, 0, 1.10, .375, .232, .172, .266, .076, { yaw: .59, name: 'Alert serpent head' });
  loft(kit, head, 'Sculpted jade brow and lowered muzzle', skin.shell, [[.052, .059, -.236],
    [.214, .182, -.13, .08], [.295, .219, .057, .11], [.268, .161, .259, .053],
    [.183, .096, .421, .02], [.011, .013, .476, .019]], 18);
  loft(kit, head, 'Pale jawline', skin.under, [[.062, .033, -.155, -.057],
    [.231, .063, .05, -.092], [.219, .068, .242, -.086], [.147, .038, .397, -.059],
    [.008, .008, .469, -.052]], 14);
  lips(kit, head, skin.crease, .15, .392, -.043);
  for (const side of sides) {
    const ridge = joint(head, 'Responsive serpent crown fins', side * .12, .177, -.045);
    for (let i = 0; i < 4; i++) {
      const z = -.062 * i;
      fin(kit, ridge, 'Jade crown flare', i % 2 ? skin.edge : skin.fin, [side * .01, -.01, z],
        [side * (.082 + i * .016), .285 - i * .022, z - .11], .068 - i * .007);
    }
    rig.waterMotion.push({ node: ridge, axis: 'z', phase: side, amplitude: .16, attack: side * .33, tempo: .82 });
  }
  return rig;
}

export const waterModels = Object.freeze({
  axolotl,
  frog,
  'canopy-treefrog': frog,
  crab,
  turtle,
  seahorse,
  manta,
  octopus,
  slug,
  salamander: taperedLizard,
  gecko: taperedLizard,
  'dune-skink': taperedLizard,
  'jade-serpent': jadeSerpent
});

export function animateRemasterWater(rig, time, phase, options = {}) {
  animateRemasterRig(rig, time, phase, options);
  const activity = rig.bodyMotion.activity;
  const reduced = options.reducedMotion;
  const speed = rig.heavy ? .72 : 1;
  const strike = !reduced && Number.isFinite(options.strikeAge) && options.strikeAge >= 0 && options.strikeAge < .5
    ? Math.sin(Math.PI * options.strikeAge / .5) : 0;
  const celebration = reduced ? 0 : (options.celebration || 0) * .07;
  const greeting = reduced ? 0 : (options.greeting || 0) * .11;
  const hasDistance = Number.isFinite(options.travel);
  const travel = hasDistance ? options.travel * (7.8 / Math.max(.65, options.scale || 1)) : time * 6.3 * speed;
  const cadence = speed * (2.1 + activity * 2.9);
  const elapsed = Number.isFinite(options.dt) ? Math.max(0, options.dt) : undefined;
  const waterClock = rig.waterClock = elapsed !== undefined && rig.waterClock !== undefined ?
    rig.waterClock + cadence * elapsed : time * cadence;
  for (const movement of rig.waterMotion) {
    const { node, axis, amplitude, tempo = 1, attack = 0, rest = 0, phase: phaseOffset = 0, size, offset, gait } = movement;
    const cycle = gait ? travel : waterClock * tempo;
    const strength = gait ? activity : (.38 + activity * .62);
    const value = reduced ? 0 : Math.sin(cycle + phase + phaseOffset) * amplitude * strength +
      strike * attack + celebration * Math.sign(amplitude) + greeting * Math.sign(amplitude);
    if (size) node.scale[axis] = 1 + value;
    else if (offset) node.position[axis] = rest + value;
    else node.rotation[axis] = rest + value;
  }
}
