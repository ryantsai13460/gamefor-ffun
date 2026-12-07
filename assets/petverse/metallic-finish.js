import * as THREE from './vendor/three/three.module.min.js';
import { petForm } from './pet-forms.js?v=20261207-1';

const tau = Math.PI * 2;
const clamp = THREE.MathUtils.clamp;
const sine = cycles => Math.sin(tau * cycles);
const fraction = value => value - Math.floor(value);
const line = (cycles, width) => Math.max(0, 1 - Math.abs(sine(cycles)) / width);

export const metalFinish = variant => petForm(variant).material;

const cobalt = new THREE.Color('#324155');
const metallicColors = {
  metallic: ['#839bab', .69],
  chrome: ['#eef6ff', .96],
  gold: ['#da963f', .90],
  diamond: ['#a9ecff', .85],
  obsidian: ['#29243f', .92],
  titanium: ['#a5c9f3', .80],
  chromatic: ['#d1bbeb', .83]
};
const properties = {
  metallic: { metalness: .89, roughness: .48, bumpScale: .020, envMapIntensity: 1.32 },
  chrome: { metalness: .995, roughness: .095, bumpScale: .0032, envMapIntensity: 1.54,
    clearcoat: .53, clearcoatRoughness: .052 },
  gold: { metalness: .95, roughness: .29, bumpScale: .018, envMapIntensity: 1.72,
    clearcoat: .44, clearcoatRoughness: .15, anisotropy: .22 },
  diamond: { metalness: .40, roughness: .21, bumpScale: .033, envMapIntensity: 1.68,
    clearcoat: .96, clearcoatRoughness: .075, iridescence: .76, iridescenceIOR: 1.56,
    iridescenceThicknessRange: [125, 440], transparent: true, opacity: .988, forceSinglePass: true },
  obsidian: { metalness: .66, roughness: .24, bumpScale: .011, envMapIntensity: 1.41,
    clearcoat: .88, clearcoatRoughness: .083, iridescence: .26, iridescenceIOR: 1.40,
    iridescenceThicknessRange: [160, 340] },
  titanium: { metalness: .83, roughness: .23, bumpScale: .016, envMapIntensity: 1.91,
    clearcoat: .85, clearcoatRoughness: .08, anisotropy: .46,
    iridescence: .16, iridescenceIOR: 1.34, iridescenceThicknessRange: [160, 280] },
  chromatic: { metalness: .68, roughness: .22, bumpScale: .020, envMapIntensity: 1.76,
    clearcoat: .82, clearcoatRoughness: .10, iridescence: .93, iridescenceIOR: 1.43,
    iridescenceThicknessRange: [125, 470] }
};

// Endgame finishes select differently etched topologies and reflection lobes from the forge recipe.
// Base tier coats keep their original anatomy-specific maps and compatible hybrid finishes.
export const isExtendedCoat = profile => Boolean(profile && profile.id !== profile.tierId);

