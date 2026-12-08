import { expect, test } from '@playwright/test';
import { openMoreMenu } from './petverse-menu.js';
import { createProgress } from '../../assets/petverse/model.js';
import { preferencesKey, soloKey } from '../../assets/petverse/preferences.js';

const route = '/#play/petverse-online?start=1&view=embedded';
const gameFrame = page => page.frameLocator('iframe[title="Petverse Online"]');
const surface = frame => frame.locator('.pv-world canvas');
const button = (scope, name) => scope.getByRole('button', { name, exact: true });
const menu = (frame, name) => button(frame.getByRole('navigation', { name: 'Petverse menus' }), name);

test.use({ launchOptions: {
  executablePath: process.env.ARCADE_CHROMIUM || undefined,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
} });

test.beforeEach(async ({ page }) => {
  await page.route('https://**/*', request => request.abort());
});

async function launchPetverse(page, progress = createProgress(), observeMovement = false) {
  progress.farming.enabled = false;
  await page.addInitScript(({ progress, soloKey, preferencesKey }) => {
    if (!location.pathname.endsWith('/petverse/index.html')) return;
    if (!localStorage.getItem(soloKey)) localStorage.setItem(soloKey, JSON.stringify(progress));
    if (!localStorage.getItem(preferencesKey)) localStorage.setItem(preferencesKey, JSON.stringify({
      graphics: { quality: 'low', particles: 'off', antiAliasing: false, resolution: .24, drawDistance: .32 },
      reveal: { animations: false },
      audio: { enableAmbient: false, enableMusic: false }
    }));
  }, { progress, soloKey, preferencesKey });
  if (observeMovement) {
    await page.route('**/petverse/world.js*', async request => {
      const response = await request.fetch();
      const source = (await response.text()).replace('export function mountWorld(', 'function mountObservedWorld(');
      await request.fulfill({ response, body: source + `
        export function mountWorld(...args) {
          const world = mountObservedWorld(...args);
          window.readPetverseMovement = () => world.getPosition();
          return world;
        }` });
    });
  }
  if (observeMovement === 'jump') {
    await page.route('**/petverse/models.js*', async request => {
      const response = await request.fetch();
      const source = (await response.text()).replace('export function createTraveler(', 'function createObservedTraveler(');
      await request.fulfill({ response, body: source + `
        export function createTraveler(...args) {
          const traveler = createObservedTraveler(...args);
          window.readPetverseTraveler ||= () => traveler.position.y;
          return traveler;
        }` });
    });
  }
  await page.goto(route);
  const frame = gameFrame(page);
  await expect(surface(frame)).toBeVisible({ timeout: 35_000 });
  await expect(frame.locator('.pv-world-message')).toBeHidden({ timeout: 20_000 });
  const solo = button(frame, 'Play Solo');
  if (await surface(frame).evaluate(() => matchMedia('(pointer: coarse)').matches)) await solo.tap();
  else await solo.click();
  return frame;
}

const position = frame => surface(frame).evaluate(() => window.readPetverseMovement());
const height = frame => surface(frame).evaluate(() => window.readPetverseTraveler());
const pointerLocked = frame => surface(frame).evaluate(canvas => canvas.ownerDocument.pointerLockElement === canvas);
const fullscreen = frame => surface(frame).evaluate(canvas => canvas.ownerDocument.fullscreenElement?.id);
const readSave = frame => surface(frame).evaluate((_, key) => JSON.parse(localStorage.getItem(key)), soloKey);
const angularDifference = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

async function controlsTab(frame) {
  await openMoreMenu(frame, 'Settings', true);
  await button(frame, 'Controls').press('Enter');
}

async function exitOverlay(frame) {
  await button(frame, 'Close menu').press('Enter');
  await expect(frame.locator('.pv-panel')).toBeHidden();
}

