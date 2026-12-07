import * as THREE from './vendor/three/three.module.min.js';
import { animateCompanion, companionStrikePose, createModelKit, createPet, disposeModelInstances, petModelBounds } from './models.js?v=20261207-4';

const defaultView = { yaw: .58, pitch: .19, zoom: 1 };
const viewYaw = { front: 0, side: Math.PI / 2, rear: Math.PI };
const clamp = (value, lower, upper) => Math.max(lower, Math.min(upper, value));
const lightPresets = {
  daylight: ['#fff0d2', 2.85, '#9beeff', 2.7, '#ffd6a9', .9, '#fffff5', '#737293', 1.9],
  moonlight: ['#d5dcff', 2.6, '#99b7ff', 3.15, '#baa9ec', .62, '#dce4ff', '#263765', 1.65],
  neutral: ['#fffefe', 3.2, '#e7efff', 1.6, '#fffefe', 1.1, '#ffffff', '#8b929a', 2.05]
};

function contactShadow() {
  const size = 32;
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const index = (x + y * size) * 4;
    const radius = Math.hypot(x - size / 2 + .5, y - size / 2 + .5) / (size / 2);
    data.set([11, 25, 26, Math.round(145 * Math.max(0, 1 - radius) ** 2)], index);
  }
  const texture = new THREE.DataTexture(data, size, size);
  texture.needsUpdate = true;
  texture.magFilter = THREE.LinearFilter;
  return texture;
}

