import * as THREE from './vendor/three/three.module.min.js';
import { companionAttackStyle, strikeMotion } from './companion-strikes.js?v=20261203-5';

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
  const rig = { body, id: spec.id, kind, gait: gaitForSpecies(spec), attack: companionAttackStyle(spec), height, y: height, z: 0,
    scale, stride, handlesRootMotion: true,
    eyes: [], heads: [], paws: [], wings: [], sweeps: [], feelers: [] };
  host.userData.eyes = rig.eyes;
  return rig;
}

const unitCycle = value => value - Math.floor(value);
const floating = new Set(['fly', 'hover', 'swim', 'float', 'glide']);
const restStates = new Set(['resting', 'rest']);

const gaits = {
  balanced: { walking: [.0, .5, .68, .18], running: [.0, .5, .63, .13], stance: .60, sprintStance: .49, reach: 1.13, swing: .29 },
  fox: { walking: [.0, .50, .76, .26], running: [.0, .16, .59, .75], stance: .61, sprintStance: .43, reach: 1.22, swing: .34 },
  wolf: { walking: [.0, .50, .69, .19], running: [.0, .50, .52, .02], stance: .64, sprintStance: .48, reach: 1.27, swing: .28 },
  feline: { walking: [.0, .50, .80, .30], running: [.0, .17, .58, .72], stance: .66, sprintStance: .45, reach: 1.21, swing: .32 },
  hoofed: { walking: [.0, .50, .72, .22], running: [.0, .12, .53, .66], stance: .66, sprintStance: .46, reach: 1.31, swing: .37 },
  low: { walking: [.0, .48, .22, .73], running: [.0, .48, .28, .76], stance: .74, sprintStance: .59, reach: 1.07, swing: .20 },
  reptile: { walking: [.0, .51, .22, .72], running: [.0, .48, .29, .76], stance: .72, sprintStance: .56, reach: 1.12, swing: .23 },
  mechanical: { walking: [.0, .50, .61, .11], running: [.0, .50, .52, .02], stance: .62, sprintStance: .50, reach: 1.16, swing: .25 },
  bounding: { walking: [.0, .13, .51, .61], running: [.0, .08, .44, .52], stance: .51, sprintStance: .42, reach: 1.23, swing: .42 }
};

export function gaitForSpecies(spec) {
  if (spec.family === 'mechanical') return gaits.mechanical;
  if (/wolf/.test(spec.shape)) return gaits.wolf;
  if (/cat|lynx|lion|tiger/.test(spec.shape)) return gaits.feline;
  if (/deer|stag|fawn|ram|ibex|gazelle|muskox|tapir/.test(spec.shape)) return gaits.hoofed;
  if (/marmot|turtle|armadillo|corgi/.test(spec.shape)) return gaits.low;
  if (/dragon|wyvern|drake|hydra|gecko|salamander|skink/.test(spec.shape)) return gaits.reptile;
  if (/hare|rabbit|frog/.test(spec.shape)) return gaits.bounding;
  return /fox|pup/.test(spec.shape) ? gaits.fox : gaits.balanced;
}

export function companionBodyMotion(rig, activity, turn, dt, reducedMotion) {
  const motion = rig.bodyMotion ||= { activity: 0, turn: 0 };
  const targetActivity = reducedMotion ? 0 : clamp(activity, 0, 1);
  const targetTurn = reducedMotion ? 0 : clamp(turn, -3, 3);
  if (reducedMotion || !Number.isFinite(dt)) {
    motion.activity = targetActivity;
    motion.turn = targetTurn;
  } else {
    const elapsed = Math.max(0, dt);
    motion.activity = damp(motion.activity, targetActivity, targetActivity > motion.activity ? 13 : 9, elapsed);
    motion.turn = damp(motion.turn, targetTurn, 10, elapsed);
  }
  return motion;
}