test('Shift Lock captures the real cursor, turns the traveler, and releases for overlays and Escape', async ({ page }) => {
  test.setTimeout(80_000);
  await page.setViewportSize({ width: 980, height: 748 });
  const frame = await launchPetverse(page, createProgress(), true);
  const hud = button(frame, 'Shift Lock');
  const crosshair = frame.locator('.pv-crosshair');
  const bounds = await surface(frame).boundingBox();
  const mouse = { x: bounds.x + bounds.width * .48, y: bounds.y + bounds.height * .46 };
  await page.mouse.move(mouse.x, mouse.y);
  await surface(frame).focus();
  await page.keyboard.press('Shift');
  await expect.poll(() => pointerLocked(frame)).toBe(true);
  await expect(crosshair).toBeVisible();
  await expect(hud).toHaveAttribute('aria-pressed', 'true');

  const before = await position(frame);
  await page.mouse.move(mouse.x + 27, mouse.y, { steps: 4 });
  await expect.poll(async () => angularDifference((await position(frame)).heading, before.heading)).toBeGreaterThan(.12);
  const start = await position(frame);
  await page.keyboard.down('d');
  try {
    await expect(surface(frame)).toHaveAttribute('data-player-gait', 'strafe-right');
    await expect.poll(async () => {
      const current = await position(frame);
      return Math.hypot(current.x - start.x, current.z - start.z);
    }).toBeGreaterThan(.8);
    const end = await position(frame);
    const delta = [end.x - start.x, end.z - start.z];
    const facingDot = (delta[0] * Math.sin(start.heading) + delta[1] * Math.cos(start.heading)) / Math.hypot(...delta);
    expect(Math.abs(facingDot)).toBeLessThan(.33);
    expect(angularDifference(start.heading, end.heading)).toBeLessThan(.14);
  } finally {
    await page.keyboard.up('d');
  }
  await page.keyboard.down('s');
  try {
    await expect(surface(frame)).toHaveAttribute('data-player-gait', 'backstep');
  } finally {
    await page.keyboard.up('s');
  }

  await menu(frame, 'Pets').focus();
  await page.keyboard.press('Enter');
  await expect(frame.getByRole('heading', { name: 'Pet journal', exact: true })).toBeVisible();
  await expect.poll(() => pointerLocked(frame)).toBe(false);
  await expect(crosshair).toBeHidden();
  await exitOverlay(frame);
  await expect.poll(() => pointerLocked(frame)).toBe(false);

  await hud.click();
  await expect.poll(() => pointerLocked(frame)).toBe(true);
  await page.keyboard.press('Escape');
  await expect.poll(() => pointerLocked(frame)).toBe(false);
  await expect(hud).toHaveAttribute('aria-pressed', 'false');
});

