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

function relief(finish) {
  const edge = 96;
  const pixels = new Uint8Array(edge * edge * 4);
  for (let y = 0; y < edge; y++) {
    for (let x = 0; x < edge; x++) {
      const depth = Math.round(255 * finish(x / edge, y / edge));
      const offset = (y * edge + x) * 4;
      pixels.set([depth, depth, depth, 255], offset);
    }
  }
  const map = new THREE.DataTexture(pixels, edge, edge);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.magFilter = THREE.LinearFilter;
  map.generateMipmaps = true;
  map.needsUpdate = true;
  return map;
}

export function creatureSurface(kit, spec, variant, base) {
  const profile = profiles[spec.id];
  if (!profile) return base;
  const [finish, scale] = profile;
  const key = `surface:${base.id}:${finish}:${variant}`;
  if (kit.materials.has(key)) return kit.materials.get(key);
  const chrome = variant === 'chrome' || variant === 'shiny-chrome';
  const metallic = chrome || ['metallic', 'gold', 'titanium', 'giant-titanium'].includes(variant);
  const pattern = metallic ? 'forged' : finish;
  if (!kit.textures.has(pattern)) kit.textures.set(pattern, relief(finishes[pattern]));
  const material = base.clone();
  material.name = `Petverse ${pattern} relief`;
  material.bumpMap = kit.textures.get(pattern);
  material.bumpScale = chrome ? .007 : metallic ? .018 : scale;
  kit.materials.set(key, material);
  return material;
}
