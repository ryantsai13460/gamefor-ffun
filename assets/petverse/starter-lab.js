import * as THREE from './vendor/three/three.module.min.js';
import { animateCompanion, createModelKit, createPet, createTraveler, disposeModelInstances } from './models.js?v=20261207-2';
import { animateStoryCharacter, createStoryCharacter } from './story-characters.js?v=20261202-2';

export const starterSpecies = Object.freeze({
  twigpup: 'Playful and curious. A quick pounce starts each crystal search.',
  thimblehare: 'Gentle and watchful. Bends its long ears before it springs.',
  budfinch: 'Alert and adventurous. Its wingbeats carry it from perch to crystal.'
});

function mountLab(canvas, options, reducedMotion) {
  const kit = createModelKit();
  const { mesh, paint, steel } = kit;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.6));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#283f49');
  scene.fog = new THREE.Fog('#40545a', 14, 26);
  const camera = new THREE.PerspectiveCamera(34, 1, .05, 32);
  const key = new THREE.DirectionalLight('#ffe7ba', 2.65);
  key.position.set(3, 5, 4.8);
  const rim = new THREE.DirectionalLight('#93dcef', 2.1);
  rim.position.set(-6, 4.3, -1.6);
  scene.add(key, rim, new THREE.HemisphereLight('#f0faff', '#776360', 2));
  const limestone = paint('#bbb193', 0, .04, 'soft');
  const metal = steel('#597872', false);
  const wood = paint('#546966', 0, 0, 'soft');
  const amber = paint('#f4bf75', .19, .23, 'polished');
  mesh(scene, 'box', '#927868', 0, -.19, 0, 19, .34, 15);
  mesh(scene, 'box', wood, 0, 2.1, -4.95, 18, 4.2, .30);
  for (let index = -3; index <= 3; index++) {
    const x = index * 2.5;
    mesh(scene, 'box', '#b7907d', x, 2.20, -4.73, .21, 4.45, .19);
    mesh(scene, 'box', limestone, x + 1.25, 1.1, -4.73, 2.27, .75, .095);
    for (let row = 0; row < 3; row++) {
      mesh(scene, 'box', metal, x + 1.25, 2.10 + row * .50, -4.65, 1.85, .10, .31);
      for (let item = 0; item < 4; item++) {
        mesh(scene, item % 3 ? 'gem' : 'beam', item % 3 ? paint(['#71cdd4', '#d891a8', '#b5c983'][row], .24) : amber,
          x + .64 + item * .39, 2.26 + row * .50, -4.60, .10 + .02 * item, .21 + item * .025, .075, [.11, item * .4, .12]);
      }
    }
  }
  for (let stripe = -5; stripe <= 5; stripe++) mesh(scene, 'box', '#b29882', stripe * 1.64, -.011, 1.8,
    .021, .017, 8.6);
  const spots = options.map(({ species }, index) => {
    const x = (index - 1) * 2.45;
    const z = index === 1 ? .14 : -.23;
    mesh(scene, 'beam', metal, x, .207, z, .96, .41, .88);
    mesh(scene, 'beam', limestone, x, .40, z, .90, .14, .84);
    const ring = mesh(scene, 'ring', paint('#e6bf8c', .60), x, .473, z, .82, .77, .23, [-Math.PI / 2, 0, 0]);
    mesh(scene, 'box', amber, x, .245, z + .85, .52, .13, .04);
    const pet = createPet(species, 'normal', kit);
    pet.position.set(x, .485, z);
    pet.rotation.y = (index - 1) * -.19;
    scene.add(pet);
    return { pet, ring, x, z };
  });
  const professor = createStoryCharacter(kit, 'professor-pebble');
  professor.position.set(-3.49, -.10, -2.58);
  professor.rotation.y = .48;
  scene.add(professor);
  const explorer = createTraveler(kit);
  explorer.position.set(3.16, 0, -1.45);
  explorer.rotation.y = -.72;
  scene.add(explorer);
  let index = 0;
  let wide = true;
  let yaw = .34;
  let drawFrom = performance.now();
  let arrivedAt;
  let frame;
  let lastDraw = -Infinity;
  let disposed = false;
  let width = 0;
  let height = 0;
  let viewDistance = 10.3;
  const viewCenter = new THREE.Vector3(0, 1.24, -.28);
  const goal = new THREE.Vector3();
  const handover = new THREE.Vector3(2.45, .07, -.50);
  const observe = new ResizeObserver(schedule);
  observe.observe(canvas);

  function schedule() {
    if (frame === undefined && !disposed) frame = requestAnimationFrame(draw);
  }

  function draw(now) {
    frame = undefined;
    if (now - lastDraw < 31 && !reducedMotion) { schedule(); return; }
    const dt = Math.min(.10, (now - lastDraw) / 1000);
    lastDraw = now;
    const elapsed = (now - drawFrom) / 1000;
    const stageWidth = Math.max(1, canvas.clientWidth);
    const stageHeight = Math.max(1, canvas.clientHeight);
    if (width !== stageWidth || height !== stageHeight) {
      width = stageWidth;
      height = stageHeight;
      camera.aspect = stageWidth / stageHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(stageWidth, stageHeight, false);
    }
    const target = spots[index];
    const transfer = arrivedAt === undefined ? 0 : reducedMotion ? 1 : THREE.MathUtils.smoothstep((now - arrivedAt) / 1000, 0, 1.22);
    if (wide) goal.set(0, 1.24, -.44);
    else goal.set(target.x, 1.21, target.z);
    if (arrivedAt !== undefined) goal.set((target.x + handover.x) * .5, 1.10, -.56);
    const easing = reducedMotion ? 1 : 1 - Math.exp(-dt * 7.4);
    viewCenter.lerp(goal, easing);
    viewDistance = THREE.MathUtils.lerp(viewDistance, wide ? 10.3 : arrivedAt === undefined ? 4.54 : 8.6, easing);
    const distance = viewDistance / Math.min(1, camera.aspect * .90);
    const angle = wide ? .20 : yaw;
    camera.position.set(viewCenter.x + Math.sin(angle) * distance, viewCenter.y + distance * .25,
      viewCenter.z + Math.cos(angle) * distance);
    camera.lookAt(viewCenter);
    for (const [at, { pet, ring, x, z }] of spots.entries()) {
      const picked = at === index;
      ring.visible = picked;
      if (picked && arrivedAt !== undefined) {
        pet.position.set(THREE.MathUtils.lerp(x, handover.x, transfer),
          THREE.MathUtils.lerp(.485, .05, transfer) + Math.sin(transfer * Math.PI) * .23,
          THREE.MathUtils.lerp(z, handover.z, transfer));
        pet.rotation.y = Math.atan2(handover.x - x, handover.z - z);
      }
      const walking = picked && transfer > 0 && transfer < .96;
      const greeting = picked && arrivedAt !== undefined ? Math.max(0, Math.sin((transfer - .81) * 15)) * .70 : 0;
      animateCompanion(pet, elapsed, { activity: walking ? .56 : 0, dt, pace: walking ? 2.7 : 0,
        travel: transfer * Math.hypot(handover.x - x, handover.z - z), reducedMotion, greeting, celebration: greeting });
    }
    animateStoryCharacter(professor, elapsed, reducedMotion, wide ? .65 : .32);
    renderer.render(scene, camera);
    if (!reducedMotion) schedule();
  }
  schedule();
  return {
    show(next) { index = next; wide = false; drawFrom = performance.now(); yaw = .34; schedule(); },
    orbit(value) { wide = false; yaw += value; schedule(); },
    welcome() { arrivedAt = performance.now(); schedule(); },
    dispose() {
      disposed = true;
      cancelAnimationFrame(frame);
      observe.disconnect();
      disposeModelInstances(scene);
      kit.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    }
  };
}

