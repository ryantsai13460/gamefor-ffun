import * as THREE from './vendor/three/three.module.min.js';
import { strikeMotion } from './companion-strikes.js?v=20261203-5';
import { animateRemasterRig, beam, createRemasterRig, joint, jointedPaw, leaf, loft } from './remaster-rig.js?v=20261207-1';

const sides = [-1, 1];
const turn = 2 * Math.PI;

function smith(kit, body, palette) {
  const { hue, shell, accent, variant } = palette;
  const light = accent?.isMaterial ? accent.color : accent;
  const titanium = variant === 'giant-titanium';
  const shade = kit.paint(hue.clone().multiplyScalar(.57), 0, titanium ? .36 : .05, 'soft');
  const trim = titanium ? kit.steel('#719caa', true) : kit.paint(light, .065, .15, 'soft');
  const glow = kit.paint(titanium ? '#a6e9ef' : light, .32, .08, 'polished');
  const ink = kit.paint(hue.clone().multiplyScalar(.23).lerp(new THREE.Color('#243540'), .45), 0, .08, 'soft');
  const draw = (host, name, shape, material, center, size, rotation) => {
    const mesh = kit.mesh(host, shape, material, ...center, ...size, rotation);
    mesh.name = name;
    mesh.castShadow = true;
    return mesh;
  };
  return {
    shell, trim, shade, glow, ink, kit,
    part: draw,
    torso: (name, rings, size = 16) => loft(kit, body, name, shell, rings, size),
    stem: (...args) => beam(kit, ...args),
    fin: (...args) => leaf(kit, ...args),
    line(host, name, material, points, thickness) {
      const key = 'giant-contour:' + JSON.stringify([points, thickness]);
      kit.geometries[key] ||= new THREE.TubeGeometry(new THREE.CatmullRomCurve3(
        points.map(point => new THREE.Vector3(...point))), (points.length - 1) * 4, thickness, 5, false);
      const edge = draw(host, name, key, material, [0, 0, 0], [1, 1, 1]);
      edge.castShadow = false;
      return edge;
    },
    eyes: (host, spread, height, z, radius, tall) => palette.eyes(host, kit, hue, spread, height, z, radius, tall)
  };
}

function face(rig, name, x, y, z, host = rig.body) {
  const head = joint(host, name, x, y, z);
  rig.head = head;
  rig.heads.push({ joint: head });
  return head;
}

function leg(rig, forge, { side, end, hipPosition, upper, lower, radius, footSize, offset, footing = 'hoof' }) {
  const { part, stem, shell, trim, shade, ink, kit } = forge;
  const hip = joint(rig.body, 'Hip', ...hipPosition);
  const knee = joint(hip, 'Knee', ...upper);
  const foot = joint(knee, 'Ankle', ...lower);
  stem(hip, 'Upper leg muscle', shell, [0, .03, 0], upper, radius);
  part(knee, 'Knee shield', 'soft', trim, [0, .018, 0], [radius * .86, radius * .77, radius * .81]);
  stem(knee, 'Lower leg muscle', shade, [0, .065, 0], lower, radius * .69);
  const [width, height, depth] = footSize;
  if (footing === 'hook') {
    stem(foot, 'Beetle tarsus', shell, [0, height, -.10], [0, height * .95, depth * .83], width);
    for (const toe of sides) {
      stem(foot, 'Hooked tarsal claw', trim, [toe * width * .23, height, depth * .38],
        [toe * width * .72, height * .38, depth * 1.27], width * .36, height * .57);
    }
  } else {
    loft(kit, foot, 'Weight-bearing foot pad', shell, [
      [.012, .006, -depth * .83, height], [width * .69, height * .58, -depth * .72, height],
      [width * .86, height * .79, -depth * .21, height], [width, height * .67, depth * .52, height * .86],
      [width * .70, height * .49, depth * .84, height * .70], [.012, .006, depth * 1.03, height * .58]
    ], 12);
    for (const toe of [-1, 0, 1]) {
      const toeX = toe * width * .53;
      const toeDepth = depth * (toe ? .71 : .83);
      stem(foot, 'Toe knuckle', footing === 'stone' ? shade : trim, [toeX, height * .82, toeDepth - .09],
        [toeX * 1.19, height * .43, toeDepth + .046], width * .31, height * .52);
      if (footing === 'stone') {
        stem(foot, 'Stone claw tip', ink, [toeX * 1.13, height * .46, toeDepth + .014],
          [toeX * 1.25, height * .21, toeDepth + .078], width * .19, height * .26);
      }
    }
  }
  const paw = jointedPaw(hip, knee, foot, { side, end, stride: rig.stride });
  rig.paws.push({ ...paw, offset });
  return paw;
}

