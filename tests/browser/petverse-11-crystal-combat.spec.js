import { expect, test } from '@playwright/test';
import { openMoreMenu } from './petverse-menu.js';
import { createProgress, petCombatStats } from '../../assets/petverse/model.js';
import { preferencesKey, soloKey } from '../../assets/petverse/preferences.js';

const route = '/#play/petverse-online?start=1&view=embedded';
const gameFrame = page => page.frameLocator('iframe[title="Petverse Online"]');
const canvas = game => game.locator('.pv-world canvas');
const button = (game, name) => game.getByRole('button', { name, exact: true });

test.use({ viewport: { width: 1120, height: 820 }, launchOptions: {
  executablePath: process.env.ARCADE_CHROMIUM || undefined,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
} });

async function openGame(page, progress = createProgress()) {
  await page.route('https://**/*', request => request.abort());
  await page.addInitScript(({ progress, soloKey, preferencesKey }) => {
    if (!location.pathname.endsWith('/petverse/index.html')) return;
    if (!localStorage.getItem(soloKey)) localStorage.setItem(soloKey, JSON.stringify(progress));
    if (!localStorage.getItem(preferencesKey)) localStorage.setItem(preferencesKey, JSON.stringify({
      graphics: { quality: 'low', resolution: .25, particles: 'medium', antiAliasing: false },
      audio: { enableAmbient: false, enableMusic: false }
    }));
    const saves = [];
    const setItem = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      setItem.call(this, key, value);
      if (key === soloKey) saves.push(JSON.parse(value));
    };
    window.crystalPlaytest = { saves, records: [], spreadTargets: false };
    window.farmingModels = new Map();
  }, { progress, soloKey, preferencesKey });

  // Read the same authoritative snapshots, events and UI that the normal player receives.
  await page.route('**/petverse/world.js*', async request => {
    const response = await request.fetch();
    const source = (await response.text()).replace('export function mountWorld(', 'function mountObservedWorld(')
      .replace('group.position.copy(position);', 'window.farmingModels.set(speciesId, group); group.position.copy(position);');
    await request.fulfill({ response, body: source + `
      export function mountWorld(host, handlers) {
        const world = mountObservedWorld(host, handlers);
        return { ...world, update(data = {}) {
          const result = world.update(data);
          const targets = data.farming?.pets.filter(pet => pet.ownerId === 'solo' && pet.targetId) || [];
          if (new Set(targets.map(pet => pet.targetId)).size > 1) window.crystalPlaytest.spreadTargets = true;
          for (const event of data.farmingEvents || []) {
            const crystal = data.farming?.crystals.find(item => item.id === event.crystalId);
            const tag = host.querySelector('[data-crystal-id="' + event.crystalId + '"]');
            const meter = tag?.querySelector('meter');
            window.crystalPlaytest.records.push({
              event, health: crystal?.health, max: crystal?.maxHealth, at: performance.now(),
              damageRank: data.progress?.upgrades.petDamage,
              display: tag?.textContent, stage: tag?.dataset.fractureStage,
              meter: meter ? { value: meter.value, max: meter.max } : null
            });
          }
          return result;
        } };
      }` });
  });
  await page.goto(route);
  const game = gameFrame(page);
  await expect(canvas(game)).toBeVisible({ timeout: 45_000 });
  await expect(game.locator('.pv-world-message')).toBeHidden({ timeout: 25_000 });
  await button(game, 'Play Solo').press('Enter');
  return game;
}

const evidence = game => canvas(game).evaluate(() => window.crystalPlaytest);
const readSave = game => canvas(game).evaluate((_, key) => JSON.parse(localStorage.getItem(key)), soloKey);
const firstBreak = records => records.find(({ event }) => event.type === 'break');
const damageBeforeBreak = (records, broken) =>
  records.filter(({ event }) => event.type === 'damage' && event.crystalId === broken.event.crystalId && event.id < broken.event.id);

