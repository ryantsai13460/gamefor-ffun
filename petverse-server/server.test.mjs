import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import test from 'node:test';
import { WebSocket } from 'ws';
import { biomeAt, expeditionDestination, EXPEDITION_BIOMES, mayEnterExpeditionBiome, OVERWORLD_BIOMES } from '../assets/petverse/biomes.js';
import { FARM_AREAS } from '../assets/petverse/farming.js';
import { GENERATOR_SITE } from '../assets/petverse/generator.js';
import { PLAYER_SPRINT_SPEED } from '../assets/petverse/movement-rules.js';
import { STORY_POSTS } from '../assets/petverse/story.js';
import { collectionMetrics, EGGS, PETS, REBIRTH_ALTAR, SPAWN, VARIANTS, rebirthPlan, restoreProgress } from '../assets/petverse/model.js';
import { createOnlineClient } from '../assets/petverse/online.js';
import { SEASONAL_EVENTS } from '../assets/petverse/special-families.js';
import { ARMORY_BLACKSMITH } from '../assets/petverse/armory.js';
import { RARITY_SHOP_SITE, RESEARCH_NPCS } from '../assets/petverse/research-sites.js';
import { stoneCostForUpgrade } from '../assets/petverse/upgrade-stones.js';
import { createPetverseServer } from './server.mjs';
import { createInviteLimiter } from './rooms.mjs';
import { openStore } from './store.mjs';

const clientOrigin = 'http://127.0.0.1:4188';
const endpoint = origin => origin.replace('http:', 'ws:') + '/v1/petverse';
const type = expected => message => message.type === expected;
const tagged = (expected, id) => message => message.type === expected && message.requestId === id;

async function walk(client, from, to, stride = 1.35) {
  const steps = Math.ceil(Math.hypot(to.x - from.x, to.z - from.z) / stride);
  for (let step = 1; step <= steps; step++) {
    client.send({ type: 'move', x: from.x + (to.x - from.x) * step / steps,
      z: from.z + (to.z - from.z) * step / steps });
    await delay(210);
  }
}

async function connect(origin, options = {}) {
  const socket = new WebSocket(endpoint(origin), { origin: clientOrigin, handshakeTimeout: 3000 });
  const inbox = [];
  const listeners = new Set();
  socket.on('error', () => {});
  socket.on('message', bytes => {
    const message = JSON.parse(bytes.toString());
    inbox.push(message);
    for (const listener of listeners) listener();
  });
  await once(socket, 'open');
  const send = message => socket.send(JSON.stringify(message));
  const receive = (predicate, timeout = 4000) => new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      listeners.delete(check);
      reject(new Error(`Expected a server message. Buffered types: ${[...new Set(inbox.map(message => message.type))].join(', ')}`));
    }, timeout);
    function check() {
      const index = inbox.findIndex(predicate);
      if (index < 0) return;
      clearTimeout(timer);
      listeners.delete(check);
      resolve(inbox.splice(index, 1)[0]);
    }
    listeners.add(check);
    check();
  });
  send({ type: 'hello', mode: 'create', ...options });
  return {
    socket, send, receive,
    action(requestId, action, expected = 'result') {
      send({ type: 'action', requestId, action });
      return receive(tagged(expected, requestId));
    },
    trade(requestId, step, fields, expected = 'trade-result') {
      send({ type: 'trade', requestId, step, ...fields });
      return receive(tagged(expected, requestId));
    },
    room(requestId, step, expected = 'room-result') {
      send({ type: 'room', requestId, step });
      return receive(tagged(expected, requestId));
    },
    leaderboard(requestId, metric, expected = 'leaderboard-result') {
      send({ type: 'leaderboard', requestId, metric });
      return receive(tagged(expected, requestId));
    },
    async close() {
      if (socket.readyState === WebSocket.CLOSED) return;
      const closed = once(socket, 'close');
      socket.close();
      await closed;
    }
  };
}

async function joinPair(origin) {
  const first = await connect(origin);
  const me = await first.receive(type('welcome'));
  const second = await connect(origin, { mode: 'join', code: me.room.code });
  const other = await second.receive(type('welcome'));
  return { first, second, me, other };
}

const farmEvent = predicate => message => message.type === 'farm' && message.farm.events.some(predicate);
const stateEvent = name => message => message.type === 'player-state' && message.event.type === name;

test('research shops use server position and only charge once for a persistent rank', async context => {
  const directory = await mkdtemp(join(tmpdir(), 'petverse-research-room-'));
  const dbPath = join(directory, 'profiles.sqlite');
  const seed = openStore(dbPath, 10);
  const account = seed.create();
  account.progress.farming.enabled = false;
  account.progress.upgradeStones.mythical = 10;
  seed.checkpoint(account, account.progress);
  seed.close();
  const server = createPetverseServer({ clientOrigins: [clientOrigin], dbPath });
  context.after(async () => { await server.close(); await rm(directory, { recursive: true, force: true }); });
  const origin = await server.listen();
  const player = await connect(origin, { token: account.token });
  const welcome = await player.receive(type('welcome'));
  const npc = RESEARCH_NPCS.find(site => site.id === 'upgrade-merchant');
  const packet = { type: 'research-hub', npcId: npc.id, id: 'magnet-tuning', step: 'buy' };
  const distant = await player.action('research-distant', { ...packet, position: npc, gold: 1000, now: 0 });
  assert.equal(distant.event.code, 'research-hub-distance');
  await walk(player, SPAWN, npc, .95);
  const met = await player.action('research-introduction', { type: 'research-hub', npcId: npc.id, step: 'talk' });
  assert.equal(met.event.type, 'research-hub-talked');
  const purchase = await player.action('research-purchase', packet);
  assert.equal(purchase.event.type, 'research-hub-purchased');
  assert.equal(purchase.progress.upgrades.magnetSpeed, 1);
  assert.equal(purchase.progress.wallet.sunbeams, welcome.progress.wallet.sunbeams - 26);
  assert.deepEqual(purchase.event.stoneCost, stoneCostForUpgrade({ level: 1 }, 0));
  assert.equal(purchase.progress.upgradeStones.mythical, 10 - purchase.event.stoneCost.amount);
  const duplicate = await player.action('research-purchase', packet);
  assert.equal(duplicate.replayed, true);
  assert.equal(duplicate.progress.wallet.sunbeams, purchase.progress.wallet.sunbeams);
  assert.deepEqual(duplicate.progress.upgradeStones, purchase.progress.upgradeStones);
  assert.equal((await player.action('research-buy-again', packet)).event.code, 'research-hub-offer');
  await player.close();
  const resumed = await connect(origin, { token: welcome.token });
  const saved = await resumed.receive(type('welcome'));
  assert.ok(saved.progress.researchHub.introduced.includes(npc.id));
  assert.ok(saved.progress.researchHub.purchased.includes(packet.id));
  assert.equal(saved.progress.upgrades.magnetSpeed, 1);
  assert.deepEqual(saved.progress.upgradeStones, purchase.progress.upgradeStones);
});

test('private festival rewards use server time, ignore forged progress and replay safely', async context => {
  const directory = await mkdtemp(join(tmpdir(), 'petverse-season-'));
  const server = createPetverseServer({ clientOrigins: [clientOrigin], dbPath: join(directory, 'profiles.sqlite') });
  context.after(async () => { await server.close(); await rm(directory, { recursive: true, force: true }); });
  const before = Date.now();
  const player = await connect(await server.listen());
  const welcome = await player.receive(type('welcome'));
  assert.ok(welcome.serverNow >= before && welcome.serverNow <= Date.now());
  const frame = await player.receive(type('farm'));
  assert.ok(frame.serverNow >= welcome.serverNow && frame.serverNow <= Date.now());

  const season = SEASONAL_EVENTS.find(event => event.month === 12);
  const forged = Date.UTC(2012, 0, 1);
  const start = await player.action('start-festival', { type: 'seasonAccept', month: 12, now: forged });
  assert.equal(start.event.type, 'season-accepted');
  assert.ok(start.progress.seasonal.active.startedAt >= welcome.serverNow);
  const command = { type: 'seasonClaim', month: 12, speciesId: season.speciesIds[0], now: forged, crystalsDestroyed: 9999 };
  const premature = await player.action('premature-reward', command);
  assert.equal(premature.event.code, 'season-quest-incomplete');
  const breakIn = await player.action('remote-site', { type: 'seasonVisit', siteId: 'winter-crystal' });
  assert.equal(breakIn.event.code, 'season-site-out-of-range');
  assert.equal((await player.action('festival-hatch', { type: 'hatch', eggId: 'sunmeadow', mode: 'manual' })).event.type, 'hatch');
  const reward = await player.action('festival-reward', command);
  assert.equal(reward.event.type, 'season-claimed');
  assert.ok(reward.event.pet.obtainedAt >= before && reward.event.pet.obtainedAt <= Date.now());
  const actual = new Date(reward.event.pet.obtainedAt);
  assert.deepEqual(reward.event.pet.seasonOrigin, { year: actual.getUTCFullYear(), month: actual.getUTCMonth() + 1 });
  const repeat = await player.action('festival-reward', command);
  assert.equal(repeat.replayed, true);
  assert.deepEqual(repeat.progress.inventory, reward.progress.inventory);
  await player.close();
});