const carvedPatterns = {
  polish: (x, y, u, v) => .23 * line(u * 4 + v * 2 + .24 * sine(v * 2), .23),
  satin: (x, y, u, v) => .39 * line(x * 2.7 + .05 * sine(y), .31),
  brushed: (x, y) => line(4 * x + .14 * sine(y), .23) * (.54 + .46 * sine(y) ** 2),
  flow: (x, y, u, v) => line(x + .42 * sine(y * .66) + .22 * sine(u * 2 - v), .23),
  circuit: (x, y) => Math.max(line(x, .16), line(y + .24 * Math.floor(x + .5), .14)) *
    (.40 + .60 * (sine(1.5 * x + .46 * y) > -.22)),
  weave: (x, y) => Math.max(line(x + .50 * sine(y), .20), .72 * line(y - .5 * sine(x), .18)),
  facets: (x, y) => {
    const u = fraction(x), v = fraction(y);
    return Math.max(Math.max(0, 1 - Math.abs(u + v - 1) * 17), .25 * (u + v < 1 ? u : v));
  },
  cracks: (x, y) => Math.max(line(x + .18 * sine(y * 1.4) + .19 * sine(x + y), .13),
    .67 * line(.36 * x + .68 * y + .24 * sine(x * .7), .12)),
  frost: (x, y) => {
    const angular = Math.atan2(fraction(x) - .5, fraction(y) - .5);
    const radius = Math.hypot(fraction(x) - .5, fraction(y) - .5);
    return Math.max(0, 1 - radius * 2.15) * (.29 + .71 * Math.max(0, Math.cos(6 * angular)) ** 7);
  },
  rings: (x, y) => line(Math.hypot(fraction(x) - .5, fraction(y) - .5) * 2.34, .19),
  stars: (x, y) => {
    const dx = Math.abs(fraction(x) - .5), dy = Math.abs(fraction(y + Math.floor(x) * .3) - .5);
    return Math.max(0, 1 - (Math.min(dx, dy) * 24 + Math.max(dx, dy) * 3.0));
  },
  nebula: (x, y, u, v) => Math.max(0, .48 + .53 * sine(u * 1.4 + v * 2 + .35 * sine(y * .4)) -
    .32 * sine(v * 2 + x * .4)) ** 1.7,
  aurora: (x, y, u, v) => Math.max(0, sine(u * 1.2 + v * 2.65 + .42 * sine(u * 1.7) + .24 * sine(v))) ** 3,
  runes: (x, y) => {
    const u = Math.abs(fraction(x) - .5), v = Math.abs(fraction(y) - .5);
    return Math.max(Math.max(0, 1 - Math.abs(u + v - .32) * 29),
      Math.max(0, 1 - u * 18) * Math.max(0, 1 - v * 4.6));
  },
  lattice: (x, y) => Math.max(line(x + y, .17), line(x - y, .12)),
  rays: (x, y, u, v) => {
    const theta = Math.atan2(u - .5, v - .5);
    return Math.max(0, Math.cos(theta * 10 + .8 * sine(x * .30))) ** 8;
  },
  leaves: (x, y) => {
    const u = fraction(x) - .5, v = fraction(y) - .5;
    const vein = Math.max(0, 1 - Math.abs(u) * 13);
    return Math.max(0, 1 - Math.hypot(u * 4.1, v * 2.6)) * (.7 + .3 * vein);
  },
  waves: (x, y) => line(y * .78 + .34 * sine(x * .62) + .14 * sine(1.2 * x), .30),
  embers: (x, y) => {
    const point = Math.hypot(fraction(x + .47 * Math.floor(y)) - .5, (fraction(y) - .5) * .7);
    return Math.max(0, 1 - 3.6 * point) ** 2 + .28 * line(y + .23 * sine(x), .19);
  },
  foil: (x, y) => {
    const fold = Math.abs(sine(x * .77 + .65 * sine(y * .45)));
    return Math.max(.67 * fold, line(y - .5 * x, .13));
  }
};

function sampleEtching(profile, motif, u, v) {
  const number = profile.number;
  const angle = (profile.rank - 5) * .038;
  const drift = .13 * sine(u * 3 + v);
  const x = (u + angle * v) * (3 + number % 5 * .53) + number * .083;
  const y = (v - angle * u) * (3.4 + number % 7 * .36) + drift + number * .058;
  const detail = clamp(motif(x, y, u, v), 0, 1);
  const grain = .50 + .50 * sine(u * (30 + number % 9) + .07 * sine(v * 3));
  const ridge = 1 - Math.abs(sine(x * .69 - y * .24));
  return [.59 - .33 * detail + .11 * grain, .72 - .18 * detail + .13 * ridge,
    .94 - .20 * detail + .035 * grain, detail ** 2 * (.44 + .029 * profile.tierRank)];
}

export function metallicCoatColor(color, variant, profile) {
  if (isExtendedCoat(profile)) {
    color.lerp(new THREE.Color(profile.appearance.baseColor), .88);
    return true;
  }
  const finish = metalFinish(variant);
  const palette = metallicColors[finish];
  if (!palette) return false;
  if (variant === 'shiny-chrome') color.lerp(new THREE.Color('#f5eaff'), .92);
  else color.lerp(new THREE.Color(palette[0]), palette[1]);
  if (finish === 'obsidian') color.lerp(cobalt, .12);
  return true;
}