function tail(rig, forge, height, origin, length, width, kind) {
  const base = joint(rig.body, 'Tail root', 0, height, origin);
  const hinge = joint(base, 'Tail hinge', 0, -.022, -length * .51);
  forge.stem(base, 'Tapering tail root', forge.shell, [0, 0, .06], [0, -.022, -length * .54], width);
  forge.stem(hinge, 'Tapering tail tip', forge.shell, [0, 0, .11], [0, .02, -length * .64], width * .67);
  rig.tail = base;
  rig.tailTip = hinge;
  const axis = kind === 'swim' ? 'x' : 'y';
  rig.sweeps.push({ joint: base, axis, amplitude: .17, frequency: 3.5, attack: .18 },
    { joint: hinge, axis, amplitude: .24, frequency: 3.5, offset: -1.1, attack: -.14 });
  return hinge;
}

function bront(kit, host, palette, species) {
  const rig = createRemasterRig(host, species, { height: .81, stride: .66 });
  const forge = smith(kit, rig.body, palette);
  const { torso, part, stem, fin, line, shell, shade, trim, ink } = forge;
  torso('Bront barrel torso', [[.01, .01, -.85], [.39, .33, -.63], [.51, .48, -.33], [.46, .41, .19], [.27, .32, .49], [.01, .01, .62]]);
  const neck = joint(rig.body, 'Long bront neck', 0, .09, .385);
  const spine = loft(kit, neck, 'Rising neck', shell, [[.01, .01, -.13], [.27, .31, .04], [.214, .243, .31],
    [.166, .183, .69, .032], [.145, .143, 1.04, .068], [.01, .01, 1.22, .092]], 16);
  spine.rotation.x = -1.03;
  const head = face(rig, 'Bront head', 0, .961, .635, neck);
  part(head, 'Fern brow', 'soft', shell, [0, 0, .06], [.245, .20, .29]);
  part(head, 'Blunt muzzle', 'soft', trim, [0, -.065, .239], [.183, .115, .146]);
  forge.eyes(head, .162, .045, .238, .063, .89);
  for (const side of sides) {
    stem(head, 'Protective fern brow', shade, [side * .075, .113, .283], [side * .219, .106, .252], .044, .026);
    part(head, 'Bront nostril', 'bead', ink, [side * .082, -.041, .373], [.032, .018, .010], [-.16, side * .19, side * .10]);
    line(head, 'Calm muzzle seam', shade, [[0, -.127, .363], [side * .085, -.119, .359],
      [side * .146, -.095, .330]], .008);
    const horn = joint(head, 'Branching fern antler', side * .145, .115, .018);
    stem(horn, 'Fern antler root', shade, [0, -.04, 0], [side * .18, .27, -.16], .067);
    stem(horn, 'Fern antler crown', trim, [side * .135, .18, -.10], [side * .21, .52, -.26], .051);
    stem(horn, 'Fern antler fork', trim, [side * .159, .224, -.12], [side * .37, .41, -.075], .040);
    // The leaf lobes grow directly from the antler forks and follow the head joint.
    for (let index = 0; index < 3; index++) {
      const start = side * (.16 + index * .055);
      const height = .265 + index * .077;
      const z = -.12 - index * .039;
      fin(horn, 'Fern antler leaflet', index % 2 ? shade : trim, [[start, height, z],
        [start + side * .117, height + .021, z + .031], [start + side * .174, height + .126, z + .063],
        [start + side * .073, height + .102, z + .037], [start - side * .019, height + .040, z]], .028);
    }
    for (const end of sides) leg(rig, forge, { side, end, hipPosition: [side * .32, -.13, end * .42],
      upper: [0, -.33, end * -.083], lower: [0, -.35, end * .083], radius: .148, footSize: [.151, .09, .185] });
  }
  const tailTip = tail(rig, forge, -.03, -.59, .98, .208, 'walk');
  fin(tailTip, 'Fern tail vane', shade, [[0, .086, -.05], [-.14, .11, -.29], [-.073, .27, -.47],
    [.029, .297, -.62], [.135, .16, -.40], [.095, .059, -.28]], .044);
  for (let index = 0; index < 5; index++) {
    part(rig.body, 'Rounded back scute', 'soft', trim, [0, .437 - index * .028, .23 - index * .18],
      [.102, .097 - index * .008, .120], [-.29, 0, 0]);
  }
  rig.sweeps.push({ joint: neck, axis: 'x', frequency: 2.0, amplitude: .07, attack: .22 });
  return rig;
}

