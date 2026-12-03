import { expect, test } from '@playwright/test';
import { createProgress } from '../../assets/petverse/model.js';
import { preferencesKey, soloKey } from '../../assets/petverse/preferences.js';

const route = '/#play/petverse-online?start=1&view=embedded';
const button = (scope, name) => scope.getByRole('button', { name, exact: true });
const menu = (game, name) => button(game.getByRole('navigation', { name: 'Petverse menus' }), name);
const canvas = game => game.locator('.pv-world canvas');
const starters = [
  { label: 'ground starters', ids: ['twigpup', 'mosswhisker', 'sundrop'] },
  { label: 'buoyant and flying starters', ids: ['puddlepop', 'budfinch', 'thimblehare'] },
  { label: 'garden starters', ids: ['plumhop', 'kiteroot', 'brambleflare', 'daybreak'] },
  { label: 'remastered field pets', ids: ['clover-fox', 'clover-octopus', 'clover-magpie', 'clover-beetle'] }
];

test.use({ viewport: { width: 1080, height: 780 }, launchOptions: {
  executablePath: process.env.ARCADE_CHROMIUM || undefined,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
} });

async function loadWorld(page, ids) {
  const progress = createProgress();
  progress.upgrades.teamSize = ids.length - 2;
  progress.inventory = ids.map((speciesId, index) => ({ ...progress.inventory[0], speciesId, id: `pet-${index + 1}` }));
  progress.equipped = progress.inventory.map(pet => pet.id);
  progress.discovered = [...ids];
  progress.variantDiscoveries = ids.map(id => id + ':normal');
  progress.nextPetId = ids.length + 1;
  progress.farming.enabled = false;
  await page.route('https://**/*', request => request.abort());
  await page.addInitScript(({ progress, soloKey, preferencesKey }) => {
    if (!location.pathname.endsWith('/petverse/index.html')) return;
    localStorage.setItem(soloKey, JSON.stringify(progress));
    localStorage.setItem(preferencesKey, JSON.stringify({
      controls: { sprintEnabled: true, sprintKey: 'KeyR' },
      graphics: { quality: 'low', resolution: .1, particles: 'low', shadows: false, antiAliasing: false },
      audio: { enableAmbient: false, enableMusic: false }
    }));
    window.starterPlaytest = { frames: {}, events: {}, slot: 'settle' };
  }, { progress, soloKey, preferencesKey });

  // Observe the same animation calls and farming events used by the visible world.
  await page.route('**/petverse/world.js*', async request => {
    const response = await request.fetch();
    const source = (await response.text())
      .replace('export function mountWorld(', 'function mountObservedWorld(')
      .replace('group.position.copy(position);', 'group.userData.observedSpecies = speciesId; group.position.copy(position);')
      .replace('animateCompanion(group, time, {', 'observeCompanion(group, time, {');
    await request.fulfill({ response, body: source + `
      function observeCompanion(group, time, options) {
        animateCompanion(group, time, options);
        const rig = group.userData.featuredRig;
        const id = group.userData.observedSpecies;
        if (!id || !rig?.body) return;
        const { frames, slot } = window.starterPlaytest;
        const samples = (frames[id] ||= []);
        const before = samples.at(-1);
        if (before?.slot === slot && time - before.at < .04) return;
        const joints = [];
        rig.body.traverse(joint => {
          if (joint === rig.body || !joint.isBone && !joint.isGroup) return;
          joints.push(...joint.position.toArray(), joint.rotation.x, joint.rotation.y, joint.rotation.z);
        });
        samples.push({ slot, at: time, time: performance.now(), visible: group.visible,
          speed: options.pace, turn: options.turn, strikeAge: options.strikeAge, reduced: options.reducedMotion,
          strike: Boolean(group.userData.strikeEffect?.group.visible), joints: joints.map(value => Math.round(value * 1e4)) });
        if (samples.length > 1_500) samples.shift();
      }

      export function mountWorld(host, handlers) {
        const world = mountObservedWorld(host, handlers);
        return { ...world, update(data = {}) {
          for (const event of data.farmingEvents || []) {
            if (event.type === 'damage') (window.starterPlaytest.events[event.petId] ||= []).push({
              time: performance.now(), damage: event.damage });
          }
          return world.update(data);
        } };
      }` });
  });
  await page.goto(route);
  const game = page.frameLocator('iframe[title="Petverse Online"]');
  await expect(canvas(game)).toBeVisible({ timeout: 30_000 });
  await expect(game.locator('.pv-world-message')).toBeHidden({ timeout: 22_000 });
  await button(game, 'Play Solo').press('Enter');
  await canvas(game).focus();
  return game;
}

