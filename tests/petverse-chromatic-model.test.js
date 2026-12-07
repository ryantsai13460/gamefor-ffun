import assert from 'node:assert/strict';
import test from 'node:test';
import { CRYSTAL_SITES, isGiantCrystalSite } from '../assets/petverse/farming.js';
import { GENERATOR_SITE } from '../assets/petverse/generator.js';
import { GIANT_PETS } from '../assets/petverse/giant-pets.js';
import { achievementStatus, applyAction, awardCrystalBreak, collectionMetrics, createProgress, hatchOdds, petCombatStats,
  PETS, progression, restoreProgress } from '../assets/petverse/model.js';
import { FORM_SCHEMA, HATCH_TICKETS, petForm } from '../assets/petverse/pet-forms.js';
import { soloKey } from '../assets/petverse/preferences.js';
import { hatchVariantWeights } from '../assets/petverse/rarity-shop.js';
import { researchNpcView } from '../assets/petverse/research-hub.js';
import { openSaveSlots, preChromaticBackupKey } from '../assets/petverse/save-slots.js';

const now = 1_800_000_000_000;

function ticketFor(variants, id) {
  let offset = 0;
  for (const form of variants) {
    if (form.id === id) return offset;
    offset += form.weight;
  }
  throw new Error('Form was not available in this pool');
}

function oldSave() {
  const progress = createProgress();
  delete progress.formSchema;
  progress.xp = 2_000;
  progress.rebirths = 3;
  progress.wallet = { sunbeams: 1200, crystals: 30, ascension: 7 };
  progress.upgrades.titaniumPower = 1;
  progress.upgrades.titaniumAttunement = 2;
  progress.inventory[0] = { ...progress.inventory[0], variant: 'titanium', nickname: 'Pip', favorite: true, locked: true, obtainedAt: now - 3000 };
  progress.inventory.push({ ...progress.inventory[0], id: 'pet-2', variant: 'giant-titanium', nickname: 'Roam', obtainedAt: now - 6000 });
  progress.equipped = ['pet-2', 'pet-1'];
  progress.nextPetId = 3;
  progress.discovered.push('thimblehare');
  progress.variantDiscoveries.push('twigpup:titanium', 'twigpup:giant-titanium', 'thimblehare:titanium');
  progress.settings.stopVariants.titanium = true;
  progress.achievements.push('first-titanium', 'metal-index-complete');
  progress.hatchHistory.push({ type: 'hatch', eggId: 'sunmeadow', at: now - 7000, spent: 16,
    pets: [{ id: 'pet-3', speciesId: 'twigpup', variant: 'giant-titanium', obtainedAt: 0 }] });
  return progress;
}

test('migrates both old Titanium sizes once while preserving old records and stats', () => {
  const legacy = oldSave();
  const snapshot = structuredClone(legacy);
  const before = petCombatStats(legacy.inventory[0], legacy);
  const migrated = restoreProgress(legacy, { now, strict: true });
  assert.deepEqual(legacy, snapshot);
  assert.equal(migrated.formSchema, FORM_SCHEMA);
  assert.deepEqual(migrated.wallet, legacy.wallet);
  assert.equal(migrated.rebirths, legacy.rebirths);
  assert.deepEqual(migrated.equipped, legacy.equipped);
  assert.deepEqual(migrated.inventory[0], { ...legacy.inventory[0], variant: 'chromatic' });
  assert.deepEqual(migrated.inventory[1], { ...legacy.inventory[1], variant: 'giant-chromatic' });
  assert.equal(migrated.hatchHistory[0].pets[0].variant, 'giant-chromatic');
  assert.equal(migrated.variantDiscoveries.includes('thimblehare:chromatic'), true);
  assert.equal(migrated.variantDiscoveries.includes('thimblehare:titanium'), false);
  assert.deepEqual(migrated.chromaticDiscoveredAt, { 'twigpup:chromatic': now - 3000, 'twigpup:giant-chromatic': now - 7000 });
  assert.deepEqual(petCombatStats(migrated.inventory[0], migrated), before);
  assert.deepEqual(migrated.achievements, legacy.achievements);
  assert.equal(migrated.settings.stopVariants.chromatic, true);
  assert.equal(achievementStatus(migrated).find(item => item.id === 'first-chromatic').isReady, true);
  assert.equal(collectionMetrics(migrated).chromaticSpecies, 2);
  const newTitanium = applyAction(migrated, { type: 'hatch', eggId: 'sunmeadow' }, { now, random: () => 0,
    randomTicket: () => ticketFor(hatchOdds(migrated, 'sunmeadow').variants, 'titanium') });
  assert.equal(newTitanium.event.pets[0].variant, 'titanium');
  assert.deepEqual(newTitanium.event.newVariants, [newTitanium.event.pets[0].id]);
  const reloaded = restoreProgress(newTitanium.progress, { now, strict: true });
  assert.equal(reloaded.inventory.at(-1).variant, 'titanium');
  assert.equal(reloaded.variantDiscoveries.includes('twigpup:chromatic'), true);
  assert.equal(reloaded.variantDiscoveries.includes('twigpup:titanium'), true);
  assert.equal(petForm(reloaded.inventory.at(-1).variant).material, 'titanium');
});

