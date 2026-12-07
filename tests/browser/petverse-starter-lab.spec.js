import { expect, test } from '@playwright/test';
import { createProgress } from '../../assets/petverse/model.js';
import { preferencesKey, soloKey } from '../../assets/petverse/preferences.js';

test.use({ launchOptions: { executablePath: process.env.ARCADE_CHROMIUM || undefined,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] } });

const action = (game, name) => game.getByRole('button', { name, exact: true });
const embedded = page => page.frameLocator('iframe[title="Petverse Online"]');
const launch = '/#play/petverse-online?start=1&view=embedded';

test('new solo explorers can visit the 3D lab, inspect and befriend exactly one starter', async ({ page }) => {
  test.setTimeout(105_000);
  await page.route('https://**/*', request => request.abort());
  await page.addInitScript(({ preferencesKey }) => {
    if (!location.pathname.endsWith('/petverse/index.html')) return;
    localStorage.setItem(preferencesKey, JSON.stringify({ graphics: { quality: 'low', reducedMotion: true, particles: 'off' } }));
  }, { preferencesKey });
  await page.goto(launch);
  await page.locator('iframe[title="Petverse Online"]').scrollIntoViewIfNeeded();
  const game = embedded(page);
  const creator = game.getByRole('dialog', { name: 'Create your explorer' });
  await action(creator, 'Use default & play').click({ timeout: 20_000 });
  const choice = action(game, 'Meet the starters');
  await expect(choice).toBeVisible({ timeout: 25_000 });
  await choice.press('Enter');
  const lab = game.getByRole('dialog', { name: 'Sunstep Research Lab' });
  const stage = lab.locator('.pv-opening-stage');
  await expect(stage).toHaveAttribute('data-renderer', 'webgl', { timeout: 20_000 });
  const canvas = stage.locator('canvas');
  const overview = await canvas.screenshot();
  await action(lab, 'Budfinch').press('Enter');
  await expect(lab.getByText(/wingbeats carry it/)).toBeVisible();
  const portrait = await canvas.screenshot();
  expect(overview.equals(portrait)).toBe(false);
  await action(lab, 'Rotate right').press('Enter');
  expect(portrait.equals(await canvas.screenshot())).toBe(false);
  await action(lab, 'Choose Budfinch').press('Enter');
  await expect(lab.getByText(/Budfinch is on your team/)).toBeVisible();
  const line = await game.locator('#petverse').evaluate((_, key) => JSON.parse(localStorage.getItem(key)), soloKey);
  expect(line.inventory.map(pet => [pet.id, pet.speciesId])).toEqual([['pet-1', 'budfinch']]);
  expect(line.equipped).toEqual(['pet-1']);
  expect(line.wallet.sunbeams).toBe(40);
  expect(line.stats.eggsHatched).toBe(0);
  expect(line.variantDiscoveries).toEqual(['budfinch:normal']);
  await action(lab, 'Return to Sunstep').press('Enter');
  await expect(lab).toHaveCount(0);
  await expect(choice).toBeHidden();
  await page.reload();
  await expect(action(game, 'Pets')).toBeVisible({ timeout: 20_000 });
  await action(game, 'Pets').press('Enter');
  await expect(game.getByRole('heading', { name: 'Budfinch', exact: true })).toBeVisible();
  await expect(choice).toBeHidden();
});

test('an existing solo collection keeps the original companion and never gets a replacement offer', async ({ page }) => {
  await page.route('https://**/*', request => request.abort());
  const existing = createProgress();
  existing.wallet.sunbeams = 382;
  await page.addInitScript(({ soloKey, existing }) => {
    if (location.pathname.endsWith('/petverse/index.html')) localStorage.setItem(soloKey, JSON.stringify(existing));
  }, { soloKey, existing });
  await page.goto(launch);
  const game = embedded(page);
  await expect(action(game, 'Pets')).toBeVisible({ timeout: 25_000 });
  await expect(action(game, 'Meet the starters')).toBeHidden();
  await action(game, 'Pets').press('Enter');
  await expect(game.getByRole('heading', { name: 'Twigpup', exact: true })).toBeVisible();
});
