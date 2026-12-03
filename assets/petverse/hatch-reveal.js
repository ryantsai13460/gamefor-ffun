import * as THREE from './vendor/three/three.module.min.js';
import { animateCompanion, createModelKit, createPet, disposeModelInstances } from './models.js?v=20261203-2';
import { qualityPresets } from './render-quality.js?v=20261202-2';

const TAU = Math.PI * 2;
const crackAt = .70;
const splitAt = 1.55;
const emergeAt = 1.80;
const openedAt = 2.40;
const endAt = 4.85;
const smooth = THREE.MathUtils.smoothstep;

const styles = {
  forest: { room: '#12332f', shadow: '#254839', spark: '#caf0a4', segments: 6, effect: 'leaf' },
  ocean: { room: '#112e43', shadow: '#1e4860', spark: '#b3f8ee', segments: 6, effect: 'bubble' },
  crystal: { room: '#28304b', shadow: '#46547e', spark: '#d7faff', segments: 6, effect: 'shard' },
  volcanic: { room: '#412623', shadow: '#624139', spark: '#ffc46e', segments: 7, effect: 'ember' },
  celestial: { room: '#272743', shadow: '#463965', spark: '#e7d7fa', segments: 7, effect: 'star' },
  mechanical: { room: '#263439', shadow: '#445358', spark: '#f5d68e', segments: 8, effect: 'coil' }
};

const variantLights = {
  shiny: '#fff0ad', metallic: '#adc8ff', chrome: '#d8f1ff', 'shiny-chrome': '#ecddff', gold: '#ffbb54',
  diamond: '#b4fbff', obsidian: '#b591ed', titanium: '#7fffe5', mythic: '#fbacd7', giant: '#ffd692',
  'giant-titanium': '#a1ffeb'
};

export function eggRevealStyle(egg, charged = false) {
  if (charged || /forgeglow|mechanical|cybernetic/i.test(egg.id)) return 'mechanical';
  if (/starforged|galaxy/i.test(egg.id)) return 'celestial';
  if (/gemrift|chromatic|winter|snowflake|peppermint/i.test(egg.id)) return 'crystal';
  const name = `${egg.id} ${egg.habitatId || ''} ${egg.biomeId || ''}`;
  if (/glasswater|coast|tidal|tide|ocean|shore/i.test(name)) return 'ocean';
  if (/cinder|relic|ember|caldera|volcan/i.test(name)) return 'volcanic';
  if (/frost|glacier|crystal|amber|sunstone|shard/i.test(name)) return 'crystal';
  if (/moon|astral|cosmic|nova|night|dream/i.test(name)) return 'celestial';
  return 'forest';
}

const jagged = [0, .06, -.045, .024, -.058, .053, -.010, .044, -.052, .04, 0];

function border(t, panel, style) {
  const row = Math.min(9, Math.floor(t * 10));
  const fracture = THREE.MathUtils.lerp(jagged[row], jagged[row + 1], t * 10 - row);
  const wave = style.effect === 'coil' ? 0 : fracture * (panel % 2 ? 1 : -1);
  return TAU * panel / style.segments + wave;
}

function shellPoint(y, theta, style) {
  const bell = Math.pow(Math.sin(Math.PI * y), .54 + .16 * y) * (1.12 - .38 * y);
  const facets = style.effect === 'shard' ? .93 + .08 * Math.cos(6 * theta) : 1;
  return [Math.cos(theta) * bell * facets, 2.25 * y, Math.sin(theta) * bell * facets];
}

