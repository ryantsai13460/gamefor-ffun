import { expect, test } from '@playwright/test';
import { createProgress } from '../../assets/petverse/model.js';
import { preferencesKey, soloKey } from '../../assets/petverse/preferences.js';

test.use({ launchOptions: {
  executablePath: process.env.ARCADE_CHROMIUM || undefined,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
} });

test('Farming stays open while walking and its movement toggle and focused fields work', async ({ page }) => {
  test.setTimeout(75_000);
  const progress = createProgress();
  progress.farming.enabled = false;
  await page.addInitScript(({ progress, soloKey, preferencesKey }) => {
    if (!localStorage.getItem(soloKey)) localStorage.setItem(soloKey, JSON.stringify(progress));
    if (!localStorage.getItem(preferencesKey)) localStorage.setItem(preferencesKey, JSON.stringify({
      graphics: { quality: 'low', reducedMotion: true, shadows: false, particles: 'off', resolution: .12 }
    }));
  }, { progress, soloKey, preferencesKey });
  await page.route('**/petverse/world.js*', async route => {
    const response = await route.fetch();
    const source = (await response.text()).replace('export function mountWorld(', 'function mountObservedWorld(');
    await route.fulfill({ response, body: source + `
      export function mountWorld(...args) {
        const world = mountObservedWorld(...args);
        window.farmTestPosition = world.getPosition;
        return world;
      }` });
  });

  const button = name => page.getByRole('button', { name, exact: true });
  const canvas = page.locator('.pv-world canvas');
  const position = () => canvas.evaluate(() => window.farmTestPosition());
  const traveled = (first, last) => Math.hypot(first.x - last.x, first.z - last.z);
  await page.goto('/assets/petverse/index.html');
  await expect(canvas).toBeVisible({ timeout: 30_000 });
  await button('Farming').click();
  const menu = page.getByRole('heading', { name: 'Crystal farming', exact: true });
  const allow = page.getByRole('checkbox', { name: 'Move while Farming is open', exact: true });
  await expect(allow).toBeChecked();
  const original = await position();
  await page.keyboard.down('KeyW');
  try {
    await expect.poll(async () => traveled(original, await position())).toBeGreaterThan(.75);
  } finally {
    await page.keyboard.up('KeyW');
  }
  await expect(menu).toBeVisible();
  const select = page.getByRole('combobox', { name: 'Change farming area' });
  await select.focus();
  const atForm = await position();
  await page.keyboard.down('KeyA');
  await page.waitForFunction(() => document.activeElement.matches('select'));
  await page.keyboard.up('KeyA');
  expect(traveled(atForm, await position())).toBeLessThan(.55);
  await allow.uncheck();
  await canvas.focus();
  const blocked = await position();
  await page.keyboard.down('KeyD');
  await canvas.evaluate(() => new Promise(resolve => {
    const start = performance.now();
    const sample = () => performance.now() - start > 350 ? resolve() : requestAnimationFrame(sample);
    requestAnimationFrame(sample);
  }));
  await page.keyboard.up('KeyD');
  expect(traveled(blocked, await position())).toBeLessThan(.15);
  await page.reload();
  await button('Farming').click();
  await expect(allow).not.toBeChecked();
  await expect(menu).toBeVisible();
});
