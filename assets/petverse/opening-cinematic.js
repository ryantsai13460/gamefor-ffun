import * as THREE from './vendor/three/three.module.min.js';
import { PETS } from './model.js?v=20261207-4';
import { animateCompanion, createModelKit, createPet, createTraveler } from './models.js?v=20261207-4';
import { animateExplorer } from './explorer-model.js?v=20261207-4';
import { animateStoryCharacter, createStoryCharacter } from './story-characters.js?v=20261202-2';

const beats = [
  { title: 'The Wayline', subtitle: 'Professor Pebble: Long ago, the Wayline carried a note between every dimension. Even the largest companions listened.', seconds: 8 },
  { title: 'The Fracture', subtitle: 'Professor Pebble: One night, the central crystal shattered. The portals closed, and each dimension heard a different echo.', seconds: 8 },
  { title: 'Arrival in Sunstep', subtitle: 'Professor Pebble: Welcome, explorer. This Twigpup still hears the crystals. Listen closely and you might hear them, too.', seconds: 10 }
];
const findPet = id => PETS.find(species => species.id === id);
const mix = THREE.MathUtils.lerp;
const smooth = (value, low, high) => THREE.MathUtils.smoothstep(value, low, high);

function crystal(kit, group, x, y, z, size, hue) {
  const core = new THREE.Group();
  group.add(core);
  core.position.set(x, y, z);
  const trim = kit.paint(hue, .40, .24, 'polished');
  kit.mesh(core, 'gem', trim, 0, 0, 0, size * .69, size * 1.31, size, [.15, .30, .18]);
  kit.mesh(core, 'gem', kit.paint('#d1fff0', .82), -.13 * size, .12 * size, .08 * size,
    size * .23, size * 1.16, size * .38, [.15, .30, .18]);
  return core;
}

function stoneArch(kit, origin, radius, hue) {
  const { mesh, paint } = kit;
  for (let index = 0; index <= 12; index += 1) {
    const turn = index * Math.PI / 12;
    const x = radius * Math.cos(turn);
    const y = 1.36 + radius * Math.sin(turn);
    const face = index % 2 ? '#47576a' : '#364653';
    mesh(origin, 'box', face, x, y, 0, .63, .84, .53, [0, 0, turn]);
    mesh(origin, 'box', '#1a2b36', x, y, .278, .24, .57, .028, [0, 0, turn]);
    mesh(origin, 'box', paint(hue, .62), x, y, .299, .074, .39, .019, [0, 0, turn]);
  }
  for (const side of [-1, 1]) {
    mesh(origin, 'box', '#31404b', side * radius, .67, 0, .79, 1.39, .75);
    mesh(origin, 'box', '#536674', side * radius, .13, 0, 1.04, .26, 1.02);
  }
}

function lightScene(sky, ground, fog, intensity = 2.8) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(sky);
  scene.fog = new THREE.FogExp2(sky, fog);
  const sun = new THREE.DirectionalLight(ground, intensity);
  sun.position.set(2.5, 7, 5);
  const rim = new THREE.DirectionalLight('#9fe8ff', 1.7);
  rim.position.set(-6, 4, -4);
  scene.add(new THREE.HemisphereLight('#daebff', '#76554b', 2.15), sun, rim);
  return scene;
}