export function gaitFrame(rig, { time, activity, travel, turn = 0, pace, dt, state, scale = 1, reducedMotion }) {
  const profile = rig.gait || gaits.balanced;
  const running = state === 'running' ? Math.max(.75, activity) : THREE.MathUtils.smoothstep(pace ?? activity * 5, 2.4, 4.6);
  const targetRun = reducedMotion ? 0 : running;
  const frame = rig.stepFrame ||= { run: 0, clock: 0, travel: undefined };
  frame.run = !reducedMotion && Number.isFinite(dt) ? damp(frame.run, targetRun, 8, Math.max(0, dt)) : targetRun;
  frame.stance = lerp(profile.stance, profile.sprintStance, frame.run);
  frame.reach = lerp(1, profile.reach, frame.run);
  frame.swing = profile.swing * (1 + frame.run * .18);
  frame.pivot = reducedMotion ? 0 : clamp(turn, -2.8, 2.8) * (1 - THREE.MathUtils.smoothstep(activity, .04, .27));
  const distance = frame.stance / Math.max(.075, rig.stride * scale * frame.reach);
  if (Number.isFinite(travel) && frame.travel !== undefined && Number.isFinite(dt)) {
    const delta = Math.max(0, travel - frame.travel);
    const pivot = Math.abs(frame.pivot) * rig.stride * scale * .30 * Math.max(0, dt);
    frame.clock = reducedMotion ? 0 : unitCycle(frame.clock + (delta + pivot) * distance);
  } else {
    frame.clock = reducedMotion ? 0 : unitCycle(Number.isFinite(travel) ? travel * distance : time * (rig.heavy ? 1.3 : 1.95));
  }
  frame.travel = Number.isFinite(travel) ? travel : undefined;
  return frame;
}

export function gaitOffset(rig, side, end, run) {
  const index = (side > 0 ? 1 : 0) + (end < 0 ? 2 : 0);
  const profile = rig.gait || gaits.balanced;
  return lerp(profile.walking[index], profile.running[index], run);
}

export function jointedPaw(hip, knee, foot, { side, end, stride }) {
  const thigh = knee.position;
  const shin = foot.position;
  const upperBias = Math.atan2(-thigh.z, -thigh.y);
  const lowerBias = Math.atan2(-shin.z, -shin.y);
  return { hip, knee, foot, side, end, stride, bend: Math.sign(lowerBias - upperBias) || 1,
    neutralY: thigh.y + shin.y, neutralZ: thigh.z + shin.z,
    upperLength: Math.hypot(thigh.y, thigh.z), lowerLength: Math.hypot(shin.y, shin.z),
    upperBias, lowerBias };
}

export function posePaw(paw, frame, { rig, activity, strike, rest, ground, bodyPitch, bodyLift = 0, blend = 0 }) {
  const { hip, knee, foot, side = 1, end = 1, offset = end === side ? .5 : 0,
    stride = .5, neutralY = -.4, neutralZ = 0, upperLength, lowerLength, upperBias = 0, lowerBias = 0, bend = 1 } = paw;
  const speciesStride = rig && (paw.offset === undefined || (rig.kind === 'walk' && rig.gait !== gaits.balanced));
  const phase = unitCycle(frame.clock + (speciesStride ? gaitOffset(rig, side, end, frame.run) : offset));
  const stance = frame.stance;
  // During stance, the foot travels opposite the body at a constant rate. Only the swing lifts it.
  const swing = phase < stance ? 0 : (phase - stance) / (1 - stance);
  const sweep = phase < stance ? .5 - phase / stance : -.5 + swing * swing * (3 - 2 * swing);
  const lunge = end > 0 && side < 0 ? strike : 0;
  const step = stride * frame.reach;
  const direction = lerp(1, side * Math.sign(frame.pivot), Math.min(1, Math.abs(frame.pivot)));
  const z = neutralZ + step * (sweep * activity * direction + lunge * .55) + (rest && end < 0 ? .036 : 0);
  const lift = Math.sin(Math.PI * swing);
  const rise = lift * step * frame.swing * activity;
  const floor = ground ? clamp(ground(hip.position.x, hip.position.z + z), -.18, .22) : 0;
  const y = neutralY + rise + lunge * .095 + floor - bodyLift;
  let hipPitch;
  let kneePitch;
  if (upperLength && lowerLength) {
    const distance = clamp(Math.hypot(y, z), Math.abs(upperLength - lowerLength) + .0001, upperLength + lowerLength - .0001);
    const cosine = clamp((distance ** 2 - upperLength ** 2 - lowerLength ** 2) / (2 * upperLength * lowerLength), -1, 1);
    const angle = bend * Math.acos(cosine);
    kneePitch = angle + upperBias - lowerBias;
    hipPitch = Math.atan2(-z, -y) - Math.atan2(lowerLength * Math.sin(angle), upperLength + lowerLength * cosine) - upperBias;
  } else {
    hipPitch = -sweep * activity * direction * .75 - lunge * .45 + (rest ? .16 : 0);
    kneePitch = -lift * activity * .45 + lunge * .24;
  }
  hip.rotation.x = lerp(hipPitch, -.27, blend);
  if (knee) knee.rotation.x = lerp(kneePitch, .47, blend);
  if (foot) foot.rotation.x = -hip.rotation.x - (knee?.rotation.x || 0) - bodyPitch + lift * activity * .14;
}