test('authorizes armory crafting, shares fitted gear, and spends one Crystal Buff charge', async context => {
  const directory = await mkdtemp(join(tmpdir(), 'petverse-armory-room-'));
  const dbPath = join(directory, 'game.sqlite');
  const seed = openStore(dbPath, 10);
  const account = seed.create();
  const saved = { ...account.progress, stats: { ...account.progress.stats, crystalsDestroyed: 12 },
    farming: { ...account.progress.farming, enabled: false } };
  seed.record(account, saved, 'armory-room-fixture', { type: 'test-fixture' });
  seed.close();
  const server = createPetverseServer({ clientOrigins: [clientOrigin], dbPath });
  context.after(async () => { await server.close(); await rm(directory, { recursive: true, force: true }); });
  const origin = await server.listen();
  const host = await connect(origin, { token: account.token, compactProgress: true });
  const welcome = await host.receive(type('welcome'));
  const guest = await connect(origin, { mode: 'join', code: welcome.room.code });
  await guest.receive(type('welcome'));

  const craft = { type: 'armoryCraft', itemId: 'trail-scarf', position: ARMORY_BLACKSMITH };
  assert.equal((await host.action('from-the-meadow', craft)).event.code, 'armory-out-of-range');
  await walk(host, SPAWN, ARMORY_BLACKSMITH);
  const bought = await host.action('at-blacksmith', craft);
  assert.equal(bought.event.type, 'armory-crafted');
  assert.equal(bought.progress.wallet.sunbeams, welcome.progress.wallet.sunbeams - 24);
  const replay = await host.action('at-blacksmith', craft);
  assert.equal(replay.progress.wallet.sunbeams, bought.progress.wallet.sunbeams);
  assert.equal(replay.replayed, true);

  const equipped = await host.action('fit-scarf', { type: 'armoryEquip', itemId: 'trail-scarf', petId: 'pet-1' });
  assert.equal(equipped.event.type, 'armory-equipped');
  const renamed = await host.action('nickname', { type: 'rename-pet', petId: 'pet-1', nickname: 'Needle' });
  assert.equal(renamed.progress.inventory[0].nickname, 'Needle');
  const frame = await guest.receive(message => message.type === 'peers' &&
    message.peers.some(peer => peer.pet?.gear.includes('trail-scarf')));
  assert.ok(!JSON.stringify(frame).includes('Needle'), 'personal nicknames stay in the owner profile');
  assert.equal((await host.action('save-a-wardrobe', { type: 'armorySavePreset', slot: 1 })).event.type, 'armory-preset-saved');

  const active = await host.action('use-power', { type: 'activate-crystal-buff', id: 'crystal-power' });
  assert.equal(active.event.type, 'crystal-buff-activated');
  assert.equal(active.progress.crystalBuffs.used['crystal-power'], 1);
  assert.equal((await host.action('double-power', { type: 'activate-crystal-buff', id: 'crystal-power' })).event.code,
    'crystal-buff-unavailable');
  const tick = await host.receive(stateEvent('crystal-buff-tick'));
  assert.ok(tick.progressDelta.crystalBuffs.remainingMs < active.progress.crystalBuffs.remainingMs);
  assert.equal(tick.progressDelta.crystalBuffs.used['crystal-power'], 1);
  host.send({ type: 'buff-presence', visible: false });
  const beforeBreak = await host.action('before-a-break', { type: 'settings', settings: {} });
  await delay(1150);
  const afterBreak = await host.action('after-a-break', { type: 'settings', settings: {} });
  assert.equal(afterBreak.progress.crystalBuffs.remainingMs, beforeBreak.progress.crystalBuffs.remainingMs);
  host.send({ type: 'buff-presence', visible: true });
  const resumed = await host.receive(message => stateEvent('crystal-buff-tick')(message) &&
    message.progressDelta.crystalBuffs.remainingMs < afterBreak.progress.crystalBuffs.remainingMs);
  assert.equal(resumed.progressDelta.crystalBuffs.used['crystal-power'], 1);
});

test('awakens one owned pet in private play, keeps offers stable, and records one payment', async context => {
  const directory = await mkdtemp(join(tmpdir(), 'petverse-giant-awakening-'));
  const dbPath = join(directory, 'game.sqlite');
  const seed = openStore(dbPath, 10);
  const account = seed.create();
  const saved = account.progress;
  saved.inventory.push({ ...saved.inventory[0], id: 'pet-2', nickname: 'Sprig' });
  saved.variantDiscoveries.push('twigpup:titanium');
  saved.nextPetId = 3;
  saved.wallet = { sunbeams: 1000, crystals: 20, ascension: 0 };
  saved.xp = 360;
  saved.rebirths = 1;
  saved.farming.enabled = false;
  saved.armory.unlocked.push('trail-scarf');
  saved.armory.loadouts['pet-2'] = { chest: 'trail-scarf' };
  seed.record(account, saved, 'giant-room-fixture', { type: 'test-fixture' });
  seed.close();

  const server = createPetverseServer({ clientOrigins: [clientOrigin], dbPath });
  context.after(async () => { await server.close(); await rm(directory, { recursive: true, force: true }); });
  const origin = await server.listen();
  const host = await connect(origin, { token: account.token });
  const first = await host.receive(type('welcome'));
  const guest = await connect(origin, { mode: 'join', code: first.room.code });
  const second = await guest.receive(type('welcome'));
  const target = { type: 'awaken-giant', petId: 'pet-2', confirm: true };
  assert.equal((await host.action('giant-unconfirmed', { ...target, confirm: false }, 'error')).code, 'invalid_action');
  assert.equal((await guest.action('giant-foreign-pet', target)).event.code, 'unknown-pet');
  await host.trade('giant-invite', 'invite', { peerId: second.self.id });
  const tradeId = (await host.receive(type('trade'))).trade.id;
  await guest.trade('giant-accept', 'accept', { tradeId });
  await host.trade('giant-offer', 'offer', { tradeId, petIds: ['pet-2'] });
  const blocked = await host.action('giant-held-offer', target);
  assert.equal(blocked.event.code, 'giant-awakening-offered');
  assert.equal(blocked.progress.wallet.sunbeams, 1000);
  await host.trade('giant-withdraw', 'offer', { tradeId, petIds: [] });

  const awakened = await host.action('giant-payment', { ...target, cost: { sunbeams: 0, crystals: 0 }, variant: 'giant-titanium' });
  assert.equal(awakened.event.type, 'giant-awakened');
  assert.equal(awakened.event.pet.id, target.petId);
  assert.equal(awakened.event.pet.variant, 'giant');
  assert.equal(awakened.event.pet.nickname, 'Sprig');
  assert.equal(awakened.progress.armory.loadouts['pet-2'].chest, 'trail-scarf');
  assert.deepEqual(awakened.progress.wallet, { sunbeams: 200, crystals: 8, ascension: 0 });
  await host.action('giant-display', { type: 'unequip-all' });
  await host.action('giant-equip', { type: 'equip', petId: 'pet-2' });
  const visible = await guest.receive(message => message.type === 'peers' &&
    message.peers.some(peer => peer.id === first.self.id && peer.pet?.variant === 'giant'));
  assert.equal(visible.peers.find(peer => peer.id === first.self.id).pet.gear[0], 'trail-scarf');

  await guest.close();
  await host.close();
  const resumed = await connect(origin, { token: account.token });
  const profile = (await resumed.receive(type('welcome'))).progress;
  assert.deepEqual(profile.wallet, awakened.progress.wallet);
  assert.ok(profile.variantDiscoveries.includes('twigpup:giant'));
  assert.equal(profile.inventory[1].nickname, 'Sprig');
  assert.deepEqual(profile.armory.loadouts, awakened.progress.armory.loadouts);
  const repeat = await resumed.action('giant-payment', target);
  assert.equal(repeat.replayed, true);
  assert.deepEqual(repeat.progress.wallet, awakened.progress.wallet);
  assert.equal((await resumed.action('giant-second-payment', target)).event.code, 'giant-awakening-already');
  await resumed.close();
});

test('the Shiny Upgrade Shop validates actual position, charges once per request, and restores rank', async context => {
  const directory = await mkdtemp(join(tmpdir(), 'petverse-rarity-shop-'));
  const dbPath = join(directory, 'game.sqlite');
  const seed = openStore(dbPath, 10);
  const account = seed.create();
  account.progress.xp = 144;
  account.progress.wallet.crystals = 20;
  account.progress.upgradeStones.mythical = 10;
  account.progress.farming.enabled = false;
  seed.record(account, account.progress, 'rarity-shop-fixture', { type: 'test-fixture' });
  seed.close();

  const server = createPetverseServer({ clientOrigins: [clientOrigin], dbPath });
  context.after(async () => { await server.close(); await rm(directory, { recursive: true, force: true }); });
  const origin = await server.listen();
  const player = await connect(origin, { token: account.token });
  await player.receive(type('welcome'));
  const command = { type: 'upgrade', id: 'metallicLuck' };
  const rejected = await player.action('remote-upgrade', { ...command, position: RARITY_SHOP_SITE });
  assert.equal(rejected.event.code, 'rarity-shop-distance');
  assert.equal(rejected.progress.wallet.crystals, 20);
  await walk(player, SPAWN, RARITY_SHOP_SITE);

  const paid = await player.action('buy-metallic-luck', { ...command, rank: 4, cost: 0 });
  assert.equal(paid.event.type, 'upgrade');
  assert.equal(paid.event.spent, 12);
  assert.equal(paid.progress.upgrades.metallicLuck, 1);
  assert.equal(paid.progress.wallet.crystals, 8);
  assert.deepEqual(paid.event.stoneCost, stoneCostForUpgrade({ level: 4 }, 0));
  assert.equal(paid.progress.upgradeStones.mythical, 10 - paid.event.stoneCost.amount);
  await player.close();
  const resumed = await connect(origin, { token: account.token });
  const restored = await resumed.receive(type('welcome'));
  assert.equal(restored.progress.upgrades.metallicLuck, 1);
  assert.equal(restored.progress.wallet.crystals, 8);
  assert.deepEqual(restored.progress.upgradeStones, paid.progress.upgradeStones);
  const duplicate = await resumed.action('buy-metallic-luck', command);
  assert.equal(duplicate.replayed, true);
  assert.equal(duplicate.progress.wallet.crystals, 8);
  assert.deepEqual(duplicate.progress.upgradeStones, paid.progress.upgradeStones);
  await resumed.close();
});