export function showStarterLab(root, { el, button, options, reducedMotion, choose, close }) {
  const dialog = el('dialog', 'pv-opening pv-starter-lab');
  dialog.setAttribute('aria-labelledby', 'pv-lab-title');
  const title = el('h2', '', 'Sunstep Research Lab');
  title.id = 'pv-lab-title';
  const stage = el('div', 'pv-opening-stage');
  const canvas = el('canvas');
  canvas.setAttribute('aria-label', 'Starter companions on display');
  stage.append(canvas);
  const notes = el('div', 'pv-opening-caption');
  const subtitle = el('p', '', 'Professor Pebble: Companions can hear which crystals are ready to mine. Meet the three who live here, then pick one for your first expedition.');
  const stats = el('span', 'pv-opening-sequence');
  subtitle.setAttribute('aria-live', 'polite');
  notes.append(subtitle, stats);
  const looks = el('div', 'pv-opening-actions');
  looks.setAttribute('role', 'group');
  looks.setAttribute('aria-label', 'Starter previews');
  const actions = el('div', 'pv-opening-actions pv-lab-choose');
  let current = 0;
  let visual;
  const picks = options.map(({ species }, index) => button(species.name, () => inspect(index), { pressed: index === 0 }));
  const left = button('Rotate left', () => visual?.orbit(-.31));
  const right = button('Rotate right', () => visual?.orbit(.31));
  const exit = button('Close', () => dialog.close());
  const inspect = index => {
    current = index;
    const { species, combat } = options[index];
    subtitle.textContent = starterSpecies[species.id];
    stats.textContent = `${combat.damage} damage · ${combat.attackRate} hits/s · ${combat.moveSpeed} m/s`;
    accept.textContent = 'Choose ' + species.name;
    picks.forEach((control, at) => control.setAttribute('aria-pressed', String(index === at)));
    visual?.show(index);
  };
  const accept = button('Choose ' + options[0].species.name, () => {
    const result = choose(options[current].species.id);
    if (result !== true) {
      subtitle.textContent = result;
      return;
    }
    const name = options[current].species.name;
    visual?.welcome();
    subtitle.textContent = `Professor Pebble: ${name} is on your team. Walk up to a crystal field and your companion will start mining. You can change your team in Pets.`;
    stats.textContent = name + ' joined your adventure.';
    looks.hidden = true;
    left.hidden = right.hidden = exit.hidden = true;
    accept.replaceWith(button('Return to Sunstep', () => dialog.close(), { primary: true }));
    actions.lastElementChild.focus();
  }, { primary: true });
  looks.append(...picks);
  actions.append(exit, left, right, accept);
  dialog.append(title, stage, notes, looks, actions);
  root.append(dialog);
  dialog.showModal();
  const finish = () => dialog.close();
  window.addEventListener('pagehide', finish, { once: true });
  dialog.addEventListener('close', () => {
    window.removeEventListener('pagehide', finish);
    canvas.removeEventListener('webglcontextlost', fallback);
    visual?.dispose();
    dialog.remove();
    close?.();
  }, { once: true });
  try {
    visual = mountLab(canvas, options, reducedMotion);
    stage.dataset.renderer = 'webgl';
    canvas.addEventListener('webglcontextlost', fallback, { once: true });
  } catch {
    fallback();
  }
  function fallback() {
    delete stage.dataset.renderer;
    stage.hidden = true;
    left.hidden = right.hidden = true;
    visual?.dispose();
    visual = undefined;
  }
  picks[0].focus();
  return dialog;
}