test('custom camera controls persist and real fullscreen keeps the canvas when a menu releases pointer lock', async ({ page }) => {
  test.setTimeout(105_000);
  await page.setViewportSize({ width: 960, height: 760 });
  const frame = await launchPetverse(page);
  await controlsTab(frame);
  await frame.getByLabel('Shift Lock key', { exact: true }).selectOption('KeyQ');
  await expect(frame.getByText('Q is already assigned to Switch camera shoulder.')).toBeVisible();
  await expect(frame.getByLabel('Shift Lock key', { exact: true })).toHaveValue('ShiftLeft');
  await frame.getByLabel('Shift Lock key', { exact: true }).selectOption('KeyC');
  await frame.getByLabel('Sprint key', { exact: true }).selectOption('KeyX');
  await frame.getByLabel('Sprint activation', { exact: true }).selectOption('toggle');
  await frame.getByLabel('Camera field of view', { exact: true }).fill('60');
  await frame.getByLabel('Shift Lock shoulder offset', { exact: true }).fill('25');
  await frame.getByLabel('Camera distance', { exact: true }).fill('65');
  await button(frame, 'Graphics').press('Enter');
  const low = await surface(frame).evaluate(canvas => ({
    pixels: canvas.width, distance: Number(canvas.dataset.drawDistance), shadows: Number(canvas.dataset.shadowResolution)
  }));
  await frame.getByRole('checkbox', { name: /^Ambient occlusion/ }).uncheck();
  await frame.getByLabel('Graphics quality', { exact: true }).selectOption('ultra');
  await frame.getByLabel('Render resolution', { exact: true }).fill('40');
  await expect.poll(() => surface(frame).evaluate(canvas => canvas.width)).toBeGreaterThan(low.pixels);
  await expect.poll(() => surface(frame).evaluate(canvas => Number(canvas.dataset.drawDistance))).toBeGreaterThan(low.distance);
  await expect.poll(() => surface(frame).evaluate(canvas => Number(canvas.dataset.shadowResolution))).toBeGreaterThan(low.shadows);
  await frame.getByRole('checkbox', { name: 'Dynamic shadows', exact: true }).uncheck();
  await frame.getByRole('checkbox', { name: 'Bloom', exact: true }).check();
  await frame.getByRole('checkbox', { name: 'Anti-aliasing', exact: true }).check();
  await expect(surface(frame)).toHaveAttribute('data-anti-aliasing', 'true');
  await frame.getByRole('checkbox', { name: 'Anti-aliasing', exact: true }).uncheck();
  await expect(surface(frame)).toHaveAttribute('data-bloom', 'true');
  await expect(surface(frame)).toHaveAttribute('data-anti-aliasing', 'false');
  await frame.getByLabel('Render resolution', { exact: true }).fill('0');

  await page.reload();
  await expect(surface(frame)).toBeVisible({ timeout: 25_000 });
  await controlsTab(frame);
  await expect(frame.getByLabel('Shift Lock key', { exact: true })).toHaveValue('KeyC');
  await expect(frame.getByLabel('Sprint key', { exact: true })).toHaveValue('KeyX');
  await expect(frame.getByLabel('Sprint activation', { exact: true })).toHaveValue('toggle');
  await expect(frame.getByLabel('Camera field of view', { exact: true })).toHaveValue('60');
  await expect(frame.getByLabel('Shift Lock shoulder offset', { exact: true })).toHaveValue('25');
  await expect(frame.getByLabel('Camera distance', { exact: true })).toHaveValue('65');
  await button(frame, 'Graphics').press('Enter');
  await expect(frame.getByLabel('Graphics quality', { exact: true })).toHaveValue('ultra');
  await expect(frame.getByLabel('Render resolution', { exact: true })).toHaveValue('0');
  await expect(frame.getByRole('checkbox', { name: 'Bloom', exact: true })).toBeChecked();
  await expect(frame.getByRole('checkbox', { name: 'Anti-aliasing', exact: true })).not.toBeChecked();
  // Keep the subsequent fullscreen check light on software-rendered CI browsers.
  await frame.getByRole('checkbox', { name: 'Bloom', exact: true }).uncheck();
  await frame.getByLabel('Graphics quality', { exact: true }).selectOption('low');
  await exitOverlay(frame);

  await button(frame, 'Fullscreen').press('Enter');
  await expect.poll(() => fullscreen(frame)).toBe('petverse');
  const fullBounds = await surface(frame).boundingBox();
  await surface(frame).focus();
  await page.keyboard.press('Shift');
  await expect.poll(() => pointerLocked(frame)).toBe(false);
  await page.keyboard.press('c');
  await expect.poll(() => pointerLocked(frame)).toBe(true);
  await menu(frame, 'More').focus();
  await page.keyboard.press('Enter');
  await openMoreMenu(frame, 'Hatch', true);
  await expect(frame.getByRole('heading', { name: 'Egg nursery', exact: true })).toBeVisible();
  await expect.poll(() => pointerLocked(frame)).toBe(false);
  await expect.poll(() => fullscreen(frame)).toBe('petverse');
  const menuBounds = await surface(frame).boundingBox();
  expect(menuBounds.width).toBeCloseTo(fullBounds.width, 0);
  expect(menuBounds.height).toBeCloseTo(fullBounds.height, 0);
  await button(frame, 'Exit fullscreen').press('Enter');
  await expect.poll(() => fullscreen(frame)).toBeUndefined();
});

test('hold Shift Lock, first-person view, a remapped movement key and controller input work in the game', async ({ page }) => {
  test.setTimeout(80_000);
  await page.addInitScript(key => {
    if (!location.pathname.endsWith('/petverse/index.html')) return;
    localStorage.setItem(key, JSON.stringify({
      graphics: { quality: 'low', particles: 'off', resolution: .24, firstPerson: true },
      controls: { forwardKey: 'KeyU', shiftLockMode: 'hold', crosshairEnabled: false }
    }));
    const pad = { axes: [0, 0, 0, 0], buttons: [], connected: true, index: 0, mapping: 'standard' };
    window.petverseTestController = pad;
    Object.defineProperty(navigator, 'getGamepads', { value: () => [pad] });
  }, preferencesKey);
  const frame = await launchPetverse(page, createProgress(), true);
  const canvas = surface(frame);
  await expect(canvas).toHaveAttribute('data-camera-perspective', 'first-person');
  await canvas.focus();
  await page.keyboard.down('Shift');
  await expect.poll(() => pointerLocked(frame)).toBe(true);
  await expect(frame.locator('.pv-crosshair')).toBeHidden();
  await page.keyboard.up('Shift');
  await expect.poll(() => pointerLocked(frame)).toBe(false);
  await page.keyboard.press('q');
  await expect.poll(() => canvas.evaluate((_, key) => JSON.parse(localStorage.getItem(key)).graphics.cameraShoulder, preferencesKey)).toBe(.25);
  async function assertMovedFrom(start) {
    await expect.poll(async () => {
      const next = await position(frame);
      return Math.hypot(next.x - start.x, next.z - start.z);
    }).toBeGreaterThan(.25);
  }
  const start = await position(frame);
  await page.keyboard.down('u');
  try { await assertMovedFrom(start); }
  finally { await page.keyboard.up('u'); }
  await expect(canvas).toHaveAttribute('data-player-motion', 'idle');
  const drift = await position(frame);
  await canvas.evaluate(() => { window.petverseTestController.axes[0] = .9; });
  try { await assertMovedFrom(drift); }
  finally { await canvas.evaluate(() => { window.petverseTestController.axes[0] = 0; }); }
  await canvas.evaluate(() => { window.petverseTestController.buttons[0] = { pressed: true }; });
  await expect(canvas).toHaveAttribute('data-player-motion', 'jump', { timeout: 5000 });
  await canvas.press('f');
  await expect.poll(() => fullscreen(frame)).toBe('petverse');
  await canvas.press('f');
  await expect.poll(() => fullscreen(frame)).toBeUndefined();
});

