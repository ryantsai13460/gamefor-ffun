import assert from 'node:assert/strict';
import { test } from 'node:test';
import { applyAction, createProgress, exchangePets, PETS, restoreProgress } from '../assets/petverse/model.js';
import { restoreSeasons, seasonKey, seasonPlan, WINTER_STORY } from '../assets/petverse/seasonal.js';
import { SEASONAL_EVENTS, seasonalEventAt } from '../assets/petverse/special-families.js';
import { WINTER_QUEST_SITES } from '../assets/petverse/winter-biome.js';

const dec31 = Date.UTC(2026, 11, 31, 23, 59, 59, 999);
const jan1 = dec31 + 1;
const snow = SEASONAL_EVENTS.find(event => event.month === 12);
const winterFox = snow.speciesIds.find(id => PETS.find(pet => pet.id === id)?.name === 'Gingerbread Fox');

test('UTC month rollover preserves all annual collections and outstanding quests', () => {
  assert.equal(SEASONAL_EVENTS.length, 12);
  assert.equal(seasonalEventAt(dec31).label, 'Winter Wonderland');
  assert.equal(seasonalEventAt(jan1).label, 'Frozen Festival');
  assert.equal(seasonalEventAt(dec31).endAt, jan1);
  assert.equal(seasonalEventAt(jan1).startAt, jan1);
  for (const event of SEASONAL_EVENTS) {
    assert.equal(seasonalEventAt(Date.UTC(2028, event.month - 1, 15)).month, event.month);
    assert.equal(event.speciesIds.length, event.month === 12 ? 14 : 6);
  }
  const accepted = applyAction(createProgress(), { type: 'seasonAccept', month: 12 }, { now: dec31 }).progress;
  assert.notEqual(seasonKey(accepted, dec31), seasonKey(accepted, jan1));
  assert.equal(seasonPlan(accepted, 12, jan1).started, true);
  assert.equal(seasonPlan(accepted, 12, jan1).current.month, 1);
});

test('earns an archive companion from a new action, prevents duplicate claims, and saves the original UTC acquisition', () => {
  const progress = createProgress();
  progress.stats.crystalsDestroyed = 5;
  const start = applyAction(progress, { type: 'seasonAccept', month: 12 }, { now: jan1 });
  assert.equal(start.event.type, 'season-accepted');
  const claim = { type: 'seasonClaim', month: 12, speciesId: winterFox };
  assert.equal(applyAction(start.progress, claim, { now: jan1 }).event.code, 'season-quest-incomplete');
  assert.equal(applyAction(start.progress, { type: 'seasonAccept', month: 1 }, { now: jan1 }).event.code, 'season-quest-in-progress');
  const hatched = applyAction(start.progress, { type: 'hatch', eggId: 'sunmeadow' }, { now: jan1, random: () => 0 });
  assert.equal(hatched.event.type, 'hatch');
  assert.equal(seasonPlan(hatched.progress, 12, jan1).ready, true);
  assert.equal(applyAction(hatched.progress, { ...claim, speciesId: 'twigpup' }, { now: jan1 }).event.code, 'season-invalid-companion');
  const receipt = applyAction(hatched.progress, claim, { now: jan1, random: () => 0 });
  assert.equal(receipt.event.type, 'season-claimed');
  assert.equal(receipt.event.pet.speciesId, winterFox);
  assert.deepEqual(receipt.event.pet.seasonOrigin, { month: 1, year: 2027 });
  assert.equal(applyAction(receipt.progress, claim, { now: jan1 }).event.code, 'season-quest-incomplete');
  const restored = restoreProgress(JSON.parse(JSON.stringify(receipt.progress)), { now: jan1 });
  assert.deepEqual(restored.inventory.at(-1), receipt.event.pet);
  assert.equal(restored.seasonal.active, null);
  assert.deepEqual(seasonPlan(restored, 12, jan1).discovered, [winterFox]);
  const unlocked = applyAction(restored, { type: 'lock', petId: receipt.event.pet.id }).progress;
  const receiver = applyAction(createProgress(), { type: 'unequip-all' }).progress;
  const exchanged = exchangePets(unlocked, receiver, { firstIds: [receipt.event.pet.id], secondIds: ['pet-1'] },
    { now: Date.UTC(2027, 7, 1) });
  assert.equal(exchanged.event.type, 'trade');
  assert.deepEqual(exchanged.event.secondReceived[0].seasonOrigin, { month: 1, year: 2027 });
});

