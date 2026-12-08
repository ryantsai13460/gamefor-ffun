import { expect, test } from '@playwright/test';
import { createProgress } from '../../assets/petverse/model.js';
import { preferencesKey, soloKey } from '../../assets/petverse/preferences.js';
import { dockButton, openMoreMenu } from './petverse-menu.js';

const action = (scope, name) => scope.getByRole('button', { name, exact: true });
test.use({ viewport: { width: 920, height: 740 }, launchOptions: { executablePath: process.env.ARCADE_CHROMIUM || undefined,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] } });

test('a high-level player earns a Chromatic Stone in Paradise and spends it on research', async ({ page }) => {
  test.setTimeout(120_000);
  const progress = createProgress();
  progress.xp = 12 * 8 * 7;
  progress.rebirths = 2;
  progress.upgradeStones.mythical = 25;
  progress.farming.enabled = false;
  progress.inventory[0] = { ...progress.inventory[0], speciesId: 'horizon-kite', variant: 'giant-titanium' };
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.route('https://**/*', route => route.abort());
  await page.addInitScript(({ progress, soloKey, preferencesKey }) => {
    if (!location.pathname.endsWith('/petverse/index.html') || localStorage.getItem(soloKey)) return;
    localStorage.setItem(soloKey, JSON.stringify(progress));
    localStorage.setItem(preferencesKey, JSON.stringify({ avatar: { complete: true }, guide: { mode: 'free' },
      graphics: { quality: 'low', resolution: .16, antiAliasing: false, shadows: false, particles: 'off' } }));
  }, { progress, soloKey, preferencesKey });

  await page.goto('/#play/petverse-online?start=1&view=embedded');
  const game = page.frameLocator('iframe[title="Petverse Online"]');
  const saved = () => game.locator('#petverse').evaluate((_, key) => JSON.parse(localStorage.getItem(key)), soloKey);
  const research = action(game, 'Buy Galaxy crystal research');
  async function openResearch() {
    await dockButton(game, 'Upgrades').press('Enter');
    await action(game, 'Research upgrades only').press('Enter');
    await game.getByLabel('Research collection', { exact: true }).selectOption('Crystals');
  }
  await expect(game.locator('.pv-world canvas')).toBeVisible({ timeout: 30_000 });
  await openResearch();
  await expect(research).toBeDisabled();
  await expect(research.locator('..')).toContainText('1 Chromatic Stone');
  await game.getByText('Where to earn upgrade stones', { exact: true }).click();
  await action(game, 'Travel to Chromatic Paradise').press('Enter');
  await expect(game.locator('.pv-world-label')).toHaveText('Chromatic Paradise');
  await openMoreMenu(game, 'Farming', true);
  await action(game, 'Assign Pets Here').press('Enter');
  await expect.poll(async () => (await saved()).upgradeStones.chromatic, { timeout: 65_000 }).toBeGreaterThan(0);
  await action(game, 'Recall All Pets').press('Enter');
  const before = await saved();
  await openResearch();
  await expect(research).toBeEnabled();
  await research.press('Enter');
  await expect.poll(async () => (await saved()).upgrades.galaxyCrystalResearch).toBe(1);
  const after = await saved();
  expect(after.upgradeStones.chromatic).toBe(before.upgradeStones.chromatic - 1);
  expect(after.upgradeStones.mythical).toBe(before.upgradeStones.mythical);
  expect(after.wallet).toEqual(before.wallet);
  await page.reload();
  await expect(game.locator('.pv-world canvas')).toBeVisible({ timeout: 30_000 });
  await openResearch();
  await expect(research.locator('..')).toContainText('Rank 1/3');
  expect((await saved()).upgradeStones).toEqual(after.upgradeStones);
  expect(errors).toEqual([]);
});
