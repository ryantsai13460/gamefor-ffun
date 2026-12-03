import * as THREE from './vendor/three/three.module.min.js';

const profiles = Object.freeze({
  twigpup: ['fur', .031],
  thimblehare: ['fur', .026],
  budfinch: ['feathers', .028],
  mosswhisker: ['fur', .035],
  puddlepop: ['scales', .021],
  plumhop: ['scales', .010],
  sundrop: ['stone', .032],
  kiteroot: ['feathers', .021],
  embercoil: ['scales', .047],
  'aurora-skein': ['scales', .030],
  'basalt-hydra': ['scales', .040],
  'vermilion-plume': ['feathers', .039],
  'daystar-phoenix': ['feathers', .037],
  daybreak: ['bark', .045],
  'snowdrift-fox': ['fur', .030],
  forgeheart: ['forged', .032]
});

const finishes = {
  scales(x, y) {
    const band = y * 8;
    const column = x * 10 + Math.floor(band) * .5;
    const point = Math.abs(column - Math.floor(column) - .5) * 2;
    const line = band - Math.floor(band) - .32 * point ** 2;
    const seam = Math.exp(-((Math.sin(Math.PI * line) * 10) ** 2));
    return .58 + .21 * Math.sin(Math.PI * line) ** 2 - .44 * seam;
  },
  feathers(x, y) {
    const lane = x * 8;
    const center = lane - Math.floor(lane) - .5;
    const shaft = Math.exp(-((center * 13) ** 2));
    const vane = Math.cos(Math.PI * 2 * (y * 8 + Math.abs(center) * 1.7));
    return .48 + .17 * shaft + .13 * vane * (1 - shaft);
  },
  bark(x, y) {
    const flow = Math.sin(Math.PI * 2 * y * 2 + .8 * Math.sin(Math.PI * 2 * x * 4));
    const grain = x * 11 + .24 * flow + .043 * Math.cos(y * Math.PI * 2 * 5);
    return .26 + .48 * Math.abs(Math.sin(Math.PI * grain)) ** .65;
  },
  fur(x, y) {
    const tuft = Math.cos(Math.PI * 2 * (x * 18 + .14 * Math.sin(Math.PI * 2 * y * 6)));
    return .50 + .11 * tuft + .11 * Math.sin((x * 12 + y * 9) * Math.PI * 2);
  },
  stone(x, y) {
    const layers = Math.sin((x * 5 + y * 17) * Math.PI * 2);
    const crystals = Math.sin(x * 12 * Math.PI * 2) * Math.sin(y * 15 * Math.PI * 2);
    return .46 + .12 * layers + .15 * Math.abs(crystals);
  },
  forged(x, y) {
    const family = Math.sin((x * 16 + y * 2) * Math.PI * 2);
    const tool = Math.sin((x * 26 - y * 4) * Math.PI * 2);
    return .56 + .043 * family + .026 * tool;
  }
};

const coats = {
  fur: ['pup', 'hare', 'cat', 'bear', 'fox', 'deer', 'otter', 'stoat', 'lynx', 'ibex', 'yak', 'porcupine',
    'bell-fawn', 'rose-hedgehog', 'vine-tapir', 'sand-cat', 'wind-gazelle', 'snow-marmot', 'glacier-muskox', 'avalanche-ram'],
  feathers: ['bird', 'magpie', 'hummingbird', 'owl', 'phoenix', 'moth', 'iris-moth', 'mesa-griffin', 'canopy-toucan', 'ice-tern'],
  scales: ['dragon', 'petal-drake', 'rime-wyrm', 'hydra', 'jade-serpent', 'gecko', 'dune-skink', 'seahorse', 'turtle', 'armadillo'],
  skin: ['axolotl', 'frog', 'salamander', 'manta', 'octopus', 'slug', 'canopy-treefrog'],
  shell: ['beetle', 'crab', 'blossom-bee', 'orchid-mantis', 'sun-scarab']
};