function warden(kit, host, palette, species) {
  const rig = createRemasterRig(host, species, { height: .44, stride: .45 });
  const forge = smith(kit, rig.body, palette);
  const { torso, part, stem, fin, line, shell, shade, trim, glow } = forge;
  torso('Warden carapace shell', [[.01, .01, -.92], [.48, .23, -.72, .12], [.68, .43, -.38, .23],
    [.68, .42, .28, .24], [.46, .30, .71, .135], [.01, .01, .91]], 20);
  part(rig.body, 'Undershell', 'soft', shade, [0, -.033, -.012], [.56, .20, .78]);
  const crown = loft(kit, rig.body, 'Stacked cairn ridge', trim, [[.011, .012, -.61], [.24, .101, -.49, .51],
    [.32, .134, -.15, .60], [.23, .11, .33, .62], [.015, .015, .55, .44]], 8);
  crown.rotation.z = .06;
  for (const side of sides) {
    for (let index = 0; index < 4; index++) {
      const offset = index % 2;
      part(rig.body, 'Masonry shoulder scute', 'facet', index === 2 ? trim : shell, [side * (.53 + offset * .026), .31, .49 - index * .33],
        [.233, .199, .24], [.16 * index, -side * .27, side * .19]);
      part(rig.body, 'Gold shell seam', 'soft', glow, [side * (.591 - offset * .025), .22 + offset * .08, .34 - index * .32],
        [.071, .022, .158], [-.16, side * .14, side * .29]);
      const z = .50 - index * .33;
      fin(rig.body, 'Overlapping rim scute', index % 2 ? shell : shade, [[side * .56, .296, z + .134],
        [side * .733, .222, z + .056], [side * .749, .153, z - .092],
        [side * .595, .218, z - .159], [side * .541, .305, z - .034]], .035);
    }
    for (const end of sides) leg(rig, forge, { side, end, hipPosition: [side * .475, -.094, end * .54],
      upper: [side * .08, -.15, -.05], lower: [side * .05, -.198, .05], radius: .184, footSize: [.187, .10, .20],
      footing: 'stone' });
  }
  const head = face(rig, 'Warden head', 0, .139, .76);
  part(head, 'Square stone muzzle', 'soft', shell, [0, 0, .17], [.292, .238, .331]);
  part(head, 'Amber lower beak', 'soft', trim, [0, -.080, .35], [.229, .097, .181]);
  part(head, 'Central amber scute', 'facet', trim, [0, .175, .248], [.14, .078, .166], [.4, .6, 0]);
  forge.eyes(head, .181, .063, .405, .065, .83);
  for (const side of sides) {
    fin(head, 'Overhanging stone brow', trim, [[side * .097, .118, .412], [side * .183, .151, .429],
      [side * .263, .137, .398], [side * .251, .092, .411], [side * .116, .086, .449]], .029);
    line(head, 'Carved beak cleft', shade, [[0, -.117, .516], [side * .104, -.101, .493],
      [side * .155, -.092, .460]], .008);
  }
  stem(rig.body, 'Warden tail', shade, [0, -.044, -.72], [0, -.13, -1.10], .133);
  return rig;
}

