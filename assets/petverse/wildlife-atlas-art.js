import * as THREE from './vendor/three/three.module.min.js';
import { beam, createRemasterRig, eye, gaitForSpecies, joint, jointedPaw, leaf, loft } from './remaster-rig.js?v=20261203-5';

const sides = [-1, 1];

function colors(kit, { hue, shell, accent, variant }) {
  return {
    shell,
    trim: accent?.isMaterial ? accent : kit.paint(accent, .05, .07, 'soft'),
    belly: kit.paint(hue.clone().lerp(new THREE.Color('#fff0d0'), .70), 0, 0, 'soft'),
    shade: kit.paint(hue.clone().multiplyScalar(.57), 0, 0, 'soft'),
    nose: kit.paint('#382a32', 0, .09, 'polished'),
    eye: variant === 'titanium' || variant === 'giant-titanium' ? '#73dad0' : '#94704d'
  };
}

function fittedPaw(kit, rig, pigments, side, end, animal) {
  const pika = animal === 'pika';
  const hind = end < 0;
  const x = side * (hind ? .230 : .210);
  const z = end * (hind ? .272 : .253);
  const high = pika ? .40 : .32;
  const hip = joint(rig.body, hind ? 'Haunch' : 'Shoulder', x, high, z);
  const knee = joint(hip, 'Bending knee', 0, -.15, hind ? -.057 : .028);
  const foot = joint(knee, 'Fur-lined paw', 0, -.16, hind ? .080 : -.020);
  beam(kit, hip, 'Tapered upper limb', pigments.shell, [0, .047, 0], [0, -.19, knee.position.z],
    hind && pika ? .117 : .073, .089);
  beam(kit, knee, 'Fur over ankle', pigments.shade, [0, .037, 0], [0, -.168, foot.position.z], .057, .058);
  loft(kit, foot, 'Splayed toe pads', pigments.trim, [
    [.007, .007, -.066], [.063, .040, -.022], [.069, .039, .092], [.004, .004, .137]
  ], 8);
  rig.paws.push(jointedPaw(hip, knee, foot, { side, end, stride: pika ? .38 : .34 }));
}

function pika(kit, anatomy, palette, spec) {
  const pigments = colors(kit, palette);
  const rig = createRemasterRig(anatomy, spec, { stride: .39, kind: 'hop' });
  rig.gait = gaitForSpecies({ shape: 'hare' });
  loft(kit, rig.body, 'Pika shoulder and saddle', pigments.shell, [
    [.005, .007, -.584, .467], [.154, .186, -.482, .469], [.296, .346, -.249, .481],
    [.315, .347, .014, .501], [.259, .279, .206, .511], [.152, .213, .370, .544], [.005, .008, .427, .581]
  ], 14);
  loft(kit, rig.body, 'Soft cream chest', pigments.belly, [
    [.008, .012, -.27, .261], [.166, .134, -.166, .218], [.206, .158, .071, .27],
    [.142, .170, .262, .393], [.005, .006, .367, .541]
  ]);
  const head = joint(rig.body, 'Articulated pika head', 0, .730, .248);
  rig.heads.push({ joint: head, yaw: -.018 });
  loft(kit, head, 'Pika head profile', pigments.shell, [
    [.008, .009, -.203, .013], [.188, .190, -.157, .018], [.250, .224, .025, .029],
    [.197, .175, .177, .006], [.120, .095, .254, -.039], [.005, .005, .317, -.062]
  ], 14);
  loft(kit, head, 'Round cream muzzle', pigments.belly, [
    [.014, .006, .116, -.107], [.141, .038, .152, -.099], [.166, .073, .232, -.090],
    [.104, .057, .287, -.074], [.003, .003, .324, -.059]
  ], 10);
  kit.mesh(head, 'bead', pigments.nose, 0, -.046, .316, .053, .039, .039).name = 'Pika nose';
  for (const side of sides) {
    eye(kit, rig, head, { x: side * .150, y: .064, z: .211, radius: .069, yaw: side * .25, iris: pigments.eye });
    const base = joint(head, 'Rounded swiveling pika ear', side * .184, .165, -.103);
    base.rotation.z = side * -.40;
    const outline = [[-.07, .002, .011], [-.105, .154, .034], [-.055, .227, .049],
      [.042, .231, .042], [.105, .144, .011], [.074, .022, -.005]];
    leaf(kit, base, 'Soft rounded outer ear', pigments.shell, outline, .045);
    leaf(kit, base, 'Warm pink ear lining', pigments.trim,
      outline.map(([x, y, z]) => [x * .69, y * .71 + .038, z + .028]), .024);
    rig.feelers.push({ joint: base, axis: 'y', amplitude: .13, frequency: 1.63, offset: side });
    fittedPaw(kit, rig, pigments, side, 1, 'pika');
    fittedPaw(kit, rig, pigments, side, -1, 'pika');
  }
  const tail = joint(rig.body, 'Short puff tail', 0, .410, -.49);
  kit.mesh(tail, 'soft', pigments.belly, 0, .035, -.073, .106, .102, .124);
  rig.sweeps.push({ joint: tail, axis: 'y', amplitude: .24, frequency: 4.4 });
  return rig;
}

