import { expect, test } from '@playwright/test';
import { dockButton } from './petverse-menu.js';
import { createProgress, petCombatStats } from '../../assets/petverse/model.js';
import { preferencesKey, soloKey } from '../../assets/petverse/preferences.js';

const route = '/#play/petverse-online?start=1&view=embedded';
const open = (scope, label) => scope.getByRole('button', { name: label, exact: true });

test.use({ launchOptions: {
  executablePath: process.env.ARCADE_CHROMIUM || undefined,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
} });

async function play(page, reducedMotion) {
  const progress = createProgress();
  progress.farming.enabled = false;
  progress.upgrades.petDamage = 2;
  progress.variantDiscoveries.push('twigpup:titanium');
  await page.route('https://**/*', request => request.abort());
  await page.addInitScript(({ progress, soloKey, preferencesKey, reducedMotion }) => {
    if (!location.pathname.endsWith('/petverse/index.html')) return;
    localStorage.setItem(soloKey, JSON.stringify(progress));
    localStorage.setItem(preferencesKey, JSON.stringify({ graphics: { quality: 'low', reducedMotion, particles: 'off' } }));
  }, { progress, soloKey, preferencesKey, reducedMotion });
  await page.goto(route);
  const game = page.frameLocator('iframe[title="Petverse Online"]');
  await expect(game.locator('.pv-world canvas')).toBeVisible({ timeout: 23_000 });
  await open(game, 'Play Solo').click();
  await dockButton(game, 'Pets').click();
  return { game, progress };
}

test('the owned companion uses real 3D camera controls and keeps the inventory and save intact', async ({ page }) => {
  const { game, progress } = await play(page, true);
  const getSaved = () => game.locator('.pv-world').evaluate((_, key) => localStorage.getItem(key), soloKey);
  const before = await getSaved();
  const inspect = open(game, 'Inspect Twigpup');
  await inspect.click();
  const studio = game.getByRole('dialog', { name: 'Twigpup' });
  const canvas = studio.locator('canvas');
  await expect(open(studio, 'Front')).toBeEnabled();
  const stats = petCombatStats(progress.inventory[0], progress);
  await expect(studio.locator('.pv-studio-stats')).toContainText(stats.damage + ' / hit');
  await expect(studio.locator('.pv-studio-stats')).toContainText(stats.attackRange + ' m');
  await expect(studio.locator('.pv-studio-stats')).toContainText('1×');
  await open(studio, 'Front').click();
  const front = await canvas.screenshot();
  await open(studio, 'Side').click();
  const side = await canvas.screenshot();
  expect(side.equals(front)).toBe(false);
  await open(studio, 'Rear').click();
  const rear = await canvas.screenshot();
  expect(rear.equals(side)).toBe(false);
  await open(studio, 'Zoom in').click();
  const zoomed = await canvas.screenshot();
  expect(zoomed.equals(rear)).toBe(false);
  await canvas.press('ArrowLeft');
  expect((await canvas.screenshot()).equals(zoomed)).toBe(false);
  await canvas.press('Escape');
  await expect(studio).toHaveCount(0);
  await expect(inspect).toBeFocused();
  expect(await getSaved()).toBe(before);
});

test('the mobile collection replays the strike, reveals only discovered appearances and remembers its filter', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 780 });
  const { game } = await play(page, false);
  await dockButton(game, 'Collection').click();
  const search = game.getByRole('searchbox', { name: 'Search pets' });
  await search.fill('Embercoil');
  await expect(open(game, 'Inspect Embercoil')).toHaveCount(0);
  await search.fill('Twigpup');
  await open(game, 'Inspect Twigpup').click();
  const studio = game.getByRole('dialog', { name: 'Twigpup' });
  const face = studio.getByLabel('Discovered appearance');
  await expect(face.locator('option')).toHaveText(['Normal', 'Titanium']);
  await face.selectOption('titanium');
  const details = studio.locator('.pv-studio-stats');
  await expect(details).toContainText('Titanium');
  await expect(details).toContainText('3×');
  const canvas = studio.locator('canvas');
  await open(studio, 'Movement').click();
  await expect(open(studio, 'Movement')).toHaveAttribute('aria-pressed', 'true');
  await open(studio, 'Crystal strike').click();
  await expect(open(studio, 'Crystal strike')).toHaveAttribute('aria-pressed', 'true');
  const first = await canvas.screenshot();
  await expect.poll(async () => (await canvas.screenshot()).equals(first)).toBe(false);
  const fits = await studio.evaluate(dialog => dialog.scrollWidth <= dialog.clientWidth);
  expect(fits).toBe(true);
  await open(studio, 'Close creature inspection').click({ timeout: 6_000 });
  await expect(search).toHaveValue('Twigpup');
});
