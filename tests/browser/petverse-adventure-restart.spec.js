import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { openMoreMenu } from './petverse-menu.js';
import { meetsBiomeProgression } from '../../assets/petverse/biomes.js';
import { awardCrystalBreak, collectionMetrics, createProgress, progression, restoreProgress } from '../../assets/petverse/model.js';
import { preferencesKey, soloKey } from '../../assets/petverse/preferences.js';
import { saveSlotsKey } from '../../assets/petverse/save-slots.js';

test.use({ launchOptions: { executablePath: process.env.ARCADE_CHROMIUM || undefined,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] } });

const route = '/#play/petverse-online?start=1&view=embedded';
const arcadeKey = 'ffun-original-games-v1';
const roomKey = 'gamefor-ffun-petverse-accounts-v1';
const action = (scope, name) => scope.getByRole('button', { name, exact: true });
const nav = game => game.getByRole('navigation', { name: 'Petverse menus' });

async function openSaveManagement(game) {
  await openMoreMenu(game, 'Settings', true);
  await action(game, 'Save Management').press('Enter');
}

function progressedAdventure(now) {
  const progress = createProgress();
  const pets = [['budfinch', 'normal'], ['vermilion-plume', 'shiny'], ['forgeheart', 'metallic'],
    ['embercoil', 'titanium'], ['daybreak', 'giant']].map(([speciesId, variant], index) => ({
    id: `pet-${index + 1}`, speciesId, variant, favorite: index === 2, locked: index > 2, obtainedAt: now - 3600
  }));
  Object.assign(progress, {
    wallet: { sunbeams: 2345, crystals: 78, ascension: 9 }, xp: 1100, rebirths: 2,
    inventory: pets, equipped: ['pet-1', 'pet-4'], nextPetId: 6,
    discovered: pets.map(pet => pet.speciesId), variantDiscoveries: pets.map(pet => `${pet.speciesId}:${pet.variant}`),
    surveyed: ['blossom-gardens-survey'], achievements: ['generator-started'],
    story: { met: ['professor-pebble', 'mira', 'captain-fern'], choices: { 'professor-pebble': 'the-wayline' },
      accepted: ['signal-under-sunstep', 'field-dispatch'], claimed: ['signal-under-sunstep'], activeQuest: 'field-dispatch' },
    farming: { ...progress.farming, enabled: false, area: 'sunstep' }, assignedFarmAreas: ['sunstep'],
    generator: { eggId: 'caldera-relic', energy: 10_000, produced: 25_000, operations: 4, hatches: 2, rebirthHatches: 1 },
    hatchHistory: [{ type: 'hatch', eggId: 'sunmeadow', at: now - 3650, spent: 18, pets: [pets[0]] }],
    extensions: { house: 'orchard', decorations: ['lamp'] }
  });
  Object.assign(progress.stats, { eggsHatched: 24, resourcesCollected: 65, crystalsDestroyed: 27, goldEarned: 3546, assignedAreas: 1, crankGold: 180 });
  Object.assign(progress.upgrades, { petDamage: 2, generationSpeed: 1, teamSize: 1, remoteMagnet: 1 });
  const fracture = awardCrystalBreak(progress, { crystalId: 'sunstep-1', areaId: 'sunstep', gold: 15, crystals: 1 }, { now });
  expect(fracture.event.type).toBe('crystal-break');
  return fracture.progress;
}