test('loads a completed bestiary, streams compact progress, and hatches and trades new species', async context => {
  const directory = await mkdtemp(join(tmpdir(), 'petverse-bestiary-'));
  const dbPath = join(directory, 'profiles.sqlite');
  const seed = openStore(dbPath, 10);
  const first = seed.create();
  const second = seed.create();
  const egg = EGGS.find(item => item.bestiary && item.level === 1 && !item.biomeId);
  assert.ok(egg);
  const desiredSpecies = egg.pool[0].speciesId;
  const inventoryCount = 1618;
  const owned = PETS.concat(PETS.slice(0, inventoryCount - PETS.length));
  const variantDiscoveries = PETS.flatMap(pet => VARIANTS.filter(form => !pet.giantExclusive || form.size === 'giant')
    .map(form => pet.id + ':' + form.id));
  const variantCount = variantDiscoveries.length;
  const inventory = owned.map(({ id: speciesId, giantExclusive }, index) => ({
    id: 'pet-' + (index + 1), speciesId, variant: giantExclusive ? 'giant' : 'normal', obtainedAt: 1780000000000, favorite: false, locked: false
  }));
  const progress = restoreProgress({
    ...first.progress, xp: 504, rebirths: 2, wallet: { ...first.progress.wallet, sunbeams: 500 },
    upgrades: { ...first.progress.upgrades, capacity: 3, habitatAnnex: 8, habitatReserve: 5, wildlifeVault: 6, autoCollect: 1,
      petDamage: 4, attackRate: 4 },
    settings: { ...first.progress.settings, autoCollectGold: true },
    equipped: [inventory.find(pet => pet.speciesId === desiredSpecies).id],
    inventory, discovered: PETS.map(pet => pet.id),
    variantDiscoveries
  });
  assert.equal(progress.discovered.length, PETS.length);
  assert.equal(progress.variantDiscoveries.length, variantCount);
  assert.equal(progress.inventory.length, inventoryCount);
  seed.record(first, progress, 'bestiary-fixture', { type: 'test-fixture' });
  seed.record(second, { ...second.progress,
    inventory: [...second.progress.inventory, { ...second.progress.inventory[0], id: 'pet-2' }], nextPetId: 3
  }, 'trade-fixture', { type: 'test-fixture' });
  seed.close();

  let server = createPetverseServer({ clientOrigins: [clientOrigin], dbPath });
  const origin = await server.listen();
  const oldWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');
  const oldWebSocket = Object.getOwnPropertyDescriptor(globalThis, 'WebSocket');
  const wire = [];
  const observed = [];
  const sockets = [];
  const storage = new Map([['gamefor-ffun-petverse-accounts-v1', JSON.stringify([[endpoint(origin), first.token]])]]);
  class LoopbackWebSocket extends WebSocket {
    constructor(address) {
      super(address, { origin: clientOrigin });
      sockets.push(this);
      this.on('message', bytes => wire.push(JSON.parse(bytes.toString())));
    }
  }
  Object.defineProperty(globalThis, 'window', {
    configurable: true, value: { location: { hostname: '127.0.0.1' },
      localStorage: { getItem: key => storage.get(key), setItem: (key, value) => storage.set(key, value) } }
  });
  Object.defineProperty(globalThis, 'WebSocket', { configurable: true, value: LoopbackWebSocket });
  const player = createOnlineClient({ onProgress: (progress, event) => observed.push({ progress, event }) });
  context.after(async () => {
    player.destroy();
    await server.close();
    if (oldWindow) Object.defineProperty(globalThis, 'window', oldWindow);
    else delete globalThis.window;
    if (oldWebSocket) Object.defineProperty(globalThis, 'WebSocket', oldWebSocket);
    else delete globalThis.WebSocket;
    await rm(directory, { recursive: true, force: true });
  });
  const welcome = await player.connect(endpoint(origin), { mode: 'create' });
  const guest = await connect(origin, { mode: 'join', code: welcome.room.code, token: second.token });
  const guestWelcome = await guest.receive(type('welcome'));
  assert.equal(welcome.progress.inventory.length, inventoryCount);
  assert.equal(welcome.progress.variantDiscoveries.length, variantCount);
  const welcomeBytes = Buffer.byteLength(JSON.stringify(wire.find(type('welcome'))));
  assert.ok(welcomeBytes > 400_000 && welcomeBytes < 1_000_000, 'the complete restore is below one megabyte');

  async function waitForProgress(eventType) {
    for (let attempt = 0; attempt < 260; attempt++) {
      const update = observed.find(entry => entry.event.type === eventType);
      if (update) return update.progress;
      await delay(100);
    }
    assert.fail('Online client did not receive ' + eventType);
  }

  const collected = await waitForProgress('collect');
  assert.ok(collected.wallet.sunbeams > 500);
  assert.strictEqual(collected.inventory, welcome.progress.inventory);
  assert.strictEqual(collected.variantDiscoveries, welcome.progress.variantDiscoveries);
  await walk({ send: position => player.move(position) }, SPAWN, GENERATOR_SITE);
  const started = await player.command({ type: 'generatorStart' });
  assert.equal(started.event.type, 'generator-start');
  const cranking = await waitForProgress('generator-progress');
  assert.ok(cranking.generator.energy > 0);
  assert.strictEqual(cranking.inventory, started.progress.inventory);
  for (const event of ['crystal-break', 'collect', 'generator-progress']) {
    const update = wire.find(stateEvent(event));
    assert.ok(update?.progressDelta);
    assert.equal(Object.hasOwn(update, 'progress'), false);
    assert.ok(Buffer.byteLength(JSON.stringify(update)) < welcomeBytes / 10);
  }
  const stopped = await player.command({ type: 'generatorStop' });
  const hatch = await player.command({ type: 'hatch', eggId: egg.id, mode: 'manual' });
  assert.equal(hatch.event.type, 'hatch');
  assert.equal(hatch.event.spent, egg.cost);
  assert.equal(hatch.progress.wallet.sunbeams, stopped.progress.wallet.sunbeams - egg.cost);
  assert.ok(egg.pool.some(item => item.speciesId === hatch.event.pets[0].speciesId));
  assert.equal(hatch.progress.inventory.length, inventoryCount + 1);
  const score = await player.leaderboard('collectionScore');
  assert.equal(score.entries.find(entry => entry.id === first.id).score, collectionMetrics(hatch.progress).collectionScore);

  const available = hatch.progress.inventory.find(pet => !hatch.progress.equipped.includes(pet.id) &&
    egg.pool.some(item => item.speciesId === pet.speciesId));
  assert.ok(available, 'a new species from the fixture should be tradable');
  await player.trade('invite', { peerId: guestWelcome.self.id });
  const { trade: { id: tradeId } } = await guest.receive(message => message.type === 'trade' && message.trade.state === 'invited');
  await guest.trade('accept-bestiary', 'accept', { tradeId });
  await player.trade('offer', { tradeId, petIds: [available.id] });
  await guest.trade('offer-bestiary', 'offer', { tradeId, petIds: ['pet-2'] });
  const { trade: { revision } } = await guest.receive(message =>
    message.type === 'trade' && message.trade.mine.length === 1 && message.trade.theirs.length === 1);
  await player.trade('confirm', { tradeId, revision });
  await guest.trade('confirm-bestiary', 'confirm', { tradeId, revision });
  const traded = await guest.receive(stateEvent('trade'));
  assert.ok(traded.progress.inventory.some(pet => pet.speciesId === available.speciesId));
  assert.equal((await waitForProgress('trade')).inventory.length, inventoryCount + 1);

  const closed = once(sockets[0], 'close');
  player.disconnect();
  await closed;
  await server.close();
  server = createPetverseServer({ clientOrigins: [clientOrigin], dbPath });
  await server.listen(Number(new URL(origin).port));
  const resumed = await player.connect(endpoint(origin), { mode: 'create' });
  assert.equal(resumed.self.id, welcome.self.id);
  assert.equal(resumed.progress.inventory.length, inventoryCount + 1);
  assert.equal(resumed.progress.variantDiscoveries.length, variantCount);
  assert.equal(resumed.progress.wallet.sunbeams, hatch.progress.wallet.sunbeams);
});