async function distanceInTime(page, frame, sprint = false) {
  await surface(frame).focus();
  if (sprint) await page.keyboard.down('Control');
  await page.keyboard.down('ArrowUp');
  try {
    return await surface(frame).evaluate((canvas, expectedGait) => new Promise((resolve, reject) => {
      const timeout = performance.now() + 5_000;
      let from;
      let prior;
      let elapsed = 0;
      const during = now => {
        if (now >= timeout) return reject(new Error(`The traveler did not sustain ${expectedGait}.`));
        const current = window.readPetverseMovement();
        if (canvas.dataset.playerMotion === expectedGait) {
          from ||= current;
          // Like the world, count at most 380 ms per frame after a renderer stall.
          if (prior !== undefined) elapsed += Math.min(.38, (now - prior) / 1_000);
          if (elapsed >= .35) {
            const distance = Math.hypot(current.x - from.x, current.z - from.z);
            return resolve({ distance, speed: distance / elapsed, gait: canvas.dataset.playerMotion });
          }
          prior = now;
        }
        requestAnimationFrame(during);
      };
      requestAnimationFrame(during);
    }), sprint ? 'sprint' : 'walk');
  } finally {
    await page.keyboard.up('ArrowUp');
    if (sprint) await page.keyboard.up('Control');
  }
}

test('the player jumps and lands, and holding the sprint key crosses more ground', async ({ page }) => {
  test.setTimeout(75_000);
  await page.setViewportSize({ width: 980, height: 748 });
  const frame = await launchPetverse(page, createProgress(), 'jump');
  await surface(frame).focus();
  const floor = await height(frame);
  await page.keyboard.press('Space');
  await expect.poll(() => height(frame), { intervals: [30, 45, 70] }).toBeGreaterThan(floor + .45);
  await expect.poll(async () => Math.abs(await height(frame) - floor), { timeout: 12_000 }).toBeLessThan(.09);
  const walking = await distanceInTime(page, frame);
  expect(walking.gait).toBe('walk');
  expect(walking.distance).toBeGreaterThan(1.25);

  await page.reload();
  await expect(surface(frame)).toBeVisible({ timeout: 25_000 });
  await button(frame, 'Play Solo').click();
  const sprinting = await distanceInTime(page, frame, true);
  expect(sprinting.gait).toBe('sprint');
  expect(sprinting.speed).toBeGreaterThan(walking.speed * 1.1);
});

test('Ctrl sprint holds or toggles without interrupting movement and jump controls', async ({ page }) => {
  test.setTimeout(80_000);
  await page.setViewportSize({ width: 920, height: 710 });
  const frame = await launchPetverse(page, createProgress(), 'jump');
  const canvas = surface(frame);
  await controlsTab(frame);
  const activation = frame.getByLabel('Sprint activation', { exact: true });
  await expect(frame.getByLabel('Sprint key', { exact: true })).toHaveValue('ControlLeft');
  await expect(activation).toHaveValue('hold');
  await exitOverlay(frame);
  await canvas.focus();
  await page.keyboard.down('Control');
  await page.keyboard.down('ArrowRight');
  try {
    await expect(canvas).toHaveAttribute('data-player-motion', 'sprint');
    const floor = await height(frame);
    await page.keyboard.press('Space');
    await expect.poll(() => height(frame), { intervals: [30, 45, 70] }).toBeGreaterThan(floor + .28);
  } finally {
    await page.keyboard.up('Control');
    await page.keyboard.up('ArrowRight');
  }
  await expect(canvas).toHaveAttribute('data-player-motion', 'idle', { timeout: 12_000 });
  await controlsTab(frame);
  await activation.selectOption('toggle');
  await exitOverlay(frame);
  await canvas.focus();
  await page.keyboard.press('Control');
  await page.keyboard.down('ArrowLeft');
  try {
    await expect(canvas).toHaveAttribute('data-player-motion', 'sprint');
    await page.keyboard.press('Control');
    await expect(canvas).toHaveAttribute('data-player-motion', 'walk');
  } finally {
    await page.keyboard.up('ArrowLeft');
  }
});

