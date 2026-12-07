import { expect, test } from '@playwright/test';
import { createProgress, EGGS, hatchOdds } from '../../assets/petverse/model.js';
import { preferencesKey, soloKey } from '../../assets/petverse/preferences.js';

const root = '/#play/petverse-online?start=1&view=embedded';
const gameFrame = page => page.frameLocator('iframe[title="Petverse Online"]');
const button = (scope, name) => scope.getByRole('button', { name, exact: true });
const egg = EGGS.find(item => item.id === 'sunmeadow');

test.use({ launchOptions: { executablePath: process.env.ARCADE_CHROMIUM || undefined,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] } });

function sectionRoll(list, id, key = 'id') {
  const weight = list.reduce((total, item) => total + item.weight, 0);
  let subtotal = 0;
  for (const item of list) {
    if (item[key] === id) return (subtotal + item.weight * .5) / weight;
    subtotal += item.weight;
  }
  throw new Error('Missing hatch fixture entry ' + id);
}

async function start(page, { reducedMotion = false, reducedEffects = false, pauseOnOpen = false, skipCommon = false, planned = [
  ['twigpup', 'normal'], ['thimblehare', 'shiny'], ['budfinch', 'chrome'], ['puddlepop', 'chromatic']
] } = {}) {
  const progress = createProgress();
  progress.xp = 145;
  progress.wallet.sunbeams = 800;
  progress.farming.enabled = false;
  progress.upgrades.multiHatch = 1;
  const odds = hatchOdds(progress, egg.id);
  const rolls = planned.flatMap(([id, variant]) => [sectionRoll(odds.pool, id, 'speciesId'), sectionRoll(odds.variants, variant)]);
  await page.route('https://**/*', request => request.abort());
  await page.addInitScript(({ progress, preferencesKey, soloKey, reducedMotion, reducedEffects, pauseOnOpen, skipCommon, rolls }) => {
    if (!location.pathname.endsWith('/petverse/index.html')) return;
    if (!localStorage.getItem(soloKey)) localStorage.setItem(soloKey, JSON.stringify(progress));
    localStorage.setItem(preferencesKey, JSON.stringify({ graphics: { quality: 'low', resolution: .25, antiAliasing: false,
      particles: 'low', reducedMotion, reducedEffects },
      audio: { enableAmbient: false, enableMusic: false }, reveal: { skipCommon } }));
    window.__hatchRolls = rolls;
    window.__hatchPhases = [];
    let sawFirstShell = false;
    new MutationObserver(records => {
      for (const { target } of records) {
        if (!target.matches('.pv-hatch-cinematic')) continue;
        window.__hatchPhases.push(target.dataset.phase);
        if (target.dataset.phase !== 'shell' || sawFirstShell) continue;
        sawFirstShell = true;
        if (pauseOnOpen) [...target.querySelectorAll('button')].find(button => button.textContent === 'Pause animation').click();
      }
    }).observe(document, { attributes: true, subtree: true, attributeFilter: ['data-phase'] });
  }, { progress, preferencesKey, soloKey, reducedMotion, reducedEffects, pauseOnOpen, skipCommon, rolls });
  // Keep the shared hatch rules, spending and inventory writes. Fix only the species and variant draws.
  await page.route('**/petverse/model.js?*', async request => {
    const response = await request.fetch();
    const source = (await response.text()).replace('export function applyAction(', 'function applyActualAction(');
    await request.fulfill({ response, body: source + `
      export function applyAction(progress, action, options) {
        if (action.type === 'hatch' && action.mode === 'manual') options = { ...options, random: () => window.__hatchRolls.shift() };
        return applyActualAction(progress, action, options);
      }` });
  });
  await page.goto(root);
  const frame = gameFrame(page);
  await expect(frame.locator('.pv-world canvas')).toBeVisible({ timeout: 45_000 });
  return { frame, planned, progress };
}

const save = frame => frame.locator('#petverse').evaluate((_, key) => JSON.parse(localStorage.getItem(key)), soloKey);