test('requires an approved origin and refuses unknown resume tokens', async context => {
  assert.throws(() => createPetverseServer({ clientOrigins: 'https://example.com/with-path' }), /origins/);
  const server = createPetverseServer({ clientOrigins: [clientOrigin] });
  context.after(() => server.close());
  const origin = await server.listen();
  assert.equal((await fetch(`${origin}/healthz`)).status, 200);
  const denied = new WebSocket(endpoint(origin), { origin: 'https://not-allowed.example.com', handshakeTimeout: 3000 });
  denied.on('error', () => {});
  const [, response] = await once(denied, 'unexpected-response');
  assert.equal(response.statusCode, 403);
  response.resume();
  denied.terminate();
  const unknown = await connect(origin, { token: 'a'.repeat(43) });
  assert.equal((await unknown.receive(type('error'))).code, 'invalid_token');
  await unknown.close();
});

test('private codes control membership, capacity, host controls and room-scoped rankings', async context => {
  const server = createPetverseServer({ clientOrigins: [clientOrigin] });
  context.after(() => server.close());
  const origin = await server.listen();
  const automatic = await connect(origin, { mode: undefined });
  assert.equal((await automatic.receive(type('error'))).code, 'private_room_required');
  const invalid = await connect(origin, { mode: 'join', code: 'PET-0000000000' });
  assert.equal((await invalid.receive(type('error'))).code, 'invalid_code');

  const first = await connect(origin, { maxPlayers: 2 });
  const me = await first.receive(type('welcome'));
  assert.match(me.room.code, /^PET-[0-9A-F]{10}$/);
  assert.equal(me.room.hostId, me.self.id);
  assert.equal(me.room.maxPlayers, 2);
  assert.deepEqual(me.peers, []);
  const second = await connect(origin, { mode: 'join', code: me.room.code.toLowerCase() });
  const other = await second.receive(type('welcome'));
  assert.equal(other.room.id, me.room.id);
  assert.equal(other.room.playerCount, 2);
  assert.equal(Object.hasOwn(other.room, 'code'), false);
  assert.deepEqual(other.peers.map(peer => peer.id), [me.self.id]);
  const full = await connect(origin, { mode: 'join', code: me.room.code });
  assert.equal((await full.receive(type('error'))).code, 'room_full');

  const stranger = await connect(origin);
  const isolated = await stranger.receive(type('welcome'));
  assert.notEqual(isolated.room.id, me.room.id);
  assert.deepEqual(isolated.peers, []);
  assert.equal((await first.trade('cross-room', 'invite', { peerId: isolated.self.id }, 'error')).code, 'player_unavailable');
  await first.action('verified-hatch', { type: 'hatch', eggId: 'sunmeadow', mode: 'manual' });
  const ranking = await second.leaderboard('verified-ranking', 'eggsHatched');
  assert.deepEqual(ranking.entries.map(entry => [entry.id, entry.score]), [[me.self.id, 1], [other.self.id, 0]]);
  assert.deepEqual((await stranger.leaderboard('private-ranking', 'eggsHatched')).entries.map(entry => entry.id), [isolated.self.id]);
  assert.equal((await second.leaderboard('bad-ranking', 'anything', 'error')).code, 'invalid_metric');

  assert.equal((await second.room('not-host', 'regenerate', 'error')).code, 'host_only');
  await first.room('renew-code', 'regenerate');
  const rotated = await first.receive(message => message.type === 'room' && message.room.code !== me.room.code);
  assert.match(rotated.room.code, /^PET-[0-9A-F]{10}$/);
  assert.equal(rotated.room.id, me.room.id);
  assert.equal(Object.hasOwn((await second.receive(type('room'))).room, 'code'), false);
  const oldCode = await connect(origin, { mode: 'join', code: me.room.code });
  assert.equal((await oldCode.receive(type('error'))).code, 'invalid_code');

  await second.close();
  await first.receive(message => message.type === 'room' && message.room.playerCount === 1 && message.room.code === rotated.room.code);
  const returning = await connect(origin, { mode: 'join', code: rotated.room.code, token: other.token });
  assert.equal((await returning.receive(type('welcome'))).self.id, other.self.id);
  assert.equal((await returning.room('guest-close', 'close', 'error')).code, 'host_only');
  await first.room('host-close', 'close');
  assert.match((await returning.receive(type('room-closed'))).message, /host closed/i);
  const closed = await connect(origin, { mode: 'join', code: rotated.room.code });
  assert.equal((await closed.receive(type('error'))).code, 'invalid_code');
});

test('expires invitations with the room and limits repeated invalid-code attempts', async context => {
  const server = createPetverseServer({ clientOrigins: [clientOrigin], roomLifetimeMs: 200 });
  context.after(() => server.close());
  const origin = await server.listen();
  const host = await connect(origin);
  const opened = await host.receive(type('welcome'));
  assert.match((await host.receive(type('room-closed'))).message, /expired/i);
  for (let attempt = 0; attempt < 13; attempt++) {
    const retry = await connect(origin, { mode: 'join', code: opened.room.code });
    assert.equal((await retry.receive(type('error'))).code, attempt < 12 ? 'invalid_code' : 'invite_cooldown');
    await retry.close();
  }
  const limiter = createInviteLimiter({ limit: 2, intervalMs: 100, addressLimit: 1 });
  assert.equal(limiter.take('address-a', 0), true);
  assert.equal(limiter.take('address-b', 1), false);
  assert.equal(limiter.take('address-a', 2), true);
  assert.equal(limiter.take('address-a', 3), false);
  assert.equal(limiter.take('address-b', 100), true);
});

test('synchronizes two real peers and validates movement, proximity, and server-owned rewards', async context => {
  const server = createPetverseServer({ clientOrigins: [clientOrigin] });
  context.after(() => server.close());
  const origin = await server.listen();
  const { first, second, me, other } = await joinPair(origin);
  assert.notEqual(me.self.id, other.self.id);
  assert.match(me.token, /^[A-Za-z0-9_-]{43}$/);
  assert.deepEqual(me.progress.wallet, { sunbeams: 40, crystals: 0, ascension: 0 });
  assert.equal((await first.action('too-far', { type: 'gather', nodeId: 'path-bloom' })).event.type, 'error');
  first.send({ type: 'move', x: -1.6, z: 10, heading: 0.7 });
  const synced = await second.receive(message => message.type === 'peers' && message.peers.some(peer => peer.id === me.self.id && peer.x === -1.6));
  assert.equal(synced.peers[0].z, 10);
  assert.equal(synced.peers[0].pet.speciesId, 'twigpup');
  const gathered = await first.action('gather-once', { type: 'gather', nodeId: 'path-bloom', sunbeams: 999_999_999 });
  assert.equal(gathered.event.type, 'gather');
  assert.equal(gathered.progress.wallet.sunbeams, 40);
  assert.ok(gathered.event.drop.sunbeams < 100);
  await second.receive(message => message.type === 'resources' && message.nodeReadyAt['path-bloom'] > Date.now());
  assert.equal((await second.action('room-node-busy', { type: 'gather', nodeId: 'path-bloom' })).event.code, 'node-cooldown');
  const replayed = await first.action('gather-once', { type: 'gather', nodeId: 'path-bloom' });
  assert.equal(replayed.replayed, true);
  assert.equal(replayed.version, gathered.version);
  assert.deepEqual(replayed.progress.wallet, gathered.progress.wallet);
  assert.equal((await second.action('steal-drop', { type: 'collect', dropId: gathered.event.drop.id })).event.type, 'error');
  await delay(Math.max(0, gathered.event.drop.readyAt - Date.now()) + 10);
  const collected = await first.action('collect-once', { type: 'collect', dropId: gathered.event.drop.id, sunbeams: 999_999 });
  assert.equal(collected.event.type, 'collect');
  assert.equal(collected.progress.wallet.sunbeams, 40 + gathered.event.drop.sunbeams);
  assert.equal((await first.action('collect-again', { type: 'collect', dropId: gathered.event.drop.id })).event.type, 'error');

  first.send({ type: 'move', x: 25, z: -26 });
  const correction = await first.receive(type('position'));
  assert.equal(correction.x, -1.6);
  assert.equal(correction.z, 10);
  assert.equal((await second.action('fake-wallet', { type: 'set-wallet', sunbeams: 999 }, 'error')).code, 'invalid_action');
  const hatch = await second.action('hatch', { type: 'hatch', eggId: 'sunmeadow', mode: 'manual', count: 3, random: 0.999999 });
  assert.equal(hatch.event.type, 'hatch');
  assert.equal(hatch.event.pets.length, 1);
  assert.equal(hatch.progress.wallet.sunbeams, 22);
  assert.equal(hatch.progress.inventory.length, 2);
  await first.close();
  await second.receive(message => message.type === 'peers' && message.peers.length === 0);
});

