import { expect, test } from '@playwright/test';
import { createProgress } from '../../assets/petverse/model.js';
import { METALLIC_PROFILES, METALLIC_TIERS } from '../../assets/petverse/metallic-forge.js';
import { preferencesKey, soloKey } from '../../assets/petverse/preferences.js';
import { GIANT_MINE_STATION, METALLIC_FORGE_SITE } from '../../assets/petverse/special-biomes.js';
import { openMoreMenu } from './petverse-menu.js';

const action = (scope, name) => scope.getByRole('button', { name, exact: true });
const savedProgress = game => game.locator('#petverse').evaluate((_, key) => JSON.parse(localStorage.getItem(key)), soloKey);

test.use({ launchOptions: { executablePath: process.env.ARCADE_CHROMIUM || undefined,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] } });

test.beforeEach(async ({ page }) => {
  await page.route('https://**/*', route => route.abort());
  await page.route('**/petverse/world.js*', async route => {
    const response = await route.fetch();
    const source = (await response.text()).replace('  return { update, setInput, getPosition',
      '  window.remasterPosition = getPosition;\n  return { update, setInput, getPosition');
    await route.fulfill({ response, body: source });
  });
});

async function reachStation(page, game, station) {
  const canvas = game.locator('.pv-world canvas');
  const interact = game.locator('button.pv-interact');
  const frame = page.frames().find(child => child.url().includes('/petverse/index.html'));
  await canvas.focus();
  for (const [axis, negative, positive] of [['x', 'a', 'd'], ['z', 'w', 's']]) {
    if (await interact.isEnabled() && await interact.textContent() === station.label) break;
    const difference = await canvas.evaluate((_, { axis, target }) => target - window.remasterPosition()[axis],
      { axis, target: station[axis] });
    if (Math.abs(difference) < 1.3) continue;
    const key = difference < 0 ? negative : positive;
    await page.keyboard.down('Alt');
    await page.keyboard.down(key);
    try {
      await frame.waitForFunction(({ axis, target, direction, label }) => {
        const control = document.querySelector('button.pv-interact');
        return control?.textContent === label && !control.disabled ||
          direction * (target - window.remasterPosition()[axis]) <= 1.2;
      }, { axis, target: station[axis], direction: Math.sign(difference), label: station.label }, { timeout: 25_000 });
    } finally {
      await page.keyboard.up(key);
      await page.keyboard.up('Alt');
    }
  }
  await expect(interact).toHaveText(station.label, { timeout: 15_000 });
  await interact.press('Enter');
}

test('the live forge lists all finishes, transforms a companion on site, and saves the result', async ({ page }, info) => {
  test.setTimeout(160_000);
  const progress = createProgress();
  progress.farming.enabled = false;
  progress.xp = 12 * 9 * 8;
  progress.rebirths = 2;
  progress.wallet.sunbeams = 4_000;
  progress.wallet.crystals = 3;
  progress.upgradeStones.mythical = 4;
  progress.metallicForge.resources.chrome = 30;
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.addInitScript(({ progress, soloKey, preferencesKey }) => {
    if (!location.pathname.endsWith('/petverse/index.html') || localStorage.getItem(soloKey)) return;
    localStorage.setItem(soloKey, JSON.stringify(progress));
    localStorage.setItem(preferencesKey, JSON.stringify({ guide: { mode: 'free' }, avatar: { complete: true },
      graphics: { quality: 'low', resolution: .16, particles: 'low', shadows: false, reducedFlash: true } }));
  }, { progress, soloKey, preferencesKey });
  await page.goto('/#play/petverse-online?start=1&view=embedded');
  const game = page.frameLocator('iframe[title="Petverse Online"]');
  const canvas = game.locator('.pv-world canvas');
  await expect(canvas).toBeVisible({ timeout: 35_000 });
  await expect(game.locator('.pv-paw')).toBeVisible();
  await openMoreMenu(game, 'Metallic Index');
  const tier = game.getByLabel('Metallic tier', { exact: true });
  const cards = game.locator('.pv-forge-index button');
  for (const group of METALLIC_TIERS) {
    await tier.selectOption(group.id);
    await expect(cards).toHaveCount(10);
    const first = METALLIC_PROFILES.find(profile => profile.tierId === group.id);
    await expect(cards.first()).toContainText(first.name);
  }
  await action(game, 'Inspect in 3D').click();
  const inspection = game.getByRole('dialog', { name: 'Twigpup' });
  await expect(inspection.locator('canvas')).toBeVisible();
  await expect(inspection.getByText('Finish preview', { exact: true })).toBeVisible();
  await expect(inspection.getByText('Eternal Chrome', { exact: true })).toBeVisible();
  await action(inspection, 'Close creature inspection').click();
  await tier.selectOption('chrome');
  await action(game, 'View recipe').click();
  await expect(action(game, 'Transform companion')).toBeDisabled();
  await expect(game.getByText('Chrome fragments', { exact: true }).first()).toBeVisible();
  await expect(game.locator('.pv-forge-costs')).not.toContainText('NaN');
  await action(game, 'Travel to Chrome Kingdom').click();
  await expect(game.locator('.pv-world-label')).toHaveText('Chrome Kingdom');
  await reachStation(page, game, METALLIC_FORGE_SITE);
  await expect(action(game, 'Transform companion')).toBeEnabled();
  await action(game, 'Transform companion').click();
  const confirmation = game.getByRole('dialog', { name: 'Confirm metallic transformation' });
  await expect(confirmation).toContainText('Apply Chrome?');
  await action(confirmation, 'Confirm transformation').click();
  const cinematic = game.getByRole('dialog', { name: 'Metallic Forge' });
  await expect(cinematic.locator('.pv-hatch-stage')).toHaveAttribute('data-renderer', 'webgl', { timeout: 30_000 });
  await expect(cinematic).toHaveAttribute('data-phase', 'revealed', { timeout: 20_000 });
  await expect(cinematic).toContainText('Twigpup now wears the Chrome finish.');
  await cinematic.screenshot({ path: info.outputPath('chrome-transformation.png') });
  await action(cinematic, 'Return to Petverse').click();
  const saved = await savedProgress(game);
  expect(saved.inventory[0]).toMatchObject({ id: 'pet-1', speciesId: 'twigpup', variant: 'normal', metallicId: 'chrome' });
  expect(saved.wallet.sunbeams).toBe(3_665);
  expect(saved.metallicForge.resources.chrome).toBe(25);
  expect(saved.upgradeStones.mythical).toBe(4);
  await action(game, 'Research').click();
  const damage = game.locator('.pv-card').filter({ has: game.getByRole('heading', { name: 'Metallic Damage', exact: true }) });
  await expect(damage.getByText('Mythical Stones', { exact: true })).toBeVisible();
  await expect(damage.getByText('4 / 4', { exact: true })).toBeVisible();
  await action(damage, 'Research Metallic Damage').click();
  await expect.poll(async () => (await savedProgress(game)).metallicForge.upgrades.metallicDamage).toBe(1);
  const researched = await savedProgress(game);
  expect(researched.upgradeStones.mythical).toBe(0);
  expect(researched.wallet.sunbeams).toBe(2_665);
  expect(researched.wallet.crystals).toBe(0);
  expect(researched.metallicForge.resources.chrome).toBe(15);
  await page.reload();
  await expect(game.locator('.pv-world canvas')).toBeVisible({ timeout: 30_000 });
  await openMoreMenu(game, 'Metallic Index');
  await expect(game.getByText('Discovered for this species', { exact: true })).toBeVisible();
  expect(errors).toEqual([]);
});

