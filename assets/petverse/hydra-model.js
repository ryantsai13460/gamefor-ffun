import * as THREE from './vendor/three/three.module.min.js';

const sides = [-1, 1];

function batchRigidDetails(parent) {
  const batches = new Map();
  for (const part of parent.children) {
    if (!part.isMesh || part.isSkinnedMesh || part.children.length || part.userData.bloom || !part.visible) continue;
    // Parts share a bone but never move independently, so a single draw is sufficient.
    const key = part.geometry.id + ':' + part.material.id + ':' + part.castShadow;
    if (!batches.has(key)) batches.set(key, []);
    batches.get(key).push(part);
  }
  for (const parts of batches.values()) {
    if (parts.length < 2) continue;
    const [first] = parts;
    const batch = new THREE.InstancedMesh(first.geometry, first.material, parts.length);
    batch.receiveShadow = first.receiveShadow;
    batch.castShadow = first.castShadow;
    for (const [index, part] of parts.entries()) {
      part.updateMatrix();
      batch.setMatrixAt(index, part.matrix);
      parent.remove(part);
    }
    parent.add(batch);
  }
}

// Rings give the neck and muzzle intentional profiles with continuous normals.
function ringMesh(kit, key, rings, horizontal = false) {
  if (kit.geometries[key]) return kit.geometries[key];
  const segments = 12;
  const vertices = [], coordinates = [], triangles = [];
  for (const [index, [height, bend, width, depth]] of rings.entries()) {
    for (let side = 0; side <= segments; side++) {
      const turn = side / segments * Math.PI * 2;
      const offset = bend + Math.sin(turn) * depth;
      vertices.push(Math.cos(turn) * width, horizontal ? offset : height, horizontal ? height : offset);
      coordinates.push(side / segments, index / (rings.length - 1));
      if (!index || !side) continue;
      const here = index * (segments + 1) + side;
      const back = here - (segments + 1);
      if (horizontal) triangles.push(back - 1, back, here, back - 1, here, here - 1);
      else triangles.push(back - 1, here, back, back - 1, here - 1, here);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(coordinates, 2));
  geometry.setIndex(triangles);
  geometry.computeVertexNormals();
  return kit.geometries[key] = geometry;
}

const neckRings = [[0, .12, .24, .19], [.18, .075, .216, .175], [.35, .02, .167, .153],
  [.52, -.035, .142, .134], [.68, -.02, .126, .115], [.83, .04, .124, .110], [1, .13, .13, .117]];

function neckMesh(kit, shell, host) {
  const geometry = ringMesh(kit, 'hydra-neck', neckRings);
  if (!geometry.getAttribute('skinIndex')) {
    const indices = [], weights = [];
    const position = geometry.getAttribute('position');
    for (let vertex = 0; vertex < position.count; vertex++) {
      const joint = Math.min(1.999, position.getY(vertex) * 2);
      const parent = Math.floor(joint);
      const spread = joint - parent;
      indices.push(parent, parent + 1, 0, 0);
      weights.push(1 - spread, spread, 0, 0);
    }
    geometry.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(indices, 4));
    geometry.setAttribute('skinWeight', new THREE.Float32BufferAttribute(weights, 4));
  }
  const mesh = new THREE.SkinnedMesh(geometry, shell);
  const base = new THREE.Bone(), middle = new THREE.Bone(), crown = new THREE.Bone();
  base.name = 'hydra-neck-base';
  middle.name = 'hydra-neck-hinge';
  crown.name = 'hydra-head';
  middle.position.set(0, .50, -.03);
  crown.position.set(0, .50, .13);
  base.add(middle);
  middle.add(crown);
  mesh.add(base);
  // Bind before attaching to the scaled and rotated creature hierarchy.
  mesh.bind(new THREE.Skeleton([base, middle, crown]));
  mesh.castShadow = mesh.receiveShadow = true;
  host.add(mesh);
  return { base, middle, crown };
}