function ringField(kit, scene) {
  const { mesh, paint } = kit;
  const colors = ['#89e6df', '#ffc974', '#d995dd'];
  for (let index = 0; index < 66; index += 1) {
    const angle = index * 2.399963;
    const span = 15 + index % 7 * 3.1;
    const size = .025 + index % 7 * .012;
    mesh(scene, 'gem', paint('#bce7ef', .54), Math.cos(angle) * span, 2 + index % 11 * 1.35,
      Math.sin(angle) * span - 8, size, size * 1.5, size);
  }
  for (let index = 0; index < colors.length; index += 1) {
    const gate = new THREE.Group();
    const x = (index - 1) * 5.45;
    gate.position.set(x, 0, -4 - Math.abs(index - 1) * 1.8);
    gate.rotation.y = (1 - index) * .32;
    scene.add(gate);
    mesh(gate, 'beam', '#293843', 0, -.43, 0, 2.38, .86, 2.38);
    stoneArch(kit, gate, 1.60, colors[index]);
    mesh(gate, 'round', paint(colors[index], .46, .32, 'soft'), 0, 1.35, -.14, 1.08, 1.51, .085);
    mesh(gate, 'ring', paint(colors[index], .65), 0, 1.34, .025, .98, 1.35, 1);
  }
  mesh(scene, 'beam', '#283c49', 0, -.62, 2, 4.42, 1.23, 4.42);
  mesh(scene, 'ring', paint('#809f9f', .20), 0, -.02, 2, 3.96, 3.96, 2.4, [Math.PI / 2, 0, 0]);
  const dragon = createPet(findPet('embercoil'), 'titanium', kit);
  dragon.position.set(-.05, .06, 2.25);
  dragon.rotation.y = -.25;
  scene.add(dragon);
  crystal(kit, scene, 3.1, .48, 1.45, .54, '#8ce8e5');
  crystal(kit, scene, -3.25, .56, 2.7, .60, '#fa9fd6');
  return dragon;
}

function fractureRig(kit, scene) {
  const { mesh, paint } = kit;
  mesh(scene, 'beam', '#354953', 0, -.66, 0, 4.9, 1.25, 4.9);
  for (const radius of [1.02, 1.57, 2.45, 3.33]) {
    mesh(scene, 'ring', paint('#718e8c', .23), 0, .02, 0, radius, radius, 1.15, [Math.PI / 2, 0, 0]);
  }
  const outer = new THREE.Group();
  outer.position.set(0, 0, -3.45);
  stoneArch(kit, outer, 2.7, '#a8d8dd');
  scene.add(outer);
  const full = crystal(kit, scene, 0, 2.30, 0, 1.20, '#86e4dc');
  const split = new THREE.Group();
  const pieces = [];
  for (let index = 0; index < 22; index += 1) {
    const heading = index * 2.399963;
    const stride = 1.3 + index % 7 * .51;
    const shard = mesh(split, 'gem', paint(index % 3 ? '#95dff2' : '#edacd1', .42, .16, 'polished'),
      Math.cos(heading) * .19, 2.2 + (index % 8 - 3) * .21, Math.sin(heading) * .19,
      .16 + index % 3 * .05, .30 + index % 7 * .11, .18);
    pieces.push({ shard, anchor: shard.position.clone(), dx: Math.cos(heading) * stride,
      dy: (index % 8 - 2) * .45, dz: Math.sin(heading) * stride });
  }
  const pulse = mesh(scene, 'ring', paint('#9eddf3', .56), 0, 2.29, 0, .01, .01, .01);
  scene.add(split);
  return { full, split, pulse, pieces };
}