function glider(kit, anatomy, palette, spec) {
  const pigments = colors(kit, palette);
  const rig = createRemasterRig(anatomy, spec, { height: .26, stride: .35, kind: 'glide' });
  loft(kit, rig.body, 'Glider torso', pigments.shell, [
    [.005, .006, -.544, .366], [.147, .167, -.455, .372], [.270, .236, -.241, .392],
    [.263, .247, -.007, .426], [.193, .210, .252, .461], [.084, .117, .399, .495], [.006, .007, .424, .5]
  ], 14);
  loft(kit, rig.body, 'Light glider bib', pigments.belly, [
    [.007, .006, -.327, .278], [.153, .077, -.222, .247], [.207, .059, .016, .219],
    [.147, .099, .260, .326], [.008, .008, .363, .409]
  ], 10);
  const head = joint(rig.body, 'Glider head and muzzle', 0, .628, .281);
  rig.heads.push({ joint: head, yaw: .014 });
  loft(kit, head, 'Soft glider head', pigments.shell, [
    [.003, .004, -.246], [.151, .146, -.198], [.222, .178, -.02], [.203, .143, .123],
    [.104, .086, .226, -.018], [.008, .008, .281, -.049]
  ], 14);
  loft(kit, head, 'Light muzzle patch', pigments.belly, [
    [.007, .008, .092, -.055], [.141, .079, .172, -.070], [.114, .054, .242, -.074], [.009, .007, .282, -.047]
  ], 9);
  kit.mesh(head, 'bead', pigments.nose, 0, -.042, .280, .052, .034, .035).name = 'Glider nose';
  for (const side of sides) {
    eye(kit, rig, head, { x: side * .126, y: .051, z: .190, radius: .071, yaw: side * .23, iris: pigments.eye });
    const base = joint(head, 'Rounded glider ear', side * .173, .121, -.126);
    const outline = [[0, 0, .013], [-.09, .109, .052], [-.018, .244, .038], [.106, .167, .026], [.087, .047, .003]];
    base.rotation.z = side * -.53;
    leaf(kit, base, 'Curled glider outer ear', pigments.shell, outline, .035);
    leaf(kit, base, 'Glider ear lining', pigments.trim,
      outline.map(([x, y, z]) => [x * .63, y * .64 + .034, z + .030]), .020);
    const wing = joint(rig.body, 'Stretching glider membrane', side * .155, .407, -.068);
    const wingShape = [[side * .004, .024, .354], [side * .25, .009, .324], [side * .463, -.036, .209],
      [side * .344, -.089, -.245], [side * .175, -.071, -.398], [side * .010, -.019, -.402]];
    leaf(kit, wing, 'Sail of the glider wing', pigments.trim, wingShape, .055);
    leaf(kit, wing, 'Cream underside of glider membrane', pigments.belly,
      wingShape.map(([x, y, z]) => [x * .92, y - .033, z * .88]), .027);
    beam(kit, wing, 'Leading glider wing strut', pigments.shell, [side * .01, .035, .339],
      [side * .439, -.033, .218], .055, .040);
    rig.wings.push({ base: wing, side, rest: -.074, amplitude: .19, frequency: 4.1 });
    fittedPaw(kit, rig, pigments, side, 1, 'glider');
    fittedPaw(kit, rig, pigments, side, -1, 'glider');
  }
  const tail = joint(rig.body, 'Leaf-shaped glider rudder', 0, .365, -.489);
  loft(kit, tail, 'Tapered glider tail', pigments.shell, [
    [.004, .004, -.818, .17], [.100, .046, -.706, .155], [.157, .070, -.536, .116],
    [.171, .088, -.371, .074], [.137, .087, -.193, .047], [.044, .052, -.051, .01], [.005, .005, .016]
  ], 12);
  leaf(kit, tail, 'Bright tail-tip stripe', pigments.trim,
    [[-.077, .154, -.44], [-.091, .203, -.645], [0, .212, -.779], [.090, .198, -.625], [.101, .145, -.459]], .036);
  rig.sweeps.push({ joint: tail, axis: 'y', amplitude: .27, frequency: 3.1 });
  return rig;
}

