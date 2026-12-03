import { expect, test } from '@playwright/test';
import { createProgress } from '../../assets/petverse/model.js';
import { GIANT_EGGS, GIANT_PETS } from '../../assets/petverse/giant-pets.js';
import { preferencesKey, soloKey } from '../../assets/petverse/preferences.js';
import { RESEARCH_NPCS, RESEARCH_REALM } from '../../assets/petverse/research-sites.js';

const outpost = RESEARCH_REALM;
const merchant = RESEARCH_NPCS.find(site => site.areaId === outpost.id);
const button = (scope, name) => scope.getByRole('button', { name, exact: true });

test.use({
  viewport: { width: 1040, height: 820 },
  launchOptions: {
    executablePath: process.env.ARCADE_CHROMIUM || undefined,
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
  }
});

test('the Atlas portal leads to Aetherwatch, its merchant and the paid Giant nursery', async ({ page }) => {
  test.setTimeout(100_000);
  const progress = createProgress();
  progress.xp = 12 * outpost.level * (outpost.level - 1);
  progress.rebirths = outpost.rebirths;
  progress.farming.enabled = false;
  progress.wallet.sunbeams = 18_000;
  await page.route('https://**/*', route => route.abort());
  await page.addInitScript(({ progress, preferencesKey, soloKey }) => {
    if (!location.pathname.endsWith('/petverse/index.html')) return;
    localStorage.setItem(soloKey, JSON.stringify(progress));
    localStorage.setItem(preferencesKey, JSON.stringify({
      graphics: { quality: 'low', reducedMotion: true, resolution: .12, shadows: false, particles: 'off' },
      audio: { enableMusic: false, enableAmbient: false }
    }));
  }, { progress, preferencesKey, soloKey });
  await page.route('**/petverse/world.js*', async route => {
    const response = await route.fetch();
    const source = (await response.text()).replace('export function mountWorld(', 'function mountObservedWorld(');
    await route.fulfill({ response, body: source + `
      export function mountWorld(...args) {
        const world = mountObservedWorld(...args);
        Object.defineProperty(window, '__outpostPose', { value: world.getPosition });
        return world;
      }` });
  });

  const game = page.frameLocator('iframe[title="Petverse Online"]');
  const canvas = game.locator('.pv-world canvas');
  const openAtlas = () => button(game.locator('.pv-header'), 'Open Dimension Atlas').click();
  const enter = async (destination) => {
    await openAtlas();
    await button(game.locator('.pv-atlas-dimensions'), destination.label).click();
    await button(game, 'Travel to ' + destination.label).click();
    await expect(game.locator('.pv-world-label')).toHaveText(destination.label);
  };
  const walk = async (axis, target) => {
    await canvas.focus();
    await expect(canvas).toBeFocused();
    const reached = await canvas.evaluate((element, { axis, target }) => new Promise(resolve => {
      const direction = Math.sign(target - window.__outpostPose()[axis]);
      const code = (axis === 'x' ? ['KeyA', 'KeyD'] : ['KeyW', 'KeyS'])[+(direction > 0)];
      const start = performance.now();
      element.dispatchEvent(new KeyboardEvent('keydown', { code, bubbles: true }));
      function step() {
        const pose = window.__outpostPose();
        if (direction * (target - pose[axis]) > .17 && performance.now() - start < 20_000) {
          requestAnimationFrame(step);
          return;
        }
        element.dispatchEvent(new KeyboardEvent('keyup', { code, bubbles: true }));
        resolve(pose);
      }
      requestAnimationFrame(step);
    }), { axis, target });
    expect(Math.abs(reached[axis] - target), JSON.stringify(reached)).toBeLessThan(.45);
  };

  await page.goto('/#play/petverse-online?start=1&view=embedded');
  await expect(canvas).toBeVisible({ timeout: 35_000 });
  await button(game, 'Play Solo').click();
  await enter(outpost);
  await button(game, 'Reset camera').click();
  await walk('z', outpost.z + 1.7);
  await walk('x', merchant.x + .1);
  await walk('z', merchant.z + 1.2);
  await expect(button(game, merchant.label)).toBeEnabled({ timeout: 15_000 });
  await button(game, merchant.label).click();
  await expect(game.getByRole('heading', { name: merchant.name, exact: true })).toBeVisible();
  const saved = () => canvas.evaluate((_, key) => JSON.parse(localStorage.getItem(key)), soloKey);
  await expect.poll(async () => (await saved()).researchHub.introduced).toContain(merchant.id);

  await button(game, 'Close menu').click();
  await openAtlas();
  const details = game.locator('.pv-atlas-details');
  await details.getByText('Find research and merchants', { exact: true }).click();
  await expect(details.getByText('Giant nursery · East of the central trail.', { exact: true })).toBeVisible();
  await expect(details.getByText('Endgame Merchant · West of the central trail.', { exact: true })).toBeVisible();
  await button(game, 'Close atlas').click();
  await walk('z', outpost.z + .9);
  await walk('x', outpost.egg.x);
  await walk('z', outpost.egg.z + 1.7);
  const [egg] = GIANT_EGGS;
  await button(game, egg.name).click();
  await button(game, 'Hatch ' + egg.name).click();
  await expect.poll(async () => (await saved()).wallet.sunbeams).toBe(progress.wallet.sunbeams - egg.cost);
  const hatched = (await saved()).inventory.find(pet => GIANT_PETS.some(species => species.id === pet.speciesId));
  expect(hatched?.variant).toBe('giant');
});
