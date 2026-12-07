import { expect, test } from '@playwright/test';
import { openMoreMenu } from './petverse-menu.js';
import { preferencesKey, soloKey } from '../../assets/petverse/preferences.js';
import { STORY_POSTS, STORY_QUESTS } from '../../assets/petverse/story.js';

const route = '/#play/petverse-online?start=1&view=embedded';
const frame = page => page.frameLocator('iframe[title="Petverse Online"]');
const canvas = game => game.locator('.pv-world canvas');
const control = (game, name) => game.getByRole('button', { name, exact: true });
const dialogue = game => game.getByRole('dialog', { name: 'Professor Pebble' });
const questId = 'signal-under-sunstep';
const quest = STORY_QUESTS.find(entry => entry.id === questId);
const pebble = STORY_POSTS.find(entry => entry.id === 'professor-pebble');

test.use({
  viewport: { width: 1120, height: 820 },
  launchOptions: {
    executablePath: process.env.ARCADE_CHROMIUM || undefined,
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
  }
});

async function openNewGame(page) {
  await page.route('https://**/*', request => request.abort());
  await page.addInitScript(({ preferencesKey, soloKey }) => {
    if (!location.pathname.endsWith('/petverse/index.html')) return;
    if (!localStorage.getItem(preferencesKey)) localStorage.setItem(preferencesKey, JSON.stringify({
      graphics: { quality: 'low', particles: 'off', antiAliasing: false, resolution: .2 },
      audio: { enableAmbient: false, enableMusic: false }, reveal: { animations: false }
    }));
    const writes = [];
    const setItem = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      setItem.call(this, key, value);
      if (key === soloKey) writes.push(JSON.parse(value));
    };
    Object.defineProperty(window, 'observedStorySaves', { value: writes });
  }, { preferencesKey, soloKey });

  await page.route('**/petverse/world.js*', async request => {
    const response = await request.fetch();
    const source = (await response.text()).replace('export function mountWorld(', 'function mountObservedWorld(');
    await request.fulfill({ response, body: source + `
      export function mountWorld(...args) {
        const world = mountObservedWorld(...args);
        window.readStoryPlayerPosition = () => world.getPosition();
        return world;
      }` });
  });
  await page.goto(route);
  await page.locator('iframe[title="Petverse Online"]').scrollIntoViewIfNeeded();
  const game = frame(page);
  const creator = game.getByRole('dialog', { name: 'Create your explorer' });
  await control(creator, 'Use default & play').click({ timeout: 20_000 });
  await expect(canvas(game)).toBeVisible({ timeout: 30_000 });
  await expect(game.locator('.pv-world-message')).toBeHidden({ timeout: 20_000 });
  return game;
}

function save(game) {
  return canvas(game).evaluate((_, key) => JSON.parse(localStorage.getItem(key)), soloKey);
}

function objective(game, name) {
  return expect(game.locator('.pv-story-hud strong')).toHaveText(name, { timeout: 15_000 });
}

function position(game) {
  return canvas(game).evaluate(() => window.readStoryPlayerPosition());
}

async function holdUntil(page, keys, condition) {
  for (const key of keys) await page.keyboard.down(key);
  try {
    await condition();
  } finally {
    for (const key of keys.toReversed()) await page.keyboard.up(key);
  }
}

async function walkAxis(page, game, axis, target, tolerance = .6) {
  const initial = (await position(game))[axis];
  if (Math.abs(initial - target) < tolerance) return;
  const sign = Math.sign(target - initial);
  const key = axis === 'x' ? (sign > 0 ? 'KeyD' : 'KeyA') : (sign > 0 ? 'KeyS' : 'KeyW');
  await holdUntil(page, [key], () => expect.poll(async () => sign * (target - (await position(game))[axis]),
    { timeout: 7000, intervals: [60, 85, 120] }).toBeLessThan(tolerance));
}

test('Guided Mode observes native movement and camera controls and restores its exact step', async ({ page }) => {
  test.setTimeout(95_000);
  const game = await openNewGame(page);
  await objective(game, 'Welcome to Sunstep');
  await control(game, 'Guided Mode').click();
  await objective(game, 'Take your first steps');
  await canvas(game).focus();
  await holdUntil(page, ['KeyA'], () => objective(game, 'Try sprinting'));
  await holdUntil(page, ['Control', 'ArrowRight'], () => objective(game, 'Jump'));
  await page.keyboard.press('Space');
  await objective(game, 'Look around');

  const bounds = await canvas(game).boundingBox();
  const x = bounds.x + bounds.width * .63;
  const y = bounds.y + bounds.height * .48;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 76, y + 12, { steps: 6 });
  await page.mouse.up();
  await objective(game, 'Try Shift Lock');
  await canvas(game).focus();
  await page.keyboard.press('Shift');
  await expect.poll(() => canvas(game).evaluate(element => element.ownerDocument.pointerLockElement === element)).toBe(true);
  await objective(game, 'Meet Professor Pebble');
  await page.keyboard.press('Escape');
  await expect.poll(() => canvas(game).evaluate(element => element.ownerDocument.pointerLockElement === null)).toBe(true);
  await page.reload();
  await expect(canvas(game)).toBeVisible({ timeout: 30_000 });
  await objective(game, 'Meet Professor Pebble');
  await control(game, 'Skip step').click();
  await objective(game, 'Hatch a companion');

  await openMoreMenu(game, 'Settings', true);
  await control(game, 'Guided Mode').press('Enter');
  await control(game, 'Restart tutorial').press('Enter');
  await objective(game, 'Take your first steps');
  await openMoreMenu(game, 'Settings', true);
  await control(game, 'Free Exploration').press('Enter');
  await control(game, 'Close menu').press('Enter');
  await expect(game.locator('.pv-story-hud')).toBeHidden();
});