test('a charged generator and an eligible festival reward use the disclosed natural form table', () => {
  const progress = createProgress();
  progress.wallet.sunbeams = 1000;
  progress.generator.energy = 100_000;
  const generatorTicket = ticketFor(hatchOdds(progress, 'sunmeadow').variants, 'chromatic');
  const generated = applyAction(progress, { type: 'generatorClaim' }, { now, position: GENERATOR_SITE, random: () => 0,
    randomTicket(total) { assert.equal(total, HATCH_TICKETS); return generatorTicket; } });
  assert.equal(generated.event.fromGenerator, true);
  assert.equal(generated.event.pets[0].variant, 'chromatic');
  assert.equal(generated.progress.chromaticDiscoveredAt['twigpup:chromatic'], now);

  const species = PETS.find(pet => pet.seasonMonth === 12 && !pet.preferredVariant);
  const acquired = applyAction(generated.progress, { type: 'seasonAccept', month: species.seasonMonth }, { now }).progress;
  acquired.stats.crystalsDestroyed++;
  acquired.upgrades.seasonalInsight = 1;
  const seasonalTicket = ticketFor(hatchVariantWeights(acquired.upgrades, { seasonal: true }), 'titanium');
  const seasonal = applyAction(acquired, { type: 'seasonClaim', month: species.seasonMonth, speciesId: species.id }, { now,
    randomTicket(total) { assert.equal(total, HATCH_TICKETS); return seasonalTicket; } });
  assert.equal(seasonal.event.type, 'season-claimed');
  assert.equal(seasonal.event.pet.variant, 'titanium');
});

test('affected solo adventures retain an untouched pre-migration backup', () => {
  const legacy = oldSave();
  const entries = new Map([[soloKey, JSON.stringify(legacy)]]);
  const storage = { getItem: key => entries.get(key) ?? null, setItem: (key, value) => entries.set(key, value) };
  const opened = openSaveSlots(storage);
  assert.deepEqual(opened.exportBeforeChromatic(1).progress, legacy);
  const rawBackup = entries.get(preChromaticBackupKey);
  assert.equal(opened.saveProgress(restoreProgress(legacy, { now })), true);
  const reopened = openSaveSlots(storage);
  assert.equal(reopened.getProgress().inventory[0].variant, 'chromatic');
  assert.equal(entries.get(preChromaticBackupKey), rawBackup);
  assert.deepEqual(reopened.exportBeforeChromatic(1).progress, legacy);
});

test('historical Titanium specimens still count toward the Metallic Specialist study after migration', () => {
  const legacy = oldSave();
  legacy.variantDiscoveries.push('twigpup:chrome');
  const progress = restoreProgress(legacy, { now });
  const view = researchNpcView(progress, 'metallic-specialist', { now, level: 10,
    speciesById: new Map(PETS.map(pet => [pet.id, pet])) });
  assert.equal(view.quests.find(quest => quest.id === 'metal-samples').current, 3);
});

test('Giant Crystal rewards are secure, durable and claimable once, even with full storage', () => {
  const site = CRYSTAL_SITES.find(isGiantCrystalSite);
  assert.ok(site);
  const progress = createProgress();
  progress.xp = 5_000;
  progress.rebirths = 3;
  const reserve = progression(progress).capacity;
  progress.inventory = Array.from({ length: reserve }, (_, index) => ({ ...progress.inventory[0], id: `pet-${index + 1}` }));
  progress.nextPetId = reserve + 1;
  const id = '9730b61a-a24b-42b1-b2b6-6ae5baca44e7';
  const speciesId = GIANT_PETS[0].id;
  const reward = { crystalId: site.id, areaId: site.areaId, petId: 'pet-1', gold: 100, crystals: 2, specialTier: 3,
    giantDiscovery: { id, speciesId } };
  const rejected = awardCrystalBreak(progress, reward, { now });
  assert.equal(rejected.event.code, 'unknown-crystal');
  assert.strictEqual(rejected.progress, progress);
  progress.discovered.push(speciesId);
  progress.variantDiscoveries.push(speciesId + ':titanium');
  assert.equal(awardCrystalBreak(progress, { ...reward, giantDiscovery: { id, speciesId: 'twigpup' } }, { now }).event.code, 'unknown-crystal');
  const receipt = awardCrystalBreak(progress, reward, { now });
  assert.equal(receipt.event.giantDiscovery.pending, true);
  assert.equal(receipt.progress.inventory.length, reserve);
  assert.equal(receipt.progress.stats.giantCrystalsBroken, 1);
  const saved = restoreProgress(receipt.progress, { now });
  assert.equal(awardCrystalBreak(saved, reward, { now }).event.code, 'giant-already-awarded');
  assert.equal(applyAction(saved, { type: 'claim-mined-giant', id }, { now }).event.code, 'giant-reward-space');
  saved.inventory.pop();
  const claim = applyAction(saved, { type: 'claim-mined-giant', id }, { now: now + 30_000 });
  assert.equal(claim.event.type, 'giant-claimed');
  assert.equal(claim.event.pet.variant, 'giant');
  assert.equal(claim.event.pet.speciesId, speciesId);
  assert.equal(claim.event.pet.obtainedAt, now);
  assert.equal(claim.event.freshVariant, true);
  assert.equal(claim.progress.minedGiants.pending.length, 0);
  assert.equal(collectionMetrics(claim.progress).giantSpecies, 1);
  assert.equal(awardCrystalBreak(claim.progress, reward, { now }).event.code, 'giant-already-awarded');
  assert.equal(applyAction(claim.progress, { type: 'claim-mined-giant', id }, { now }).event.code, 'giant-reward-unavailable');
});