async function openResult(page, { forms, source = 'egg', reducedMotion = false }) {
  await page.route('**/standalone-hatch-result', route => route.fulfill({
    contentType: 'text/html', body: '<link rel="stylesheet" href="/assets/petverse/hatch-reveal.css"><main></main>'
  }));
  await page.goto('/standalone-hatch-result');
  await page.evaluate(async ({ forms, source, reducedMotion }) => {
    const { openHatchReveal } = await import('/assets/petverse/hatch-reveal.js');
    const { EGGS, PETS, VARIANTS } = await import('/assets/petverse/model.js');
    const el = (tag, className = '', text = '') => {
      const node = document.createElement(tag);
      node.className = className;
      node.textContent = text;
      return node;
    };
    const button = (label, handler) => {
      const node = el('button', '', label);
      node.addEventListener('click', handler);
      return node;
    };
    window.hatchCues = [];
    openHatchReveal(document.querySelector('main'), { el, button, source, reducedMotion,
      egg: source === 'egg' ? EGGS.find(row => row.id === 'sunmeadow') : undefined,
      entries: forms.map(([speciesId, id, isNew]) => {
        const species = PETS.find(item => item.id === speciesId);
        return { species, pet: { variant: id }, variant: VARIANTS.find(form => form.id === id).name,
          rarity: species.rarity, appearanceDiscovered: isNew };
      }),
      graphics: { quality: 'low' }, onSound: cue => window.hatchCues.push(cue) });
  }, { forms, source, reducedMotion });
  return page.getByRole('dialog');
}

test('three physical eggs open and reveal exactly the awarded normal, shiny and metallic companions', async ({ page }) => {
  test.setTimeout(90_000);
  const pageErrors = [];
  page.on('pageerror', error => pageErrors.push(error.message));
  const { frame, planned, progress } = await start(page);
  await button(frame, 'Hatch three Sunmeadow Eggs').press('Enter');
  const reveal = frame.getByRole('dialog', { name: 'Sunmeadow Egg' });
  const stage = reveal.locator('.pv-hatch-stage');
  await expect(stage).toHaveAttribute('data-renderer', 'webgl', { timeout: 15_000 });
  await expect(reveal).toHaveAttribute('data-egg-family', 'forest');
  await expect(reveal).toHaveAttribute('data-hatch-kind', 'shiny');
  await expect(reveal).toHaveAttribute('data-phase', 'revealed', { timeout: 15_000 });
  const phases = await reveal.evaluate(() => window.__hatchPhases);
  expect(phases).toEqual(['shell', 'cracking', 'opening', 'emerging', 'revealed']);
  const shown = reveal.locator('.pv-hatch-cinematic-results > li');
  await expect(shown).toHaveCount(3);
  for (const [index, [id, variant]] of planned.slice(0, 3).entries()) {
    await expect(shown.nth(index)).toHaveAttribute('data-species-id', id);
    await expect(shown.nth(index)).toHaveAttribute('data-variant', variant);
  }
  await expect(shown.nth(1)).toContainText('Shiny');
  await expect(shown.nth(1)).toContainText('New form discovered');
  await expect(shown.nth(2)).toContainText('Chrome');
  await expect(shown.nth(2)).not.toContainText('Chromatic');
  await expect(stage).toHaveAttribute('data-focus', '2');
  expect((await save(frame)).wallet.sunbeams).toBe(progress.wallet.sunbeams - 3 * egg.cost);
  await button(reveal, 'Return to Petverse').press('Enter');
  await expect(frame.locator('.pv-hatch-cinematic')).toHaveCount(0, { timeout: 15_000 });

  await expect.poll(async () => Date.now() >= (await save(frame)).hatchReadyAt).toBe(true);
  await button(frame, 'Hatch Sunmeadow Egg').click();
  await expect.poll(async () => (await save(frame)).hatchHistory[0]?.pets[0]?.variant).toBe('chromatic');
  await expect(reveal).toBeVisible({ timeout: 15_000 });
  await page.keyboard.press('Escape');
  await expect(reveal).toBeHidden({ timeout: 15_000 });
  const after = await save(frame);
  expect(after.hatchHistory[0].pets[0]).toMatchObject({ speciesId: 'puddlepop', variant: 'chromatic' });
  expect(after.wallet.sunbeams).toBe(progress.wallet.sunbeams - 4 * egg.cost);
  await button(frame, 'Replay 3D hatch').press('Enter');
  await expect(reveal).toHaveAttribute('data-hatch-kind', 'chromatic');
  await expect(reveal.locator('[data-variant="chromatic"]')).toBeVisible({ timeout: 10_000 });
  await expect(reveal.getByRole('heading', { name: 'Puddlepop', exact: true })).toBeVisible();
  await button(reveal, 'Return to Petverse').press('Enter');
  await expect(reveal).toBeHidden();
  expect(await save(frame)).toEqual(after);
  expect(pageErrors).toEqual([]);
});