function addHead(kit, base, palette, crest, bone, belly) {
  const { shell, eyes, hue } = palette;
  const mesh = (...args) => kit.mesh(base, ...args);
  const upper = new THREE.Mesh(ringMesh(kit, 'hydra-upper-jaw', [
    [-.24, .01, .04, .045], [-.13, .021, .22, .23], [.04, .022, .253, .24],
    [.17, -.011, .186, .15], [.32, -.05, .150, .094], [.44, -.061, .125, .075],
    [.49, -.062, .032, .043], [.499, -.06, .002, .002]
  ], true), shell);
  upper.castShadow = upper.receiveShadow = true;
  base.add(upper);
  const jaw = new THREE.Group();
  jaw.position.set(0, -.134, -.075);
  base.add(jaw);
  kit.mesh(jaw, 'soft', belly, 0, -.013, .31, .165, .069, .248, [-.065, 0, 0]);
  for (const side of sides) {
    mesh('soft', hue.clone().multiplyScalar(.69), side * .123, -.009, .443, .036, .015, .023);
    mesh('soft', shell, side * .149, .144, .115, .102, .085, .14, [0, .18 * side, -.23 * side]);
    mesh('beam', bone, side * .153, .255, -.125, .044, .168, .05, [-.57, 0, -.43 * side]);
    mesh('cone', bone, side * .201, .375, -.227, .041, .173, .041, [-.96, 0, -.34 * side]);
    mesh('cone', crest, side * .224, .140, -.217, .085, .31, .057, [-1.01, 0, -.64 * side]);
    mesh('cone', bone, side * .112, -.125, .349, .030, .069, .026, [Math.PI, 0, .09 * side]);
  }
  mesh('facet', crest, 0, .189, .135, .052, .109, .053, [.28, .52, 0]);
  eyes(base, kit, hue, .157, .076, .213, .066, 1.12);
  batchRigidDetails(base);
  return jaw;
}

export function makeHydra(kit, anatomy, palette) {
  const { hue, shell, accent, variant } = palette;
  const body = new THREE.Group();
  body.name = 'basalt-hydra-body';
  anatomy.add(body);
  const m = (...args) => kit.mesh(body, ...args);
  const armored = variant === 'titanium' || variant === 'giant-titanium';
  const crest = armored ? kit.steel('#84e6e3', true) : kit.paint('#449e9b', .10, .22, 'polished');
  const bone = armored ? kit.steel('#e2e9ef', true) : kit.paint(hue.clone().lerp(new THREE.Color('#efe5b6'), .72), 0, 0, 'soft');
  const belly = kit.paint(hue.clone().lerp(new THREE.Color('#ebc991'), .42), .02, 0, 'soft');
  const armoredTorso = new THREE.Mesh(ringMesh(kit, 'hydra-cambered-torso', [
    [-1.00, .522, .021, .023], [-.87, .565, .273, .289], [-.71, .607, .505, .405],
    [-.49, .612, .656, .447], [-.26, .634, .68, .458], [-.058, .661, .636, .423],
    [.157, .678, .574, .400], [.37, .693, .433, .348], [.55, .702, .218, .225], [.61, .700, .025, .029]
  ], true), shell);
  armoredTorso.name = 'Cambered basalt torso';
  armoredTorso.castShadow = armoredTorso.receiveShadow = true;
  body.add(armoredTorso);
  m('soft', belly, 0, .49, .06, .49, .31, .64, [-.23, 0, 0]);
  for (let plate = 0; plate < 5; plate++) {
    const back = -.63 + plate * .177;
    m('facet', crest, 0, 1.075, back, .17, .16 + .028 * (plate % 3), .143, [.18, .40, .05]);
    for (const side of sides) m('facet', crest, side * .36, .986, back - .06,
      .15, .11, .13, [.08, .34 * side, -.31 * side]);
  }
  batchRigidDetails(body);
  const limbs = [];
  for (const side of sides) for (const front of [-1, 1]) {
    const hip = new THREE.Group();
    hip.position.set(side * (front > 0 ? .47 : .44), .55, front * .42 - .14);
    body.add(hip);
    kit.mesh(hip, 'soft', shell, side * .055, -.112, .043, .188, .208, .184, [-.26 * front, 0, .23 * side]);
    const shin = new THREE.Group();
    shin.position.set(side * .10, -.225, .081 * front);
    hip.add(shin);
    kit.mesh(shin, 'soft', shell, .012 * side, -.097, .022, .11, .172, .1, [.15 * front, 0, -.11 * side]);
    kit.mesh(shin, 'soft', shell, .033 * side, -.25, .096, .151, .078, .153);
    for (let toe = -1; toe <= 1; toe++) kit.mesh(shin, 'cone', bone, toe * .068, -.25, .226 - Math.abs(toe) * .022,
      .034, .11, .034, [1.38, -.15 * toe, 0]);
    batchRigidDetails(shin);
    limbs.push({ hip, shin, phase: (side === front ? 0 : Math.PI) });
  }
  const tail = [];
  let parent = body;
  for (let index = 0; index < 4; index++) {
    const segment = new THREE.Group();
    const thick = 1 - index * .22;
    segment.position.set(index ? .035 : 0, index ? -.013 : .548, index ? -.24 : -.76);
    parent.add(segment);
    const section = new THREE.Mesh(ringMesh(kit, 'hydra-flexed-tail-segment', [
      [-.307, -.022, .060, .055], [-.254, -.015, .108, .100], [-.176, .001, .170, .142],
      [-.077, .017, .206, .17], [.041, .026, .24, .188], [.084, .028, .206, .164]
    ], true), shell);
    section.name = 'Sculpted tail scute';
    section.scale.set(thick, thick, 1);
    section.castShadow = section.receiveShadow = true;
    segment.add(section);
    kit.mesh(segment, 'facet', crest, 0, .169 * thick, -.145, .095 * thick, .112 * thick, .073, [.17, .53, 0]);
    tail.push(segment);
    parent = segment;
  }
  const heads = [-1, 0, 1].map(side => {
    const mount = new THREE.Group();
    mount.position.set(side * .39, side ? .72 : .82, side ? .17 : .34);
    mount.rotation.z = -side * .31;
    mount.scale.setScalar(side ? .83 : 1.04);
    body.add(mount);
    const joints = neckMesh(kit, shell, mount);
    const jaw = addHead(kit, joints.crown, palette, crest, bone, belly);
    for (const host of [joints.base, joints.middle]) {
      for (let index = 0; index < 3; index++) kit.mesh(host, 'facet', index % 2 ? accent : belly,
        0, .09 + index * .14, .171 - index * .031, .125 - index * .008, .073, .044, [-.12, .12, 0]);
      batchRigidDetails(host);
    }
    const light = kit.mesh(jaw, 'gem', kit.paint(hue.clone().lerp(new THREE.Color('#baffd6'), .65), .8),
      0, .006, .46, .041, .041, .094);
    light.userData.bloom = true;
    light.visible = false;
    return { side, ...joints, jaw, light };
  });
  return { body, heads, limbs, tail, y: .69, z: -.23, scale: 1.15, stride: .15 };
}