export function animateRemasterRig(rig, time, phase = 0, { activity = 0, strikeAge = Infinity, reducedMotion = false,
  travel, turn = 0, state, celebration = 0, greeting = 0, scale = 1, ground, dt, pace } = {}) {
  const airborne = floating.has(rig.kind);
  const attack = rig.attack;
  const motion = companionBodyMotion(rig, activity, turn, dt, reducedMotion);
  const active = motion.activity;
  const weight = rig.heavy ? .72 : 1;
  const strike = reducedMotion ? 0 : strikeMotion(strikeAge, attack.duration + (rig.heavy ? .10 : 0));
  const lean = motion.turn;
  const rest = restStates.has(state) && !airborne;
  const step = gaitFrame(rig, { time, activity: active, travel, turn: lean, pace, dt, state, scale, reducedMotion });
  const cycle = step.clock;
  const breath = reducedMotion ? 0 : Math.sin(time * 2.1 + phase);
  const look = reducedMotion ? 0 : Math.sin(time * .55 + phase * 2) * (1 - active) ** 2;
  const stretch = reducedMotion || rest ? 0 : Math.max(0, Math.sin(time * .61 + phase)) ** 13 * (1 - active) ** 2;
  const bound = rig.kind === 'hop' ? .085 : rig.gait === gaits.hoofed ? .045 * step.run : 0;
  const hop = Math.max(0, Math.sin(cycle * tau)) * bound * active;
  const loft = airborne ? .025 * breath + strike * attack.lift * weight : hop + (attack.kind === 'leap' ? strike * .14 * weight : 0);
  const crouch = airborne || rig.kind !== 'walk' ? 0 : active * lerp(.025, .07, step.run);
  const peak = reducedMotion ? 0 : celebration;
  const greet = reducedMotion ? 0 : greeting;
  const lightCreature = rig.gait === gaits.fox || rig.gait === gaits.bounding || rig.gait === gaits.hoofed;
  const jump = peak * (airborne ? .08 : lightCreature ? .14 : rig.heavy ? .024 : .057);
  const poseTarget = rest ? -.065 : -crouch;
  const bodyHeight = Number.isFinite(dt) && !reducedMotion ?
    damp(rig.body.position.y - rig.height - (rig.lastLift || 0), poseTarget, 10, dt) : poseTarget;
  rig.body.position.y = rig.height + bodyHeight + loft + jump;
  rig.lastLift = loft + jump;
  rig.body.rotation.x = weight * (strike * attack.pitch - peak * .085 +
    (rig.kind === 'hop' ? active * .04 * Math.sin(cycle * tau) : breath * .008) + stretch * .045);
  rig.body.rotation.z = weight * (.071 * lean + (airborne ? .035 * breath : .013 * active * Math.cos(cycle * tau)) +
    (lightCreature ? .035 : .015) * greet + strike * attack.lean * .53);
  rig.body.scale.y = 1 + breath * .012;
  for (const model of rig.heads) {
    model.joint.rotation.x = (model.pitch || 0) - .12 * weight * strike - .09 * greet * weight - .12 * peak + breath * .027 - stretch * .088;
    model.joint.rotation.y = (model.yaw || 0) - lean * .12 + look * .12 + breath * (.06 - active * .04);
    if (model.jaw) model.jaw.rotation.x = (model.jawRest || 0) + strike * (attack.kind === 'breath' ? .48 : .27) + peak * (lightCreature ? .12 : .045);
  }
  const gait = Math.max(THREE.MathUtils.smoothstep(active, .02, .47), Math.abs(lean) * .075);
  const pawStrike = attack.kind === 'breath' || attack.kind === 'beam' ? 0 : strike * (attack.kind === 'swipe' ? 1 : .45);
  const pawPose = { rig, activity: gait, strike: pawStrike, rest, ground, bodyPitch: rig.body.rotation.x, bodyLift: bodyHeight + loft };
  for (const paw of rig.paws) posePaw(paw, step, pawPose);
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
