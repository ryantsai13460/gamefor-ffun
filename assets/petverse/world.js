import * as THREE from './vendor/three/three.module.min.js';
import { biomeAt, canEnterBiome, mayEnterExpeditionBiome } from './biomes.js?v=20261207-3';
import { BIOME_LIGHT } from './expedition-art.js?v=20261207-3';
import { OVERWORLD_LIGHT } from './overworld-art.js?v=20261202-3';
import { SPECIAL_REALM_LIGHT } from './special-realm-art.js?v=20261207-3';
import { EGGS, GATHER_DISTANCE, magnetStats, NODES, PETS, REBIRTH_ALTAR, SPAWN, WORLD_LIMIT } from './model.js?v=20261207-3';
import { createMeadow } from './meadow.js?v=20261207-3';
import { animateCompanion, companionStrikePose, createModelKit, createPet, createTraveler, disposeModelInstances, petScale, setPetGear } from './models.js?v=20261207-3';
import { STORY_POSTS } from './story.js?v=20261207-3';
import { createStoryCharacters } from './story-characters.js?v=20261202-2';
import { createMineView } from './mine-art.js?v=20261207-3';
import { createRewardView } from './reward-art.js?v=20261202-2';
import { createGeneratorWorkshop } from './generator-art.js?v=20261202-7';
import { canFarmArea } from './farming.js?v=20261207-3';
import { cameraClearance } from './camera-obstacles.js?v=20261125-1';
import { mountPointerLock } from './pointer-lock.js?v=20261203-2';
import { PLAYER_SLOW_SPEED, PLAYER_SPRINT_SPEED, PLAYER_WALK_SPEED } from './movement-rules.js?v=20261203-2';
import { createWorldLighting, createRenderQuality } from './render-quality.js?v=20261202-2';
import { animateExplorer, setExplorerAppearance } from './explorer-model.js?v=20261207-3';
import { cameraFovDegrees, controlDefaults, rareGlowStrength } from './preferences.js?v=20261207-3';
import { petForm } from './pet-forms.js?v=20261207-1';
import { controlAction } from './control-bindings.js?v=20261203-2';
import { readController } from './controller-input.js?v=20261203-2';
import { ARMORY_ITEMS, gearForPet } from './armory.js?v=20261207-3';
import { approachCompanion, companionFormationSlot, companionSpace, companionTarget } from './companion-path.js?v=20261207-1';

const petById = new Map(PETS.map(spec => [spec.id, spec]));
const armorById = new Map(ARMORY_ITEMS.map(item => [item.id, item]));
const peerGear = ids => Array.isArray(ids) ? ids.slice(0, 6).map(id => armorById.get(id)).filter(Boolean) : [];
const displayOptions = {
  quality: 'medium', shadows: true, particles: 'medium', petGlow: true, shinyEffects: true, chromeSparkles: true, rareAnimations: true,
  showPeerPets: true, showPeerTitanium: true, showPeerGiants: true, giantEffects: true, compactGiants: false, showPetNames: true,
  collectionNumbers: true, shake: false, reducedMotion: false, cameraSensitivity: .5, cameraDistance: .5,
  cameraFov: .5, cameraShoulder: .75, firstPerson: false, sparkleIntensity: .65, reducedEffects: false,
  metallicTrails: true, metallicBloom: true, reducedFlash: false
};
const directions = new Set(['forward', 'back', 'left', 'right']);
const inputNames = new Set([...directions, 'sprint', 'slowWalk']);
const movementEditor = 'input, textarea, select, [contenteditable], [role="textbox"], [role="combobox"]';
const cameraStart = { yaw: .28, tilt: .43, distance: 15.3 };
const renderQualities = new Set(['low', 'medium', 'high', 'ultra']);
const particleCount = { off: 0, low: 9, medium: 21, high: 36 };
const clamp = (number, min, max) => Math.max(min, Math.min(max, number));
const angleDelta = (next, current) => Math.atan2(Math.sin(next - current), Math.cos(next - current));
const oversizedAlloy = material => material === 'titanium' || material === 'chromatic';
const oversized = form => oversizedAlloy(form.material) || form.size === 'giant';
const meadowLight = { sky: '#78adcf', horizon: '#dceecb', fog: '#c4dfc4', ambient: '#fff2cb', sunlight: '#ffedb9' };

function nameTag(host, text) {
  const label = document.createElement('span');
  label.textContent = text;
  label.setAttribute('aria-hidden', 'true');
  label.style.cssText = 'position:absolute;z-index:1;transform:translate(-50%,-100%);pointer-events:none;background:#203942e6;color:#fff6dd;padding:.16rem .42rem;border:1px solid #f5deb48f;border-radius:5px;font:650 .67rem system-ui;white-space:nowrap';
  host.append(label);
  return label;
}

function disposeScene(scene, kit) {
  const geometries = new Set(Object.values(kit.geometries));
  const materials = new Set(kit.materials.values());
  const textures = new Set();
  scene.traverse(object => {
    if (object.geometry) geometries.add(object.geometry);
    for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
      if (material) materials.add(material);
    }
  });
  disposeModelInstances(scene);
  for (const geometry of geometries) geometry.dispose();
  for (const material of materials) {
    for (const name of ['map', 'bumpMap', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'emissiveMap', 'envMap']) {
      if (material[name]) textures.add(material[name]);
    }
    material.dispose();
  }
  for (const texture of textures) texture.dispose();
}

