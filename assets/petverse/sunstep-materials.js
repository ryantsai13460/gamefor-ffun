import * as THREE from './vendor/three/three.module.min.js';

const TAU = Math.PI * 2;
const textureSize = 256;
const wrap = (value, period) => (value % period + period) % period;
const lerp = (a, b, t) => a + (b - a) * t;
const ease = t => t * t * (3 - 2 * t);

function lattice(x, y, salt) {
  let value = Math.imul(x + 31, 374761393) + Math.imul(y + 19, 668265263) + salt;
  value = Math.imul(value ^ value >>> 13, 1274126177);
  return ((value ^ value >>> 16) >>> 0) / 4294967295;
}

function noise(u, v, scaleX, scaleY, salt) {
  const x = u * scaleX;
  const y = v * scaleY;
  const a = Math.floor(x);
  const b = Math.floor(y);
  const dx = ease(x - a);
  const dy = ease(y - b);
  const at = (i, j) => lattice(wrap(i, scaleX), wrap(j, scaleY), salt);
  return lerp(lerp(at(a, b), at(a + 1, b), dx), lerp(at(a, b + 1), at(a + 1, b + 1), dx), dy);
}

// These tiles modulate material tint. Periodic noise and feature cells line up at opposite edges.
export function sunstepTexel(kind, u, v) {
  const broad = noise(u, v, 5, 5, 7101);
  const grain = noise(u, v, 53, 55, 3823);
  const detail = noise(u, v, 128, 128, 6127);
  if (kind === 'grass') {
    const blade = noise(u + .013 * Math.sin(v * TAU * 6), v, 46, 24, 85373);
    const mottled = 183 + broad * 22 + grain * 23 + detail * 12 + 14 * Math.max(0, blade - .45);
    return [mottled + 2 * broad, mottled + 7, mottled - 19 * broad];
  }
  if (kind === 'trail') {
    const cluster = noise(u, v, 16, 16, 13527);
    const grit = Math.max(0, detail + grain * .45 - 1.07) * 100;
    const earthy = 184 + broad * 24 + cluster * 23 + grain * 15 - grit;
    return [earthy + 10, earthy + 4, earthy - 7 - cluster * 11];
  }
  if (kind === 'stone') {
    const layer = Math.sin(TAU * (v * 7 + noise(u, v, 7, 3, 6791) * .61));
    const fracture = Math.abs(Math.sin((u * 4 + v * 3 + broad * .89) * TAU));
    const mineral = Math.max(0, noise(u, v, 40, 29, 2187) - .64) * 62;
    const shale = 179 + broad * 26 + layer * 9 + grain * 18 + mineral - Math.max(0, .16 - fracture) * 168;
    return [shale + 3, shale + 5, shale + 7];
  }
  if (kind === 'leaves') {
    const canopy = noise(u + .008 * Math.sin(v * TAU * 9), v, 25, 35, 60108);
    const veins = Math.max(0, 1 - Math.abs(Math.sin((u * 31 + v * 14 + canopy * .81) * TAU)) * 7);
    const leafy = 190 + broad * 19 + canopy * 26 + grain * 17 - veins * (8 + grain * 7);
    return [leafy + 2, leafy + 7, leafy - 4];
  }
  const timber = kind === 'wood';
  const fibers = noise(u + .034 * Math.sin(v * TAU + broad * .74), v, timber ? 49 : 64, timber ? 4 : 7, 2551);
  const knots = Math.sin((u * (timber ? 26 : 14) + noise(u, v, 13, 4, 9196) * (timber ? .73 : 1.26)) * TAU);
  const fissures = Math.max(0, knots * (1 + fibers * .8) - 1.29) * (timber ? 37 : 82);
  const brown = 177 + broad * 24 + fibers * 36 + detail * 6 - fissures;
  return [brown + 10, brown + 2, brown - 8];
}

function bakeTexture(kind) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = textureSize;
  const context = canvas.getContext('2d');
  const image = context.createImageData(textureSize, textureSize);
  for (let y = 0; y < textureSize; y++) {
    for (let x = 0; x < textureSize; x++) {
      const texel = sunstepTexel(kind, x / textureSize, y / textureSize);
      image.data.set(texel, (y * textureSize + x) * 4);
      image.data[(y * textureSize + x) * 4 + 3] = 255;
    }
  }
  context.putImageData(image, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.name = 'Sunstep ' + kind;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  return texture;
}

export function createSunstepMaterials() {
  const textures = new Map();
  const materials = new Map();
  return function material(kind, color = '#ffffff') {
    if (!textures.has(kind)) textures.set(kind, bakeTexture(kind));
    const key = kind + color;
    if (!materials.has(key)) {
      const surface = new THREE.MeshStandardMaterial({
        name: 'Sunstep ' + kind, color, map: textures.get(kind), roughness: kind === 'stone' ? .86 : .94,
        vertexColors: kind === 'grass' || kind === 'trail', flatShading: kind === 'stone'
      });
      if (kind === 'trail') surface.side = THREE.DoubleSide;
      materials.set(key, surface);
    }
    return materials.get(key);
  };
}
