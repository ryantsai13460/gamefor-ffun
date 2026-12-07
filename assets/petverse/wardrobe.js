import * as THREE from './vendor/three/three.module.min.js';
import { animateExplorer, createExplorer, setExplorerAppearance } from './explorer-model.js?v=20261207-3';
import { createModelKit } from './models.js?v=20261207-3';
import { achievementOutfits, defaultAppearance, outfitFor, randomAppearance, restoreAppearance, starterOutfits,
  wardrobeChoices } from './wardrobe-data.js?v=20261207-3';

const fields = { skin: 'Skin tone', hair: 'Hairstyle', hairColor: 'Hair color', face: 'Expression', eyes: 'Eye color',
  top: 'Shirt or jacket', trousers: 'Trousers', shoes: 'Shoes', accessory: 'Accessory', primary: 'Primary color',
  secondary: 'Secondary color' };
const motionChoices = { idle: 'Idle', walk: 'Walk', run: 'Run', jump: 'Jump' };
const minZoom = 2.48;
const maxZoom = 4.70;

function element(tag, className, label) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (label) node.textContent = label;
  return node;
}

function button(label, action, className = 'pv-button') {
  const control = element('button', className, label);
  control.type = 'button';
  control.addEventListener('click', action);
  return control;
}

function selectControl(label, choices, onChange) {
  const wrapper = element('label', 'pv-wardrobe-field');
  const name = element('span', '', label);
  const control = element('select');
  const palette = choices.some(choice => choice.color);
  if (palette) wrapper.classList.add('pv-wardrobe-color-field');
  const chip = element('span', 'pv-wardrobe-chip');
  chip.setAttribute('aria-hidden', 'true');
  for (const choice of choices) {
    const option = element('option', '', choice.label);
    option.value = choice.id;
    control.add(option);
  }
  if (palette) name.prepend(chip);
  wrapper.append(name, control);
  control.addEventListener('change', () => onChange(control.value));
  return { wrapper, setValue(value) {
    control.value = value;
    if (palette) chip.style.background = choices.find(choice => choice.id === value)?.color ?? '';
  } };
}

