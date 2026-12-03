import * as THREE from './vendor/three/three.module.min.js';

const groups = {
  breath: ['dragon', 'wyvern', 'serpent', 'leviathan', 'jade-serpent', 'petal-drake', 'rime-wyrm', 'seahorse', 'axolotl', 'hydra'],
  swoop: ['bird', 'owl', 'magpie', 'hummingbird', 'manta', 'canopy-toucan', 'ice-tern', 'mesa-griffin', 'griffin', 'phoenix', 'dove', 'parrot'],
  swipe: ['fox', 'wolf', 'lion', 'tiger', 'cat', 'lynx', 'stoat', 'sand-cat', 'pup', 'otter'],
  sting: ['moth', 'butterfly', 'iris-moth', 'orchid-mantis', 'blossom-bee', 'beetle', 'sun-scarab', 'crab'],
  slam: ['bear', 'yak', 'turtle', 'armadillo', 'porcupine', 'deer', 'stag', 'kirin', 'guardian', 'ibex', 'vine-tapir', 'glacier-muskox', 'avalanche-ram', 'wind-gazelle']
};
const profileByShape = new Map(Object.entries(groups).flatMap(([name, shapes]) => shapes.map(shape => [shape, name])));

const styles = Object.freeze({
  beam: { duration: .43, lift: .04, pitch: -.08, lean: 0, light: '#a4f1ff', edge: '#5d9ed6' },
  breath: { duration: .42, lift: .04, pitch: -.15, lean: 0, light: '#ffc276', edge: '#ee7962' },
  swoop: { duration: .32, lift: .20, pitch: .30, lean: .12, light: '#def2ff', edge: '#8dcbe4' },
  swipe: { duration: .28, lift: .07, pitch: -.10, lean: -.21, light: '#ffe0a0', edge: '#cb886a' },
  sting: { duration: .27, lift: .10, pitch: .25, lean: .08, light: '#f9d0fb', edge: '#c481dc' },
  slam: { duration: .39, lift: .14, pitch: .22, lean: .035, light: '#f9da9d', edge: '#e5a477' },
  leap: { duration: .34, lift: .29, pitch: .16, lean: -.07, light: '#e7f9bb', edge: '#a8db8e' }
});
const rush = name => name === 'swoop' || name === 'leap';
const stopped = Object.freeze({ lift: 0, pitch: 0, lean: 0, strength: 0 });
const limit = (n, lo, hi) => Math.max(lo, Math.min(n, hi));
const position = new THREE.Vector3();
const direction = new THREE.Vector3();
const up = new THREE.Vector3(0, 1, 0);

export function companionAttackStyle(spec) {
  const kind = spec.family === 'mechanical' ? 'beam' : profileByShape.get(spec.shape) || 'leap';
  return { kind, ...styles[kind] };
}

// strikeAge starts when farming records a hit. Lead with the impact and recover gradually.
export function strikeMotion(age, duration = .43) {
  if (!(age >= 0 && age < duration)) return 0;
  const progress = age / duration;
  const impact = .08 + .92 * THREE.MathUtils.smoothstep(progress, 0, .16);
  return impact * (1 - THREE.MathUtils.smoothstep(progress, .49, 1));
}

export function companionAttackProfile(spec, variant) {
  const style = companionAttackStyle(spec);
  const { kind } = style;
  const titanium = variant === 'titanium' || variant === 'giant-titanium';
  const heavy = titanium || variant === 'giant';
  return {
    kind, heavy, style,
    duration: heavy ? style.duration + .10 : style.duration,
    light: titanium ? '#cbfff7' : variant === 'giant' ? '#fff0bb' : spec.family === 'galaxy' ? '#e2c0ff' : style.light,
    edge: titanium ? '#72d7ff' : variant === 'giant' ? '#eda968' : spec.family === 'galaxy' ? '#b68ff2' : style.edge
  };
}

