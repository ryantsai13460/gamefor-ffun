import { expect, test } from '@playwright/test';

test('Overworld habitats change the native soundtrack and preserve independent sound switches', async ({ page }) => {
  test.setTimeout(35_000);
  await page.route('**/assets/petverse/audio-test.html', route => route.fulfill({
    contentType: 'text/html',
    body: '<button type="button">Start audio</button>'
  }));
  await page.goto('/assets/petverse/audio-test.html');
  await page.evaluate(async () => {
    const { createSound } = await import('/assets/petverse/sound.js');
    const notes = [];
    const winds = [];
    const NativeAudioContext = window.AudioContext;
    function observe(target, name, receive) {
      const original = target[name].bind(target);
      target[name] = (value, ...args) => {
        receive(value);
        return original(value, ...args);
      };
    }
    window.AudioContext = class extends NativeAudioContext {
      createOscillator() {
        const source = super.createOscillator();
        observe(source.frequency, 'setValueAtTime', frequency => {
          notes.push(Math.round(69 + 12 * Math.log2(frequency / 440)));
        });
        return source;
      }
      createBiquadFilter() {
        const filter = super.createBiquadFilter();
        observe(filter.frequency, 'setTargetAtTime', frequency => winds.push(frequency));
        return filter;
      }
    };
    const sound = createSound();
    sound.configure({ enableAmbient: false });
    sound.setHabitat('blossom-gardens');
    window.audioTest = { sound, notes, winds };
    document.querySelector('button').addEventListener('click', async () => {
      document.body.dataset.audio = await sound.unlock() ? 'running' : 'unavailable';
    });
  });
  await page.getByRole('button', { name: 'Start audio' }).click();
  await expect(page.locator('body')).toHaveAttribute('data-audio', 'running');
  const notes = () => page.evaluate(() => window.audioTest.notes.slice());
  expect((await notes())[0]).toBe(53);

  await page.evaluate(() => {
    const { sound, notes } = window.audioTest;
    notes.length = 0;
    sound.configure({ enableMusic: false, enableAmbient: true });
    sound.setHabitat('emerald-jungle');
  });
  await expect.poll(notes, { timeout: 7_000 }).toEqual([73, 74]);

  const firstNotes = [];
  for (const [id, expectedWind] of [['amber-desert', 790], ['frostveil-mountains', 1260]]) {
    await page.evaluate(id => {
      const { sound, notes } = window.audioTest;
      notes.length = 0;
      sound.configure({ enableAmbient: false });
      sound.setHabitat(id);
      sound.configure({ enableMusic: true });
    }, id);
    await expect.poll(async () => (await notes()).length, { timeout: 7_000 }).toBeGreaterThan(0);
    firstNotes.push((await notes())[0]);
    expect(await page.evaluate(() => window.audioTest.winds.at(-1))).toBe(expectedWind);
  }
  expect(firstNotes).toEqual([45, 47]);

  const strike = await page.evaluate(() => {
    const { sound, notes } = window.audioTest;
    notes.length = 0;
    sound.configure({ enableMusic: false, enableCrystalHits: false });
    sound.play('crystalHit');
    sound.play('crystalBreak');
    const result = notes.slice();
    sound.destroy();
    return result;
  });
  expect(strike).toEqual([49, 64, 78]);
});