test('invalid seasonal states cannot name arbitrary locations or companions', () => {
  assert.deepEqual(restoreSeasons({ active: { month: 13 }, winterStage: -2 }), restoreSeasons());
  assert.equal(restoreSeasons({ winterStage: 100 }).winterStage, WINTER_STORY.length);
  const progress = createProgress();
  assert.equal(applyAction(progress, { type: 'seasonAccept', month: -1 }, { now: jan1 }).event.code, 'season-unknown');
  assert.equal(applyAction(progress, { type: 'seasonVisit', siteId: 'winter-crystal' },
    { now: jan1, position: { x: 0, z: 11 } }).event.code, 'season-site-out-of-range');
});

test('winter restoration requires the four in-world stops and grants its wallet reward once', () => {
  const start = createProgress();
  const early = applyAction(start, { type: 'seasonVisit', siteId: 'winter-crystal' },
    { now: jan1, position: WINTER_QUEST_SITES['winter-crystal'] });
  assert.equal(early.progress, start);
  let progress = start;
  for (const step of WINTER_STORY) {
    const result = applyAction(progress, { type: 'seasonVisit', siteId: step.siteId },
      { now: jan1, position: WINTER_QUEST_SITES[step.siteId] });
    assert.equal(result.event.type, 'season-visited');
    assert.equal(result.progress.seasonal.winterStage, progress.seasonal.winterStage + 1);
    progress = restoreProgress(result.progress, { now: jan1 });
  }
  assert.equal(progress.wallet.sunbeams, start.wallet.sunbeams + 120);
  assert.equal(progress.wallet.crystals, start.wallet.crystals + 5);
  const after = applyAction(progress, { type: 'seasonVisit', siteId: 'winter-caretaker' },
    { now: jan1, position: WINTER_QUEST_SITES['winter-caretaker'] });
  assert.equal(after.progress, progress);
});

test('a named festival Giant needs matching Titanium, then grants Giant once', () => {
  const giant = PETS.find(pet => pet.seasonMonth === 12 && pet.preferredVariant === 'giant');
  const titanium = PETS.find(pet => pet.seasonMonth === 12 && pet.preferredVariant === 'titanium');
  const grant = (progress, speciesId) => applyAction(progress, { type: 'seasonClaim', month: 12, speciesId },
    { now: dec31, random: () => 0 });
  const accepted = applyAction(createProgress(), { type: 'seasonAccept', month: 12 }, { now: dec31 }).progress;
  accepted.stats.crystalsDestroyed++;
  assert.equal(grant(accepted, giant.id).event.code, 'season-companion-locked');
  assert.equal(grant(accepted, titanium.id).event.code, 'season-companion-locked');
  accepted.xp = 240;
  assert.equal(grant(accepted, titanium.id).event.code, 'season-companion-locked');
  accepted.discovered.push(...snow.speciesIds.slice(0, 3));
  assert.equal(grant(accepted, giant.id).event.code, 'season-companion-locked');
  const titaniumReward = grant(accepted, titanium.id);
  assert.equal(titaniumReward.event.pet.variant, 'titanium');
  titaniumReward.progress.xp = 504;
  const revisit = progress => {
    const next = applyAction(progress, { type: 'seasonAccept', month: 12 }, { now: dec31 }).progress;
    next.stats.crystalsDestroyed++;
    return next;
  };
  const base = grant(revisit(titaniumReward.progress), giant.id);
  assert.equal(base.event.pet.variant, 'normal');
  assert.ok(base.progress.variantDiscoveries.includes(titanium.id + ':titanium'));
  base.progress.variantDiscoveries.push(giant.id + ':titanium');
  const giantReward = grant(revisit(base.progress), giant.id);
  assert.equal(giantReward.event.pet.variant, 'giant');
  assert.equal(grant(revisit(giantReward.progress), giant.id).event.pet.variant, 'normal');
});
