import { expect, test } from '@playwright/test';
import { openMoreMenu } from './petverse-menu.js';
import { biomeAt, expeditionEggAt, OVERWORLD_BIOMES, PERMANENT_BIOMES } from '../../assets/petverse/biomes.js';
import { dimensions } from '../../assets/petverse/dimension-atlas.js';
import { applyAction, createProgress, EGGS } from '../../assets/petverse/model.js';
import { preferencesKey, soloKey } from '../../assets/petverse/preferences.js';
import { SPECIAL_RESEARCH_SITES } from '../../assets/petverse/special-biomes.js';
import { CRYSTAL_CHRONICLE, CRYSTAL_DISTRICTS, ETERNAL_CRYSTAL_BIOME } from '../../assets/petverse/realm16.js';

const playRoute = '/#play/petverse-online?start=1&view=embedded';
const gameFrame = page => page.frameLocator('iframe[title="Petverse Online"]');
const gameCanvas = frame => frame.locator('.pv-world canvas');
const button = (scope, name) => scope.getByRole('button', { name, exact: true });
const blossom = OVERWORLD_BIOMES.find(biome => biome.id === 'blossom-gardens');

test.use({
  viewport: { width: 1040, height: 820 },
  launchOptions: {
    executablePath: process.env.ARCADE_CHROMIUM || undefined,
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
  }
});

function experiencedSave() {
  const progress = createProgress();
  progress.xp = 12 * 6 * 5;
  progress.rebirths = 1;
  progress.wallet.sunbeams = 3000;
  progress.upgrades.remoteMagnet = 1;
  progress.farming.enabled = false;
  const rolls = [.9999, .15];
  const result = applyAction(progress, { type: 'hatch', eggId: 'moonbloom', mode: 'manual', count: 1 },
    { now: 1, random: () => rolls.shift() ?? .15 });
  if (result.event.type !== 'hatch') throw new Error(result.event.message);
  return result.progress;
}

async function openGame(page, progress) {
  await page.route('https://**/*', route => route.abort());
  await page.addInitScript(({ progress, preferencesKey, soloKey }) => {
    if (!location.pathname.endsWith('/petverse/index.html')) return;
    if (!localStorage.getItem(soloKey)) localStorage.setItem(soloKey, JSON.stringify(progress));
    if (!localStorage.getItem(preferencesKey)) {
      localStorage.setItem(preferencesKey, JSON.stringify({
        graphics: { quality: 'low', particles: 'off', antiAliasing: false },
        audio: { enableMusic: false, enableAmbient: false },
        reveal: { animations: false }
      }));
    }
    Math.random = () => .15;
  }, { progress, preferencesKey, soloKey });

  // Observe the live renderer's world updates while leaving the actual travel, farming and controls intact.
  await page.route('**/petverse/world.js*', async route => {
    const response = await route.fetch();
    const source = (await response.text()).replace('export function mountWorld(', 'function mountObservedWorld(');
    await route.fulfill({ response, body: source + `
      export function mountWorld(...args) {
        const world = mountObservedWorld(...args);
        const damaged = new Set();
        const broken = new Set();
        Object.defineProperty(window, '__overworld9', { value: { pose: () => world.getPosition(), damaged, broken } });
        return { ...world, update(options) {
          for (const crystal of options.farming?.crystals || []) {
            if (crystal.health > 0 && crystal.health < crystal.maxHealth) damaged.add(crystal.id);
            if (crystal.health === 0) broken.add(crystal.id);
          }
          return world.update(options);
        } };
      }` });
  });

  await page.goto(playRoute);
  const frame = gameFrame(page);
  await expect(gameCanvas(frame)).toBeVisible({ timeout: 25_000 });
  await button(frame, 'Play Solo').press('Enter');
  return frame;
}

function position(frame) {
  return gameCanvas(frame).evaluate(() => window.__overworld9.pose());
}

function save(frame) {
  return gameCanvas(frame).evaluate((_, key) => JSON.parse(localStorage.getItem(key)), soloKey);
}

async function openAtlas(frame) {
  await button(frame.locator('.pv-header'), 'Open Dimension Atlas').press('Enter');
  await expect(frame.getByRole('heading', { name: 'Dimension Atlas', exact: true })).toBeVisible();
}