function narwhal(kit, host, palette, species) {
  const rig = createRemasterRig(host, species, { height: .94, stride: .40, kind: 'swim' });
  rig.flight = true;
  const forge = smith(kit, rig.body, palette);
  const { torso, part, stem, fin, line, shell, shade, trim, glow, ink } = forge;
  torso('Narwhal deep-water torso', [[.012, .009, -1.06], [.15, .12, -.85], [.34, .31, -.49],
    [.49, .44, .017], [.431, .36, .52], [.29, .22, .78], [.008, .006, .91]], 20);
  loft(kit, rig.body, 'Narwhal pale throat', trim, [[.009, .01, -.73, -.06], [.20, .065, -.42, -.23],
    [.45, .20, .18, -.22], [.31, .111, .65, -.21], [.012, .008, .84, -.08]], 16);
  const head = face(rig, 'Narwhal brow', 0, .02, .55);
  part(head, 'Muzzle', 'soft', shell, [0, -.017, .20], [.30, .26, .239]);
  forge.eyes(head, .245, .078, .36, .073, .95);
  part(rig.body, 'Blowhole saddle', 'soft', shade, [0, .355, .491], [.109, .045, .103], [.14, 0, 0]);
  part(rig.body, 'Blowhole', 'bead', ink, [0, .397, .498], [.057, .012, .067], [.14, 0, 0]);
  const tusk = joint(head, 'Spiral tusk root', -.12, .014, .403);
  const ivory = [[.103, .103, -.08], [.097, .097, .02], [.080, .08, .28], [.062, .062, .51], [.043, .043, .74], [.008, .008, 1.05]];
  loft(kit, tusk, 'Tapered ivory tusk', trim, ivory, 14);
  const key = 'giant-narwhal-tusk-spiral';
  if (!kit.geometries[key]) {
    const points = Array.from({ length: 43 }, (_, index) => {
      const progress = index / 42;
      const radius = .101 * (1 - progress) + .006;
      return new THREE.Vector3(Math.cos(progress * turn * 3.5) * radius, Math.sin(progress * turn * 3.5) * radius, progress);
    });
    kit.geometries[key] = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 42, .011, 5, false);
  }
  part(tusk, 'Raised tusk spiral', key, glow, [0, 0, 0], [1, 1, 1]);
  tusk.rotation.x = -.15;
  const fluke = tail(rig, forge, -.01, -.86, .76, .22, 'swim');
  for (const side of sides) {
    line(head, 'Friendly narwhal mouth', ink, [[side * .023, -.114, .414], [side * .108, -.111, .418],
      [side * .179, -.087, .393], [side * .203, -.064, .363]], .008);
    const paddle = joint(rig.body, 'Pectoral fin shoulder', side * .34, -.15, .25);
    fin(paddle, 'Curved flipper', shade, [[0, 0, .17], [side * .48, -.03, .02], [side * .63, -.14, -.37],
      [side * .18, -.07, -.30], [0, 0, -.12]], .068);
    fin(paddle, 'Pale flipper web', trim, [[side * .05, .022, .077], [side * .36, .027, -.008],
      [side * .54, -.086, -.276], [side * .273, -.033, -.229]], .014);
    rig.wings.push({ base: paddle, side, rest: -.12, amplitude: .20, frequency: 3.8 });
    fin(fluke, 'Broad whale fluke', trim, [[0, .02, -.19], [side * .36, .05, -.17], [side * .59, -.02, -.43],
      [side * .37, -.005, -.55], [0, -.02, -.45]], .073);
    line(fluke, 'Fluke leading ridge', shade, [[side * .02, .057, -.22], [side * .213, .055, -.196],
      [side * .362, .060, -.217], [side * .509, .015, -.357]], .017);
    for (let index = 0; index < 3; index++) {
      const bell = joint(rig.body, 'Tide bell gill', side * (.301 + index * .047), -.17 + index * .023, .56 - .155 * index);
      stem(bell, 'Bell stalk', shade, [0, 0, 0], [side * .061, -.13, -.035], .031);
      part(bell, 'Pearl bell', 'soft', glow, [side * .06, -.138, -.034], [.061, .053, .059]);
      rig.feelers.push({ joint: bell, axis: 'z', rest: side * .12, amplitude: .18, offset: index * .72, attack: -side * .14 });
    }
  }
  return rig;
}

