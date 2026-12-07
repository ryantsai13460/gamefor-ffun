import { expect, test } from '@playwright/test';
import { createProgress, PETS } from '../../assets/petverse/model.js';
import { preferencesKey, soloKey } from '../../assets/petverse/preferences.js';

const pagePath = '/assets/petverse/index.html#giant-index';
const search = page => page.getByRole('searchbox', { name: 'Search Giant Index' });
const preview = (page, name) => page.getByRole('button', { name: 'Preview Giant ' + name, exact: true });
const speciesCount = PETS.length.toLocaleString('en');

test.use({
  viewport: { width: 1440, height: 900 },
  launchOptions: {
    executablePath: process.env.ARCADE_CHROMIUM || undefined,
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
  }
});

test('all species are listed, and previewing or awakening one has the correct effect on a save', async ({ page }) => {
  test.setTimeout(90_000);
  const progress = createProgress();
  progress.xp = 420;
  progress.rebirths = 1;
  progress.wallet.sunbeams = 1000;
  progress.wallet.crystals = 15;
  progress.farming.enabled = false;
  progress.inventory[0].nickname = 'Juniper';
  progress.variantDiscoveries.push('twigpup:titanium');
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.route('https://**/*', route => route.abort());
  await page.addInitScript(({ progress, soloKey, preferencesKey }) => {
    if (!localStorage.getItem(soloKey)) localStorage.setItem(soloKey, JSON.stringify(progress));
    if (!localStorage.getItem(preferencesKey)) localStorage.setItem(preferencesKey, JSON.stringify({
      graphics: { quality: 'low', reducedMotion: true, shadows: false, particles: 'off', resolution: .12 }
    }));
  }, { progress, soloKey, preferencesKey });
  await page.goto(pagePath);
  await expect(page.getByRole('heading', { name: 'Giant Index', exact: true })).toBeVisible();
  await expect(page.getByText(`0 of ${speciesCount} Giant species registered`, { exact: false })).toBeVisible();
  const listed = await page.locator('.pv-giant-index').evaluate(index => {
    const next = [...index.querySelectorAll('button')].find(button => button.textContent === 'Next page');
    const keys = [];
    do {
      keys.push(...[...index.querySelectorAll('.pv-giant-card')].map(card => card.dataset.focusKey));
      if (next.disabled) break;
      next.click();
    } while (true);
    return keys;
  });
  expect(listed.sort()).toEqual(PETS.map(pet => 'giant-' + pet.id).sort());
  await page.getByLabel('Giant Index filter', { exact: true }).selectOption('exclusive');
  await expect(page.locator('.pv-giant-card')).toHaveCount(6);
  await page.getByLabel('Giant Index filter', { exact: true }).selectOption('all');
  await search(page).fill('Twigpup');
  await preview(page, 'Twigpup').click();
  let studio = page.getByRole('dialog', { name: 'Twigpup', exact: true });
  await expect(studio.getByText('Preview · This form is still unregistered')).toBeVisible();
  await expect(studio.getByRole('button', { name: 'Side', exact: true })).toBeEnabled({ timeout: 30_000 });
  await expect(studio.getByText('3.8×')).toBeVisible();
  const viewport = await studio.locator('canvas').boundingBox();
  expect(viewport.width).toBeGreaterThan(670);
  expect(viewport.height).toBeGreaterThan(400);
  const readSave = () => page.evaluate(key => JSON.parse(localStorage.getItem(key)), soloKey);
  expect((await readSave()).variantDiscoveries).toEqual(progress.variantDiscoveries);
  await studio.getByRole('button', { name: 'Giant awakening', exact: true }).click();
  const confirm = page.getByRole('dialog', { name: 'Awaken Juniper' });
  await expect(confirm.getByText('Cost · 800 Gold and 12 Crystals')).toBeVisible();
  await confirm.getByRole('button', { name: 'Cancel', exact: true }).click();
  expect((await readSave()).inventory[0].variant).toBe('normal');
  await studio.getByRole('button', { name: 'Giant awakening', exact: true }).click();
  await confirm.getByRole('button', { name: 'Confirm awakening', exact: true }).click();
  await expect.poll(async () => (await readSave()).inventory[0].variant).toBe('giant');
  expect((await readSave()).wallet).toEqual({ sunbeams: 200, crystals: 3, ascension: 0 });
  await expect(page.getByText(`1 of ${speciesCount} Giant species registered`, { exact: false })).toBeVisible();
  await page.reload();
  await search(page).fill('Twigpup');
  await preview(page, 'Twigpup').click();
  studio = page.getByRole('dialog', { name: 'Juniper', exact: true });
  await expect(studio.getByText('Registered in your Giant Index')).toBeVisible();
  expect(errors).toEqual([]);
});

test('the Giant Index and large 3D viewer fit a phone from a fresh save', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 795 });
  await page.goto(pagePath);
  await search(page).fill('Horizon Kite');
  await expect(page.locator('.pv-giant-card')).toHaveCount(1);
  await preview(page, 'Horizon Kite').click();
  const studio = page.getByRole('dialog', { name: 'Horizon Kite', exact: true });
  await expect(studio.getByRole('button', { name: 'Side', exact: true })).toBeEnabled({ timeout: 25_000 });
  const dialog = await studio.boundingBox();
  const stage = await studio.locator('canvas').boundingBox();
  expect(dialog.x).toBeGreaterThanOrEqual(0);
  expect(dialog.x + dialog.width).toBeLessThanOrEqual(391);
  expect(stage.width).toBeGreaterThan(290);
  expect(stage.height).toBeGreaterThan(265);
});
