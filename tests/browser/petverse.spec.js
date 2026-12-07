import { expect, test } from '@playwright/test';
import { openMoreMenu } from './petverse-menu.js';
import { createProgress } from '../../assets/petverse/model.js';

const gameRoute = '/#play/petverse-online?start=1&view=embedded';
const gameFrame = page => page.frameLocator('iframe[title="Petverse Online"]');
const canvas = frame => frame.locator('canvas[aria-label="Petverse 3D Meadow"]');

test.use({ launchOptions: {
  executablePath: process.env.ARCADE_CHROMIUM || undefined,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
} });

test.beforeEach(async ({ page }) => {
  await page.route('https://**/*', route => route.abort());
});

test('Petverse launches through the arcade, moves in 3D, gathers, hatches and restores the pet journal', async ({ page }) => {
  const save = createProgress();
  save.farming.enabled = false;
  await page.addInitScript(seed => {
    const key = 'ffun-petverse-solo-v1';
    if (location.pathname.endsWith('/petverse/index.html') && !localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(seed));
  }, save);
  await page.goto(gameRoute);
  const frame = gameFrame(page);
  await expect(frame.getByRole('heading', { name: 'Petverse Online' })).toBeVisible();
  await expect(frame.locator('.pv-world-message')).toBeHidden({ timeout: 15_000 });
  await expect(canvas(frame)).toBeVisible();
  const interact = frame.locator('.pv-interact');
  await expect(interact).toBeDisabled();
  await canvas(frame).focus();
  await page.keyboard.down('KeyW');
  await page.keyboard.down('KeyA');
  try {
    await expect(interact).toHaveText('Gather Pathbloom', { timeout: 6000 });
  } finally {
    await page.keyboard.up('KeyW');
    await page.keyboard.up('KeyA');
  }
  await interact.click();
  await expect(frame.locator('.pv-banner')).toHaveText(/Collected \d+ Gold/);
  const earned = frame.locator('[data-currency="sunbeams"] strong');
  const beforeHatch = Number(await earned.textContent());
  expect(beforeHatch).toBeGreaterThan(40);
  await frame.getByRole('button', { name: 'Hatch Sunmeadow Egg', exact: true }).click();
  await expect(earned).toHaveText(String(beforeHatch - 18));
  await frame.getByRole('button', { name: 'Pets', exact: true }).click();
  await expect(frame.getByRole('heading', { name: 'Pet journal' })).toBeVisible();
  await expect(frame.locator('.pv-pet-card')).toHaveCount(2);
  await frame.getByRole('button', { name: 'Favorite Twigpup', exact: true }).first().click();
  await expect(frame.getByRole('button', { name: 'Favorite Twigpup', exact: true }).first()).toHaveAttribute('aria-pressed', 'true');
  await page.reload();
  await frame.getByRole('button', { name: 'Pets', exact: true }).click();
  await expect(frame.locator('.pv-pet-card')).toHaveCount(2);
  await expect(frame.getByRole('button', { name: 'Favorite Twigpup', exact: true }).first()).toHaveAttribute('aria-pressed', 'true');
  await expect(earned).toHaveText(String(beforeHatch - 18));
  await page.goto('/#browse?address=arcade%3Apetverse-online');
  await expect(page.locator('.proxy-frame[title="Petverse Online"]')).toBeVisible();
  await expect(frame.locator('.pv-world-message')).toBeHidden({ timeout: 15_000 });
  await expect(canvas(frame)).toBeVisible();
  expect(page.context().pages()).toHaveLength(1);
});