function beetle(kit, host, palette, species) {
  const rig = createRemasterRig(host, species, { height: .43, stride: .51 });
  const forge = smith(kit, rig.body, palette);
  const { torso, part, stem, fin, line, shell, shade, trim, glow, ink } = forge;
  torso('Beetle abdomen', [[.01, .01, -.93], [.38, .27, -.69], [.63, .33, -.35], [.52, .30, .20], [.24, .19, .52], [.01, .01, .66]]);
  const hub = joint(rig.body, 'Flywheel axle', 0, .345, -.205);
  part(hub, 'Spinning flywheel rim', 'ring', trim, [0, 0, 0], [.29, .29, .48], [Math.PI / 2, 0, 0]);
  for (let index = 0; index < 6; index++) {
    const angle = turn * index / 6;
    stem(hub, 'Flywheel spoke', glow, [0, 0, 0], [Math.sin(angle) * .28, 0, Math.cos(angle) * .28], .034);
  }
  part(hub, 'Axle cap', 'soft', glow, [0, .016, 0], [.08, .043, .08]);
  rig.flywheel = hub;
  const head = face(rig, 'Beetle head', 0, .06, .51);
  part(head, 'Beetle pronotum', 'soft', shell, [0, .025, .15], [.324, .235, .34]);
  forge.eyes(head, .206, .052, .413, .079);
  for (const side of sides) {
    const fore = joint(head, 'Hinged beetle mandible', side * .15, -.05, .37);
    stem(fore, 'Curved beetle mandible', trim, [0, 0, 0], [side * .085, -.032, .31], .078);
    stem(fore, 'Mandible tip', shade, [side * .071, -.031, .22], [side * -.006, -.042, .43], .049);
    fin(fore, 'Inner mandible blade', ink, [[side * -.038, .018, .064], [side * .039, .021, .178],
      [side * -.024, -.008, .324], [side * -.071, -.012, .218]], .021);
    const antenna = joint(head, 'Elbowed beetle antenna', side * .201, .146, .238);
    stem(antenna, 'Antenna stalk', shade, [0, 0, 0], [side * .19, .28, .11], .038);
    part(antenna, 'Antenna club', 'facet', glow, [side * .173, .255, .11], [.056, .091, .056], [.2, 0, -side * .35]);
    rig.feelers.push({ joint: fore, rest: side * .12, amplitude: .08, attack: -side * .58 },
      { joint: antenna, axis: 'z', amplitude: .23, offset: side, attack: -side * .27 });
    const plate = joint(rig.body, 'Hinged wing cover', side * .16, .36, .18);
    fin(plate, 'Arched elytron', shell, [[0, .02, .17], [side * .27, -.04, .02], [side * .48, -.26, -.35],
      [side * .29, -.19, -.86], [side * .035, -.038, -.99], [side * -.063, .06, -.48]], .165);
    part(plate, 'Wing cover hinge', 'soft', shade, [side * .045, -.014, .080], [.115, .094, .129]);
    stem(plate, 'Elytron brass fillet', trim, [side * .21, .07, -.03], [side * .32, -.04, -.74], .048);
    line(plate, 'Inset wing cover seam', shade, [[side * .086, .097, -.118], [side * .137, .090, -.336],
      [side * .151, .036, -.629], [side * .111, -.007, -.797]], .015);
    for (let index = 0; index < 3; index++) {
      part(plate, 'Small elytron rivet', 'bead', trim, [side * (.100 + index * .037), .077 - index * .019, -.26 - index * .19],
        [.018, .018, .026], [0, side * .22, 0]);
    }
    rig.wings.push({ base: plate, side, rest: .30, amplitude: .12, frequency: 3.3 });
    for (let index = 0; index < 3; index++) leg(rig, forge, { side, end: index === 0 ? 1 : -1,
      hipPosition: [side * .44, -.02, .36 - index * .40], upper: [side * .15, -.10, .115 - .11 * index],
      lower: [side * .12, -.31, -.115 + .11 * index], radius: .103, footSize: [.089, .066, .130],
      offset: ((side + 1) / 2 + index) % 2 * .5, footing: 'hook' });
  }
  return rig;
}