function meadowSet(kit, scene) {
  const { mesh, paint } = kit;
  mesh(scene, 'beam', '#669073', 0, -.37, 0, 31, .72, 31);
  mesh(scene, 'round', '#c9ab85', 0, -.019, 3.6, 2.45, .043, 9.3);
  for (let index = 0; index < 24; index += 1) {
    const heading = index * .44;
    const side = index % 2 ? -1 : 1;
    const x = side * (3.32 + index % 6 * 1.62);
    const z = 7 - index * .88;
    const height = .74 + index % 5 * .26;
    mesh(scene, 'beam', '#785e55', x, height * .5, z, .14, height, .14);
    for (let tier = 0; tier < 3; tier += 1) {
      const leaf = tier % 2 ? '#81a181' : index % 3 ? '#486e63' : '#aaa069';
      const spread = 1.28 - tier * .24;
      mesh(scene, 'soft', leaf, x + Math.cos(heading + tier) * .34, height + tier * .52, z,
        spread, .57, spread * .83, [0, heading, 0]);
    }
  }
  for (const x of [-5.0, 4.8]) {
    const building = new THREE.Group();
    building.position.set(x, 0, -4.6);
    building.rotation.y = x * -.036;
    scene.add(building);
    mesh(building, 'box', '#ebd4ab', 0, 1.10, 0, 3.22, 2.19, 2.7);
    const roof = new THREE.Mesh(kit.geometries.openingRoof, paint('#a3554d'));
    roof.position.y = 2.18;
    building.add(roof);
    mesh(building, 'box', '#7d5d50', 0, .73, 1.36, .76, 1.47, .10);
    for (const side of [-1, 1]) {
      mesh(building, 'box', '#795a4f', side * 1.07, 1.28, 1.36, .53, .61, .09);
      mesh(building, 'box', paint('#eacd86', .38), side * 1.07, 1.28, 1.42, .41, .48, .07);
      mesh(building, 'box', '#795a4f', side * 1.07, 1.28, 1.47, .045, .5, .04);
    }
  }
  for (let index = 0; index < 28; index += 1) {
    const side = index % 2 ? 1 : -1;
    const x = side * (2.0 + index % 5 * .33);
    const z = 7 - index * .42;
    mesh(scene, 'gem', index % 3 ? '#c97c84' : '#fddd91', x, .12 + index % 4 * .065, z, .082, .08, .087);
  }
  const explorer = createTraveler(kit);
  const professor = createStoryCharacter(kit, 'professor-pebble');
  const companion = createPet(findPet('twigpup'), 'normal', kit);
  professor.position.set(-.75, 0, .32);
  professor.rotation.y = .56;
  companion.position.set(.85, 0, .88);
  companion.rotation.y = .31;
  scene.add(explorer, professor, companion);
  return { explorer, professor, companion };
}

function createCinematic(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(1.5, window.devicePixelRatio || 1));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.28;
  const kit = createModelKit();
  const roof = new THREE.Shape();
  roof.moveTo(-1.91, -.03); roof.lineTo(0, 1.22); roof.lineTo(1.91, -.03); roof.closePath();
  kit.geometries.openingRoof = new THREE.ExtrudeGeometry(roof, { depth: 3.11, bevelEnabled: false }).translate(0, 0, -1.555);
  const ancient = lightScene('#27364d', '#f8cba5', .026);
  const eclipse = lightScene('#273641', '#bdc9dc', .023);
  const village = lightScene('#e6bd99', '#ffe3b0', .039, 2.5);
  const dragon = ringField(kit, ancient);
  const fracture = fractureRig(kit, eclipse);
  const { explorer, professor, companion } = meadowSet(kit, village);
  const camera = new THREE.PerspectiveCamera(40, 1, .1, 75);
  const scenes = [ancient, eclipse, village];
  let pastSize = '';
  let pastExplorerZ;

  function shot(index, at, dt, reducedMotion) {
    const group = scenes[index];
    const u = reducedMotion ? index === 1 ? .72 : .64 : smooth(at, 0, beats[index].seconds);
    if (index === 0) {
      camera.position.set(mix(10.6, 5.5, u), mix(6.5, 3.9, u), mix(14.9, 11.1, u));
      camera.lookAt(-.12, 1.78, mix(-.25, 1.48, u));
      animateCompanion(dragon, at, { activity: .2, reducedMotion });
    } else if (index === 1) {
      const scatter = reducedMotion ? .53 : smooth(at, 2.8, 7.5);
      camera.position.set(mix(8.9, 2.9, u), mix(4.9, 3.1, u), mix(11.45, 8.8, u));
      camera.lookAt(0, 2.0, 0);
      fracture.full.visible = scatter < .03;
      fracture.full.rotation.y = u * 1.6;
      fracture.split.visible = scatter >= .03;
      for (const { shard, anchor, dx, dy, dz } of fracture.pieces) {
        shard.position.set(anchor.x + dx * scatter, anchor.y + dy * scatter - scatter * scatter * .71, anchor.z + dz * scatter);
        shard.rotation.set(dx * scatter, dz * scatter, dy * scatter);
      }
      fracture.pulse.visible = scatter > 0 && scatter < .78;
      fracture.pulse.scale.setScalar(scatter * 5.2 + .07);
    } else {
      const forward = reducedMotion ? .94 : smooth(at, .0, 5.5);
      explorer.position.set(.05, 0, mix(5, 1.14, forward));
      explorer.rotation.y = Math.PI - .20 - smooth(forward, .79, 1) * 1.1;
      const moved = pastExplorerZ === undefined ? 0 : Math.min(.12, Math.abs(explorer.position.z - pastExplorerZ));
      pastExplorerZ = explorer.position.z;
      animateExplorer(explorer, { dt, time: at, distance: moved, pace: moved > .0004 ? .63 : 0, reducedMotion });
      animateStoryCharacter(professor, at, reducedMotion, .47);
      animateCompanion(companion, at, { reducedMotion, celebration: reducedMotion ? 0 : Math.max(0, Math.sin((at - 4.2) * 5)) * (at > 4.2 && at < 5.5 ? .48 : 0) });
      camera.position.set(mix(7.8, 4.7, u), mix(4.6, 2.6, u), mix(11.4, 5.45, u));
      camera.lookAt(.05, .98, mix(1.75, .62, u));
    }
    if (index !== 2) pastExplorerZ = undefined;
    const size = `${canvas.clientWidth}:${canvas.clientHeight}`;
    if (size !== pastSize) {
      renderer.setSize(canvas.clientWidth || 640, canvas.clientHeight || 360, false);
      camera.aspect = (canvas.clientWidth || 640) / (canvas.clientHeight || 360);
      camera.updateProjectionMatrix();
      pastSize = size;
    }
    renderer.render(group, camera);
  }

  function dispose() {
    const geometry = new Set(Object.values(kit.geometries));
    const materials = new Set(kit.materials.values());
    const uncachedGeometry = new Set();
    const uncachedMaterials = new Set();
    for (const scene of scenes) scene.traverse(item => {
      if (item.geometry && !geometry.has(item.geometry)) uncachedGeometry.add(item.geometry);
      for (const material of [].concat(item.material || [])) {
        if (!materials.has(material)) uncachedMaterials.add(material);
      }
    });
    for (const item of uncachedGeometry) item.dispose();
    for (const item of uncachedMaterials) item.dispose();
    kit.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
  }
  return { shot, dispose };
}