function shellGeometry(panel, style, body) {
  const vertices = [];
  const colors = [];
  const triangles = [];
  const rows = 21;
  const splits = style.effect === 'shard' ? 4 : 8;
  for (let row = 0; row < rows; row += 1) {
    const y = row / (rows - 1);
    for (let step = 0; step <= splits; step += 1) {
      const u = step / splits;
      const theta = THREE.MathUtils.lerp(border(y, panel, style), border(y, panel + 1, style), u);
      vertices.push(...shellPoint(y, theta, style));
      const broadBand = Math.exp(-Math.pow((y - .44 - .032 * Math.sin(theta * 6)) * 10, 2));
      const tracer = Math.pow(.5 + .5 * Math.cos(theta * 13 + y * 34), 3) * broadBand;
      const speckle = .06 * Math.pow(.5 + .5 * Math.sin(theta * 21 + y * 58), 7);
      const metalTrim = style.effect === 'coil' && (step <= 1 || step >= splits - 1) ? .36 : 0;
      const color = body.clone().multiplyScalar(.61 + y * .46 + speckle - tracer * .13)
        .lerp(new THREE.Color(style.spark), broadBand * .37 + tracer * .19 + metalTrim);
      colors.push(color.r, color.g, color.b);
      if (!row || !step) continue;
      const p = row * (splits + 1) + step;
      triangles.push(p - splits - 2, p - 1, p - splits - 1, p - splits - 1, p - 1, p);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(triangles);
  geometry.computeVertexNormals();
  return geometry;
}

function crackGeometry(panel, style) {
  const sections = [];
  for (let row = 1; row < 10; row += 1) {
    const y = row / 10;
    const theta = border(y, panel, style);
    const [x, height, z] = shellPoint(y, theta, style);
    sections.push(x * 1.012, height, z * 1.012);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(sections, 3));
  return geometry;
}

function makeMotes(kit, scene, style, color, rare) {
  const shape = { leaf: 'soft', bubble: 'round', shard: 'gem', ember: 'facet', star: 'gem', coil: 'ring' }[style.effect];
  const bubble = style.effect === 'bubble';
  const cacheKey = `hatch-bubble-${color}`;
  if (bubble && !kit.materials.has(cacheKey)) kit.materials.set(cacheKey,
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: .62, wireframe: true }));
  const material = bubble ? kit.materials.get(cacheKey) : kit.paint(color, rare ? .62 : .24, 0, 'soft');
  return Array.from({ length: rare ? 20 : 12 }, (_, index) => {
    const part = kit.mesh(scene, shape, material, 0, 0, 0, 1, 1, 1);
    part.visible = false;
    return part;
  });
}

function makeSlot(kit, egg, entry, style, effects) {
  const { pet, species } = entry;
  const room = new THREE.Scene();
  room.background = new THREE.Color(style.room);
  room.fog = new THREE.FogExp2(style.room, .036);
  const glow = variantLights[pet.variant] || style.spark;
  const key = new THREE.DirectionalLight('#fffadb', 2.3);
  const rim = new THREE.DirectionalLight(glow, 2.4);
  key.position.set(-3, 7, 5);
  rim.position.set(4, 3, -4);
  room.add(key, rim, new THREE.HemisphereLight('#edfaf4', '#857777', 2.0));
  const basePaint = kit.paint(style.shadow, 0, .28, 'polished');
  const trace = kit.paint(glow, .28, .32, 'polished');
  kit.mesh(room, 'beam', basePaint, 0, -.17, 0, 1.52, .31, 1.52);
  kit.mesh(room, 'beam', basePaint, 0, -.34, 0, 1.82, .10, 1.82);
  kit.mesh(room, 'ring', trace, 0, -.027, 0, 1.54, 1.54, .31, [Math.PI / 2, 0, 0]);
  kit.mesh(room, 'ring', basePaint, 0, -.406, 0, 2.42, 2.42, .24, [Math.PI / 2, 0, 0]);
  for (let i = 0; i < 12; i += 1) {
    const angle = i / 12 * TAU;
    kit.mesh(room, 'gem', trace, Math.cos(angle) * 1.49, -.12, Math.sin(angle) * 1.49, .043, .035, .057, [0, angle, 0]);
  }
  const shell = new THREE.Group();
  shell.position.y = .05;
  room.add(shell);
  const panelMaterial = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide,
    flatShading: style.effect === 'shard', roughness: style.effect === 'coil' ? .24 : .52,
    metalness: style.effect === 'coil' ? .63 : .12, emissive: glow, emissiveIntensity: .14 });
  const seamMaterial = new THREE.LineBasicMaterial({ color: style.spark, transparent: true, opacity: 0 });
  const pieces = [], seams = [];
  for (let panel = 0; panel < style.segments; panel += 1) {
    const mesh = new THREE.Mesh(shellGeometry(panel, style, new THREE.Color(egg.color || '#ffd48a')), panelMaterial);
    const line = new THREE.Line(crackGeometry(panel, style), seamMaterial);
    shell.add(mesh, line);
    pieces.push(mesh);
    seams.push(line);
  }
  // This light is seen through the cracks and between the shell panels before the creature appears.
  const light = new THREE.PointLight(glow, 0, 6.5, 2);
  light.position.set(0, .90, .0);
  room.add(light);
  const creature = createPet(species, pet.variant, kit);
  room.add(creature);
  const base = creature.scale.x;
  creature.visible = false;
  if (creature.userData.aura) creature.userData.aura.visible = false;
  const bounds = new THREE.Box3().setFromObject(creature).getSize(new THREE.Vector3());
  const rare = Object.hasOwn(variantLights, pet.variant);
  const motes = effects ? makeMotes(kit, room, style, glow, rare) : [];
  const camera = new THREE.PerspectiveCamera(35, 1, .05, 90);
  return { room, shell, camera, pieces, seams, seamMaterial, panelMaterial, light, creature, base, bounds, motes, rare };
}