test('a fresh explorer meets Pebble, branches the dialogue, and claims a quest earned by play', async ({ page }) => {
  test.setTimeout(135_000);
  const game = await openNewGame(page);
  await control(game, 'Free Exploration').click();
  await canvas(game).focus();
  await holdUntil(page, ['KeyA', 'KeyW'], () => expect.poll(() => canvas(game).evaluate((_, post) => {
    const position = window.readStoryPlayerPosition();
    return Math.hypot(position.x - post.x, position.z - post.z);
  }, pebble), { timeout: 6500, intervals: [65, 95, 140] }).toBeLessThan(2.6));

  const locked = () => canvas(game).evaluate(element => element.ownerDocument.pointerLockElement === element);
  await page.keyboard.press('Shift');
  await expect.poll(locked).toBe(true);
  await page.keyboard.press('e');
  await expect(dialogue(game)).toBeVisible();
  await expect.poll(locked).toBe(false);
  await expect(dialogue(game).locator('img')).toHaveJSProperty('naturalWidth', 272);
  if (process.env.PETVERSE_STORY_CAPTURE) await dialogue(game).screenshot({ path: process.env.PETVERSE_STORY_CAPTURE + '-dialogue.png' });

  await control(dialogue(game), 'Continue').press('Enter');
  await control(dialogue(game), 'What broke the Wayline?').press('Enter');
  await expect(dialogue(game).locator('.pv-story-line')).toContainText('power surge');
  await control(dialogue(game), 'Continue').press('Enter');
  await control(dialogue(game), 'Accept ' + quest.title).press('Enter');
  await expect.poll(async () => (await save(game)).story.activeQuest).toBe(questId);
  await control(dialogue(game), 'Done').press('Enter');
  await expect(dialogue(game)).toBeHidden();
  await expect(game.locator('.pv-story-hud strong')).toHaveText(quest.title);
  await openMoreMenu(game, 'Hatch', true);
  await control(game, 'Hatch Sunmeadow Egg').press('Enter');
  await expect.poll(async () => (await save(game)).stats.eggsHatched, { timeout: 12_000 }).toBe(1);
  await control(game, 'Close menu').press('Enter');

  await walkAxis(page, game, 'x', 1.2);
  await walkAxis(page, game, 'z', 11);
  await expect.poll(async () => (await save(game)).stats.crystalsDestroyed, { timeout: 25_000 }).toBeGreaterThanOrEqual(2);
  const farmSave = await save(game);
  if (farmSave.stats.goldEarned < 18) {
    const here = await position(game);
    const distance = drop => Math.hypot(drop.x - here.x, drop.z - here.z);
    const drop = farmSave.drops.filter(item => item.kind === 'crystal-gold').sort((a, b) => distance(a) - distance(b))[0];
    expect(drop).toBeDefined();
    await walkAxis(page, game, 'x', drop.x, 1.35);
    await walkAxis(page, game, 'z', drop.z, 1.35);
  }
  await expect.poll(async () => (await save(game)).stats.goldEarned, { timeout: 20_000 }).toBeGreaterThanOrEqual(18);
  await canvas(game).focus();
  await page.keyboard.press('j');

  const card = game.locator(`[data-quest-id="${questId}"]`);
  await expect(card).toHaveAttribute('data-quest-status', 'ready');
  if (process.env.PETVERSE_STORY_CAPTURE) await game.locator('.pv-console').screenshot({ path: process.env.PETVERSE_STORY_CAPTURE + '-quests.png' });
  await control(card, 'Claim ' + quest.title).press('Enter');
  await expect(card).toHaveAttribute('data-quest-status', 'claimed');
  await expect(control(card, 'Claim ' + quest.title)).toHaveCount(0);
  const payout = await canvas(game).evaluate((_, id) => {
    const index = window.observedStorySaves.findIndex(entry => entry.story?.claimed.includes(id));
    const before = window.observedStorySaves[index - 1].wallet;
    const after = window.observedStorySaves[index].wallet;
    return { gold: after.sunbeams - before.sunbeams, crystals: after.crystals - before.crystals, ascension: after.ascension - before.ascension };
  }, questId);
  expect(payout).toEqual(quest.reward);
  await page.reload();
  await expect(canvas(game)).toBeVisible({ timeout: 30_000 });
  const restored = await save(game);
  expect(restored.story.claimed).toContain(questId);
  expect(restored.story.choices['professor-pebble']).toBe('the-wayline');
});
