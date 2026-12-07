import * as THREE from './vendor/three/three.module.min.js';
import { dressMetalCoat, isExtendedCoat } from './metallic-finish.js?v=20261207-3';

const faceFeatures = /\beye(s|lid)?\b|eyelid|iris|pupil|catchlight|glint|nostril|nose pad|nose leather|mouth line|fang|tooth|teeth/i;
const magicFeatures = /breath|strike|energy|light orbit|bloom|resonance|aura|ring light|luminescent|spark|trail|beam|wick|starlight|seam/i;
const titaniumPearl = new THREE.Color('#e0ecff');
const titaniumEnergy = new THREE.Color('#96bfff');
const silverSky = new THREE.Color('#cce6fa');
const darkGlass = new THREE.Color('#302644');
const polishedSilver = new THREE.Color('#ebf6ff');
const chromaticPearl = new THREE.Color('#e4c7ff');
const preparedCoats = new WeakSet();
const clocks = new WeakMap();
const plateProfiles = {
  metallic: [.94, .18, 1.94, .36],
  chrome: [.998, .085, 1.54, .16],
  gold: [.96, .25, 1.71, .34],
  diamond: [.52, .18, 1.65, .45],
  obsidian: [.74, .20, 1.58, .27],
  titanium: [.76, .16, 1.92, .43],
  chromatic: [.57, .22, 1.58, .33]
};
const mirrorFinish = finish => finish === 'chrome' || finish === 'diamond' || finish === 'titanium';
const eyesWithin = (eyes, node) => {
  for (let part = node; part; part = part.parent) if (eyes.has(part)) return true;
  return false;
};

function surfaceClock(kit) {
  if (!clocks.has(kit)) clocks.set(kit, {
    time: { value: 0 }, strength: { value: 1 }, animation: { value: 1 }, bloom: { value: 1 }
  });
  return clocks.get(kit);
}

export function setRareFinishStrength(kit, strength) {
  surfaceClock(kit).strength.value = strength;
}

// The view-dependent bands add a local highlight without reflecting another scene or layering a second mesh.
const spectrum = `
  vec3 pvSpectrum = .56 + .35 * cos(6.2831853 * (pvWave * .43 +
    vec3(.07, .36, .70)) - pvFinishTime * .22);
`;
const polishedGlow = {
  metallic: ['.52, .68, .86', .10, .27, .13],
  chrome: ['.75, .89, 1.', .15, .53, .25],
  gold: ['1., .62, .20', .17, .49, .26],
  diamond: ['.40, .87, 1.', .18, .54, .26],
  obsidian: ['.45, .27, 1.', .045, .39, .32],
  titanium: ['.56, .79, 1.', .22, .72, .41]
};

function polishedLight(finish) {
  const [tint, base, sweep, edge] = polishedGlow[finish];
  return `totalEmissiveRadiance += vec3(${tint}) *
    (${base} + ${sweep} * pvSweep + ${edge} * pvRim * mix(.44, 1., pvFinishBloom)) * pvFinishStrength;`;
}

const finishLights = {
  metallic: polishedLight('metallic'),
  chrome: polishedLight('chrome'),
  gold: polishedLight('gold'),
  diamond: spectrum + `
    diffuseColor.rgb *= mix(vec3(.84, .95, 1.), .58 + pvSpectrum, .33 * pvRim);
    totalEmissiveRadiance += mix(vec3(.25, .82, 1.), pvSpectrum, .38) *
      (.10 * pvBand + .063 * pvRim) * pvFinishStrength;
    ${polishedLight('diamond')}
  `,
  obsidian: polishedLight('obsidian'),
  titanium: `
    diffuseColor.rgb *= mix(vec3(.80, .91, 1.), vec3(1.05, 1.05, 1.), smoothstep(-.38, .66, pvWave));
    totalEmissiveRadiance += mix(vec3(.21, .50, 1.), vec3(.82, .93, 1.), pvBand) *
      (.17 * pvBand + .105 * pvRim) * pvFinishStrength;
    ${polishedLight('titanium')}
  `,
  chromatic: spectrum + `
    diffuseColor.rgb *= .38 + pvSpectrum * mix(.88, 1.10, pvRim);
    totalEmissiveRadiance += pvSpectrum * (.13 * pvBand + .17 * pvRim + .11) * pvFinishStrength;
  `,
  shiny: `
    totalEmissiveRadiance += diffuseColor.rgb * (.13 * pvBand * pvRim + .10 * pvRim) * pvFinishStrength;
  `
};