function animateSlot(slot, style, time, aspect, index, reduced) {
  const { shell, creature, camera, pieces, seams, seamMaterial, base, bounds, light, motes, rare } = slot;
  const opening = smooth(time, splitAt, openedAt);
  const cracks = reduced ? 0 : smooth(time, crackAt, splitAt);
  const rise = smooth(time, emergeAt, openedAt + .42);
  const fadedShell = time > openedAt + .24;
  const angle = style.effect === 'coil' ? Math.PI * .22 * opening : 0;
  const shake = reduced ? 0 : .052 * Math.sin(time * 11) * (1 - cracks) + Math.sin(time * 47) * .13 * cracks * (1 - opening);
  shell.visible = !fadedShell && !reduced;
  shell.rotation.set(shake * .37, time * .21 * (1 - opening), shake);
  shell.position.y = .05 + Math.abs(shake) * .12;
  seamMaterial.opacity = .92 * cracks * (1 - opening);
  const count = Math.max(2, Math.ceil(cracks * 9));
  for (let i = 0; i < pieces.length; i += 1) {
    const theta = (i + .5) / pieces.length * TAU;
    const piece = pieces[i];
    const flare = style.effect === 'shard' ? 1.66 : style.effect === 'bubble' ? 1.29 : 1.39;
    piece.position.set(Math.cos(theta) * opening * flare, opening * (style.effect === 'bubble' ? .69 : .24) - opening ** 3 * 1.10,
      Math.sin(theta) * opening * flare);
    piece.rotation.set(Math.sin(theta) * opening * 1.03, angle * (i % 2 ? 1 : -1), -Math.cos(theta) * opening * 1.03);
    seams[i].geometry.setDrawRange(i % 2 ? 9 - count : 0, count);
    seams[i].visible = cracks > .03 && opening < .22;
  }
  light.intensity = 14 * cracks * (1 - Math.pow(opening, 1.8));
  const reveal = time >= emergeAt || reduced;
  creature.visible = reveal;
  const reaction = reduced ? 0 : Math.sin(Math.PI * smooth(time, emergeAt, openedAt + .69));
  if (reveal) {
    creature.scale.setScalar(base * (.32 + .68 * rise));
    creature.position.y = (-.25 + .25 * rise) + reaction * .30;
    creature.rotation.y = .48 - .33 * rise + reaction * .22 + (reduced ? 0 : .10 * Math.sin(time * 1.4 + index));
    animateCompanion(creature, time, { reducedMotion: reduced, celebration: reaction, state: reaction > .15 ? 'celebrating' : 'idle' });
  }
  const sparkle = reduced ? 0 : smooth(time, splitAt, openedAt) * (1 - smooth(time, 3.50, endAt));
  const float = style.effect === 'bubble' || style.effect === 'star' ? .85 : .24;
  for (let i = 0; i < motes.length; i += 1) {
    const mote = motes[i];
    mote.visible = sparkle > .045;
    if (!mote.visible) continue;
    const turn = i * 2.399963 + (time - splitAt) * (style.effect === 'leaf' ? .75 : .29);
    const radius = (.73 + (i % 6) * .23) * (.80 + opening * .43) + (time - splitAt) * .09;
    const height = .26 + i % 5 * .37 + float * (time - splitAt) + Math.sin(time * 3.2 + i) * .15;
    const size = (.041 + i % 3 * .023) * sparkle;
    mote.position.set(Math.cos(turn) * radius, height, Math.sin(turn) * radius);
    mote.rotation.set(time + index, turn, time * 1.2 + i);
    mote.scale.set(size, size * (style.effect === 'leaf' ? .43 : 1.24), size * (style.effect === 'leaf' ? 2 : 1));
  }
  const targetWidth = Math.max(bounds.x, bounds.z * .66, 1.7);
  const targetHeight = Math.max(bounds.y, 1.45);
  const cameraAge = reduced ? 1 : smooth(time, splitAt + .03, openedAt + .52);
  const orbit = time * .12 * (1 - cameraAge) + (rare ? .17 : .09) - cameraAge * .1;
  const extent = Math.max(targetHeight * 1.43, targetWidth * 1.12 / Math.max(.36, aspect), 3.18);
  const field = (Math.PI / 180) * camera.fov * .5;
  const startWidth = Math.max(3.03, 2.26 / Math.max(.36, aspect));
  const length = THREE.MathUtils.lerp(startWidth, extent, cameraAge) / (2 * Math.tan(field));
  const height = THREE.MathUtils.lerp(1.09, targetHeight * .46, cameraAge);
  camera.position.set(Math.sin(orbit) * length, height + length * .16, Math.cos(orbit) * length);
  camera.lookAt(0, height, 0);
  camera.aspect = aspect;
  camera.updateProjectionMatrix();
}