export function animateHydra(rig, time, phase, { activity, working, strikeAge, reducedMotion, celebration, attackEffects }) {
  const step = reducedMotion ? 0 : activity;
  const cadence = rig.heavy ? .76 : 1;
  const beat = time * 8.2 * cadence + phase;
  const idle = reducedMotion ? 0 : time * 2.2 * cadence + phase;
  rig.body.position.y = Math.abs(Math.sin(beat)) * step * .045 + (reducedMotion ? 0 : celebration * .07);
  for (const { hip, shin, phase: offset } of rig.limbs) {
    const stride = Math.sin(beat + offset) * step;
    hip.rotation.x = .36 * stride;
    shin.rotation.x = -.35 * Math.max(0, stride);
  }
  for (const [index, joint] of rig.tail.entries()) {
    joint.rotation.y = reducedMotion ? 0 : Math.sin(idle - index * .46) * (.12 + step * .13);
  }
  for (const { side, base, middle, crown, jaw, light } of rig.heads) {
    const age = strikeAge - (.037 * (side + 1));
    const hit = reducedMotion || age <= 0 || age >= .28 ? 0 : Math.sin(age / .28 * Math.PI);
    const sway = reducedMotion ? 0 : Math.sin(idle + side * 1.6);
    const look = working ? .48 : 1;
    base.rotation.x = -.065 * sway + .20 * hit;
    middle.rotation.z = sway * .13;
    middle.rotation.x = .075 * sway + .21 * hit;
    crown.rotation.y = side * -.16 + sway * .24 * look;
    crown.rotation.x = -.09 * sway - .30 * hit;
    jaw.rotation.x = hit * .42;
    light.visible = Boolean(attackEffects && hit > .42);
    light.scale.set(.07 * hit, .07 * hit, .23 * hit);
  }
}