test('accepts sustained sprint movement and shares bulk unequip without deleting a saved pet', async context => {
  const server = createPetverseServer({ clientOrigins: [clientOrigin] });
  context.after(() => server.close());
  const origin = await server.listen();
  const { first, second, me } = await joinPair(origin);
  const stepLength = PLAYER_SPRINT_SPEED * .18;
  const steps = 13;
  for (let step = 1; step <= steps; step++) {
    await delay(180);
    first.send({ type: 'move', x: SPAWN.x + step * stepLength, z: SPAWN.z });
  }
  const lastX = SPAWN.x + stepLength * steps;
  await second.receive(message => message.type === 'peers' && message.peers.some(peer => peer.id === me.self.id && peer.x === lastX));

  const cleared = await first.action('clear-equipped-team', { type: 'unequip-all' });
  assert.deepEqual(cleared.event, { type: 'unequip-all', count: 1 });
  assert.deepEqual(cleared.progress.equipped, []);
  assert.deepEqual(cleared.progress.inventory, me.progress.inventory);
  await second.receive(message => message.type === 'peers' && message.peers.some(peer => peer.id === me.self.id && peer.pet === null));
  await first.close();
  await second.receive(message => message.type === 'peers' && !message.peers.some(peer => peer.id === me.self.id));
  const resumed = await connect(origin, { token: me.token });
  const restored = (await resumed.receive(type('welcome'))).progress;
  assert.deepEqual(restored.equipped, []);
  assert.deepEqual(restored.inventory, me.progress.inventory);
});

test('synchronizes public expedition travel while protecting earned activities and disconnected terrain', async context => {
  const directory = await mkdtemp(join(tmpdir(), 'petverse-expedition-'));
  const dbPath = join(directory, 'petverse.sqlite');
  const seed = openStore(dbPath, 10);
  const profile = seed.create();
  const biome = EXPEDITION_BIOMES.find(area => area.id === 'glasswater');
  const egg = EGGS.find(item => item.id === biome.eggId);
  const unlocked = { ...profile.progress, xp: 12 * biome.level * (biome.level - 1),
    wallet: { ...profile.progress.wallet, sunbeams: 500 } };
  seed.record(profile, unlocked, 'earned-expedition-fixture', { type: 'test-fixture' });
  seed.close();

  const server = createPetverseServer({ clientOrigins: [clientOrigin], dbPath });
  context.after(async () => { await server.close(); await rm(directory, { recursive: true, force: true }); });
  const origin = await server.listen();
  const host = await connect(origin, { token: profile.token });
  const entered = await host.receive(type('welcome'));
  const observer = await connect(origin, { mode: 'join', code: entered.room.code });
  const fresh = await observer.receive(type('welcome'));
  const observePosition = (client, id, { x, z }) => client.receive(message =>
    message.type === 'peers' && message.peers.some(peer => peer.id === id && Math.hypot(peer.x - x, peer.z - z) < .001))
    .catch(error => { throw new Error(`Peer ${id} did not reach ${x}, ${z}.`, { cause: error }); });
  const travel = (client, requestId, areaId) => client.action(requestId, { type: 'expedition-travel', areaId });

  assert.equal((await travel(host, 'unknown-destination', 'ocean')).event.code, 'expedition-unknown');
  const offsiteEgg = await host.action('distant-coast-egg', { type: 'hatch', eggId: egg.id, mode: 'manual', position: biome.egg });
  assert.equal(offsiteEgg.event.code, 'egg-out-of-range');
  assert.equal((await host.action('assign-before-travel', { type: 'assign-farm-here' })).progress.farming.area, 'sunstep');

  const approach = biome.entry;
  await Promise.all([walk(host, SPAWN, GENERATOR_SITE), walk(observer, SPAWN, approach)]);
  const pastGate = { x: approach.x + 1, z: approach.z };
  assert.equal(biomeAt(approach), null);
  assert.equal(biomeAt(pastGate)?.id, biome.id);
  assert.equal(mayEnterExpeditionBiome(fresh.progress, pastGate.x, pastGate.z, approach), true);
  assert.equal(mayEnterExpeditionBiome(fresh.progress, pastGate.x, pastGate.z, biome.arrival), true);
  const grove = expeditionDestination(fresh.progress, 'luminous-grove');
  assert.equal(mayEnterExpeditionBiome(fresh.progress, grove.x, grove.z, pastGate), false);
  observer.send({ type: 'move', ...pastGate, heading: 0 });
  await observePosition(host, fresh.self.id, pastGate);
  observer.send({ type: 'move', x: grove.x, z: grove.z, heading: 0 });
  const corrected = await observer.receive(type('position'));
  assert.equal(corrected.x, pastGate.x);
  assert.equal(corrected.z, pastGate.z);
  const backingAway = { x: approach.x - 0.7, z: approach.z };
  await delay(220);
  observer.send({ type: 'move', ...backingAway, heading: 0 });
  await observePosition(host, fresh.self.id, backingAway);

  const crank = await host.action('charge-before-travel', { type: 'generatorStart' });
  assert.equal(crank.event.type, 'generator-start');
  await host.receive(message => message.type === 'farm' && message.generator.active);
  const arrived = await host.action('travel-coast', { type: 'expedition-travel', areaId: biome.id, x: 999, z: 999 });
  const destination = expeditionDestination(unlocked, biome.id);
  assert.deepEqual(arrived.event, { type: 'expedition-travel', areaId: biome.id, position: destination });
  assert.equal(arrived.progress.farming.area, 'sunstep');
  assert.deepEqual(await host.receive(type('position')), { type: 'position', ...destination });
  await observePosition(observer, entered.self.id, destination);
  assert.ok(entered.farm.crystals.some(crystal => crystal.areaId === biome.id && crystal.x > 27));
  const immediateReturn = await travel(host, 'travel-cooldown', 'meadow');
  assert.equal(immediateReturn.event.code, 'expedition-cooldown');

  const coastStep = { x: destination.x, z: destination.z + 0.45 };
  host.send({ type: 'move', ...coastStep, heading: 0.2 });
  await observePosition(observer, entered.self.id, coastStep);
  await walk(host, coastStep, biome.egg);
  const hatched = await host.action('station-coast-egg', { type: 'hatch', eggId: egg.id, mode: 'manual' });
  assert.equal(hatched.event.type, 'hatch');
  assert.equal(hatched.event.spent, egg.cost);
  assert.ok(egg.pool.some(item => item.speciesId === hatched.event.pets[0].speciesId));
  await delay(Math.max(0, immediateReturn.event.retryAt - Date.now()) + 25);
  const storedCharge = await host.action('saved-coast-charge', { type: 'generatorSelect', eggId: 'sunmeadow' });
  assert.equal(storedCharge.progress.generator.energy, arrived.progress.generator.energy);
  const returned = await travel(host, 'return-to-meadow', 'meadow');
  assert.deepEqual(returned.event.position, expeditionDestination(unlocked, 'meadow'));
  await observePosition(observer, entered.self.id, returned.event.position);
  const replayed = await travel(host, 'travel-coast', biome.id);
  assert.equal(replayed.replayed, true);
  assert.deepEqual(replayed.event.position, returned.event.position);
  assert.deepEqual((await travel(observer, 'visit-coast', biome.id)).event.position, destination);
  await observePosition(host, fresh.self.id, destination);
  await walk(observer, destination, biome.egg);
  assert.equal((await observer.action('low-level-coast-egg', { type: 'hatch', eggId: egg.id, mode: 'manual' })).event.code, 'egg-locked');
});

