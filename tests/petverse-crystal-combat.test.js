import assert from 'node:assert/strict';
import test from 'node:test';
import {
  CRYSTAL_FAMILIES, CRYSTAL_SITES, FARM_OBSTACLES, createFarmingWorld, crystalAtId, crystalRespawnOdds
} from '../assets/petverse/farming.js';
import { RESEARCH_REALM } from '../assets/petverse/research-sites.js';
import { isExpeditionLand } from '../assets/petverse/biomes.js';
import { applyAction, awardCrystalBreak, collectEligibleDrops, createProgress, petCombatStats } from '../assets/petverse/model.js';

const origin = { x: 0, z: 11 };
const startingCrystal = 'sunstep-1';
const startFamily = CRYSTAL_FAMILIES.find(family => family.id === 'sun-glass');

function player(position = origin) {
  const progress = createProgress();
  progress.farming.policy = 'nearest';
  return { id: 'explorer', position, progress };
}

function step(world, users, limit, award = () => true) {
  const results = [];
  for (let time = 0; time <= limit; time += 50) {
    results.push(...world.advance(users, time, award).map(event => ({ ...event, time })));
  }
  return results;
}

test('attack range changes the actual strike distance and time after traveling and aiming', () => {
  function measure(attackRange) {
    const owner = player();
    const world = createFarmingWorld({ stats: () => ({ damage: 10, attackRate: 1.2, moveSpeed: 4, attackRange }) });
    for (let now = 0; now <= 2500; now += 50) {
      const hit = world.advance([owner], now, () => true).find(event => event.type === 'damage');
      if (!hit) continue;
      const pet = world.snapshot().pets[0];
      assert.equal(hit.crystalId, startingCrystal);
      assert.equal(hit.damage, 10);
      assert.equal(pet.state, 'attack');
      const site = crystalAtId(hit.crystalId);
      return { now, distance: Math.hypot(pet.x - site.x, pet.z - site.z) };
    }
    assert.fail('pet never reached striking distance');
  }

  const melee = measure(.65);
  const ranged = measure(1.65);
  assert.ok(ranged.now < melee.now);
  assert.ok(ranged.now >= 150);
  assert.ok(ranged.distance > melee.distance + .9);
  assert.ok(ranged.distance <= startFamily.radius + 1.70);
});

test('new teammates spread out when one pet already covers the near-dead target', () => {
  const stats = () => ({ damage: 109, attackRate: 1, moveSpeed: 4, attackRange: .65 });
  const world = createFarmingWorld({ stats, random: () => 1 });
  const owner = player();
  let injuredAt;
  for (let now = 0; now <= 3500 && injuredAt === undefined; now += 50) {
    world.advance([owner], now, () => true);
    if (world.snapshot().crystals.find(item => item.id === startingCrystal).health <= 48) {
      injuredAt = now;
    }
  }
  assert.ok(injuredAt);
  assert.equal(world.snapshot().crystals.find(item => item.id === startingCrystal).health, 46);
  const partner = { ...owner.progress.inventory[0], id: 'pet-2' };
  owner.progress.inventory.push(partner);
  owner.progress.equipped.push(partner.id);
  world.advance([owner], injuredAt + 50, () => true);
  const [lead, other] = world.snapshot().pets;
  assert.equal(lead.targetId, startingCrystal);
  assert.ok(other.targetId);
  assert.notEqual(other.targetId, startingCrystal);
});

test('each authored site clears solid scenery and a blocked spawn waits for the player to leave', () => {
  const families = new Map(CRYSTAL_FAMILIES.map(family => [family.id, family]));
  for (const site of CRYSTAL_SITES) {
    assert.equal(isExpeditionLand(site.x, site.z), true, site.id);
    const formationRadius = families.get(site.familyId).radius * .55;
    assert.ok(FARM_OBSTACLES.every(block =>
      Math.hypot(block.x - site.x, block.z - site.z) >= block.radius + formationRadius), site.id);
  }
  const owner = player();
  const world = createFarmingWorld({ stats: () => ({ damage: 1000, attackRate: 1, moveSpeed: 8 }), random: () => 1 });
  const broken = step(world, [owner], 4000).find(event => event.crystalId === startingCrystal && event.type === 'break');
  assert.ok(broken);
  const due = broken.time + startFamily.respawnMs;
  owner.position = crystalAtId(startingCrystal);
  assert.equal(world.advance([owner], due).some(event => event.crystalId === startingCrystal && event.type === 'respawn'), false);
  const delayed = world.snapshot().crystals.find(item => item.id === startingCrystal);
  assert.equal(delayed.health, 0);
  assert.ok(delayed.readyAt > due);
  owner.position = origin;
  const events = world.advance([owner], delayed.readyAt);
  assert.equal(events.filter(event => event.crystalId === startingCrystal && event.type === 'respawn').length, 1);
  assert.equal(world.snapshot().crystals.find(item => item.id === startingCrystal).health, startFamily.maxHealth);
});

