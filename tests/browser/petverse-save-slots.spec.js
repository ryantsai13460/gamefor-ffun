import { expect, test } from '@playwright/test';
import { openMoreMenu } from './petverse-menu.js';
import { readFile } from 'node:fs/promises';
import { createProgress } from '../../assets/petverse/model.js';
import { preferencesKey, soloKey } from '../../assets/petverse/preferences.js';
import { saveSlotsKey } from '../../assets/petverse/save-slots.js';

const action = (game, name) => game.getByRole('button', { name, exact: true });

async function openSaves(game) {
  await openMoreMenu(game, 'Settings', true);
  await action(game, 'Save Management').press('Enter');
}

test('transfers a downloaded adventure across origins without changing the destination save', async ({ page, baseURL }) => {
  test.setTimeout(120_000);
  const oldSave = createProgress();
  oldSave.wallet.sunbeams = 1724;
  oldSave.rebirths = 4;
  oldSave.farming.enabled = false;
  const newSave = createProgress();
  newSave.wallet.sunbeams = 90;
  newSave.farming.enabled = false;
  const destination = new URL(baseURL);
  destination.hostname = 'localhost';
  await page.route('https://**/*', request => request.abort());
  await page.addInitScript(({ oldSave, newSave, soloKey, preferencesKey }) => {
    if (!location.pathname.endsWith('/petverse/index.html') || localStorage.getItem(soloKey)) return;
    localStorage.setItem(soloKey, JSON.stringify(location.hostname === 'localhost' ? newSave : oldSave));
    localStorage.setItem(preferencesKey, JSON.stringify({ guide: { mode: 'free', step: 3, waypoints: false },
      graphics: { quality: 'low', particles: 'off', reducedMotion: true } }));
  }, { oldSave, newSave, soloKey, preferencesKey });

  const play = '/#play/petverse-online?start=1&view=embedded';
  await page.goto(play);
  const game = page.frameLocator('iframe[title="Petverse Online"]');
  await expect(game.locator('[data-currency="sunbeams"] strong')).toHaveText('1,724', { timeout: 25_000 });
  await openSaves(game);
  const downloading = page.waitForEvent('download');
  await action(game, 'Export Adventure 1').press('Enter');
  const download = await downloading;
  const file = await download.path();
  const backup = await readFile(file);

  await page.goto(new URL(play, destination).href);
  await expect(game.locator('[data-currency="sunbeams"] strong')).toHaveText('90', { timeout: 25_000 });
  await openSaves(game);
  const opening = page.waitForEvent('filechooser');
  await action(game, 'Import Save').press('Enter');
  await (await opening).setFiles({ name: download.suggestedFilename(), mimeType: 'application/json', buffer: backup });
  await expect(game.locator('[data-currency="sunbeams"] strong')).toHaveText('1,724', { timeout: 25_000 });
  await openSaves(game);
  await expect(game.getByText('Adventure 2 · Current', { exact: true })).toBeVisible();
  await expect(game.getByText('1 pets · 90 Gold · 0 rebirths', { exact: true })).toBeVisible();
  const state = await game.locator('#petverse').evaluate((_, key) => JSON.parse(localStorage.getItem(key)), saveSlotsKey);
  expect(state.slots.map(slot => [slot.progress.wallet.sunbeams, slot.progress.rebirths])).toEqual([[90, 0], [1724, 4]]);
  expect(state.slots[1].guide).toEqual({ mode: 'free', step: 3, waypoints: false });
});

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