/** Mount a real WebGL game scene and return controls for the host interface. */
export function mountWorld(host, { appearance, onGather, onCollect, onInteract, onMove, onReady, onProximity, onBiome, onLockChange,
  onGuideAction, onStoryProximity, onShortcut, onShoulderChange } = {}) {
  const lifetime = new AbortController();
  const { signal } = lifetime;
  const canvas = document.createElement('canvas');
  canvas.className = 'petverse-canvas local-game__canvas';
  canvas.tabIndex = 0;
  canvas.setAttribute('aria-label', 'Petverse 3D Meadow');
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(meadowLight.fog, 37, 123);
  const camera = new THREE.PerspectiveCamera(47, 1, .10, 195);
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'default' });
  } catch {
    queueMicrotask(() => {
      onReady?.({ available: false });
      onLockChange?.({ active: false, available: false, pending: false, reason: '' });
    });
    return { update() {}, setInput() {}, resetCamera() {}, interact() {}, talk() {}, jump() {}, showBurst() {}, setAppearance() {},
      toggleShiftLock() {}, releaseShiftLock() {}, switchShoulder() {}, getPosition: () => ({ ...SPAWN, heading: 0 }), setPosition() {}, destroy() {} };
  }
  host.prepend(canvas);
  const { skylight, sun } = createWorldLighting(scene, meadowLight);

  const kit = createModelKit();
  kit.setMetalLighting?.(meadowLight);
  const meadow = createMeadow(scene, kit, NODES, EGGS);
  const workshop = createGeneratorWorkshop(scene, kit);
  const storyCharacters = createStoryCharacters(scene, kit, STORY_POSTS, { groundHeight });
  const talkingPosts = STORY_POSTS.map(post => ({
    ...post, type: 'npc', label: 'Talk to ' + post.name, group: storyCharacters.characters.get(post.id)?.stand
  }));
  meadow.interactables.push(workshop.target);
  meadow.obstacles.push(...workshop.obstacles);
  const renderQuality = createRenderQuality(renderer, scene, camera, { canvas, skylight, sun });
  const mine = createMineView(scene, kit, host, { groundHeight, projectLabel: rootPoint });
  const traveler = createTraveler(kit, false, appearance);
  traveler.position.set(SPAWN.x, 0, SPAWN.z);
  scene.add(traveler);
  const shadowMaterial = new THREE.MeshBasicMaterial({ color: '#416c45', transparent: true, opacity: .27, depthWrite: false });
  const footprint = kit.mesh(scene, 'disc', shadowMaterial, SPAWN.x, .09, SPAWN.z, .58, 1, .39);
  const party = new Map();
  const otherPlayers = new Map();
  const farmParty = new Map();
  const rewardView = createRewardView(scene, kit, { groundHeight, onCollect });
  const rangeRing = new THREE.Mesh(new THREE.RingGeometry(.988, 1, 64).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: '#63ffe3', transparent: true, opacity: .78, side: THREE.DoubleSide, depthWrite: false }));
  rangeRing.visible = false;
  scene.add(rangeRing);
  const direction = new THREE.Vector3();
  const velocity = new THREE.Vector3();
  const cameraTarget = new THREE.Vector3();
  const cameraFocus = new THREE.Vector3();
  const cameraAnchor = new THREE.Vector3();
  const cameraPivot = new THREE.Vector3();
  const projection = new THREE.Vector3();
  const trail = new THREE.Group();
  const trailGem = kit.mesh(trail, 'gem', kit.paint('#b4f4e0', .40, .18), 0, 1.75, 0, .24, .36, .24);
  trailGem.userData.bloom = '#a1fbe5';
  kit.mesh(trail, 'ring', kit.paint('#a1e4ce', .2, .15), 0, .075, 0, .86, .86, .86, [-Math.PI / 2, 0, 0]);
  trail.visible = false;
  scene.add(trail);
  const trailLabel = nameTag(host, '');
  trailLabel.className = 'pv-guide-waypoint-label';
  trailLabel.hidden = true;
  let guideWaypoint;
  let cameraLookTravel = 0;
  const particles = [];
  const pointGeometry = new THREE.BufferGeometry();
  const pointPositions = new THREE.BufferAttribute(new Float32Array(120 * 3), 3).setUsage(THREE.DynamicDrawUsage);
  const pointColors = new THREE.BufferAttribute(new Float32Array(120 * 3), 3).setUsage(THREE.DynamicDrawUsage);
  pointGeometry.setAttribute('position', pointPositions);
  pointGeometry.setAttribute('color', pointColors);
  const sparkleMaterial = new THREE.PointsMaterial({ size: .18, vertexColors: true, transparent: true, opacity: .94, depthWrite: false });
  const sparkles = new THREE.Points(pointGeometry, sparkleMaterial);
  sparkles.frustumCulled = false;
  sparkles.visible = false;
  scene.add(sparkles);
  const atmosphere = Object.fromEntries(Object.entries(meadowLight).map(([key, color]) => [key, new THREE.Color(color)]));
  let activeBiome;

  let graphics = { ...displayOptions };
  let controls = { ...controlDefaults };
  let overlayOpen = false;
  let farmingMovement = false;
  const gameplayInputOpen = () => !overlayOpen || farmingMovement;
  let renderSuspended = false;
  const view = { ...cameraStart };
  let progress;
  let magnet = { radius: 3.3, speed: 7.5, maxSimultaneous: 2 };
  let magnetPreview = false;
  let peerRecords = [];
  let farmOwnerId = 'solo';
  let generator = { active: false, ratio: 0, tier: 1 };
  let stopGeneratorAt = 0;
  let harvestTask;
  let activeTarget;
  let activeTalk;
  let heading = 0;
  let verticalSpeed = 0;
  let airHeight = 0;
  let jumpAt = 0;
  let airTime = 0;
  let takeoffHeight = 0;
  let grounded = true;
  let landing = 0;
  let sprintLatched = false;
  let shoulder = 0;
  let shakeEnds = 0;
  let frame = 0;
  let prior = 0;
  let notifyAt = 0;
  let lastMovement = { ...SPAWN, heading: 0 };
  let effect;
  let viewportWidth = 1;
  let viewportHeight = 1;
  let cameraInitialized = false;
  let destroyed = false;
  let ready = false;
  const held = new Map();
  const touch = new Set();
  let heldLockKey;
  let controller = null;
  let controllerUnavailable = typeof navigator.getGamepads !== 'function';
  let eyePitch = 0;
  let pointer;
  let secondTouch;

  function resize() {
    viewportWidth = Math.max(1, Math.floor(host.clientWidth));
    viewportHeight = Math.max(1, Math.floor(host.clientHeight));
    renderQuality.resize(viewportWidth, viewportHeight);
  }

  const observer = new ResizeObserver(resize);
  observer.observe(host);
  renderQuality.update(graphics);
  resize();

  function getPosition() {
    return { x: traveler.position.x, z: traveler.position.z, heading };
  }

  function setPosition(position, { reorient = false } = {}) {
    if (!Number.isFinite(position?.x) || !Number.isFinite(position?.z)) return;
    const movedFar = Math.hypot(position.x - traveler.position.x, position.z - traveler.position.z) > 3;
    traveler.position.set(clamp(position.x, -WORLD_LIMIT, WORLD_LIMIT), 0, clamp(position.z, -WORLD_LIMIT, WORLD_LIMIT));
    traveler.position.y = groundHeight(traveler.position.x, traveler.position.z);
    if (Number.isFinite(position.heading)) heading = position.heading;
    lastMovement = getPosition();
    velocity.set(0, 0, 0);
    verticalSpeed = 0;
    airHeight = 0;
    grounded = true;
    landing = 0;
    traveler.rotation.y = heading;
    if (reorient) {
      Object.assign(view, cameraStart);
      view.distance = configuredCameraDistance();
      if (biomeAt(position) && Number.isFinite(position.heading)) view.yaw = angleDelta(position.heading - Math.PI, 0);
      eyePitch = 0;
      clearInput();
    }
    if (movedFar) {
      cameraInitialized = false;
      placeParty(0, 0, 0, true);
    }
  }

  function setInput(name, active) {
    if (!inputNames.has(name) || active && !gameplayInputOpen()) return;
    if (name === 'sprint' && active && !touch.has(name) && controls.sprintEnabled && controls.sprintMode === 'toggle') {
      sprintLatched = !sprintLatched;
    }
    if (active) touch.add(name);
    else touch.delete(name);
  }

  function jump() {
    if (!gameplayInputOpen()) return;
    if (generator.active) { requestGeneratorStop(); return; }
    if (grounded) {
      verticalSpeed = 7;
      grounded = false;
      jumpAt = performance.now() / 1000;
      airTime = 0;
      takeoffHeight = traveler.position.y;
      landing = 0;
      onGuideAction?.('jump');
    }
  }

  function requestGeneratorStop() {
    const now = performance.now();
    if (now < stopGeneratorAt) return;
    stopGeneratorAt = now + 420;
    onInteract?.('stop-generator');
  }

  function canInteract(target) {
    const distance = Math.hypot(traveler.position.x - target.x, traveler.position.z - target.z);
    if (target.areaId && !canEnterBiome(progress, target.areaId)) return false;
    if (target.type === 'survey' && progress?.surveyed?.includes(target.id)) return false;
    if (target.type !== 'gather') return distance <= (target.radius ?? (target.type === 'rebirth' ? REBIRTH_ALTAR.radius : 3.1));
    return distance <= GATHER_DISTANCE && (progress?.nodeReadyAt?.[target.id] || 0) <= Date.now();
  }

  function interact(target = activeTarget) {
    if (!target || !canInteract(target)) return false;
    if (target.type === 'gather') onGather?.(target.id);
    else if (target.type === 'generator' && generator.active) requestGeneratorStop();
    else onInteract?.(target.id);
    return true;
  }

  function talk() {
    const target = nearestInteractable(talkingPosts);
    return Boolean(target && interact(target));
  }

  function configuredCameraDistance() {
    return 8 + clamp(graphics.cameraDistance, 0, 1) * 14.6;
  }

  function resetCamera() {
    Object.assign(view, cameraStart);
    view.distance = configuredCameraDistance();
    const biome = biomeAt(traveler.position);
    if (biome) view.yaw = angleDelta(biome.arrival.heading - Math.PI, 0);
    eyePitch = 0;
    cameraInitialized = false;
  }

  function clearInput() {
    held.clear();
    touch.clear();
    sprintLatched = false;
  }

  function pollController(dt) {
    const previous = controller;
    controller = null;
    if (controllerUnavailable || !controls.controllerEnabled || !document.hasFocus() ||
      farmingMovement && document.activeElement?.closest(movementEditor)) return;
    try {
      controller = readController(navigator.getGamepads());
    } catch {
      // A host iframe may not grant the browser's gamepad permission.
      controllerUnavailable = true;
    }
    if (!controller) return;
    if (gameplayInputOpen() && (controller.lookX || controller.lookY)) {
      rotateCamera(controller.lookX * dt * 260, controller.lookY * dt * 210);
    }
    for (const action of controller.buttons) {
      if (previous?.id === controller.id && previous.buttons.has(action)) continue;
      if (overlayOpen && action !== 'escape' && !(farmingMovement && ['jump', 'sprint', 'slowWalk'].includes(action))) continue;
      if (action === 'sprint' && controls.sprintEnabled && controls.sprintMode === 'toggle') sprintLatched = !sprintLatched;
      else if (action !== 'sprint' && action !== 'slowWalk') activateAction(action);
    }
  }

  function switchShoulder() {
    const offset = clamp(graphics.cameraShoulder, 0, 1);
    const next = offset === .5 ? .75 : Math.round((1 - offset) * 100) / 100;
    graphics.cameraShoulder = next;
    onShoulderChange?.(next);
  }

  function activateAction(action) {
    if (action === 'jump') jump();
    else if (action === 'interact') {
      const target = nearestInteractable([...talkingPosts, workshop.target]) || activeTarget;
      if (target) interact(target);
    } else if (action === 'shoulder') switchShoulder();
    else if (action === 'escape' && (shiftLock.active || shiftLock.pending)) shiftLock.release();
    else onShortcut?.(action);
  }

  function rotateCamera(dx, dy) {
    const sensitivity = .5 + clamp(graphics.cameraSensitivity, 0, 1);
    view.yaw = angleDelta(view.yaw - dx * .009 * sensitivity, 0);
    view.tilt = clamp(view.tilt + dy * .0055 * sensitivity, .20, 1.12);
    eyePitch = clamp(eyePitch - dy * .0075 * sensitivity, -1.36, 1.36);
    cameraLookTravel += Math.abs(dx) + Math.abs(dy);
    if (cameraLookTravel >= 9) {
      cameraLookTravel = 0;
      onGuideAction?.('look');
    }
  }

  const shiftLock = mountPointerLock(canvas, {
    signal, canLock: () => controls.shiftLockEnabled && !overlayOpen && !destroyed,
    onChange(state) {
      onLockChange?.(state);
      if (state.active) onGuideAction?.('shift-lock');
    }, onRotate: rotateCamera, clearInput
  });

  function keyDown(event, movementOnly = false) {
    if (!gameplayInputOpen() || event.defaultPrevented || event.metaKey || event.isComposing || event.getModifierState?.('AltGraph')) return;
    const action = controlAction(controls, event.code);
    if (!action || action === 'shiftLock' && !controls.shiftLockEnabled || action === 'sprint' && !controls.sprintEnabled) return;
    const modifierMovement = directions.has(action) || action === 'jump';
    if ((movementOnly || overlayOpen) && !modifierMovement && !['slowWalk', 'sprint'].includes(action)) return;
    if (event.ctrlKey && action !== 'sprint' && !(modifierMovement && controls.sprintEnabled &&
      (held.get('ControlLeft') === 'sprint' || held.get('ControlRight') === 'sprint'))) return;
    if (event.altKey && action !== 'slowWalk' && !(modifierMovement &&
      (held.get('AltLeft') === 'slowWalk' || held.get('AltRight') === 'slowWalk'))) return;
    event.preventDefault();
    if (action === 'shiftLock' && !event.repeat) {
      if (controls.shiftLockMode === 'hold') {
        if (!shiftLock.active && !shiftLock.pending && shiftLock.toggle()) heldLockKey = event.code;
      } else shiftLock.toggle();
    } else if (directions.has(action) || action === 'slowWalk' || action === 'sprint') {
      held.set(event.code, action);
      if (action === 'sprint' && !event.repeat && controls.sprintMode === 'toggle') sprintLatched = !sprintLatched;
    } else if (!event.repeat) {
      activateAction(action);
    }
  }
  canvas.addEventListener('keydown', event => keyDown(event), { signal });
  window.addEventListener('keydown', event => {
    if (!farmingMovement || event.target === canvas || !(event.target instanceof Element) ||
      !host.closest('#petverse')?.contains(event.target) ||
      event.target.closest(movementEditor) ||
      event.target.closest('button, summary, a') && ['Space', 'Enter'].includes(event.code)) return;
    keyDown(event, true);
  }, { signal });
  document.addEventListener('focusin', event => {
    if (farmingMovement && event.target instanceof Element && event.target.closest(movementEditor)) clearInput();
  }, { signal });
  window.addEventListener('keyup', event => {
    held.delete(event.code);
    if (event.code === heldLockKey) {
      heldLockKey = undefined;
      shiftLock.release();
    }
  }, { signal });
  canvas.addEventListener('blur', clearInput, { signal });
  window.addEventListener('blur', () => {
    clearInput();
    if (shiftLock.active || shiftLock.pending) shiftLock.release();
  }, { signal });
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) return;
    clearInput();
    if (shiftLock.active || shiftLock.pending) shiftLock.release();
  }, { signal });
  canvas.addEventListener('contextmenu', event => event.preventDefault(), { signal });
  canvas.addEventListener('wheel', event => {
    event.preventDefault();
    const pixels = event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? 120 : 1);
    view.distance = clamp(view.distance + clamp(pixels * .012, -2.4, 2.4), 6, 27);
  }, { passive: false, signal });

  canvas.addEventListener('pointerdown', event => {
    if (!gameplayInputOpen()) return;
    if (shiftLock.active) {
      if (event.button === 0) interactFromCamera(0, 0);
      return;
    }
    if (event.button !== 0 && event.button !== 2) return;
    event.preventDefault();
    canvas.focus({ preventScroll: true });
    canvas.setPointerCapture?.(event.pointerId);
    const contact = { id: event.pointerId, x: event.clientX, y: event.clientY, travel: 0, type: event.pointerType };
    if (!pointer) pointer = contact;
    else if (!secondTouch && pointer.type === 'touch' && contact.type === 'touch') {
      pointer.travel = contact.travel = 8;
      secondTouch = contact;
    }
  }, { signal });
  canvas.addEventListener('pointermove', event => {
    const contact = pointer?.id === event.pointerId ? pointer : secondTouch?.id === event.pointerId ? secondTouch : undefined;
    if (!contact || !gameplayInputOpen()) return;
    const span = secondTouch ? Math.hypot(pointer.x - secondTouch.x, pointer.y - secondTouch.y) : 0;
    const dx = event.clientX - contact.x;
    const dy = event.clientY - contact.y;
    contact.x = event.clientX;
    contact.y = event.clientY;
    contact.travel += Math.abs(dx) + Math.abs(dy);
    if (secondTouch) {
      const change = Math.hypot(pointer.x - secondTouch.x, pointer.y - secondTouch.y) - span;
      view.distance = clamp(view.distance - change * .046, 6, 27);
    } else rotateCamera(dx, dy);
  }, { signal });
  const raycaster = new THREE.Raycaster();
  const hitPoint = new THREE.Vector2();

  function interactFromCamera(x, y) {
    hitPoint.set(x, y);
    raycaster.setFromCamera(hitPoint, camera);
    const options = [...meadow.interactables, ...talkingPosts].filter(canInteract);
    const hit = raycaster.intersectObjects(options.map(target => target.group).filter(Boolean), true)[0];
    for (let object = hit?.object; object; object = object.parent) {
      const target = options.find(item => item.group === object);
      if (target) return interact(target);
    }
    return false;
  }

  canvas.addEventListener('pointerup', event => {
    if (pointer?.id !== event.pointerId) return;
    if (!overlayOpen && pointer.travel < 8 && event.button === 0) {
      const bounds = canvas.getBoundingClientRect();
      interactFromCamera((event.clientX - bounds.left) / bounds.width * 2 - 1, -(event.clientY - bounds.top) / bounds.height * 2 + 1);
    }
  }, { signal });
  for (const eventName of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(eventName, event => {
    if (pointer?.id === event.pointerId) {
      pointer = secondTouch;
      secondTouch = undefined;
    } else if (secondTouch?.id === event.pointerId) secondTouch = undefined;
  }, { signal });

  canvas.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    cancelAnimationFrame(frame);
    clearInput();
    if (shiftLock.active || shiftLock.pending) shiftLock.release();
    onReady?.({ available: false });
  }, { signal });
  canvas.addEventListener('webglcontextrestored', () => {
    prior = 0;
    ready = false;
    frame = requestAnimationFrame(draw);
  }, { signal });

  function companion(speciesId, variant, position, items = [], metallicId) {
    const spec = petById.get(speciesId);
    if (!spec) return null;
    const group = createPet(spec, variant, kit, items, { metallicId });
    group.position.copy(position);
    scene.add(group);
    const scale = petScale(variant);
    const shadow = kit.mesh(scene, 'disc', shadowMaterial, position.x, .09, position.z, .55 * scale, 1, .43 * scale);
    const form = petForm(variant);
    const chrome = form.material === 'chrome';
    const finish = group.userData.appearance?.forgeProfile;
    const name = metallicId && finish ? `${finish.name} ${spec.name}` : oversized(form) || chrome ? `${form.name} ${spec.name}` : spec.name;
    const label = nameTag(host, name);
    label.dataset.petVariant = variant || 'normal';
    return { group, shadow, label, variant, form, scale, speciesId, metallicId, target: new THREE.Vector3(),
      gear: items.map(item => item.id).join(':'), greetAt: performance.now() / 1000 };
  }

  function syncCompanionGear(entry, items) {
    const next = items.map(item => item.id).join(':');
    if (next === entry.gear) return;
    entry.gear = next;
    restoreCompanionMaterials(entry);
    setPetGear(entry.group, items);
  }

  function restoreCompanionMaterials(entry) {
    if (!entry.fadedMaterials) return;
    for (const [mesh, source] of entry.fadedMaterials.originals) mesh.material = source;
    for (const material of entry.fadedMaterials.clones.values()) material.dispose();
    entry.fadedMaterials = undefined;
  }

  function fadeCompanion(entry, obstruction, dt) {
    const target = obstruction ? .08 : 1;
    const opacity = graphics.reducedMotion ? target : THREE.MathUtils.damp(entry.opacity ?? 1, target, 14, dt);
    entry.opacity = opacity;
    if (opacity >= .985) {
      restoreCompanionMaterials(entry);
      return;
    }
    if (!entry.fadedMaterials) {
      const originals = new Map();
      const clones = new Map();
      function transparent(source) {
        if (!clones.has(source)) {
          const copy = source.clone();
          copy.onBeforeCompile = source.onBeforeCompile;
          copy.customProgramCacheKey = source.customProgramCacheKey;
          copy.transparent = true;
          copy.depthWrite = false;
          clones.set(source, copy);
        }
        return clones.get(source);
      }
      entry.group.traverse(mesh => {
        if (!mesh.isMesh || !mesh.material) return;
        const source = mesh.material;
        originals.set(mesh, source);
        mesh.material = Array.isArray(source) ? source.map(transparent) : transparent(source);
      });
      entry.fadedMaterials = { originals, clones };
    }
    for (const [source, clone] of entry.fadedMaterials.clones) {
      clone.opacity = source.opacity * opacity;
      if (clone.isMeshStandardMaterial) {
        clone.emissiveIntensity = source.emissiveIntensity;
        if (clone.envMap !== source.envMap) {
          clone.envMap = source.envMap;
          clone.needsUpdate = true;
        }
      }
    }
  }

  function releaseCharacter(entry) {
    restoreCompanionMaterials(entry);
    scene.remove(entry.group);
    disposeModelInstances(entry.group);
    if (entry.shadow) scene.remove(entry.shadow);
    entry.label?.remove();
    if (entry.companion) releaseCharacter(entry.companion);
  }

  function syncParty() {
    const equipped = new Set(progress?.equipped || []);
    const activePets = (progress?.inventory || []).filter(item => equipped.has(item.id));
    const byId = new Map(activePets.map(pet => [pet.id, pet]));
    for (const [id, pet] of party) {
      const current = byId.get(id);
      if (current?.speciesId === pet.speciesId && current.variant === pet.variant && current.metallicId === pet.metallicId) {
        syncCompanionGear(pet, gearForPet(progress, current));
        continue;
      }
      releaseCharacter(pet);
      party.delete(id);
    }
    let added = false;
    for (const item of activePets) {
      if (party.has(item.id)) continue;
      const spawn = traveler.position.clone().add(new THREE.Vector3(1.35 + party.size * .35, 0, 1.3));
      const pet = companion(item.speciesId, item.variant, spawn, gearForPet(progress, item), item.metallicId);
      if (pet) {
        pet.entering = true;
        party.set(item.id, pet);
        added = true;
      }
    }
    if (added) placeParty(0, 0, 0);
  }

  function syncPeers(peers) {
    const records = peers.slice(0, 32).filter(peer => typeof peer.id === 'string' && Number.isFinite(peer.x) && Number.isFinite(peer.z) &&
      nearbyPetModel(peer, otherPlayers.has(peer.id)));
    const ids = new Set(records.map(peer => peer.id));
    for (const [id, entry] of otherPlayers) if (!ids.has(id)) {
      releaseCharacter(entry);
      otherPlayers.delete(id);
    }
    for (const peer of records) {
      const name = typeof peer.name === 'string' ? peer.name.slice(0, 24) : 'Traveler';
      let entry = otherPlayers.get(peer.id);
      if (!entry) {
        const group = createTraveler(kit, true);
        scene.add(group);
        entry = { group, target: new THREE.Vector3(), direction: 0, label: nameTag(host, name) };
        entry.group.position.set(peer.x, 0, peer.z);
        otherPlayers.set(peer.id, entry);
      }
      entry.label.textContent = name;
      const x = clamp(peer.x, -WORLD_LIMIT, WORLD_LIMIT);
      const z = clamp(peer.z, -WORLD_LIMIT, WORLD_LIMIT);
      entry.target.set(x, groundHeight(x, z), z);
      if (Number.isFinite(peer.heading)) entry.direction = peer.heading;
      const spec = peer.pet?.speciesId;
      const variant = peer.pet?.variant;
      const metallicId = peer.pet?.metallicId;
      const visible = peerVariantEnabled(variant) && !mine.poses.get(peer.id)?.size;
      if (entry.companion && (!visible || entry.companion.speciesId !== spec || entry.companion.variant !== variant ||
        entry.companion.metallicId !== metallicId)) {
        releaseCharacter(entry.companion);
        entry.companion = undefined;
      }
      if (entry.companion) syncCompanionGear(entry.companion, peerGear(peer.pet?.gear));
      else if (visible && petById.has(spec)) {
        entry.companion = companion(spec, variant, entry.group.position, peerGear(peer.pet?.gear), metallicId);
        entry.companion.entering = true;
        placeCompanion(entry.companion, entry.group.position, entry.direction, 0, 0, 0, 0);
      }
    }
  }

  function peerVariantEnabled(variant) {
    const { material, size } = petForm(variant);
    return graphics.showPeerPets && (!oversizedAlloy(material) || graphics.showPeerTitanium) && (size !== 'giant' || graphics.showPeerGiants);
  }

  function nearbyPetModel(position, instantiated) {
    const distance = Math.min(95, Number(canvas.dataset.drawDistance) || 66);
    const range = distance + (instantiated ? 13 : 5);
    return (position.x - traveler.position.x) ** 2 + (position.z - traveler.position.z) ** 2 < range ** 2;
  }

  function syncFarmParty() {
    const visible = new Map();
    if (graphics.showPeerPets) for (const [ownerId, pets] of mine.poses) {
      if (ownerId === farmOwnerId) continue;
      for (const pose of pets.values()) {
        const key = `${ownerId}:${pose.id}`;
        if (peerVariantEnabled(pose.variant) && nearbyPetModel(pose, farmParty.has(key))) visible.set(key, pose);
      }
    }
    for (const [key, entry] of farmParty) {
      const pose = visible.get(key);
      if (pose?.speciesId === entry.speciesId && pose.variant === entry.variant && pose.metallicId === entry.metallicId) continue;
      releaseCharacter(entry);
      farmParty.delete(key);
    }
    for (const [key, pose] of visible) {
      let entry = farmParty.get(key);
      if (!entry) {
        entry = companion(pose.speciesId, pose.variant, new THREE.Vector3(pose.x, 0, pose.z), peerGear(pose.gear), pose.metallicId);
        if (!entry) continue;
        entry.group.rotation.y = pose.heading || 0;
        farmParty.set(key, entry);
      } else syncCompanionGear(entry, peerGear(pose.gear));
      entry.pose = pose;
    }
  }

  function update({ progress: nextProgress, peers, graphics: nextGraphics, controls: nextControls, overlayOpen: nextOverlay,
    farmingMovement: nextFarmingMovement,
    renderSuspended: nextRenderSuspended, magnetPreview: preview, farming, farmingEvents, farmOwnerId: owner,
    generator: nextGenerator, waypoint } = {}) {
    if (typeof nextRenderSuspended === 'boolean') renderSuspended = nextRenderSuspended;
    if (waypoint !== undefined) {
      guideWaypoint = Number.isFinite(waypoint?.x) && Number.isFinite(waypoint.z) ? waypoint : null;
      if (guideWaypoint) {
        trail.position.set(guideWaypoint.x, groundHeight(guideWaypoint.x, guideWaypoint.z), guideWaypoint.z);
        trailLabel.textContent = guideWaypoint.label || 'Waypoint';
      }
    }
    if (nextProgress) {
      progress = nextProgress;
      syncParty();
      magnet = magnetStats(progress);
      rewardView.sync(progress.drops);
      for (const [id, field] of meadow.fieldViews) {
        field.open.visible = canFarmArea(progress, id);
        if (field.locked) field.locked.visible = !field.open.visible;
        if (field.barrier) field.barrier.visible = !field.open.visible;
      }
    }
    if (nextGraphics) {
      const previousDistance = graphics.cameraDistance;
      const previousPerspective = graphics.firstPerson;
      graphics = { ...displayOptions, ...nextGraphics };
      if (graphics.reducedEffects) {
        graphics.bloom = false;
        graphics.particles = graphics.particles === 'off' ? 'off' : 'low';
        graphics.shake = false;
      }
      if (!renderQualities.has(graphics.quality)) graphics.quality = displayOptions.quality;
      if (graphics.cameraDistance !== previousDistance) view.distance = configuredCameraDistance();
      if (graphics.firstPerson !== previousPerspective) {
        cameraInitialized = false;
        canvas.dataset.cameraPerspective = graphics.firstPerson ? 'first-person' : 'third-person';
      }
      renderQuality.update(graphics);
      kit.setMetalReflections?.(graphics.environmentReflections);
      kit.setRareGlow(rareGlowStrength(graphics));
    }
    if (nextControls) {
      const previous = controls;
      controls = { ...controlDefaults, ...nextControls };
      if (Object.keys(controls).some(key => controls[key] !== previous[key])) clearInput();
      if (controls.shiftLockKey !== previous.shiftLockKey || controls.shiftLockMode !== previous.shiftLockMode) {
        heldLockKey = undefined;
        if (shiftLock.active || shiftLock.pending) shiftLock.release();
      }
    }
    const blocked = typeof nextOverlay === 'boolean' ? nextOverlay : overlayOpen;
    const farmKeys = typeof nextFarmingMovement === 'boolean' ? nextFarmingMovement : farmingMovement;
    if (blocked !== overlayOpen || farmKeys !== farmingMovement) {
      overlayOpen = blocked;
      farmingMovement = farmKeys;
      clearInput();
    }
    if ((overlayOpen || !controls.shiftLockEnabled) && (shiftLock.active || shiftLock.pending)) shiftLock.release();
    if (typeof preview === 'boolean') magnetPreview = preview;
    if (nextGenerator) {
      generator = nextGenerator;
      if (!generator.active) stopGeneratorAt = 0;
      canvas.dataset.charging = String(Boolean(generator.active));
    }
    if (typeof owner === 'string') farmOwnerId = owner;
    if (farming !== undefined) mine.sync(farming, farmOwnerId);
    if (farming !== undefined || nextGraphics) syncFarmParty();
    if (Array.isArray(peers)) peerRecords = peers;
    if (Array.isArray(peers) || nextGraphics || farming !== undefined) syncPeers(peerRecords);
    if (Array.isArray(farmingEvents)) {
      const now = performance.now();
      mine.emit(farmingEvents, graphics, farmOwnerId, traveler.position);
      for (const event of farmingEvents) if (event.type === 'damage' || event.type === 'break') {
        const attackerId = event.attackerId || event.ownerId;
        const entry = attackerId === farmOwnerId ? party.get(event.petId) : farmParty.get(`${attackerId}:${event.petId}`);
        if (entry && event.type === 'damage') {
          entry.strikeTime = now;
          entry.strikeTarget = { x: event.x, z: event.z };
        }
        if (entry && event.type === 'break') entry.celebrateTime = now + 320;
      }
    }
  }

  function rootPoint(target, label, height, visible = true) {
    projection.set(target.x, target.y + height, target.z).project(camera);
    const outside = Math.abs(projection.z) > 1 || Math.abs(projection.x) > 1.02 || Math.abs(projection.y) > 1.02;
    label.hidden = !visible || outside;
    if (!label.hidden) {
      label.style.left = `${(projection.x * .5 + .5) * viewportWidth}px`;
      label.style.top = `${(.5 - projection.y * .5) * viewportHeight}px`;
    }
  }

  function updateTrail(time) {
    const here = biomeAt(traveler.position)?.id;
    trail.visible = Boolean(!overlayOpen && guideWaypoint && here === (guideWaypoint.areaId || undefined));
    if (trail.visible) {
      trailGem.rotation.y = graphics.reducedMotion ? .4 : time * .52;
      trailGem.position.y = graphics.reducedMotion ? 1.75 : 1.75 + Math.sin(time * 2) * .19;
    }
    rootPoint(trail.position, trailLabel, 2.2, trail.visible);
  }

  function nearestInteractable(targets) {
    let closest;
    let bestDistance = Infinity;
    for (const target of targets) {
      if (!canInteract(target)) continue;
      const distance = Math.hypot(target.x - traveler.position.x, target.z - traveler.position.z);
      if (distance < bestDistance) {
        closest = target;
        bestDistance = distance;
      }
    }
    return closest;
  }

  function animateRewards(dt, time) {
    rangeRing.visible = magnetPreview;
    if (rangeRing.visible) {
      rangeRing.position.set(traveler.position.x, groundHeight(traveler.position.x, traveler.position.z) + .06, traveler.position.z);
      rangeRing.scale.set(magnet.radius, 1, magnet.radius);
    }
    rewardView.animate(dt, time, traveler.position, magnet, graphics);
  }

  function showBurst({ kind, nodeId, variant = 'normal', amount, currency } = {}) {
    const node = NODES.find(item => item.id === nodeId);
    const lead = kind === 'gather' && node
      ? [...party].find(([, companion]) => companion.form.material === 'titanium') || party.entries().next().value
      : undefined;
    const titaniumLead = lead?.[1].form.material === 'titanium';
    if (lead) harvestTask = { id: lead[0], node, ends: performance.now() + (titaniumLead ? 1090 : 830) };
    const source = kind === 'gather' && node ? node : traveler.position;
    const form = petForm(variant);
    const titanium = form.material === 'titanium' || kind === 'titanium' || titaniumLead;
    const color = new THREE.Color(titanium ? '#a7f6e8' : form.color);
    const giantBurst = titanium || form.size === 'giant';
    const showBurstEffect = !graphics.reducedMotion && (!giantBurst || graphics.giantEffects);
    const density = showBurstEffect ? (particleCount[graphics.particles] || 0) * (giantBurst ? 2 : 1) : 0;
    for (let index = 0; index < density; index++) {
      if (particles.length >= pointPositions.count) particles.shift();
      const angle = index / density * Math.PI * 2;
      const radius = (titanium ? 2 : .85) + Math.random() * 3;
      particles.push({ x: source.x, y: 1, z: source.z, dx: Math.cos(angle) * radius,
        dy: 2 + Math.random() * (titanium ? 3.6 : 2.4), dz: Math.sin(angle) * radius, life: .55 + Math.random() * .5, color });
    }
    if (['hatch', 'titanium'].includes(kind) && graphics.shake && showBurstEffect) shakeEnds = performance.now() + 230;
    if (['collect', 'gather'].includes(kind) && Number.isFinite(amount) && graphics.collectionNumbers) {
      const sum = kind === 'collect' && effect?.currency === currency && effect.elapsed < .22 ? effect.amount + amount : amount;
      effect?.label.remove();
      const label = nameTag(host, `+${sum.toLocaleString('en')} ${currency === 'gold' ? 'Gold' : 'Sunbeams'}`);
      label.style.cssText += ';z-index:2;background:#594027e8;border-color:#f8d47f;color:#ffeeac;box-shadow:0 3px 10px #30201372;font:800 .88rem system-ui';
      label.dataset.collectAmount = String(sum);
      effect = { label, x: source.x, y: groundHeight(source.x, source.z), z: source.z, amount: sum, currency, elapsed: 0 };
    }
  }

  function walkable(x, z, radius = .25) {
    if (!mayEnterExpeditionBiome(progress, x, z, traveler.position)) return false;
    return !meadow.obstacles.some(block => Math.hypot(block.x - x, block.z - z) < block.radius + radius);
  }

  function updateAtmosphere(dt) {
    const biome = biomeAt(traveler.position);
    if (biome !== activeBiome) {
      const previousGate = meadow.fieldViews.get(activeBiome?.id)?.gate;
      if (previousGate) previousGate.visible = true;
      activeBiome = biome;
      const light = SPECIAL_REALM_LIGHT[biome?.id] || OVERWORLD_LIGHT[biome?.id] || BIOME_LIGHT[biome?.id] || meadowLight;
      kit.setMetalLighting?.(light);
      for (const key of Object.keys(atmosphere)) atmosphere[key].set(light[key]);
      const midX = biome?.x || 0;
      const midZ = biome?.z || 0;
      sun.position.set(midX - 18, 33, midZ + 13);
      sun.target.position.set(midX, 0, midZ);
      onBiome?.(biome);
    }
    const mix = graphics.reducedMotion ? 1 : 1 - Math.exp(-dt * 3.2);
    meadow.sky.zenith.value.lerp(atmosphere.sky, mix);
    meadow.sky.horizon.value.lerp(atmosphere.horizon, mix);
    scene.fog.color.lerp(atmosphere.fog, mix);
    skylight.color.lerp(atmosphere.ambient, mix);
    sun.color.lerp(atmosphere.sunlight, mix);
    const fieldView = meadow.fieldViews.get(biome?.id);
    const gate = fieldView?.gate;
    if (gate) {
      const rayX = camera.position.x - traveler.position.x;
      const rayZ = camera.position.z - traveler.position.z;
      const gateLocation = fieldView.gateLocation || gate.position;
      const gateX = gateLocation.x - traveler.position.x;
      const gateZ = gateLocation.z - traveler.position.z;
      const along = (gateX * rayX + gateZ * rayZ) / (rayX ** 2 + rayZ ** 2);
      gate.visible = !(along > 0 && along < 1 && Math.hypot(gateX - along * rayX, gateZ - along * rayZ) < 2.7);
    }
  }

  function groundHeight(x, z) {
    if (Math.hypot((x / 4.35), ((z + 5.3) / 3.13)) < 1) return .23;
    const bridgeX = (x - 16.8) * .984 - (z - 10.5) * .179;
    const bridgeZ = (x - 16.8) * .179 + (z - 10.5) * .984;
    if (Math.abs(bridgeX) < 3.43 && Math.abs(bridgeZ) < 1.49) return .26 + .13 * Math.cos(bridgeX / 2.1);
    return Math.max(workshop.floorHeight(x, z), meadow.terrainHeight?.(x, z) ?? 0);
  }

  function updateTraveler(dt, time) {
    const canMove = gameplayInputOpen();
    const desired = new Set(canMove ? [...held.values(), ...touch] : []);
    const pad = canMove ? controller : null;
    const x = Number(desired.has('right')) - Number(desired.has('left')) + (pad?.x || 0);
    const z = Number(desired.has('back')) - Number(desired.has('forward')) + (pad?.z || 0);
    const movingIntent = x !== 0 || z !== 0;
    const slowWalk = desired.has('slowWalk') || pad?.buttons.has('slowWalk');
    const sprintRequested = controls.sprintMode === 'toggle' ? sprintLatched : desired.has('sprint') || pad?.buttons.has('sprint');
    const sprinting = controls.sprintEnabled && !slowWalk && movingIntent && !generator.active && sprintRequested;
    const speed = sprinting ? PLAYER_SPRINT_SPEED : slowWalk ? PLAYER_SLOW_SPEED : PLAYER_WALK_SPEED;
    const facingCamera = shiftLock.active || graphics.firstPerson;
    direction.set(x * Math.cos(view.yaw) + z * Math.sin(view.yaw), 0,
      z * Math.cos(view.yaw) - x * Math.sin(view.yaw)).clampLength(0, 1).multiplyScalar(speed);
    const previousX = traveler.position.x;
    const previousZ = traveler.position.z;
    const previousHeading = traveler.rotation.y;
    landing = Math.max(0, landing - dt);
    if (generator.active) {
      if (movingIntent) requestGeneratorStop();
      velocity.set(0, 0, 0);
      verticalSpeed = 0;
      airHeight = 0;
      grounded = true;
      const { target } = workshop;
      const span = 1 - Math.exp(-dt * 7.1);
      if (Math.hypot(target.x - traveler.position.x, target.z - traveler.position.z) <= .025) {
        traveler.position.x = target.x;
        traveler.position.z = target.z;
      } else {
        traveler.position.x = THREE.MathUtils.lerp(traveler.position.x, target.x, span);
        traveler.position.z = THREE.MathUtils.lerp(traveler.position.z, target.z, span);
      }
      const turn = angleDelta(target.heading, heading);
      heading += Math.abs(turn) <= .015 ? turn : turn * span;
    } else {
      const steps = Math.max(1, Math.ceil(dt / .028));
      const stepDt = dt / steps;
      const response = !grounded ? 5.8 : direction.lengthSq() ? 13 : 16;
      const acceleration = 1 - Math.exp(-stepDt * response);
      for (let step = 0; step < steps; step++) {
        velocity.lerp(direction, acceleration);
        const nextX = clamp(traveler.position.x + velocity.x * stepDt, -WORLD_LIMIT, WORLD_LIMIT);
        const nextZ = clamp(traveler.position.z + velocity.z * stepDt, -WORLD_LIMIT, WORLD_LIMIT);
        if (walkable(nextX, traveler.position.z)) traveler.position.x = nextX;
        if (walkable(traveler.position.x, nextZ)) traveler.position.z = nextZ;
      }
      if (!movingIntent && velocity.lengthSq() < .003) velocity.set(0, 0, 0);
      if (facingCamera) heading = angleDelta(view.yaw + Math.PI, 0);
      else if (Math.hypot(traveler.position.x - previousX, traveler.position.z - previousZ) > .008) {
        const turn = angleDelta(Math.atan2(traveler.position.x - previousX, traveler.position.z - previousZ), heading);
        heading = angleDelta(heading + turn * (1 - Math.exp(-dt * 14)), 0);
      }
    }
    const floor = groundHeight(traveler.position.x, traveler.position.z);
    if (!grounded) {
      // A jump follows its launch height and lands against the terrain beneath the explorer.
      airTime += Math.min(airTime === 0 ? .14 : .38, Math.max(0, time - jumpAt));
      jumpAt = time;
      verticalSpeed = 7 - 21 * airTime;
      const altitude = takeoffHeight + 7 * airTime - 10.5 * airTime * airTime;
      airHeight = Math.max(0, altitude - floor);
      if (airHeight === 0 && verticalSpeed < 0) {
        verticalSpeed = 0;
        grounded = true;
        landing = .20;
      }
    }
    const travelX = traveler.position.x - previousX;
    const travelZ = traveler.position.z - previousZ;
    const traveled = Math.hypot(travelX, travelZ);
    const moving = traveled / Math.max(.001, dt) > .15;
    const motion = generator.active ? 'crank' : !grounded ? (verticalSpeed > 0 ? 'jump' : 'fall') :
      landing > 0 ? 'land' : moving ? (sprinting ? 'sprint' : 'walk') : 'idle';
    if (canvas.dataset.playerMotion !== motion) {
      canvas.dataset.playerMotion = motion;
      if (motion === 'walk' || motion === 'sprint') onGuideAction?.(motion === 'walk' ? 'move' : 'sprint');
    }
    traveler.position.y = floor + airHeight;
    footprint.position.set(traveler.position.x, .09 + floor, traveler.position.z);
    footprint.visible = !renderer.shadowMap.enabled;
    // Shift Lock keeps the camera and authoritative heading immediate. The visible shoulders catch up smoothly.
    const visualTurn = angleDelta(heading, previousHeading);
    traveler.rotation.y = angleDelta(previousHeading + visualTurn * (graphics.reducedMotion ? 1 : 1 - Math.exp(-dt * 20)), 0);
    const positionChanged = Math.hypot(traveler.position.x - lastMovement.x, traveler.position.z - lastMovement.z) > .005;
    if ((positionChanged || Math.abs(angleDelta(heading, lastMovement.heading)) > .008) && time * 1000 - notifyAt >= 90) {
      notifyAt = time * 1000;
      lastMovement = getPosition();
      onMove?.(lastMovement);
    }
    const dx = travelX / (traveled || 1);
    const dz = travelZ / (traveled || 1);
    const sin = Math.sin(traveler.rotation.y);
    const cos = Math.cos(traveler.rotation.y);
    const side = dx * cos - dz * sin;
    const forward = dx * sin + dz * cos;
    const turn = angleDelta(traveler.rotation.y, previousHeading) / Math.max(.001, dt);
    const gait = !grounded ? (airTime < .12 ? 'takeoff' : verticalSpeed > 0 ? 'airborne' : 'fall')
      : !moving ? (Math.abs(turn) > .8 ? 'turn' : motion)
        : facingCamera && Math.abs(side) > .7 ? (side < 0 ? 'strafe-right' : 'strafe-left')
          : facingCamera && forward < -.65 ? 'backstep' : motion;
    if (canvas.dataset.playerGait !== gait) canvas.dataset.playerGait = gait;
    return { time, distance: traveled, pace: traveled / (Math.max(.001, dt) * PLAYER_WALK_SPEED),
      side, forward, turn, sprinting, grounded, verticalSpeed, airTime, landing };
  }

  function findPetSlot(entry, anchor, facing, side, distance, occupied) {
    const target = companionTarget(anchor, facing, side, distance, {
      scale: entry.scale, limit: WORLD_LIMIT, open: walkable, occupied
    });
    if (target) entry.target.set(target.x, 0, target.z);
    else entry.target.copy(entry.group.position);
  }

  function petCrossesCamera(group, scale) {
    const x = traveler.position.x;
    const y = traveler.position.y + 1.25;
    const z = traveler.position.z;
    const lineX = camera.position.x - x;
    const lineY = camera.position.y - y;
    const lineZ = camera.position.z - z;
    const bodyX = group.position.x - x;
    const bodyY = group.position.y + .88 * scale - y;
    const bodyZ = group.position.z - z;
    if (graphics.firstPerson) return Math.hypot(bodyX, bodyZ) < .68 * scale;
    const length2 = lineX ** 2 + lineY ** 2 + lineZ ** 2;
    function intersects(fromX, fromY, fromZ, radius) {
      const fraction = (fromX * lineX + fromY * lineY + fromZ * lineZ) / length2;
      return fraction > .025 && fraction < .98 && (fromX - lineX * fraction) ** 2 +
        (fromY - lineY * fraction) ** 2 + (fromZ - lineZ * fraction) ** 2 < radius ** 2;
    }
    if (intersects(bodyX, bodyY, bodyZ, .59 * scale)) return true;
    const rig = group.userData.featuredRig;
    if (!rig?.broadWings && !['griffin', 'phoenix', 'dragon'].includes(rig?.type)) return false;
    // Broad wings can cross the view even when the body is outside it.
    const wingX = Math.cos(group.rotation.y) * 1.25 * scale;
    const wingZ = -Math.sin(group.rotation.y) * 1.25 * scale;
    const wingY = bodyY + .27 * scale;
    return intersects(bodyX + wingX, wingY, bodyZ + wingZ, .64 * scale) ||
      intersects(bodyX - wingX, wingY, bodyZ - wingZ, .64 * scale);
  }

  function placeCompanion(entry, leader, facing, index, giantIndex, dt, time, snap = false, task, occupied, regularTeam = 1) {
    const huge = oversized(entry.form);
    const slot = huge ? giantIndex : index;
    const tighterSpace = huge && meadow.rebirthCave?.contains(leader);
    const waiting = tighterSpace && meadow.rebirthCave.waitingArea;
    const sizeOffset = Math.max(0, entry.scale - 3);
    const { side, back: distance } = companionFormationSlot(slot, regularTeam, entry.scale, { giant: huge, waiting: Boolean(waiting) });
    const anchor = task || waiting || leader;
    const targetSide = task ? (slot % 2 ? -1 : 1) * (huge ? 1.8 + sizeOffset : .65) : side;
    const targetDistance = task ? (huge ? 1.3 + sizeOffset : .55) : distance;
    findPetSlot(entry, anchor, waiting && !task ? 0 : huge ? view.yaw : facing, targetSide, targetDistance, occupied);
    entry.avoidSide = side > 0 ? -1 : 1;
    animatePet(entry, leader, facing, dt, time, snap || entry.entering, Boolean(task), undefined, occupied);
    entry.entering = false;
  }

  function placeParty(dt, time, now, snap = false) {
    let regular = 0;
    let giant = 0;
    const occupied = [];
    let regularTeam = 0;
    for (const entry of party.values()) if (!oversized(entry.form)) regularTeam++;
    for (const [id, entry] of party) {
      const pose = mine.poses.get(farmOwnerId)?.get(id);
      if (pose) {
        entry.inFarm = true;
        placeMiningCompanion(entry, pose, dt, time);
        continue;
      }
      if (entry.inFarm) {
        entry.inFarm = false;
        entry.greetAt = time;
        entry.group.visible = entry.shadow.visible = true;
        if (!nearbyPetModel(entry.group.position, false)) entry.entering = true;
      }
      const task = harvestTask?.id === id && harvestTask.ends > now ? harvestTask.node : undefined;
      placeCompanion(entry, traveler.position, heading, regular, giant, dt, time, snap, task, occupied, regularTeam);
      occupied.push(entry);
      if (oversized(entry.form)) giant++;
      else regular++;
    }
  }

  function placeMiningCompanion(entry, pose, dt, time) {
    entry.target.set(pose.x, 0, pose.z);
    const visible = nearbyPetModel(pose, entry.group.visible);
    const reappearing = visible && !entry.group.visible;
    entry.group.visible = entry.shadow.visible = visible;
    if (visible) animatePet(entry, traveler.position, pose.heading || 0, dt, time, reappearing, pose.state === 'attack', pose);
    else {
      entry.label.hidden = true;
      entry.group.position.copy(entry.target);
    }
    entry.entering = false;
  }

  function greetPet(id) {
    const pet = party.get(id);
    if (!pet || pet.group.position.distanceTo(traveler.position) > 6.8) return false;
    pet.greetAt = performance.now() / 1000;
    return true;
  }

  function animatePet(entry, leader, heading, dt, time, snap, working, pose, occupied) {
    const { group, label, variant, form, shadow } = entry;
    const huge = oversized(form);
    const displayed = huge && graphics.compactGiants ? 1.55 : entry.scale;
    const renderScale = snap ? displayed : THREE.MathUtils.lerp(group.scale.x, displayed, 1 - Math.exp(-dt * 10));
    group.scale.setScalar(renderScale);
    shadow.scale.set(.55 * renderScale, 1, .43 * renderScale);
    const dx = entry.target.x - group.position.x;
    const dz = entry.target.z - group.position.z;
    const distance = Math.hypot(dx, dz);
    const previousX = group.position.x;
    const previousZ = group.position.z;
    const previousHeading = group.rotation.y;
    const margin = entry.scale * .30;
    if (snap || pose) {
      const step = snap ? 1 : Math.min(1 - Math.exp(-dt * 9.5), (huge ? 10 : 12) * dt / Math.max(.01, distance));
      group.position.x += dx * step;
      group.position.z += dz * step;
      entry.follow = undefined;
    } else if (dt > 0) {
      const open = (x, z) => walkable(x, z, margin);
      const next = approachCompanion(group.position, entry.target, entry.follow, {
        dt, huge, working, preferredSide: entry.avoidSide, open
      });
      const spaced = companionSpace(next, entry.scale, occupied, dt, open);
      group.position.x = spaced.x;
      group.position.z = spaced.z;
      entry.follow = next;
    }
    const gapX = group.position.x - leader.x;
    const gapZ = group.position.z - leader.z;
    const gap = Math.hypot(gapX, gapZ);
    const clearance = .61 + .61 * entry.scale;
    if (!snap && !pose && gap > .01 && gap < clearance) {
      const span = Math.min(clearance - gap, dt * 5) / gap;
      const x = clamp(group.position.x + gapX * span, -WORLD_LIMIT, WORLD_LIMIT);
      const z = clamp(group.position.z + gapZ * span, -WORLD_LIMIT, WORLD_LIMIT);
      if (walkable(x, z, margin)) group.position.set(x, group.position.y, z);
    }
    const displacement = snap ? 0 : Math.hypot(group.position.x - previousX, group.position.z - previousZ);
    const measuredSpeed = dt > 0 ? displacement / dt : 0;
    entry.travel = (entry.travel || 0) + displacement;
    entry.pace = snap ? 0 : THREE.MathUtils.damp(entry.pace || 0, measuredSpeed, 15, dt);
    const animating = !graphics.reducedMotion && (variant === 'normal' || graphics.rareAnimations);
    const rig = group.userData.featuredRig;
    const articulatedRoot = rig?.groundedGait || rig?.handlesRootMotion;
    const gaitPhase = (entry.travel / Math.max(.85, renderScale)) * 7.2;
    const stride = animating && !articulatedRoot ? Math.sin(gaitPhase) * Math.min(1, entry.pace / 2.8) : 0;
    const hop = Math.abs(stride) * (huge ? .095 : .14) * (group.userData.strideScale ?? 1);
    const floor = groundHeight(group.position.x, group.position.z);
    const sinceStrike = time - (entry.strikeTime ?? -1000) / 1000;
    const strike = companionStrikePose(group, sinceStrike, !animating);
    const strikeHeading = entry.strikeTarget
      ? Math.atan2(entry.strikeTarget.x - group.position.x, entry.strikeTarget.z - group.position.z) : undefined;
    const sinceBreak = time - (entry.celebrateTime ?? -1000) / 1000;
    const celebration = animating && (!huge || graphics.giantEffects) && sinceBreak >= 0 && sinceBreak < .5
      ? Math.sin(Math.PI * sinceBreak / .5) : 0;
    const sinceGreeting = time - (entry.greetAt ?? -1000);
    const greeting = animating && !working && !strike.strength && sinceGreeting >= 0 && sinceGreeting < 1.55
      ? Math.sin(Math.PI * sinceGreeting / 1.55) * Math.max(0, 1 - entry.pace / 3) : 0;
    const rigInfluence = articulatedRoot ? 0 : rig ? .27 : 1;
    group.position.y = hop + floor + strike.lift * rigInfluence + (articulatedRoot ? 0 : celebration * (huge ? .12 : .25));
    group.rotation.x = strike.pitch * rigInfluence;
    group.rotation.z = (huge ? stride * .023 : 0) + strike.lean * rigInfluence + (articulatedRoot ? 0 : celebration * .085);
    shadow.position.set(group.position.x, .09 + floor, group.position.z);
    if (huge) fadeCompanion(entry, petCrossesCamera(group, renderScale), dt);
    shadow.visible = group.visible && (entry.opacity ?? 1) > .65 && !renderer.shadowMap.enabled;
    if (snap) group.rotation.y = heading;
    else {
      const moving = displacement > .001 && (!pose || !working);
      const facing = strike.strength && strikeHeading !== undefined ? strikeHeading :
        moving ? Math.atan2(group.position.x - previousX, group.position.z - previousZ) :
          !working && distance > .35 ? Math.atan2(dx, dz) : heading;
      group.rotation.y += angleDelta(facing, group.rotation.y) * (1 - Math.exp(-dt * (huge ? 3 : 6.5)));
    }
    const turn = dt > 0 && !snap ? clamp(angleDelta(group.rotation.y, previousHeading) / dt, -5, 5) : 0;
    if (group.userData.aura) {
      group.userData.aura.visible = graphics.petGlow && (!form.shiny || graphics.shinyEffects) && (!huge || graphics.giantEffects);
      if (animating && !graphics.reducedFlash && group.userData.aura.visible) group.userData.aura.rotation.z = time * .74;
    }
    if (!rig && !group.userData.overworldMotion) {
      group.userData.wings?.forEach((wing, index) => {
        wing.rotation.z = animating ? Math.sin(time * (5.5 + Math.min(5, entry.pace))) * .24 * (index ? 1 : -1) : 0;
      });
      if (group.userData.tail) group.userData.tail.rotation.y = animating ? Math.sin(time * 2.4 + gaitPhase) * .22 : 0;
    }
    const strikeDistance = entry.strikeTarget
      ? Math.hypot(entry.strikeTarget.x - group.position.x, entry.strikeTarget.z - group.position.z) : undefined;
    const state = strike.strength ? 'attacking' : celebration > 0 ? 'celebrating' : greeting > 0 ? 'greeting'
      : entry.pace > 4.2 ? 'running' : entry.pace > .22 ? pose ? 'walking' : 'following'
        : working ? 'attacking' : Math.abs(turn) > 1.1 ? 'turning' : pose ? 'resting' : 'idle';
    const yaw = group.rotation.y;
    const cos = Math.cos(yaw) * renderScale;
    const sin = Math.sin(yaw) * renderScale;
    animateCompanion(group, time, { activity: Math.min(1, entry.pace / 5), working, strikeAge: sinceStrike, strikeDistance,
      strikeHeading, attackEffects: !graphics.reducedEffects && graphics.particles !== 'off' && (!huge || graphics.giantEffects),
      celebration, greeting, appearanceEffects: {
        shine: graphics.petGlow && graphics.shinyEffects && (!huge || graphics.giantEffects),
        metalGlints: graphics.petGlow && graphics.chromeSparkles && (!huge || graphics.giantEffects),
        intensity: graphics.sparkleIntensity * (graphics.reducedEffects ? .32 : 1) * (entry.opacity ?? 1),
        particles: graphics.reducedEffects && graphics.particles !== 'off' ? 'low' : graphics.particles,
        quality: graphics.quality,
        reducedFlash: graphics.reducedFlash || graphics.reducedEffects,
        bloom: graphics.metallicBloom, trails: graphics.metallicTrails
      },
      reducedMotion: !animating, dt, pace: entry.pace, travel: entry.travel, turn, state,
      ground: articulatedRoot ? (x, z) => (groundHeight(group.position.x + x * cos + z * sin,
        group.position.z + z * cos - x * sin) - floor) / renderScale : undefined });
    rootPoint(group.position, label, 2.04 * renderScale, graphics.showPetNames && group.visible && (entry.opacity ?? 1) > .65);
  }

  function updateCamera(dt, now) {
    const insideCave = meadow.rebirthCave?.contains(traveler.position);
    const zoom = (insideCave ? Math.min(view.distance, 10.6) : view.distance) * (camera.aspect < 1 ? 1.14 : 1);
    const tilt = insideCave ? Math.max(.60, view.tilt) : view.tilt;
    const horizontal = Math.cos(tilt) * zoom;
    const sin = Math.sin(view.yaw);
    const cos = Math.cos(view.yaw);
    const targetFov = cameraFovDegrees(graphics.cameraFov);
    const fov = graphics.reducedMotion ? targetFov : THREE.MathUtils.damp(camera.fov, targetFov, 13, dt);
    if (Math.abs(fov - camera.fov) > .01) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
    traveler.visible = !graphics.firstPerson;
    if (graphics.firstPerson) {
      cameraTarget.set(traveler.position.x, traveler.position.y + 1.77, traveler.position.z);
      const distance = Math.cos(eyePitch) * 6;
      cameraFocus.set(cameraTarget.x - sin * distance, cameraTarget.y + Math.sin(eyePitch) * 6, cameraTarget.z - cos * distance);
      camera.position.copy(cameraTarget);
      cameraInitialized = true;
      camera.lookAt(cameraFocus);
      camera.updateMatrixWorld();
      return;
    }
    const wantedShoulder = shiftLock.active ? (2 * clamp(graphics.cameraShoulder, 0, 1) - 1) * (insideCave ? 1.22 : 1.86) : 0;
    shoulder = graphics.reducedMotion ? wantedShoulder : THREE.MathUtils.damp(shoulder, wantedShoulder, 13, dt);
    const floor = traveler.position.y - airHeight * .72;
    cameraAnchor.set(traveler.position.x, floor + 1.3, traveler.position.z);
    cameraPivot.copy(cameraAnchor);
    if (Math.abs(shoulder) > .001) {
      cameraPivot.x += cos * shoulder;
      cameraPivot.z -= sin * shoulder;
      cameraPivot.lerpVectors(cameraAnchor, cameraPivot,
        cameraClearance(cameraAnchor, cameraPivot, meadow.obstacles, groundHeight));
    }
    cameraTarget.set(cameraPivot.x + horizontal * sin, floor + 1.3 + Math.sin(tilt) * zoom,
      cameraPivot.z + horizontal * cos);
    if (now < shakeEnds) cameraTarget.x += Math.sin(now * .21) * (shakeEnds - now) / 240 * .15;
    cameraFocus.set(cameraPivot.x - sin * 2, floor + 1.47, cameraPivot.z - cos * 2);
    const clearance = cameraClearance(cameraPivot, cameraTarget, meadow.obstacles, groundHeight);
    cameraTarget.lerpVectors(cameraPivot, cameraTarget, clearance);
    if (!cameraInitialized || graphics.reducedMotion || clearance < 1 && camera.position.distanceToSquared(cameraPivot) > cameraTarget.distanceToSquared(cameraPivot)) {
      camera.position.copy(cameraTarget);
    } else {
      camera.position.lerp(cameraTarget, 1 - Math.exp(-dt * 8.2));
      const smoothingClearance = cameraClearance(cameraPivot, camera.position, meadow.obstacles, groundHeight);
      if (smoothingClearance < 1) camera.position.lerpVectors(cameraPivot, camera.position, smoothingClearance);
    }
    cameraInitialized = true;
    camera.lookAt(cameraFocus);
    camera.updateMatrixWorld();
  }

  function draw(now) {
    if (destroyed) return;
    frame = requestAnimationFrame(draw);
    const active = held.size || touch.size || pointer || shiftLock.active || controller?.x || controller?.z ||
      controller?.lookX || controller?.lookY || !grounded || particles.length || rewardView.active ||
      mine.active || generator.active || velocity.lengthSq() > .02;
    const minimumInterval = graphics.quality === 'low' ? (active ? 30 : 50) : (active ? 0 : 28);
    if (prior && now - prior < minimumInterval) return;
    const elapsed = prior ? Math.max(0, (now - prior) / 1000) : .016;
    const dt = Math.min(elapsed, .14);
    prior = now;
    if (document.hidden || viewportWidth <= 1 || viewportHeight <= 1) return;
    const time = now / 1000;
    pollController(dt);
    // Keep slow displays responsive without allowing a long browser stall to award a large movement step.
    const movement = updateTraveler(Math.min(elapsed, .38), time);
    workshop.update(dt, { ...generator, reducedMotion: graphics.reducedMotion }, traveler);
    animateExplorer(traveler, { ...movement, dt, groundAt: groundHeight, crank: generator.active, reducedMotion: graphics.reducedMotion });
    meadow.rebirthCave?.update(traveler.position, { reducedMotion: graphics.reducedMotion });
    meadow.updateScenery?.(time, graphics, traveler.position, progress);
    storyCharacters.update(time, traveler.position, graphics.reducedMotion);
    animateRewards(dt, time);

    const proximity = nearestInteractable(meadow.interactables);
    if (proximity !== activeTarget) {
      activeTarget = proximity;
      onProximity?.(proximity ? { type: proximity.type, id: proximity.id, label: proximity.label } : null);
    }
    const speaker = nearestInteractable(talkingPosts);
    if (speaker !== activeTalk) {
      activeTalk = speaker;
      onStoryProximity?.(speaker ? { id: speaker.id, name: speaker.name, label: speaker.label } : null);
    }
    for (const [id, model] of meadow.nodeViews) {
      model.resource.visible = (progress?.nodeReadyAt?.[id] || 0) <= Date.now();
      model.halo.visible = activeTarget?.id === id;
      if (model.halo.visible && !graphics.reducedMotion) model.halo.scale.setScalar(1.03 + Math.sin(time * 3.8) * .065);
    }
    for (const [id, marker] of meadow.markers) {
      marker.sign.visible = marker.beacon.visible = !progress?.surveyed?.includes(id);
      if (marker.beacon.visible && !graphics.reducedMotion) marker.beacon.rotation.y = time * .63;
    }

    updateCamera(dt, now);
    updateTrail(time);

    mine.animate(dt, time, traveler.position, graphics);
    placeParty(dt, time, now);
    for (const entry of farmParty.values()) placeMiningCompanion(entry, entry.pose, dt, time);
    for (const entry of otherPlayers.values()) {
      const { x, z } = entry.group.position;
      const priorHeading = entry.group.rotation.y;
      entry.group.position.lerp(entry.target, 1 - Math.exp(-dt * 12));
      entry.group.rotation.y += angleDelta(entry.direction, entry.group.rotation.y) * (1 - Math.exp(-dt * 12));
      const distance = Math.hypot(entry.group.position.x - x, entry.group.position.z - z);
      const dx = (entry.group.position.x - x) / (distance || 1);
      const dz = (entry.group.position.z - z) / (distance || 1);
      const sin = Math.sin(entry.group.rotation.y);
      const cos = Math.cos(entry.group.rotation.y);
      const speed = distance / Math.max(.001, dt);
      animateExplorer(entry.group, { dt, time, distance, pace: speed / PLAYER_WALK_SPEED,
        side: dx * cos - dz * sin, forward: dx * sin + dz * cos,
        turn: angleDelta(entry.group.rotation.y, priorHeading) / Math.max(.001, dt), groundAt: groundHeight,
        sprinting: speed > PLAYER_WALK_SPEED * 1.20, reducedMotion: graphics.reducedMotion });
      rootPoint(entry.group.position, entry.label, 2.43);
      if (entry.companion) placeCompanion(entry.companion, entry.group.position, entry.group.rotation.y, 0, 0, dt, time);
    }
    for (let i = particles.length - 1; i >= 0; i--) {
      const particle = particles[i];
      particle.life -= dt;
      if (particle.life <= 0) { particles.splice(i, 1); continue; }
      particle.x += particle.dx * dt;
      particle.z += particle.dz * dt;
      particle.y += particle.dy * dt;
      particle.dy -= dt * 5.2;
    }
    sparkles.visible = particles.length > 0 && !graphics.reducedMotion && graphics.particles !== 'off';
    if (sparkles.visible) {
      particles.forEach((particle, i) => {
        pointPositions.setXYZ(i, particle.x, particle.y, particle.z);
        pointColors.setXYZ(i, particle.color.r, particle.color.g, particle.color.b);
      });
      pointGeometry.setDrawRange(0, particles.length);
      pointPositions.needsUpdate = true;
      pointColors.needsUpdate = true;
    }
    if (effect) {
      effect.elapsed += dt;
      const lift = graphics.reducedMotion ? 0 : THREE.MathUtils.smoothstep(effect.elapsed, 0, .9) * .94;
      rootPoint(effect, effect.label, 1.9 + lift, graphics.collectionNumbers);
      effect.label.style.opacity = String(clamp((1.15 - effect.elapsed) * 2, 0, 1));
      if (effect.elapsed > 1.15) {
        effect.label.remove();
        effect = undefined;
      }
    }

    updateAtmosphere(dt);
    if (renderSuspended) return;
    meadow.sky.follow(camera.position);
    renderQuality.draw(traveler.position);
    if (!ready) {
      ready = true;
      onReady?.({ available: true });
    }
  }

  frame = requestAnimationFrame(draw);
  return { update, setInput, getPosition, setPosition, jump, interact, talk, resetCamera, switchShoulder, showBurst, greetPet,
    setAppearance: appearance => setExplorerAppearance(traveler, appearance),
    toggleShiftLock: shiftLock.toggle, releaseShiftLock: shiftLock.release, destroy() {
    if (destroyed) return;
    destroyed = true;
    if (shiftLock.active || shiftLock.pending) shiftLock.release();
    lifetime.abort();
    observer.disconnect();
    cancelAnimationFrame(frame);
    for (const entry of [...party.values(), ...otherPlayers.values(), ...farmParty.values()]) {
      restoreCompanionMaterials(entry);
      entry.label?.remove();
    }
    effect?.label.remove();
    for (const entry of otherPlayers.values()) if (entry.companion) {
      restoreCompanionMaterials(entry.companion);
      entry.companion.label.remove();
    }
    mine.destroy();
    rewardView.destroy();
    trailLabel.remove();
    disposeScene(scene, kit);
    renderQuality.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
    canvas.remove();
  } };
}