test('special crystal rolls match the documented exclusive odds and use the earning profile rank', () => {
  assert.deepEqual(crystalRespawnOdds(0), { standard: .975, gleam: .025, exotic: 0 });
  assert.deepEqual(crystalRespawnOdds(5, true), { standard: .904, gleam: .08, exotic: .016 });
  assert.deepEqual(crystalRespawnOdds(99, true), crystalRespawnOdds(5, true));

  function spawnedTier(luck, unlocked, roll) {
    const owner = player();
    owner.progress.xp = unlocked ? 144 : 0;
    owner.progress.upgrades.specialCrystalLuck = luck;
    const world = createFarmingWorld({ stats: () => ({ damage: 200, attackRate: 1, moveSpeed: 8 }), random: () => roll });
    const broken = step(world, [owner], 4000).find(event => event.crystalId === startingCrystal && event.type === 'break');
    assert.ok(broken);
    world.advance([owner], broken.time + startFamily.respawnMs);
    return world.snapshot().crystals.find(item => item.id === startingCrystal).specialTier;
  }

  assert.equal(spawnedTier(0, false, .005), 1);
  assert.equal(spawnedTier(0, true, .005), 2);
  assert.equal(spawnedTier(0, true, .0155), 1);
  assert.equal(spawnedTier(5, true, .0155), 2);
  assert.equal(spawnedTier(0, false, .04), 0);
  assert.equal(spawnedTier(5, false, .04), 1);
});

test('starter damage ranks speed up mining and even powerful late pets need repeated hits', () => {
  function firstBreak(owner) {
    const world = createFarmingWorld({ stats: petCombatStats, random: () => 1 });
    const events = step(world, [owner], 24_000).filter(event => event.crystalId === startingCrystal);
    const complete = events.findIndex(event => event.type === 'break');
    assert.ok(complete > 0);
    return events.slice(0, complete + 1);
  }

  const owner = player();
  owner.progress.upgradeStones = { mythical: 500, chromatic: 500 };
  const starter = firstBreak(owner);
  const upgrade = applyAction(owner.progress, { type: 'upgrade', id: 'petDamage' });
  assert.equal(upgrade.event.type, 'upgrade');
  const trained = firstBreak({ ...owner, progress: upgrade.progress });
  assert.ok(starter.filter(event => event.type === 'damage').length >= 5);
  assert.ok(trained.filter(event => event.type === 'damage').length < starter.length - 1);
  assert.ok(trained.at(-1).time < starter.at(-1).time);
  assert.equal(starter.filter(event => event.type === 'damage')
    .reduce((total, event) => total + event.damage, 0), startFamily.maxHealth);

  owner.progress.inventory[0] = { ...owner.progress.inventory[0], speciesId: 'embercoil', variant: 'titanium' };
  const veteran = firstBreak(owner);
  assert.equal(veteran.filter(event => event.type === 'damage').length, startFamily.minimumStrikes);
  assert.ok(veteran.at(-1).time < trained.at(-1).time);
});

test('a fully occupied crystal survives the first swing of every attacker', () => {
  const site = crystalAtId('ember-verge-1');
  const family = CRYSTAL_FAMILIES.find(item => item.id === site.familyId);
  const owner = player({ x: site.x, z: site.z + 2 });
  owner.progress.xp = 250;
  owner.progress.rebirths = 1;
  for (let index = 2; index <= family.slots; index++) {
    const pet = { ...owner.progress.inventory[0], id: `pet-${index}` };
    owner.progress.inventory.push(pet);
    owner.progress.equipped.push(pet.id);
  }
  const world = createFarmingWorld({ stats: () => ({ damage: 1_000_000, attackRate: 1, moveSpeed: 10 }), random: () => 1 });
  const events = step(world, [owner], 6500).filter(event => event.crystalId === site.id);
  const breakIndex = events.findIndex(event => event.type === 'break');
  assert.ok(breakIndex > family.slots);
  const hits = events.slice(0, breakIndex).filter(event => event.type === 'damage');
  assert.ok(hits.length > family.slots);
  assert.ok(new Set(hits.map(event => event.petId)).size > 1);
});

