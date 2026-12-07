import * as THREE from './vendor/three/three.module.min.js';
import { dressMetalCoat, metalFinish } from './metallic-finish.js?v=20261207-1';

const tau = 2 * Math.PI;
const families = {
  mechanical: ['#7694ad', '#a2e5ed', 'alloy'],
  chromatic: ['#ebe1ff', '#e3fbfc', 'prism'],
  galaxy: ['#6354a0', '#edc7ff', 'nebula'],
  elemental: ['#75697f', '#e9fac5', 'scale'],
  ancient: ['#587c6b', '#c8d0b0', 'stone'],
  spectral: ['#847cdb', '#e1f1ff', 'mist'],
  celestial: ['#a2a7dd', '#ffe5ae', 'strata'],
  void: ['#4d375e', '#da99fa', 'vein'],
  dream: ['#b193c5', '#fce6e8', 'mist'],
  infinity: ['#695c9c', '#ffedb4', 'nebula'],
  seasonal: ['#bb9ba5', '#ffe4b2', 'strata']
};
const recipe = {
  gingerbread: ['#b37347', '#ffe0bd', 'biscuit'],
  'candy-cane': ['#fff5e9', '#fff3cb', 'peppermint'],
  peppermint: ['#f2e7e9', '#f9d2b5', 'peppermint'],
  snowman: ['#e7effe', '#ff9da4', 'snow'],
  frost: ['#96bfd9', '#f2ead8', 'snow'],
  nutcracker: ['#8c3651', '#ffd894', 'alloy'],
  'tree-guardian': ['#3c7f64', '#ffcf8c', 'strata'],
  'hot-chocolate': ['#79505c', '#ffddca', 'biscuit'],
  pumpkin: ['#d07d50', '#ffe892', 'strata']
};

export function creatureRecipe(spec) {
  const identity = `${spec.name || ''} ${spec.anatomyDetail || ''}`.toLowerCase();
  if (/gingerbread/.test(identity)) return 'gingerbread';
  if (/candy[ -]cane/.test(identity)) return 'candy-cane';
  if (/peppermint/.test(identity)) return 'peppermint';
  if (/snowman/.test(identity)) return 'snowman';
  if (/nutcracker/.test(identity)) return 'nutcracker';
  if (/christmas tree/.test(identity)) return 'tree-guardian';
  if (/hot[ -]chocolate/.test(identity)) return 'hot-chocolate';
  if (/pumpkin/.test(identity)) return 'pumpkin';
  if (/frost reindeer|snowflake griffin|titanium winter dragon/.test(identity)) return 'frost';
  return null;
}

const fract = value => value - Math.floor(value);
const band = (value, sharpness) => Math.max(0, 1 - sharpness * Math.abs(value));
const noise = (x, y) => fract(Math.sin(x * 127.1 + y * 311.7) * 43758.5453);

function depthAt(pattern, u, v, grain) {
  const wave = Math.sin(tau * (u * 3 + .18 * Math.sin(v * tau * 3)));
  if (pattern === 'scale') return .4 + .32 * Math.abs(Math.sin(tau * (v * 5 + .32 * wave)));
  if (pattern === 'biscuit') return .46 + .32 * grain + .10 * wave;
  if (pattern === 'snow') return .75 + .22 * grain;
  if (pattern === 'peppermint') return .54 + .08 * wave;
  if (pattern === 'alloy') return .53 + .18 * Math.abs(Math.sin(tau * (u * 13 + v * 2))) + .20 * band(Math.sin(tau * v * 2), 9);
  if (pattern === 'stone') return .45 + .15 * grain + .21 * wave;
  if (pattern === 'vein') return .48 + .38 * band(Math.sin(tau * (v * 3 + wave * .3)), 3);
  if (pattern === 'prism') return .54 + .20 * band(Math.sin(tau * (u * 4 + v * 6)), 2);
  return .52 + .19 * Math.sin(tau * (v * 3 + .25 * wave));
}

function sampledMap(kit, pattern, channel) {
  const key = `family-surface:${channel}:${pattern}`;
  if (kit.textures.has(key)) return kit.textures.get(key);
  const width = 128;
  const height = 64;
  const data = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const u = x / width;
    const v = y / height;
    const grain = noise(x, y);
    const depth = depthAt(pattern, u, v, grain);
    let rgb;
    if (channel === 'bump') {
      rgb = Array(3).fill(255 * depth);
    } else if (channel === 'emission') {
      const star = grain > .988 ? 180 + grain * 70 : 0;
      const cloud = 28 * Math.max(0, Math.cos(tau * (v * 2 + .16 * Math.sin(u * tau * 2)))) ** 3;
      rgb = [star + cloud, star * .92 + cloud * .40, star * .99 + cloud * .96];
    } else if (pattern === 'peppermint') {
      const stripe = Math.sin(tau * (u * 3 + v * 4));
      rgb = stripe > .36 ? [222, 64, 92] : stripe > .16 ? [247, 166, 169] : [255, 239, 228];
    } else if (pattern === 'nebula' || pattern === 'chrome-nebula') {
      const sweep = Math.max(0, Math.cos(tau * (v * 1.5 + .20 * Math.cos(u * tau)))) ** 2;
      const star = grain > .989 ? 116 : grain > .976 ? 47 : 0;
      const silver = pattern === 'chrome-nebula' ? 104 : 0;
      rgb = [44 + silver + sweep * 86 + star, 48 + silver + sweep * 42 + star, 97 + silver + sweep * 95 + star];
    } else if (pattern === 'prism') {
      rgb = [217 + 31 * Math.cos(u * tau), 215 + 32 * Math.cos(tau * (u + .36)),
        224 + 24 * Math.cos(tau * (u + .60 + v * .25))];
    } else {
      rgb = [155 + depth * 94, 149 + depth * 98, 158 + depth * 90];
    }
    data.set([...rgb.map(value => Math.min(255, value)), 255], (y * width + x) * 4);
  }
  const texture = new THREE.DataTexture(data, width, height);
  if (channel === 'color') texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  kit.textures.set(key, texture);
  return texture;
}