test('the Giant Crystal Mine records real strikes, sells equipment, and awakens a matching Giant', async ({ page }, info) => {
  test.setTimeout(160_000);
  const progress = createProgress();
  progress.farming.enabled = false;
  progress.xp = 12 * 14 * 13;
  progress.rebirths = 5;
  progress.inventory[0].variant = 'titanium';
  // A veteran mining party can reach a full extraction in a bounded browser test.
  progress.inventory.push({ ...progress.inventory[0], id: 'pet-2', speciesId: 'horizon-kite', variant: 'giant-titanium' });
  progress.equipped = ['pet-2'];
  progress.nextPetId = 3;
  progress.upgrades.petDamage = 4;
  progress.variantDiscoveries.push('twigpup:titanium');
  progress.wallet = { sunbeams: 1_600_000, crystals: 3_000, ascension: 0 };
  progress.upgradeStones.mythical = 5;
  progress.giantMining.fragments = 149;
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.addInitScript(({ progress, soloKey, preferencesKey }) => {
    if (!location.pathname.endsWith('/petverse/index.html')) return;
    localStorage.setItem(soloKey, JSON.stringify(progress));
    localStorage.setItem(preferencesKey, JSON.stringify({ guide: { mode: 'free' }, avatar: { complete: true },
      reveal: { animations: false }, graphics: { quality: 'low', resolution: .22, particles: 'low', shadows: false } }));
  }, { progress, soloKey, preferencesKey });
  await page.goto('/#play/petverse-online?start=1&view=embedded');
  const game = page.frameLocator('iframe[title="Petverse Online"]');
  const canvas = game.locator('.pv-world canvas');
  await expect(canvas).toBeVisible({ timeout: 35_000 });
  await openMoreMenu(game, 'Giant Crystal Mine');
  await expect(action(game, 'Upgrade Vibration hammer')).toBeDisabled();
  await action(game, 'Travel to Giant Crystal Mine').click();
  await expect(game.locator('.pv-world-label')).toHaveText('Giant Crystal Mine');
  await reachStation(page, game, GIANT_MINE_STATION);
  await expect(game.getByText('36,000 Gold · 100 Crystals · 4 Mythical Stones', { exact: true })).toBeVisible();
  await action(game, 'Upgrade Vibration hammer').click();
  await expect.poll(async () => (await savedProgress(game)).giantMining.equipment.hammer).toBe(1);
  expect((await savedProgress(game)).upgradeStones.mythical).toBe(1);
  await expect(action(game, 'Awaken with fragments')).toBeDisabled();
  await action(game, 'Assign team to the mine').click();
  await expect.poll(async () => (await savedProgress(game)).giantMining.breaks, { timeout: 45_000 }).toBeGreaterThan(0);
  const after = await savedProgress(game);
  expect(after.giantMining.strikes).toBeGreaterThan(1);
  expect(after.giantMining.fragments).toBeGreaterThan(149);
  await game.getByLabel('Giant species', { exact: true }).selectOption('twigpup');
  await action(game, 'Awaken with fragments').click();
  const confirmation = game.getByRole('dialog', { name: 'Awaken Giant Twigpup?' });
  await expect(confirmation).toContainText('1,500,000 Gold');
  await action(confirmation, 'Cancel').click();
  expect((await savedProgress(game)).inventory.every(pet => pet.variant !== 'giant')).toBe(true);
  await action(game, 'Awaken with fragments').click();
  await action(confirmation, 'Confirm awakening').click();
  await expect.poll(async () => (await savedProgress(game)).variantDiscoveries).toContain('twigpup:giant');
  await game.locator('#petverse').screenshot({ path: info.outputPath('giant-excavation.png') });
  expect((await savedProgress(game)).inventory.some(pet => pet.speciesId === 'twigpup' && pet.variant === 'giant')).toBe(true);
  expect(errors).toEqual([]);
});
