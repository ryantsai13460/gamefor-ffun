import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { EXPEDITION_BIOMES, OVERWORLD_BIOMES } from '../assets/petverse/biomes.js';
import { preferencesKey } from '../assets/petverse/preferences.js';
import { createPetverseServer } from './server.mjs';
import { openStore } from './store.mjs';

const route = '/#play/petverse-online?start=1';
const gameFrame = page => page.frameLocator('iframe[title="Petverse Online"]');
const control = (player, name) => player.getByRole('button', { name, exact: true });
const connection = player => player.locator('.pv-status');

async function activate(button) {
  await expect(button).toBeEnabled();
  await button.press('Enter');
}

function watchServer(page) {
  const latest = new Map();
  page.on('websocket', socket => {
    if (new URL(socket.url()).pathname !== '/v1/petverse') return;
    socket.on('framereceived', ({ payload }) => {
      const message = JSON.parse(payload.toString());
      latest.set(message.type, message);
      if (message.type === 'result' && message.event?.type) latest.set('result:' + message.event.type, message);
    });
  });
  return type => latest.get(type);
}

let runner;
let folder;
let endpoint;
let baseURL;

async function start(port) {
  runner = createPetverseServer({ clientOrigins: [baseURL], dbPath: join(folder, 'profiles.sqlite') });
  const origin = await runner.listen(port);
  endpoint = new URL('/v1/petverse', origin.replace('http:', 'ws:')).href;
}

test.beforeAll(async ({}, info) => {
  baseURL = info.project.use.baseURL;
  folder = await mkdtemp(join(tmpdir(), 'petverse-browser-test-'));
  await start();
});

test.afterAll(async () => {
  await runner?.close();
  if (folder) await rm(folder, { recursive: true, force: true });
});

async function openPrivateMenu(player, mode) {
  const entry = control(player, mode === 'create' ? 'Create Private Server' : 'Join With Code');
  await expect(entry).toBeEnabled({ timeout: 15_000 });
  await entry.press('Enter');
  await player.getByLabel('Server endpoint').fill(endpoint);
}

async function createRoom(player) {
  await openPrivateMenu(player, 'create');
  await activate(control(player, 'Create private meadow'));
  await expect(connection(player)).toHaveAttribute('data-state', 'online', { timeout: 15_000 });
  const field = player.getByLabel('Invite code', { exact: true });
  await expect(field).toHaveValue(/^PET-[A-F0-9]{10}$/);
  return field.inputValue();
}

async function enterCode(player, code) {
  await player.getByLabel('Invitation code', { exact: true }).fill(code);
  await activate(control(player, 'Join private meadow'));
}