const engravedLight = `
  float pvFinishRelief = texture2D(bumpMap, vBumpMapUv).r;
  float pvEtch = 1. - smoothstep(.31, .61, pvFinishRelief);
  diffuseColor.rgb *= 1. - .39 * pvEtch;
  float pvPatternMotion = cos(pvFinishRecipe.x * pvWave - pvFinishTime * pvFinishRecipe.y + pvFinishRecipe.z);
  float pvTravel = pow(.5 + .5 * mix(.12, pvPatternMotion, pvFinishAnimation), 3.0);
  vec3 pvIridescence = .7 + .3 * cos(vec3(0., 2.1, 4.2) + pvWave * 3.3 - pvFinishTime * .34);
  vec3 pvMetalLight = mix(pvFinishTint, pvFinishTint * pvIridescence + .15 * pvIridescence, pvFinishRefraction);
  float pvRimEnergy = pvRim * pvFinishPower.y;
  float pvFocusedGlow = pvFinishPower.x * (.08 + .37 * pvTravel * pvFinishPower.z)
    + pvRimEnergy * (.27 + .55 * pvFinishBloom * pvFinishPower.w);
  totalEmissiveRadiance += pvMetalLight * pvFocusedGlow * (1. - .35 * pvEtch) * pvFinishStrength;
`;
const extendedUniforms = `uniform vec3 pvFinishTint;
  uniform vec4 pvFinishPower;
  uniform vec3 pvFinishRecipe;
  uniform float pvFinishRefraction;`;