const state = game => canvas(game).evaluate(() => window.starterPlaytest);
const phase = (game, slot) => canvas(game).evaluate((_, value) => { window.starterPlaytest.slot = value; }, slot);

function jointsChanged(samples) {
  return new Set(samples.map(sample => sample.joints.join(','))).size >= 2;
}

for (const { label, ids } of starters) {
  test(`${label} move their joints during real follow, turn, sprint, and crystal hits`, async ({ page }) => {
    test.setTimeout(125_000);
    const issues = [];
    page.on('pageerror', error => issues.push(error.message));
    const game = await loadWorld(page, ids);

    await expect.poll(async () => {
      const { frames } = await state(game);
      return ids.every(id => jointsChanged((frames[id] || []).filter(frame => frame.slot === 'settle' && frame.visible)));
    }, { timeout: 12_000 }).toBe(true);

    await phase(game, 'follow');
    await page.keyboard.down('w');
    try {
      await expect.poll(async () => {
        const { frames } = await state(game);
        return ids.every(id => jointsChanged(frames[id].filter(frame => frame.slot === 'follow' && frame.speed > .65)));
      }, { timeout: 8_000 }).toBe(true);
    } finally { await page.keyboard.up('w'); }

    await phase(game, 'turn');
    await page.keyboard.down('d');
    try {
      await expect.poll(async () => {
        const { frames } = await state(game);
        return ids.every(id => frames[id].some(frame => frame.slot === 'turn' && Math.abs(frame.turn) > .5));
      }, { timeout: 8_000 }).toBe(true);
    } finally { await page.keyboard.up('d'); }

    await phase(game, 'sprint');
    await page.keyboard.down('r');
    await page.keyboard.down('s');
    try {
      await expect.poll(async () => {
        const { frames } = await state(game);
        return ids.every(id => jointsChanged(frames[id].filter(frame => frame.slot === 'sprint' && frame.speed > 4.2)));
      }, { timeout: 10_000 }).toBe(true);
    } finally {
      await page.keyboard.up('s');
      await page.keyboard.up('r');
    }

    await phase(game, 'farming');
    const following = await state(game);
    expect(Object.keys(following.events)).toHaveLength(0);
    expect(ids.every(id => following.frames[id].every(frame => !frame.strike))).toBe(true);
    await menu(game, 'Farming').press('Enter');
    await game.getByLabel('Change farming area').selectOption('sunstep');
    await button(game, 'Assign selected area').press('Enter');
    await button(game, 'Close menu').press('Enter');
    await expect.poll(async () => {
      const { frames, events } = await state(game);
      return ids.every((id, index) => {
        const hits = events[`pet-${index + 1}`] || [];
        return frames[id].some(frame => frame.slot === 'farming' && frame.visible && frame.strike && frame.strikeAge > 0 &&
          hits.some(hit => hit.damage > 0 && Math.abs(frame.time - hit.time - frame.strikeAge * 1000) < 120));
      });
    }, { timeout: 38_000 }).toBe(true);

    await menu(game, 'Settings').press('Enter');
    await button(game, 'Accessibility').press('Enter');
    await game.getByRole('checkbox', { name: 'Reduced motion', exact: true }).check();
    await phase(game, 'reduced');
    await expect.poll(() => canvas(game).evaluate((_, ids) => ids.every(id => {
      const reduced = window.starterPlaytest.frames[id].filter(frame => frame.slot === 'reduced' && frame.reduced);
      return reduced.length >= 3 && reduced.every(frame => !frame.strike);
    }), ids), { timeout: 14_000 }).toBe(true);
    expect(issues).toEqual([]);
  });
}
