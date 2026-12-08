import { expect, test } from '@playwright/test';
import { createProgress, PETS } from '../../assets/petverse/model.js';
import { preferencesKey, soloKey } from '../../assets/petverse/preferences.js';

test.use({ launchOptions: { executablePath: process.env.ARCADE_CHROMIUM || undefined, args: ['--disable-webgl'] } });

test('the Mechanical lab buys a real damage upgrade and persists the rank', async ({ page }) => {
  const save = createProgress();
  save.xp = 360;
  save.wallet.crystals = 15;
  save.upgradeStones.mythical = 3;
  save.farming.enabled = false;
  save.discovered.push(...PETS.filter(pet => pet.family === 'mechanical' && !pet.seasonMonth).slice(0, 3).map(pet => pet.id));
  await page.route('https://**/*', request => request.abort());
  await page.addInitScript(({ save, soloKey, preferencesKey }) => {
    if (!location.pathname.endsWith('/petverse/index.html')) return;
    if (!localStorage.getItem(soloKey)) localStorage.setItem(soloKey, JSON.stringify(save));
    localStorage.setItem(preferencesKey, JSON.stringify({ graphics: { quality: 'low', resolution: .25 } }));
  }, { save, soloKey, preferencesKey });

  const openResearch = async () => {
    const game = page.frameLocator('iframe[title="Petverse Online"]');
    await game.getByRole('navigation', { name: 'Petverse menus' }).getByRole('button', { name: 'Upgrades', exact: true }).press('Enter');
    await game.getByRole('button', { name: 'Research upgrades only' }).press('Enter');
    await expect(game.getByLabel('Research collection')).toHaveValue('Mechanical');
    return game.locator('.pv-card').filter({ has: game.getByRole('heading', { name: 'Mechanical research · Drive train' }) });
  };

  await page.goto('/#play/petverse-online?start=1&view=embedded');
  const card = await openResearch();
  await expect(card).toContainText('Current bonus +0%');
  await expect(card).toContainText('Next rank +12%');
  await expect(card).toContainText('3 Mythical Stones');
  await card.getByRole('button', { name: 'Buy Mechanical research · Drive train' }).press('Enter');
  await expect(card).toContainText('Current bonus +12%');
  await expect(card).toContainText('Next rank +24%');
  await page.reload();
  const reloaded = await openResearch();
  await expect(reloaded).toContainText('Rank 1/3');
  await expect(reloaded.getByRole('button', { name: 'Buy Mechanical research · Drive train' })).toBeDisabled();
});
