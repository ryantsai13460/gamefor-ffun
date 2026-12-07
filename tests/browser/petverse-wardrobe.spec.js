import { expect, test } from '@playwright/test';
import { preferencesKey, soloKey } from '../../assets/petverse/preferences.js';
import { createProgress } from '../../assets/petverse/model.js';

const game = '/assets/petverse/index.html';

for (const [label, viewport, hasTouch] of [
  ['desktop', { width: 1120, height: 820 }, false],
  ['short mobile', { width: 360, height: 600 }, true]
]) {
  test(`the embedded ${label} creator scrolls its visible actions into the Arcade viewport`, async ({ browser }) => {
    test.setTimeout(45_000);
    const context = await browser.newContext({ viewport, isMobile: hasTouch, hasTouch });
    try {
      await context.route('https://**/*', route => route.abort());
      const page = await context.newPage();
      await page.goto('/#play/petverse-online?view=embedded&start=1');
      const creator = page.frameLocator('iframe[title="Petverse Online"]').getByRole('dialog', { name: 'Create your explorer' });
      const skip = creator.getByRole('button', { name: 'Use default & play' });
      const save = creator.getByRole('button', { name: 'Save appearance' });
      await expect(creator).toBeVisible({ timeout: 20_000 });
      for (const control of [skip, save]) {
        await expect.poll(async () => {
          const box = await control.boundingBox();
          return Boolean(box && box.y >= 0 && box.y + box.height <= viewport.height + 1);
        }).toBe(true);
      }
      if (hasTouch) await skip.tap();
      else await skip.click();
      await expect(creator).toBeHidden();
      expect(await page.evaluate(key => JSON.parse(localStorage.getItem(key)).avatar.complete, preferencesKey)).toBe(true);
    } finally {
      await context.close();
    }
  });
}

test('a new explorer can preview, customize and keep an outfit', async ({ page }) => {
  test.setTimeout(75_000);
  await page.route('https://**/*', route => route.abort());
  await page.addInitScript(key => {
    if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify({
      graphics: { quality: 'low', particles: 'off', shadows: false, reducedMotion: true }
    }));
  }, preferencesKey);
  await page.goto(game);

  const creator = page.getByRole('dialog', { name: 'Create your explorer' });
  await expect(creator).toBeVisible({ timeout: 20_000 });
  await expect(creator.locator('.pv-wardrobe-presets .pv-wardrobe-outfit')).toHaveCount(12);
  const preview = creator.locator('.pv-wardrobe-stage');
  await expect(preview).toHaveAttribute('data-renderer', 'webgl');
  const canvas = preview.locator('canvas');
  const beginning = await canvas.screenshot();
  await creator.getByRole('button', { name: 'Rotate right' }).press('Enter');
  await creator.getByRole('button', { name: 'Zoom in' }).press('Enter');
  await expect.poll(async () => beginning.equals(await canvas.screenshot())).toBe(false);
  await creator.getByLabel('Preview motion').selectOption('run');
  const running = await canvas.screenshot();
  await expect.poll(async () => running.equals(await canvas.screenshot())).toBe(false);
  await creator.getByLabel('Preview motion').selectOption('idle');

  await creator.getByRole('button', { name: 'Randomize' }).click();
  await expect(creator.getByRole('button', { name: 'Wayfinder', exact: true })).toHaveAttribute('aria-pressed', 'false');
  const researcher = creator.getByRole('button', { name: 'Crystal Researcher', exact: true });
  await researcher.click();
  await expect(researcher).toHaveAttribute('aria-pressed', 'true');
  await creator.getByText('Customize features and colors').click();
  await creator.getByLabel('Skin tone').selectOption('moon');
  await creator.getByLabel('Hairstyle').selectOption('braids');
  await creator.getByLabel('Secondary color').selectOption('lilac');
  await expect(creator.getByText('Custom explorer', { exact: true })).toBeVisible();
  await creator.getByRole('button', { name: 'Save appearance', exact: true }).click();
  await expect(creator).toBeHidden();
  const appearance = await page.evaluate(key => JSON.parse(localStorage.getItem(key)).avatar, preferencesKey);
  expect(appearance).toMatchObject({ complete: true, skin: 'moon', hair: 'braids', top: 'lab', secondary: 'lilac' });

  await page.reload();
  await expect(creator).toHaveCount(0);
  const dock = page.getByRole('navigation', { name: 'Petverse menus' });
  await dock.getByRole('button', { name: 'More', exact: true }).click();
  const opener = page.getByRole('button', { name: 'Wardrobe', exact: true });
  await opener.click();
  const wardrobe = page.getByRole('dialog', { name: 'Wardrobe', exact: true });
  await wardrobe.getByText('Customize features and colors').click();
  await expect(wardrobe.getByLabel('Hairstyle')).toHaveValue('braids');
  await wardrobe.getByLabel('Hairstyle').selectOption('curls');
  await page.keyboard.press('Escape');
  await expect(wardrobe).toBeHidden();
  await expect(opener).toBeFocused();
  expect(await page.evaluate(key => JSON.parse(localStorage.getItem(key)).avatar, preferencesKey)).toEqual(appearance);
});

test('a returning mobile player can open Wardrobe without losing completed achievements', async ({ browser }) => {
  test.setTimeout(60_000);
  const context = await browser.newContext({ viewport: { width: 320, height: 650 }, isMobile: true, hasTouch: true });
  try {
    const page = await context.newPage();
    await page.route('https://**/*', route => route.abort());
    const save = createProgress();
    save.stats.giantCrystalsBroken = 10;
    await page.addInitScript(({ save, soloKey, preferencesKey }) => {
      if (!localStorage.getItem(soloKey)) localStorage.setItem(soloKey, JSON.stringify(save));
      if (!localStorage.getItem(preferencesKey)) localStorage.setItem(preferencesKey, JSON.stringify({
        guide: { mode: 'free' }, graphics: { quality: 'low', particles: 'off', shadows: false, reducedMotion: true }
      }));
    }, { save, soloKey, preferencesKey });
    await page.goto(game);
    await expect(page.getByRole('dialog', { name: 'Create your explorer' })).toHaveCount(0);
    await page.getByRole('navigation', { name: 'Petverse menus' }).getByRole('button', { name: 'More', exact: true }).tap();
    await page.getByRole('button', { name: 'Wardrobe', exact: true }).tap();
    const wardrobe = page.getByRole('dialog', { name: 'Wardrobe', exact: true });
    const box = await wardrobe.boundingBox();
    expect(box.x + box.width).toBeLessThanOrEqual(320);
    expect(box.y + box.height).toBeLessThanOrEqual(650);
    await wardrobe.getByText('Achievement outfits').tap();
    await expect(wardrobe.getByRole('button', { name: /Survey Captain/ })).toBeDisabled();
    await wardrobe.getByRole('button', { name: 'Deep Crystal Miner' }).tap();
    await wardrobe.getByRole('button', { name: 'Save appearance' }).tap();
    await expect(wardrobe).toBeHidden();
    expect(await page.evaluate(key => JSON.parse(localStorage.getItem(key)).avatar, preferencesKey))
      .toMatchObject({ complete: true, top: 'vest', shoes: 'snow', primary: 'umber' });
  } finally {
    await context.close();
  }
});
