import { expect, test } from '@playwright/test';
import { openMoreMenu } from './petverse-menu.js';
import { createProgress } from '../../assets/petverse/model.js';
import { preferencesKey, soloKey } from '../../assets/petverse/preferences.js';
import { WINTER_BIOME } from '../../assets/petverse/winter-biome.js';

test.use({
  viewport: { width: 1260, height: 900 },
  launchOptions: {
    executablePath: process.env.ARCADE_CHROMIUM || undefined,
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
  }
});

test('the arcade travels into Winter Wonderland and finishes its quest using walks and interactions', async ({ page }) => {
  test.setTimeout(115_000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.route('https://**/*', route => route.abort());
  await page.route('**/petverse/world.js*', async route => {
    // Read the live position to drive keyboard inputs without changing physics or interaction handlers.
    const response = await route.fetch();
    const source = (await response.text()).replace('export function mountWorld(', 'function mountObservedWorld(');
    await route.fulfill({ response, body: source + `
      export function mountWorld(...args) {
        const world = mountObservedWorld(...args);
        window.readWinterPosition = () => world.getPosition();
        return world;
      }` });
  });
  const save = createProgress();
  save.farming.enabled = false;
  await page.addInitScript(({ save, soloKey, preferencesKey }) => {
    if (!location.pathname.endsWith('/petverse/index.html')) return;
    if (!localStorage.getItem(soloKey)) localStorage.setItem(soloKey, JSON.stringify(save));
    localStorage.setItem(preferencesKey, JSON.stringify({ graphics: { quality: 'low', particles: 'off', antiAliasing: false },
      audio: { enableMusic: false, enableAmbient: false } }));
  }, { save, soloKey, preferencesKey });

  await page.goto('/#play/petverse-online?start=1&view=embedded');
  const game = page.frameLocator('iframe[title="Petverse Online"]');
  const named = name => game.getByRole('button', { name, exact: true });
  const canvas = game.locator('.pv-world canvas');
  await expect(canvas).toBeVisible({ timeout: 25_000 });
  await named('Play Solo').click();
  await openMoreMenu(game, 'Seasonal Museum');
  await named('December — Winter Wonderland').click();
  await named('Visit Winter Wonderland').click();
  await expect(game.locator('.pv-world-label')).toHaveText('Winter Wonderland');
  const frame = page.frames().find(child => /\/petverse\/index\.html(?:\?|$)/.test(child.url()));
  expect(await frame.evaluate(() => window.readWinterPosition())).toEqual(WINTER_BIOME.arrival);

  async function walk(key, axis, target, negative) {
    await canvas.focus();
    await page.keyboard.down(key);
    try {
      await frame.waitForFunction(({ axis, target, negative }) => {
        const at = window.readWinterPosition()[axis];
        return negative ? at <= target : at >= target;
      }, { axis, target, negative }, { timeout: 13_000 });
    } finally { await page.keyboard.up(key); }
    await expect(canvas).toHaveAttribute('data-player-motion', 'idle');
  }

  const stage = () => frame.evaluate(key => JSON.parse(localStorage.getItem(key)).seasonal.winterStage, soloKey);
  await walk('w', 'z', 81.22, true);
  await named('Talk to Tansy, village caretaker').click();
  await expect.poll(stage).toBe(1);

  await walk('a', 'x', 63.58, true);
  await walk('w', 'z', 76.72, true);
  const house = await frame.evaluate(() => window.readWinterPosition());
  expect(house.x).toBeGreaterThan(62.82);
  expect(house.x).toBeLessThan(63.65);
  expect(house.z).toBeLessThan(76.75);
  await walk('s', 'z', 80.55, false);
  await walk('d', 'x', 79.0, false);
  await walk('w', 'z', 79.08, true);
  await named('Talk to Rowan, reindeer keeper').click();
  await expect.poll(stage).toBe(2);

  await walk('a', 'x', 68.43, true);
  await walk('w', 'z', 67.73, true);
  await named('Restore the Winter Crystal').click();
  await expect.poll(stage).toBe(3);
  await walk('s', 'z', 77.75, false);
  await named('Talk to Tansy, village caretaker').click();
  await expect.poll(stage).toBe(4);
  const { wallet } = await frame.evaluate(key => JSON.parse(localStorage.getItem(key)), soloKey);
  expect(wallet.sunbeams).toBe(save.wallet.sunbeams + 120);
  expect(wallet.crystals).toBe(save.wallet.crystals + 5);
  expect(errors).toEqual([]);
});
