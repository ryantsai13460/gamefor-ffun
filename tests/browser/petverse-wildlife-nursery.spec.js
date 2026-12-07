import { expect, test } from '@playwright/test';
import { openMoreMenu } from './petverse-menu.js';
import { createProgress, EGGS, PETS, VARIANTS } from '../../assets/petverse/model.js';
import { preferencesKey, soloKey } from '../../assets/petverse/preferences.js';

test.use({ launchOptions: {
  executablePath: process.env.ARCADE_CHROMIUM || undefined,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
} });

test('Wildlife Atlas shows its nursery odds and hatches a saved Titanium companion', async ({ page }) => {
  test.setTimeout(60_000);
  const egg = EGGS.find(item => item.id === 'atlas-dawnbell-egg');
  const initial = createProgress();
  initial.farming.enabled = false;
  const total = VARIANTS.reduce((sum, form) => sum + form.weight, 0);
  const titanium = VARIANTS.findIndex(form => form.id === 'titanium');
  const threshold = VARIANTS.slice(0, titanium).reduce((sum, form) => sum + form.weight, 0);
  const draw = (threshold + VARIANTS[titanium].weight / 2) / total;
  await page.route('https://**/*', route => route.abort());
  await page.addInitScript(({ initial, draw, preferencesKey, soloKey }) => {
    if (!location.pathname.endsWith('/petverse/index.html')) return;
    Math.random = () => draw;
    if (!localStorage.getItem(soloKey)) localStorage.setItem(soloKey, JSON.stringify(initial));
    localStorage.setItem(preferencesKey, JSON.stringify({
      graphics: { quality: 'low', resolution: .25, reducedMotion: true, reducedEffects: true }
    }));
  }, { initial, draw, preferencesKey, soloKey });

  await page.goto('/#play/petverse-online');
  const game = page.frameLocator('iframe[title="Petverse Online"]');
  const control = name => game.getByRole('button', { name, exact: true });
  await openMoreMenu(game, 'Hatch');
  await expect(game.getByText('Metallic · 1 in 2,000,000 per eligible egg')).toBeVisible();
  await control('Wildlife Atlas eggs').click();
  await expect(game.getByLabel('Egg habitat').locator('option')).toHaveCount(6);
  await control('Hatch ' + egg.name).click();

  const progress = () => page.evaluate(key => JSON.parse(localStorage.getItem(key)), soloKey);
  await expect.poll(async () => (await progress()).inventory.at(-1)?.variant).toBe('titanium');
  const saved = await progress();
  const speciesId = saved.inventory.at(-1).speciesId;
  const speciesName = PETS.find(species => species.id === speciesId).name;
  expect(egg.pool.map(entry => entry.speciesId)).toContain(speciesId);
  expect(saved.wallet.sunbeams).toBe(initial.wallet.sunbeams - egg.cost);
  await page.reload();
  await control('Pets').click();
  await expect(game.getByRole('heading', { name: 'Titanium ' + speciesName, exact: true })).toBeVisible();
  await expect.poll(async () => (await progress()).inventory.at(-1)?.speciesId).toBe(speciesId);
});
