import * as THREE from './vendor/three/three.module.min.js';

const faceFeatures = /\beye(s|lid)?\b|eyelid|iris|pupil|catchlight|glint|nostril|nose pad|nose leather|mouth line|fang|tooth|teeth/i;
const magicFeatures = /breath|strike|energy|light orbit|bloom|resonance|aura|ring light|luminescent|spark|trail|beam|wick|starlight|seam/i;
const titaniumPearl = new THREE.Color('#ecffff');
const titaniumEnergy = new THREE.Color('#93ffef');
const silverSky = new THREE.Color('#cce6fa');
const preparedCoats = new WeakSet();
const plateProfiles = {
  metallic: [.94, .18, 1.94, .36],
  chrome: [.998, .085, 1.54, .16],
  gold: [.96, .25, 1.71, .34],
  diamond: [.52, .18, 1.65, .39],
  obsidian: [.82, .20, 1.48, .26],
  titanium: [.77, .19, 2.08, .31]
};
const eyesWithin = (eyes, node) => {
  for (let part = node; part; part = part.parent) if (eyes.has(part)) return true;
  return false;
};

export function finishRareAnatomy(pet, kit, { material, shiny }, hue, shell) {
  const properties = plateProfiles[material];
  if (!properties && !shiny) return;
  const eyes = new Set(pet.userData.eyes || []);
  const result = new Map();
  pet.traverse(node => {
    const source = node.material;
    if (!node.isMesh || !source?.isMeshStandardMaterial || faceFeatures.test(node.name) || magicFeatures.test(node.name) ||
      eyesWithin(eyes, node) || node.userData.bloom ||
      (source.emissiveIntensity > .28 && source.emissive.getHex() !== 0 && !source.map && !source.envMap)) return;
    const isCoat = source === shell || source.name.startsWith('Petverse ');
    if (!properties && !isCoat) return;
    if (!result.has(source)) result.set(source, properties ? isCoat ? reflectCoat(kit, source, material) :
      polishAccent(kit, source, material, hue, properties) : shinyCoat(kit, source));
    node.material = result.get(source);
  });
}

function reflectCoat(kit, material, finish) {
  if (preparedCoats.has(material)) return material;
  preparedCoats.add(material);
  if (finish === 'metallic') {
    material.color.lerp(silverSky, .19);
    material.envMapIntensity = 1.90;
    material.roughness = Math.min(material.roughness, .33);
    material.clearcoat = Math.max(material.clearcoat || 0, .55);
    material.clearcoatRoughness = .12;
    material.emissive.copy(silverSky);
    kit.registerRareGlow(material, .095);
  } else if (finish === 'titanium') {
    material.color.lerp(titaniumPearl, .70);
    material.metalness = Math.min(material.metalness, .76);
    material.envMapIntensity = 2.10;
    material.roughness = .22;
    material.clearcoat = .88;
    material.clearcoatRoughness = .078;
    material.emissive.copy(titaniumEnergy);
    kit.registerRareGlow(material, material.emissiveMap ? 2.05 : .21);
  }
  kit.dressMetalMaterial(material, finish === 'chrome' || finish === 'diamond' || finish === 'titanium');
  return material;
}

function polishAccent(kit, source, finish, hue, [metalness, roughness, envMapIntensity, pigment]) {
  const name = `polished-anatomy:${source.id}:${finish}:${hue.getHexString()}`;
  if (kit.materials.has(name)) return kit.materials.get(name);
  const accent = source.clone();
  const color = source.color.clone().lerp(hue, 1 - pigment);
  if (finish === 'metallic') color.lerp(silverSky, .16);
  if (finish === 'chrome') color.lerp(new THREE.Color('#ebf6ff'), .42);
  if (finish === 'obsidian') color.lerp(new THREE.Color('#302745'), .35);
  if (finish === 'titanium') color.lerp(titaniumPearl, .58);
  accent.color.copy(color);
  accent.emissiveIntensity = source.envMap || source.emissiveIntensity === 1 ? 0 : source.emissiveIntensity * .72;
  accent.metalness = metalness;
  accent.roughness = roughness;
  accent.envMapIntensity = envMapIntensity;
  accent.flatShading = false;
  if (finish === 'titanium') {
    accent.emissive.copy(titaniumEnergy);
    kit.registerRareGlow(accent, .19);
  }
  kit.dressMetalMaterial(accent, finish === 'chrome' || finish === 'diamond' || finish === 'titanium');
  kit.materials.set(name, accent);
  return accent;
}