function createStage(canvas, egg, entries, style, { effects, graphics, reducedMotion, onPhase, onFinish }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: graphics.antiAliasing !== false, powerPreference: 'low-power' });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  const profile = qualityPresets[graphics.quality] || qualityPresets.medium;
  const resolution = Number.isFinite(graphics.resolution) ? THREE.MathUtils.clamp(graphics.resolution, 0, 1) : .5;
  const density = Math.min(1.5, 1 + .5 * Math.max(0, (window.devicePixelRatio || 1) - 1));
  const preferred = profile.scale * (.66 + resolution * .68) * density;
  renderer.setScissorTest(true);
  const kit = createModelKit();
  const slots = entries.map(entry => makeSlot(kit, egg, entry, style, effects));
  let last = -Infinity;
  let lastFrame;
  let frame;
  let stopped = false;
  let width = 0, height = 0;
  let phase;
  let at = 0;

  function paint() {
    if (stopped) return;
    const w = Math.round(canvas.clientWidth);
    const h = Math.round(canvas.clientHeight);
    if (!w || !h) return;
    if (w !== width || h !== height) {
      renderer.setPixelRatio(Math.min(preferred, Math.sqrt(profile.pixels / (w * h))));
      renderer.setSize(w, h, false);
      [width, height] = [w, h];
    }
    const gap = slots.length > 1 ? 2 : 0;
    for (const [index, slot] of slots.entries()) {
      const x = Math.floor(index * width / slots.length);
      const cell = Math.floor((index + 1) * width / slots.length) - x;
      animateSlot(slot, style, at, cell / height, index, reducedMotion);
      renderer.setViewport(x, 0, cell - (index < slots.length - 1 ? gap : 0), height);
      renderer.setScissor(x, 0, cell, height);
      renderer.render(slot.room, slot.camera);
    }
  }

  function draw(now) {
    if (stopped) return;
    at = reducedMotion ? openedAt + .7 : at + Math.min(.15, lastFrame === undefined ? 0 : (now - lastFrame) / 1000);
    lastFrame = now;
    const next = at >= openedAt ? 'revealed' : at >= splitAt ? 'opening' : at >= crackAt ? 'cracking' : 'shell';
    if (next !== phase) { phase = next; onPhase(phase); }
    if (now - last >= 30 || reducedMotion) { paint(); last = now; }
    if (reducedMotion) return;
    if (at < endAt) frame = requestAnimationFrame(draw);
    else onFinish();
  }
  const observer = new ResizeObserver(paint);
  observer.observe(canvas);
  frame = requestAnimationFrame(draw);
  return () => {
    stopped = true;
    cancelAnimationFrame(frame);
    observer.disconnect();
    for (const slot of slots) {
      disposeModelInstances(slot.creature);
      for (const mesh of [...slot.pieces, ...slot.seams]) mesh.geometry.dispose();
      slot.seamMaterial.dispose();
      slot.panelMaterial.dispose();
    }
    kit.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
  };
}