const profileByShape = new Map(Object.entries(coats).flatMap(([finish, shapes]) => shapes.map(shape => [shape, finish])));
const reliefScale = { fur: .023, feathers: .023, scales: .031, skin: .011, shell: .024 };
const tau = 2 * Math.PI;
const unit = (value, min = 0, max = 1) => THREE.MathUtils.clamp(value, min, max);
const fraction = value => value - Math.floor(value);
const topology = {
  skin: (u, v) => .48 + .10 * Math.sin(tau * (u * 17 + .4 * Math.sin(v * tau * 7))) +
    .06 * Math.cos(tau * (v * 23 - u * 11)),
  shell: (u, v) => .49 + .12 * Math.cos(tau * (u * 10 + .55 * Math.cos(v * tau * 3))) +
    .09 * Math.sin(tau * (v * 13 + u * 9))
};

function signedPhase(speciesId) {
  let hash = 2166136261;
  for (const letter of speciesId) hash = Math.imul(hash ^ letter.charCodeAt(0), 16777619);
  return hash >>> 0;
}

function patternAt(pattern, u, v, offset, scale) {
  const sin = (x, y, phase = 0) => Math.sin(tau * (u * x + v * y + phase));
  if (pattern === 'spot') {
    const y = v * (4 + scale);
    const ux = fraction(u * (5 + scale) + Math.floor(y) * .5 + offset) - .5;
    const vy = fraction(y + offset * .6) - .5;
    return unit(1 - Math.hypot(ux, vy * 1.14) * 4);
  }
  if (pattern === 'wave') return unit((sin(3 + scale, 0, offset + .38 * sin(0, 3)) - .45) * 1.7);
  if (pattern === 'stripe') return unit((sin(0, 4 + scale, offset + .36 * sin(2, 0)) - .31) * 1.2);
  if (pattern === 'band') return unit((sin(0, 2, offset + .095 * sin(3, 0)) - .38) * 1.42);
  if (pattern === 'speckle') {
    const grain = sin(17 + scale, 23, offset) * sin(21, -14 - scale, offset);
    return unit((grain - .62) * 2.7);
  }
  const drift = sin(2, 3, offset) * .55 + sin(-5, 4, offset * .72) * .28 + sin(9, -4, offset) * .17;
  return unit((drift - .05) * 1.3);
}

function texture(pixels, width, height, color = false) {
  const map = new THREE.DataTexture(pixels, width, height);
  if (color) map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.magFilter = THREE.LinearFilter;
  map.generateMipmaps = true;
  map.needsUpdate = true;
  return map;
}

function speciesMaps(kit, spec, finish) {
  const colorKey = 'coat-color:' + spec.id;
  const reliefKey = 'coat-relief:' + spec.id;
  if (kit.textures.has(colorKey)) return [kit.textures.get(colorKey), kit.textures.get(reliefKey)];
  const width = 128;
  const height = 64;
  const color = new Uint8Array(width * height * 4);
  const relief = new Uint8Array(color.length);
  const seed = signedPhase(spec.id);
  const offset = seed / 0x100000000;
  const scale = (seed >>> 8) % 3;
  const pattern = spec.appearance?.pattern || ['patch', 'stripe', 'spot', 'wave'][seed % 4];
  const grain = finishes[finish] || topology[finish];
  for (let y = 0; y < height; y++) {
    const v = y / height;
    for (let x = 0; x < width; x++) {
      const u = x / width;
      const n = .5 + .5 * Math.sin(tau * (u * 19 + v * 11 + offset));
      const reliefValue = grain(u, v);
      const visibleMark = patternAt(pattern, u, v, offset, scale);
      const back = .5 + .5 * Math.sin(tau * (u + offset * .25));
      const furGrain = .94 + .12 * reliefValue;
      const depth = furGrain * (1 - .16 * back - visibleMark * (finish === 'skin' ? .12 : .24));
      const index = (y * width + x) * 4;
      color.set([255 * unit(depth + n * .021), 255 * unit(depth - .035 * visibleMark),
        255 * unit(depth + .050 * visibleMark), 255], index);
      const bump = 255 * unit(reliefValue * .86 + n * .05 + visibleMark * .08);
      relief.set([bump, bump, bump, 255], index);
    }
  }
  const map = texture(color, width, height, true);
  const bump = texture(relief, width, height);
  kit.textures.set(colorKey, map);
  kit.textures.set(reliefKey, bump);
  return [map, bump];
}