function parasol(kit, host, palette, species) {
  const rig = createRemasterRig(host, species, { height: 1.27, kind: 'hover', stride: .37 });
  rig.flight = true;
  const forge = smith(kit, rig.body, palette);
  const { part, stem, fin, line, shell, shade, trim, glow, ink } = forge;
  const cap = joint(rig.body, 'Pulsing parasol bell');
  const key = 'giant-parasol-bell';
  kit.geometries[key] ||= new THREE.LatheGeometry([[.01, .49], [.25, .473], [.45, .39], [.646, .254],
    [.75, .083], [.718, -.025], [.584, -.076], [.429, -.080], [.27, -.062], [.01, -.092]]
    .reverse().map(([radius, y]) => new THREE.Vector2(radius, y)), 24);
  part(cap, 'Glacier bell mantle', key, shell, [0, 0, 0], [1, 1, 1]);
  part(cap, 'Glacier bell rim', 'ring', trim, [0, .012, 0], [.718, .718, .62], [Math.PI / 2, 0, 0]);
  part(cap, 'Glowing bell center', 'soft', glow, [0, -.078, .04], [.455, .069, .43]);
  rig.mantle = cap;
  const head = face(rig, 'Parasol face', 0, -.19, .278);
  part(head, 'Parasol veil', 'soft', shade, [0, .008, .065], [.323, .203, .202]);
  forge.eyes(head, .171, .065, .245, .088, 1.0);
  line(head, 'Parasol small smile', ink, [[-.055, -.052, .250], [0, -.069, .269], [.055, -.052, .250]], .010);
  for (let index = 0; index < 6; index++) {
    const angle = turn * index / 6 + .41;
    const length = .35 + (index % 3) * .065;
    const centerline = joint(cap, 'Mantle rib origin');
    centerline.rotation.y = angle;
    line(centerline, 'Frosted mantle rib', trim, [[0, .444, .243], [.029, .393, .448], [.031, .252, .637],
      [0, .114, .745], [-.022, .027, .736]], .014);
    fin(centerline, 'Curving bell frill', trim, [[-.112, .040, .688], [.109, .045, .698],
      [.106, -.041, .776], [-.023, -.080, .800], [-.130, -.040, .750]], .025);
    const feeler = joint(rig.body, 'Lantern tendril root', Math.sin(angle) * .49, -.045, Math.cos(angle) * .49);
    feeler.rotation.y = angle;
    const droplet = joint(feeler, 'Lantern tendril joint', 0, -length, .07);
    stem(feeler, 'Curled upper tendril', shell, [0, .015, 0], [0, -length, .105], .065);
    stem(droplet, 'Curled tip tendril', trim, [0, .058, .015], [0, -.33, .14], .046);
    part(droplet, 'Glacier lantern', 'gem', glow, [0, -.326, .139], [.085, .12, .071], [.2, angle, 0]);
    part(cap, 'Frost petal', 'facet', trim, [Math.sin(angle) * .50, .275, Math.cos(angle) * .50], [.055, .094, .07],
      [.48, angle, 0]);
    rig.feelers.push({ joint: feeler, axis: 'x', rest: -.10, amplitude: .23, offset: angle, attack: .56 },
      { joint: droplet, axis: 'x', rest: .12, amplitude: .30, offset: angle - 1.1, attack: -.44 });
  }
  return rig;
}