test('starter strikes wear down a real crystal and one shatter pays one saved Gold drop', async ({ page }) => {
  test.setTimeout(105_000);
  const progress = createProgress();
  const game = await openGame(page, progress);
  await expect(game.locator('[data-crystal-id]:visible meter').first()).toBeVisible({ timeout: 25_000 });
  await expect(game.locator('[data-crystal-damage]:visible').first()).toBeVisible({ timeout: 25_000 });
  await expect.poll(async () => Boolean(firstBreak((await evidence(game)).records)), { timeout: 48_000 }).toBe(true);
  const { records } = await evidence(game);
  const broken = firstBreak(records);
  const hits = damageBeforeBreak(records, broken);
  const fullHealth = hits[0].max;
  const combat = petCombatStats(progress.inventory[0], progress);
  expect(fullHealth).toBeGreaterThanOrEqual(100);
  expect(hits.length).toBeGreaterThanOrEqual(4);
  expect(hits[0].health).toBe(fullHealth - combat.damage);
  expect(hits.at(-1).health).toBe(0);
  expect(hits.at(-1).at - hits[0].at).toBeGreaterThan(3000);
  expect(hits.reduce((sum, recording) => sum + recording.event.damage, 0)).toBe(fullHealth);
  for (const [index, ratio] of [.75, .5, .25].entries()) {
    const state = hits.find(hit => hit.health > 0 && hit.health <= fullHealth * ratio);
    expect(state?.stage).toBe(String(index + 1));
    expect(state?.meter).toEqual({ value: state.health, max: fullHealth });
    expect(state.display.replaceAll(',', '')).toContain(`${state.health} / ${fullHealth}`);
  }

  const credited = (saves, drop) => saves.findIndex((save, index) =>
    saves[index - 1]?.drops.some(item => item.id === drop.id) && !save.drops.some(item => item.id === drop.id));
  let reward;
  await expect.poll(async () => {
    const { saves } = await evidence(game);
    reward = saves.flatMap(save => save.drops).find(drop => drop.crystalId === broken.event.crystalId);
    return reward ? credited(saves, reward) : -1;
  }, { timeout: 18_000 }).toBeGreaterThan(0);

  const { saves } = await evidence(game);
  const index = credited(saves, reward);
  const before = saves[index - 1];
  const after = saves[index];
  const collected = before.drops.filter(drop => drop.kind === 'crystal-gold' &&
    !after.drops.some(item => item.id === drop.id)).reduce((total, drop) => total + drop.sunbeams, 0);
  expect(reward.sunbeams).toBe(broken.event.gold);
  expect(after.wallet.sunbeams - before.wallet.sunbeams).toBe(collected);
  expect(after.stats.goldEarned - before.stats.goldEarned).toBe(collected);
  expect(saves.slice(index).some(save => save.drops.some(drop => drop.id === reward.id))).toBe(false);

  const respawn = records => records.find(({ event }) => event.type === 'respawn' &&
    event.id > broken.event.id && event.crystalId === broken.event.crystalId);
  await expect.poll(async () => Boolean(respawn((await evidence(game)).records)), { timeout: 20_000 }).toBe(true);
  const refreshed = respawn((await evidence(game)).records);
  expect(refreshed.health).toBe(refreshed.max);
  expect([refreshed.event.x, refreshed.event.z]).toEqual([broken.event.x, broken.event.z]);

  await page.reload();
  await expect(canvas(game)).toBeVisible({ timeout: 25_000 });
  const restored = await readSave(game);
  expect(restored.wallet.sunbeams).toBeGreaterThanOrEqual(after.wallet.sunbeams);
  expect(restored.drops.some(drop => drop.id === reward.id)).toBe(false);
  expect(restored.upgradeStones.mythical).toBeGreaterThanOrEqual(1);

  await button(game, 'Upgrades').press('Enter');
  await button(game, 'Buy Pet damage').press('Enter');
  await expect.poll(async () => (await readSave(game)).upgrades.petDamage).toBe(1);
  const purchaseSaves = (await evidence(game)).saves;
  const purchasedAt = purchaseSaves.findIndex(save => save.upgrades.petDamage === 1);
  expect(purchasedAt).toBeGreaterThanOrEqual(0);
  const beforePurchase = purchaseSaves[purchasedAt - 1] || restored;
  expect(purchaseSaves[purchasedAt].upgradeStones.mythical).toBe(beforePurchase.upgradeStones.mythical - 1);
  expect(purchaseSaves[purchasedAt].wallet.sunbeams).toBe(beforePurchase.wallet.sunbeams);
  await button(game, 'Close menu').press('Enter');
  const upgraded = petCombatStats(progress.inventory[0], await readSave(game)).damage;
  expect(upgraded).toBeGreaterThan(combat.damage);
  await expect.poll(async () => (await evidence(game)).records.some(({ event, damageRank, health }) =>
    event.type === 'damage' && damageRank === 1 && event.damage === upgraded && health > 0),
  { timeout: 15_000 }).toBe(true);
});