function mountPreview(stage, canvas, fallback, initial, reducedMotion, signal) {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' });
  } catch {
    canvas.hidden = true;
    fallback.hidden = false;
    stage.dataset.renderer = 'unavailable';
    return null;
  }

  const kit = createModelKit();
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(37, 1, .08, 25);
  const explorer = createExplorer(kit, false, initial);
  const sky = new THREE.HemisphereLight('#f3e9ff', '#818db7', 2.0);
  const rim = new THREE.DirectionalLight('#a2b7ff', 1.75);
  const key = new THREE.DirectionalLight('#ffead0', 2.4);
  key.position.set(3.0, 4, 5.5);
  rim.position.set(-3, 2.5, -2.0);
  kit.mesh(scene, 'beam', kit.paint('#334467', 0, .15, 'soft'), 0, -.069, 0, .79, .14, .79);
  kit.mesh(scene, 'disc', kit.paint('#202b49', 0, .05, 'soft'), 0, .006, 0, .61, 1, .61);
  kit.mesh(scene, 'disc', kit.paint('#665896', 0, .12, 'soft'), 0, -.001, 0, .754, 1, .754);
  const contact = new THREE.Mesh(new THREE.PlaneGeometry(1.45, 1.45).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { strength: { value: .47 } },
    vertexShader: 'varying vec2 coord; void main() { coord = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'varying vec2 coord; uniform float strength; void main() { vec2 p = (coord - .5) * vec2(2.5, 3.3); float a = (1.0 - smoothstep(.19, .90, length(p))) * strength; gl_FragColor = vec4(.035, .044, .085, a); }'
  }));
  contact.position.set(0, .013, .02);
  scene.add(explorer, sky, key, rim, contact);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.setPixelRatio(Math.min(1.35, window.devicePixelRatio || 1));

  let frame = 0;
  let now = performance.now();
  let start = now;
  let yaw = .35;
  let zoom = 3.76;
  let pose = 'idle';
  let dragging;
  let lost = false;

  function queueDraw() {
    if (!frame && !lost && !signal.aborted) frame = requestAnimationFrame(draw);
  }

  function resize() {
    const width = Math.max(1, stage.clientWidth);
    const height = Math.max(1, stage.clientHeight);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    queueDraw();
  }

  function draw(ms) {
    frame = 0;
    if (signal.aborted || lost) return;
    const dt = THREE.MathUtils.clamp((ms - now) / 1000, 0, .05);
    const seconds = (ms - start) / 1000;
    now = ms;
    const walking = pose === 'walk';
    const running = pose === 'run';
    const pace = running ? 1 : walking ? .62 : 0;
    const jump = seconds % 1.6;
    const airborne = pose === 'jump' && jump < .72;
    const lift = airborne ? jump * (.72 - jump) * 3.9 : 0;
    const landing = pose === 'jump' && jump >= .72 && jump < .92 ? jump - .72 : 0;
    explorer.position.y = lift;
    contact.material.uniforms.strength.value = .47 - lift * .51;
    animateExplorer(explorer, { dt, time: .7 + seconds, pace, distance: dt * (running ? 2.1 : .95) * Number(pace > 0),
      sprinting: running, grounded: !airborne, verticalSpeed: airborne ? 4 - jump * 11 : 0,
      airTime: jump, landing, reducedMotion: reducedMotion && pose === 'idle' });
    explorer.rotation.y = yaw;
    camera.position.set(0, 1.41 + (zoom - 3.76) * .15, zoom);
    camera.lookAt(0, 1.02, 0);
    renderer.render(scene, camera);
    if (!reducedMotion || pose !== 'idle') queueDraw();
  }

  const observer = new ResizeObserver(resize);
  observer.observe(stage);
  resize();
  stage.dataset.renderer = 'webgl';
  canvas.addEventListener('pointerdown', event => {
    if (event.button !== 0) return;
    dragging = { id: event.pointerId, x: event.clientX };
    canvas.setPointerCapture(event.pointerId);
    stage.dataset.dragging = 'true';
  }, { signal });
  canvas.addEventListener('pointermove', event => {
    if (dragging?.id !== event.pointerId) return;
    yaw += (event.clientX - dragging.x) * .013;
    dragging.x = event.clientX;
    queueDraw();
  }, { signal });
  for (const type of ['pointercancel', 'lostpointercapture']) canvas.addEventListener(type, () => {
    dragging = null;
    delete stage.dataset.dragging;
  }, { signal });
  canvas.addEventListener('webglcontextlost', () => {
    lost = true;
    cancelAnimationFrame(frame);
    canvas.hidden = true;
    fallback.hidden = false;
    stage.dataset.renderer = 'unavailable';
  }, { signal });
  signal.addEventListener('abort', () => {
    observer.disconnect();
    cancelAnimationFrame(frame);
    contact.geometry.dispose();
    contact.material.dispose();
    kit.dispose();
    renderer.dispose();
    if (!lost) renderer.forceContextLoss();
  }, { once: true });

  return {
    setAppearance(appearance) { setExplorerAppearance(explorer, appearance); queueDraw(); },
    rotate(amount) { yaw += amount; queueDraw(); },
    zoom(amount) { zoom = THREE.MathUtils.clamp(zoom + amount, minZoom, maxZoom); queueDraw(); },
    setPose(next) { pose = next; start = performance.now(); queueDraw(); }
  };
}