function shinyCoat(kit, source) {
  const name = 'shimmering-coat:' + source.id;
  if (kit.materials.has(name)) return kit.materials.get(name);
  const shimmer = source.isMeshPhysicalMaterial ? source.clone() : new THREE.MeshPhysicalMaterial({
    name: source.name, color: source.color, map: source.map, side: source.side,
    vertexColors: source.vertexColors, bumpMap: source.bumpMap, bumpScale: source.bumpScale
  });
  shimmer.onBeforeCompile = source.onBeforeCompile;
  shimmer.roughness = .51;
  shimmer.envMapIntensity = 1.12;
  shimmer.clearcoat = .71;
  shimmer.clearcoatRoughness = .18;
  shimmer.iridescence = .47;
  shimmer.iridescenceIOR = 1.38;
  shimmer.iridescenceThicknessRange = [115, 330];
  shimmer.sheen = .40;
  shimmer.sheenColor.copy(source.color).lerp(new THREE.Color('#fff3b8'), .7);
  shimmer.sheenRoughness = .56;
  kit.dressMetalMaterial(shimmer, false);
  kit.materials.set(name, shimmer);
  return shimmer;
}

const tau = Math.PI * 2;
const clamp = THREE.MathUtils.clamp;
const ordinaryCapacity = 18;
const giantCapacity = 24;
const metallicCapacity = 5;
const quality = { low: .39, medium: .67, high: 1 };
const effectsLife = new WeakMap();
const typeColor = {
  metallic: new THREE.Color('#c9efff'),
  chrome: new THREE.Color('#e9faff'),
  gold: new THREE.Color('#ffe0a2'),
  diamond: new THREE.Color('#b4ffff'),
  obsidian: new THREE.Color('#f0adff'),
  titanium: new THREE.Color('#9af7e3')
};
const goldAura = [new THREE.Color('#ffd36f'), new THREE.Color('#fff3bc'), new THREE.Color('#ffb07e')];
const chromeAura = [new THREE.Color('#e9baff'), new THREE.Color('#ffedce'), new THREE.Color('#bcd9ff')];
const metalAura = [new THREE.Color('#c6f2ff'), new THREE.Color('#fffaf0'), new THREE.Color('#9ac5ff')];
const titaniumAura = [new THREE.Color('#c4ffff'), new THREE.Color('#efffff'), new THREE.Color('#8dffe6')];
const auras = {
  shiny: { palette: goldAura, length: 1, brightness: 1, radius: 1, core: .14 },
  chrome: { palette: chromeAura, length: 1, brightness: 1, radius: 1, core: .14 },
  metallic: { palette: metalAura, length: 1.46, brightness: 1.18, radius: 1.12, core: .28 },
  titanium: { palette: titaniumAura, length: 1.57, brightness: 1.22, radius: 1.16, core: .37, halo: 4 }
};