const anatomyRates = {
  fur: [13, 6, .28], feathers: [8, 5, .62], scales: [8, 9, .16], skin: [6, 5, .31],
  shell: [6, 6, .11], stone: [6, 8, .20], bark: [9, 6, .52], forged: [5, 7, .07],
  alloy: [5, 7, .07], prism: [7, 8, .20], nebula: [6, 8, .25], snow: [7, 5, .43]
};

function finishSample(finish, u, v, longitudinal, crosswise, curvature) {
  const grain = .5 + .5 * sine(u * 43 + .11 * sine(v * 4) + v * curvature);
  const curve = curvature * sine(3 * u);
  if (finish === 'chrome') {
    const brushing = .5 + .5 * sine(37 * u + .19 * sine(v * 3));
    return [.56 + .15 * brushing, .42 + .24 * grain, .98, 0];
  }
  if (finish === 'metallic') {
    const brushed = .66 * grain + .34 * (.5 + .5 * sine(u * 23 + v * 3));
    const edge = line(u * longitudinal + .12 * sine(v * crosswise * .5), .17);
    return [.63 + .20 * brushed - .18 * edge, .66 + .18 * brushed + .12 * edge, .74 + .22 * (1 - edge), 0];
  }
  if (finish === 'gold') {
    const filigree = line(v * crosswise * .60 + .24 * sine(u * longitudinal * .5) + curve, .20);
    const inset = filigree * line(u * longitudinal * .43 + .14 * sine(v * 3), .36);
    return [.44 + .34 * filigree + .10 * grain, .44 + .44 * (1 - filigree), .82 + .15 * filigree, inset * .075];
  }
  if (finish === 'diamond') {
    const x = fraction(longitudinal * .68 * u + .16 * sine(v * 3));
    const y = fraction(crosswise * .68 * v + .13 * sine(u * 3));
    const face = x + y < 1;
    const slope = face ? .50 + .20 * (x - y) : .56 + .20 * (y - x);
    const facet = Math.max(0, 1 - Math.abs(1 - x - y) * 22);
    return [slope - .19 * facet, (face ? .24 : .53) + .23 * x + .22 * facet, .51 + .31 * y, facet * .23];
  }
  if (finish === 'obsidian') {
    const warp = .22 * sine(v * 3 + u * 2) + .09 * sine(u * 7 - v * 3);
    const fissure = line(u * longitudinal * .23 + v * crosswise * .34 + warp + curve, .125);
    const crossing = line(u * longitudinal * .18 - v * crosswise * .25 - .69 * warp, .09);
    const seam = Math.max(fissure, crossing * .51);
    return [.63 - .33 * seam + .025 * grain, .43 + .45 * seam + .06 * grain, .86 - .54 * seam, seam ** 2 * .68];
  }
  if (finish === 'chromatic') {
    const braid = sine(u * longitudinal * .37 + v * crosswise * .67 + .26 * sine(u * 3 - v * 2));
    const facet = Math.max(0, 1 - Math.abs(braid) * 9);
    return [.56 + .11 * braid - .22 * facet, .58 + .18 * grain + .16 * facet,
      .73 + .21 * (1 - facet), facet ** 3 * .19];
  }
  const rail = line(v * crosswise * .62 + .39 * sine(u * longitudinal * .44) * curvature, .13);
  const slot = line(u * longitudinal * .55 + .08 * sine(v * 3), .16);
  const joint = Math.max(rail, slot * .61);
  const indicator = rail * clamp((sine(u * longitudinal * .58 + .12 * sine(v * 4)) - .36) * 2.5, 0, 1);
  return [.64 + .14 * grain - .32 * joint, .54 + .11 * grain + .23 * joint, .74 + .23 * (1 - joint), indicator ** 2 * .78];
}