test('the shared break identifies both the winning contributor and the actual finishing pet', () => {
  const world = createFarmingWorld({
    stats: pet => ({ damage: pet.speciesId === 'twigpup' ? 85 : 47, attackRate: 1, moveSpeed: 4 })
  });
  const position = { x: 2.1, z: 11.57 };
  const leading = { ...player(position), id: 'leading' };
  const finishing = { ...player({ x: 3.33, z: 12.8 }), id: 'finishing' };
  finishing.progress.inventory[0].speciesId = 'budfinch';
  const paid = [];
  const events = step(world, [leading, finishing], 2500, (ownerId, reward) => paid.push({ ownerId, reward }));
  const justThisCrystal = events.filter(event => event.crystalId === startingCrystal);
  assert.deepEqual(justThisCrystal.map(event => event.type), ['damage', 'damage', 'damage', 'damage', 'break']);
  assert.deepEqual(justThisCrystal.slice(0, -1).map(event => event.ownerId), [leading.id, finishing.id, leading.id, finishing.id]);
  assert.equal(justThisCrystal.at(-1).ownerId, leading.id);
  assert.equal(justThisCrystal.at(-1).attackerId, finishing.id);
  assert.equal(justThisCrystal.at(-1).petId, finishing.progress.equipped[0]);
  assert.deepEqual(paid.map(entry => entry.ownerId), [leading.id]);
  assert.equal(paid[0].reward.petId, leading.progress.equipped[0]);
});

test('Giant pulses trigger every fourth landed strike and pay a shatter only once', () => {
  const stats = () => ({ damage: 35, attackRate: 2, moveSpeed: 8, giantPulse: .5 });
  for (const variant of ['giant', 'giant-titanium', 'normal']) {
    const world = createFarmingWorld({ stats, random: () => 1 });
    const quester = player();
    quester.progress.inventory[0].variant = variant;
    const attempts = [];
    const hits = [];
    for (let now = 0; now < 4500; now += 50) {
      const events = world.advance([quester], now, (_, reward) => {
        if (reward.crystalId !== startingCrystal) return;
        attempts.push(reward);
        return attempts.length > 1;
      });
      hits.push(...events.filter(event => event.crystalId === startingCrystal));
    }
    const damage = hits.filter(event => event.type === 'damage');
    assert.deepEqual(damage.slice(0, 3).map(hit => hit.damage), [35, 35, 35]);
    assert.equal(damage[3].damage, variant === 'normal' ? 35 : Math.ceil(startFamily.maxHealth / startFamily.minimumStrikes));
    assert.equal(damage[3].ability, variant === 'normal' ? undefined : 'giant-pulse');
    assert.equal(damage.reduce((sum, hit) => sum + hit.damage, 0), startFamily.maxHealth);
    assert.equal(hits.filter(event => event.type === 'break').length, 1);
    assert.equal(attempts.length, 2);
    assert.ok(attempts.every(reward => reward.gold === startFamily.gold));
  }
});

test('Obsidian damage applies at the 40% fracture threshold on an actual hit', () => {
  const owner = player();
  const world = createFarmingWorld({ stats: () => ({ damage: 30, attackRate: 2, moveSpeed: 8, fractureForce: .3 }),
    random: () => 1 });
  const events = step(world, [owner], 3500).filter(event => event.crystalId === startingCrystal && event.type === 'damage');
  assert.deepEqual(events.map(event => event.damage), [30, 30, 30, 30, 39, 31]);
});

test('Diamond and Titanium target conditional formations rather than every crystal', () => {
  for (const [familyId, expected] of [['sun-glass', 40], ['cinder-geode', 48], ['titan-silicate', 60]]) {
    const site = CRYSTAL_SITES.find(crystal => crystal.familyId === familyId);
    const owner = player({ x: site.x, z: site.z + 2 });
    owner.progress.xp = 2000;
    owner.progress.rebirths = 5;
    const world = createFarmingWorld({ random: () => 1, stats: () => ({ damage: 40, attackRate: 1, moveSpeed: 8,
      crystalForce: .2, alloyForce: .3 }) });
    const first = step(world, [owner], 3000).find(event => event.type === 'damage');
    assert.equal(first.crystalId, site.id, familyId);
    assert.equal(first.damage, expected, familyId);
  }
});

