import { expect, test } from '@playwright/test';
import { preferencesKey } from '../../assets/petverse/preferences.js';

const action = (scope, name) => scope.getByRole('button', { name, exact: true });

test('the opening plays real 3D scenes and returns focus without changing the adventure', async ({ page }) => {
  test.setTimeout(120_000);
  await page.route('https://**/*', request => request.abort());
  await page.addInitScript(key => {
    if (!location.pathname.endsWith('/petverse/index.html')) return;
    localStorage.setItem(key, JSON.stringify({
      graphics: { quality: 'low', reducedMotion: true, particles: 'off' }
    }));
    window.observedOpeningNotes = [];
    window.AudioContext = class extends window.AudioContext {
      constructor() {
        super();
        this.notes = [];
        window.observedOpeningNotes.push(this.notes);
      }
      createOscillator() {
        const voice = super.createOscillator();
        const start = voice.start.bind(voice);
        voice.start = time => {
          this.notes.push(voice.frequency.value);
          start(time);
        };
        return voice;
      }
    };
  }, preferencesKey);
  await page.goto('/#play/petverse-online?start=1&view=embedded');
  const game = page.frameLocator('iframe[title="Petverse Online"]');
  const welcome = action(game, 'Watch opening');
  await expect(welcome).toBeVisible({ timeout: 35_000 });
  await welcome.press('Enter');
  const movie = game.getByRole('dialog', { name: 'The Fractured Wayline' });
  const stage = movie.locator('.pv-opening-stage');
  const canvas = stage.locator('canvas');
  const balance = game.locator('[data-currency="sunbeams"] strong');
  await expect(stage).toHaveAttribute('data-renderer', 'webgl', { timeout: 30_000 });
  const openingGold = await balance.textContent();
  await expect(movie.getByText('The Wayline', { exact: true })).toBeVisible();
  await expect(movie.getByText(/largest companions listened/)).toBeVisible();
  await expect(action(movie, 'Pause')).toBeHidden();
  const firstFrame = await canvas.screenshot();

  await action(movie, 'Next scene').press('Enter');
  await expect(movie.getByText(/central crystal shattered/)).toBeVisible();
  const fracture = await canvas.screenshot();
  expect(firstFrame.equals(fracture)).toBe(false);
  await action(movie, 'Next scene').press('Enter');
  await expect(movie.getByText(/This Twigpup still hears the crystals/)).toBeVisible();
  expect(fracture.equals(await canvas.screenshot())).toBe(false);
  await action(movie, 'Turn on music').press('Enter');
  await expect(action(movie, 'Mute music')).toBeVisible();
  const notes = await canvas.evaluate(() => window.observedOpeningNotes.at(-1));
  expect(notes.map(Math.round)).toEqual([262, 392, 523, 659, 587, 784]);
  await action(movie, 'Mute music').press('Enter');
  await expect(action(movie, 'Turn on music')).toBeVisible();
  await expect(balance).toHaveText(openingGold);

  await page.keyboard.press('Escape');
  await expect(movie).toHaveCount(0);
  await expect(welcome).toBeFocused();
  await expect(game.getByText('Welcome to Sunstep', { exact: true })).toBeVisible();

  await game.getByRole('navigation', { name: 'Petverse menus' }).getByRole('button', { name: 'Settings', exact: true }).press('Enter');
  await action(game, 'Graphics').press('Enter');
  await game.getByRole('checkbox', { name: 'Reduced motion', exact: true }).uncheck();
  await action(game, 'General').press('Enter');
  await action(game, 'Watch opening').press('Enter');
  await expect(movie.getByText('The Wayline', { exact: true })).toBeVisible();
  await expect(action(movie, 'Pause')).toBeVisible();
  const initial = await canvas.screenshot();
  await expect.poll(async () => initial.equals(await canvas.screenshot()), { timeout: 8000 }).toBe(false);
  await action(movie, 'Pause').press('Enter');
  await expect(action(movie, 'Resume')).toBeVisible();
  await action(movie, 'Skip opening').press('Enter');
  await expect(movie).toHaveCount(0);
  await expect(action(game, 'Watch opening')).toBeFocused();
});
