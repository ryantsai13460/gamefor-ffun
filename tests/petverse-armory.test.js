import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ARMORY_BLACKSMITH, ARMORY_COLLECTIONS, ARMORY_ITEMS, ARMORY_PRESET_SLOTS, ARMORY_SLOTS, ARMORY_UPGRADES,
  applyArmoryAction, armoryFormDamage, armoryItem, armoryUpgradeLock, canWear, createArmory,
  craftStatus, equipmentBonuses, gearForPet, nearBlacksmith, removePetLoadouts, restoreArmory
} from '../assets/petverse/armory.js';

const speciesById = new Map([
  ['wolf', { shape: 'wolf' }],
  ['dragon', { shape: 'dragon' }],
  ['january-deer', { shape: 'deer', seasonMonth: 1 }]
]);
const wolf = { id: 'pet-1', speciesId: 'wolf', variant: 'normal' };
const dragon = { id: 'pet-2', speciesId: 'dragon', variant: 'giant-titanium' };
const workshop = { position: ARMORY_BLACKSMITH, level: 10, speciesById };
const fresh = () => ({
  inventory: [wolf, dragon],
  armory: createArmory(),
  wallet: { sunbeams: 50_000, crystals: 500, ascension: 50 },
  upgrades: {}, rebirths: 3, discovered: ['dragon', 'wolf'], variantDiscoveries: ['dragon:giant-titanium']
});
const craft = (progress, id, context = workshop) => applyArmoryAction(progress, { type: 'armoryCraft', itemId: id }, context);
const equip = (progress, pet, id) => applyArmoryAction(progress, { type: 'armoryEquip', petId: pet.id, itemId: id }, { speciesById });
const remove = (progress, pet, slot) => applyArmoryAction(progress, { type: 'armoryRemove', petId: pet.id, slot }, { speciesById });
const preset = (progress, type, slot) => applyArmoryAction(progress, { type, slot }, { speciesById });

test('the armory catalog has valid unique recipes and a permanent archive covering each month', () => {
  assert.equal(new Set(ARMORY_ITEMS.map(item => item.id)).size, ARMORY_ITEMS.length);
  const collections = ARMORY_COLLECTIONS.map(entry => entry.id);
  for (const item of ARMORY_ITEMS) {
    assert.ok(collections.includes(item.collection));
    assert.ok(ARMORY_SLOTS.includes(item.slot));
    assert.ok(Object.values(item.cost).every(cost => Number.isSafeInteger(cost) && cost >= 0));
    assert.equal(item.kind === 'equipment', item.slot === 'equipment');
  }
  const seasonal = ARMORY_ITEMS.filter(item => item.collection === 'seasonal');
  assert.deepEqual([...new Set(seasonal.map(item => item.seasonMonth))], Array.from({ length: 12 }, (_, index) => index + 1));
  assert.equal(seasonal.filter(item => item.seasonMonth === 12).length, 5);
});

test('crafting is immutable, charges each cost once and checks proximity, funds and progression', () => {
  const progress = fresh();
  const recipe = armoryItem('titanium-drive');
  assert.equal(nearBlacksmith(ARMORY_BLACKSMITH), true);
  assert.equal(nearBlacksmith({ x: ARMORY_BLACKSMITH.x, z: ARMORY_BLACKSMITH.z + 2.36 }), false);
  assert.equal(craft(progress, recipe.id, { ...workshop, position: { x: 0, z: 0 } }).event.code, 'armory-out-of-range');
  assert.equal(craft(progress, recipe.id, { ...workshop, level: 1 }).event.code, 'armory-level-locked');
  assert.equal(craft({ ...progress, rebirths: 1 }, recipe.id).event.code, 'armory-rebirth-locked');
  assert.equal(craft({ ...progress, wallet: { ...progress.wallet, ascension: 0 } }, recipe.id).event.code, 'armory-materials');
  assert.equal(craft(progress, '__proto__').event.code, 'unknown-armory-item');
  assert.deepEqual(progress, fresh());
  const made = craft(progress, recipe.id);
  assert.equal(made.event.type, 'armory-crafted');
  assert.deepEqual(made.progress.armory.unlocked, [recipe.id]);
  for (const [currency, cost] of Object.entries(recipe.cost)) {
    assert.equal(made.progress.wallet[currency], progress.wallet[currency] - cost);
  }
  const retry = craft(made.progress, recipe.id);
  assert.equal(retry.event.code, 'armory-owned');
  assert.strictEqual(retry.progress, made.progress);
});