function finishTextures(kit, finish, anatomy, extra) {
  // An extended motif uses one paired texture in a kit even when several species wear the finish.
  const key = extra ? 'metallic-finish:forge:' + extra.id : `metallic-finish:${finish}:${anatomy}`;
  if (!kit.textures.has(key)) {
    const width = extra ? 96 : 128;
    const height = extra ? 64 : 96;
    const parameters = anatomyRates[anatomy] || anatomyRates.skin;
    const sample = extra ? (u, v) => sampleEtching(extra, carvedPatterns[extra.appearance.pattern] || carvedPatterns.polish, u, v) :
      (u, v) => finishSample(finish, u, v, ...parameters);
    const packed = new Uint8Array(width * height * 4);
    const glare = extra || Object.hasOwn(illuminated, finish) ? new Uint8Array(packed.length) : null;
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
      const [relief, roughness, metalness, light] = sample(x / width, y / height);
      const index = (y * width + x) * 4;
      packed[index] = Math.round(255 * clamp(relief, 0, 1));
      packed[index + 1] = Math.round(255 * clamp(roughness, 0, 1));
      packed[index + 2] = Math.round(255 * clamp(metalness, 0, 1));
      packed[index + 3] = 255;
      if (glare) {
        glare.fill(Math.round(255 * light), index, index + 3);
        glare[index + 3] = 255;
      }
    }
    function map(data) {
      const texture = new THREE.DataTexture(data, width, height);
      texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
      texture.minFilter = THREE.LinearMipmapLinearFilter;
      texture.magFilter = THREE.LinearFilter;
      texture.generateMipmaps = true;
      texture.needsUpdate = true;
      return texture;
    }
    kit.textures.set(key, map(packed));
    if (glare) kit.textures.set(key + ':glare', map(glare));
  }
  return { pattern: kit.textures.get(key), glow: kit.textures.get(key + ':glare') };
}

const illuminated = {
  gold: ['#ff9a27', .44],
  diamond: ['#96efff', .76],
  obsidian: ['#d358ed', .77],
  titanium: ['#94c8ff', 1.18],
  chromatic: ['#e3b7fc', .63]
};

/** Called once on a newly constructed material. Packed UV channels stay immutable and shared
 * within related creature anatomies, so a pet render never changes another pet's finish. */
export function dressMetalCoat(kit, material, variant, anatomy, forgeProfile) {
  if (isExtendedCoat(forgeProfile)) {
    const appearance = forgeProfile.appearance;
    const { pattern, glow } = finishTextures(kit, null, anatomy, forgeProfile);
    material.setValues({
      metalness: clamp(appearance.metallicIntensity, 0, 1),
      roughness: clamp(appearance.roughness, .09, .68),
      envMapIntensity: clamp(appearance.reflectionIntensity, .35, 2.5),
      bumpScale: .008 + appearance.roughness * .040,
      clearcoat: .60 + Math.min(.34, forgeProfile.tierRank * .031),
      clearcoatRoughness: .075 + appearance.roughness * .26,
      iridescence: clamp(appearance.iridescence, 0, 1),
      iridescenceIOR: 1.42 + appearance.iridescence * .25,
      iridescenceThicknessRange: [135 + forgeProfile.rank * 7, 350 + forgeProfile.tierRank * 15]
    });
    material.bumpMap = material.roughnessMap = material.metalnessMap = pattern;
    if (appearance.iridescence > .08) material.iridescenceThicknessMap = pattern;
    material.emissive.set(appearance.emissiveColor);
    material.emissiveMap = glow;
    material.emissiveIntensity = clamp(appearance.emissiveIntensity, 0, 1.55);
    return material;
  }
  const finish = metalFinish(variant);
  const profile = properties[finish];
  if (!profile) return material;
  const { pattern, glow } = finishTextures(kit, finish, anatomy);
  material.setValues(profile);
  material.bumpMap = pattern;
  material.roughnessMap = pattern;
  if (finish !== 'chrome') material.metalnessMap = pattern;
  if (finish === 'diamond' || finish === 'chromatic') material.iridescenceThicknessMap = pattern;
  if (glow && !material.emissiveMap) {
    const [color, intensity] = illuminated[finish];
    material.emissive.set(color);
    material.emissiveMap = glow;
    material.emissiveIntensity = intensity;
  }
  return material;
}