function pointMaterial(kit) {
  const key = 'rare-companion-aura';
  if (kit.materials.has(key)) return kit.materials.get(key);
  const material = new THREE.ShaderMaterial({
    name: 'Soft glints and aura motes',
    transparent: true,
    depthWrite: false,
    uniforms: {},
    vertexShader: `
      attribute vec3 tint;
      attribute float alpha;
      attribute float size;
      attribute float glitter;
      varying vec3 vTint;
      varying float vAlpha;
      varying float vGlitter;
      void main() {
        vTint = tint;
        vAlpha = alpha;
        vGlitter = glitter;
        vec4 view = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * view;
        gl_PointSize = clamp(size * projectionMatrix[1][1] / max(-view.z, 1.0), 1.25, glitter < 0.0 ? 46.0 : 19.0);
      }
    `,
    fragmentShader: `
      varying vec3 vTint;
      varying float vAlpha;
      varying float vGlitter;
      void main() {
        vec2 p = abs(gl_PointCoord - .5) * 2.0;
        float radius = length(p);
        float fog = pow(max(0.0, 1.0 - radius), 2.3);
        float core = 1.0 - smoothstep(.08, .45, radius);
        float rays = (1.0 - smoothstep(.025, .23, min(p.x, p.y))) *
          (1.0 - smoothstep(.04, .92, max(p.x, p.y)));
        float shape = vGlitter < 0.0 ? fog : mix(.42 * fog + .58 * core, .18 * fog + .42 * core + .40 * rays, vGlitter);
        if (vAlpha * shape < .002) discard;
        gl_FragColor = vec4(vTint, vAlpha * shape);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });
  kit.materials.set(key, material);
  return material;
}

function attribute(geometry, name, count, itemSize) {
  const value = new THREE.BufferAttribute(new Float32Array(count * itemSize), itemSize).setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute(name, value);
  return value;
}

const weighted = (number, low, high) => low + number * (high - low);
const phaseAt = index => (index * .61803398875) % 1;
const sheenFeature = /crown|plume|skull|cranium|mantle|torso|flank|tail|shoulder|shins?|wing|horn|rump|carapace/i;

function glintAnchors(pet, count) {
  const meshes = [];
  pet.traverseVisible(node => {
    if (node.isMesh && sheenFeature.test(node.name) && !magicFeatures.test(node.name) && node.geometry.attributes.normal &&
      node.geometry.attributes.position && !node.isInstancedMesh && !node.isSkinnedMesh) meshes.push(node);
  });
  return Array.from({ length: count }, (_, index) => {
    const node = meshes[Math.floor(meshes.length * phaseAt(index + 1))];
    if (!node) return null;
    const { position, normal } = node.geometry.attributes;
    const start = Math.floor(position.count * phaseAt(index + 3));
    let cursor = start;
    for (let tries = 0; tries < 32 && (normal.getY(cursor) < .10 || normal.getZ(cursor) < -.20); tries++) {
      cursor = (start + tries * 19 + 1) % position.count;
    }
    return { node, spot: new THREE.Vector3().fromBufferAttribute(position, cursor)
      .addScaledVector(new THREE.Vector3().fromBufferAttribute(normal, cursor), .02) };
  });
}

function initialize(pet, kit, traits, bounds) {
  const count = (traits.giant ? giantCapacity : ordinaryCapacity) + metallicCapacity;
  const geometry = new THREE.BufferGeometry();
  const points = new THREE.Points(geometry, pointMaterial(kit));
  // Per-companion buffers have a specific lifetime even while the material is shared.
  points.userData.ownedAppearance = true;
  points.name = 'Rare companion glow and moving glints';
  points.frustumCulled = false;
  points.renderOrder = 5;
  pet.add(points);
  const inverse = new THREE.Matrix4().copy(pet.matrixWorld).invert();
  bounds.applyMatrix4(inverse);
  const size = bounds.getSize(new THREE.Vector3());
  const center = bounds.getCenter(new THREE.Vector3());
  const frame = {
    points, geometry, center, size,
    pos: attribute(geometry, 'position', count, 3),
    tint: attribute(geometry, 'tint', count, 3),
    alpha: attribute(geometry, 'alpha', count, 1),
    diameter: attribute(geometry, 'size', count, 1),
    glitter: attribute(geometry, 'glitter', count, 1),
    anchors: glintAnchors(pet, metallicCapacity), inverse, point: new THREE.Vector3()
  };
  effectsLife.set(pet, frame);
  return frame;
}

function moveAura(frame, index, traits, profile, time, phase, alpha, activity, impact, scale) {
  const season = phaseAt(index + 1);
  const motif = phaseAt(index + 11);
  const cycle = (season + time * weighted(motif, .13, .19)) % 1;
  const angle = index * 2.39996 + time * weighted(season, .42, .76) + phase;
  const spread = 1 + impact * .30;
  const radius = weighted(motif, .46, .66) * spread * profile.radius;
  const { center, size, pos, tint, diameter, glitter } = frame;
  const length = Math.max(size.x, size.z * .64, .66);
  const height = Math.max(.55, size.y);
  const x = center.x + Math.cos(angle) * Math.min(length, 1.95) * radius;
  const z = center.z + Math.sin(angle) * Math.max(.64, size.z) * radius - activity * motif * .31;
  const y = center.y + (cycle - .49) * height * weighted(season, .80, 1.11) + impact * .12;
  const color = profile.palette[index % 3];
  const fade = Math.sin(Math.PI * cycle) ** 1.5;
  pos.setXYZ(index, x, y, z);
  tint.setXYZ(index, color.r, color.g, color.b);
  frame.alpha.setX(index, Math.min(.92, alpha * profile.brightness * fade * weighted(motif, .45, .85)));
  diameter.setX(index, scale * weighted(season, traits.giant ? 22 : 15, traits.giant ? 49 : 35) *
    (.58 + .42 * fade) * profile.length);
  glitter.setX(index, motif > (profile.brightness > 1 ? .28 : .47) ? .95 : .08);
}

function glowCore(frame, index, profile, opacity, impact, scale) {
  const { center, size, pos, tint, diameter, glitter } = frame;
  const color = profile.palette[0];
  pos.setXYZ(index, center.x, center.y + size.y * (profile.radius > 1 ? .33 : .18), center.z);
  tint.setXYZ(index, color.r, color.g, color.b);
  frame.alpha.setX(index, opacity * (profile.core + .12 * impact));
  diameter.setX(index, scale * (94 + 22 * impact) * profile.length);
  glitter.setX(index, -1);
}

function rimHalo(frame, index, lobe, profile, time, opacity, impact, scale) {
  const { center, size, pos, tint, diameter, glitter } = frame;
  const travel = lobe * tau / 3 + time * .38;
  const radius = .49 + .09 * impact;
  const color = profile.palette[lobe % profile.palette.length];
  pos.setXYZ(index, center.x + Math.cos(travel) * Math.max(size.x, .65) * radius,
    center.y + size.y * (.28 + Math.sin(travel * 2) * .15),
    center.z + Math.sin(travel) * Math.max(size.z, .7) * radius);
  tint.setXYZ(index, color.r, color.g, color.b);
  frame.alpha.setX(index, opacity * (.35 + .10 * impact));
  diameter.setX(index, scale * (129 + 21 * impact));
  glitter.setX(index, -1);
}

function moveGlint(frame, index, renderIndex, traits, time, phase, alpha, activity, impact, scale) {
  const { point, center, size, anchors, inverse, pos, tint, diameter, glitter } = frame;
  const season = .23 * index;
  const curve = ((time * (.37 + .07 * activity) + season + phase) % 1 + 1) % 1;
  const sweep = Math.sin(Math.PI * curve) ** 5;
  const anchor = anchors[index];
  if (anchor) point.copy(anchor.spot).applyMatrix4(anchor.node.matrixWorld).applyMatrix4(inverse);
  else point.set(center.x + Math.sin(index * 2.7) * size.x * .43, center.y + size.y * .28, center.z + size.z * .23);
  const color = typeColor[traits.material];
  pos.setXYZ(renderIndex, point.x, point.y, point.z);
  tint.setXYZ(renderIndex, color.r, color.g, color.b);
  frame.alpha.setX(renderIndex, alpha * (.12 + sweep * .61 + impact * .14));
  diameter.setX(renderIndex, scale * (10 + sweep * 34 + impact * 6));
  glitter.setX(renderIndex, .98);
}

export function animateRareAppearance(pet, kit, traits, time, options, petBounds) {
  const { appearanceEffects, activity, strikeAge, celebration, reducedMotion } = options;
  let frame = effectsLife.get(pet);
  const detail = quality[appearanceEffects?.particles] || 0;
  const amount = appearanceEffects?.intensity;
  const intensity = clamp(Number.isFinite(amount) ? amount : 1, 0, 1) * detail;
  const shiny = intensity && traits.shiny && appearanceEffects.shine;
  const metal = intensity && Object.hasOwn(typeColor, traits.material) && appearanceEffects.metalGlints;
  if (!shiny && !metal) {
    if (frame) frame.points.visible = false;
    return;
  }
  if (!frame) frame = initialize(pet, kit, traits, petBounds(pet));
  const polishAura = metal && (traits.material === 'metallic' || traits.material === 'titanium');
  const profile = auras[polishAura || (shiny && traits.material === 'chrome') ? traits.material : 'shiny'];
  const count = shiny || polishAura ? Math.ceil((traits.giant ? giantCapacity : ordinaryCapacity) * (reducedMotion ? .19 : detail)) : 0;
  const glints = metal ? Math.ceil(metallicCapacity * (reducedMotion ? .20 : detail)) : 0;
  const phase = pet.userData.facePhase || 0;
  const clock = reducedMotion ? 0 : time;
  const strike = !reducedMotion && strikeAge > .14 && strikeAge < .68 ? Math.sin(Math.PI * (strikeAge - .14) / .54) : 0;
  const bloom = Math.max(strike, reducedMotion ? 0 : .72 * clamp(celebration, 0, 1));
  const scale = clamp(pet.scale.x, .7, traits.giant ? 3.55 : 2.15);
  const opacity = intensity * (reducedMotion ? .57 : 1);
  const travel = reducedMotion ? 0 : activity;
  frame.points.visible = true;
  frame.geometry.setDrawRange(0, count + glints);
  if (glints) {
    pet.updateWorldMatrix(true, true);
    frame.inverse.copy(pet.matrixWorld).invert();
  }
  const haloLimit = detail >= quality.medium && !reducedMotion ? profile.halo || 1 : 1;
  const halos = Math.min(count, haloLimit);
  const motes = count - halos;
  for (let index = 0; index < motes; index++) moveAura(frame, index, traits, profile, clock, phase, opacity, travel, bloom, scale);
  for (let lobe = 0; lobe < halos - 1; lobe++) rimHalo(frame, motes + lobe, lobe, profile, clock, opacity, bloom, scale);
  if (halos) glowCore(frame, count - 1, profile, opacity, bloom, scale);
  for (let index = 0; index < glints; index++) moveGlint(frame, index, index + count, traits, clock, phase, opacity, travel, bloom, scale);
  for (const key of ['pos', 'tint', 'alpha', 'diameter', 'glitter']) frame[key].needsUpdate = true;
}