function coat(kit, color, pattern, materialVariant, topology) {
  const chrome = ['chrome', 'shiny-chrome'].includes(materialVariant);
  const finish = metalFinish(materialVariant);
  const alloy = pattern === 'alloy' || ['metallic', 'gold', 'titanium', 'chromatic'].includes(finish);
  const gem = materialVariant === 'diamond';
  const glass = materialVariant === 'obsidian';
  const prism = pattern === 'prism' || gem;
  const nebulous = pattern === 'nebula';
  const key = `family-coat:${color.getHexString()}:${pattern}:${materialVariant}:${topology}`;
  if (kit.materials.has(key)) return kit.materials.get(key);
  const mirror = kit.steel('#f2f7ff', true, chrome || gem);
  const starlight = nebulous && !['gold', 'diamond', 'obsidian', 'titanium', 'chromatic'].includes(finish);
  const material = new THREE.MeshPhysicalMaterial({
    color, roughness: chrome ? .061 : glass ? .22 : alloy ? .32 : prism ? .26 : pattern === 'peppermint' ? .30 : .56,
    metalness: chrome ? .99 : glass ? .27 : alloy ? .72 : prism ? .38 : .05,
    envMap: mirror.envMap, envMapIntensity: chrome ? 1.43 : alloy ? 1.30 : prism ? 1.1 : .58,
    iridescence: prism ? .74 : chrome ? .16 : 0, iridescenceIOR: 1.35,
    iridescenceThicknessRange: [190, 390], clearcoat: prism || chrome ? .59 : glass ? .44 : .15,
    clearcoatRoughness: .19, side: THREE.DoubleSide,
    map: sampledMap(kit, chrome && nebulous ? 'chrome-nebula' : pattern, 'color'),
    bumpMap: sampledMap(kit, chrome ? 'alloy' : gem ? 'prism' : glass ? 'vein' : pattern, 'bump'),
    bumpScale: chrome ? .003 : alloy ? .015 : .029,
    emissive: nebulous ? '#f2deff' : color,
    emissiveIntensity: nebulous ? .60 : .04,
    emissiveMap: starlight ? sampledMap(kit, pattern, 'emission') : null,
    transparent: pattern === 'mist' && materialVariant === 'normal', forceSinglePass: true,
    opacity: pattern === 'mist' && materialVariant === 'normal' ? .94 : 1
  });
  material.name = `Petverse ${pattern} ${materialVariant} coat`;
  dressMetalCoat(kit, material, materialVariant, topology);
  if (starlight) animateStarlight(material);
  kit.materials.set(key, material);
  return material;
}

function animateStarlight(material) {
  const clock = { value: 0 };
  material.userData.starlight = clock;
  material.onBeforeCompile = shader => {
    shader.uniforms.petverseStarTime = clock;
    shader.fragmentShader = 'uniform float petverseStarTime;\n' + shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>
       totalEmissiveRadiance *= .82 + .23 * sin(1.4 * petverseStarTime +
         53.0 * vEmissiveMapUv.x + 35.0 * vEmissiveMapUv.y);`);
  };
}

export function specialPalette(spec, variant, kit, base) {
  const theme = creatureRecipe(spec);
  const family = spec.family || 'seasonal';
  const [defaultColor, defaultAccent, feature] = recipe[theme] || families[family] || families.seasonal;
  const plain = variant === 'normal' || variant === 'giant';
  const natural = new THREE.Color(theme ? defaultColor : spec.color || defaultColor);
  const color = (plain ? natural : base.hue.clone()).lerp(new THREE.Color(defaultColor), plain ? .31 : .04);
  const accent = materialAccent(base, variant, theme ? defaultAccent : spec.accent || defaultAccent);
  const alloyColor = variant === 'gold' ? '#ffd284' : variant === 'chrome' || variant === 'shiny-chrome' ? '#dbeeff' :
    family === 'mechanical' ? '#b9c0c8' : '#bddcea';
  const copper = kit.steel(alloyColor, true, variant === 'chrome' || variant === 'shiny-chrome');
  const under = kit.paint(color.clone().lerp(accent, .49), 0, .07, 'soft');
  const dark = kit.paint(color.clone().multiplyScalar(.27), 0, .34, 'polished');
  const shape = spec.shape || '';
  const topology = /dragon|serpent|hydra|wyvern|leviathan/.test(shape) ? 'scales' :
    /phoenix|bird|griffin|dove|parrot/.test(shape) ? 'feathers' :
      /fox|hare|wolf|cat|deer|kirin|pup|lynx/.test(shape) ? 'fur' : feature;
  return {
    family, theme, shell: coat(kit, color, feature, variant, topology), under, dark, copper,
    trim: kit.paint(accent, .10, .14, 'polished'), light: kit.paint(accent, .49, .10, 'polished'),
    shade: kit.paint(color.clone().multiplyScalar(.60), .05, .08, 'soft'),
    accent, hue: color
  };
}

function materialAccent(base, variant, natural) {
  if ((variant === 'shiny' || variant === 'shiny-giant') && base.accent) return new THREE.Color(base.accent);
  return new THREE.Color(natural);
}