function kite(kit, host, palette, species) {
  const rig = createRemasterRig(host, species, { height: 1.14, kind: 'glide', stride: .57 });
  rig.flight = true;
  rig.broadWings = true;
  const forge = smith(kit, rig.body, palette);
  const { part, torso, stem, fin, line, shell, shade, trim, glow, ink } = forge;
  torso('Kite flight keel torso', [[.01, .01, -.94], [.14, .075, -.72], [.37, .157, -.35], [.44, .20, .16],
    [.29, .18, .60], [.01, .01, .84]]);
  const head = face(rig, 'Kite muzzle', 0, .004, .53);
  part(head, 'Kite forehead crown', 'soft', shell, [0, .034, .14], [.325, .196, .298]);
  stem(head, 'Kite pointed beak', trim, [0, -.044, .25], [0, -.10, .57], .138, .090);
  forge.eyes(head, .22, .085, .357, .073);
  const fork = joint(rig.body, 'Kite forked tail', 0, .012, -.705);
  rig.tail = fork;
  for (const side of sides) {
    fin(head, 'Kite swept brow', trim, [[side * .100, .155, .339], [side * .189, .172, .367],
      [side * .259, .135, .333], [side * .248, .102, .370], [side * .151, .127, .392]], .023);
    line(head, 'Kite beak line', ink, [[side * .084, -.062, .315], [side * .067, -.068, .409],
      [side * .032, -.096, .510]], .008);
    const wing = joint(rig.body, 'Kite wing shoulder', side * .285, -.015, .20);
    fin(wing, 'Long wing sail', shell, [[0, 0, .32], [side * .59, .035, .27], [side * .95, 0, .036],
      [side * .78, -.065, -.437], [side * .46, -.084, -.65], [0, 0, -.72]], .102);
    const tip = joint(wing, 'Kite folding wing tip', side * .78, -.01, -.014);
    fin(tip, 'Tapered outer wing', trim, [[side * -.15, 0, .23], [side * .25, .012, .16], [side * .77, .027, -.23],
      [side * .21, -.037, -.48], [0, -.05, -.42]], .061);
    stem(wing, 'Wing leading edge quill', glow, [0, 0, .29], [side * .77, .018, .20], .044);
    stem(tip, 'Outer wing leading edge', shade, [side * -.12, .01, .224], [side * .70, .03, -.18], .048);
    for (let feather = 0; feather < 4; feather++) {
      const x = .10 + feather * .126;
      const z = -.11 - feather * .047;
      fin(tip, 'Overlapping primary vane', feather % 2 ? trim : shell, [[side * (x - .07), .025, z + .06],
        [side * (x + .054), .043, z + .035], [side * (x + .154), .003, z - .244 + feather * .055],
        [side * (x + .077), -.023, z - .345 + feather * .065], [side * x, -.027, z - .178]], .031);
    }
    for (let feather = 0; feather < 3; feather++) {
      const x = .19 + feather * .141;
      const z = -.29 + feather * .036;
      fin(wing, 'Short shoulder covert', shade, [[side * (x - .054), .073, z + .10], [side * (x + .074), .080, z + .059],
        [side * (x + .138), .038, z - .106], [side * (x + .105), .017, z - .213],
        [side * (x + .024), .030, z - .132]], .022);
    }
    rig.wings.push({ base: wing, tip, side, rest: .115, tipRest: -.145, amplitude: .41, frequency: 3.2 });
    fin(fork, 'Tail fork steering vane', shade, [[0, .03, .12], [side * .26, -.017, -.22], [side * .46, .011, -.91],
      [side * .13, 0, -.70], [0, -.009, -.33]], .055);
    stem(fork, 'Tail fork support', trim, [0, .022, .12], [side * .43, .028, -.87], .052);
  }
  rig.sweeps.push({ joint: fork, axis: 'y', amplitude: .19, frequency: 2.4, attack: .25 });
  return rig;
}

export const giantModels = Object.freeze({
  'skybridge-bront': bront, 'cairnback-warden': warden, 'deepbell-narwhal': narwhal, 'parkspoke-beetle': beetle,
  'glacier-parasol': parasol, 'horizon-kite': kite
});

export function animateGiantCreature(rig, time, phase = 0, motion = {}) {
  const animationTime = time * (rig.heavy ? .72 : 1);
  animateRemasterRig(rig, animationTime, phase, motion);
  const strike = motion.reducedMotion ? 0 : strikeMotion(motion.strikeAge, .53);
  if (rig.flywheel) rig.flywheel.rotation.y = motion.reducedMotion ? 0 : animationTime * 2.4 + strike * 1.2;
  if (rig.mantle) {
    const billow = motion.reducedMotion ? 0 : Math.cos(animationTime * 2.1 + phase) * .052 - strike * .14;
    rig.mantle.scale.set(1 + billow, 1 - billow * .78, 1 + billow);
    rig.body.position.y += billow * .43;
  }
  if (rig.id === 'horizon-kite') rig.body.rotation.x += strike * .32;
  if (rig.id === 'cairnback-warden') {
    rig.head.position.z = .76 + strike * .18;
    rig.body.position.y -= strike * .038;
  }
}