test('the typed full restart resets just the chosen solo adventure and resumes opening, starter, and tutorial', async ({ page }, info) => {
  test.setTimeout(145_000);
  const now = Date.now();
  const other = createProgress();
  other.wallet.sunbeams = 712;
  other.farming.enabled = false;
  const active = { id: 1, savedAt: now - 1000, revision: 3, progress: other, guide: { mode: 'free', step: 4, waypoints: false } };
  const target = { id: 2, savedAt: now - 550, revision: 7, progress: progressedAdventure(now),
    guide: { mode: 'guided', step: 12, waypoints: false } };
  const initial = { schema: 1, activeId: 1, nextId: 3, slots: [active, target] };
  const prefs = { graphics: { quality: 'low', particles: 'off', reducedMotion: true, resolution: .23 },
    controls: { sprintMode: 'toggle', sprintKey: 'KeyR', shiftLockKey: 'KeyQ' }, audio: { enableMusic: false } };
  const arcade = { 'circuit-0': 17.23 };
  const room = [['wss://example.invalid/petverse', 'test-token-that-belongs-to-a-separate-private-profile']];
  await page.route('https://**/*', request => request.abort());
  await page.addInitScript(({ initial, prefs, arcade, room, preferencesKey, saveSlotsKey, soloKey, arcadeKey, roomKey }) => {
    if (!location.pathname.endsWith('/petverse/index.html') || localStorage.getItem(saveSlotsKey)) return;
    localStorage.setItem(saveSlotsKey, JSON.stringify(initial));
    localStorage.setItem(soloKey, JSON.stringify(initial.slots[0].progress));
    localStorage.setItem(preferencesKey, JSON.stringify(prefs));
    localStorage.setItem(arcadeKey, JSON.stringify(arcade));
    localStorage.setItem(roomKey, JSON.stringify(room));
  }, { initial, prefs, arcade, room, preferencesKey, saveSlotsKey, soloKey, arcadeKey, roomKey });
  await page.goto(route);
  const game = page.frameLocator('iframe[title="Petverse Online"]');
  const gameRoot = game.locator('#petverse');
  const read = () => gameRoot.evaluate((_, keys) => keys.map(key => JSON.parse(localStorage.getItem(key))),
    [saveSlotsKey, preferencesKey, arcadeKey, roomKey]);
  const readSlot = async id => (await read())[0].slots.find(slot => slot.id === id);

  await expect(action(nav(game), 'More')).toBeVisible({ timeout: 30_000 });
  await openSaveManagement(game);
  await expect(game.getByText('Adventure 1 · Current', { exact: true })).toBeVisible();
  for (const option of ['Continue Adventure', 'Create New Adventure', 'Restart Tutorial Only', 'Reset Settings Only',
    'Select Adventure 2', 'Export Adventure 2']) await expect(action(game, option)).toBeVisible();
  expect((await read())[0]).toEqual(initial);

  const trigger = action(game, 'Restart Entire Adventure — Adventure 2');
  const confirmation = game.getByRole('dialog', { name: 'Restart Adventure 2?' });
  const confirm = action(confirmation, 'Restart Entire Adventure');
  const phrase = confirmation.getByLabel('Type RESTART to confirm', { exact: true });
  await trigger.press('Enter');
  await expect(confirmation).toContainText(/permanently/i);
  await expect(confirm).toBeDisabled();
  await phrase.fill('restart');
  await expect(confirm).toBeDisabled();
  await phrase.press('Enter');
  await expect(confirmation).toBeVisible();
  expect((await read())[0]).toEqual(initial);
  await phrase.fill('RESTART');
  await expect(confirm).toBeEnabled();
  await action(confirmation, 'Cancel').press('Enter');
  await expect(confirmation).toHaveCount(0);
  expect((await read())[0]).toEqual(initial);

  await page.reload();
  await expect(action(nav(game), 'More')).toBeVisible({ timeout: 30_000 });
  expect((await read())[0]).toEqual(initial);
  await openSaveManagement(game);
  await trigger.press('Enter');
  const downloadEvent = page.waitForEvent('download');
  await action(confirmation, 'Export Save').press('Enter');
  const downloaded = await downloadEvent;
  expect(downloaded.suggestedFilename()).toBe('petverse-adventure-2.json');
  const backup = JSON.parse(await readFile(await downloaded.path(), 'utf8'));
  expect(backup.progress).toEqual(target.progress);
  expect(backup.guide).toEqual(target.guide);
  const color = await confirm.evaluate(button => getComputedStyle(button).backgroundColor);
  const [red, green, blue] = color.match(/\d+/g).map(Number);
  expect(red).toBeGreaterThan(green + 25);
  expect(red).toBeGreaterThan(blue + 25);
  await phrase.fill('RESTART');
  const confirmationImage = info.outputPath('restart-confirmation.png');
  await confirmation.screenshot({ path: confirmationImage });
  await info.attach('typed restart confirmation', { path: confirmationImage, contentType: 'image/png' });
  await confirm.press('Enter');

  const movie = game.getByRole('dialog', { name: 'The Fractured Wayline' });
  await expect(movie.locator('.pv-opening-stage')).toHaveAttribute('data-renderer', 'webgl', { timeout: 40_000 });
  await expect(movie.getByText('The Wayline', { exact: true })).toBeVisible();
  const [opening, effects, preservedArcade, preservedRoom] = await read();
  expect(opening.activeId).toBe(2);
  expect(opening.slots[0]).toEqual(active);
  expect(opening.slots[1]).toMatchObject({ id: 2, progress: null, restartStage: 'opening' });
  expect(opening.slots[1].revision).toBeGreaterThan(target.revision);
  expect(effects).toMatchObject(prefs);
  expect(preservedArcade).toEqual(arcade);
  expect(preservedRoom).toEqual(room);
  await action(movie, 'Next scene').press('Enter');
  await expect(movie.getByText(/central crystal shattered/)).toBeVisible();
  await action(movie, 'Next scene').press('Enter');
  await expect(movie.getByText('Arrival in Sunstep', { exact: true })).toBeVisible();
  await action(movie, 'Skip opening').press('Enter');

  const lab = game.getByRole('dialog', { name: 'Sunstep Research Lab' });
  await expect(lab.locator('.pv-opening-stage')).toHaveAttribute('data-renderer', 'webgl', { timeout: 30_000 });
  expect(await readSlot(2)).toMatchObject({ restartStage: 'starter', progress: null });
  await page.reload();
  await expect(lab.locator('.pv-opening-stage')).toHaveAttribute('data-renderer', 'webgl', { timeout: 40_000 });
  await expect(movie).toHaveCount(0);
  await action(lab, 'Close').press('Enter');
  await expect(lab).toHaveCount(0);
  expect(await readSlot(2)).toMatchObject({ restartStage: 'starter', progress: null });
  await action(game, 'Choose a starter').press('Enter');
  await expect(lab).toBeVisible();
  await action(lab, 'Thimblehare').press('Enter');
  await action(lab, 'Choose Thimblehare').press('Enter');
  await expect(lab.getByText(/Thimblehare is on your team/)).toBeVisible();
  const restarted = await readSlot(2);
  expect(restarted.restartStage).toBeUndefined();
  expect(restarted.guide).toEqual({ mode: 'guided', step: 0, waypoints: true });
  const expected = createProgress();
  expected.inventory[0].speciesId = 'thimblehare';
  expected.inventory[0].obtainedAt = restarted.progress.inventory[0].obtainedAt;
  expected.discovered = ['thimblehare'];
  expected.variantDiscoveries = ['thimblehare:normal'];
  expect(restarted.progress).toEqual(expected);
  const restored = restoreProgress(restarted.progress);
  expect(progression(restored)).toMatchObject({ level: 1, generation: 1, rebirths: 0 });
  expect(collectionMetrics(restored)).toMatchObject({ uniquePets: 1, shiny: 0, metallic: 0, titanium: 0, giant: 0 });
  expect(meetsBiomeProgression(restored, 'blossom-gardens')).toBe(false);
  await action(lab, 'Return to Sunstep').press('Enter');
  await expect(game.getByText('Take your first steps', { exact: true })).toBeVisible();
  const guideImage = info.outputPath('restarted-adventure.png');
  await game.locator('.pv-story-hud').screenshot({ path: guideImage });
  await info.attach('new guided adventure', { path: guideImage, contentType: 'image/png' });
  await expect(action(game, 'Open Leaderboards')).toBeVisible();
  await action(game, 'Open Leaderboards').press('Enter');
  await game.getByLabel('Ranking', { exact: true }).selectOption('eggsHatched');
  await expect(game.getByText('Your eggs hatched · 0', { exact: true })).toBeVisible();
  const final = await read();
  expect(final[0].slots[0]).toEqual(active);
  expect(final[1]).toMatchObject(prefs);
  expect(final[2]).toEqual(arcade);
  expect(final[3]).toEqual(room);
});