test('pets choose an open crystal flank when scenery blocks the nearest approach', () => {
  const start = { x: -.1, z: 12.8 };
  const obstruction = { x: .39, z: 13.04, radius: .08 };
  const stats = () => ({ damage: 30, attackRate: 2, moveSpeed: 5 });
  const unobstructed = step(createFarmingWorld({ stats, obstacles: [] }), [player(start)], 1000)
    .find(event => event.type === 'damage');
  const world = createFarmingWorld({ stats, obstacles: [obstruction] });
  const owner = player(start);
  let hit;
  for (let now = 0; now <= 1000 && !hit; now += 50) {
    hit = world.advance([owner], now, () => true).find(event => event.type === 'damage');
    const pet = world.snapshot().pets[0];
    assert.ok(pet);
    assert.ok(Math.hypot(pet.x - obstruction.x, pet.z - obstruction.z) >= obstruction.radius + .30 - .01);
    if (!hit) continue;
    assert.equal(hit.crystalId, startingCrystal);
    assert.ok(pet.z < start.z - .5);
    assert.ok(now - unobstructed.time <= 100);
  }
  assert.ok(hit);
});

test('Aetherwatch deposits take a real Giant team through combat and remote Gold collection', () => {
  const owner = player();
  owner.progress.xp = 1080;
  owner.progress.rebirths = 3;
  owner.progress.upgrades.remoteMagnet = 1;
  owner.progress.inventory[0].speciesId = 'horizon-kite';
  owner.progress.inventory[0].variant = 'giant';
  owner.progress.farming.area = RESEARCH_REALM.id;
  const world = createFarmingWorld({ stats: petCombatStats, random: () => 1 });
  const deposits = world.snapshot().crystals.filter(crystal => crystal.areaId === RESEARCH_REALM.id);
  assert.equal(deposits.length, 4);
  const initialGold = owner.progress.wallet.sunbeams;
  const events = [];
  for (let now = 0; now <= 90_000; now += 50) {
    events.push(...world.advance([owner], now, (_, reward) => {
      const result = awardCrystalBreak(owner.progress, reward, { now });
      if (result.event.type === 'error') return false;
      owner.progress = result.progress;
      return true;
    }));
    owner.progress = collectEligibleDrops(owner.progress, { now, position: owner.position, autoOnly: true }).progress;
    if (owner.progress.wallet.sunbeams > initialGold && events.some(event => event.ability === 'giant-pulse')) break;
  }
  assert.ok(events.some(event => event.type === 'break' && event.areaId === RESEARCH_REALM.id));
  assert.ok(events.some(event => event.ability === 'giant-pulse' && event.areaId === RESEARCH_REALM.id));
  assert.ok(owner.progress.wallet.sunbeams > initialGold);
});

test('a newcomer may finish an injured crystal when its current pet is still on a long cooldown', () => {
  const world = createFarmingWorld({ random: () => 1, stats: pet => ({
    damage: 109, attackRate: pet.id === 'pet-2' ? 1.8 : .2, moveSpeed: 6
  }) });
  const owner = player();
  let now = 0;
  const initialHits = [];
  for (; now < 15_000 && initialHits.length < startFamily.minimumStrikes - 1; now += 50) {
    initialHits.push(...world.advance([owner], now, () => true).filter(event => event.type === 'damage'));
  }
  assert.equal(initialHits.length, startFamily.minimumStrikes - 1);
  assert.ok(initialHits.every(event => event.crystalId === startingCrystal));
  const readyPet = { ...owner.progress.inventory[0], id: 'pet-2' };
  owner.progress.inventory.push(readyPet);
  owner.progress.equipped.push(readyPet.id);
  let finish;
  for (const deadline = now + 2000; now < deadline && !finish; now += 50) {
    finish = world.advance([owner], now, () => true).find(event => event.type === 'break');
  }
  assert.equal(finish.crystalId, startingCrystal);
  assert.equal(finish.petId, readyPet.id);
});

test('Gold Vein follows the earning owner’s strongest contributor even when a teammate lands the final hit', () => {
  const owner = player({ x: 2.1, z: 11.57 });
  const lead = owner.progress.inventory[0];
  lead.variant = 'gold';
  const finisher = { ...lead, id: 'pet-2', variant: 'normal' };
  owner.progress.inventory.push(finisher);
  owner.progress.equipped.push(finisher.id);
  const world = createFarmingWorld({ random: () => 1, stats: pet => ({
    damage: pet.id === lead.id ? 95 : 47, attackRate: 1, moveSpeed: 8
  }) });
  const events = step(world, [owner], 2500, (_, reward) => {
    const payout = awardCrystalBreak(owner.progress, reward);
    assert.equal(payout.event.type, 'crystal-break');
    owner.progress = payout.progress;
    return true;
  });
  const shatter = events.find(event => event.type === 'break' && event.crystalId === startingCrystal);
  assert.equal(shatter.petId, finisher.id);
  const paid = owner.progress.drops.find(drop => drop.crystalId === startingCrystal);
  assert.equal(paid.sunbeams, Math.round(startFamily.gold * 1.12));
  assert.equal(paid.count, 1);
});
