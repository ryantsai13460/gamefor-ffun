import { expect, test } from '@playwright/test';
import { ARMORY_BLACKSMITH, armoryItem } from '../../assets/petverse/armory.js';
import { createProgress } from '../../assets/petverse/model.js';
import { preferencesKey, soloKey } from '../../assets/petverse/preferences.js';

const button = (scope, name) => scope.getByRole('button', { name, exact: true });
const canvas = game => game.locator('.pv-world canvas');
const solo = game => canvas(game).evaluate((_, key) => JSON.parse(localStorage.getItem(key)), soloKey);
const recipe = armoryItem('trail-scarf');

test.use({
  viewport: { width: 1100, height: 830 },
  launchOptions: {
    executablePath: process.env.ARCADE_CHROMIUM || undefined,
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
  }
});

test('the Armory previews and crafts real gear and restores a saved wardrobe after a reload', async ({ page }) => {
  test.setTimeout(130_000);
  const progress = createProgress();
  progress.wallet.sunbeams = 200;
  progress.farming.enabled = false;
  await page.route('https://**/*', route => route.abort());
  await page.addInitScript(({ preferencesKey, progress, soloKey }) => {
    if (!location.pathname.endsWith('/petverse/index.html')) return;
    if (!localStorage.getItem(soloKey)) localStorage.setItem(soloKey, JSON.stringify(progress));
    if (!localStorage.getItem(preferencesKey)) localStorage.setItem(preferencesKey, JSON.stringify({
      graphics: { quality: 'low', reducedMotion: true, shadows: false, particles: 'off' },
      audio: { enableAmbient: false, enableMusic: false }
    }));
  }, { preferencesKey, progress, soloKey });

  // Place the save outside the doorway. The walk inside and the interaction still use the real scene.
  await page.route('**/petverse/world.js*', async route => {
    const response = await route.fetch();
    const source = (await response.text()).replace('export function mountWorld(', 'function mountArmoryTestWorld(');
    await route.fulfill({ response, body: source + `
      export function mountWorld(...args) {
        const world = mountArmoryTestWorld(...args);
        window.positionAtSmithDoor = () => world.setPosition({ x: ${ARMORY_BLACKSMITH.x}, z: 16.1, heading: 0 });
        return world;
      }` });
  });

  await page.goto('/#play/petverse-online?start=1&view=embedded');
  const game = page.frameLocator('iframe[title="Petverse Online"]');
  const menus = game.getByRole('navigation', { name: 'Petverse menus' });
  await expect(canvas(game)).toBeVisible({ timeout: 30_000 });
  await button(game, 'Play Solo').click();
  await button(menus, 'Pets').click();
  await button(game, 'Pet Armory').click();
  await expect(button(game, 'Craft Trail Scarf')).toBeDisabled();
  await button(game, 'Preview Trail Scarf').click();
  const studio = game.getByRole('dialog', { name: 'Twigpup' });
  const studioCanvas = studio.locator('canvas');
  await expect(studioCanvas).toBeVisible();
  await expect(button(studio, 'Front')).toBeEnabled();
  await expect(studio.getByLabel('Preview armor or equipment')).toHaveValue(recipe.id);
  const dressed = await studioCanvas.screenshot();
  await studio.getByLabel('Preview armor or equipment').selectOption('');
  expect((await studioCanvas.screenshot()).equals(dressed)).toBe(false);
  expect((await solo(game)).wallet.sunbeams).toBe(progress.wallet.sunbeams);
  await button(studio, 'Close creature inspection').click();
  await button(game, 'Close menu').click();

  await canvas(game).evaluate(() => window.positionAtSmithDoor());
  const surface = canvas(game);
  const bounds = await surface.boundingBox();
  const x = bounds.x + bounds.width * .28;
  const y = bounds.y + bounds.height * .47;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 31, y, { steps: 5 });
  await page.mouse.up();
  await surface.focus();
  await page.keyboard.down('KeyW');
  try {
    await expect(button(game, 'Talk to Blacksmith Rowan')).toBeEnabled({ timeout: 20_000 });
  } finally {
    await page.keyboard.up('KeyW');
  }
  await button(game, 'Talk to Blacksmith Rowan').click();
  await button(game, 'Craft Trail Scarf').click();
  await expect.poll(async () => (await solo(game)).wallet.sunbeams).toBe(progress.wallet.sunbeams - recipe.cost.sunbeams);
  await expect(button(game, 'Craft Trail Scarf')).toBeDisabled();
  await button(game, 'Preview Trail Scarf').click();
  await button(studio, 'Equip Trail Scarf').click();
  await expect(button(studio, 'Remove Trail Scarf')).toBeVisible();
  await expect.poll(async () => (await solo(game)).armory.loadouts['pet-1']?.chest).toBe(recipe.id);
  await button(studio, 'Close creature inspection').click();
  await button(game, 'Save wardrobe preset 1').click();
  await expect(button(game, 'Apply wardrobe preset 1')).toBeEnabled();
  await button(game, 'Preview Trail Scarf').click();
  await button(studio, 'Remove Trail Scarf').click();
  await expect(button(studio, 'Remove Trail Scarf')).toHaveCount(0);

  await page.reload();
  await expect(canvas(game)).toBeVisible({ timeout: 30_000 });
  await button(game, 'Play Solo').click();
  await button(menus, 'Pets').click();
  await button(game, 'Pet Armory').click();
  await button(game, 'Apply wardrobe preset 1').click();
  await expect.poll(async () => (await solo(game)).armory.loadouts['pet-1']?.chest).toBe(recipe.id);
  await button(menus, 'Pets').click();
  await button(game, 'Inspect Twigpup').click();
  await expect(button(studio, 'Remove Trail Scarf')).toBeVisible();
});
