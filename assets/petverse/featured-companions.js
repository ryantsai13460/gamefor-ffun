import * as THREE from './vendor/three/three.module.min.js';

const sides = [-1, 1];
const turn = Math.PI * 2;
const clamp = THREE.MathUtils.clamp;

function loftGeometry(rings, columns = 20) {
  const vertices = [];
  const indices = [];
  for (const [z, y, width, height] of rings) {
    for (let edge = 0; edge < columns; edge++) {
      const angle = edge / columns * turn;
      vertices.push(Math.cos(angle) * width, y + Math.sin(angle) * height, z);
    }
  }
  for (let row = 0; row < rings.length - 1; row++) {
    for (let col = 0; col < columns; col++) {
      const first = row * columns + col;
      const next = row * columns + (col + 1) % columns;
      indices.push(first, next, first + columns, next, next + columns, first + columns);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function spanGeometry(outline) {
  const shape = new THREE.Shape();
  for (const [index, [x, z]] of outline.entries()) {
    if (index) shape.lineTo(x, z);
    else shape.moveTo(x, z);
  }
  shape.closePath();
  return new THREE.ExtrudeGeometry(shape, {
    depth: .028, bevelSize: .027, bevelThickness: .025, bevelSegments: 2, steps: 1
  }).rotateX(Math.PI / 2);
}

function addSweep(kit, parent, name, points, radii, material, sides = 8) {
  const geometry = kit.geometries[name] ||= (() => {
    const spine = new THREE.CatmullRomCurve3(points.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
    const steps = 14;
    const bases = spine.computeFrenetFrames(steps, false);
    const point = new THREE.Vector3();
    const positions = [];
    const indices = [];
    for (let row = 0; row <= steps; row++) {
      const t = row / steps;
      const segment = t * (radii.length - 1);
      const at = Math.min(radii.length - 2, Math.floor(segment));
      const radius = THREE.MathUtils.lerp(radii[at], radii[at + 1], segment - at);
      const center = spine.getPointAt(t);
      for (let col = 0; col < sides; col++) {
        const azimuth = col / sides * turn;
        point.copy(center).addScaledVector(bases.normals[row], Math.cos(azimuth) * radius)
          .addScaledVector(bases.binormals[row], Math.sin(azimuth) * radius);
        positions.push(point.x, point.y, point.z);
        if (row === steps) continue;
        const first = row * sides + col;
        const next = row * sides + (col + 1) % sides;
        indices.push(first, next, first + sides, next, next + sides, first + sides);
      }
    }
    const shape = new THREE.BufferGeometry();
    shape.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    shape.setIndex(indices);
    shape.computeVertexNormals();
    return shape;
  })();
  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function form(kit, host, name, rings, material, scale = [1, 1, 1]) {
  kit.geometries[name] ||= loftGeometry(rings);
  const mesh = kit.mesh(host, name, material, 0, 0, 0, ...scale);
  mesh.castShadow = true;
  return mesh;
}

function hinge(parent, x, y, z) {
  const joint = new THREE.Group();
  joint.position.set(x, y, z);
  parent.add(joint);
  return joint;
}

function meshOf(kit, host) {
  return (shape, color, x, y, z, width, height, depth, angles) =>
    kit.mesh(host, shape, color, x, y, z, width, height, depth, angles);
}

function headEyes(kit, palette, head, height, front, spread, size, squint = .98) {
  return palette.eyes(head, kit, palette.hue, spread, height, front, size, squint);
}

function mammal(kit, anatomy, palette, fox) {
  const { shell, accent, hue, face } = palette;
  const body = hinge(anatomy, 0, 0, 0);
  const head = hinge(body, 0, fox ? .83 : .81, .29);
  const tail = hinge(body, 0, .49, -.61);
  const coatShade = kit.paint(hue.clone().multiplyScalar(fox ? .65 : .59), 0, .02, 'soft');
  const cream = kit.paint(accent?.isMaterial ? '#ffe8b9' : accent, 0, .02, 'soft');
  const throat = kit.paint('#fff3ce', 0, .02, 'soft');
  const nose = kit.paint(face, .018, .15, 'polished');
  const warm = kit.paint('#d98d7b', 0, .02, 'soft');
  const joints = [];
  const ears = [];
  const size = fox ? 1.06 : 1;
  const id = fox ? 'bramble' : 'twig';
  const build = meshOf(kit, body);
  const facial = meshOf(kit, head);

  form(kit, body, id + '-torso', [
    [-.77, .53, .01, .01], [-.68, .54, .22, .24], [-.51, .55, .35, .36],
    [-.28, .56, .35, .37], [-.06, .58, .31, .34], [.20, .65, .30, .36],
    [.40, .65, .23, .29], [.50, .66, .035, .045]
  ], shell, [size, 1, size]);
  form(kit, head, id + '-head', [
    [-.40, .09, .02, .04], [-.31, .10, .22, .22], [-.14, .122, .38, .35],
    [.10, .095, .365, .32], [.25, .015, .30, .27], [.40, -.050, .23, .16],
    [.53, -.060, .165, .092], [.59, -.060, .025, .034]
  ], shell, [fox ? .93 : 1, 1, fox ? 1.13 : 1]);
  facial('soft', cream, 0, -.127, fox ? .439 : .374, .261, .12, fox ? .266 : .225, [.08, 0, 0]);
  facial('soft', nose, 0, -.045, fox ? .659 : .582, .090, .049, .050);
  build('soft', throat, 0, .506, .361, .237, .29, .16, [.31, 0, 0]);
  headEyes(kit, palette, head, .132, fox ? .348 : .311, .226, fox ? .076 : .084, 1.11);
  for (const side of sides) {
    facial('soft', coatShade, side * .252, .254, .208, .119, .037, .062, [-.18, 0, side * -.19]);
    facial('bead', warm, side * .278, -.048, .365, .084, .027, .029);
    facial('bead', nose, side * .076, -.158, .550, .074, .016, .024, [0, side * -.14, side * .25]);
    for (const [index, delta] of [.00, .05, .10].entries()) {
      facial('bead', coatShade, side * (.105 + delta), -.086 - index * .010, .551 - index * .027, .010, .010, .014);
    }

    const ear = hinge(head, side * .307, fox ? .302 : .222, -.109);
    ears.push(ear);
    const frame = hinge(ear, 0, 0, 0);
    frame.rotation.z = side * (fox ? -.37 : .40);
    const outline = fox ? [[0, 0, 0], [.018, .22, -.014], [.045, .41, -.039], [.04, .57, -.068]]
      : [[0, .135, -.02], [0, -.023, .039], [0, -.231, .126], [-.04, -.395, .191]];
    addSweep(kit, frame, id + '-ear', outline, fox ? [.139, .119, .069, .004] : [.122, .161, .136, .018], coatShade, 12);
    meshOf(kit, frame)('soft', warm, 0, fox ? .230 : -.138, fox ? .078 : .160, fox ? .085 : .103,
      fox ? .206 : .195, .044, fox ? [-.095, 0, -.06] : [-.40, 0, .07]);

    for (const front of [true, false]) {
      const paw = hinge(body, side * .249 * size, front ? .51 : .43, front ? .284 : -.469);
      const part = meshOf(kit, paw);
      const reach = front ? .385 : .308;
      const shag = front ? shell : coatShade;
      part('soft', shag, 0, -reach * .53, .011, front ? .117 : .151, reach * .58, .143, [front ? -.108 : .40, 0, 0]);
      part('soft', cream, 0, -reach, .043, .112, .101, .151);
      for (const offset of [-1, 0, 1]) part('bead', throat, offset * .049, -reach - .030,
        offset ? .146 : .158, .024, .021, .038, [.31, 0, 0]);
      joints.push({ joint: paw, axis: 'x', phase: front === (side > 0) ? 0 : Math.PI });
    }

    if (fox) {
      for (const index of [0, 1, 2]) {
        const lock = build('soft', index % 2 ? coatShade : cream, side * (.302 + index * .016), .682 + index * .058, .115 - index * .142,
          .101, .167, .079, [.36, side * -.19, side * .67]);
        lock.name = 'Shoulder ruff';
      }
    }
  }
  addSweep(kit, tail, id + '-tail', [[0, 0, 0], [0, .11, -.19], [0, fox ? .25 : .22, fox ? -.50 : -.33],
    [0, fox ? .30 : .35, fox ? -.79 : -.40], [.025, fox ? .38 : .43, fox ? -.99 : -.45]],
  fox ? [.099, .189, .202, .134, .007] : [.100, .110, .098, .062, .005], shell, 12);
  const tailTip = meshOf(kit, tail);
  tailTip('soft', cream, .026, fox ? .336 : .369, fox ? -.782 : -.374, fox ? .127 : .072, fox ? .11 : .076, fox ? .194 : .105, [.21, 0, 0]);
  return { body, head, tail, joints, ears, motion: fox ? 'pounce' : 'paw', y: .57, z: -.16, scale: fox ? .82 : .72, stride: .37 };
}

function flintOwl(kit, anatomy, palette) {
  const { hue, shell, accent } = palette;
  const body = hinge(anatomy, 0, 0, 0);
  const head = hinge(body, 0, 1.02, .13);
  const wings = [];
  const outer = kit.paint(hue.clone().multiplyScalar(.61), 0, .015, 'soft');
  const breast = kit.paint(accent?.isMaterial ? '#ecece5' : '#e9ddc7', 0, .04, 'soft');
  const chest = kit.paint('#ba9a75', 0, .06, 'soft');
  const talon = kit.paint('#443d44', 0, .12, 'polished');
  const beak = kit.paint('#d49653', 0, .08, 'polished');
  const f = meshOf(kit, head);
  const b = meshOf(kit, body);
  form(kit, body, 'flint-body', [
    [-.59, .52, .013, .015], [-.44, .60, .250, .294], [-.16, .631, .381, .434],
    [.16, .62, .362, .409], [.39, .59, .273, .286], [.48, .58, .018, .018]
  ], shell);
  form(kit, head, 'flint-head', [[-.30, 0, .02, .02], [-.22, .056, .286, .29],
    [.04, .058, .441, .31], [.204, .077, .408, .281], [.351, .032, .301, .215], [.405, .012, .014, .019]], shell);
  b('soft', breast, 0, .638, .343, .302, .346, .186, [.12, 0, 0]);
  for (const side of sides) {
    f('soft', breast, .192 * side, .039, .330, .188, .202, .115, [0, side * .23, side * -.18]);
    f('soft', outer, .191 * side, .062, .405, .119, .138, .064, [0, side * .14, 0]);
    const brow = f('soft', outer, side * .273, .189, .386, .156, .044, .061, [0, .24 * side, .27 * side]);
    brow.name = 'Eye contour';
    const tuft = f('soft', shell, .377 * side, .246, -.07, .101, .239, .108, [.28, 0, -.58 * side]);
    tuft.name = 'Bristled ear crest';
    for (let feather = 0; feather < 5; feather++) {
      b('soft', chest, side * (.06 + (feather % 2) * .07), .459 + feather * .060, .474 + Math.sin(feather) * .015,
        .041, .019, .017, [0, 0, -.33 * side]);
    }

    const foot = hinge(body, side * .157, .244, .181);
    for (let index = -1; index <= 1; index++) {
      const toe = meshOf(kit, foot);
      toe('soft', beak, index * .047, -.098, .087, .035, .037, .108, [-.12, .26 * index, 0]);
      toe('soft', talon, index * .070, -.097, .178, .028, .031, .047, [.38, .2 * index, 0]);
    }

    const shoulder = hinge(body, side * .292, .749, -.099);
    const tip = hinge(shoulder, side * .39, -.035, -.036);
    const inner = meshOf(kit, shoulder);
    const outerWing = meshOf(kit, tip);
    inner('soft', shell, side * .22, 0, -.08, .319, .087, .238, [0, .31 * side, .10 * side]);
    for (let index = 0; index < 7; index++) {
      const feather = outerWing('soft', index % 3 ? outer : shell, side * (.12 + .035 * index), -.013 - index * .013,
        .095 - index * .069, .292 - index * .026, .043, .058,
        [.11, side * (.06 + index * .16), side * .03]);
      feather.name = 'Articulated primary feather';
      if (index < 5) outerWing('soft', breast, side * (.382 + .011 * index), -.015 - index * .012,
        .073 - index * .077, .047, .045, .054, [0, side * index * .16, 0]);
    }
    wings.push({ shoulder, tip, side });
  }
  headEyes(kit, palette, head, .066, .435, .193, .089, 1.04);
  f('cone', beak, 0, -.008, .489, .117, .230, .103, [Math.PI / 2 + .19, 0, 0]);
  f('soft', talon, 0, -.066, .487, .066, .023, .07);
  for (const index of [-2, -1, 0, 1, 2]) {
    b('soft', index % 2 ? shell : outer, index * .076, .391, -.543, .073, .045, .220, [.31, -.12 * index, 0]);
  }
  return { body, head, wings, motion: 'swoop', y: .60, z: -.12, scale: .72, stride: .11 };
}

function emberDragon(kit, anatomy, palette) {
  const { hue, shell } = palette;
  const body = hinge(anatomy, 0, 0, 0);
  const head = hinge(body, 0, 1.008, .296);
  const jaw = hinge(head, 0, -.113, .232);
  const tail = hinge(body, 0, .489, -.645);
  const tone = kit.paint(hue.clone().multiplyScalar(.65), 0, .10, 'soft');
  const cobalt = kit.paint('#875478', 0, .085, 'soft');
  const horn = kit.paint('#e09759', .025, .23, 'polished');
  const belly = kit.paint('#e1b176', .02, .15, 'soft');
  const bone = kit.paint('#ffdd9d', .035, .14, 'polished');
  const ember = kit.paint('#ff9b44', .56, .08, 'polished');
  const streak = kit.paint('#fbd277', .68, .08, 'polished');
  const eyeGlow = kit.paint('#ffd892', .14, .10, 'polished');
  const wings = [];
  const joints = [];
  const b = meshOf(kit, body);
  const face = meshOf(kit, head);
  const bite = meshOf(kit, jaw);

  form(kit, body, 'embercoil-bodied', [
    [-.83, .52, .018, .015], [-.68, .52, .225, .24], [-.44, .55, .385, .408], [-.11, .61, .36, .432],
    [.17, .64, .347, .397], [.44, .76, .264, .298], [.59, .89, .175, .223], [.67, .93, .018, .026]
  ], shell);
  form(kit, head, 'embercoil-front', [
    [-.322, .048, .013, .016], [-.242, .05, .226, .232], [-.038, .069, .363, .310], [.120, .052, .345, .290],
    [.271, .009, .27, .198], [.44, -.017, .219, .117], [.59, -.033, .171, .081], [.641, -.038, .013, .016]
  ], shell);
  b('soft', belly, 0, .601, .374, .245, .308, .152, [-.21, 0, 0]);
  for (let index = 0; index < 5; index++) {
    b('soft', index % 2 ? horn : belly, 0, .414 + index * .095, .485 + Math.sin(index * .6) * .043,
      .212 - index * .012, .035, .08, [-.3, 0, .015 * index]);
  }
  bite('soft', tone, 0, -.013, .162, .224, .093, .247, [-.07, 0, 0]);
  bite('soft', '#5b2942', 0, .042, .151, .157, .038, .180);
  headEyes(kit, palette, head, .125, .341, .241, .083, .92);

  for (const side of sides) {
    face('soft', cobalt, side * .249, .236, .252, .125, .052, .094, [-.18, side * .34, side * .295]);
    face('bead', tone, side * .13, .011, .588, .032, .019, .028, [-.16, side * .19, 0]);
    face('cone', bone, side * .188, -.109, .461, .026, .120, .034, [Math.PI, 0, 0]);
    const crown = hinge(head, side * .224, .244, -.144);
    crown.scale.x = side;
    addSweep(kit, crown, 'embercoil-horn', [[0, 0, 0], [.086, .193, -.069], [.184, .351, -.169], [.239, .418, -.262]],
      [.115, .077, .042, .001], horn, 10);
    const cheek = face('gem', horn, side * .317, .028, .204, .081, .13, .092, [-.15, side * .20, side * .53]);
    cheek.name = 'Temple scale';
    for (const [index, z] of [.21, .046, -.15, -.353, -.53].entries()) {
      const mark = b('facet', index % 2 ? cobalt : tone, side * (.285 + Math.sin(index) * .034), .777 - index * .034, z,
        .099, .075, .107, [.24, .18 * index, side * -.37]);
      mark.name = 'Layered flank plate';
      if (index < 4) b('facet', cobalt, side * .306, .655 - index * .015, z - .07, .062, .055, .087);
    }

    for (const front of [true, false]) {
      const leg = hinge(body, side * (front ? .238 : .270), front ? .540 : .443, front ? .280 : -.462);
      const part = meshOf(kit, leg);
      const length = front ? .366 : .266;
      part('soft', shell, 0, -length * .43, -.015, front ? .113 : .168, length * .63, front ? .151 : .211, [.45, 0, 0]);
      part('soft', tone, 0, -length, .048, .135, .096, .153);
      for (const delta of [-1, 0, 1]) part('soft', horn, delta * .056, -length - .033, .147,
        .030, .030, .072, [.31, -.10 * delta, 0]);
      joints.push({ joint: leg, axis: 'x', phase: front === (side > 0) ? 0 : Math.PI });
    }

    const shoulder = hinge(body, side * .315, .825, -.245);
    const rest = .34;
    shoulder.rotation.z = side * rest;
    const membrane = hinge(shoulder, 0, 0, 0);
    membrane.scale.x = side;
    const lead = meshOf(kit, membrane);
    const surface = kit.paint(hue.clone().lerp(new THREE.Color('#dc876a'), .56), .020, .22, 'soft');
    kit.geometries['embercoil-wing'] ||= spanGeometry([[0, 0], [.32, -.135], [.63, -.295], [1.03, -.368], [.87, -.133],
      [.84, .083], [.89, .262], [.69, .176], [.56, .223], [.60, .461], [.41, .322], [.27, .535], [.22, .332], [.05, .225]]);
    lead('embercoil-wing', surface, 0, 0, 0, 1, 1, 1, [-.25, 0, .12]).castShadow = true;
    addSweep(kit, membrane, 'embercoil-leading-edge', [[.025, .038, .03], [.392, .028, -.131], [.728, -.017, -.244], [1.033, -.039, -.338]],
      [.066, .045, .023, .004], tone);
    addSweep(kit, membrane, 'embercoil-wing-finger', [[.281, .047, -.044], [.446, .031, .07], [.723, .028, .095], [.879, .040, .263]],
      [.046, .031, .022, .004], tone);
    addSweep(kit, membrane, 'embercoil-wing-webbing', [[.206, .039, .048], [.384, .042, .154], [.452, .081, .316], [.601, .098, .460]],
      [.039, .024, .019, .004], horn);
    wings.push({ shoulder, tip: membrane, side, rest });
  }

  for (let index = 0; index < 5; index++) {
    const spike = b('gem', index === 1 ? ember : horn, 0, .882 + .102 * Math.sin(.8 * index), -.609 + index * .173,
      .069, .146 - index * .01, .091, [.37, .22 * index, 0]);
    if (index === 1) spike.userData.bloom = true;
  }
  addSweep(kit, tail, 'embercoil-tail', [[0, 0, 0], [0, -.071, -.299],
    [.065, -.012, -.592], [.173, .140, -.868], [.262, .314, -.985]],
  [.143, .122, .089, .054, .012], shell, 12);
  meshOf(kit, tail)('gem', ember, .236, .222, -.934, .095, .165, .072, [-.39, .35, -.27]).userData.bloom = true;
  for (const side of sides) face('gem', eyeGlow, side * .305, .314, .126, .043, .061, .035, [.13, .1, .4 * side]);

  const breath = [];
  for (let index = 0; index < 5; index++) {
    const spark = face('gem', index % 2 ? ember : streak, 0, -.100, .496, .023, .023, .023);
    spark.visible = false;
    spark.userData.bloom = true;
    breath.push(spark);
  }
  return { body, head, jaw, tail, wings, joints, breath, motion: 'breath', y: .59, z: -.15, scale: .79, stride: .18 };
}

export const featuredModels = Object.freeze({
  twigpup: (kit, anatomy, palette) => mammal(kit, anatomy, palette, false),
  brambleflare: (kit, anatomy, palette) => mammal(kit, anatomy, palette, true),
  flintowl: flintOwl,
  embercoil: emberDragon
});

export function animateFeatured(rig, time, phase, { activity, reducedMotion, working, strikeAge, celebration, attackEffects = true }) {
  const movement = reducedMotion ? 0 : clamp(activity, 0, 1);
  const flight = rig.motion === 'swoop' || rig.motion === 'breath';
  const beat = time * (flight ? 6.3 : 10.7) + phase;
  const strike = reducedMotion || strikeAge < 0 || strikeAge >= .36 ? 0 : Math.sin(Math.PI * strikeAge / .36);
  const idle = reducedMotion ? 0 : Math.sin(time * 2.55 + phase);
  const leap = rig.motion === 'pounce' ? .36 : .12;
  rig.body.position.y = reducedMotion ? 0 : flight ?
    Math.max(0, (working ? .045 : .082) + Math.sin(beat) * .036 + movement * .146 + strike * .048) :
    Math.abs(Math.sin(beat)) * movement * .041 + leap * strike;
  rig.body.rotation.x = reducedMotion ? 0 : strike * (rig.motion === 'pounce' ? .25 : rig.motion === 'paw' ? -.23 : .09);
  rig.body.rotation.z = movement * idle * (flight ? .087 : .037) + (reducedMotion ? 0 : celebration * .075);
  rig.head.rotation.x = idle * .052 + strike * (rig.motion === 'swoop' ? .33 : -.14);
  rig.head.rotation.y = idle * (.12 + (flight ? .06 : 0)) * (working ? .29 : 1);
  rig.head.rotation.z = idle * .045;
  for (const { joint, axis, phase: offset } of rig.joints || []) {
    joint.rotation[axis] = Math.sin(beat + offset) * movement * .44 + strike * (rig.motion === 'pounce' ? -.48 : .12);
  }
  rig.ears?.forEach((ear, index) => {
    const side = sides[index];
    ear.rotation.z = idle * .08 * side + movement * Math.sin(beat + side) * .13;
    ear.rotation.x = strike * -.24 + movement * Math.sin(beat + side) * .16;
  });
  if (rig.tail) {
    rig.tail.rotation.y = idle * .23 + movement * Math.sin(beat * .7) * .25;
    rig.tail.rotation.x = .08 * idle - strike * .24;
  }
  for (const { shoulder, tip, side, rest = 0 } of rig.wings || []) {
    const flap = reducedMotion ? 0 : Math.sin(beat * (rig.motion === 'swoop' ? 1.45 : .92)) * (.20 + .28 * movement);
    shoulder.rotation.z = side * (rest + flap - strike * (rig.motion === 'swoop' ? .48 : .34));
    shoulder.rotation.y = side * (reducedMotion ? 0 : idle * .055 + strike * .115);
    tip.rotation.z = side * flap * .31;
  }
  if (rig.jaw) {
    rig.jaw.rotation.x = strike * .49;
    for (const [index, spark] of rig.breath.entries()) {
      const travel = (strikeAge - .072) * (5.9 + index * .25);
      spark.visible = attackEffects && !reducedMotion && travel > 0 && travel < 1.48;
      if (!spark.visible) continue;
      const radius = .046 + Math.sin(Math.PI * travel / 1.48) * (.073 - index * .007);
      spark.position.set(Math.sin(index * 2.39) * travel * .124, -.099 + Math.cos(index * 2.39) * travel * .121, .57 + travel);
      spark.scale.set(radius, radius, radius * 1.92);
      spark.rotation.y = time * (3.1 + index * .23);
    }
  }
}
