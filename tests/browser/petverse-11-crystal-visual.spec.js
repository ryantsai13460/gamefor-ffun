import { expect, test } from '@playwright/test';

test.use({ launchOptions: {
  executablePath: process.env.ARCADE_CHROMIUM || undefined,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
} });

test('the crystal view shows exact HP, smoothly drains, and renders each fracture stage', async ({ page }) => {
  await page.route('**/favicon.ico', route => route.fulfill({ status: 204 }));
  await page.goto('/assets/petverse/mine-art.js');
  const result = await page.evaluate(async () => {
    const THREE = await import('/assets/petverse/vendor/three/three.module.min.js');
    const { createMineView } = await import('/assets/petverse/mine-art.js');
    const { createModelKit } = await import('/assets/petverse/models.js');
    const host = document.createElement('section');
    document.body.append(host);
    const renderer = new THREE.WebGLRenderer({ preserveDrawingBuffer: true });
    renderer.setSize(320, 240);
    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#a1ada6');
    const camera = new THREE.PerspectiveCamera(33, 4 / 3, .1, 20);
    camera.position.set(2.9, 1.7, 3.6);
    camera.lookAt(0, .58, 0);
    scene.add(new THREE.HemisphereLight('#fff5e0', '#769189', 2.8));
    const lamp = new THREE.DirectionalLight('#fff0d0', 2.2);
    lamp.position.set(-2, 4, 2);
    scene.add(lamp);
    const mine = createMineView(scene, createModelKit(), host, {
      groundHeight: () => 0,
      projectLabel: (_, label, __, shown) => { label.hidden = !shown; }
    });
    const state = { id: 'fixture', x: 0, z: 0, familyId: 'sun-glass', specialTier: 0, maxHealth: 2500, targeted: 1 };
    const traveler = { x: 0, z: 1 };
    const graphics = { particles: 'medium', collectionNumbers: true, quality: 'high' };
    const gl = renderer.getContext();
    const getBar = () => host.querySelector('[data-crystal-id]');
    const fillRatio = () => Number(host.querySelector('[data-crystal-health-fill]').style.transform.slice(7, -1));
    const stats = () => {
      const label = getBar();
      const meter = label.querySelector('meter');
      return { stage: label.dataset.fractureStage, max: meter.max, hp: meter.value, text: label.lastChild.textContent,
        color: label.querySelector('[data-crystal-health-fill]').style.backgroundColor };
    };
    function setHealth(health) { mine.sync({ crystals: [{ ...state, health }] }, 'solo'); }
    function draw() {
      renderer.render(scene, camera);
      const pixels = new Uint8Array(320 * 240 * 4);
      gl.readPixels(0, 0, 320, 240, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
      return pixels;
    }
    function countChanged(before, next) {
      let changed = 0;
      for (let index = 0; index < before.length; index += 4) {
        if (Math.abs(before[index] - next[index]) > 9 ||
            Math.abs(before[index + 1] - next[index + 1]) > 9 ||
            Math.abs(before[index + 2] - next[index + 2]) > 9) changed++;
      }
      return changed;
    }

    setHealth(2500);
    mine.animate(0, 0, traveler, graphics);
    let before = draw();
    const recorded = [stats()];
    const visualChanges = [];
    const fragments = [];
    for (const health of [1875, 1250, 625]) {
      setHealth(health);
      recorded.push(stats());
      const after = draw();
      visualChanges.push(countChanged(before, after));
      before = after;
      const chips = scene.getObjectByName('Loose crystal fragments');
      fragments.push(chips.visible ? chips.count : 0);
    }

    mine.animate(.016, 0, traveler, graphics);
    const draining = fillRatio();
    mine.animate(.016, 0, traveler, { ...graphics, reducedMotion: true });
    const reducedMotion = fillRatio();
    mine.emit([{ type: 'damage', id: 2, crystalId: 'fixture', ownerId: 'solo', damage: 1875, x: 0, z: 0 }], graphics, 'solo', traveler);
    const damage = host.querySelector('[data-crystal-damage]').textContent;
    setHealth(0);
    mine.emit([{ type: 'break', id: 3, crystalId: 'fixture', ownerId: 'solo', x: 0, z: 0 }], graphics, 'solo', traveler);
    mine.animate(.1, 0, traveler, graphics);
    const broken = getBar().hidden && !scene.getObjectByName('Loose crystal fragments').visible && mine.active;
    setHealth(2500);
    mine.animate(.016, 0, traveler, graphics);
    const respawned = getBar().dataset.fractureStage === '0' && fillRatio() === 1;
    const error = gl.getError();
    mine.destroy();
    renderer.dispose();
    return { recorded, visualChanges, fragments, draining, reducedMotion, damage, broken, respawned, error };
  });
  expect(result.recorded.map(row => row.stage)).toEqual(['0', '1', '2', '3']);
  expect(result.recorded.map(row => row.max)).toEqual([2500, 2500, 2500, 2500]);
  expect(result.recorded.map(row => row.hp)).toEqual([2500, 1875, 1250, 625]);
  expect(result.recorded[1].text).toBe('1,875 / 2,500');
  expect(new Set(result.recorded.map(row => row.color)).size).toBe(4);
  expect(result.fragments).toEqual([0, 4, 8]);
  expect(Math.min(...result.visualChanges)).toBeGreaterThan(12);
  expect(result.draining).toBeGreaterThan(.25);
  expect(result.draining).toBeLessThan(1);
  expect(result.reducedMotion).toBe(.25);
  expect(result.damage).toBe('−1,875');
  expect(result.broken).toBe(true);
  expect(result.respawned).toBe(true);
  expect(result.error).toBe(0);
});

test('all ten new crystals render distinct formations with the correct reflected and spectral materials', async ({ page }) => {
  await page.route('**/favicon.ico', route => route.fulfill({ status: 204 }));
  await page.goto('/assets/petverse/mine-art.js');
  const outcomes = await page.evaluate(async () => {
    const THREE = await import('/assets/petverse/vendor/three/three.module.min.js');
    const { createMineView } = await import('/assets/petverse/mine-art.js');
    const { createModelKit } = await import('/assets/petverse/models.js');
    const { CRYSTAL_FAMILIES } = await import('/assets/petverse/farming.js');
    const renderer = new THREE.WebGLRenderer({ preserveDrawingBuffer: true });
    renderer.setSize(192, 160);
    const host = document.createElement('section');
    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#15242c');
    scene.add(new THREE.HemisphereLight('#efffff', '#a17c77', 2.4));
    const lamp = new THREE.DirectionalLight('#fff0dc', 2);
    lamp.position.set(-3, 4, 2);
    scene.add(lamp);
    const camera = new THREE.PerspectiveCamera(38, 192 / 160, .1, 20);
    camera.position.set(3.8, 2.85, 4.6);
    camera.lookAt(0, 1.35, 0);
    const kit = createModelKit();
    const mine = createMineView(scene, kit, host, {
      groundHeight: () => 0, projectLabel: () => {}
    });
    const pixels = new Uint8Array(192 * 160 * 4);
    const gl = renderer.getContext();
    const rendered = [];
    for (const item of CRYSTAL_FAMILIES.filter(item => item.id.endsWith('-crystal') && item.material !== 'giant-relic')) {
      const state = { id: 'test', familyId: item.id, specialTier: item.material === 'colossal' ? 2 : 0,
        health: item.maxHealth, maxHealth: item.maxHealth, targeted: 1, x: 0, z: 0 };
      mine.sync({ crystals: [state] }, 'solo');
      renderer.render(scene, camera);
      gl.readPixels(0, 0, 192, 160, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
      const mesh = scene.getObjectByName('Mineral formation test').children.at(-1);
      const hash = pixels.reduce((value, channel) => Math.imul(value ^ channel, 16777619), 2166136261);
      const silhouette = mesh.geometry.attributes.position.array.reduce((value, coordinate) =>
        Math.imul(value ^ Math.round(coordinate * 100), 16777619), 2166136261);
      rendered.push({ id: item.id, hash, silhouette, mirror: Boolean(mesh.material.envMap), spectrum: mesh.material.iridescence });
    }
    const error = gl.getError();
    mine.destroy();
    kit.dispose();
    renderer.dispose();
    return { rendered, error };
  });
  expect(outcomes.rendered).toHaveLength(10);
  expect(new Set(outcomes.rendered.map(item => item.hash)).size).toBe(10);
  expect(new Set(outcomes.rendered.map(item => item.silhouette)).size).toBe(10);
  expect(outcomes.rendered.find(item => item.id === 'chrome-crystal').mirror).toBe(true);
  expect(outcomes.rendered.find(item => item.id === 'rainbow-crystal').spectrum).toBeGreaterThan(.5);
  expect(outcomes.error).toBe(0);
});

test('Giant Crystal stages remain readable with nearby discovery and reduced effects', async ({ page }) => {
  await page.goto('/assets/petverse/mine-art.js');
  const result = await page.evaluate(async () => {
    const THREE = await import('/assets/petverse/vendor/three/three.module.min.js');
    const { createMineView } = await import('/assets/petverse/mine-art.js');
    const { createModelKit } = await import('/assets/petverse/models.js');
    const renderer = new THREE.WebGLRenderer({ preserveDrawingBuffer: true });
    renderer.setSize(240, 220);
    const camera = new THREE.PerspectiveCamera(38, 240 / 220, .1, 30);
    camera.position.set(6, 3.5, 8.5);
    camera.lookAt(0, 3.25, 0);
    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#181c30');
    scene.add(new THREE.HemisphereLight('#fef0dd', '#4c5177', 2.6));
    const lamp = new THREE.DirectionalLight('#fff0dc', 2.2);
    lamp.position.set(-2, 4, 2);
    scene.add(lamp);
    const kit = createModelKit();
    const host = document.createElement('section');
    document.body.append(host);
    const mine = createMineView(scene, kit, host, {
      groundHeight: () => 0,
      projectLabel: (_, label, __, shown) => { label.hidden = !shown; }
    });
    const crystal = { id: 'giant-view', x: 0, z: 0, familyId: 'giant-discovery-crystal', specialTier: 3,
      maxHealth: 3300, targeted: 0, giantCrystal: true };
    const standard = { quality: 'high', particles: 'high', collectionNumbers: true };
    const traveler = { x: 3, z: 3 };
    const hashes = [];
    const gl = renderer.getContext();
    const pixels = new Uint8Array(240 * 220 * 4);
    const states = [3300, 2475, 1650, 825, 0].map((health, index) => {
      mine.sync({ crystals: [{ ...crystal, health, giantStage: index + 1 }] }, 'solo');
      mine.animate(.016, 3, traveler, standard);
      renderer.render(scene, camera);
      gl.readPixels(0, 0, 240, 220, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
      hashes.push(pixels.reduce((value, channel) => Math.imul(value ^ channel, 16777619), 2166136261));
      const label = host.querySelector('[data-giant-crystal]');
      const fragments = scene.getObjectByName('Drifting Giant Crystal fragments');
      const core = scene.getObjectByName('Exposed Giant Crystal core');
      const recorded = { title: label.firstChild.textContent, stage: label.querySelector('small').textContent,
        health: label.querySelector('meter').value, shown: !label.hidden, fragments: fragments.visible, core: core.visible };
      mine.animate(.016, 5, traveler, { ...standard, reducedEffects: true, reducedMotion: true });
      recorded.quiet = !fragments.visible;
      return recorded;
    });
    const error = gl.getError();
    mine.destroy();
    kit.dispose();
    renderer.dispose();
    return { states, hashes, error };
  });
  expect(result.states.map(row => row.title)).toEqual(Array(5).fill('Giant Crystal'));
  expect(result.states.map(row => row.stage)).toEqual(['Discovered', 'Fracturing', 'Core exposed', 'Final fracture', 'Shattered']);
  expect(result.states.map(row => row.health)).toEqual([3300, 2475, 1650, 825, 0]);
  expect(result.states.map(row => row.core)).toEqual([false, false, true, true, false]);
  expect(result.states.map(row => row.shown)).toEqual([true, true, true, true, false]);
  expect(result.states.map(row => row.fragments)).toEqual([true, true, true, true, false]);
  expect(result.states.every(row => row.quiet)).toBe(true);
  expect(new Set(result.hashes).size).toBe(5);
  expect(result.error).toBe(0);
});

test('Giant Mine equipment visibly responds to authoritative strikes and respects reduced motion', async ({ page }) => {
  await page.goto('/assets/petverse/mine-art.js');
  const result = await page.evaluate(async () => {
    const THREE = await import('/assets/petverse/vendor/three/three.module.min.js');
    const { createMineView, createGiantMineStation } = await import('/assets/petverse/mine-art.js');
    const { createModelKit } = await import('/assets/petverse/models.js');
    const scene = new THREE.Scene();
    const kit = createModelKit();
    const host = document.createElement('section');
    document.body.append(host);
    const mine = createMineView(scene, kit, host, {
      groundHeight: () => 0, projectLabel: (_, label, __, shown) => { label.hidden = !shown; }
    });
    const context = {
      kit, at(x, z, name) { const group = new THREE.Group(); group.name = name; group.position.set(x, 0, z); scene.add(group); return group; },
      label(_group, title) { return title; }
    };
    const station = createGiantMineStation(context).interactables[0];
    const state = { id: 'excavation-a', areaId: 'giant-crystal-mine', familyId: 'excavation-laminate',
      health: 176250, maxHealth: 176250, specialTier: 0, x: 0, z: 0, targeted: 1, miningStrikes: 0 };
    const traveler = { x: 2, z: 1 };
    const graphics = { particles: 'medium', quality: 'high' };
    mine.sync({ crystals: [state] }, 'solo');
    mine.animate(.016, 3, traveler, graphics);
    const pivot = scene.getObjectByName('Vehicle-mounted extraction hammer').children.at(-1);
    const resting = pivot.rotation.z;
    mine.animate(.016, 4, traveler, graphics);
    const idle = pivot.rotation.z;
    mine.sync({ crystals: [{ ...state, health: 162000, miningStrikes: 1, miningEquipmentTier: 3 }] }, 'solo');
    const attachments = pivot.children.filter(part => part.name.startsWith('Excavator attachment')).map(part => part.visible);
    mine.emit([{ id: 1, type: 'damage', excavation: true, crystalId: state.id, damage: 14250, x: 0, z: 0 }], graphics, 'solo', traveler);
    mine.animate(.016, 5, traveler, graphics);
    const struck = pivot.rotation.z;
    mine.animate(.016, 5.02, traveler, { ...graphics, reducedMotion: true });
    const reduced = pivot.rotation.z;
    const label = host.querySelector('[data-mining-strikes]');
    const geometryCount = station.group.children.length;
    mine.destroy();
    kit.dispose();
    return { resting, idle, struck, reduced, station: station.id, geometryCount, attachments, count: label.dataset.miningStrikes,
      hp: label.querySelector('meter').value, text: label.querySelector('small').textContent };
  });
  expect(result.station).toBe('giant-mine-control');
  expect(result.geometryCount).toBeGreaterThan(10);
  expect(result.attachments).toEqual([true, true, true, false]);
  expect(result.idle).toBe(result.resting);
  expect(result.reduced).toBe(result.resting);
  expect(result.struck).toBeGreaterThan(result.resting + .5);
  expect(result.count).toBe('1');
  expect(result.hp).toBe(162000);
  expect(result.text).toBe('1 strike');
});