test('Stop When Shiny is independent of notification preferences and auto-hatch never resumes on reload', async ({ page }) => {
  test.setTimeout(85_000);
  const save = createProgress();
  save.xp = 74;
  save.wallet.sunbeams = 180;
  save.upgradeStones.mythical = 1;
  save.farming.enabled = false;
  await page.addInitScript(seed => {
    if (!location.pathname.endsWith('/petverse/index.html')) return;
    Math.random = () => .94;
    const preferences = 'ffun-petverse-preferences-v1';
    if (!localStorage.getItem(preferences)) localStorage.setItem(preferences, JSON.stringify({ reveal: { animations: false },
      graphics: { quality: 'low', particles: 'off', shadows: false, resolution: .18 } }));
    if (!localStorage.getItem('ffun-petverse-solo-v1')) localStorage.setItem('ffun-petverse-solo-v1', JSON.stringify(seed));
  }, save);
  await page.goto(gameRoute);
  const frame = gameFrame(page);
  await frame.getByRole('button', { name: 'Upgrades', exact: true }).click();
  await frame.getByRole('button', { name: 'Buy Auto Hatch', exact: true }).click();
  await expect(frame.locator('[data-currency="sunbeams"] strong')).toHaveText('180');
  await expect.poll(() => canvas(frame).evaluate(element =>
    JSON.parse(element.ownerDocument.defaultView.localStorage.getItem('ffun-petverse-solo-v1')).upgradeStones.mythical)).toBe(0);
  await openMoreMenu(frame, 'Settings');
  await frame.getByRole('button', { name: 'Stop rules', exact: true }).click();
  await frame.getByRole('checkbox', { name: /Stop When Shiny/ }).uncheck();
  await frame.getByRole('button', { name: 'Notifications', exact: true }).click();
  await frame.getByRole('checkbox', { name: 'Shiny notifications' }).uncheck();
  await openMoreMenu(frame, 'Hatch');
  await frame.getByRole('button', { name: 'Auto hatch Sunmeadow Egg', exact: true }).click();
  const session = frame.locator('.pv-auto-status');
  await expect.poll(() => canvas(frame).evaluate(element =>
    JSON.parse(element.ownerDocument.defaultView.localStorage.getItem('ffun-petverse-solo-v1')).stats.eggsHatched),
  { timeout: 12_000 }).toBeGreaterThanOrEqual(2);
  await frame.getByRole('button', { name: 'Pause auto hatch' }).press('Enter');
  await expect(session).toContainText('Paused');
  await frame.getByRole('button', { name: 'Edit stop rules' }).click();
  await frame.getByRole('checkbox', { name: /Stop When Shiny/ }).check();
  await frame.getByRole('button', { name: 'Resume auto hatch' }).click();
  await openMoreMenu(frame, 'Hatch');
  await expect(session).toContainText('Stopped · Shiny hatched', { timeout: 12_000 });
  const balance = await frame.locator('[data-currency="sunbeams"] strong').textContent();
  await page.reload();
  await expect(frame.getByRole('heading', { name: 'Egg nursery' })).toBeVisible();
  await expect(session).toHaveCount(0);
  await expect(frame.locator('[data-currency="sunbeams"] strong')).toHaveText(balance);
});

test('Petverse graphics and audio preferences persist, and the 3D player fits a narrow screen', async ({ page }) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 390, height: 840 });
  await page.goto(gameRoute);
  await page.locator('iframe[title="Petverse Online"]').scrollIntoViewIfNeeded();
  const frame = gameFrame(page);
  const creator = frame.getByRole('dialog', { name: 'Create your explorer' });
  await creator.getByRole('button', { name: 'Use default & play', exact: true }).click({ timeout: 20_000 });
  await expect(canvas(frame)).toHaveAttribute('data-render-quality', 'medium', { timeout: 15_000 });
  const initialPixels = Number(await canvas(frame).getAttribute('width'));
  await openMoreMenu(frame, 'Settings');
  await frame.getByRole('button', { name: 'Graphics', exact: true }).click();
  await frame.getByLabel('Graphics quality').selectOption('low');
  await expect(canvas(frame)).toHaveAttribute('data-render-quality', 'low');
  expect(Number(await canvas(frame).getAttribute('width'))).toBeLessThan(initialPixels);
  await frame.getByRole('button', { name: 'Audio', exact: true }).click();
  await frame.getByRole('checkbox', { name: 'Music', exact: true }).uncheck();
  await page.reload();
  await page.locator('iframe[title="Petverse Online"]').scrollIntoViewIfNeeded();
  await expect(canvas(frame)).toHaveAttribute('data-render-quality', 'low', { timeout: 25_000 });
  await openMoreMenu(frame, 'Settings');
  await frame.getByRole('button', { name: 'Audio', exact: true }).click();
  await expect(frame.getByRole('checkbox', { name: 'Music', exact: true })).not.toBeChecked();
  expect(await canvas(frame).evaluate(element => element.ownerDocument.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});