test('equipped pets have real rendered portraits and can be unequipped without leaving the collection', async ({ page }) => {
  test.setTimeout(80_000);
  await page.setViewportSize({ width: 950, height: 790 });
  const start = createProgress();
  start.xp = 120;
  start.wallet.sunbeams = 200;
  start.upgradeStones.mythical = 2;
  const frame = await launchPetverse(page, start);
  await openMoreMenu(frame, 'Hatch');
  await button(frame, 'Hatch Sunmeadow Egg').click();
  await expect.poll(async () => (await readSave(frame)).inventory.length, { timeout: 15_000 }).toBe(2);
  await menu(frame, 'Upgrades').click();
  await button(frame, 'Buy Team size').click();
  await expect.poll(async () => (await readSave(frame)).upgrades.teamSize).toBe(1);
  await menu(frame, 'Pets').click();
  await button(frame, 'Equip best').click();
  await expect.poll(async () => (await readSave(frame)).equipped.length).toBe(2);
  await expect(frame.getByRole('heading', { name: 'Equipped team', exact: true })).toBeVisible();
  await expect(frame.getByText('Locked slot 4', { exact: true })).toBeVisible();

  const team = frame.getByRole('region', { name: 'Equipped team' });
  const portrait = team.locator('.pv-pet-symbol[data-model-preview="ready"] img.pv-pet-render').first();
  await expect(portrait).toBeVisible({ timeout: 12_000 });
  const rendered = await portrait.evaluate(img => {
    const sample = document.createElement('canvas');
    sample.width = img.naturalWidth;
    sample.height = img.naturalHeight;
    const ctx = sample.getContext('2d');
    ctx.drawImage(img, 0, 0);
    const pixels = ctx.getImageData(0, 0, sample.width, sample.height).data;
    const colors = new Set();
    for (let i = 0; i < pixels.length; i += 4) {
      if (pixels[i + 3] > 192) colors.add([pixels[i], pixels[i + 1], pixels[i + 2]].join(','));
    }
    return { width: img.naturalWidth, colors: colors.size, source: img.src.slice(0, 22) };
  });
  expect(rendered.width).toBe(112);
  expect(rendered.colors).toBeGreaterThan(24);
  expect(rendered.source).toMatch(/^data:image\/png/);

  const before = await readSave(frame);
  await button(frame, 'Unequip all').click();
  await expect.poll(async () => (await readSave(frame)).equipped.length).toBe(0);
  expect((await readSave(frame)).inventory.map(pet => pet.id)).toEqual(before.inventory.map(pet => pet.id));
  await page.reload();
  await expect(surface(frame)).toBeVisible({ timeout: 25_000 });
  await menu(frame, 'Pets').click();
  await expect(frame.getByText('0 / 3 equipped · 0 team damage/s', { exact: true })).toBeVisible();
  expect((await readSave(frame)).equipped).toEqual([]);
});

test.describe('touch controls', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 430, height: 860 } });

  test('a real held touch moves the player within the mobile viewport', async ({ page }) => {
    test.setTimeout(65_000);
    const frame = await launchPetverse(page, createProgress(), true);
    const stick = frame.locator('.pv-touch-stick');
    await expect(stick).toBeVisible();
    await stick.scrollIntoViewIfNeeded();
    const start = await position(frame);
    const bounds = await stick.boundingBox();
    const session = await page.context().newCDPSession(page);
    await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [
      { x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height * .22 }
    ] });
    try {
      await expect.poll(() => stick.evaluate(element => parseFloat(element.style.getPropertyValue('--pv-stick-y'))))
        .toBeLessThan(-10);
      await expect.poll(async () => {
        const current = await position(frame);
        return Math.hypot(current.x - start.x, current.z - start.z);
      }).toBeGreaterThan(.55);
    } finally {
      await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await session.detach();
    }
    await expect.poll(() => stick.evaluate(element => element.style.getPropertyValue('--pv-stick-y'))).toBe('');
    await expect.poll(() => pointerLocked(frame)).toBe(false);
    expect(await surface(frame).evaluate(canvas => canvas.ownerDocument.documentElement.scrollWidth > innerWidth)).toBe(false);
  });
});