async function travel(frame, area) {
  await openAtlas(frame);
  await button(frame, 'The Overworld').press('Enter');
  await button(frame, area.label).press('Enter');
  const destination = button(frame, 'Travel to ' + area.label);
  await expect(destination).toBeEnabled();
  await destination.press('Enter');
  await expect(frame.locator('.pv-world-label')).toHaveText(area.label);
  if (area.id !== 'meadow') {
    await expect.poll(async () => {
      const pose = await position(frame);
      return biomeAt(pose)?.id === area.id && Math.hypot(pose.x - area.arrival.x, pose.z - area.arrival.z) < .5;
    }, { timeout: 15_000 }).toBe(true);
  }
  await expect(gameCanvas(frame)).toBeVisible();
}

async function walkAxis(page, frame, { axis, target, key }) {
  const canvas = gameCanvas(frame);
  await expect(canvas).toHaveAttribute('data-player-motion', 'idle', { timeout: 15_000 });
  const direction = Math.sign(target - (await position(frame))[axis]);
  if (!direction) return;
  await canvas.focus();
  await page.keyboard.down('Alt');
  await page.keyboard.down(key);
  try {
    const scene = page.frames().find(child => /\/petverse\/index\.html(?:\?|$)/.test(child.url()));
    await scene.waitForFunction(({ axis, target, direction }) =>
      direction * (target - window.__overworld9.pose()[axis]) <= .45,
    { axis, target, direction }, { timeout: 20_000 });
  } finally {
    await page.keyboard.up(key);
    await page.keyboard.up('Alt');
  }
}

