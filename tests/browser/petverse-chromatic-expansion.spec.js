import { test, expect } from '@playwright/test';
import { createProgress } from '../../assets/petverse/model.js';
import { soloKey, preferencesKey } from '../../assets/petverse/preferences.js';

test.use({ launchOptions: { executablePath: process.env.ARCADE_CHROMIUM || undefined,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] } });

const gamePath = '/assets/petverse/index.html';
const menu = (page, id) => page.locator(`.pv-nav [data-dock="${id}"]`);
const button = (page, name) => page.getByRole('button', { name, exact:true });

async function openGame(page, legacy = false) {
  const save = createProgress();
  save.wallet.sunbeams = 258;
  save.farming.enabled = false;
  if (legacy) {
    delete save.formSchema;
    save.inventory[0].variant = 'titanium';
    save.inventory[0].obtainedAt = Date.UTC(2026, 9, 4);
    save.variantDiscoveries.push(`${save.inventory[0].speciesId}:titanium`);
  }
  await page.addInitScript(({ save, soloKey, preferencesKey }) => {
    if (!location.pathname.endsWith('/petverse/index.html')) return;
    if (!localStorage.getItem(soloKey)) localStorage.setItem(soloKey, JSON.stringify(save));
    if (!localStorage.getItem(preferencesKey)) localStorage.setItem(preferencesKey, JSON.stringify({
      graphics: { quality:'low', resolution: 0, particles:'off', reducedMotion: true },
      audio: { enableMusic:false, enableAmbient:false }
    }));
  }, { save, soloKey, preferencesKey });
  await page.goto(gamePath + (legacy ? '#chromatic-index' : ''));
  await expect(page.locator('.pv-world canvas')).toBeVisible({ timeout: 30_000 });
  return save;
}

test('legacy Titanium migrates through the actual game and the dock closes and reopens cleanly', async ({ page }) => {
  test.setTimeout(65_000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const seed = await openGame(page, true);
  await expect(page.locator('.pv-nav button')).toHaveText(['Pets', 'Collection', 'Upgrades', 'Quests', 'Map', 'More']);
  await expect(page.getByRole('heading', { name:'Chromatic Index', exact:true })).toBeVisible();
  const formIndex = page.locator('.pv-panel').locator('section').filter({ has: page.getByRole('progressbar', { name:'Chromatic Index completion' }) });
  await formIndex.getByRole('combobox', { name:'Show' }).selectOption('known');
  await expect(formIndex.locator('.pv-appearance-grid [data-registered="true"]')).toHaveCount(1);
  await expect(formIndex.locator('.pv-appearance-grid')).toContainText('2026');
  await expect(formIndex.locator('.pv-appearance-grid [data-variant="chromatic"]')).toHaveCount(1);
  await expect(page.locator('[data-currency="sunbeams"] strong')).toHaveText(String(seed.wallet.sunbeams));
  await formIndex.getByRole('searchbox', { name:'Search species' }).focus();
  await page.keyboard.press('Escape');
  await expect(page.locator('.pv-panel')).toBeHidden();
  await menu(page, 'more').click();
  await page.locator('.pv-more-grid').getByRole('button', { name:'Settings', exact:true }).click();
  await button(page, 'Save Management').click();
  await expect(button(page, 'Export pre-Chromatic backup for Adventure 1')).toBeVisible();
  await button(page, 'Back to More').click();
  await expect(page.locator('.pv-more-grid')).toBeVisible();
  await button(page, 'Close menu').click();
  await expect(page.locator('.pv-panel')).toBeHidden();
  await menu(page, 'collection').click();
  await expect(menu(page, 'collection')).toHaveAttribute('aria-pressed', 'true');
  await menu(page, 'collection').click();
  await expect(page.locator('.pv-panel')).toBeHidden();
  expect(errors).toEqual([]);
});

test('touch movement keeps the small-screen dock clear and releases on touch end', async ({ browser }) => {
  test.setTimeout(55_000);
  const context = await browser.newContext({ hasTouch: true, isMobile: true, viewport: { width:390, height:844 } });
  try {
    const page = await context.newPage();
    await page.route('**/petverse/world.js?*', async route => {
      const response = await route.fetch();
      const code = (await response.text()).replace('export function mountWorld(', 'function mountFixtureWorld(');
      await route.fulfill({ response, body: code + `
        export function mountWorld(...args) {
          const world = mountFixtureWorld(...args);
          window.fixturePosition = world.getPosition;
          return world;
        }` });
    });
    await openGame(page);
    await button(page, 'Close menu').tap();
    const stick = page.locator('.pv-touch-stick');
    await expect(stick).toBeVisible();
    const [box, dock] = await Promise.all([stick.boundingBox(), page.locator('.pv-nav').boundingBox()]);
    expect(box.y + box.height).toBeLessThan(dock.y);
    expect(dock.x + dock.width).toBeLessThanOrEqual(390);
    const session = await context.newCDPSession(page);
    const [x, y] = [box.x + box.width * .5, box.y + box.height * .16];
    const start = await page.evaluate(() => window.fixturePosition());
    await session.send('Input.dispatchTouchEvent', { type:'touchStart', touchPoints:[{x, y}] });
    await expect.poll(async () => {
      const now = await page.evaluate(() => window.fixturePosition());
      return Math.hypot(now.x - start.x, now.z - start.z);
    }).toBeGreaterThan(.35);
    await session.send('Input.dispatchTouchEvent', { type:'touchEnd', touchPoints:[] });
    await expect.poll(() => stick.evaluate(node => node.style.getPropertyValue('--pv-stick-y'))).toBe('');
    await expect(page.locator('.pv-panel')).toBeHidden();
  } finally {
    await context.close();
  }
});
