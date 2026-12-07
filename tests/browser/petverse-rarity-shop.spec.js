import { expect, test } from '@playwright/test';
import { createProgress } from '../../assets/petverse/model.js';
import { preferencesKey, soloKey } from '../../assets/petverse/preferences.js';
import { RARITY_SHOP_UPGRADES } from '../../assets/petverse/rarity-shop.js';
import { RARITY_SHOP_SITE } from '../../assets/petverse/research-sites.js';

const shop = RARITY_SHOP_SITE;
const shinyLuck = RARITY_SHOP_UPGRADES.find(item => item.id === 'shinyLuck');
const button = (scope, name) => scope.getByRole('button', { name, exact: true });

test.use({
  viewport: { width: 1040, height: 820 },
  launchOptions: {
    executablePath: process.env.ARCADE_CHROMIUM || undefined,
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
  }
});

test('walking to Opal unlocks a rank purchase at the Shiny Upgrade Shop', async ({ page }) => {
  test.setTimeout(100_000);
  const progress = createProgress();
  progress.xp = 12 * 2;
  progress.wallet.sunbeams = shinyLuck.costs[0] + 42;
  progress.upgradeStones.mythical = 1;
  progress.farming.enabled = false;
  await page.route('https://**/*', route => route.abort());
  await page.addInitScript(({ progress, preferencesKey, soloKey }) => {
    if (!location.pathname.endsWith('/petverse/index.html')) return;
    localStorage.setItem(soloKey, JSON.stringify(progress));
    localStorage.setItem(preferencesKey, JSON.stringify({
      graphics: { quality: 'low', reducedMotion: true, resolution: .12, shadows: false, particles: 'off' },
      audio: { enableAmbient: false, enableMusic: false }
    }));
  }, { progress, preferencesKey, soloKey });
  await page.route('**/petverse/world.js*', async route => {
    const response = await route.fetch();
    const source = (await response.text()).replace('export function mountWorld(', 'function mountObservedWorld(');
    await route.fulfill({ response, body: source + `
      export function mountWorld(...args) {
        const world = mountObservedWorld(...args);
        Object.defineProperty(window, '__shopPose', { value: world.getPosition });
        return world;
      }` });
  });

  const game = page.frameLocator('iframe[title="Petverse Online"]');
  const canvas = game.locator('.pv-world canvas');
  const walk = async (axis, target, finalStep = false) => {
    await canvas.focus();
    await expect(canvas).toBeFocused();
    const reached = await canvas.evaluate((element, { axis, target }) => new Promise(resolve => {
      const direction = Math.sign(target - window.__shopPose()[axis]);
      const code = (axis === 'x' ? ['KeyA', 'KeyD'] : ['KeyW', 'KeyS'])[+(direction > 0)];
      const start = performance.now();
      element.dispatchEvent(new KeyboardEvent('keydown', { code: 'AltLeft', bubbles: true }));
      element.dispatchEvent(new KeyboardEvent('keydown', { code, bubbles: true }));
      function step() {
        const pose = window.__shopPose();
        if (direction * (target - pose[axis]) > .17 && performance.now() - start < 20_000) {
          requestAnimationFrame(step);
          return;
        }
        element.dispatchEvent(new KeyboardEvent('keyup', { code, bubbles: true }));
        element.dispatchEvent(new KeyboardEvent('keyup', { code: 'AltLeft', bubbles: true }));
        resolve(pose);
      }
      requestAnimationFrame(step);
    }), { axis, target });
    if (finalStep) expect(Math.hypot(reached.x - shop.x, reached.z - shop.z)).toBeLessThan(shop.radius);
    else expect(Math.abs(reached[axis] - target), JSON.stringify(reached)).toBeLessThan(.69);
  };

  await page.goto('/#play/petverse-online?start=1&view=embedded');
  await expect(canvas).toBeVisible({ timeout: 35_000 });
  await button(game, 'Play Solo').click();
  await button(game, 'Reset camera').click();
  await walk('z', 5.75);
  await walk('x', shop.x);
  await walk('z', shop.z + 1.55, true);
  const interaction = game.locator('.pv-interact').getByText(shop.label, { exact: true });
  await expect(interaction).toBeVisible({ timeout: 15_000 });
  await interaction.click();
  await expect(game.getByRole('heading', { name: 'Shiny Upgrade Shop', exact: true })).toBeVisible();
  await button(game, 'Buy Shiny Luck').click();
  const saved = () => canvas.evaluate((_, key) => JSON.parse(localStorage.getItem(key)), soloKey);
  await expect.poll(async () => (await saved()).upgrades.shinyLuck).toBe(1);
  expect((await saved()).wallet.sunbeams).toBe(42);
  expect((await saved()).upgradeStones.mythical).toBe(0);
});