function movingFinish(kit, material, finish, profile) {
  const original = material.onBeforeCompile;
  const key = material.customProgramCacheKey();
  const clock = surfaceClock(kit);
  const extended = isExtendedCoat(profile);
  const appearance = profile?.appearance;
  const values = extended ? {
    pvFinishTint: { value: new THREE.Color(appearance.emissiveColor) },
    pvFinishPower: { value: new THREE.Vector4(clamp(appearance.emissiveIntensity, 0, 1.60),
      clamp(appearance.edgeGlow, 0, 1.35), clamp(appearance.sweep, 0, 1.5), clamp(appearance.bloom, 0, 1.55)) },
    pvFinishRecipe: { value: new THREE.Vector3(3.5 + profile.number % 7 * .5,
      clamp(appearance.animationSpeed, .08, 1.4) * 1.10, profile.number * .41) },
    pvFinishRefraction: { value: clamp(appearance.iridescence, 0, 1) }
  } : null;
  material.customProgramCacheKey = () => key + ':rare-coat:' + (extended ? 'forge' : finish);
  material.onBeforeCompile = function (shader, renderer) {
    original.call(this, shader, renderer);
    shader.uniforms.pvFinishTime = clock.time;
    shader.uniforms.pvFinishStrength = clock.strength;
    shader.uniforms.pvFinishAnimation = clock.animation;
    shader.uniforms.pvFinishBloom = clock.bloom;
    if (values) Object.assign(shader.uniforms, values);
    shader.vertexShader = 'varying vec3 vPvSurface;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvPvSurface = position;');
    shader.fragmentShader = 'varying vec3 vPvSurface;\nuniform float pvFinishTime;\nuniform float pvFinishStrength;\n' +
      'uniform float pvFinishAnimation;\nuniform float pvFinishBloom;\n' + (extended ? extendedUniforms + '\n' : '') +
      shader.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        vec3 pvView = normalize(vViewPosition + vec3(0., 0., .00001));
        float pvFacing = clamp(dot(normal, pvView), 0., 1.);
        float pvRim = pow(1. - pvFacing, 3.5);
        float pvWave = dot(vPvSurface, vec3(.56, .82, -.44)) + .58 * normal.x + .35 * normal.y;
        float pvBand = pow(.5 + .5 * cos(4.2 * pvWave - 1.14 * pvFinishTime), 10.) * pvFinishAnimation;
        // A broad, slow-moving highlight leaves room for the darker reflection underneath.
        float pvSweep = pow(.5 + .5 * cos(3.1 * pvWave - .78 * pvFinishTime), 3.) * pvFinishAnimation;
        ${extended ? engravedLight : finishLights[finish]}
      `);
  };
}

export function finishRareAnatomy(pet, kit, { material, shiny, forgeProfile }, hue, shell) {
  const extended = isExtendedCoat(forgeProfile);
  const properties = plateProfiles[material] || (extended ? plateProfiles[forgeProfile.tierId] || plateProfiles.metallic : null);
  if (!properties && !shiny) return;
  const eyes = new Set(pet.userData.eyes || []);
  const result = new Map();
  pet.traverse(node => {
    const source = node.material;
    if (!node.isMesh || !source?.isMeshStandardMaterial || faceFeatures.test(node.name) || magicFeatures.test(node.name) ||
      eyesWithin(eyes, node) || node.userData.bloom ||
      (source.emissiveIntensity > .28 && source.emissive.getHex() !== 0 && !source.map && !source.envMap)) return;
    const isCoat = source === shell || source.name.startsWith('Petverse ');
    if (!properties && !isCoat && !sheenFeature.test(node.name)) return;
    if (!result.has(source)) result.set(source, extended ? forgeAnatomy(kit, source, forgeProfile, hue, isCoat) :
      properties ? isCoat ? reflectCoat(kit, source, material) : polishAccent(kit, source, material, hue, properties) :
        shinyCoat(kit, source));
    node.material = result.get(source);
  });
}

function forgeAnatomy(kit, source, profile, hue, isCoat) {
  const key = `forge-anatomy:${source.id}:${profile.id}:${hue.getHexString()}`;
  if (kit.materials.has(key)) return kit.materials.get(key);
  const surface = source.isMeshPhysicalMaterial && isCoat ? source.clone() :
    new THREE.MeshPhysicalMaterial({ color: source.color, map: source.map, side: source.side, vertexColors: source.vertexColors });
  surface.onBeforeCompile = source.onBeforeCompile;
  if (isCoat) surface.color.copy(hue);
  else surface.color.lerp(hue, .71).lerp(new THREE.Color(profile.appearance.particleColor), .11);
  surface.name = (source.name || 'Petverse anatomy') + ' · ' + profile.name;
  dressMetalCoat(kit, surface, null, null, profile);
  kit.registerRareGlow(surface, surface.emissiveIntensity * (isCoat ? 1 : .52));
  kit.dressMetalMaterial(surface, profile.appearance.reflectionIntensity >= 1.8);
  movingFinish(kit, surface, profile.tierId, profile);
  kit.materials.set(key, surface);
  return surface;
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
    material.color.lerp(titaniumPearl, .46);
    material.envMapIntensity = 1.92;
    material.emissive.copy(titaniumEnergy);
    kit.registerRareGlow(material, material.emissiveMap ? 1.28 : .072);
  } else if (finish === 'chromatic') {
    material.color.lerp(chromaticPearl, .29);
    kit.registerRareGlow(material, material.emissiveMap ? .71 : .08);
  } else if (material.emissiveMap) kit.registerRareGlow(material, material.emissiveIntensity);
  if (Object.hasOwn(polishedGlow, finish)) {
    material.roughness *= .82;
    material.bumpScale *= .52;
    material.envMapIntensity *= 1.12;
  }
  kit.dressMetalMaterial(material, mirrorFinish(finish));
  movingFinish(kit, material, finish);
  return material;
}

function polishAccent(kit, source, finish, hue, [metalness, roughness, envMapIntensity, pigment]) {
  const name = `polished-anatomy:${source.id}:${finish}:${hue.getHexString()}`;
  if (kit.materials.has(name)) return kit.materials.get(name);
  const accent = source.clone();
  const color = source.color.clone().lerp(hue, 1 - pigment);
  if (finish === 'metallic') color.lerp(silverSky, .16);
  if (finish === 'chrome') color.lerp(polishedSilver, .40);
  if (finish === 'obsidian') color.lerp(darkGlass, .34);
  if (finish === 'titanium') color.lerp(titaniumPearl, .23);
  if (finish === 'chromatic') color.lerp(chromaticPearl, .22);
  accent.color.copy(color);
  accent.emissiveIntensity = source.envMap || source.emissiveIntensity === 1 ? 0 : source.emissiveIntensity * .72;
  accent.metalness = metalness;
  const luminous = Object.hasOwn(polishedGlow, finish);
  accent.roughness = luminous ? roughness * .86 : roughness;
  if (luminous) accent.bumpScale *= .52;
  accent.envMapIntensity = luminous ? envMapIntensity * 1.12 : envMapIntensity;
  accent.flatShading = false;
  if (finish === 'titanium') {
    accent.emissive.copy(titaniumEnergy);
    kit.registerRareGlow(accent, .076);
  }
  kit.dressMetalMaterial(accent, mirrorFinish(finish));
  movingFinish(kit, accent, finish);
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
  if (source.customProgramCacheKey !== THREE.Material.prototype.customProgramCacheKey) {
    shimmer.customProgramCacheKey = source.customProgramCacheKey;
  }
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
  movingFinish(kit, shimmer, 'shiny');
  kit.materials.set(name, shimmer);
  return shimmer;
}

const tau = Math.PI * 2;
const clamp = THREE.MathUtils.clamp;
const ordinaryCapacity = 18;
const giantCapacity = 24;
const bonusCapacity = 6;
const metallicCapacity = 5;
const quality = { low: .39, medium: .67, high: 1 };
const effectsLife = new WeakMap();
const palette = (...colors) => colors.map(color => new THREE.Color(color));
const typeColors = {
  metallic: palette('#c9efff', '#e4eff9', '#a6b7dc'),
  chrome: palette('#e9faff', '#d9edff', '#fcfdff'),
  gold: palette('#ffe0a2', '#ffeec5', '#e8a153'),
  diamond: palette('#b4ffff', '#b6b3fb', '#f4c1ec'),
  obsidian: palette('#e49dfd', '#959fff', '#b479fa'),
  titanium: palette('#b9e0ff', '#f7fbff', '#81b7ff'),
  chromatic: palette('#fac3f7', '#9edaff', '#b7f7d4', '#ffdaa2', '#b5acff', '#ffb8bc')
};
const auras = {
  shiny: { palette: palette('#ffd36f', '#fff3bc', '#ffb07e'), length: 1, brightness: 1, radius: 1, core: .11 },
  chrome: { palette: typeColors.chrome, length: 1.18, brightness: 1.13, radius: 1.12, core: .15, halo: 2 },
  gold: { palette: typeColors.gold, length: 1.19, brightness: 1.16, radius: 1.12, core: .17, halo: 2 },
  diamond: { palette: typeColors.diamond, length: 1.22, brightness: 1.20, radius: 1.15, core: .17, halo: 2 },
  obsidian: { palette: typeColors.obsidian, length: 1.17, brightness: 1.13, radius: 1.12, core: .12, halo: 2 },
  metallic: { palette: typeColors.metallic, length: 1.36, brightness: 1.15, radius: 1.12, core: .23 },
  titanium: { palette: typeColors.titanium, length: 1.45, brightness: 1.20, radius: 1.21, core: .20, halo: 4 },
  chromatic: { palette: typeColors.chromatic, length: 1.45, brightness: 1.15, radius: 1.26, core: .22, halo: 4 }
};
const rarityMotes = { rare: 2, epic: 3, legendary: 4, mythic: 5, exalted: 6, celestial: 6, ethereal: 6, primordial: 6 };
const forgeAuras = new Map();
const prismaticMotifs = new Set(['aurora', 'facets', 'nebula']);
const silhouettes = {
  polish: .96, satin: .13, brushed: 1.1, flow: 4, circuit: 3, weave: 1.1, facets: 2, cracks: 1.1, frost: 5,
  rings: 3, stars: .97, nebula: 4, aurora: 4, runes: 2, lattice: 3, rays: 5, leaves: 2, waves: 3, embers: 4, foil: 2
};
const forgeTrails = {
  spark: { length: .44, lift: .15, breadth: .76, shape: 1.14, fade: 1 },
  mist: { length: .60, lift: .32, breadth: 1.26, shape: -.4, fade: .68 },
  comet: { length: 1.03, lift: .11, breadth: 1.05, shape: 4, fade: .88 },
  flare: { length: .83, lift: .24, breadth: 1.13, shape: 5, fade: .96 }
};

function forgeAura(profile) {
  if (!forgeAuras.has(profile.id)) {
    const { emissiveColor, particleColor, pattern, sparkleDensity, bloom, animationSpeed, trail, iridescence } = profile.appearance;
    const prismatic = iridescence > .64 && prismaticMotifs.has(pattern);
    const colors = palette(particleColor, emissiveColor, '#f0f6ff');
    if (prismatic) colors.push(...typeColors.chromatic.map(color => color.clone().lerp(colors[0], .57)));
    forgeAuras.set(profile.id, {
      palette: colors, length: 1 + profile.rank * .035,
      brightness: .96 + .042 * profile.tierRank,
      radius: 1.01 + profile.rank * .016,
      count: Math.round(clamp(5 + sparkleDensity * 10 + profile.tierRank * .30, 6, 22)),
      animation: clamp(animationSpeed, .10, 1.15),
      trail: forgeTrails[trail],
      core: .085 + clamp(bloom, 0, 1.5) * .052,
      halo: profile.tierRank >= 7 ? 3 : 2,
      shape: silhouettes[pattern] ?? .95,
      spectrum: prismatic
    });
  }
  return forgeAuras.get(profile.id);
}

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
        float rays = (1.0 - smoothstep(.015, .17, min(p.x, p.y))) *
          (1.0 - smoothstep(.03, .91, max(p.x, p.y)));
        float shape = vGlitter < 0.0 ? fog : mix(.52 * fog + .48 * core, .10 * fog + .31 * core + .59 * rays, clamp(vGlitter, 0., 1.));
        if (vGlitter > 1.6 && vGlitter < 2.5) {
          // Crystal shards and runes have a sharp faceted outline.
          shape = 1.0 - smoothstep(.24, .84, (p.x + p.y) * .92);
        } else if (vGlitter > 2.5 && vGlitter < 3.5) {
          shape = .80 * (1.0 - smoothstep(.07, .27, abs(.52 - radius))) + .20 * core;
        } else if (vGlitter > 3.5 && vGlitter < 4.5) {
          float tapered = length(vec2(p.x * 2.3, p.y * .78));
          shape = pow(max(0., 1. - tapered), 2.) + .15 * rays;
        } else if (vGlitter > 4.5) {
          float spokes = pow(abs(cos(3. * atan(p.y, p.x))), 12.);
          shape = .35 * core + .65 * spokes * (1. - smoothstep(.08, .88, radius));
        }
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
  const count = (traits.giant ? giantCapacity : ordinaryCapacity) + bonusCapacity + metallicCapacity;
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
    anchors: glintAnchors(pet, metallicCapacity), inverse, point: new THREE.Vector3(), color: new THREE.Color()
  };
  effectsLife.set(pet, frame);
  return frame;
}

function motesColor(frame, colors, index, time, chromatic) {
  if (!chromatic) return colors[index % colors.length];
  const at = index + Math.max(0, time) * .17;
  const step = Math.floor(at);
  return frame.color.copy(colors[step % colors.length]).lerp(colors[(step + 1) % colors.length], at - step);
}

function moveAura(frame, index, traits, profile, time, phase, alpha, activity, impact, scale) {
  const season = phaseAt(index + 1);
  const motif = phaseAt(index + 11);
  const clock = time * (profile.animation || 1);
  const cycle = (season + clock * weighted(motif, .13, .19)) % 1;
  const angle = index * 2.39996 + clock * weighted(season, .42, .76) + phase;
  const level = traits.shiny ? (rarityMotes[traits.rarity] || 0) / bonusCapacity : 0;
  const spread = 1 + impact * .30;
  const radius = weighted(motif, .46, .66) * spread * profile.radius;
  const { center, size, pos, tint, diameter, glitter } = frame;
  const length = Math.max(size.x, size.z * .64, .66);
  const height = Math.max(.55, size.y);
  const x = center.x + Math.cos(angle) * Math.min(length, 1.95) * radius;
  const trail = activity > .12 && motif > .39 ? profile.trail : null;
  const tail = trail ? trail.length * (.32 + season) : .31;
  const drift = activity * motif * tail;
  const z = center.z + Math.sin(angle) * Math.max(.64, size.z) * radius - drift;
  const y = center.y + (cycle - .49) * height * weighted(season, .80, 1.11) + impact * .12 + drift * (trail?.lift || 0);
  const color = motesColor(frame, profile.palette, index, time, traits.material === 'chromatic' || profile.spectrum);
  const fade = Math.sin(Math.PI * cycle) ** 1.5;
  pos.setXYZ(index, x, y, z);
  tint.setXYZ(index, color.r, color.g, color.b);
  frame.alpha.setX(index, Math.min(.92, alpha * profile.brightness * fade * weighted(motif, .45, .85) * (trail?.fade ?? 1)));
  diameter.setX(index, scale * weighted(season, traits.giant ? 22 : 15, traits.giant ? 49 : 35) *
    (.58 + .42 * fade) * profile.length * (1 + .09 * level) * (trail?.breadth ?? 1));
  const shape = motif > (profile.brightness > 1 ? .28 : .54 - .22 * level) ? profile.shape ?? .95 : .08;
  glitter.setX(index, trail?.shape ?? shape);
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
  frame.alpha.setX(index, opacity * (.21 + .09 * impact));
  diameter.setX(index, scale * (116 + 18 * impact));
  glitter.setX(index, -1);
}

function moveGlint(frame, index, renderIndex, traits, profile, time, phase, alpha, activity, impact, scale) {
  const { point, center, size, anchors, inverse, pos, tint, diameter, glitter } = frame;
  const season = .23 * index;
  const curve = ((time * (.37 + .07 * activity) + season + phase) % 1 + 1) % 1;
  const sweep = Math.sin(Math.PI * curve) ** 5;
  const anchor = anchors[index];
  if (anchor) point.copy(anchor.spot).applyMatrix4(anchor.node.matrixWorld).applyMatrix4(inverse);
  else point.set(center.x + Math.sin(index * 2.7) * size.x * .43, center.y + size.y * .28, center.z + size.z * .23);
  const color = motesColor(frame, profile.palette, index, time, traits.material === 'chromatic' || profile.spectrum);
  pos.setXYZ(renderIndex, point.x, point.y, point.z);
  tint.setXYZ(renderIndex, color.r, color.g, color.b);
  frame.alpha.setX(renderIndex, alpha * (.12 + sweep * .61 + impact * .14));
  diameter.setX(renderIndex, scale * (10 + sweep * 34 + impact * 6));
  glitter.setX(renderIndex, profile.shape ?? .98);
}

export function animateRareAppearance(pet, kit, traits, time, options, petBounds) {
  const { appearanceEffects, activity, strikeAge, celebration, reducedMotion } = options;
  const resting = reducedMotion || appearanceEffects?.reducedFlash;
  const clock = resting ? 0 : time;
  const surface = surfaceClock(kit);
  surface.time.value = clock;
  surface.animation.value = resting ? .30 : 1;
  surface.bloom.value = appearanceEffects?.bloom === false ? 0 : resting ? .26 :
    appearanceEffects?.quality === 'ultra' ? 1.18 : appearanceEffects?.quality === 'low' ? .52 : 1;
  let frame = effectsLife.get(pet);
  const detail = quality[appearanceEffects?.particles] || 0;
  const amount = appearanceEffects?.intensity;
  const intensity = clamp(Number.isFinite(amount) ? amount : 1, 0, 1) * detail;
  const shiny = intensity && traits.shiny && appearanceEffects.shine;
  const extended = isExtendedCoat(traits.forgeProfile);
  const metal = intensity && (extended || Object.hasOwn(typeColors, traits.material)) && appearanceEffects.metalGlints;
  if (!shiny && !metal) {
    if (frame) frame.points.visible = false;
    return;
  }
  if (!frame) frame = initialize(pet, kit, traits, petBounds(pet));
  const polishAura = metal && (extended || Object.hasOwn(auras, traits.material));
  const profile = extended && metal ? forgeAura(traits.forgeProfile) :
    auras[polishAura || (shiny && traits.material === 'chrome') ? traits.material : 'shiny'];
  const capacity = (traits.giant ? giantCapacity : ordinaryCapacity) + (shiny && !reducedMotion ? rarityMotes[traits.rarity] || 0 : 0);
  const auraCapacity = profile.count || (shiny || traits.giant || ['metallic', 'titanium', 'chromatic'].includes(traits.material) ? capacity : 8);
  const count = shiny || polishAura ? Math.ceil(auraCapacity * (resting ? .19 : detail)) : 0;
  const glints = metal ? Math.ceil(metallicCapacity * (resting ? .20 : detail)) : 0;
  const phase = pet.userData.facePhase || 0;
  const strike = !resting && strikeAge > .14 && strikeAge < .68 ? Math.sin(Math.PI * (strikeAge - .14) / .54) : 0;
  const bloom = Math.max(strike, resting ? 0 : .72 * clamp(celebration, 0, 1));
  const scale = clamp(pet.scale.x, .7, traits.giant ? 3.55 : 2.15);
  const opacity = intensity * (resting ? .57 : 1);
  const travel = resting || appearanceEffects?.trails === false ? 0 : activity;
  frame.points.visible = true;
  frame.geometry.setDrawRange(0, count + glints);
  if (glints) {
    pet.updateWorldMatrix(true, true);
    frame.inverse.copy(pet.matrixWorld).invert();
  }
  const haloLimit = appearanceEffects?.bloom === false ? 0 : detail >= quality.medium && !resting ? profile.halo || 1 : 1;
  const halos = Math.min(count, haloLimit);
  const motes = count - halos;
  for (let index = 0; index < motes; index++) moveAura(frame, index, traits, profile, clock, phase, opacity, travel, bloom, scale);
  for (let lobe = 0; lobe < halos - 1; lobe++) rimHalo(frame, motes + lobe, lobe, profile, clock, opacity, bloom, scale);
  if (halos) glowCore(frame, count - 1, profile, opacity, bloom, scale);
  for (let index = 0; index < glints; index++) moveGlint(frame, index, index + count, traits, profile, clock, phase, opacity, travel, bloom, scale);
  for (const key of ['pos', 'tint', 'alpha', 'diameter', 'glitter']) frame[key].needsUpdate = true;
}