test('both groups of three metal tiers display the physical hatch and saved companions', async ({ page }) => {
  test.setTimeout(150_000);
  await page.setViewportSize({ width: 980, height: 720 });
  const pageErrors = [];
  page.on('pageerror', error => pageErrors.push(error.message));
  const planned = [['twigpup', 'chrome'], ['thimblehare', 'chrome'], ['budfinch', 'gold'],
    ['puddlepop', 'diamond'], ['mosswhisker', 'obsidian'], ['plumhop', 'titanium']];
  const { frame, progress } = await start(page, { planned, pauseOnOpen: true });
  const reveal = frame.getByRole('dialog', { name: 'Sunmeadow Egg' });
  const stage = reveal.locator('.pv-hatch-stage');
  const canvas = stage.locator('canvas');

  for (const [batch, featured] of ['gold', 'titanium'].entries()) {
    await button(frame, 'Hatch three Sunmeadow Eggs').press('Enter');
    await expect(stage).toHaveAttribute('data-renderer', 'webgl', { timeout: 20_000 });
    await expect(reveal).toHaveAttribute('data-hatch-kind', featured === 'titanium' ? 'titanium' : 'metallic');
    await expect(reveal).toHaveAttribute('data-hatch-material', featured);
    if (batch === 0) {
      await expect(reveal).toHaveAttribute('data-paused', 'true');
      await expect(reveal.getByRole('status')).toContainText('paused');
      const pose = await reveal.getAttribute('data-phase');
      const paused = await canvas.screenshot();
      expect(await reveal.getAttribute('data-phase')).toBe(pose);
      await button(reveal, 'Resume animation').press('Enter');
      await expect(reveal).toHaveAttribute('data-phase', 'revealed', { timeout: 15_000 });
      expect((await canvas.screenshot()).equals(paused)).toBe(false);
    } else {
      await button(reveal, 'Skip hatch animation').click();
      await expect(reveal).toHaveAttribute('data-phase', 'revealed');
    }
    await expect(stage).toHaveAttribute('data-focus', '3');
    await expect(reveal.locator('.pv-hatch-spotlight')).toHaveText(new RegExp(featured + ' discovery', 'i'));
    const cards = reveal.locator('.pv-hatch-cinematic-results > li');
    for (const [index, [speciesId, variant]] of planned.slice(batch * 3, batch * 3 + 3).entries()) {
      const card = cards.nth(index);
      await expect(card).toHaveAttribute('data-species-id', speciesId);
      await expect(card).toHaveAttribute('data-variant', variant);
      await expect(card).toHaveAttribute('data-kind', variant === 'titanium' ? 'titanium' : 'metallic');
      await expect(card).not.toContainText('Chromatic');
      await card.getByRole('button').click();
      await expect(stage).toHaveAttribute('data-focus', String(index + 1));
    }
    const state = await save(frame);
    expect(state.hatchHistory[0].pets.map(pet => [pet.speciesId, pet.variant])).toEqual(planned.slice(batch * 3, batch * 3 + 3));
    expect(state.wallet.sunbeams).toBe(progress.wallet.sunbeams - 3 * (batch + 1) * egg.cost);
    await button(reveal, 'Return to Petverse').click();
  }
  expect(pageErrors).toEqual([]);
});

test('mobile Chromatic results remain readable without effects or a WebGL context', async ({ page }) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 360, height: 760 });
  const { frame } = await start(page, { reducedMotion: true, reducedEffects: true, planned: [['thimblehare', 'chromatic']] });
  await button(frame, 'Hatch Sunmeadow Egg').press('Enter');
  const reveal = frame.getByRole('dialog', { name: 'Sunmeadow Egg' });
  await expect(reveal).toHaveCount(0);
  await button(frame, 'View 3D hatch results').press('Enter');
  const stage = reveal.locator('.pv-hatch-stage');
  await expect(stage).toHaveAttribute('data-renderer', 'webgl', { timeout: 20_000 });
  await expect(reveal).toHaveAttribute('data-phase', 'revealed');
  await expect(reveal.locator('.pv-hatch-spotlight')).toHaveText('Chromatic discovery');
  await expect(button(reveal, 'Pause animation')).toHaveCount(0);
  expect((await reveal.boundingBox()).width).toBeLessThanOrEqual(360);
  const state = await save(frame);
  const contextLost = await stage.locator('canvas').evaluate(canvas => {
    const extension = canvas.getContext('webgl2')?.getExtension('WEBGL_lose_context');
    extension?.loseContext();
    return Boolean(extension);
  });
  expect(contextLost).toBe(true);
  await expect(stage).toBeHidden();
  await expect(reveal.locator('[data-variant="chromatic"]')).toBeVisible();
  await button(reveal, 'Return to Petverse').click();
  expect(await save(frame)).toEqual(state);
});

