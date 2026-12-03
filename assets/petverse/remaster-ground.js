import * as THREE from './vendor/three/three.module.min.js';
import { animateRemasterRig, beam, createRemasterRig, eye, joint, leaf, loft } from './remaster-rig.js?v=20261203-5';

const sides = [-1, 1];
const tau = Math.PI * 2;

function paints(kit, palette) {
  const { hue, accent, shell } = palette;
  const trim = accent?.isMaterial ? accent : kit.paint(accent || '#efca99', 0, .06, 'soft');
  const ridge = hue.clone().lerp(new THREE.Color('#ffe1ba'), .30);
  return {
    shell, trim, ridge: kit.paint(ridge, 0, .10, 'soft'),
    shade: kit.paint(hue.clone().lerp(new THREE.Color('#362e45'), .52), 0, .06, 'soft'),
    under: kit.paint(hue.clone().lerp(new THREE.Color('#ffdbb9'), .49), 0, 0, 'soft'),
    eye: hue.clone().lerp(new THREE.Color('#a38750'), .53),
    edge: kit.paint('#321d2d', 0, 0, 'soft')
  };
}

function bulb(kit, parent, name, material, position, scale) {
  const shape = loft(kit, parent, name, material, [
    [.008, .007, -.8], [.56, .48, -.63], [.94, .86, -.31], [1, 1, .07], [.68, .67, .52], [.005, .008, .81]
  ]);
  shape.position.set(...position);
  shape.scale.set(...scale);
  return shape;
}