test('individual pet loadouts respect body fit and separate cosmetic slots from shared equipment', () => {
  let progress = fresh();
  for (const id of ['training-drive', 'trail-scarf', 'chrome-wing-guards', 'titanium-colossal-set']) {
    const made = craft(progress, id);
    assert.equal(made.event.type, 'armory-crafted', made.event.message);
    progress = made.progress;
  }
  assert.equal(canWear(armoryItem('titanium-colossal-set'), speciesById.get('dragon'), { ...dragon, variant: 'titanium' }), false);
  assert.equal(canWear(armoryItem('titanium-colossal-greaves'), speciesById.get('dragon'), dragon), true);
  assert.equal(canWear(armoryItem('titanium-colossal-greaves'), speciesById.get('wolf'), wolf), false);
  assert.equal(canWear(armoryItem('forest-trail-greaves'), { shape: 'moth' }, wolf), false);
  assert.equal(canWear(armoryItem('forest-trail-greaves'), { shape: 'guardian', anatomyDetail: 'snowman' }, wolf), false);
  assert.equal(equip(progress, wolf, 'chrome-wing-guards').event.code, 'armory-fit');
  assert.equal(equip(progress, wolf, 'clover-crown').event.code, 'armory-unowned');
  progress = equip(progress, wolf, 'trail-scarf').progress;
  progress = equip(progress, dragon, 'trail-scarf').progress;
  progress = equip(progress, dragon, 'chrome-wing-guards').progress;
  assert.equal(equipmentBonuses(progress, dragon).damage, 0);
  progress = equip(progress, dragon, 'training-drive').progress;
  assert.equal(equipmentBonuses(progress, dragon).damage, .08);
  assert.equal(equip(progress, wolf, 'training-drive').event.code, 'armory-equipment-in-use');
  assert.deepEqual(gearForPet(progress, dragon).map(item => item.id), ['trail-scarf', 'chrome-wing-guards', 'training-drive']);
  const cleared = remove(progress, dragon, 'equipment');
  assert.equal(cleared.event.type, 'armory-removed');
  assert.equal(equip(cleared.progress, wolf, 'training-drive').event.type, 'armory-equipped');
  assert.equal(remove(cleared.progress, dragon, 'wings').progress.armory.loadouts[dragon.id].chest, 'trail-scarf');
});

test('legacy saves restore cleanly and invalid, duplicate, or removed pet gear is pruned', () => {
  assert.deepEqual(restoreArmory(), createArmory());
  const restored = restoreArmory({
    unlocked: ['training-drive', 'training-drive', 'chrome-wing-guards', 'unavailable'],
    loadouts: {
      [wolf.id]: { head: 'training-drive', equipment: 'training-drive', wings: 'chrome-wing-guards' },
      [dragon.id]: { equipment: 'training-drive', wings: 'chrome-wing-guards', halo: 'unavailable' },
      'pet-3': { wings: 'chrome-wing-guards' }
    }
  }, [wolf, dragon], speciesById);
  assert.deepEqual(restored.unlocked, ['chrome-wing-guards', 'training-drive']);
  assert.deepEqual(restored.loadouts, { [wolf.id]: { equipment: 'training-drive' }, [dragon.id]: { wings: 'chrome-wing-guards' } });
  const afterRemoval = removePetLoadouts(restored, [wolf.id]);
  assert.deepEqual(afterRemoval.loadouts, { [dragon.id]: { wings: 'chrome-wing-guards' } });
  assert.deepEqual(afterRemoval.unlocked, restored.unlocked);
  assert.strictEqual(removePetLoadouts(afterRemoval, [wolf.id]), afterRemoval);
});

test('archived crafting tracks the recipe month without requiring its current festival', () => {
  const progress = fresh();
  const january = armoryItem('frozen-crystal-armor');
  assert.equal(craftStatus(progress, january, workshop).code, 'armory-season-locked');
  progress.discovered.push('january-deer');
  assert.equal(craft(progress, january.id).event.type, 'armory-crafted');
  assert.equal(craft(progress, 'rose-guardian-armor').event.code, 'armory-season-locked');
});