export function mountPetStudio(stage, species, {
  reducedMotion = false, appearanceEffects, environmentReflections = true, glowStrength = 1, large = false, onUnavailable
} = {}) {
  const canvas = stage.querySelector('canvas');
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.setClearColor(0, 0);
  renderer.setPixelRatio(Math.min(1.65, window.devicePixelRatio || 1));
  const kit = createModelKit();
  kit.setMetalReflections?.(environmentReflections);
  kit.setRareGlow(glowStrength);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, 1, .025, 100);
  const key = new THREE.DirectionalLight('#fff0d2', 2.85);
  const rim = new THREE.DirectionalLight('#9beeff', 2.7);
  const fill = new THREE.DirectionalLight('#ffd6a9', .9);
  const ambient = new THREE.HemisphereLight('#fffff5', '#737293', 1.9);
  key.position.set(2, 5, 5);
  rim.position.set(-3, 3, -4);
  fill.position.set(-4, -1, 4);
  scene.add(key, rim, fill, ambient);

  const target = new THREE.Group();
  const crystal = kit.paint('#6ec2c7', .19, .24, 'polished');
  const tip = kit.mesh(target, 'gem', crystal, 0, .46, 0, .22, .47, .20, [.05, .24, -.12]);
  kit.mesh(target, 'gem', '#b6ebe2', -.24, .20, .07, .112, .245, .103, [-.15, 0, -.38]);
  kit.mesh(target, 'gem', '#7f90b8', .17, .15, .10, .14, .25, .12, [.18, .1, .21]);
  const pulse = kit.mesh(target, 'ring', kit.paint('#affff7', .6), 0, .04, 0, .25, .25, .25, [-Math.PI / 2, 0, 0]);
  target.visible = false;
  scene.add(target);

  const shadowMap = contactShadow();
  const shadowMaterial = new THREE.MeshBasicMaterial({ map: shadowMap, transparent: true, depthWrite: false });
  const shadowGeometry = new THREE.PlaneGeometry(2, 2);
  const shadow = new THREE.Mesh(shadowGeometry, shadowMaterial);
  shadow.rotation.x = -Math.PI / 2;
  scene.add(shadow);

  let pet;
  let mode = 'idle';
  let timing;
  let startedAt = performance.now();
  let lastDraw = -Infinity;
  let frame;
  let stopped = false;
  let drag;
  const focus = new THREE.Vector3();
  const modelSize = new THREE.Vector3();
  let bounds;
  let attackBounds;
  const startingView = { ...defaultView, zoom: large ? 1.12 : defaultView.zoom };
  let view = { ...startingView };

  function schedule() {
    if (!stopped && frame === undefined) frame = requestAnimationFrame(draw);
  }

  function resize() {
    const { clientWidth, clientHeight } = stage;
    if (!clientWidth || !clientHeight) return;
    renderer.setSize(clientWidth, clientHeight, false);
    camera.aspect = clientWidth / clientHeight;
    camera.updateProjectionMatrix();
    schedule();
  }

  function lookAtPet() {
    const composition = mode === 'attack' ? attackBounds : bounds;
    focus.copy(composition.center);
    const verticalFov = THREE.MathUtils.degToRad(camera.fov / 2);
    const fov = Math.min(verticalFov, Math.atan(Math.tan(verticalFov) * camera.aspect));
    const distance = composition.radius * 1.08 / Math.sin(fov) / view.zoom;
    const alongGround = distance * Math.cos(view.pitch);
    camera.position.set(focus.x + Math.sin(view.yaw) * alongGround,
      focus.y + Math.sin(view.pitch) * distance, focus.z + Math.cos(view.yaw) * alongGround);
    camera.lookAt(focus);
  }

  function draw(now) {
    frame = undefined;
    if (!pet || stopped) return;
    if (now - lastDraw < 32) { schedule(); return; }
    const dt = Math.min(.10, (now - lastDraw) / 1000);
    lastDraw = now;
    const time = (now - startedAt) / 1000;
    const moving = mode === 'move' || mode === 'run';
    const attacking = mode === 'attack';
    const strikeAge = attacking ? Math.max(0, time) % timing.interval : Infinity;
    const pose = companionStrikePose(pet, strikeAge, reducedMotion);
    const stepping = moving && !reducedMotion ? Math.abs(Math.sin(time * timing.speed * 1.7)) : 0;
    const stride = pet.userData.strideScale ?? 1;
    const rig = pet.userData.featuredRig;
    const rootDriven = rig?.groundedGait || rig?.handlesRootMotion;
    pet.position.y = rootDriven ? 0 : stepping * .055 * modelSize.y * stride + pose.lift * stride;
    pet.rotation.x = rootDriven ? 0 : pose.pitch * stride;
    pet.rotation.z = rootDriven ? 0 : pose.lean * stride;
    if (!reducedMotion && !pet.userData.overworldMotion && !pet.userData.featuredRig) {
      pet.userData.wings?.forEach((wing, index) => {
        wing.rotation.z = Math.sin(time * (moving ? 9 : 5.5)) * (moving ? .33 : .18) * (index ? 1 : -1);
      });
      if (pet.userData.tail) pet.userData.tail.rotation.y = Math.sin(time * (moving ? 6.3 : 1.9)) * .21;
    }
    const pace = moving ? timing.speed * (mode === 'run' ? .96 : .37) : 0;
    const greeting = mode === 'greet' ? Math.sin(Math.PI * Math.min(1, time / 1.38)) : 0;
    const state = attacking ? 'attacking' : moving ? mode === 'run' ? 'running' : 'walking' : mode === 'greet' ? 'greeting' : 'idle';
    animateCompanion(pet, time, { activity: Math.min(1, pace / 5), working: attacking, appearanceEffects,
      strikeAge, strikeDistance: timing.reach, strikeHeading: 0, reducedMotion, dt, pace, travel: time * pace,
      state, greeting, celebration: greeting * .60 });
    tip.rotation.z = -.12 + pose.strength * .13;
    pulse.visible = pose.strength > .07;
    pulse.scale.setScalar(.25 + pose.strength * .55);
    lookAtPet();
    renderer.render(scene, camera);
    if (!reducedMotion) schedule();
  }

  function setVariant(variant, stats, gear = [], metallicId) {
    if (pet) {
      pet.removeFromParent();
      disposeModelInstances(pet);
    }
    pet = createPet(species, variant, kit, gear, { metallicId });
    if (pet.userData.aura) pet.userData.aura.visible = false;
    const size = petModelBounds(pet);
    size.getSize(modelSize);
    bounds = size.getBoundingSphere(new THREE.Sphere());
    const reach = Math.max(.8, size.max.z + Math.min(1, stats.attackRange));
    target.position.set(0, .025, reach);
    target.scale.setScalar(clamp(modelSize.y * .55, .6, 1.8));
    attackBounds = size.union(new THREE.Box3().setFromObject(target)).getBoundingSphere(new THREE.Sphere());
    shadow.scale.set(Math.max(.7, modelSize.x * .66), Math.max(.8, modelSize.z * .69), 1);
    timing = { interval: 1 / stats.attackRate, speed: stats.moveSpeed, reach };
    startedAt = performance.now();
    scene.add(pet);
    schedule();
    return pet.scale.x;
  }

  function setMode(next) {
    mode = next;
    target.visible = next === 'attack';
    startedAt = performance.now();
    schedule();
  }

  function zoom(amount) {
    view.zoom = clamp(view.zoom * amount, .68, 2.05);
    schedule();
  }

  function setView(preset) {
    view = preset === 'reset' ? { ...startingView } : { ...view, yaw: viewYaw[preset], pitch: .10 };
    schedule();
  }

  function setLighting(preset) {
    if (!Object.hasOwn(lightPresets, preset)) return;
    const [primary, primaryIntensity, edge, edgeIntensity, front, frontIntensity,
      sky, ground, ambientIntensity] = lightPresets[preset];
    key.color.set(primary);
    key.intensity = primaryIntensity;
    rim.color.set(edge);
    rim.intensity = edgeIntensity;
    fill.color.set(front);
    fill.intensity = frontIntensity;
    ambient.color.set(sky);
    ambient.groundColor.set(ground);
    ambient.intensity = ambientIntensity;
    stage.dataset.lighting = preset;
    schedule();
  }

  function orbit(dx, dy) {
    view.yaw -= dx * .012;
    view.pitch = clamp(view.pitch + dy * .010, -.18, 1.05);
    schedule();
  }

  const controls = new AbortController();
  const { signal } = controls;
  canvas.addEventListener('pointerdown', event => {
    if (drag || event.button !== 0) return;
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY };
    canvas.setPointerCapture(event.pointerId);
    canvas.focus({ preventScroll: true });
    stage.dataset.dragging = 'true';
  }, { signal });
  canvas.addEventListener('pointermove', event => {
    if (drag?.id !== event.pointerId) return;
    orbit(event.clientX - drag.x, event.clientY - drag.y);
    drag.x = event.clientX;
    drag.y = event.clientY;
  }, { signal });
  canvas.addEventListener('lostpointercapture', () => {
    drag = null;
    delete stage.dataset.dragging;
  }, { signal });
  canvas.addEventListener('wheel', event => {
    event.preventDefault();
    zoom(Math.exp(clamp(-event.deltaY, -90, 90) * .007));
  }, { passive: false, signal });
  canvas.addEventListener('keydown', event => {
    switch (event.key) {
      case 'ArrowLeft': orbit(18, 0); break;
      case 'ArrowRight': orbit(-18, 0); break;
      case 'ArrowUp': orbit(0, 12); break;
      case 'ArrowDown': orbit(0, -12); break;
      case '+': case '=': zoom(1.2); break;
      case '-': zoom(1 / 1.2); break;
      case 'Home': setView('reset'); break;
      default: return;
    }
    event.preventDefault();
  }, { signal });
  canvas.addEventListener('webglcontextlost', () => {
    dispose();
    onUnavailable?.();
  }, { once: true, signal });
  const observer = new ResizeObserver(resize);
  observer.observe(stage);
  resize();

  function dispose() {
    if (stopped) return;
    stopped = true;
    if (frame !== undefined) cancelAnimationFrame(frame);
    controls.abort();
    observer.disconnect();
    if (pet) disposeModelInstances(pet);
    kit.dispose();
    shadowGeometry.dispose();
    shadowMaterial.dispose();
    shadowMap.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
  }

  return { setVariant, setMode, setView, setLighting, zoom, dispose };
}
