import { expect, test } from '@playwright/test';
import { createProgress } from '../../assets/petverse/model.js';
import { preferencesKey, soloKey } from '../../assets/petverse/preferences.js';

const dedicatedPage = /\/assets\/petverse\/index\.html(?:\?[^#]*)?$/;
const embeddedRoute = '/#play/petverse-online?view=embedded&start=1';
const gameFrame = page => page.frameLocator('iframe[title="Petverse Online"]');
const gold = scope => scope.locator('[data-currency="sunbeams"] strong');
const world = scope => scope.getByLabel('Petverse 3D Meadow', { exact: true });
const stage = page => page.getByRole('region', { name: 'Petverse Online player' });

test.describe.configure({ timeout: 60_000 });
test.use({ launchOptions: {
  executablePath: process.env.ARCADE_CHROMIUM || undefined,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
} });

test.beforeEach(async ({ page }) => {
  await page.route('https://**/*', route => route.abort());
});

async function seedAdventure(page, embeddedOnly = false) {
  const progress = createProgress();
  progress.wallet.sunbeams = 537;
  progress.farming.enabled = false;
  await page.addInitScript(({ preferencesKey, soloKey, progress, embeddedOnly }) => {
    if (!location.pathname.endsWith('/petverse/index.html') || (embeddedOnly && window.parent === window)) return;
    if (localStorage.getItem(soloKey)) return;
    localStorage.setItem(soloKey, JSON.stringify(progress));
    localStorage.setItem(preferencesKey, JSON.stringify({
      guide: { mode: 'free' },
      graphics: { quality: 'low', shadows: false, particles: 'off', reducedMotion: true }
    }));
  }, { preferencesKey, soloKey, progress, embeddedOnly });
}

test('the Arcade shortcut opens the expanded in-page player with working fullscreen and Back', async ({ page }) => {
  await seedAdventure(page);
  await page.goto('/#home');
  await page.getByRole('link', { name: 'Petverse Online', exact: true }).click();
  await expect(page).toHaveURL(/#play\/petverse-online$/);
  const frame = gameFrame(page);
  await expect(world(frame)).toBeVisible({ timeout: 30_000 });
  await expect(page.getByRole('navigation', { name: 'Arcade navigation' })).toBeHidden();
  await expect(page.getByRole('navigation', { name: 'Player location' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Arcade, back to browsing' })).toHaveAttribute('href', '#home');
  const player = await stage(page).boundingBox();
  expect(player).toMatchObject({ x: 0, width: 1440 });
  expect(player.height).toBeGreaterThan(820);
  expect(player.y + player.height).toBeCloseTo(900, 0);

  const timeOrigin = await frame.locator('#petverse').evaluate(() => performance.timeOrigin);
  await page.getByRole('button', { name: 'Collapse Petverse player' }).click();
  await expect(page.getByRole('navigation', { name: 'Arcade navigation' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Expand Petverse player' })).toBeFocused();
  await page.getByRole('button', { name: 'Expand Petverse player' }).click();
  await expect(page.getByRole('navigation', { name: 'Arcade navigation' })).toBeHidden();
  await expect(page.getByRole('button', { name: 'Collapse Petverse player' })).toBeFocused();
  expect(await frame.locator('#petverse').evaluate(() => performance.timeOrigin)).toBe(timeOrigin);

  const options = page.locator('.petverse-stage-options summary');
  await options.click();
  await expect(page.getByRole('button', { name: 'Restart', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Restart', exact: true }).press('Escape');
  await expect(options).toBeFocused();
  await expect(page.getByRole('button', { name: 'Restart', exact: true })).toBeHidden();

  await page.getByRole('button', { name: 'Fullscreen', exact: true }).click();
  await expect(page.locator('.player-stage:fullscreen')).toHaveCount(1);
  await page.getByRole('button', { name: 'Exit fullscreen', exact: true }).click();
  await expect(page.locator('.player-stage:fullscreen')).toHaveCount(0);

  await page.goBack();
  await expect(page).toHaveURL(/#home$/);
  await expect(page.getByRole('navigation', { name: 'Arcade navigation' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Petverse Online', exact: true })).toBeVisible();
});

test('the explicit embedded player and dedicated page share the same adventure save', async ({ page }) => {
  await seedAdventure(page, true);
  await page.goto(embeddedRoute);
  const frame = gameFrame(page);
  await expect(page.getByRole('navigation', { name: 'Arcade navigation' })).toBeVisible();
  await expect(world(frame)).toBeVisible({ timeout: 30_000 });
  await expect(gold(frame)).toHaveText('537');
  await expect(frame.getByRole('link', { name: 'Back to arcade games' })).toHaveCount(0);
  const embeddedSave = await frame.locator('#petverse').evaluate((_, key) => localStorage.getItem(key), soloKey);
  await page.getByRole('link', { name: 'Open standalone' }).click();
  await expect(page).toHaveURL(dedicatedPage);
  await expect(gold(page)).toHaveText('537');
  expect(await page.evaluate(key => localStorage.getItem(key), soloKey)).toBe(embeddedSave);
  await page.getByRole('link', { name: 'Back to arcade games' }).click();
  await expect(page).toHaveURL(/#games$/);
  await expect(page.getByRole('heading', { name: 'All Games', exact: true })).toBeVisible();
});

test('Proxy Gemini still opens Petverse in its viewer when explicitly requested', async ({ page }) => {
  await seedAdventure(page, true);
  await page.goto('/#browse?address=arcade%3Apetverse-online');
  await expect(page.locator('.proxy-frame[title="Petverse Online"]')).toBeVisible();
  await expect(world(gameFrame(page))).toBeVisible({ timeout: 30_000 });
  await expect(page).toHaveURL(/#browse\?address=arcade%3Apetverse-online$/);
  expect(page.context().pages()).toHaveLength(1);
});

test('the in-page player offers retry, a standalone fallback, and a shareable arcade link', async ({ page }) => {
  await page.route('**/assets/petverse/index.html?*', route => route.abort());
  await page.addInitScript(() => {
    navigator.clipboard.writeText = () => Promise.reject(new Error('Clipboard unavailable'));
  });
  await page.goto('/#play/petverse-online');
  await expect(stage(page).getByRole('button', { name: 'Retry game' })).toBeVisible({ timeout: 15_000 });
  await expect(stage(page).getByRole('link', { name: 'Open Petverse standalone' })).toHaveAttribute('href', dedicatedPage);
  await page.locator('.petverse-stage-options summary').click();
  await page.getByRole('button', { name: 'Copy play link' }).click();
  await expect(page.getByRole('textbox', { name: 'Shareable play link' })).toHaveValue(/#play\/petverse-online\?start=1$/);
});

test.describe('on a narrow phone', () => {
  test.use({ viewport: { width: 360, height: 780 }, isMobile: true, hasTouch: true });

  test('an existing auto-start share link fills the mobile arcade viewport', async ({ page }) => {
    await seedAdventure(page);
    await page.goto('/#play/petverse-online?start=1');
    await expect(page).toHaveURL(/#play\/petverse-online\?start=1$/);
    await expect(world(gameFrame(page))).toBeVisible({ timeout: 30_000 });
    const player = await stage(page).boundingBox();
    expect(player).toMatchObject({ x: 0, width: 360 });
    expect(player.height).toBeGreaterThan(665);
    expect(player.y + player.height).toBeCloseTo(780, 0);
    const arcade = page.getByRole('link', { name: 'Arcade, back to browsing' });
    await expect(arcade).toBeInViewport();
    await expect(page.getByRole('button', { name: 'Fullscreen', exact: true })).toBeInViewport();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360);
    await arcade.tap();
    await expect(page).toHaveURL(/#home$/);
    await expect(page.getByRole('button', { name: 'Open navigation' })).toBeVisible();
  });
});