const seals = {
  metallic: { parts: 3, sweep: .72, inner: .878, outer: .940, peak: .014, speed: .36 },
  chrome: { parts: 2, sweep: .87, inner: .916, outer: .967, peak: .015, speed: .52 },
  gold: { parts: 6, sweep: .71, inner: .915, outer: .972, peak: .075, speed: .46 },
  diamond: { parts: 7, sweep: .62, inner: .914, outer: .975, peak: .080, speed: .62 },
  obsidian: { parts: 5, sweep: .56, inner: .893, outer: .949, peak: .052, speed: -.37 },
  titanium: { parts: 4, sweep: .68, inner: .892, outer: .978, peak: .035, speed: .48 },
  chromatic: { parts: 6, sweep: .68, inner: .907, outer: .982, peak: .066, speed: -.35 }
};
const spectrum = ['#f1a2e7', '#b3abff', '#74cbff', '#8fead7', '#ffe7a3', '#f7aecc'].map(value => new THREE.Color(value));

export function makeMetalSeal(kit, parent, variant, color, profile) {
  const extended = isExtendedCoat(profile);
  const finish = extended ? profile.id : metalFinish(variant);
  const config = extended ? {
    parts: 3 + (profile.number + profile.tierRank) % 5, sweep: .59 + profile.rank * .025,
    inner: .88 + profile.tierRank * .004, outer: .981, peak: .025 + profile.rank * .004,
    speed: (.21 + profile.tierRank * .027) * (profile.number & 1 ? 1 : -1)
  } : seals[finish];
  if (!config) return null;
  const key = 'finish-seal:' + finish;
  if (!kit.geometries[key]) {
    const { parts, sweep, inner, outer, peak } = config;
    const positions = [], tints = [], indices = [];
    const sections = 8;
    const colors = extended ? [profile.appearance.emissiveColor, profile.appearance.particleColor].map(value => new THREE.Color(value)) : null;
    for (let part = 0; part < parts; part++) for (let step = 0; step <= sections; step++) {
      const fraction = step / sections;
      const turn = (part + fraction * sweep) / parts * tau;
      const bulge = Math.sin(fraction * Math.PI);
      const point = Math.max(0, 1 - Math.abs(fraction - .5) * 5);
      const offset = finish === 'titanium' ? (fraction >= .25 && fraction <= .75 ? peak : 0) : peak * point;
      const radii = [inner + .014 * (1 - bulge), outer + offset];
      for (const [index, radius] of radii.entries()) {
        positions.push(Math.cos(turn) * radius, Math.sin(turn) * radius, index ? .017 * point : 0);
        const shade = .34 + .52 * bulge + index * .13;
        const tint = finish === 'chromatic' ? spectrum[part] : colors?.[part % 2];
        tints.push(shade * (tint?.r ?? 1), shade * (tint?.g ?? 1), shade * (tint?.b ?? 1));
      }
      const end = (part * (sections + 1) + step) * 2 + 1;
      if (step) indices.push(end - 3, end - 2, end, end - 3, end, end - 1);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(tints, 3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    kit.geometries[key] = geometry;
  }
  const materialKey = `finish-seal:${finish}:${color}`;
  if (!kit.materials.has(materialKey)) {
    kit.materials.set(materialKey, new THREE.MeshBasicMaterial({
      color: finish === 'chromatic' || extended ? '#ffffff' : color, vertexColors: true, transparent: true, opacity: .70,
      depthWrite: false, side: THREE.DoubleSide
    }));
  }
  const seal = kit.mesh(parent, key, kit.materials.get(materialKey), 0, .105, 0, .97, .97, 1, [-Math.PI / 2, 0, 0]);
  seal.name = `${finish} movement seal`;
  seal.userData.finishMotion = config.speed;
  return seal;
}

export function animateMetalSeal(seal, time, phase, activity, strikeAge, reducedMotion) {
  if (!seal?.visible || !seal.userData.finishMotion) return;
  const hit = strikeAge >= .13 && strikeAge < .47 ? Math.sin((strikeAge - .13) / .34 * Math.PI) : 0;
  const scale = reducedMotion ? .97 : .97 + Math.sin(time * 2.1 + phase) * .027 + hit * .13;
  seal.scale.set(scale, scale, 1);
  seal.rotation.z = reducedMotion ? 0 : time * seal.userData.finishMotion + phase + .12 * activity * hit;
}