test('an equipped veteran chips away at starter crystals and finds a new target while other pets work', async ({ page }) => {
  test.setTimeout(90_000);
  const progress = createProgress();
  const veteran = { ...progress.inventory[0], id: 'pet-2', speciesId: 'embercoil', variant: 'titanium' };
  progress.xp = 504;
  progress.rebirths = 2;
  progress.inventory.push(veteran);
  progress.equipped.push(veteran.id);
  progress.farming = { ...progress.farming, area: 'sunstep', policy: 'balanced' };
  const game = await openGame(page, progress);
  const veteranHits = records => records.filter(({ event }) => event.type === 'damage' && event.petId === veteran.id);
  const veteranBreak = records => records.find(({ event }) => event.type === 'break' && event.petId === veteran.id);
  await expect.poll(async () => {
    const { records } = await evidence(game);
    const broken = veteranBreak(records);
    return Boolean(broken && veteranHits(records).some(({ event }) =>
      event.id > broken.event.id && event.crystalId !== broken.event.crystalId));
  }, { timeout: 55_000 }).toBe(true);
  const { records, spreadTargets } = await evidence(game);
  const hits = damageBeforeBreak(records, veteranBreak(records));
  expect(hits.length).toBeGreaterThanOrEqual(4);
  expect(hits[0].health).toBeGreaterThan(0);
  expect(hits.at(-1).health).toBe(0);
  expect(hits.reduce((total, hit) => total + hit.event.damage, 0)).toBe(hits[0].max);
  expect(veteranHits(records).some(hit => hit.event.damage === hit.max)).toBe(false);
  expect(spreadTargets).toBe(true);
});

test('compact Titanium applies to the actual Hydra model and keeps its saved combat stats', async ({ page }) => {
  test.setTimeout(100_000);
  const progress = createProgress();
  const hydra = { ...progress.inventory[0], speciesId: 'basalt-hydra', variant: 'titanium' };
  progress.xp = 504;
  progress.rebirths = 2;
  progress.inventory[0] = hydra;
  progress.farming.enabled = false;
  const game = await openGame(page, progress);
  const scale = () => canvas(game).evaluate(() => window.farmingModels.get('basalt-hydra')?.scale.x);
  await expect.poll(scale).toBe(3);
  const before = petCombatStats(hydra, await readSave(game));
  await openMoreMenu(game, 'Settings', true);
  await button(game, 'Graphics').press('Enter');
  const compact = game.getByRole('checkbox', { name: /^Compact Giant, Titanium, and Chromatic pets/ });
  await compact.check();
  await expect.poll(scale, { timeout: 15_000 }).toBeLessThan(1.57);
  expect(petCombatStats(hydra, await readSave(game))).toEqual(before);
  await compact.uncheck();
  await expect.poll(scale, { timeout: 15_000 }).toBeGreaterThan(2.98);
});