test('Titanium keeps bright blue highlights through result inspection and honors reduced effects', async ({ page }) => {
  test.setTimeout(70_000);
  await page.route('**/hatch-light-test', route => route.fulfill({
    contentType: 'text/html', body: '<link rel="stylesheet" href="/assets/petverse/hatch-reveal.css"><main></main>'
  }));
  await page.goto('/hatch-light-test');

  const lightScores = [];
  for (const reducedEffects of [false, true]) {
    await page.evaluate(async muted => {
      const { openHatchReveal } = await import('/assets/petverse/hatch-reveal.js');
      const { EGGS, PETS } = await import('/assets/petverse/model.js');
      const egg = EGGS.find(row => row.id === 'sunmeadow');
      const species = PETS.find(row => row.id === 'twigpup');
      const el = (tag, className = '', text = '') => {
        const node = document.createElement(tag);
        node.className = className;
        node.textContent = text;
        return node;
      };
      const labelButton = (label, handler) => {
        const node = el('button', '', label);
        node.onclick = handler;
        return node;
      };
      openHatchReveal(document.querySelector('main'), { el, button: labelButton, egg,
        entries: [{ species, pet: { variant: 'titanium' }, variant: 'Titanium', rarity: 'Common' }],
        effects: !muted, graphics: { reducedEffects: muted, quality: 'low' } });
    }, reducedEffects);

    const reveal = page.getByRole('dialog', { name: 'Sunmeadow Egg' });
    await expect(reveal).toHaveAttribute('data-hatch-light', 'titanium');
    await button(reveal, 'Skip hatch animation').click();
    await expect(reveal.locator('.pv-hatch-spotlight')).toHaveText('Titanium discovery');
    const canvas = reveal.locator('canvas');
    await expect(canvas).toBeVisible();
    const pixels = await canvas.screenshot();
    lightScores.push(await page.evaluate(async base64 => {
      const image = new Image();
      image.src = 'data:image/png;base64,' + base64;
      await image.decode();
      const canvas = document.createElement('canvas');
      canvas.width = 100;
      canvas.height = 60;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(image, 0, 0, 100, 60);
      const { data } = ctx.getImageData(28, 9, 44, 43);
      let score = 0;
      for (let i = 0; i < data.length; i += 4) score += data[i + 2];
      return score * 4 / data.length;
    }, pixels.toString('base64')));
    await button(reveal, 'Return to Petverse').click();
    await expect(reveal).toHaveCount(0);
  }
  expect(lightScores[0]).toBeGreaterThan(lightScores[1] + 12);
});

test('a reduced-motion Giant Crystal reward opens immediately as still 3D', async ({ page }) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 390, height: 840 });
  const reveal = await openResult(page, { forms: [['twigpup', 'giant', true]], source: 'giant-crystal', reducedMotion: true });
  await expect(reveal).toHaveAttribute('data-hatch-source', 'giant-crystal');
  await expect(reveal.getByRole('heading', { name: 'Giant Crystal breakthrough' })).toBeVisible();
  await expect(reveal.locator('.pv-hatch-stage')).toHaveAttribute('data-renderer', 'webgl', { timeout: 20_000 });
  await expect(reveal).toHaveAttribute('data-phase', 'revealed');
  await expect(reveal).toHaveAttribute('data-hatch-size', 'giant');
  await expect(reveal.getByRole('heading', { name: 'Twigpup', exact: true })).toBeVisible();
  await expect(reveal.locator('[data-variant="giant"]')).toBeVisible();
  await expect(reveal.locator('[data-variant="giant"]')).toContainText('New form discovered');
  await expect(button(reveal, 'Pause animation')).toHaveCount(0);
  const box = await reveal.boundingBox();
  expect(box.width).toBeLessThanOrEqual(390);
  await button(reveal, 'Return to Petverse').press('Enter');
  await expect(reveal).toHaveCount(0);
  expect(await page.evaluate(() => window.hatchCues)).toEqual(['giantReveal']);
});

