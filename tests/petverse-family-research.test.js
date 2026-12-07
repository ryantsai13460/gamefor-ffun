import assert from 'node:assert/strict';
import test from 'node:test';
import { FAMILY_RESEARCH } from '../assets/petverse/family-research.js';
import { canFarmArea, createFarmingWorld } from '../assets/petverse/farming.js';
import { generatorPlan } from '../assets/petverse/generator.js';
import { applyAction, collectionMetrics, createProgress, fusionPlan, petCombatStats, PETS,
  progression, restoreProgress, VARIANTS } from '../assets/petverse/model.js';
import { PERMANENT_BIOMES } from '../assets/petverse/biomes.js';

test('materials, shine and size use one damage scale and preserve older form IDs', () => {
  const speciesId = 'twigpup';
  const base = petCombatStats({ speciesId, variant: 'normal' }).damage;
  const comparison = Object.fromEntries(VARIANTS.map(({ id }) =>
    [id, 100 * petCombatStats({ speciesId, variant: id }).damage / base]));
  assert.deepEqual(comparison, {
    normal: 100, shiny: 200, metallic: 400, chrome: 800, gold: 1200, diamond: 1800, obsidian: 2500,
    titanium: 4000, giant: 6000, mythic: 5000, 'shiny-chrome': 1000, 'shiny-giant': 6500, 'giant-titanium': 8000, chromatic: 4000, 'giant-chromatic': 8000
  });
  const state = createProgress();
  state.inventory.push(...['metallic', 'metallic', 'metallic', 'giant-titanium'].map((variant, index) =>
    ({ ...state.inventory[0], id: 'pet-' + (index + 2), variant })));
  const saved = restoreProgress(JSON.parse(JSON.stringify(state)));
  assert.equal(saved.inventory.at(-1).variant, 'giant-titanium');
  assert.equal(fusionPlan(saved, ['pet-2', 'pet-3', 'pet-4']).result.variant, 'chrome');
  assert.equal(saved.settings.stopVariants.chrome, false);
});

test('research purchases apply their bonuses by family and obey discovery and currency requirements', () => {
  let progress = createProgress();
  progress.xp = 360;
  progress.wallet.crystals = 50;
  progress.upgradeStones.mythical = 30;
  const mechanical = PETS.filter(pet => pet.family === 'mechanical' && !pet.seasonMonth).slice(0, 3);
  const chromatic = PETS.filter(pet => pet.family === 'chromatic').slice(0, 3);
  const robot = { speciesId: mechanical[0].id, variant: 'normal' };
  const buy = id => applyAction(progress, { type: 'upgrade', id });
  assert.equal(buy('mechanicalDamage').event.code, 'upgrade-discovery-locked');
  progress.discovered.push(...[...mechanical, ...chromatic].map(pet => pet.id));
  const before = petCombatStats(robot, progress);
  const twigpup = petCombatStats(progress.inventory[0], progress);
  const flywheel = generatorPlan(progress).speed;
  const score = collectionMetrics(progress).collectionScore;
  for (const id of ['mechanicalDamage', 'mechanicalTempo', 'mechanicalTravel', 'mechanicalGeneration', 'chromaticCollection']) {
    const result = buy(id);
    assert.equal(result.event.type, 'upgrade');
    progress = result.progress;
  }
  const after = petCombatStats(robot, progress);
  assert.ok(after.damage > before.damage);
  assert.ok(after.attackRate > before.attackRate);
  assert.ok(after.moveSpeed > before.moveSpeed);
  assert.deepEqual(petCombatStats(progress.inventory[0], progress), twigpup);
  assert.ok(generatorPlan(progress).speed > flywheel);
  assert.equal(collectionMetrics(progress).collectionScore - score, 15);
  assert.equal(progress.wallet.crystals, 50);
  assert.ok(progress.upgradeStones.mythical < 30);
  for (const entry of FAMILY_RESEARCH) assert.ok(Object.hasOwn(progress.upgrades, entry.id));
});

test('an advanced realm still requires repeated attacks from a newly eligible team', () => {
  const area = PERMANENT_BIOMES.find(realm => realm.id === 'cybernetic-empire');
  const progress = createProgress();
  progress.xp = 12 * area.level * (area.level - 1);
  progress.rebirths = area.rebirths;
  const robot = PETS.find(pet => pet.biomeId === area.id && pet.family === 'mechanical');
  progress.inventory[0].speciesId = robot.id;
  const farm = createFarmingWorld({ stats: petCombatStats, random: () => .9 });
  assert.equal(canFarmArea(progress, area.id), true);
  assert.ok(progression(progress).teamDamageRate > 0);
  const firstCrystal = farm.snapshot().crystals.find(crystal => crystal.areaId === area.id);
  assert.ok(firstCrystal.maxHealth > 4 * petCombatStats(progress.inventory[0], progress).damage);
  const hits = [];
  let broke = false;
  for (let now = 100_000; now < 200_000 && !broke; now += 100) {
    const events = farm.advance([{ id: 'solo', position: firstCrystal, progress }], now, () => true);
    hits.push(...events.filter(event => event.type === 'damage'));
    broke = events.some(event => event.type === 'break');
  }
  assert.ok(broke, 'the equipped mechanical pet actually defeats an advanced crystal');
  assert.ok(hits.length >= 4);
});
