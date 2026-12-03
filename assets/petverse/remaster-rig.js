import * as THREE from './vendor/three/three.module.min.js';

const { clamp, lerp, damp } = THREE.MathUtils;
const tau = Math.PI * 2;

export function joint(host, name, x = 0, y = 0, z = 0) {
  const node = new THREE.Group();
  node.name = name;
  node.position.set(x, y, z);
  host.add(node);
  return node;
}

function mesh(host, name, geometry, material) {
  const part = new THREE.Mesh(geometry, material);
  part.name = name;
  part.castShadow = true;
  part.receiveShadow = true;
  host.add(part);
  return part;
}

// Longitudinal contours are shared across pets that use the same anatomical
// template. The fourth component offsets the center of a cross-section.
export function loft(kit, host, name, material, rings, resolution = 12) {
  const key = 'remaster-loft:' + resolution + ':' + JSON.stringify(rings);
  if (!kit.geometries[key]) {
    const profile = new THREE.SplineCurve(rings.map(([x, y]) => new THREE.Vector2(x, y)));
    const axis = new THREE.SplineCurve(rings.map(([, , z, y = 0]) => new THREE.Vector2(z, y)));
    const rows = (rings.length - 1) * 3;
    const point = new THREE.Vector2();
    const center = new THREE.Vector2();
    const stride = resolution + 1;
    const positions = [], uv = [], indices = [];
    for (let row = 0; row <= rows; row++) {
      const v = row / rows;
      profile.getPoint(v, point);
      axis.getPoint(v, center);
      const width = Math.max(.001, point.x), height = Math.max(.001, point.y);
      for (let column = 0; column <= resolution; column++) {
        const u = column / resolution, azimuth = u * tau;
        positions.push(Math.cos(azimuth) * width, Math.sin(azimuth) * height + center.y, center.x);
        uv.push(u, v);
        if (row && column) {
          const corner = row * stride + column;
          indices.push(corner - stride - 1, corner - stride, corner - 1,
            corner - stride, corner, corner - 1);
        }
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    const normals = geometry.attributes.normal;
    const vector = new THREE.Vector3(), last = new THREE.Vector3();
    for (let row = 0; row <= rows; row++) {
      const start = row * stride, end = start + resolution;
      vector.fromBufferAttribute(normals, start).add(last.fromBufferAttribute(normals, end)).normalize();
      normals.setXYZ(start, ...vector);
      normals.setXYZ(end, ...vector);
    }
    kit.geometries[key] = geometry;
  }
  return mesh(host, name, kit.geometries[key], material);
}

const beamProfile = [[.014, .014, 0], [.93, .93, .10], [1, 1, .28],
  [.74, .75, .58], [.49, .49, .85], [.010, .011, 1]];
const forward = new THREE.Vector3(0, 0, 1);

/** Curved, tapered muscle or horn segment with its own smooth contour. */
export function beam(kit, host, name, material, start, end, width, depth = width) {
  const part = loft(kit, host, name, material, beamProfile, 10);
  const vector = new THREE.Vector3(...end).sub(part.position.set(...start));
  part.quaternion.setFromUnitVectors(forward, vector.clone().normalize());
  part.scale.set(width, depth, vector.length());
  return part;
}

/** Double-sided sculpted leaf with a raised center rather than a flat card. */
export function leaf(kit, host, name, material, outline, ridge = .06) {
  const key = 'remaster-leaf:' + JSON.stringify([outline, ridge]);
  if (!kit.geometries[key]) {
    const points = outline.map(p => new THREE.Vector3(...p));
    const center = points.reduce((sum, point) => sum.add(point), new THREE.Vector3()).multiplyScalar(1 / points.length);
    const normal = points.reduce((sum, point, index) =>
      sum.add(new THREE.Vector3().crossVectors(point, points[(index + 1) % points.length])), new THREE.Vector3()).normalize();
    const positions = [...center.clone().addScaledVector(normal, ridge), ...center.clone().addScaledVector(normal, -ridge * .35)];
    const uv = [.5, .5, .5, .5];
    const faces = [];
    for (let i = 0; i < points.length; i++) {
      const point = points[i].clone().multiplyScalar(.84).addScaledVector(points.at(i - 1), .08)
        .addScaledVector(points[(i + 1) % points.length], .08);
      const angle = i / points.length * tau;
      positions.push(...point);
      uv.push(.5 + Math.cos(angle) * .49, .5 + Math.sin(angle) * .49);
      const a = i + 2, b = ((i + 1) % points.length) + 2;
      faces.push(0, a, b, 1, b, a);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geometry.setIndex(faces);
    geometry.computeVertexNormals();
    kit.geometries[key] = geometry;
  }
  return mesh(host, name, kit.geometries[key], material);
}

export function eye(kit, rig, head, { x, y, z, radius = .075, yaw = 0, iris = '#93724e' }) {
  const base = joint(head, 'Eye socket', x, y, z);
  base.rotation.y = yaw;
  const moving = joint(base, 'Blinking eye');
  const { mesh, paint } = kit;
  const pupil = paint('#151323', 0, .02, 'polished');
  const eyeball = paint('#ffedcd', 0, 0, 'soft');
  const irisPaint = iris?.isMaterial ? iris : paint(iris, .015, .04, 'polished');
  const piece = (name, material, x, y, z, sx, sy, sz) => {
    const node = mesh(moving, 'bead', material, x * radius, y * radius, z * radius,
      sx * radius, sy * radius, sz * radius);
    node.name = name;
  };
  piece('Defined eye rim', pupil, 0, 0, .03, 1.1, 1.24, .59);
  piece('Warm eye white', eyeball, 0, .025, .32, .90, 1.07, .425);
  piece('Pigmented iris', irisPaint, .10, .04, .61, .75, .89, .32);
  piece('Dark pupil', pupil, .15, .05, .83, .48, .68, .17);
  piece('Eye reflection', '#fff8ec', -.15, .29, .93, .25, .21, .085);
  rig.eyes.push(moving);
  return base;
}

export function createRemasterRig(host, spec, { height = 0, scale = 1, stride = .5, kind = 'walk' } = {}) {
  const body = joint(host, 'Sculpted creature rig', 0, height);
  const rig = { body, id: spec.id, kind, height, y: height, z: 0, scale, stride, handlesRootMotion: true,
    eyes: [], heads: [], paws: [], wings: [], sweeps: [], feelers: [] };
  host.userData.eyes = rig.eyes;
  return rig;
}

const unitCycle = value => value - Math.floor(value);
const floating = new Set(['fly', 'hover', 'swim', 'float']);
const restStates = new Set(['resting', 'rest']);

function posePaw(paw, cycle, activity, strike, rest, ground, bodyPitch) {
  const { hip, knee, foot, side = 1, end = 1, offset = end === side ? .5 : 0,
    stride = .5, neutralY = -.4, neutralZ = 0, upperLength, lowerLength, bend = 1 } = paw;
  const phase = unitCycle(cycle + offset);
  const stance = .6;
  const swing = phase < stance ? 0 : (phase - stance) / (1 - stance);
  const sweep = phase < stance ? .5 - phase / stance : -.5 + swing * swing * (3 - 2 * swing);
  const lunge = end > 0 && side < 0 ? strike : 0;
  const z = neutralZ + stride * (sweep * activity + lunge * .55);
  const rise = Math.sin(Math.PI * swing) * stride * .29 * activity;
  const floor = ground ? clamp(ground(hip.position.x, hip.position.z + z), -.18, .22) : 0;
  const y = neutralY + rise + lunge * .095 + (rest ? .085 : 0) + floor;
  if (upperLength && lowerLength) {
    const distance = clamp(Math.hypot(y, z), Math.abs(upperLength - lowerLength) + .0001, upperLength + lowerLength - .0001);
    const cosine = clamp((distance ** 2 - upperLength ** 2 - lowerLength ** 2) / (2 * upperLength * lowerLength), -1, 1);
    knee.rotation.x = bend * Math.acos(cosine);
    hip.rotation.x = Math.atan2(-z, -y) -
      Math.atan2(lowerLength * Math.sin(knee.rotation.x), upperLength + lowerLength * cosine);
  } else {
    hip.rotation.x = -sweep * activity * .75 - lunge * .45 + (rest ? .16 : 0);
    if (knee) knee.rotation.x = -Math.sin(Math.PI * swing) * activity * .45 + lunge * .24;
  }
  if (foot) foot.rotation.x = -hip.rotation.x - (knee?.rotation.x || 0) - bodyPitch + Math.sin(Math.PI * swing) * activity * .14;
}

export function animateRemasterRig(rig, time, phase = 0, { activity = 0, strikeAge = Infinity, reducedMotion = false,
  travel, turn = 0, state, celebration = 0, greeting = 0, scale = 1, ground, dt } = {}) {
  const airborne = floating.has(rig.kind);
  const active = reducedMotion ? 0 : clamp(activity, 0, 1);
  const weight = rig.heavy ? .72 : 1;
  const strike = !reducedMotion && strikeAge >= 0 && strikeAge < .43 ? Math.sin(strikeAge / .43 * Math.PI) : 0;
  const lean = reducedMotion ? 0 : clamp(turn, -3, 3);
  const rest = restStates.has(state) && !airborne;
  const timeCycle = time * (rig.heavy ? 1.3 : 1.95);
  const cycle = Number.isFinite(travel) ? travel * .6 / Math.max(.075, rig.stride * scale) : timeCycle;
  const breath = reducedMotion ? 0 : Math.sin(time * 2.1 + phase);
  const hop = rig.kind === 'hop' ? Math.max(0, Math.sin(cycle * tau)) * .085 * active : 0;
  const loft = airborne ? .025 * breath + strike * .09 : hop;
  const peak = reducedMotion ? 0 : celebration;
  const greet = reducedMotion ? 0 : greeting;
  const poseTarget = rest ? -.065 : 0;
  rig.body.position.y = rig.height + (Number.isFinite(dt) && !reducedMotion ?
    damp(rig.body.position.y - rig.height - (rig.lastLift || 0), poseTarget, 10, dt) : poseTarget) + loft;
  rig.lastLift = loft;
  rig.body.rotation.x = weight * (strike * (airborne ? .19 : -.11) - peak * .085 +
    (rig.kind === 'hop' ? active * .04 * Math.sin(cycle * tau) : breath * .008));
  rig.body.rotation.z = weight * (.071 * lean + (airborne ? .035 * breath : .013 * active * Math.cos(cycle * tau)));
  rig.body.scale.y = 1 + breath * .012;
  for (const model of rig.heads) {
    model.joint.rotation.x = (model.pitch || 0) - .12 * weight * strike - .09 * greet * weight - .12 * peak + breath * .027;
    model.joint.rotation.y = (model.yaw || 0) - lean * .12 + breath * (.06 - active * .04);
    if (model.jaw) model.jaw.rotation.x = (model.jawRest || 0) + strike * .35;
  }
  const gait = Math.max(active, Math.abs(lean) * .054) * lerp(.7, 1, weight);
  for (const paw of rig.paws) posePaw(paw, cycle, gait, strike, rest, ground, rig.body.rotation.x);
  for (const { base, tip, side = 1, rest = 0, amplitude = .4, axis = 'z', frequency = 11, tipRest = 0 } of rig.wings) {
    const beat = reducedMotion ? 0 : Math.sin(time * (frequency + active * 3) + phase) *
      amplitude * (airborne ? .90 + .10 * active : .18 + .58 * active);
    base.rotation[axis] = side * (rest + beat + strike * .21 + peak * .19);
    if (tip) tip.rotation[axis] = side * (tipRest + beat * -.57 - strike * .16);
  }
  for (const entry of [...rig.sweeps, ...rig.feelers]) {
    const { joint, axis = 'y', rest = 0, amplitude = .13, offset = 0, frequency = 2.7, attack = 0 } = entry;
    joint.rotation[axis] = rest + (reducedMotion ? 0 :
      Math.sin(time * (frequency + active * 1.6) + phase + offset) * amplitude * (.66 + .34 * active) +
      strike * attack + lean * .045 + greet * .06);
  }
}