test('mixed result inspection spotlights Giant Titanium while Giant Chromatic stays distinct', async ({ page }) => {
  test.setTimeout(90_000);
  const renderingErrors = [];
  page.on('console', message => {
    if (message.type() === 'error' && /THREE\.WebGLProgram|Shader Error/i.test(message.text())) renderingErrors.push(message.text());
  });
  await page.setViewportSize({ width: 420, height: 800 });
  const forms = [['budfinch', 'giant-chromatic'], ['puddlepop', 'giant-titanium'], ['twigpup', 'normal']];
  const reveal = await openResult(page, { forms });
  const stage = reveal.locator('.pv-hatch-stage');
  await expect(reveal).toHaveAttribute('data-hatch-size', 'giant');
  await expect(reveal).toHaveAttribute('data-hatch-light', 'titanium');
  await expect(stage).toHaveAttribute('data-renderer', 'webgl', { timeout: 20_000 });
  await expect(reveal).toHaveAttribute('data-phase', 'revealed', { timeout: 20_000 });
  await expect(stage).toHaveAttribute('data-focus', '2');
  await expect(reveal.locator('.pv-hatch-spotlight')).toHaveText('Giant Titanium discovery');
  await expect(reveal.locator('[data-variant="giant-titanium"]')).not.toContainText('Chromatic');
  await expect(reveal.locator('[data-variant="giant-chromatic"]')).toContainText('Giant Chromatic');
  const giant = button(reveal, 'Show Puddlepop (Giant Titanium), result 2');
  await expect(giant).toHaveAttribute('aria-pressed', 'true');
  const colossalShot = await stage.locator('canvas').screenshot();
  await button(reveal, 'Show Twigpup (Normal), result 3').click();
  await expect(stage).toHaveAttribute('data-focus', '3');
  await expect(giant).toHaveAttribute('aria-pressed', 'false');
  expect((await stage.locator('canvas').screenshot()).equals(colossalShot)).toBe(false);
  expect(await reveal.evaluate(node => node.scrollWidth)).toBeLessThanOrEqual(420);
  await stage.locator('canvas').evaluate(canvas => canvas.dispatchEvent(new Event('webglcontextlost')));
  await expect(stage).toBeHidden();
  await expect(reveal.locator('[data-variant="giant-titanium"]')).toBeVisible();
  await expect(giant).toBeHidden();
  await button(reveal, 'Return to Petverse').press('Enter');
  expect(await page.evaluate(() => window.hatchCues)).toEqual(['titanium']);
  expect(renderingErrors).toEqual([]);
});

test('Shiny discovery plays its own cue, rotates the real model, and identifies the first form', async ({ page }) => {
  test.setTimeout(50_000);
  const reveal = await openResult(page, { forms: [['twigpup', 'shiny', true]] });
  const stage = reveal.locator('.pv-hatch-stage');
  await expect(stage).toHaveAttribute('data-renderer', 'webgl');
  await expect(reveal).toHaveAttribute('data-phase', 'revealed');
  await expect(reveal.locator('.pv-hatch-spotlight')).toHaveText('Shiny discovery');
  await expect(reveal.locator('[data-variant="shiny"]')).toContainText('New form discovered');
  const pause = button(reveal, 'Pause animation');
  await pause.click();
  const frame = stage.locator('canvas');
  const earlier = await frame.screenshot();
  await button(reveal, 'Resume animation').click();
  await expect.poll(async () => earlier.equals(await frame.screenshot())).toBe(false);
  expect(await page.evaluate(() => window.hatchCues)).toEqual(['shiny']);
  await button(reveal, 'Return to Petverse').click();
});

test('skipping ordinary hatches preserves an enabled Shiny discovery reveal', async ({ page }) => {
  test.setTimeout(90_000);
  const planned = [['twigpup', 'normal'], ['thimblehare', 'shiny']];
  const { frame } = await start(page, { planned, skipCommon: true });
  const hatch = button(frame, 'Hatch Sunmeadow Egg');
  const reveal = frame.getByRole('dialog', { name: 'Sunmeadow Egg' });
  await hatch.press('Enter');
  await expect.poll(async () => (await save(frame)).hatchHistory[0]?.pets[0]?.variant).toBe('normal');
  await expect(reveal).toHaveCount(0);
  await expect.poll(async () => Date.now() >= (await save(frame)).hatchReadyAt).toBe(true);
  await hatch.click();
  await expect.poll(async () => (await save(frame)).hatchHistory[0]?.pets[0]?.variant).toBe('shiny');
  await expect(reveal).toHaveAttribute('data-hatch-kind', 'shiny', { timeout: 15_000 });
  await button(reveal, 'Skip hatch animation').press('Enter');
  await expect(reveal.locator('.pv-hatch-spotlight')).toHaveText('Shiny discovery');
});