test('shares hits and respawns while crediting upgrade stones only to the miner', async context => {
  const server = createPetverseServer({ clientOrigins: [clientOrigin] });
  context.after(() => server.close());
  const origin = await server.listen();
  const { first, second, me, other } = await joinPair(origin);
  assert.ok(me.farm.crystals.length > 0);
  assert.equal(me.generator.active, false);
  const activeParty = await first.receive(message => message.type === 'farm' &&
    message.farm.pets.some(pet => pet.ownerId === me.self.id && pet.targetId) &&
    message.farm.pets.some(pet => pet.ownerId === other.self.id && pet.targetId), 12_000);
  const twoTargets = activeParty.farm.pets.map(pet => pet.targetId);
  assert.equal(new Set(twoTargets).size, 2, 'starter pets should spread across the near Sunglass sites');
  await second.action('stop-farming', { type: 'farm-settings', settings: { enabled: false } });

  const hit = await first.receive(farmEvent(event => event.type === 'damage' && event.ownerId === me.self.id), 6000);
  const firstHit = hit.farm.events.find(event => event.type === 'damage' && event.ownerId === me.self.id);
  const mirrored = await second.receive(farmEvent(event => event.id === firstHit.id));
  assert.deepEqual(mirrored.farm, hit.farm);
  const injured = hit.farm.crystals.find(crystal => crystal.id === firstHit.crystalId);
  assert.ok(injured.health < injured.maxHealth && injured.health > 0);

  const spoiled = await second.action('forged-crystal', { type: 'crystal-break', crystalId: injured.id, gold: 1000 }, 'error');
  assert.equal(spoiled.code, 'invalid_action');
  const firstBreak = await first.receive(stateEvent('crystal-break'), 32_000);
  const { drop } = firstBreak.event;
  const broken = await second.receive(farmEvent(event => event.type === 'break' && event.crystalId === drop.crystalId));
  assert.equal(broken.farm.crystals.find(site => site.id === drop.crystalId).health, 0);
  assert.ok(broken.farm.crystals.find(site => site.id === drop.crystalId).readyAt > Date.now());
  assert.equal(firstBreak.progress.wallet.sunbeams, me.progress.wallet.sunbeams, 'a break should mint a drop before it pays Gold');
  assert.deepEqual(firstBreak.event.stonesEarned, { mythical: 1, chromatic: 0 });
  assert.deepEqual(firstBreak.progress.upgradeStones, { mythical: 1, chromatic: 0 });
  assert.equal((await second.action('peer-drop', { type: 'collect', dropId: drop.id })).event.code, 'drop-unavailable');
  const rejectedUpgrade = await second.action('client-stones', { type: 'upgrade', id: 'petDamage', cost: 0,
    upgradeStones: { mythical: 20 } });
  assert.equal(rejectedUpgrade.event.code, 'insufficient-upgrade-stones');
  assert.deepEqual(rejectedUpgrade.progress.upgradeStones, { mythical: 0, chromatic: 0 });
  await delay(Math.max(0, drop.readyAt - Date.now()) + 40);
  const collected = await first.action('mined-gold', { type: 'collect', dropId: drop.id });
  assert.equal(collected.event.type, 'collect');
  assert.equal(collected.progress.wallet.sunbeams, me.progress.wallet.sunbeams + drop.sunbeams);
  assert.equal((await first.action('same-claimed-gold', { type: 'collect', dropId: drop.id })).event.code, 'drop-unavailable');
  const replay = await first.action('mined-gold', { type: 'collect', dropId: drop.id });
  assert.equal(replay.replayed, true);
  assert.equal(replay.progress.wallet.sunbeams, collected.progress.wallet.sunbeams);
  assert.deepEqual(replay.progress.upgradeStones, collected.progress.upgradeStones);
  const purchased = await first.action('starter-stone-purchase', { type: 'upgrade', id: 'petDamage' });
  assert.equal(purchased.event.type, 'upgrade');
  assert.deepEqual(purchased.event.stoneCost, { stone: 'mythical', amount: 1 });
  assert.deepEqual(purchased.progress.wallet, collected.progress.wallet);
  assert.equal(purchased.progress.upgradeStones.mythical, collected.progress.upgradeStones.mythical - 1);

  const otherRoom = await connect(origin);
  await otherRoom.receive(type('welcome'));
  const isolated = await otherRoom.receive(type('farm'));
  assert.ok(isolated.farm.pets.every(pet => pet.ownerId !== me.self.id && pet.ownerId !== other.self.id));
  const regenerated = await second.receive(farmEvent(event => event.type === 'respawn' && event.crystalId === drop.crystalId), 9000);
  const newCrystal = regenerated.farm.crystals.find(site => site.id === drop.crystalId);
  assert.ok(newCrystal.health > 0);
  assert.equal(newCrystal.readyAt, 0);
  await first.close();
  const resumed = await connect(origin, { token: me.token });
  const restored = await resumed.receive(type('welcome'));
  assert.equal(restored.progress.upgrades.petDamage, 1);
  const replayedUpgrade = await resumed.action('starter-stone-purchase', { type: 'upgrade', id: 'petDamage' });
  assert.equal(replayedUpgrade.replayed, true);
  assert.deepEqual(replayedUpgrade.progress.upgradeStones, restored.progress.upgradeStones);
});

test('assigned pets keep earning remote Gold while the server advances a verified crank and save', async context => {
  const directory = await mkdtemp(join(tmpdir(), 'petverse-workshop-'));
  const dbPath = join(directory, 'petverse.sqlite');
  const seed = openStore(dbPath, 10);
  const profile = seed.create();
  const ready = { ...profile.progress, xp: 48, wallet: { ...profile.progress.wallet, sunbeams: 130 },
    upgradeStones: { mythical: 1, chromatic: 0 } };
  seed.record(profile, ready, 'seed-earned-workshop', { type: 'test-fixture' });
  seed.close();

  const server = createPetverseServer({ clientOrigins: [clientOrigin], dbPath });
  context.after(async () => { await server.close(); await rm(directory, { recursive: true, force: true }); });
  const origin = await server.listen();
  const host = await connect(origin, { token: profile.token });
  const entered = await host.receive(type('welcome'));
  const observer = await connect(origin, { mode: 'join', code: entered.room.code });
  await observer.receive(type('welcome'));
  await observer.action('watch-no-pet', { type: 'farm-settings', settings: { enabled: false } });

  const locked = await host.action('locked-field', { type: 'farm-settings', settings: { area: 'ember-verge' } });
  assert.equal(locked.event.type, 'error');
  const tooFar = await host.action('fake-workshop-position', { type: 'generatorStart', position: GENERATOR_SITE });
  assert.equal(tooFar.event.code, 'generator-out-of-range');
  const unearned = await host.action('fake-generator-charge', { type: 'generatorClaim', eggId: 'sunmeadow', energy: 100000 });
  assert.equal(unearned.event.type, 'error');
  const bought = await host.action('eligible-remote-magnet', { type: 'upgrade', id: 'remoteMagnet' });
  assert.equal(bought.event.type, 'upgrade');
  const field = FARM_AREAS[0];
  const assigned = await host.action('assign-at-sunstep', { type: 'assign-farm-here' });
  assert.equal(assigned.progress.farming.area, field.id);
  await walk(host, SPAWN, GENERATOR_SITE);

  const started = await host.action('operate-real-crank', { type: 'generatorStart' });
  assert.equal(started.event.type, 'generator-start');
  assert.equal(started.progress.generator.operations, 1);
  const work = await host.receive(message => message.type === 'farm' && message.generator.active &&
    message.farm.pets.some(pet => pet.ownerId === entered.self.id && pet.targetId?.startsWith(`${field.id}-`)), 12_000);
  assert.ok(work.farm.pets.some(pet => Math.hypot(pet.x - GENERATOR_SITE.x, pet.z - GENERATOR_SITE.z) > 7));
  const charge = await host.receive(stateEvent('generator-progress'));
  assert.ok(charge.progress.generator.energy > started.progress.generator.energy);
  const remote = await host.receive(message => stateEvent('collect')(message) && message.version > started.version &&
    message.event.remote && message.progress.stats.crankGold > 0, 24_000);
  assert.ok(remote.progress.wallet.sunbeams > started.progress.wallet.sunbeams);
  assert.equal(remote.event.areaId, field.id);
  const sameBreak = await observer.receive(farmEvent(event => event.type === 'break' && event.ownerId === entered.self.id &&
    event.areaId === field.id), 6000);
  assert.ok(sameBreak.farm.crystals.some(site => site.areaId === field.id && site.health === 0));
  assert.equal((await host.action('already-gathered-remotely', { type: 'collect', dropId: remote.event.dropId })).event.code, 'drop-unavailable');

  const paused = await host.action('stop-the-crank', { type: 'generatorStop' });
  assert.equal(paused.event.type, 'generator-stop');
  await delay(650);
  const pausedEnergy = await host.action('check-paused-energy', { type: 'generatorSelect', eggId: 'sunmeadow' });
  assert.equal(pausedEnergy.progress.generator.energy, paused.progress.generator.energy);
  const restarted = await host.action('restart-at-crank', { type: 'generatorStart' });
  assert.equal(restarted.progress.generator.operations, 2);

  await host.close();
  await server.close();
  const restoredServer = createPetverseServer({ clientOrigins: [clientOrigin], dbPath });
  try {
    const returning = await connect(await restoredServer.listen(), { token: profile.token });
    const saved = await returning.receive(type('welcome'));
    assert.equal(saved.self.id, entered.self.id);
    assert.equal(saved.progress.farming.area, field.id);
    assert.equal(saved.progress.upgrades.remoteMagnet, 1);
    assert.ok(saved.progress.generator.energy >= charge.progress.generator.energy);
    assert.equal(saved.progress.generator.operations, 2);
    assert.ok(saved.progress.stats.crankGold >= remote.progress.stats.crankGold);
    const stopped = await returning.receive(type('farm'));
    assert.equal(stopped.generator.active, false);
    const replay = await returning.action('restart-at-crank', { type: 'generatorStart' });
    assert.equal(replay.replayed, true);
    assert.equal((await returning.receive(type('farm'))).generator.active, false);
    await returning.close();
  } finally {
    await restoredServer.close();
  }
});

test('restores inventory, preferences and action receipts after a SQLite restart', async context => {
  const directory = await mkdtemp(join(tmpdir(), 'petverse-online-'));
  const dbPath = join(directory, 'petverse.sqlite');
  const firstServer = createPetverseServer({ clientOrigins: [clientOrigin], dbPath });
  context.after(async () => { await firstServer.close(); await rm(directory, { recursive: true, force: true }); });
  const firstOrigin = await firstServer.listen();
  const player = await connect(firstOrigin);
  const welcome = await player.receive(type('welcome'));
  const saved = await player.action('prefs', { type: 'settings', settings: { stopVariants: { shiny: false, mythic: true } } });
  assert.equal(saved.progress.settings.stopVariants.shiny, false);
  assert.equal(saved.progress.settings.stopVariants.mythic, true);
  const hatched = await player.action('my-hatch', { type: 'hatch', eggId: 'sunmeadow', mode: 'manual' });
  const duplicateGuest = await connect(firstOrigin, { token: welcome.token });
  assert.equal((await duplicateGuest.receive(type('error'))).code, 'active_session');
  await player.close();
  await firstServer.close();
  assert.equal((await readFile(dbPath)).includes(Buffer.from(welcome.token)), false);

  const reopened = createPetverseServer({ clientOrigins: [clientOrigin], dbPath });
  context.after(() => reopened.close());
  const restored = await connect(await reopened.listen(), { token: welcome.token });
  const state = await restored.receive(type('welcome'));
  assert.equal(state.self.id, welcome.self.id);
  assert.equal(state.token, welcome.token);
  assert.equal(state.version, hatched.version);
  assert.deepEqual(state.progress.wallet, hatched.progress.wallet);
  assert.deepEqual(state.progress.inventory, hatched.progress.inventory);
  assert.equal(state.progress.settings.stopVariants.shiny, false);
  const result = await restored.action('my-hatch', { type: 'hatch', eggId: 'sunmeadow', mode: 'manual' });
  assert.equal(result.replayed, true);
  assert.deepEqual(result.progress.inventory, hatched.progress.inventory);
});