export function openHatchReveal(root, { el, button, egg, entries, effects, graphics = {}, reducedMotion, charged, onSound, onClose }) {
  const family = eggRevealStyle(egg, charged);
  const style = styles[family];
  const dialog = el('dialog', 'pv-hatch-cinematic');
  dialog.setAttribute('aria-labelledby', 'pv-hatch-cinematic-title');
  dialog.dataset.eggFamily = family;
  dialog.style.setProperty('--pv-hatch-accent', style.spark);
  dialog.style.setProperty('--pv-hatch-room', style.room);
  const title = el('h2', '', egg.name);
  title.id = 'pv-hatch-cinematic-title';
  const stage = el('div', 'pv-hatch-stage');
  const canvas = el('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  stage.append(canvas);
  const status = el('p', 'pv-hatch-cinematic-status', 'The shell is stirring…');
  status.setAttribute('role', 'status');
  const results = el('ul', 'pv-hatch-cinematic-results');
  results.style.setProperty('--pv-hatch-count', entries.length);
  results.hidden = true;
  for (const { pet, species, variant, rarity, discovered } of entries) {
    const item = el('li');
    item.dataset.speciesId = species.id;
    item.dataset.variant = pet.variant;
    item.style.setProperty('--pv-hatch-variant', variantLights[pet.variant] || style.spark);
    item.append(el('h3', '', species.name), el('p', '', `${rarity} · ${variant}`));
    if (discovered) item.append(el('span', 'pv-hatch-new', 'New discovery'));
    results.append(item);
  }
  const dismiss = button('Skip hatch animation', () => dialog.close(), { primary: true });
  const actions = el('div', 'pv-hatch-cinematic-actions');
  actions.append(dismiss);
  dialog.append(title, stage, status, results, actions);
  root.append(dialog);
  dialog.showModal();
  dismiss.focus({ preventScroll: true });

  let dispose;
  let played = false;
  let closeWhenFinished = true;
  // Keep results if the player starts moving focus within the dialog.
  dialog.addEventListener('keydown', event => {
    if (event.key === 'Tab') closeWhenFinished = false;
  });
  function setPhase(phase) {
    dialog.dataset.phase = phase;
    if (phase === 'cracking') status.textContent = 'Hairline cracks spread across the shell…';
    if (phase === 'opening') status.textContent = 'The shell is opening…';
    if (phase === 'revealed') {
      status.textContent = entries.length === 1 ? 'One companion hatched.' : `${entries.length} companions hatched.`;
      dismiss.textContent = 'Return to Petverse';
      results.hidden = false;
      if (!played) { played = true; onSound?.(); }
    }
  }
  const finish = () => dialog.close();
  function fallback() {
    canvas.removeEventListener('webglcontextlost', fallback);
    dispose?.();
    dispose = null;
    delete stage.dataset.renderer;
    stage.hidden = true;
    setPhase('revealed');
  }
  window.addEventListener('pagehide', finish, { once: true });
  dialog.addEventListener('close', () => {
    window.removeEventListener('pagehide', finish);
    canvas.removeEventListener('webglcontextlost', fallback);
    dispose?.();
    if (!played) onSound?.();
    dialog.remove();
    onClose?.();
  }, { once: true });
  try {
    dispose = createStage(canvas, egg, entries, style, {
      effects, graphics, reducedMotion, onPhase: setPhase,
      onFinish() { if (closeWhenFinished) finish(); }
    });
    stage.dataset.renderer = 'webgl';
    canvas.addEventListener('webglcontextlost', fallback, { once: true });
  } catch { fallback(); }
  return dialog;
}
