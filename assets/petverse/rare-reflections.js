import * as THREE from './vendor/three/three.module.min.js';

const defaultSky = '#8bbce1';
const defaultHorizon = '#e2ede4';
const defaultSunlight = '#fff2d6';
const near = (value, center, spread) => Math.exp(-((value - center) ** 2) / spread);
const tau = Math.PI * 2;
const worldSun = new THREE.Vector3(-18, 33, 13).normalize();

function captureReflection(light, chrome) {
  const sky = new THREE.Color(light.sky).lerp(new THREE.Color('#d8eaff'), chrome ? .27 : .14);
  const horizon = new THREE.Color(light.horizon).lerp(new THREE.Color('#edf4fd'), .22);
  const sun = new THREE.Color(light.sunlight).lerp(new THREE.Color('#fffaf0'), .29);
  const ground = new THREE.Color(light.ground).lerp(new THREE.Color('#2c3e56'), .36);
  const rim = new THREE.Color('#c7deff');
  const width = chrome ? 256 : 192;
  const height = width / 2;
  const pixels = new Uint16Array(width * height * 4);
  const half = THREE.DataUtils.toHalfFloat;
  for (let y = 0; y < height; y++) {
    // Equirectangular environment coordinates use +Y above the horizon.
    const elevation = Math.PI * (y / (height - 1) - .5);
    const sine = Math.sin(elevation);
    const radius = Math.cos(elevation);
    for (let x = 0; x < width; x++) {
      const angle = tau * (x / width - .5);
      const ridge = -.085 + .033 * Math.cos(angle * 3) + .019 * Math.sin(angle * 7);
      const skySide = THREE.MathUtils.smoothstep(sine, ridge - .024, ridge + .063);
      const facing = worldSun.x * Math.cos(angle) * radius + worldSun.y * sine + worldSun.z * Math.sin(angle) * radius;
      const crown = Math.max(0, facing);
      const skyline = skySide * near(sine, .04, .020) * .72;
      const haze = skySide * near(sine, .26, .09) * (.44 + .35 * Math.sin(angle * 3) ** 2);
      const sunDisc = crown ** (chrome ? 180 : 94) * (chrome ? 6.0 : 4.4);
      const sunHalo = crown ** 12 * 1.08;
      const bounce = (1 - skySide) * (.07 + .13 * near(sine, -.49, .051) * (1 + Math.sin(angle + .6)));
      const fill = radius ** 3 * (.5 + .5 * Math.cos(angle + 2.07)) ** 18 * near(sine, .29, .24) * .72;
      const satinBand = (.5 + .5 * Math.cos(angle - .72)) ** (chrome ? 22 : 10) *
        near(sine, .48 + .16 * Math.cos(angle - 1.1), chrome ? .013 : .045) * (chrome ? 1.35 : .81);
      const upper = .021 + skySide * (.59 + .26 * Math.max(0, sine)) + haze;
      const edge = skyline + fill;
      const direct = sunDisc + sunHalo;
      const at = (y * width + x) * 4;
      pixels[at] = half(ground.r * bounce + sky.r * upper + horizon.r * edge + sun.r * direct + rim.r * satinBand);
      pixels[at + 1] = half(ground.g * bounce + sky.g * upper + horizon.g * edge + sun.g * direct + rim.g * satinBand);
      pixels[at + 2] = half(ground.b * bounce + sky.b * upper + horizon.b * edge + sun.b * direct + rim.b * satinBand);
      pixels[at + 3] = half(1);
    }
  }
  const texture = new THREE.DataTexture(pixels, width, height, THREE.RGBAFormat, THREE.HalfFloatType);
  texture.name = chrome ? 'Chrome sky and terrain reflections' : 'Polished sky and terrain reflections';
  texture.mapping = THREE.EquirectangularReflectionMapping;
  texture.colorSpace = THREE.LinearSRGBColorSpace;
  texture.minFilter = texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

/** Two low-resolution HDR panoramas shared by all companions in this view.
 * Replace the texture itself so Three.js also rebuilds the filtered environment. */
export function createMetalLighting() {
  let light;
  let colors;
  let enabled = true;
  const profiles = [
    { chrome: false, materials: new Set() },
    { chrome: true, materials: new Set() }
  ];

  function set(palette = {}) {
    const next = {
      sky: palette.sky || defaultSky, horizon: palette.horizon || defaultHorizon,
      sunlight: palette.sunlight || defaultSunlight, ground: palette.ground || palette.fog || '#869f9f'
    };
    const encoded = Object.values(next).map(value => new THREE.Color(value).getHex()).join(',');
    if (colors === encoded) return;
    colors = encoded;
    light = next;
    for (const profile of profiles) {
      if (!profile.texture) continue;
      const previous = profile.texture;
      profile.texture = captureReflection(light, profile.chrome);
      for (const material of profile.materials) material.envMap = profile.texture;
      previous.dispose();
    }
  }

  function dress(material, chrome) {
    if (!light) set();
    const profile = profiles[chrome ? 1 : 0];
    profile.materials.add(material);
    if (enabled) profile.texture ||= captureReflection(light, profile.chrome);
    material.envMap = profile.texture || null;
  }

  function setEnabled(value) {
    const next = value !== false;
    if (enabled === next) return;
    enabled = next;
    for (const profile of profiles) {
      if (!profile.materials.size) continue;
      if (enabled) profile.texture = captureReflection(light, profile.chrome);
      else {
        profile.texture?.dispose();
        profile.texture = null;
      }
      for (const material of profile.materials) {
        material.envMap = profile.texture;
        material.needsUpdate = true;
      }
    }
  }

  function dispose() {
    for (const profile of profiles) {
      profile.texture?.dispose();
      profile.texture = null;
      profile.materials.clear();
    }
  }
  return { set, setEnabled, dress, dispose };
}
