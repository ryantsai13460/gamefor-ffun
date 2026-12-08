import { expect, test } from '@playwright/test';
import { openMoreMenu } from './petverse-menu.js';
import { createProgress, PETS } from '../../assets/petverse/model.js';
import { preferencesKey, soloKey } from '../../assets/petverse/preferences.js';
import { RESEARCH_NPCS } from '../../assets/petverse/research-sites.js';
import { stoneCostForUpgrade } from '../../assets/petverse/upgrade-stones.js';

const button = (scope, name) => scope.getByRole('button', { name, exact: true });
const worldCanvas = game => game.locator('.pv-world canvas');
const save = game => worldCanvas(game).evaluate((_, key) => JSON.parse(localStorage.getItem(key)), soloKey);

test.use({
  viewport: { width: 1100, height: 830 },
  launchOptions: {
    executablePath: process.env.ARCADE_CHROMIUM || undefined,
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
  }
});

test('the research directory, an in-world quest, and an in-world purchase work and survive reload', async ({ page }) => {
  test.setTimeout(140_000);
  const progress = createProgress();
  progress.wallet.sunbeams = 100;
  progress.upgradeStones.mythical = 10;
  progress.discovered = PETS.slice(0, 12).map(pet => pet.id);
  progress.variantDiscoveries.push('twigpup:chrome');
  progress.farming.enabled = false;
  await page.route('https://**/*', route => route.abort());
  await page.addInitScript(({ preferencesKey, progress, soloKey }) => {
    if (!location.pathname.endsWith('/petverse/index.html')) return;
    if (!localStorage.getItem(soloKey)) localStorage.setItem(soloKey, JSON.stringify(progress));
    if (!localStorage.getItem(preferencesKey)) localStorage.setItem(preferencesKey, JSON.stringify({
      graphics: { quality: 'low', reducedMotion: true, shadows: false, particles: 'off', resolution: .1 },
      audio: { enableAmbient: false, enableMusic: false }
    }));
  }, { preferencesKey, progress, soloKey });

  // Position the traveler within the real world interaction radius of a named character.
  await page.route('**/petverse/world.js*', async route => {
    const response = await route.fetch();
    const source = (await response.text()).replace('export function mountWorld(', 'function mountObservedWorld(');
    await route.fulfill({ response, body: source + `
      export function mountWorld(...args) {
        const world = mountObservedWorld(...args);
        window.testVisitResearchNpc = site => world.setPosition(site);
        return world;
      }` });
  });
  await page.goto('/#play/petverse-online?start=1&view=embedded');
  const game = page.frameLocator('iframe[title="Petverse Online"]');
  await expect(worldCanvas(game)).toBeVisible({ timeout: 35_000 });
  await button(game, 'Play Solo').click();
  await openMoreMenu(game, 'Explore');
  await button(game, 'Researchers and merchants').click();
  await expect(button(game, 'View Endgame Merchant')).toBeVisible();
  await button(game, 'View Metallic Specialist').click();
  await expect(button(game, 'Accept Metals of the meadow')).toBeDisabled();
  await button(game, 'Metallic Index').click();
  await expect(game.getByRole('heading', { name: 'Metallic Index', exact: true })).toBeVisible();
  await expect(game.getByText('Original Metallic form', { exact: true })).toBeVisible();
  await expect(game.getByText('Metallic tier', { exact: true })).toHaveCount(5);
  await button(game, 'View registered Chrome').click();
  await expect(button(game, 'Inspect Twigpup')).toBeVisible();
  await button(game, 'Close menu').click();

  async function visit(id) {
    const site = RESEARCH_NPCS.find(item => item.id === id);
    await worldCanvas(game).evaluate((_, point) => window.testVisitResearchNpc(point), { x: site.x, z: site.z });
    await expect(button(game, site.label)).toBeEnabled({ timeout: 20_000 });
    await button(game, site.label).click();
    await expect(game.getByRole('heading', { name: site.name, exact: true })).toBeVisible();
  }

  await visit('collection-master');
  await button(game, 'Accept The first index').click();
  await button(game, 'Claim The first index').click();
  await expect.poll(async () => (await save(game)).wallet.sunbeams).toBe(320);
  await expect(game.getByText('Reward collected.', { exact: true })).toBeVisible();
  await button(game, 'Close menu').click();

  await visit('upgrade-merchant');
  await button(game, 'Buy Magnet speed rank 1').click();
  await expect.poll(async () => (await save(game)).wallet.sunbeams).toBe(294);
  await expect(game.getByText('Already purchased.', { exact: true })).toBeVisible();

  await page.reload();
  await expect(worldCanvas(game)).toBeVisible({ timeout: 35_000 });
  await button(game, 'Play Solo').click();
  await openMoreMenu(game, 'Explore');
  await button(game, 'Researchers and merchants').click();
  await button(game, 'View Upgrade Merchant').click();
  await expect(game.getByText('Already purchased.', { exact: true })).toBeVisible();
  const persisted = await save(game);
  expect(persisted.researchHub.introduced).toEqual(expect.arrayContaining(['collection-master', 'upgrade-merchant']));
  expect(persisted.researchHub.quests['field-index'].claimed).toBe(true);
  expect(persisted.upgrades.magnetSpeed).toBe(1);
  expect(persisted.upgradeStones.mythical).toBe(10 - stoneCostForUpgrade({ level: 1 }, 0).amount);
});