// Open arcs hug the underlying torso. Different end angles give flexible
// girdles to an armadillo and distinct left/right elytra to an insect.
function shellPlate(kit, host, name, material, rings, first, last) {
  const key = 'remaster-shell:' + JSON.stringify([rings, first, last]);
  if (!kit.geometries[key]) {
    const positions = [], uv = [], faces = [];
    const cross = new THREE.SplineCurve(rings.map(([width, height]) => new THREE.Vector2(width, height)));
    const line = new THREE.SplineCurve(rings.map(([, , z, y = 0]) => new THREE.Vector2(z, y)));
    const columns = 12, rows = (rings.length - 1) * 3;
    for (let row = 0; row <= rows; row++) {
      const v = row / rows;
      const radius = cross.getPoint(v);
      const center = line.getPoint(v);
      for (let i = 0; i <= columns; i++) {
        const u = i / columns;
        const angle = THREE.MathUtils.lerp(first, last, u);
        positions.push(Math.cos(angle) * Math.max(.001, radius.x), Math.sin(angle) * Math.max(.001, radius.y) + center.y, center.x);
        uv.push(u, v);
        if (row && i) {
          const point = row * (columns + 1) + i;
          faces.push(point - columns - 2, point - columns - 1, point - 1, point - columns - 1, point, point - 1);
        }
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geometry.setIndex(faces);
    geometry.computeVertexNormals();
    kit.geometries[key] = geometry;
  }
  const plate = new THREE.Mesh(kit.geometries[key], material);
  plate.name = name;
  plate.castShadow = true;
  plate.receiveShadow = true;
  host.add(plate);
  return plate;
}

function feet(kit, rig, colors) {
  for (const end of sides) for (const side of sides) {
    const hip = joint(rig.body, 'Armadillo shoulder', side * .34, .29, end * .34);
    const knee = joint(hip, 'Armadillo elbow', 0, -.14, 0);
    const foot = joint(knee, 'Digging paw', 0, -.14, 0);
    beam(kit, hip, 'Tapered upper limb', colors.shell, [0, .08, 0], [0, -.17, 0], .102, .109);
    beam(kit, knee, 'Articulated lower limb', colors.shade, [0, .018, 0], [0, -.16, .015], .074, .086);
    bulb(kit, foot, 'Wide digging pad', colors.under, [0, 0, .045], [.091, .052, .15]);
    for (const toe of [-1, 0, 1]) {
      beam(kit, foot, 'Curved digging claw', colors.trim,
        [toe * .041, .008, .125], [toe * .055, -.025, .188 - .014 * Math.abs(toe)], .019, .018);
    }
    rig.paws.push({ hip, knee, foot, end, side, bend: end === 1 ? -1 : 1, neutralY: -.264,
      neutralZ: end === 1 ? .022 : -.020, upperLength: .14, lowerLength: .14, stride: .23 });
  }
}

function armoredTail(kit, rig, host, start, colors) {
  const root = joint(host, 'Tail root', ...start);
  const end = joint(root, 'Tail swivel', 0, .02, -.38);
  const tip = joint(end, 'Tail tip joint', 0, .065, -.29);
  beam(kit, root, 'Tapered armored tail', colors.shell, [0, .01, .07], [0, .025, -.42], .117, .111);
  beam(kit, end, 'Balancing tail extension', colors.shade, [0, 0, .02], [0, .06, -.32], .072, .070);
  beam(kit, tip, 'Sculpted tail tip', colors.trim, [0, -.004, .026], [0, .017, -.16], .035);
  for (const [host, z, radius] of [[root, -.08, .107], [root, -.22, .085], [end, -.11, .067], [end, -.22, .046]]) {
    shellPlate(kit, host, 'Overlapping tail scale', colors.ridge,
      [[radius * .78, radius * .74, z - .065], [radius, radius, z], [radius * .7, radius * .77, z + .045]],
      .04, Math.PI - .04);
  }
  rig.sweeps.push({ joint: root, amplitude: .12 }, { joint: end, amplitude: .20, offset: -.76 },
    { joint: tip, amplitude: .18, offset: -1.24 });
}

function armadillo(kit, host, palette, spec) {
  const rig = createRemasterRig(host, spec, { stride: .23 });
  const colors = paints(kit, palette);
  const { body } = rig;
  const shape = spec.appearance?.crest || 'gem';
  const pattern = spec.appearance?.pattern || 'stripe';
  const bandCount = pattern === 'speckle' ? 7 : pattern === 'band' ? 5 : 6;
  const shoulderHeight = shape === 'horn' ? .61 : .53;
  const flank = loft(kit, body, 'Rounded neck and low-slung armadillo body', colors.shell,
    [[.009, .011, -.66], [.28, .245, -.52], [.44, .346, -.22], [.44, .32, .13],
      [.33, .235, .43], [.24, .17, .62], [.013, .01, .70]], 18);
  flank.position.y = shoulderHeight;
  const chest = loft(kit, body, 'Flexible pale underside', colors.under,
    [[.009, .008, -.54], [.29, .13, -.36], [.35, .134, .03], [.24, .12, .40], [.01, .011, .56]]);
  chest.position.y = shoulderHeight - .16;
  rig.armor = [];
  for (let count = 0; count < bandCount; count++) {
    const along = count / (bandCount - 1);
    const z = -.51 + along * .95;
    const radius = .34 + .166 * Math.sin(Math.PI * (along * .87 + .04));
    const length = .98 / bandCount;
    const wrap = joint(body, 'Flexible shell girdle', 0, shoulderHeight - .02, z);
    shellPlate(kit, wrap, 'Overlapping sculpted dorsal bands', colors.shell,
      [[radius * .84, radius * .67, -length * .73], [radius, radius * .85, -length * .32],
        [radius * 1.027, radius * .93, length * .23], [radius * .93, radius * .81, length * .49]], -.2, Math.PI + .2);
    shellPlate(kit, wrap, 'Dorsal band lip', count % 2 && pattern === 'band' ? colors.trim : colors.ridge,
      [[radius * .94, radius * .86, length * .14], [radius * 1.015, radius * .938, length * .23],
        [radius * .97, radius * .89, length * .40]], .03, Math.PI - .03);
    if (pattern === 'spot' || pattern === 'speckle') {
      for (const side of sides) {
        const spot = bulb(kit, wrap, 'Shell fleck', colors.trim, [side * radius * .70, radius * .70, -.025], [.047, .027, .048]);
        spot.rotation.z = side * -.51;
      }
    }
    rig.armor.push(wrap);
  }
  const head = joint(body, 'Armadillo head turn', 0, shoulderHeight + .036, .45);
  rig.heads.push({ joint: head });
  const face = loft(kit, head, 'Long sculpted skull and tapering snout', colors.shade,
    [[.01, .01, -.13], [.256, .225, -.049], [.235, .195, .14], [.14, .112, .29, -.059],
      [.087, .071, .43, -.12], [.006, .007, .49, -.125]], 18);
  face.castShadow = true;
  bulb(kit, head, 'Snout bridge', colors.under, [0, -.125, .302], [.122, .066, .203]);
  bulb(kit, head, 'Soft nose and nostrils', colors.edge, [0, -.120, .463], [.073, .049, .041]);
  for (const side of sides) {
    eye(kit, rig, head, { x: side * .184, y: .001, z: .207, radius: .062, yaw: side * .65, iris: colors.eye });
    beam(kit, head, 'Brow fold', colors.shell, [side * .149, .100, .189], [side * .212, .059, .220], .033);
    const ear = joint(head, 'Armadillo listening ear', side * .139, .163, .044);
    const reach = shape === 'leaf' || shape === 'fin' ? .39 : .31;
    leaf(kit, ear, 'Scooped outer ear', colors.shell,
      [[0, -.035, .02], [side * .10, .06, 0], [side * .077, reach * .85, -.038],
        [side * .013, reach, -.06], [-side * .065, reach * .56, .018], [-side * .071, .054, .04]], .039);
    leaf(kit, ear, 'Lined inner ear', colors.under,
      [[0, .006, .047], [side * .059, .063, .035], [side * .025, reach * .81, -.006],
        [-side * .035, reach * .45, .046]], .016);
    rig.feelers.push({ joint: ear, axis: 'z', rest: -side * .20, amplitude: .11, offset: side * .63, attack: side * .27 });
  }
  feet(kit, rig, colors);
  armoredTail(kit, rig, body, [0, shoulderHeight - .07, -.46], colors);
  return rig;
}

function insectLegs(kit, rig, colors, { spread = 1, hang = false, pairs = 3, y = .32, z = 0 } = {}) {
  rig.insectLegs = [];
  for (const side of sides) for (let i = 0; i < pairs; i++) {
    const reach = (.24 + Math.sin(.03 + (i + .35) * .93) * .14) * spread;
    const sweep = .14 * ((pairs - 1) * .52 - i);
    const leg = joint(rig.body, 'Insect coxa', side * (.16 + (i % 2) * .035), y + .018 * i, z + .23 - i * .24);
    const knee = joint(leg, 'Insect tibial hinge', side * reach, hang ? -.16 : .043, sweep);
    const foot = joint(knee, 'Compound articulated foot', side * .092 * spread, -.30, sweep * .43);
    beam(kit, leg, 'Muscular tapered femur', colors.shell, [-side * .077, .025, 0],
      [knee.position.x + side * .045, knee.position.y, knee.position.z + .012], .064, .059);
    bulb(kit, knee, 'Rounded tibial pivot', colors.shell, [0, 0, 0], [.052, .061, .057]);
    beam(kit, knee, 'Curved lower insect leg', colors.shade, [-side * .021, .071, -.016],
      [foot.position.x + side * .013, foot.position.y - .037, foot.position.z + .009], .042, .041);
    beam(kit, foot, 'Flattened foot and grip', colors.trim, [-side * .032, 0, -.042], [side * .055, -.037, .089], .036, .034);
    rig.insectLegs.push({ leg, knee, foot, side, phase: side < 0 ? i * Math.PI : (i + 1) * Math.PI, hang });
  }
}

function insectFace(kit, rig, colors, { y = .57, z = .40, kind = 'beetle', crest = 'horn', spread = 1 }) {
  const head = joint(rig.body, 'Insect head', 0, y, z);
  rig.heads.push({ joint: head });
  const bee = kind === 'bee', mantis = kind === 'mantis';
  const rounded = loft(kit, head, 'Contoured insect head with cheek plates', colors.shell,
    [[.007, .008, -.185], [.207, .166, -.089], [.264, mantis ? .166 : .228, .041],
      [.206, .154, .215, -.014], [.095, .071, .277, -.053], [.005, .007, .289, -.060]], 16);
  rounded.scale.x = spread;
  for (const side of sides) {
    eye(kit, rig, head, { x: side * .161 * spread, y: mantis ? .043 : .024, z: .162,
      radius: mantis ? .104 : bee ? .091 : .069, yaw: side * (mantis ? .75 : .52), iris: colors.eye });
    beam(kit, head, 'Sculpted cheek plate', colors.ridge, [side * .187 * spread, -.047, .134],
      [side * .142 * spread, -.090, .254], .063, .053);
    const antenna = joint(head, 'Antenna hinge', side * .136 * spread, .143, .104);
    const length = mantis ? .49 : bee ? .28 : crest === 'tuft' ? .20 : .29;
    const ray = side * (bee ? .12 : .17);
    beam(kit, antenna, 'Antenna first segment', colors.shade, [0, 0, 0], [ray * .58, length * .55, -.028], .024);
    const tip = joint(antenna, 'Antenna sensory joint', ray * .57, length * .532, -.025);
    beam(kit, tip, 'Segmented feeler', colors.shell, [0, 0, 0], [ray * .36, length * .47, .06], .017);
    if (mantis) beam(kit, tip, 'Needle sensory tip', colors.trim, [ray * .32, length * .4, .052],
      [ray * .60, length * .65, .095], .012);
    else bulb(kit, tip, 'Clubbed sensory tip', colors.trim, [ray * .38, length * .46, .053], [.035, .047, .042]);
    rig.feelers.push({ joint: antenna, axis: 'z', rest: -side * .105, amplitude: .14, offset: side * 1.04, attack: side * .15 },
      { joint: tip, axis: 'x', amplitude: .19, offset: side * .53, frequency: 3.2 });
    const jaw = joint(head, 'Mandible joint', side * .106, -.104, .217);
    beam(kit, jaw, bee ? 'Folded feeding palp' : 'Primary curved mandible', colors.shade,
      [0, 0, 0], [side * .06, -.005, bee ? .10 : .20], bee ? .039 : .063);
    beam(kit, jaw, 'Inner mandible curve', colors.trim, [side * .055, -.005, bee ? .07 : .15],
      [-side * .020, -.035, bee ? .10 : .245], bee ? .025 : .039);
    rig.feelers.push({ joint: jaw, axis: 'y', rest: 0, amplitude: .065, offset: side * 1.75, attack: side * .41 });
  }
  return head;
}

function petalWing(kit, host, colors, side, long = 1, width = 1) {
  const outline = [[0, 0, .07], [side * .42 * long, .014, -.014], [side * .78 * long, .046, -.12],
    [side * .91 * long, .056, -.34], [side * .81 * long, .015, -.51 * width],
    [side * .55 * long, -.045, -.52 * width], [side * .26 * long, -.023, -.30], [0, 0, -.09]];
  leaf(kit, host, 'Curved insect wing membrane', colors.trim, outline, .043);
  for (const [x, y, z] of [outline[2], outline[3], outline[5]]) {
    beam(kit, host, 'Raised wing venation', colors.ridge, [0, .018, -.022], [x * .89, y + .037, z * .85], .016);
  }
}

function carapaceMarks(kit, holder, colors, pattern, side, width) {
  if (pattern === 'band' || pattern === 'wave' || pattern === 'stripe') {
    const tip = pattern === 'stripe' ? -.22 : -.16;
    leaf(kit, holder, 'Inlaid wing case marking', colors.trim,
      [[side * .055, .307, -.25], [side * width * .43, .284, -.30], [side * width * .63, .249, -.46],
        [side * width * .52, .266, -.37], [side * .065, .313, tip]], .024);
  } else {
    const amount = pattern === 'speckle' ? 4 : 3;
    for (let i = 0; i < amount; i++) {
      bulb(kit, holder, 'Raised color marking', colors.trim,
        [side * width * (.27 + (i % 2) * .19), .314 - (i % 2) * .027 - i * .013, -.26 - i * .119],
        [amount === 4 ? .031 : .068, .013, amount === 4 ? .037 : .081]);
    }
  }
}

function beetle(kit, host, palette, spec) {
  const scarab = spec.shape === 'sun-scarab';
  const { crest = scarab ? 'disc' : 'horn', pattern = scarab ? 'stripe' : 'spot' } = spec.appearance || {};
  const rig = createRemasterRig(host, spec, { stride: scarab ? .42 : .32, kind: 'scuttle' });
  const colors = paints(kit, palette);
  const width = scarab ? .62 : crest === 'horn' ? .44 : crest === 'fin' ? .52 : .56;
  const long = scarab ? 1.19 : crest === 'leaf' ? 1.10 : 1;
  bulb(kit, rig.body, 'Weighted thorax with wing supports', colors.shade, [0, .41, .16], [width * .74, .24, .55]);
  bulb(kit, rig.body, 'Segmented abdomen visible under elytra', colors.shell, [0, .40, -.41 * long], [width * .87, .24, .66 * long]);
  const head = insectFace(kit, rig, colors, { y: .44, z: .46, crest, spread: scarab ? 1.12 : 1 });
  const crown = joint(head, 'Central crown', 0, .11, .18);
  if (scarab) {
    for (const side of sides) beam(kit, crown, 'Sunshield curved outer crown', colors.trim,
      [side * .06, .015, -.052], [side * .23, .33, .057], .066, .039);
    const shield = bulb(kit, crown, 'Sunshield solar crest', colors.trim, [0, .207, .086], [.166, .205, .066]);
    shield.rotation.x = -.29;
    bulb(kit, crown, 'Recessed warm central crest', colors.ridge, [0, .209, .132], [.108, .130, .038]);
  } else if (crest === 'horn') {
    const first = [0, .163, .242];
    beam(kit, crown, 'Bending horn root', colors.shade, [0, .001, .028], first, .074);
    for (const side of sides) beam(kit, crown, 'Forked beetle horn', colors.trim, first, [side * .109, .315, .337], .039);
  } else {
    const reach = crest === 'fin' ? .229 : crest === 'gem' ? .192 : .142;
    leaf(kit, crown, 'Sculpted crown plate', colors.trim,
      [[-.109, 0, .06], [-.132, reach * .64, .113], [0, reach, -.079], [.132, reach * .64, .113], [.109, 0, .06]], .052);
  }
  rig.elytra = [];
  for (const side of sides) {
    const holder = joint(rig.body, 'Protective wing case hinge', 0, .48, .38);
    const curve = [[.05, .01, -1.53 * long], [width * .61, .18, -1.27 * long],
      [width * .97, .30, -.83 * long], [width, .34, -.51 * long],
      [width * .81, .27, -.23 * long], [.10, .105, .03], [.041, .025, .10]];
    const [first, last] = side > 0 ? [-.26, 1.55] : [1.595, Math.PI + .26];
    shellPlate(kit, holder, 'Curved hardened wing case', colors.shell, curve, first, last);
    shellPlate(kit, holder, 'Sculpted shell shoulder edge', colors.ridge,
      [[width * .80, .282, -.24], [width * .71, .244, -.158], [.096, .109, .031]], first + .12, last - .12);
    carapaceMarks(kit, holder, colors, pattern, side, width);
    const wing = joint(rig.body, 'Folded flight wing', side * .14, .535, -.015);
    petalWing(kit, wing, colors, side, .69, .68);
    wing.rotation.y = side * 1.34;
    rig.elytra.push({ holder, wing, side });
  }
  insectLegs(kit, rig, colors, { spread: scarab ? 1.27 : 1 });
  return rig;
}

function blossomBee(kit, host, palette, spec) {
  const rig = createRemasterRig(host, spec, { height: .32, stride: .44, kind: 'fly' });
  const colors = paints(kit, palette);
  const abdomen = joint(rig.body, 'Honey bee abdomen', 0, .46, -.36);
  bulb(kit, abdomen, 'Tapered honey bee abdomen', colors.shell, [0, 0, -.21], [.453, .434, .91]);
  const honey = kit.paint(palette.hue.clone().lerp(new THREE.Color('#ffc780'), .31), 0, 0, 'soft');
  const stripeColors = [colors.shade, honey, colors.shade];
  for (let i = 0; i < 3; i++) {
    const z = -.57 + i * .24, width = .40 + i * .024;
    shellPlate(kit, abdomen, 'Soft contrasting abdomen band', stripeColors[i],
      [[width * .94, width * .925, z - .071], [width, width, z], [width * 1.011, width, z + .066]], 0, tau);
  }
  beam(kit, abdomen, 'Tapered paper sting', colors.shade, [0, -.006, -.85], [0, -.057, -1.18], .079, .075);
  bulb(kit, rig.body, 'Shaggy front thorax', colors.ridge, [0, .52, .04], [.338, .327, .459]);
  const face = insectFace(kit, rig, colors, { y: .56, z: .29, kind: 'bee', crest: 'tuft' });
  for (const side of sides) {
    leaf(kit, face, 'Sunlit cheek fluff', colors.under,
      [[side * .162, -.051, .157], [side * .280, -.091, .189], [side * .279, -.178, .125],
        [side * .202, -.156, .218], [side * .141, -.113, .244]], .053);
    const base = joint(rig.body, 'High-speed bee wing hinge', side * .191, .74, .013);
    const tip = joint(base, 'Compliant wing joint', side * .249, .01, -.019);
    petalWing(kit, base, colors, side, .91, .69);
    petalWing(kit, tip, colors, side, .49, .68);
    tip.position.z = -.30;
    rig.wings.push({ base, tip, side, rest: .24, amplitude: .70, frequency: 17, tipRest: -.20 });
    const basket = joint(abdomen, 'Loaded pollen basket', side * .327, -.24, .021);
    bulb(kit, basket, 'Pollen basket with honey granules', colors.trim, [0, 0, 0], [.119, .112, .145]);
    for (const [x, y, z] of [[.065, .037, .032], [.046, -.074, .014], [-.011, .085, -.022]]) {
      bulb(kit, basket, 'Pollen cluster', honey, [x * side, y, z], [.062, .051, .057]);
    }
  }
  insectLegs(kit, rig, colors, { spread: .72, hang: true, y: .435 });
  rig.sweeps.push({ joint: abdomen, axis: 'x', rest: -.095, amplitude: .13, frequency: 6.7, attack: -.52 });
  return rig;
}

function orchidMantis(kit, host, palette, spec) {
  const rig = createRemasterRig(host, spec, { stride: .37, kind: 'scuttle' });
  const colors = paints(kit, palette);
  const abdomen = joint(rig.body, 'Raised mantis abdomen', 0, .46, -.28);
  const leafShell = loft(kit, abdomen, 'Long curved abdomen', colors.shell,
    [[.008, .007, -.91, .23], [.132, .120, -.71, .136], [.286, .192, -.45, .059],
      [.251, .151, -.20], [.143, .119, .093], [.010, .008, .235]], 16);
  leafShell.castShadow = true;
  beam(kit, rig.body, 'Tall sloping prothorax', colors.shell, [0, .445, -.02], [0, 1.076, .38], .162, .184);
  beam(kit, rig.body, 'Pale articulated breast plate', colors.under, [0, .52, .083], [0, .934, .427], .103, .119);
  insectFace(kit, rig, colors, { y: 1.064, z: .35, kind: 'mantis', spread: 1.19 });
  insectLegs(kit, rig, colors, { spread: .91, pairs: 2, y: .32, z: -.126 });
  rig.raptors = [];
  for (const side of sides) {
    const shoulder = joint(rig.body, 'Mantis raptorial shoulder', side * .156, .842, .257);
    const fist = joint(shoulder, 'Folded forearm hinge', side * .066, -.227, .231);
    beam(kit, shoulder, 'Curved raptorial arm', colors.shell, [0, .032, -.043], fist.position.toArray(), .100, .111);
    beam(kit, fist, 'Hooked predatory arm', colors.ridge, [0, -.029, -.01], [side * -.051, .24, .245], .091, .069);
    beam(kit, fist, 'Curved pincer tip', colors.edge, [side * -.044, .208, .205], [side * -.10, .30, .224], .031);
    for (let i = 0; i < 3; i++) {
      beam(kit, fist, 'Small raptorial tooth', colors.trim, [-side * (.02 + .011 * i), .043 + .052 * i, .078 + .048 * i],
        [-side * (.083 + .009 * i), .065 + .053 * i, .101 + .043 * i], .020);
    }
    const edge = [[0, 0, .08], [side * .35, .078, -.09], [side * .48, .058, -.46],
      [side * .18, .029, -.67], [0, 0, -.46], [-side * .08, -.012, -.24]];
    const cape = joint(abdomen, 'Protective orchid petal hinge', side * .10, .16, -.048);
    leaf(kit, cape, 'Natural petal-like forewing', colors.trim, edge, .056);
    const lower = joint(cape, 'Lower petal movement', side * .05, -.053, -.18);
    leaf(kit, lower, 'Layered orchid petal', colors.ridge, edge.map(([x, y, z]) => [x * .75, y, z * .83]), .047);
    rig.wings.push({ base: cape, tip: lower, side, rest: -.13, amplitude: .15, frequency: 3 });
    rig.raptors.push({ shoulder, fist, side });
  }
  rig.sweeps.push({ joint: abdomen, axis: 'x', rest: .12, amplitude: .086, attack: -.21 });
  return rig;
}

export const groundModels = Object.freeze({
  armadillo, beetle, 'sun-scarab': beetle, 'blossom-bee': blossomBee, 'orchid-mantis': orchidMantis
});

export function animateGroundCreature(rig, time, phase, options = {}) {
  animateRemasterRig(rig, time, phase, options);
  const { activity = 0, celebration = 0, strikeAge = Infinity, reducedMotion = false,
    travel, scale = 1, greeting = 0 } = options;
  const speed = reducedMotion ? 0 : activity;
  const strike = !reducedMotion && strikeAge >= 0 && strikeAge < .40 ? Math.sin(strikeAge / .40 * Math.PI) : 0;
  const tick = Number.isFinite(travel) ? travel * Math.PI / (rig.stride * scale) : time * 12;
  const seconds = time * 4 + phase;
  for (const { leg, knee, foot, side, phase: step, hang } of rig.insectLegs || []) {
    const swing = Math.sin(tick + step);
    const rise = Math.max(0, Math.cos(tick + step)) * speed;
    leg.rotation.y = side * (swing * speed * .31 + strike * .22);
    leg.rotation.z = side * (hang ? .32 + (reducedMotion ? 0 : .077 * Math.sin(seconds + step)) : rise * .28);
    knee.rotation.z = side * (-rise * .22 - (hang ? .27 : 0));
    foot.rotation.x = -swing * .17 * speed;
  }
  for (const { holder, wing, side } of rig.elytra || []) {
    const lift = reducedMotion ? 0 : strike * .24 + greeting * .11 + celebration * .39;
    holder.rotation.y = -side * lift;
    holder.rotation.z = side * lift * .57;
    wing.rotation.y = side * (1.34 - lift * 2.1);
    wing.rotation.z = side * lift * Math.sin(time * 17 + phase);
    wing.visible = lift > .015;
  }
  for (const { shoulder, fist, side } of rig.raptors || []) {
    const windup = side === 1 ? .74 : .44;
    shoulder.rotation.x = -strike * windup + speed * .09 * Math.sin(tick + side * Math.PI * .5);
    const greet = reducedMotion ? 0 : greeting;
    shoulder.rotation.z = side * (.19 + strike * .22 + greet * .22);
    fist.rotation.x = .17 - strike * .82 - greet * .16;
  }
  for (const [index, band] of (rig.armor || []).entries()) {
    band.rotation.x = reducedMotion ? 0 : .035 * Math.sin(seconds + index * .54) * speed + strike * (index - 2) * .029;
  }
}