test('advanced research respects ownership and multiplies each intended bonus once', () => {
  let progress = fresh();
  const power = ARMORY_UPGRADES.find(entry => entry.id === 'titaniumPower');
  const efficiency = ARMORY_UPGRADES.find(entry => entry.id === 'titaniumEfficiency');
  const giant = ARMORY_UPGRADES.find(entry => entry.id === 'giantEquipment');
  assert.match(armoryUpgradeLock(progress, efficiency), /Craft/);
  assert.match(armoryUpgradeLock({ ...progress, variantDiscoveries: ['dragon:titanium'] }, giant), /Discover a Giant/);
  assert.match(armoryUpgradeLock({ ...progress, variantDiscoveries: ['dragon:giant'] }, power), /Discover a Titanium/);
  assert.equal(craft(progress, 'infinity-flywheel').event.code, 'armory-research-locked');
  progress = craft(progress, 'titanium-drive').progress;
  assert.equal(armoryUpgradeLock(progress, efficiency), '');
  progress.upgrades = { titaniumPower: 2, titaniumEfficiency: 1, giantEquipment: 2 };
  progress = equip(progress, dragon, 'titanium-drive').progress;
  assert.equal(armoryFormDamage(progress, wolf), 1);
  assert.equal(armoryFormDamage(progress, dragon), 1.16);
  const stats = equipmentBonuses(progress, dragon);
  assert.ok(Math.abs(stats.damage - .15 * 1.32) < 1e-10);
  assert.ok(Math.abs(stats.rate - .07 * 1.32) < 1e-10);
  assert.equal(stats.speed, 0);
  assert.equal(stats.gold, 0);
  assert.equal(craft(progress, 'infinity-flywheel').event.type, 'armory-crafted');
});

test('three presets preserve cosmetics and transfer the unique item as one atomic snapshot', () => {
  let progress = fresh();
  assert.equal(preset(progress, 'armorySavePreset', 4).event.code, 'armory-preset-slot');
  assert.equal(preset(progress, 'armoryApplyPreset', 2).event.code, 'armory-preset-empty');
  progress = craft(progress, 'training-drive').progress;
  progress = craft(progress, 'trail-scarf').progress;
  progress = equip(progress, wolf, 'training-drive').progress;
  progress = equip(progress, wolf, 'trail-scarf').progress;
  progress = preset(progress, 'armorySavePreset', 1).progress;
  progress = remove(progress, wolf, 'equipment').progress;
  progress = equip(progress, dragon, 'training-drive').progress;
  progress = preset(progress, 'armorySavePreset', 2).progress;
  progress = remove(progress, wolf, 'chest').progress;
  progress = remove(progress, dragon, 'equipment').progress;
  progress = preset(progress, 'armorySavePreset', 3).progress;
  assert.deepEqual(Object.keys(progress.armory.presets).map(Number), ARMORY_PRESET_SLOTS);

  const applied = preset(progress, 'armoryApplyPreset', 2);
  assert.equal(applied.event.type, 'armory-preset-applied');
  assert.equal(equipmentBonuses(applied.progress, dragon).damage, .08);
  assert.equal(equipmentBonuses(applied.progress, wolf).damage, 0);
  assert.equal(gearForPet(applied.progress, wolf)[0].id, 'trail-scarf');
  const switched = preset(applied.progress, 'armoryApplyPreset', 1).progress;
  assert.equal(equipmentBonuses(switched, dragon).damage, 0);
  assert.equal(equipmentBonuses(switched, wolf).damage, .08);
  const cleared = preset(switched, 'armoryApplyPreset', 3).progress;
  assert.deepEqual(cleared.armory.loadouts, {});
  assert.equal(preset(cleared, 'armoryDeletePreset', 2).event.type, 'armory-preset-deleted');
  assert.equal(cleared.armory.presets[2].loadouts[dragon.id].equipment, 'training-drive');
});

test('restored presets sanitize equipment independently and remove transferred pets', () => {
  const saved = restoreArmory({
    unlocked: ['training-drive', 'chrome-wing-guards'],
    presets: {
      1: { loadouts: { [wolf.id]: { equipment: 'training-drive', wings: 'chrome-wing-guards' },
        [dragon.id]: { equipment: 'training-drive', wings: 'chrome-wing-guards' } } },
      2: { loadouts: { [dragon.id]: { equipment: 'training-drive' }, 'pet-3': { equipment: 'training-drive' } } },
      3: { loadouts: [] },
      9: { loadouts: {} }
    }
  }, [wolf, dragon], speciesById);
  assert.deepEqual(saved.presets, {
    1: { loadouts: { [wolf.id]: { equipment: 'training-drive' }, [dragon.id]: { wings: 'chrome-wing-guards' } } },
    2: { loadouts: { [dragon.id]: { equipment: 'training-drive' } } }
  });
  const pruned = removePetLoadouts(saved, [wolf.id]);
  assert.deepEqual(pruned.presets[1].loadouts, { [dragon.id]: { wings: 'chrome-wing-guards' } });
  assert.deepEqual(pruned.presets[2], saved.presets[2]);
  assert.deepEqual(pruned.unlocked, saved.unlocked);
});
