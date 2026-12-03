import { expect, test } from '@playwright/test';
import { createProgress } from '../../assets/petverse/model.js';
import { preferencesKey, soloKey } from '../../assets/petverse/preferences.js';

test.use({ viewport: { width: 430, height: 860 }, launchOptions: {
  executablePath: process.env.ARCADE_CHROMIUM || undefined,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
} });

test('the festival museum rolls into a new UTC month and rewards a saved archive quest', async ({ page }) => {
  test.setTimeout(95_000);
  await page.route('https://**/*', request => request.abort());
  await page.clock.setFixedTime(new Date('2026-12-31T23:59:59.999Z'));
  const save = createProgress();
  save.farming.enabled = false;
  await page.addInitScript(({ save, preferencesKey, soloKey }) => {
    if (!location.pathname.endsWith('/petverse/index.html')) return;
    if (!localStorage.getItem(soloKey)) localStorage.setItem(soloKey, JSON.stringify(save));
    if (!localStorage.getItem(preferencesKey)) localStorage.setItem(preferencesKey, JSON.stringify({
      graphics: { quality: 'low', particles: 'off', reducedMotion: true, resolution: .25 },
      reveal: { animations: false }, audio: { enableAmbient: false, enableMusic: false }
    }));
  }, { save, preferencesKey, soloKey });
  await page.goto('/#play/petverse-online?start=1&view=embedded');
  const game = page.frameLocator('iframe[title="Petverse Online"]');
  const button = (name, scope = game) => scope.getByRole('button', { name, exact: true });
  const nav = game.getByRole('navigation', { name: 'Petverse menus' });
  const openFestivals = async () => {
    await button('Journal', nav).press('Enter');
    await button('Seasonal Museum').press('Enter');
  };
  await expect(game.locator('.pv-world-message')).toBeHidden({ timeout: 30_000 });
  await openFestivals();
  const museum = game.locator('.pv-season-museum');
  await expect(museum.getByRole('heading', { name: 'Winter Wonderland' })).toBeVisible();
  await expect(museum.getByRole('list', { name: 'Winter Wonderland companions' }).getByRole('listitem')).toHaveCount(14);
  await expect(museum.getByText(/device’s UTC date/)).toBeVisible();
  await button('Start companion quest').press('Enter');
  await expect(museum.getByText('Break one crystal or hatch one egg after accepting this quest.')).toBeVisible();

  await page.clock.setFixedTime(new Date('2027-01-01T00:00:02Z'));
  await expect(museum.getByRole('heading', { name: 'Frozen Festival' })).toBeVisible();
  await button('Return to Winter Wonderland quest').press('Enter');
  await expect(museum.getByText('December · Festival archive')).toBeVisible();
  await expect(button('Claim Gingerbread Fox')).toHaveCount(0);

  await button('Hatch', nav).press('Enter');
  await button('Hatch Sunmeadow Egg').press('Enter');
  await openFestivals();
  await expect(museum.getByText('Reward ready. Choose a companion from this collection.')).toBeVisible();
  await expect(button('Claim Giant Gingerbread Hydra')).toBeDisabled();
  await button('Claim Gingerbread Fox').press('Enter');
  await expect(museum.getByText('1 / 14 discovered')).toBeVisible();
  await expect(button('Inspect Gingerbread Fox')).toBeVisible();
  await expect(button('Start companion quest')).toBeVisible();
  const fits = await museum.evaluate(element => element.scrollWidth <= element.clientWidth + 1);
  expect(fits).toBe(true);

  await page.reload();
  await openFestivals();
  await button('December — Winter Wonderland').press('Enter');
  await expect(museum.getByText('1 / 14 discovered')).toBeVisible();
  const entrusted = await game.locator('#petverse').evaluate((_, key) =>
    JSON.parse(localStorage.getItem(key)).inventory.find(pet => pet.speciesId === 'gingerbread-fox'), soloKey);
  expect(entrusted.seasonOrigin).toEqual({ year: 2027, month: 1 });
});
