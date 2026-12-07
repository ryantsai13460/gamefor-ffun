import { audioDefaults } from './sound.js?v=20261207-3';
import { defaultBindings, restoreBindings } from './control-bindings.js?v=20261203-2';
import { restoreAppearance } from './wardrobe-data.js?v=20261207-3';

export const soloKey = 'ffun-petverse-solo-v1';
export const preferencesKey = 'ffun-petverse-preferences-v1';

export const controlDefaults = Object.freeze({ ...defaultBindings, shiftLockEnabled: true, shiftLockMode: 'toggle',
  sprintEnabled: true, sprintMode: 'hold', controllerEnabled: true, crosshairEnabled: true, touchSize: .5 });

export function cameraFovDegrees(setting) {
  return 34 + Math.max(0, Math.min(1, setting)) * 26;
}

export function rareGlowStrength({ petGlow = true, reducedEffects = false } = {}) {
  if (!petGlow) return 0;
  return reducedEffects ? .3 : 1;
}

export function defaultPreferences() {
  return {
    avatar: restoreAppearance(),
    reveal: { animations: true, skipCommon: false, results: true, titaniumAnimation: true, specialAnimations: true },
    notifications: { shiny: true, metallic: true, chrome: true, 'shiny-chrome': true, 'giant-titanium': true,
      gold: true, diamond: true, obsidian: true, titanium: true, mythic: true,
      giant: true, 'shiny-giant': true, chromatic: true, 'giant-chromatic': true, newPet: true },
    audio: { ...audioDefaults },
    graphics: {
      quality: 'medium', particles: 'medium', shadows: true, petGlow: true, shinyEffects: true, rareAnimations: true,
      showPeerPets: true, showPeerTitanium: true, showPeerGiants: true, giantEffects: true, compactGiants: false,
      showPetNames: true, chromeSparkles: true, metallicTrails: true, metallicBloom: true, reducedFlash: false,
      collectionNumbers: true, shake: false, cameraSensitivity: .5, cameraDistance: .5,
      cameraFov: .5, cameraShoulder: .75, firstPerson: false, hudSize: .5, showHudDetails: true, minimalHud: false,
      resolution: .5, drawDistance: .5, shadowQuality: 'medium', textureQuality: 'medium', antiAliasing: true, bloom: false,
      ambientOcclusion: true, environmentReflections: true, sparkleIntensity: .65, reducedEffects: false,
      reducedMotion: Boolean(globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
    },
    controls: { ...controlDefaults },
    hatching: { autoLimit: 'none' },
    guide: { mode: 'unselected', step: 0, waypoints: true },
    inventory: { sort: 'power', showDuplicates: true },
    workshop: { keepAssigned: true, recallOnWorldChange: false, generatorSounds: true, crankAnimations: true, moveWhileFarming: true,
      showProgress: true, showRemoteRewards: true, showIncome: true, showPetActivity: true }
  };
}

const availableValues = {
  quality: ['low', 'medium', 'high', 'ultra'],
  shadowQuality: ['low', 'medium', 'high', 'ultra'],
  textureQuality: ['low', 'medium', 'high'],
  particles: ['off', 'low', 'medium', 'high'],
  shiftLockMode: ['hold', 'toggle'],
  sprintMode: ['hold', 'toggle'],
  autoLimit: ['none', '10', '25', '50', '100'],
  sort: ['power', 'rarity', 'name', 'recent', 'generation', 'variant'],
  mode: ['unselected', 'guided', 'free']
};

export function readStorage(key) {
  try { return JSON.parse(localStorage.getItem(key)); } catch { return null; }
}

export function writeStorage(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch { return false; }
}

export function readPreferences() {
  const stored = readStorage(preferencesKey);
  const defaults = defaultPreferences();
  for (const [group, fields] of Object.entries(defaults)) {
    if (group === 'avatar') continue;
    for (const [id, fallback] of Object.entries(fields)) {
      const value = stored?.[group]?.[id];
      if (typeof fallback === 'boolean' && typeof value === 'boolean') fields[id] = value;
      if (group === 'guide' && id === 'step') {
        if (Number.isSafeInteger(value) && value >= 0) fields[id] = value;
      } else if (typeof fallback === 'number' && Number.isFinite(value)) fields[id] = Math.max(0, Math.min(1, value));
      if (availableValues[id]?.includes(value)) fields[id] = value;
    }
  }
  defaults.avatar = restoreAppearance(stored?.avatar);
  Object.assign(defaults.controls, restoreBindings(stored?.controls));
  return defaults;
}