test('validates earned achievements and rebirth against the player position and committed profile', async context => {
  const directory = await mkdtemp(join(tmpdir(), 'petverse-rebirth-'));
  context.after(() => rm(directory, { recursive: true, force: true }));
  const dbPath = join(directory, 'petverse.sqlite');
  const seed = openStore(dbPath, 10);
  const profile = seed.create();
  const ready = structuredClone(profile.progress);
  ready.xp = 1200;
  ready.wallet.sunbeams = 5000;
  ready.wallet.crystals = 100;
  seed.record(profile, ready, 'seed-rebirth-test', { type: 'test-fixture' });
  seed.close();

  const server = createPetverseServer({ clientOrigins: [clientOrigin], dbPath });
  const player = await connect(await server.listen(), { token: profile.token });
  try {
    await player.receive(type('welcome'));
    const unearned = await player.action('unearned', { type: 'claim', achievementId: 'first-hatch', ascension: 1000 });
    assert.equal(unearned.event.code, 'achievement-incomplete');
    await player.action('earn', { type: 'hatch', eggId: 'sunmeadow', mode: 'manual' });
    const claimed = await player.action('claim', { type: 'claim', achievementId: 'first-hatch', ascension: 1000 });
    assert.equal(claimed.event.type, 'claim');
    assert.equal(claimed.progress.wallet.ascension, 1);
    assert.equal((await player.action('claim-twice', { type: 'claim', achievementId: 'first-hatch' })).event.code, 'achievement-claimed');

    const spoofed = await player.action('remote-altar', { type: 'rebirth', confirm: true, position: { ...REBIRTH_ALTAR } });
    assert.equal(spoofed.event.code, 'rebirth-out-of-range');
    assert.equal(spoofed.progress.rebirths, 0);
    await walk(player, SPAWN, REBIRTH_ALTAR);
    const plan = rebirthPlan(claimed.progress);
    assert.equal(plan.available, true);
    const reborn = await player.action('altar-offering', { type: 'rebirth', confirm: true });
    assert.equal(reborn.event.type, 'rebirth');
    assert.equal(reborn.progress.rebirths, 1);
    assert.deepEqual(reborn.progress.inventory, claimed.progress.inventory);
    assert.equal(reborn.progress.wallet.sunbeams, claimed.progress.wallet.sunbeams - plan.requirements.sunbeams);
    assert.equal(reborn.progress.wallet.ascension, claimed.progress.wallet.ascension + plan.rewards.ascension);
    await player.close();
  } finally {
    await server.close();
  }
  const reopened = openStore(dbPath, 10);
  try {
    const persisted = reopened.restore(profile.token);
    assert.equal(persisted.progress.rebirths, 1);
    assert.deepEqual(persisted.progress.achievements, ['first-hatch']);
  } finally {
    reopened.close();
  }
});

test('requires consent on both sides of a current trade and commits both inventories together', async context => {
  const server = createPetverseServer({ clientOrigins: [clientOrigin] });
  context.after(() => server.close());
  const origin = await server.listen();
  const { first, second, me: a, other: b } = await joinPair(origin);
  const [aHatch, bHatch] = await Promise.all([first, second].map(async client => {
    await client.action('no-auto-equip', { type: 'settings', settings: { autoEquip: false, lockRare: false } });
    return client.action('hatch', { type: 'hatch', eggId: 'sunmeadow', mode: 'manual' });
  }));
  const aPet = aHatch.event.pets[0];
  const bPet = bHatch.event.pets[0];
  await first.trade('invite', 'invite', { peerId: b.self.id });
  const invitation = (await second.receive(message => message.type === 'trade' && message.trade.state === 'invited')).trade;
  assert.equal(invitation.peer.id, a.self.id);
  assert.equal(invitation.initiatedByMe, false);
  const tradeId = invitation.id;
  const initiatorAccept = await first.trade('try-own-accept', 'accept', { tradeId }, 'error');
  assert.equal(initiatorAccept.code, 'trade_pending');
  await second.trade('accept', 'accept', { tradeId });
  const invalid = await first.trade('equipped', 'offer', { tradeId, petIds: ['pet-1'] }, 'error');
  assert.equal(invalid.code, 'invalid_offer');
  await first.trade('offer', 'offer', { tradeId, petIds: [aPet.id] });
  await second.trade('offer', 'offer', { tradeId, petIds: [bPet.id] });

  const bothOffers = (await first.receive(message => message.type === 'trade' && message.trade.revision === 2)).trade;
  assert.equal(bothOffers.mine[0].speciesId, aPet.speciesId);
  assert.equal(bothOffers.theirs[0].speciesId, bPet.speciesId);
  await first.trade('first-confirm', 'confirm', { tradeId, revision: bothOffers.revision });
  const approved = await second.receive(message => message.type === 'trade' && message.trade.confirmedByPeer);
  assert.equal(approved.trade.confirmedByMe, false);
  await second.trade('clear', 'offer', { tradeId, petIds: [] });
  await second.trade('restore-offer', 'offer', { tradeId, petIds: [bPet.id] });
  const current = (await first.receive(message => message.type === 'trade' && message.trade.revision === 4)).trade;
  assert.equal(current.confirmedByMe, false);
  assert.equal((await first.trade('stale', 'confirm', { tradeId, revision: 2 }, 'error')).code, 'offer_changed');
  await delay(1050);
  await second.trade('second-confirm', 'confirm', { tradeId, revision: current.revision });
  await first.trade('first-confirm-final', 'confirm', { tradeId, revision: current.revision });
  const [aTrade, bTrade] = await Promise.all([first.receive(type('player-state')), second.receive(type('player-state'))]);
  assert.equal(aTrade.progress.inventory.length, 2);
  assert.equal(bTrade.progress.inventory.length, 2);
  assert.equal(aTrade.progress.inventory.some(pet => pet.id === aPet.id), false);
  assert.equal(bTrade.progress.inventory.some(pet => pet.id === bPet.id), false);
  assert.equal(aTrade.progress.inventory.at(-1).speciesId, bPet.speciesId);
  assert.equal(bTrade.progress.inventory.at(-1).speciesId, aPet.speciesId);
  assert.equal(aTrade.version, aHatch.version + 1);
  assert.equal(bTrade.version, bHatch.version + 1);
  assert.equal((await first.trade('confirm-again', 'confirm', { tradeId, revision: current.revision }, 'error')).code, 'trade_unavailable');
  await first.close();
  const restored = await connect(origin, { mode: 'join', code: a.room.code, token: a.token });
  assert.deepEqual((await restored.receive(type('welcome'))).progress.inventory, aTrade.progress.inventory);
});

test('rolls back both writes when either side of a trade has stale progress', context => {
  const store = openStore(':memory:', 10);
  context.after(() => store.close());
  const first = store.create();
  const second = store.create();
  const stale = { ...second };
  const newSecond = structuredClone(second.progress);
  newSecond.wallet.sunbeams += 4;
  store.record(second, newSecond, 'separate-action', { type: 'gather' });
  const changedFirst = structuredClone(first.progress);
  changedFirst.inventory[0].favorite = true;
  assert.throws(() => store.exchange(first, changedFirst, stale, stale.progress), /another session/);
  assert.deepEqual(store.restore(first.token).progress, first.progress);
  assert.deepEqual(store.restore(second.token).progress, newSecond);
  assert.equal(store.restore(first.token).version, 0);
  assert.equal(store.restore(second.token).version, 1);
});

test('keeps command receipts across passive progress checkpoints', context => {
  const store = openStore(':memory:', 10);
  context.after(() => store.close());
  const player = store.create();
  const receipt = { type: 'generator-start' };
  store.record(player, player.progress, 'start-once', receipt);
  for (let index = 0; index < 160; index++) {
    const next = { ...player.progress, xp: index };
    store.checkpoint(player, next);
  }
  store.record(player, player.progress, 'after-checkpoints', { type: 'settings' });
  assert.deepEqual(store.receipt(player, 'start-once'), receipt);
  assert.equal(store.restore(player.token).version, 162);
  assert.equal(store.restore(player.token).progress.xp, 159);
});