test('two real players share a farming field, trade, and restore a saved guest after restart', async ({ browser }) => {
  test.setTimeout(135_000);
  const sessions = await Promise.all([0, 1].map(() => browser.newContext({ baseURL, viewport: { width: 840, height: 710 } })));
  try {
    const [page, other] = await Promise.all(sessions.map(session => session.newPage()));
    const firstMessage = watchServer(page);
    const secondMessage = watchServer(other);
    await Promise.all([page, other].map(player => player.route('https://**/*', request => request.abort())));
    await Promise.all([page, other].map(player => player.addInitScript(key => {
      if (!location.pathname.endsWith('/petverse/index.html') || localStorage.getItem(key)) return;
      localStorage.setItem(key, JSON.stringify({ graphics: { quality: 'low', particles: 'off', reducedMotion: true } }));
    }, preferencesKey)));
    await Promise.all([page, other].map(player => player.goto(route)));
    const [first, second] = [page, other].map(gameFrame);
    const code = await createRoom(first);
    const { room, self: host } = firstMessage('welcome');
    expect(room.code).toBe(code);
    await openPrivateMenu(second, 'join');
    const invalidCode = code.slice(0, -1) + (code.endsWith('0') ? '1' : '0');
    await enterCode(second, invalidCode);
    await expect(second.getByRole('alert')).toContainText(/code/i);
    await expect(connection(second)).not.toHaveAttribute('data-state', 'online');
    expect(secondMessage('welcome')).toBeUndefined();
    await enterCode(second, code);
    await expect(connection(second)).toHaveAttribute('data-state', 'online', { timeout: 15_000 });
    const guest = secondMessage('welcome');
    expect(guest.room.id).toBe(room.id);
    expect(guest.room.code).toBeUndefined();
    expect(guest.self.id).not.toBe(host.id);
    await expect(second.getByLabel('Invite code', { exact: true })).toHaveCount(0);
    await expect(first.getByRole('button', { name: 'Offer trade to ' + guest.self.name })).toBeVisible();
    await expect(second.getByRole('button', { name: 'Offer trade to ' + host.name })).toBeVisible();
    await Promise.all([first, second].map(player => activate(control(player, 'Close menu'))));

    const hasInjuredCrystal = player => player.locator('[data-crystal-id] meter').evaluateAll(meters =>
      meters.some(meter => !meter.parentElement.hidden && meter.offsetWidth > 0 && meter.value > 0 && meter.value < meter.max));
    await expect.poll(() => Boolean(secondMessage('farm')?.farm.pets.some(pet => pet.ownerId === host.id && pet.targetId)),
      { timeout: 10_000 }).toBe(true);
    await expect.poll(() => hasInjuredCrystal(first), { timeout: 12_000 }).toBe(true);
    await expect.poll(() => hasInjuredCrystal(second), { timeout: 12_000 }).toBe(true);

    const world = first.locator('canvas[aria-label="Petverse 3D Meadow"]');
    await world.focus();
    await page.keyboard.down('KeyD');
    try {
      await expect.poll(() => {
        const movedHost = secondMessage('peers')?.peers.find(peer => peer.id === host.id);
        return movedHost ? Math.hypot(movedHost.x - host.x, movedHost.z - host.z) : 0;
      }, { timeout: 8_000 }).toBeGreaterThan(0.4);
    } finally {
      await page.keyboard.up('KeyD');
    }

    for (const [player, latest] of [[first, firstMessage], [second, secondMessage]]) {
      await activate(control(player, 'Hatch'));
      await activate(control(player, 'Hatch Sunmeadow Egg'));
      await expect.poll(() => latest('result:hatch')?.event?.spent).toBe(18);
      await activate(control(player, 'Pets'));
      await expect(player.locator('.pv-pet-card')).toHaveCount(2);
      // The starter is standard and remains unprotected even when the new hatch is a rare variant.
      const starter = player.locator('.pv-pet-card').filter({ has: player.getByRole('heading', { name: 'Twigpup', exact: true }) }).first();
      await activate(control(starter, 'Unequip Twigpup'));
      await activate(control(player, 'Online'));
    }
    await activate(first.getByRole('button', { name: /^Offer trade to/ }));
    await activate(control(second, 'Accept trade'));
    for (const player of [first, second]) {
      await player.getByText('Choose pets to offer', { exact: true }).press('Enter');
      const offered = player.getByRole('checkbox', { name: 'Twigpup', exact: true }).first();
      await offered.press('Space');
      await expect(offered).toBeChecked();
      await activate(control(player, 'Save offer'));
      await expect(player.locator('.pv-trade-offers')).toContainText('Twigpup');
    }
    await activate(control(first, 'Confirm trade'));
    await expect(second.locator('.pv-trade')).toContainText('Other player confirmed.');
    await activate(control(second, 'Confirm trade'));
    for (const player of [first, second]) {
      await expect(player.locator('.pv-banner')).toHaveText(/Trade complete/);
      await expect(player.locator('.pv-trade')).toHaveCount(0);
    }

    await activate(control(first, 'Journal'));
    await activate(control(first, 'Leaderboards'));
    const ranking = first.locator('.pv-rankings select');
    await expect(ranking).toBeVisible();
    await ranking.selectOption('eggsHatched');
    for (const name of [host.name, guest.self.name]) {
      const score = first.locator('.pv-ranking-list li').filter({ hasText: name }).locator('strong');
      await expect(score).toHaveText('1');
    }
    expect(firstMessage('leaderboard-result').entries).toHaveLength(2);

    const usedPort = Number(new URL(endpoint).port);
    const savedGold = Number((await first.locator('[data-currency="sunbeams"] strong').textContent()).replaceAll(',', ''));
    await runner.close();
    await expect(connection(first)).not.toHaveAttribute('data-state', 'online');
    await start(usedPort);
    await createRoom(first);
    expect(firstMessage('welcome').self.id).toBe(host.id);
    expect(firstMessage('welcome').room.id).not.toBe(room.id);
    expect(firstMessage('welcome').progress.wallet.sunbeams).toBeGreaterThanOrEqual(savedGold);
    await activate(control(first, 'Pets'));
    await expect(first.locator('.pv-pet-card')).toHaveCount(2);
  } finally {
    await Promise.all(sessions.map(session => session.close()));
  }
});

