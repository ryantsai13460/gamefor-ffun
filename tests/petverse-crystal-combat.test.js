import assert from 'node:assert/strict';
import test from 'node:test';
import {
  CRYSTAL_FAMILIES, CRYSTAL_SITES, FARM_OBSTACLES, createFarmingWorld, crystalAtId, crystalRespawnOdds
} from '../assets/petverse/farming.js';
import { isExpeditionLand } from '../assets/petverse/biomes.js';
import { applyAction, createProgress, petCombatStats } from '../assets/petverse/model.js';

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
  for (let now = 0; now <= 3000 && injuredAt === undefined; now += 50) {
    if (world.advance([owner], now, () => true).some(event => event.crystalId === startingCrystal && event.type === 'damage')) {
      injuredAt = now;
    }
  }
  assert.ok(injuredAt);
  assert.equal(world.snapshot().crystals.find(item => item.id === startingCrystal).health, 41);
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
  const broken = step(world, [owner], 1500).find(event => event.crystalId === startingCrystal && event.type === 'break');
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
    const broken = step(world, [owner], 900).find(event => event.crystalId === startingCrystal && event.type === 'break');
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

test('normal play takes repeated hits, damage ranks speed it up, and strong late pets can one-shot Sunglass', () => {
  function firstBreak(owner) {
    const world = createFarmingWorld({ stats: petCombatStats, random: () => 1 });
    const events = step(world, [owner], 15_000).filter(event => event.crystalId === startingCrystal);
    const complete = events.findIndex(event => event.type === 'break');
    assert.ok(complete > 0);
    return events.slice(0, complete + 1);
  }

  const owner = player();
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
  assert.equal(veteran.filter(event => event.type === 'damage').length, 1);
});

test('the shared break identifies both the winning contributor and the actual finishing pet', () => {
  const world = createFarmingWorld({
    stats: pet => ({ damage: pet.speciesId === 'twigpup' ? 85 : 70, attackRate: 1, moveSpeed: 4 })
  });
  const position = { x: 2.1, z: 11.57 };
  const leading = { ...player(position), id: 'leading' };
  const finishing = { ...player({ x: 3.33, z: 12.8 }), id: 'finishing' };
  finishing.progress.inventory[0].speciesId = 'budfinch';
  const paid = [];
  const events = step(world, [leading, finishing], 950, (ownerId, reward) => paid.push({ ownerId, reward }));
  const justThisCrystal = events.filter(event => event.crystalId === startingCrystal);
  assert.deepEqual(justThisCrystal.map(event => event.type), ['damage', 'damage', 'break']);
  assert.equal(justThisCrystal[0].ownerId, leading.id);
  assert.equal(justThisCrystal[1].ownerId, finishing.id);
  assert.equal(justThisCrystal[2].ownerId, leading.id);
  assert.equal(justThisCrystal[2].attackerId, finishing.id);
  assert.equal(justThisCrystal[2].petId, finishing.progress.equipped[0]);
  assert.deepEqual(paid.map(entry => entry.ownerId), [leading.id]);
  assert.equal(paid[0].reward.petId, undefined);
});