function soundtrack() {
  let context;
  let voices = [];
  function stop() {
    for (const voice of voices) { try { voice.stop(); } catch { /* Already ended. */ } }
    voices = [];
  }
  function play(index) {
    stop();
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return;
    context ||= new Audio();
    void context.resume().catch(() => {});
    const tones = [[57, 64, 69, 76, 71, 64], [52, 57, 64, 60, 66, 59], [60, 67, 72, 76, 74, 79]];
    for (const [step, pitch] of tones[index].entries()) {
      const clock = context.currentTime + step * .51;
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.type = step % 3 === 0 ? 'triangle' : 'sine';
      oscillator.frequency.value = 440 * 2 ** ((pitch - 69) / 12);
      gain.gain.setValueAtTime(.0001, clock);
      gain.gain.exponentialRampToValueAtTime(.035, clock + .09);
      gain.gain.exponentialRampToValueAtTime(.0001, clock + 1.5);
      oscillator.connect(gain).connect(context.destination);
      oscillator.start(clock);
      oscillator.stop(clock + 1.52);
      voices.push(oscillator);
    }
  }
  return { play, stop, dispose() { stop(); if (context) void context.close().catch(() => {}); } };
}

export function openOpeningCinematic(root, { el, button, reducedMotion, onClose }) {
  const dialog = el('dialog', 'pv-opening');
  dialog.setAttribute('aria-labelledby', 'pv-opening-title');
  const title = el('h2', '', 'The Fractured Wayline');
  title.id = 'pv-opening-title';
  const mark = el('img', 'pv-opening-mark');
  mark.src = './brand/paw.svg';
  mark.alt = '';
  title.prepend(mark);
  const sceneLabel = el('p', 'pv-opening-location');
  const stage = el('div', 'pv-opening-stage');
  const canvas = el('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  const fallback = el('p', 'pv-opening-fallback', '3D playback is unavailable. Read the story below.');
  fallback.hidden = true;
  stage.append(canvas, fallback, sceneLabel);
  const captions = el('div', 'pv-opening-caption');
  const subtitle = el('p', '', beats[0].subtitle);
  subtitle.setAttribute('aria-live', 'polite');
  const sequence = el('span', 'pv-opening-sequence');
  captions.append(sequence, subtitle);
  let index = 0;
  let elapsed = 0;
  let paused = Boolean(reducedMotion);
  let audible = false;
  let frame;
  let lastFrame;
  let visual;
  const music = soundtrack();
  const skip = button('Skip opening', () => dialog.close());
  const next = button('Next scene', () => progress(index + 1), { primary: true });
  const pause = button('Pause', () => {
    paused = !paused;
    pause.textContent = paused ? 'Resume' : 'Pause';
    if (paused) { clearAnimation(); music.stop(); }
    else {
      if (audible) music.play(index);
      frame = requestAnimationFrame(animate);
    }
  });
  pause.hidden = Boolean(reducedMotion);
  const audio = button('Turn on music', () => {
    audible = !audible;
    audio.textContent = audible ? 'Mute music' : 'Turn on music';
    if (audible) music.play(index);
    else music.stop();
  });
  const actions = el('div', 'pv-opening-actions');
  actions.append(skip, pause, audio, next);
  dialog.append(title, stage, captions, actions);
  root.append(dialog);
  dialog.showModal();
  const finish = () => dialog.close('pagehide');
  const resize = new ResizeObserver(() => visual?.shot(index, elapsed, 0, reducedMotion));
  function showFallback() {
    clearAnimation();
    resize.disconnect();
    canvas.removeEventListener('webglcontextlost', showFallback);
    visual?.dispose();
    visual = undefined;
    delete stage.dataset.renderer;
    canvas.hidden = true;
    fallback.hidden = false;
    pause.hidden = true;
    paused = true;
  }
  dialog.addEventListener('close', () => {
    cancelAnimationFrame(frame);
    resize.disconnect();
    canvas.removeEventListener('webglcontextlost', showFallback);
    music.dispose();
    visual?.dispose();
    window.removeEventListener('pagehide', finish);
    dialog.remove();
    onClose?.(dialog.returnValue);
  }, { once: true });
  window.addEventListener('pagehide', finish, { once: true });
  try {
    visual = createCinematic(canvas);
    resize.observe(stage);
    stage.dataset.renderer = 'webgl';
    canvas.addEventListener('webglcontextlost', showFallback, { once: true });
  } catch {
    showFallback();
  }
  progress(0);
  next.focus();

  function progress(chapter) {
    if (chapter >= beats.length) { dialog.close(); return; }
    clearAnimation();
    index = chapter;
    elapsed = 0;
    const scene = beats[index];
    sceneLabel.textContent = scene.title;
    sequence.textContent = `${index + 1} / ${beats.length}`;
    subtitle.textContent = scene.subtitle;
    next.textContent = index + 1 < beats.length ? 'Next scene' : 'Return to Petverse';
    pause.disabled = false;
    if (audible) music.play(index);
    visual?.shot(index, elapsed, 0, reducedMotion);
    if (visual && !paused) frame = requestAnimationFrame(animate);
  }

  function clearAnimation() {
    cancelAnimationFrame(frame);
    lastFrame = undefined;
  }

  function animate(now) {
    if (!dialog.open) return;
    const dt = lastFrame === undefined ? 0 : Math.min(.1, (now - lastFrame) / 1000);
    lastFrame = now;
    elapsed = Math.min(elapsed + dt, beats[index].seconds);
    visual.shot(index, elapsed, dt, false);
    if (elapsed >= beats[index].seconds) {
      if (index + 1 < beats.length) progress(index + 1);
      else pause.disabled = true;
      return;
    }
    frame = requestAnimationFrame(animate);
  }
  return dialog;
}