function finishMap(kit, style) {
  const key = 'worked-metal:' + style;
  if (kit.textures.has(key)) return kit.textures.get(key);
  const width = 128;
  const height = 64;
  const pixels = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const u = x / width, v = y / height;
    const scratch = .5 + .5 * Math.cos(u * tau * 43 + Math.cos(v * tau * 8) * .22);
    const line = v * 5 + .17 * Math.cos(u * tau * 3);
    const scroll = Math.sin(line * tau + .6 * Math.sin(u * tau * 8));
    const etched = unit((Math.abs(scroll) - .933) * 15);
    const facets = Math.abs(Math.sin(tau * (4 * u + 6 * v)));
    const value = style === 'engraved' ? .74 + scratch * .05 - etched * .35 :
      style === 'mineral' ? .64 + facets * .22 - etched * .16 :
        style === 'energy' ? etched * unit((Math.cos(u * tau * 5) - .08) * 4) * .64 :
        .79 + scratch * .16 - (style === 'titanium' ? etched * .15 : 0);
    pixels.set([value * 255, value * 255, value * 255, 255], (y * width + x) * 4);
  }
  const map = texture(pixels, width, height);
  kit.textures.set(key, map);
  return map;
}

export function creatureSurface(kit, spec, variant, base) {
  if (spec.family || spec.seasonMonth || !spec.id) return base;
  const native = profileByShape.get(spec.shape) || 'skin';
  const [finish, scale] = profiles[spec.id] || [native, reliefScale[native]];
  const key = `surface:${spec.id}:${variant}`;
  if (kit.materials.has(key)) return kit.materials.get(key);
  const chrome = variant === 'chrome' || variant === 'shiny-chrome';
  const titanium = variant === 'titanium' || variant === 'giant-titanium';
  const gold = variant === 'gold';
  const mineral = variant === 'diamond' || variant === 'obsidian';
  const metallic = chrome || gold || titanium || variant === 'metallic';
  const [map, bump] = speciesMaps(kit, spec, finish);
  const material = mineral ? new THREE.MeshPhysicalMaterial({
    color: base.color, envMap: base.envMap, envMapIntensity: variant === 'diamond' ? 1.43 : 1.14,
    metalness: variant === 'diamond' ? .31 : .41, roughness: variant === 'diamond' ? .18 : .24,
    clearcoat: .68, clearcoatRoughness: .16, iridescence: variant === 'diamond' ? .50 : .17,
    iridescenceThicknessRange: [180, 385], iridescenceIOR: 1.45,
    transparent: variant === 'diamond', opacity: variant === 'diamond' ? .93 : 1, forceSinglePass: true,
    emissive: variant === 'diamond' ? '#54acdf' : '#7e3ca8', emissiveIntensity: variant === 'diamond' ? .065 : .10
  }) : base.clone();
  material.name = `Petverse ${spec.id} ${finish} coat`;
  material.map = map;
  material.bumpMap = chrome ? finishMap(kit, 'polished') : gold ? finishMap(kit, 'engraved') :
    titanium ? finishMap(kit, 'titanium') : mineral ? finishMap(kit, 'mineral') : bump;
  material.bumpScale = chrome ? .004 : gold ? .022 : mineral ? .024 : titanium ? .028 : metallic ? .017 : scale;
  if (titanium) {
    material.roughness = .27;
    material.emissive.set('#45e4d3');
    material.emissiveMap = finishMap(kit, 'energy');
    material.emissiveIntensity = .43;
  }
  if (!metallic && !mineral) {
    material.roughness = finish === 'fur' ? .83 : finish === 'feathers' ? .69 : finish === 'skin' ? .49 : .61;
  }
  kit.materials.set(key, material);
  return material;
}