export function companionStrikePose(pet, age, reducedMotion = false) {
  const profile = pet.userData.attackProfile;
  if (reducedMotion || !profile || !(age >= 0 && age < profile.duration)) return stopped;
  const { kind, style, heavy, duration } = profile;
  const progress = age / duration;
  const pulse = strikeMotion(age, duration);
  const impact = Math.pow(pulse, heavy ? .7 : 1.30);
  const weight = heavy ? .73 : 1;
  const tilt = rush(kind) ? -.46 + 1.46 * THREE.MathUtils.smoothstep(progress, .16, .54) : 1;
  return {
    lift: style.lift * (rush(kind) ? pulse : impact) * weight,
    pitch: style.pitch * impact * tilt * weight,
    lean: style.lean * impact * weight,
    strength: impact
  };
}

// A curved, pointed ribbon avoids the box silhouette of a cross or generic line.
function arc(kit) {
  if (kit.geometries.strikeArc) return kit.geometries.strikeArc;
  const positions = [];
  const faces = [];
  for (let index = 0; index <= 18; index++) {
    const progress = index / 18;
    const angle = .22 + progress * 2.39;
    const taper = Math.sin(progress * Math.PI) ** .7;
    const radius = .79 + progress * .18;
    const width = .13 * taper;
    for (const side of [-1, 1]) positions.push(Math.cos(angle) * (radius + side * width),
      Math.sin(angle) * (radius + side * width), Math.sin(progress * Math.PI) * .14);
    if (!index) continue;
    const corner = index * 2;
    faces.push(corner - 2, corner - 1, corner, corner - 1, corner + 1, corner);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(faces);
  geometry.computeVertexNormals();
  return kit.geometries.strikeArc = geometry;
}

function finish(hue) {
  return new THREE.MeshBasicMaterial({ color: hue, side: THREE.DoubleSide, depthWrite: false, transparent: true,
    opacity: 0 });
}

function buildEffect(pet, kit, profile) {
  const group = new THREE.Group();
  group.name = 'companion-strike-' + profile.kind;
  const { kind, light, edge, heavy } = profile;
  const bright = finish(light);
  const trim = finish(edge);
  const ringFade = kind === 'slam' || heavy ? finish(edge) : null;
  const ring = ringFade ? new THREE.Mesh(kit.geometries.ring, ringFade) : null;
  if (ring) {
    ring.rotation.x = -Math.PI / 2;
    ring.userData.ownedStrikeMaterial = true;
    group.add(ring);
  }
  const count = kind === 'beam' ? 3 : kind === 'breath' ? 6 : kind === 'swipe' ? 2 : kind === 'slam' ? 5 : 3;
  const geometry = kind === 'swipe' || kind === 'swoop' ? arc(kit) : kit.geometries.gem;
  const shards = Array.from({ length: count }, (_, index) => {
    const part = new THREE.Mesh(geometry, index % 2 ? trim : bright);
    if (index < 2) part.userData.ownedStrikeMaterial = true;
    if ((heavy || kind === 'breath') && index < 2) part.userData.bloom = light;
    group.add(part);
    return part;
  });
  pet.add(group);
  const lance = kind === 'beam' ? new THREE.Mesh(kit.geometries.beam, bright) : null;
  if (lance) {
    lance.userData.bloom = light;
    group.add(lance);
  }
  return { group, shards, ring, lance, bright, trim, ringFade };
}

function attackOrigin(pet, group, kind) {
  const rig = pet.userData.featuredRig;
  const source = kind === 'beam' ? rig?.cores?.[0]?.core || rig?.core
    : rig?.jaw || rig?.heads?.find(head => head.jaw)?.jaw || rig?.head || rig?.heads?.[0]?.head;
  if (!source?.isObject3D) return position.set(0, .92, .41);
  source.getWorldPosition(position);
  group.worldToLocal(position);
  position.z += kind === 'breath' ? .11 : .06;
  return position;
}

export function animateStrikeEffect(pet, kit, { strikeAge, strikeDistance, strikeHeading, attackEffects, reducedMotion }) {
  const profile = pet.userData.attackProfile;
  const pulse = companionStrikePose(pet, strikeAge, reducedMotion);
  let effect = pet.userData.strikeEffect;
  if (!attackEffects || pulse.strength <= 0) {
    if (effect) effect.group.visible = false;
    return;
  }
  effect ||= pet.userData.strikeEffect = buildEffect(pet, kit, profile);
  const { group, shards, ring, lance, bright, trim, ringFade } = effect;
  const { kind, heavy, duration } = profile;
  const progress = strikeAge / duration;
  const scale = pet.scale.x;
  const reach = limit((strikeDistance ?? 1.35) / scale, .35, 3.25);
  const amount = Math.pow(pulse.strength, .76) * (heavy ? .93 : 1);
  const clear = THREE.MathUtils.smoothstep(progress, 0, .12) * (1 - THREE.MathUtils.smoothstep(progress, .51, 1));
  bright.opacity = clear * .80;
  trim.opacity = clear * .64;
  group.visible = true;
  group.rotation.y = Number.isFinite(strikeHeading) ? strikeHeading - pet.rotation.y : 0;
  const origin = kind === 'beam' || kind === 'breath' ? attackOrigin(pet, group, kind) : null;
  if (lance) {
    direction.set(0, .34, Math.max(reach, origin.z + .27)).sub(origin);
    const length = direction.length();
    lance.position.copy(origin).addScaledVector(direction, .5);
    lance.quaternion.setFromUnitVectors(up, direction.normalize());
    lance.scale.set(.026 * amount, length * (.8 + .2 * amount), .026 * amount);
  }

  for (const [index, part] of shards.entries()) {
    const side = index % 2 ? -1 : 1;
    const lead = limit((progress - index * .034) / .69, 0, 1);
    const time = 1 - (1 - lead) ** 2;
    if (kind === 'breath') {
      const trail = Math.sin(index * 2.39) * time;
      part.position.set(origin.x * (1 - time) + trail * .23, THREE.MathUtils.lerp(origin.y, .32, time) + side * .06,
        THREE.MathUtils.lerp(origin.z, Math.max(reach, origin.z + .31), time));
      part.rotation.set(time * 4, index * .9, index);
      part.scale.set(.065 * amount, .074 * amount, (.24 + time * .10) * amount);
    } else if (kind === 'swipe' || kind === 'swoop') {
      const offset = kind === 'swoop' ? side * .24 : side * (.09 + progress * .15);
      part.position.set(offset, .62 + side * .1 + (kind === 'swoop' ? .22 * (1 - progress) : 0),
        reach * (.64 + progress * .25) - index * .09);
      part.rotation.set(-.18 + progress * .62, side * .34, side * .47 - progress * 1.46);
      part.scale.set((.42 - index * .058) * amount, .27 * amount, .26 * amount);
    } else {
      const angle = index * 2.39;
      const spread = (kind === 'slam' ? .42 : .18) * time;
      part.position.set(Math.cos(angle) * spread, .22 + Math.sin(time * Math.PI) * .29 + index * .04,
        .38 + (reach - .38) * (kind === 'sting' ? Math.min(1, time * 1.6) : time));
      part.rotation.set(.52 + .25 * time, angle, progress * 3);
      part.scale.set(.073 * amount, (kind === 'sting' ? .27 : .12) * amount, .081 * amount);
    }
  }
  if (ring) {
    // Oversized pets produce a larger ground pulse while retaining their own species attack.
    const span = (heavy ? .30 : .18) + progress * (heavy ? .71 : .51);
    ring.position.set(0, .10 + .05 * progress, reach * .7);
    ring.scale.set(span, span, Math.max(.13, amount * .6));
    ringFade.opacity = THREE.MathUtils.smoothstep(progress, .04, .24) * (1 - THREE.MathUtils.smoothstep(progress, .34, .95)) * .58;
    ring.visible = ringFade.opacity > .005;
  }
}