test('two room clients see an authorized coastal expedition and a locked guest route', async ({ browser }) => {
  const coast = EXPEDITION_BIOMES.find(biome => biome.id === 'glasswater');
  const store = openStore(join(folder, 'profiles.sqlite'), 1000);
  let token;
  try {
    const profile = store.create();
    token = profile.token;
    store.record(profile, { ...profile.progress, xp: 12 * coast.level * (coast.level - 1) },
      'coast-expedition-fixture', { type: 'test-fixture' });
  } finally {
    store.close();
  }
  const contexts = await Promise.all([0, 1].map(() => browser.newContext({ baseURL, viewport: { width: 840, height: 710 } })));
  try {
    const [hostPage, guestPage] = await Promise.all(contexts.map(context => context.newPage()));
    const hostMessage = watchServer(hostPage);
    const guestMessage = watchServer(guestPage);
    await Promise.all([hostPage, guestPage].map((page, index) => page.addInitScript(({ prefsKey, token, endpoint }) => {
      if (!location.pathname.endsWith('/petverse/index.html')) return;
      localStorage.setItem(prefsKey, JSON.stringify({ graphics: { quality: 'low', particles: 'off', reducedMotion: true } }));
      if (token) localStorage.setItem('gamefor-ffun-petverse-accounts-v1', JSON.stringify([[endpoint, token]]));
    }, { prefsKey: preferencesKey, token: index === 0 ? token : undefined, endpoint })));
    await Promise.all([hostPage, guestPage].map(page => page.route('https://**/*', request => request.abort())));
    await Promise.all([hostPage, guestPage].map(page => page.goto(route)));
    const [host, guest] = [hostPage, guestPage].map(gameFrame);
    const code = await createRoom(host);
    await openPrivateMenu(guest, 'join');
    await enterCode(guest, code);
    await expect(connection(guest)).toHaveAttribute('data-state', 'online', { timeout: 15_000 });
    const hostId = hostMessage('welcome').self.id;
    const explore = player => activate(control(player.locator('.pv-nav'), 'Explore'));
    await Promise.all([host, guest].map(explore));
    await expect(control(guest, 'Travel to ' + coast.label)).toBeDisabled();
    await expect(control(host, 'Travel to Frostpine Reach')).toBeDisabled();
    await activate(control(host, 'Travel to ' + coast.label));
    await expect(host.locator('.pv-world-label')).toHaveText(coast.label);
    await expect.poll(() => hostMessage('result:expedition-travel')?.event.position).toEqual(coast.arrival);
    await expect.poll(() => guestMessage('peers')?.peers.find(peer => peer.id === hostId)?.x).toBe(coast.arrival.x);
    await expect.poll(() => host.locator('[data-crystal-id^="glasswater-"] meter').evaluateAll(meters =>
      meters.some(meter => !meter.parentElement.hidden && meter.offsetWidth > 0 && meter.value > 0 && meter.value < meter.max)),
    { timeout: 20_000 }).toBe(true);
    await activate(control(host, 'Play Solo'));
    await expect(connection(host)).toHaveAttribute('data-state', 'solo');
    await expect(host.locator('.pv-world-label')).toHaveText('Sunstep Meadow');
    await expect.poll(() => guestMessage('peers')?.peers.some(peer => peer.id === hostId)).toBe(false);
    await expect(guest.locator('.pv-world-label')).toHaveText('Sunstep Meadow');
  } finally {
    await Promise.all(contexts.map(context => context.close()));
  }
});