test('a saved Giant Crystal rescue can be collected once by its owner over WebSocket', async context => {
  const directory = await mkdtemp(join(tmpdir(), 'petverse-giant-rescue-'));
  const dbPath = join(directory, 'profiles.sqlite');
  const seed = openStore(dbPath, 10);
  const profile = seed.create();
  const reward = { id: '8016c7b4-8099-4d98-bde7-4ac69b75c70f', speciesId: 'skybridge-bront', earnedAt: Date.now() };
  seed.record(profile, { ...profile.progress, minedGiants: { pending: [reward], receipts: [reward.id] } },
    'seed-giant-rescue', { type: 'test-fixture' });
  seed.close();

  const server = createPetverseServer({ clientOrigins: [clientOrigin], dbPath });
  context.after(async () => { await server.close(); await rm(directory, { recursive: true, force: true }); });
  const player = await connect(await server.listen(), { token: profile.token });
  context.after(() => player.close());
  const initial = await player.receive(type('welcome'));
  const claimed = await player.action('claim-giant-once', { type: 'claim-mined-giant', id: reward.id });
  assert.equal(claimed.event.type, 'giant-claimed', claimed.event.message);
  assert.equal(claimed.event.pet.variant, 'giant');
  assert.equal(claimed.event.pet.speciesId, reward.speciesId);
  assert.equal(claimed.progress.inventory.length, initial.progress.inventory.length + 1);
  const repeated = await player.action('claim-giant-twice', { type: 'claim-mined-giant', id: reward.id });
  assert.equal(repeated.event.code, 'giant-reward-unavailable');
  assert.deepEqual(repeated.progress.inventory, claimed.progress.inventory);
});

test('private rooms commit a survey at the actual landmark and reject duplicate credit', async context => {
  const directory = await mkdtemp(join(tmpdir(), 'petverse-survey-'));
  const dbPath = join(directory, 'profiles.sqlite');
  const seed = openStore(dbPath, 10);
  const profile = seed.create();
  seed.record(profile, { ...profile.progress, xp: 24, farming: { ...profile.progress.farming, enabled: false } },
    'seed-survey-test', { type: 'test-fixture' });
  seed.close();
  const server = createPetverseServer({ clientOrigins: [clientOrigin], dbPath });
  context.after(async () => {
    await server.close();
    await rm(directory, { recursive: true, force: true });
  });

  const origin = await server.listen();
  const player = await connect(origin, { token: profile.token });
  const welcome = await player.receive(type('welcome'));
  const [blossom] = OVERWORLD_BIOMES;
  const action = { type: 'survey-landmark', id: blossom.survey.id };
  const early = await player.action('survey-early', action);
  assert.equal(early.event.code, 'landmark-out-of-range');
  const arrived = await player.action('survey-travel', { type: 'expedition-travel', areaId: blossom.id });
  assert.deepEqual(arrived.event.position, blossom.arrival);
  await walk(player, blossom.arrival, blossom.survey, .9);
  const surveyed = await player.action('survey-commit', action);
  assert.equal(surveyed.event.type, 'landmark-surveyed', surveyed.event.message);
  assert.equal(surveyed.progress.wallet.crystals, welcome.progress.wallet.crystals + blossom.survey.crystals);
  assert.deepEqual(surveyed.progress.surveyed, [blossom.survey.id]);
  const duplicate = await player.action('survey-twice', action);
  assert.equal(duplicate.event.code, 'landmark-recorded');
  assert.equal(duplicate.progress.wallet.crystals, surveyed.progress.wallet.crystals);
  await player.close();

  const resumed = await connect(origin, { token: profile.token });
  const saved = await resumed.receive(type('welcome'));
  assert.deepEqual(saved.progress.surveyed, surveyed.progress.surveyed);
  assert.deepEqual(saved.progress.wallet, surveyed.progress.wallet);
  await resumed.close();
});

test('private rooms verify NPC proximity and commit an earned quest reward once per profile', async context => {
  const directory = await mkdtemp(join(tmpdir(), 'petverse-story-'));
  const dbPath = join(directory, 'profiles.sqlite');
  const seed = openStore(dbPath, 10);
  const owner = seed.create();
  seed.record(owner, {
    ...owner.progress,
    farming: { ...owner.progress.farming, enabled: false },
    stats: { ...owner.progress.stats, eggsHatched: 1, crystalsDestroyed: 2, goldEarned: 18 }
  }, 'seed-story-test', { type: 'test-fixture' });
  seed.close();
  const server = createPetverseServer({ clientOrigins: [clientOrigin], dbPath });
  context.after(async () => {
    await server.close();
    await rm(directory, { recursive: true, force: true });
  });
  const origin = await server.listen();
  const player = await connect(origin, { token: owner.token });
  const welcome = await player.receive(type('welcome'));
  const guest = await connect(origin, { mode: 'join', code: welcome.room.code });
  const guestWelcome = await guest.receive(type('welcome'));
  const [pebble] = STORY_POSTS;
  const questId = 'signal-under-sunstep';
  const talk = { type: 'story-talk', postId: pebble.id, choice: 'the-wayline' };
  const tooFar = await player.action('story-too-far', { ...talk, position: pebble });
  assert.equal(tooFar.event.code, 'talk-out-of-range');
  assert.equal((await player.action('story-locked', { type: 'quest-accept', questId })).event.code, 'quest-unavailable');
  await walk(player, SPAWN, pebble);
  const met = await player.action('story-at-pebble', talk);
  assert.equal(met.event.type, 'story-talked');
  assert.equal(met.progress.story.choices[pebble.id], 'the-wayline');
  const accepted = await player.action('story-accept', { type: 'quest-accept', questId });
  assert.equal(accepted.progress.story.activeQuest, questId);
  assert.equal((await guest.action('story-other-guest', { type: 'quest-claim', questId })).event.code, 'quest-incomplete');
  const claim = { type: 'quest-claim', questId, reward: { gold: 99999 } };
  const earned = await player.action('story-reward', claim);
  assert.equal(earned.event.type, 'quest-claimed');
  assert.equal(earned.progress.wallet.sunbeams, accepted.progress.wallet.sunbeams + 42);
  assert.equal(earned.progress.wallet.crystals, accepted.progress.wallet.crystals + 3);
  const replay = await player.action('story-reward', claim);
  assert.equal(replay.replayed, true);
  assert.deepEqual(replay.progress.wallet, earned.progress.wallet);
  const duplicate = await player.action('story-reward-again', claim);
  assert.equal(duplicate.event.code, 'quest-incomplete');
  await guest.close();
  await player.close();
  const restored = await connect(origin, { token: owner.token });
  const verified = await restored.receive(type('welcome'));
  assert.deepEqual(verified.progress.story.claimed, [questId]);
  assert.deepEqual(verified.progress.wallet, earned.progress.wallet);
  assert.notEqual(verified.self.id, guestWelcome.self.id);
  await restored.close();
});

test('Metallic Forge uses server position and charges exactly once across repeat and resume', async context => {
  const { METALLIC_FORGE_SITE } = await import('../assets/petverse/special-biomes.js');
  const directory = await mkdtemp(join(tmpdir(), 'petverse-forge-room-'));
  const dbPath = join(directory, 'game.sqlite');
  const seed = openStore(dbPath, 10);
  const account = seed.create();
  const state = account.progress;
  state.xp = 12 * 8 * 7;
  state.rebirths = 2;
  state.wallet.sunbeams = 5000;
  state.wallet.crystals = 10;
  state.metallicForge.resources.chrome = 30;
  seed.checkpoint(account, state);
  seed.close();
  const server = createPetverseServer({ clientOrigins: [clientOrigin], dbPath });
  context.after(async () => { await server.close(); await rm(directory, { recursive: true, force: true }); });
  const origin = await server.listen();
  const client = await connect(origin, { token: account.token });
  const welcome = await client.receive(type('welcome'));
  const request = { type: 'metallic-craft', petId: 'pet-1', profileId: 'silver', confirm: true };
  assert.equal((await client.action('forge-remote', { ...request, position: METALLIC_FORGE_SITE, inventory: [] })).event.code,
    'metallic-forge-distance');
  const travel = await client.action('forge-travel', { type: 'expedition-travel', areaId: METALLIC_FORGE_SITE.areaId });
  assert.equal(travel.event.type, 'expedition-travel');
  await walk(client, travel.event.position, METALLIC_FORGE_SITE, .85);
  const purchased = await client.action('forge-silver', { ...request, cost: 0 });
  assert.equal(purchased.event.type, 'metallic-crafted', purchased.event.message);
  assert.equal(purchased.event.pet.metallicId, 'silver');
  assert.equal(purchased.progress.wallet.sunbeams, welcome.progress.wallet.sunbeams - purchased.event.cost.sunbeams);
  assert.equal(purchased.progress.metallicForge.resources.chrome, 30 - purchased.event.cost.quantity);
  const replayed = await client.action('forge-silver', request);
  assert.equal(replayed.replayed, true);
  assert.deepEqual(replayed.progress.metallicForge, purchased.progress.metallicForge);
  assert.equal((await client.action('forge-existing', request)).event.code, 'metallic-already-active');
  await client.close();
  const resumed = await connect(origin, { token: account.token });
  const saved = await resumed.receive(type('welcome'));
  assert.deepEqual(saved.progress.metallicForge, purchased.progress.metallicForge);
  assert.equal(saved.progress.inventory[0].metallicId, 'silver');
  await resumed.close();
});