export function showWardrobe(host, { appearance, progress, firstVisit = false, reducedMotion = false, onSave, onClose } = {}) {
  const opener = document.activeElement;
  const lifetime = new AbortController();
  const { signal } = lifetime;
  let draft = restoreAppearance(appearance);
  let preview;
  const dialog = element('dialog', 'pv-wardrobe');
  dialog.setAttribute('aria-labelledby', 'pv-wardrobe-title');
  const header = element('header', 'pv-wardrobe-header');
  const heading = element('div');
  const title = element('h2', '', firstVisit ? 'Create your explorer' : 'Wardrobe');
  title.id = 'pv-wardrobe-title';
  title.tabIndex = -1;
  const introduction = element('p', '', firstVisit ? 'Pick a free outfit for Sunstep or make it your own.' : 'Change your explorer’s appearance anytime.');
  heading.append(title, introduction);
  header.append(heading);
  if (!firstVisit) {
    const close = button('Close', () => dialog.close('cancel'));
    close.setAttribute('aria-label', 'Close Wardrobe');
    header.append(close);
  }

  const body = element('div', 'pv-wardrobe-body');
  const previewPanel = element('section', 'pv-wardrobe-preview');
  previewPanel.setAttribute('aria-label', 'Explorer preview');
  const stage = element('div', 'pv-wardrobe-stage');
  const canvas = element('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  const fallback = element('p', 'pv-wardrobe-fallback', '3D preview is unavailable. You can still choose and save your appearance.');
  fallback.hidden = true;
  const current = element('p', 'pv-wardrobe-current');
  current.setAttribute('aria-live', 'polite');
  stage.append(canvas, fallback);
  const camera = element('div', 'pv-wardrobe-camera');
  for (const [label, name, action] of [
    ['↶', 'Rotate left', () => preview?.rotate(-Math.PI / 6)], ['↷', 'Rotate right', () => preview?.rotate(Math.PI / 6)],
    ['−', 'Zoom out', () => preview?.zoom(.37)], ['+', 'Zoom in', () => preview?.zoom(-.37)]
  ]) {
    const control = button(label, action);
    control.setAttribute('aria-label', name);
    control.title = name;
    camera.append(control);
  }
  const pose = selectControl('Preview motion', Object.entries(motionChoices).map(([id, label]) => ({ id, label })),
    motion => preview?.setPose(motion));
  previewPanel.append(stage, camera, pose.wrapper, current);

  const editing = element('div', 'pv-wardrobe-edit');
  const available = [...starterOutfits, ...achievementOutfits.filter(outfit => outfit.achievement.earned(progress))];
  const choose = (look, complete = draft.complete) => {
    draft = restoreAppearance({ ...look, complete });
    refresh();
  };
  const presets = element('section', 'pv-wardrobe-presets');
  const presetsHead = element('div', 'pv-wardrobe-heading');
  const randomize = button('Randomize', () => choose(randomAppearance(draft)));
  presetsHead.append(element('h3', '', 'Starter outfits'), randomize);
  const grid = element('div', 'pv-wardrobe-options');
  const outfitButtons = new Map();
  function outfitButton(outfit, locked = false) {
    const control = button('', () => choose(outfit.look), 'pv-wardrobe-outfit');
    control.dataset.outfit = outfit.id;
    control.disabled = locked;
    const colors = element('span', 'pv-wardrobe-duotone');
    colors.setAttribute('aria-hidden', 'true');
    colors.style.setProperty('--pv-look-primary', wardrobeChoices.primary.find(item => item.id === outfit.look.primary).color);
    colors.style.setProperty('--pv-look-secondary', wardrobeChoices.secondary.find(item => item.id === outfit.look.secondary).color);
    control.append(colors, element('span', '', outfit.label));
    control.title = locked ? outfit.achievement.label : outfit.description;
    control.setAttribute('aria-pressed', 'false');
    if (locked) control.append(element('small', '', outfit.achievement.label));
    outfitButtons.set(outfit.id, control);
    return control;
  }
  grid.append(...starterOutfits.map(outfit => outfitButton(outfit)));
  presets.append(presetsHead, grid);

  const edit = element('details', 'pv-wardrobe-details');
  const summary = element('summary', '', 'Customize features and colors');
  const inputGrid = element('div', 'pv-wardrobe-fields');
  const controls = Object.entries(fields).map(([field, label]) => {
    const control = selectControl(label, wardrobeChoices[field], value => choose({ ...draft, [field]: value }));
    inputGrid.append(control.wrapper);
    return { field, control };
  });
  edit.append(summary, inputGrid);

  const achievements = element('details', 'pv-wardrobe-details pv-wardrobe-achievements');
  const collectionGrid = element('div', 'pv-wardrobe-options');
  for (const outfit of achievementOutfits) collectionGrid.append(outfitButton(outfit, !available.includes(outfit)));
  achievements.append(element('summary', '', 'Achievement outfits'), collectionGrid);
  editing.append(presets, edit, achievements);
  body.append(previewPanel, editing);

  const footer = element('footer', 'pv-wardrobe-footer');
  const note = element('p', '', 'Appearance is saved in this browser. Outfits don’t affect your stats.');
  const actions = element('div', 'pv-wardrobe-actions');
  const save = look => {
    onSave?.({ ...look, complete: true });
    dialog.close('saved');
  };
  if (firstVisit) actions.append(button('Use default & play', () => save(defaultAppearance)));
  actions.append(button('Save appearance', () => save(draft), 'pv-button pv-primary'));
  footer.append(note, actions);
  dialog.append(header, body, footer);

  function refresh() {
    const selection = outfitFor(draft, available);
    current.replaceChildren(element('strong', '', selection?.label ?? 'Custom explorer'));
    if (selection) current.append(element('span', '', selection.description));
    for (const [id, control] of outfitButtons) control.setAttribute('aria-pressed', String(id === selection?.id));
    for (const { field, control } of controls) control.setValue(draft[field]);
    preview?.setAppearance(draft);
  }

  dialog.addEventListener('cancel', event => {
    if (!firstVisit) return;
    event.preventDefault();
    save(defaultAppearance);
  });
  dialog.addEventListener('close', () => {
    lifetime.abort();
    dialog.remove();
    if (opener?.isConnected && opener !== document.body) opener.focus({ preventScroll: true });
    onClose?.(dialog.returnValue);
  }, { once: true });
  host.append(dialog);
  dialog.showModal();
  title.focus({ preventScroll: true });
  if (firstVisit) window.frameElement?.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' });
  refresh();
  preview = mountPreview(stage, canvas, fallback, draft, reducedMotion, signal);
  if (!preview) {
    camera.hidden = true;
    pose.wrapper.hidden = true;
  }
  return dialog;
}