export const wildlifeAtlasAnatomies = Object.freeze({ 'ridge-pika': pika, 'fern-glider': glider });

const ornamentLayouts = {
  petal: [
    ['gem', -.20, -.06, -.06, .74, 1.04, 1.17, .76],
    ['gem', .19, -.05, -.14, .77, 1.04, 1.28, -.74],
    ['bead', 0, .04, .02, .59, .63, .74, .04]
  ],
  weave: [
    ['bead', -.14, -.05, .10, .43, .48, 1.58, 1.13],
    ['bead', .14, -.03, .08, .45, .49, 1.56, -1.13],
    ['bead', 0, .02, -.21, .38, .54, 1.53, 1.16]
  ],
  plume: [
    ['gem', -.14, .02, .06, .50, .75, 1.82, .49],
    ['gem', .12, -.04, -.12, .53, .69, 1.58, -.45],
    ['gem', -.03, -.065, -.29, .42, .51, 1.40, -.16]
  ],
  comet: [
    ['gem', 0, .051, -.11, .77, .99, 1.04, .46],
    ['gem', .10, -.03, -.36, .34, .46, 1.07, -.20],
    ['bead', -.17, -.02, .13, .34, .38, .38, 0]
  ],
  pearl: [
    ['bead', 0, .035, -.10, .70, .77, .72, 0],
    ['bead', -.19, .008, -.225, .41, .45, .44, 0],
    ['bead', .21, -.005, -.205, .48, .56, .51, 0]
  ],
  mosaic: [
    ['facet', -.17, -.045, -.07, .71, .34, .96, .41],
    ['facet', .17, -.045, .03, .69, .47, .81, -.28],
    ['gem', 0, .015, -.28, .59, .54, .73, .61]
  ],
  rune: [
    ['gem', 0, .028, -.10, .47, .70, 1.13, .01],
    ['bead', -.17, -.037, -.26, .39, .33, .90, 1.09],
    ['bead', .16, -.041, -.25, .37, .38, .89, -1.09]
  ],
  ripple: [
    ['bead', -.16, -.049, .13, .48, .26, 1.32, .36],
    ['bead', .16, -.050, -.07, .48, .27, 1.42, -.35],
    ['gem', 0, .006, -.28, .48, .30, .93, .30]
  ]
};

// Stay on the animated torso. A chest, shell, or carapace mesh is wider than
// eye, tooth and trim meshes, and remains in place when the creature turns.
function torsoSurface(body) {
  let surface = null;
  let volume = 0;
  const box = new THREE.Box3();
  const size = new THREE.Vector3();
  body.updateWorldMatrix(true, true);
  const inverse = body.matrixWorld.clone().invert();
  const relative = new THREE.Matrix4();
  body.traverse(child => {
    if (!child.isMesh) return;
    if (!child.geometry.boundingBox) child.geometry.computeBoundingBox();
    relative.multiplyMatrices(inverse, child.matrixWorld);
    box.copy(child.geometry.boundingBox).applyMatrix4(relative);
    box.getSize(size);
    const measured = size.x * size.y * size.z / (1 + Math.abs(box.min.z + box.max.z));
    if (measured <= volume) return;
    volume = measured;
    surface = box.clone();
  });
  return surface;
}

export function addWildlifeAtlasOrnaments(kit, spec, body, variant) {
  const mark = spec.appearance?.mark;
  const layout = ornamentLayouts[mark];
  if (!layout || !body) return;
  const surface = torsoSurface(body);
  if (!surface) return;
  const center = surface.getCenter(new THREE.Vector3());
  const dimensions = surface.getSize(new THREE.Vector3());
  const unit = THREE.MathUtils.clamp(dimensions.x * .14, .040, .11);
  const bright = kit.paint(spec.accent, .13, .12, 'polished');
  const plated = variant === 'titanium' || variant === 'giant-titanium';
  const trim = plated ? kit.steel('#89a9c0', true) : kit.paint(spec.color, .07, .19, 'polished');
  for (const [index, [shape, x, y, z, width, height, depth, yaw]] of layout.entries()) {
    const piece = kit.mesh(body, shape, index % 2 ? trim : bright, center.x + dimensions.x * x,
      surface.max.y + y * dimensions.y - Math.abs(x) * dimensions.y * .14,
      center.z + dimensions.z * z, unit * width, unit * height, unit * depth, [.08, yaw, -.12]);
    piece.name = 'Wildlife Atlas ' + mark;
  }
}
