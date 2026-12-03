import { expect, test } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { createProgress } from '../../assets/petverse/model.js';
import { preferencesKey, soloKey } from '../../assets/petverse/preferences.js';
import { saveSlotsKey } from '../../assets/petverse/save-slots.js';

const action = (game, name) => game.getByRole('button', { name, exact: true });

async function openSaves(game) {
  await game.locator('.pv-nav').getByRole('button', { name: 'Settings', exact: true }).press('Enter');
  await action(game, 'Save Management').press('Enter');
}

test('a new adventure keeps the migrated save, tutorial, and confirmed delete isolated', async ({ page }) => {
  test.setTimeout(120_000);
  const legacy = createProgress();
  legacy.wallet.sunbeams = 424;
  legacy.rebirths = 3;
  legacy.farming.enabled = false;
  await page.route('https://**/*', request => request.abort());
  await page.addInitScript(({ legacy, soloKey, saveSlotsKey, preferencesKey }) => {
    if (!location.pathname.endsWith('/petverse/index.html') || localStorage.getItem(saveSlotsKey)) return;
    localStorage.setItem(soloKey, JSON.stringify(legacy));
    localStorage.setItem(preferencesKey, JSON.stringify({ guide: { mode: 'free', step: 3, waypoints: false },
      graphics: { quality: 'low', particles: 'off', reducedMotion: true } }));
  }, { legacy, soloKey, saveSlotsKey, preferencesKey });
  await page.goto('/#play/petverse-online?start=1&view=embedded');
  const game = page.frameLocator('iframe[title="Petverse Online"]');
  const getSaved = () => game.locator('#petverse').evaluate((_, key) => JSON.parse(localStorage.getItem(key)), saveSlotsKey);
  await expect(game.locator('[data-currency="sunbeams"] strong')).toHaveText('424', { timeout: 25_000 });
  await openSaves(game);
  await expect(game.getByText('Adventure 1 · Current', { exact: true })).toBeVisible();
  await action(game, 'Create New Adventure').press('Enter');
  await expect(game.getByText('Welcome to Sunstep', { exact: true })).toBeVisible({ timeout: 40_000 });
  await expect(game.locator('[data-currency="sunbeams"] strong')).toHaveText('40');
  await openSaves(game);
  await expect(game.getByText('Adventure 2 · Current', { exact: true })).toBeVisible();

  const downloadEvent = page.waitForEvent('download');
  await action(game, 'Export Adventure 1').press('Enter');
  const download = await downloadEvent;
  expect(download.suggestedFilename()).toBe('petverse-adventure-1.json');
  const exported = JSON.parse(await readFile(await download.path(), 'utf8'));
  expect(exported.progress.wallet.sunbeams).toBe(424);
  expect(exported.guide.step).toBe(3);

  await action(game, 'Select Adventure 1').press('Enter');
  await expect(game.locator('[data-currency="sunbeams"] strong')).toHaveText('424', { timeout: 40_000 });
  await openSaves(game);
  await action(game, 'Delete Adventure 2').press('Enter');
  const confirmation = game.getByRole('dialog', { name: 'Delete Adventure 2?' });
  await expect(confirmation).toContainText('pets, Gold, quests, and upgrades');
  await action(confirmation, 'Cancel').press('Enter');
  await expect(confirmation).toHaveCount(0);
  expect((await getSaved()).slots.length).toBe(2);
  await action(game, 'Delete Adventure 2').press('Enter');
  await action(confirmation, 'Permanently delete adventure').press('Enter');
  await expect(confirmation).toHaveCount(0);
  await expect(game.getByText('Adventure 2', { exact: true })).toHaveCount(0);
  expect((await getSaved()).slots.map(slot => slot.id)).toEqual([1]);

  await action(game, 'Reset Settings Only').press('Enter');
  await action(game.getByRole('dialog'), 'Restore defaults').press('Enter');
  await action(game, 'Restart Tutorial Only').press('Enter');
  await expect(game.getByText('Take your first steps', { exact: true })).toBeVisible();
  await expect(game.locator('[data-currency="sunbeams"] strong')).toHaveText('424');
  const restored = await getSaved();
  expect(restored.slots[0].progress.rebirths).toBe(3);
  expect(restored.slots[0].guide.step).toBe(0);
});