test('private invitation members see the host travel to Blossom Gardens while the guest stays gated', async ({ browser }) => {
  test.setTimeout(95_000);
  const blossom = OVERWORLD_BIOMES.find(area => area.id === 'blossom-gardens');
  const store = openStore(join(folder, 'profiles.sqlite'), 1000);
  let token;
  try {
    const profile = store.create();
    token = profile.token;
    store.record(profile, { ...profile.progress, xp: 12 * blossom.level * (blossom.level - 1) },
      'blossom-atlas-fixture', { type: 'test-fixture' });
  } finally {
    store.close();
  }

  const contexts = await Promise.all([0, 1].map(() => browser.newContext({ baseURL, viewport: { width: 840, height: 710 } })));
  try {
    const [hostPage, guestPage] = await Promise.all(contexts.map(context => context.newPage()));
    const hostMessage = watchServer(hostPage);
    const guestMessage = watchServer(guestPage);
    await Promise.all([hostPage, guestPage].map(async (page, index) => {
      await page.route('https://**/*', request => request.abort());
      await page.addInitScript(({ prefsKey, token, endpoint }) => {
        if (!location.pathname.endsWith('/petverse/index.html')) return;
        localStorage.setItem(prefsKey, JSON.stringify({
          graphics: { quality: 'low', particles: 'off', reducedMotion: true, antiAliasing: false }
        }));
        if (token) localStorage.setItem('gamefor-ffun-petverse-accounts-v1', JSON.stringify([[endpoint, token]]));
      }, { prefsKey: preferencesKey, endpoint, token: index === 0 ? token : undefined });
      await page.goto(route);
    }));

    const [host, guest] = [hostPage, guestPage].map(gameFrame);
    const code = await createRoom(host);
    await openPrivateMenu(guest, 'join');
    await enterCode(guest, code);
    await expect(connection(guest)).toHaveAttribute('data-state', 'online', { timeout: 15_000 });
    expect(guestMessage('welcome').room.id).toBe(hostMessage('welcome').room.id);
    const hostId = hostMessage('welcome').self.id;
    for (const player of [host, guest]) {
      await activate(control(player.locator('.pv-header'), 'Open Dimension Atlas'));
      await activate(control(player, 'The Overworld'));
      await activate(control(player, blossom.label));
    }
    const travelLabel = 'Travel to ' + blossom.label;
    await expect(control(guest, travelLabel)).toBeDisabled();
    await expect(guest.locator('.pv-atlas-details')).toContainText('Level ' + blossom.level);
    await activate(control(host, travelLabel));
    await expect(host.locator('.pv-world-label')).toHaveText(blossom.label);
    await expect.poll(() => hostMessage('result:expedition-travel')?.event.position).toEqual(blossom.arrival);
    await expect.poll(() => {
      const peer = guestMessage('peers')?.peers.find(item => item.id === hostId);
      return peer && Math.hypot(peer.x - blossom.arrival.x, peer.z - blossom.arrival.z);
    }).toBeLessThan(.5);
    await activate(control(guest, 'Close atlas'));
    await expect(guest.locator('.pv-world-label')).toHaveText('Sunstep Meadow');
  } finally {
    await Promise.all(contexts.map(context => context.close()));
  }
});