test('a phone-size Atlas fits the game and offers real destinations to new explorers', async ({ page }) => {
  test.setTimeout(60_000);
  await page.setViewportSize({ width: 390, height: 820 });
  const frame = await openGame(page, createProgress());
  await openAtlas(frame);
  await button(frame, 'The Overworld').press('Enter');
  await expect(frame.locator('.pv-atlas-dimensions button')).toHaveCount(dimensions.length);
  for (const area of OVERWORLD_BIOMES) {
    await button(frame, area.label).press('Enter');
    await expect(button(frame, 'Travel to ' + area.label)).toBeEnabled();
    await expect(frame.locator('.pv-atlas-details')).toContainText('Level ' + area.level);
    if (area.rebirths) await expect(frame.locator('.pv-atlas-details')).toContainText('1 rebirth');
  }
  await expect(button(frame, 'The Astral Realm')).toHaveCount(0);
  await button(frame, 'Biome Expeditions').press('Enter');
  await button(frame, 'Frostpine Reach').press('Enter');
  await expect(button(frame, 'Travel to Frostpine Reach')).toBeEnabled();
  const chromatic = PERMANENT_BIOMES.find(area => area.id === 'chromatic-paradise');
  await button(frame.locator('.pv-atlas-dimensions'), chromatic.label).press('Enter');
  await expect(frame.locator('.pv-atlas-realm-heading')).toContainText('Playable');
  await expect(button(frame, 'Travel to ' + chromatic.label)).toBeEnabled();
  await expect(frame.locator('.pv-atlas-details')).toContainText('2 rebirths');

  await button(frame, 'Fullscreen map').click();
  await expect.poll(() => gameCanvas(frame).evaluate(element => Boolean(element.ownerDocument.fullscreenElement))).toBe(true);
  await button(frame, 'Exit map fullscreen').click();
  await expect.poll(() => gameCanvas(frame).evaluate(element => Boolean(element.ownerDocument.fullscreenElement))).toBe(false);
  expect(await gameCanvas(frame).evaluate(element => element.ownerDocument.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await button(frame, 'Close atlas').press('Enter');
  await expect(frame.getByRole('heading', { name: 'Dimension Atlas', exact: true })).toHaveCount(0);
});

test('all four new Overworld areas render and support real portal travel', async ({ page }) => {
  test.setTimeout(100_000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('response', response => {
    if (new URL(response.url()).pathname.includes('/assets/petverse/') && response.status() >= 400) {
      errors.push(response.status() + ' ' + response.url());
    }
  });
  const frame = await openGame(page, experiencedSave());
  for (const area of OVERWORLD_BIOMES) {
    await travel(frame, area);
    await expect(frame.locator('.pv-farming-hud')).toContainText(area.label);
    const pixels = await gameCanvas(frame).evaluate(canvas => canvas.width * canvas.height);
    expect(pixels).toBeGreaterThan(20_000);
    await walkAxis(page, frame, { axis: 'z', target: area.arrival.z - 1.7, key: 'KeyW' });
    expect(biomeAt(await position(frame))?.id).toBe(area.id);
  }
  await travel(frame, { id: 'meadow', label: 'Sunstep Meadow' });
  await expect(frame.locator('.pv-farming-hud')).toContainText('Sunstep Field');

  const canvas = gameCanvas(frame);
  const locked = () => canvas.evaluate(element => element.ownerDocument.pointerLockElement === element);
  await canvas.focus();
  await page.keyboard.press('Shift');
  await expect.poll(locked).toBe(true);
  await page.keyboard.press('m');
  await expect(frame.getByRole('heading', { name: 'Dimension Atlas', exact: true })).toBeVisible();
  await expect.poll(locked).toBe(false);
  await button(frame, 'Close atlas').press('Enter');
  await button(frame, 'Open Leaderboards').click();
  await button(frame, 'Fullscreen rankings').click();
  const fullscreenRankings = () => canvas.evaluate(element =>
    element.ownerDocument.fullscreenElement?.classList.contains('pv-panel') === true);
  await expect.poll(fullscreenRankings).toBe(true);
  await expect(frame.getByLabel('Ranking', { exact: true })).toBeVisible();
  await button(frame, 'Exit rankings fullscreen').click();
  await expect.poll(fullscreenRankings).toBe(false);
  expect(errors).toEqual([]);
});

test('a new permanent realm supports return gates, active crystal attacks, and paid regional hatches', async ({ page }) => {
  test.setTimeout(150_000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const chromatic = PERMANENT_BIOMES.find(area => area.id === 'chromatic-paradise');
  const egg = EGGS.find(item => item.id === chromatic.eggId);
  const progress = experiencedSave();
  progress.xp = 12 * 9 * 8;
  progress.rebirths = 3;
  progress.wallet.sunbeams = 30000;
  progress.upgrades.petDamage = 4;
  progress.farming.enabled = true;
  progress.inventory[0].variant = 'giant';
  const frame = await openGame(page, progress);
  const canvas = gameCanvas(frame);
  const portalToChromatic = async () => {
    await openAtlas(frame);
    await button(frame.locator('.pv-atlas-dimensions'), chromatic.label).press('Enter');
    await expect(frame.locator('.pv-atlas-details')).toContainText(egg.name);
    await button(frame, 'Travel to ' + chromatic.label).press('Enter');
    await expect(frame.locator('.pv-world-label')).toHaveText(chromatic.label);
  };

  await portalToChromatic();
  await walkAxis(page, frame, { axis: 'z', target: chromatic.entry.z - 1.6, key: 'KeyS' });
  await expect(frame.locator('.pv-interact')).toContainText('Return to Sunstep Meadow');
  await canvas.press('e');
  await expect(frame.locator('.pv-world-label')).toHaveText('Sunstep Meadow');
  await portalToChromatic();
  await button(frame, 'Reset camera').press('Enter');
  const research = SPECIAL_RESEARCH_SITES['research-chromatic'];
  await walkAxis(page, frame, { axis: 'z', target: research.z + 1.1, key: 'KeyW' });
  await walkAxis(page, frame, { axis: 'x', target: research.x - 1, key: 'KeyD' });
  await expect(frame.locator('.pv-interact')).toContainText(research.label);
  await canvas.press('e');
  await expect(frame.getByRole('heading', { name: research.label, exact: true })).toBeVisible();
  await button(frame, 'Close menu').press('Enter');
  await walkAxis(page, frame, { axis: 'x', target: chromatic.x, key: 'KeyA' });

  await walkAxis(page, frame, { axis: 'z', target: chromatic.egg.z + 1.65, key: 'KeyW' });
  await walkAxis(page, frame, { axis: 'x', target: chromatic.egg.x - 1.50, key: 'KeyD' });
  expect(expeditionEggAt(await position(frame), chromatic.id)).toBe(true);
  await expect.poll(() => canvas.evaluate((_, prefix) => Array.from(window.__overworld9.damaged).some(id => id.startsWith(prefix)),
    chromatic.id + '-'), { timeout: 20_000 }).toBe(true);

  await canvas.press('e');
  const hatch = button(frame, 'Hatch ' + egg.name);
  await expect(hatch).toBeEnabled();
  const before = await save(frame);
  await hatch.press('Enter');
  await expect.poll(async () => (await save(frame)).stats.eggsHatched).toBe(before.stats.eggsHatched + 1);
  const record = (await save(frame)).hatchHistory.find(entry => entry.eggId === chromatic.eggId);
  expect(record.spent).toBe(egg.cost);
  expect(egg.pool.some(item => item.speciesId === record.pets[0].speciesId)).toBe(true);
  expect(errors).toEqual([]);
});

test('a paid Blossom hatch, landmark survey and remotely farmed crystals persist in solo play', async ({ page }) => {
  test.setTimeout(150_000);
  const frame = await openGame(page, experiencedSave());
  const egg = EGGS.find(egg => egg.id === blossom.eggId);
  await travel(frame, blossom);
  const hatch = button(frame, 'Hatch ' + egg.name);
  await openMoreMenu(frame, 'Hatch', true);
  await button(frame, 'Overworld eggs').press('Enter');
  await expect(frame.getByText('Hatch at the egg station in ' + blossom.label + '.', { exact: true })).toBeVisible();
  await expect(hatch).toHaveCount(0);
  await button(frame, 'Close menu').press('Enter');
  await button(frame, 'Reset camera').press('Enter');
  await walkAxis(page, frame, { axis: 'z', target: blossom.egg.z + 1.65, key: 'KeyW' });
  await walkAxis(page, frame, { axis: 'x', target: blossom.egg.x - 1.5, key: 'KeyD' });
  expect(expeditionEggAt(await position(frame), blossom.id)).toBe(true);
  await gameCanvas(frame).press('e');
  await expect(hatch).toBeEnabled();
  const before = await save(frame);
  await hatch.press('Enter');
  await expect.poll(async () => (await save(frame)).stats.eggsHatched).toBe(before.stats.eggsHatched + 1);
  const hatched = await save(frame);
  const record = hatched.hatchHistory.find(entry => entry.eggId === egg.id);
  expect(record.spent).toBe(egg.cost);
  expect(hatched.wallet.sunbeams).toBe(before.wallet.sunbeams - egg.cost);
  expect(egg.pool.some(entry => entry.speciesId === record.pets[0].speciesId)).toBe(true);

  await button(frame, 'Close menu').press('Enter');
  const survey = blossom.survey;
  await walkAxis(page, frame, { axis: 'x', target: survey.x + 1.5, key: 'KeyA' });
  await walkAxis(page, frame, { axis: 'z', target: survey.z + 1.15, key: 'KeyW' });
  await expect(frame.locator('.pv-interact')).toContainText(survey.label);
  await gameCanvas(frame).press('e');
  await expect.poll(async () => (await save(frame)).wallet.crystals).toBe(hatched.wallet.crystals + survey.crystals);
  await expect(frame.locator('.pv-interact')).not.toContainText(survey.label);
  await gameCanvas(frame).press('e');
  expect((await save(frame)).wallet.crystals).toBe(hatched.wallet.crystals + survey.crystals);
  await openAtlas(frame);
  await expect(frame.locator('.pv-atlas-details')).toContainText('Survey recorded');
  await button(frame, 'Close atlas').press('Enter');

  await openMoreMenu(frame, 'Farming', true);
  await button(frame, 'Assign Pets Here').press('Enter');
  await expect.poll(async () => (await save(frame)).farming.area).toBe(blossom.id);
  await button(frame, 'Close menu').press('Enter');
  await travel(frame, { id: 'meadow', label: 'Sunstep Meadow' });
  const departed = await save(frame);
  await expect.poll(() => gameCanvas(frame).evaluate((_, id) => {
    const observed = window.__overworld9;
    const belongsHere = key => key.startsWith(id + '-');
    return [...observed.damaged].some(belongsHere) && [...observed.broken].some(belongsHere);
  }, blossom.id), { timeout: 38_000 }).toBe(true);
  await expect.poll(async () => (await save(frame)).stats.goldEarned, { timeout: 18_000 })
    .toBeGreaterThan(departed.stats.goldEarned);
  await page.reload();
  await expect(gameCanvas(frame)).toBeVisible({ timeout: 25_000 });
  const restored = await save(frame);
  expect(restored.farming.area).toBe(blossom.id);
  expect(restored.stats.crystalsDestroyed).toBeGreaterThan(hatched.stats.crystalsDestroyed);
  expect(restored.wallet.sunbeams).toBeGreaterThan(hatched.wallet.sunbeams);
  expect(restored.inventory.some(pet => pet.id === record.pets[0].id)).toBe(true);
  expect(restored.surveyed).toContain(survey.id);
});

test('players can travel to the Crystal Kingdom and start the Crystal Chronicle', async ({ page }) => {
  test.setTimeout(75_000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const region = ETERNAL_CRYSTAL_BIOME;
  const progress = experiencedSave();
  progress.xp = 12 * region.level * (region.level - 1);
  progress.rebirths = region.rebirths;
  const frame = await openGame(page, progress);
  const canvas = gameCanvas(frame);
  await openAtlas(frame);
  await button(frame.locator('.pv-atlas-dimensions'), region.label).press('Enter');
  const details = frame.locator('.pv-atlas-details');
  await expect(details).toContainText('Next stop · ' + CRYSTAL_CHRONICLE[0].label);
  await details.getByText('Explore all seven districts', { exact: true }).click();
  for (const district of CRYSTAL_DISTRICTS) await expect(details.getByText(district.label, { exact: true })).toBeVisible();
  await button(frame, 'Travel to ' + region.label).press('Enter');
  await expect(frame.locator('.pv-world-label')).toHaveText(region.label);
  await button(frame, 'Reset camera').press('Enter');
  // Release inside the rendering frame when reaching each waypoint, so a slow
  // software renderer cannot extend key holds between Playwright calls.
  const walk = async (axis, target) => {
    await canvas.focus();
    await expect(canvas).toBeFocused();
    const reached = await canvas.evaluate((element, { axis, target }) => new Promise(resolve => {
      const pose = () => window.__overworld9.pose();
      const direction = Math.sign(target - pose()[axis]);
      const keys = axis === 'x' ? ['KeyA', 'KeyD'] : ['KeyW', 'KeyS'];
      const code = keys[+(direction > 0)];
      const start = performance.now();
      element.dispatchEvent(new KeyboardEvent('keydown', { code, bubbles: true }));
      const step = () => {
        const current = pose();
        if (direction * (target - current[axis]) > .16 && performance.now() - start < 25_000) {
          requestAnimationFrame(step);
          return;
        }
        element.dispatchEvent(new KeyboardEvent('keyup', { code, bubbles: true }));
        resolve(current);
      };
      requestAnimationFrame(step);
    }), { axis, target });
    expect(Math.abs(reached[axis] - target), JSON.stringify(reached)).toBeLessThan(.36);
  };
  const record = async (chapter) => {
    await expect(frame.locator('.pv-interact')).toContainText(chapter.label);
    await canvas.press('e');
    const dialog = frame.getByRole('dialog').filter({ hasText: chapter.story });
    await expect(dialog).toBeVisible();
    await button(dialog, 'Continue').press('Enter');
    await expect(dialog).toHaveCount(0);
    await expect.poll(async () => (await save(frame)).surveyed).toContain(chapter.id);
  };
  await walk('z', region.z + 18.05);
  await walk('x', region.x + 1.8);
  await record(CRYSTAL_CHRONICLE[0]);

  await openAtlas(frame);
  await expect(details).toContainText('Next stop · ' + CRYSTAL_CHRONICLE[1].label);
  await details.getByText('Read recorded chapters', { exact: true }).click();
  await expect(details.getByText(CRYSTAL_CHRONICLE[0].story, { exact: true })).toBeVisible();
  expect(errors).toEqual([]);
});
