import assert from 'node:assert/strict';
import test from 'node:test';
import { applyAction, collectionMetrics, createProgress, PETS, petCombatStats, progression, restoreProgress } from '../assets/petverse/model.js';
import { fusionScholarReward, researchNpcView, restoreResearchHub } from '../assets/petverse/research-hub.js';
import { RESEARCH_NPCS, RESEARCH_REALM } from '../assets/petverse/research-sites.js';

const sites = new Map(RESEARCH_NPCS.map(site => [site.id, site]));
const speciesById = new Map(PETS.map(pet => [pet.id, pet]));
const dayMs = 86_400_000;
const now = Date.UTC(2026, 11, 3);

function view(progress, npcId, time = now) {
  return researchNpcView(progress, npcId, { now: time, speciesById,
    position: sites.get(npcId), level: progression(progress).level, metrics: collectionMetrics(progress) });
}

function action(progress, npcId, step, id, extra = {}) {
  return applyAction(progress, { type: 'research-hub', npcId, step, id, ...extra.action },
    { now: extra.now ?? now, position: extra.position ?? sites.get(npcId) });
}

test('eight research contacts have individual dialogue and reject actions from outside their stations', () => {
  const progress = createProgress();
  const briefs = new Set();
  assert.equal(RESEARCH_NPCS.length, 8);
  for (const npc of RESEARCH_NPCS) {
    const contact = view(progress, npc.id);
    assert.equal(contact.npc.id, npc.id);
    briefs.add(contact.dialogue[0]);
    assert.ok(contact.quests.length, npc.id + ' is missing quests');
    assert.ok(contact.offers.length, npc.id + ' is missing offers');
    assert.equal(contact.inRange, true);
    assert.equal(action(progress, npc.id, 'talk', undefined, { position: { x: npc.x, z: npc.z + npc.radius + .01 } }).event.type, 'error');
  }
  assert.equal(briefs.size, RESEARCH_NPCS.length);
  const talked = action(progress, 'collection-master', 'talk');
  assert.equal(talked.event.type, 'research-hub-talked');
  assert.deepEqual(restoreProgress(talked.progress).researchHub.introduced, ['collection-master']);
  assert.strictEqual(action(talked.progress, 'collection-master', 'talk').progress, talked.progress);
});

test('UTC daily quests track only new activity and each reward can be claimed once', () => {
  let progress = createProgress();
  progress.xp = 24;
  progress.upgradeStones.mythical = 8;
  const npc = 'daily-quest-master';
  const evening = now + dayMs - 1;
  const daily = view(progress, npc, evening);
  assert.equal(daily.resetAt, evening + 1);
  assert.equal(new Set(daily.quests.map(quest => quest.source)).size, 2);
  const [quest] = daily.quests;
  assert.match(daily.offers[0].message, /today’s log/);
  progress.stats[quest.source] = 40;
  assert.equal(action(progress, npc, 'claim', quest.id, { now: evening }).event.type, 'error');
  const accepted = action(progress, npc, 'accept', quest.id, { now: evening });
  assert.equal(accepted.event.type, 'research-hub-accepted');
  assert.equal(view(accepted.progress, npc, evening).quests[0].current, 0);
  assert.equal(action(accepted.progress, npc, 'claim', quest.id, { now: evening }).event.type, 'error');
  accepted.progress.stats[quest.source] += quest.target;
  const paid = action(accepted.progress, npc, 'claim', quest.id, { now: evening });
  assert.equal(paid.event.type, 'research-hub-claimed');
  assert.equal(paid.progress.wallet.crystals, progress.wallet.crystals + quest.reward.crystals);
  assert.equal(paid.progress.wallet.sunbeams, progress.wallet.sunbeams + quest.reward.sunbeams);
  const restored = restoreProgress(paid.progress, { now: evening });
  assert.equal(view(restored, npc, evening).quests[0].status, 'claimed');
  assert.strictEqual(action(restored, npc, 'claim', quest.id, { now: evening }).progress, restored);
  const requisition = action(restored, npc, 'buy', 'patrol-magnet-requisition', { now: evening });
  assert.equal(requisition.event.type, 'research-hub-purchased');
  assert.equal(requisition.progress.upgrades.magnetSlots, 1);
  assert.match(action(restored, npc, 'buy', 'patrol-magnet-requisition', { now: evening + 1 }).event.message, /today’s log/);
  assert.equal(action(restored, npc, 'claim', quest.id, { now: evening + 1 }).event.type, 'error');
  const tomorrow = view(restored, npc, evening + 1).quests[0];
  assert.notEqual(tomorrow.id, quest.id);
  const newLog = action(restored, npc, 'accept', tomorrow.id, { now: evening + 1 });
  assert.equal(newLog.event.type, 'research-hub-accepted');
  assert.equal(action(newLog.progress, npc, 'accept', quest.id, { now: evening }).event.type, 'error');
});

test('traveling stock rotates with UTC, charges its listed price, and cannot be bought twice', () => {
  const npc = 'traveling-merchant';
  const time = now + Array.from({ length: 6 }, (_, offset) => offset).find(offset =>
    view(createProgress(), npc, now + offset * dayMs).offers.some(offer => offer.id.startsWith('trail-crystals-'))) * dayMs;
  const progress = createProgress();
  progress.wallet.sunbeams = 180;
  const listing = view(progress, npc, time).offers.find(offer => offer.id.startsWith('trail-crystals-'));
  const paid = action(progress, npc, 'buy', listing.id, {
    now: time, action: { cost: { sunbeams: 0 }, reward: { ascension: 5000 } }
  });
  assert.equal(paid.event.type, 'research-hub-purchased');
  assert.equal(paid.progress.wallet.sunbeams, 0);
  assert.equal(paid.progress.wallet.crystals, 4);
  assert.equal(paid.progress.wallet.ascension, 0);
  assert.equal(progress.wallet.sunbeams, 180);
  const restored = restoreProgress(paid.progress, { now: time });
  assert.equal(view(restored, npc, time).offers.find(offer => offer.id === listing.id).status, 'purchased');
  assert.strictEqual(action(restored, npc, 'buy', listing.id, { now: time }).progress, restored);
  assert.equal(action(restored, npc, 'buy', listing.id, { now: time + dayMs }).event.type, 'error');
  const full = { ...progress, wallet: { ...progress.wallet, crystals: 1_000_000_000 } };
  assert.match(action(full, npc, 'buy', listing.id, { now: time }).event.message, /Make room/);
  assert.equal(full.wallet.sunbeams, 180);
});

test('the traveling merchant adopts the exact displayed pet and only after confirming capacity', () => {
  const npc = 'traveling-merchant';
  const progress = createProgress();
  progress.wallet.sunbeams = 1000;
  progress.xp = 150;
  const time = now + Array.from({ length: 6 }, (_, offset) => offset).find(offset =>
    view(progress, npc, now + offset * dayMs).offers.some(offer => offer.reward.pet)) * dayMs;
  const listing = view(progress, npc, time).offers.find(offer => offer.reward.pet);
  const cramped = structuredClone(progress);
  for (let id = 2; id <= 48; id++) cramped.inventory.push({ ...cramped.inventory[0], id: 'pet-' + id });
  cramped.nextPetId = 49;
  assert.equal(action(cramped, npc, 'buy', listing.id, { now: time }).event.code, 'research-hub-capacity');
  assert.equal(cramped.wallet.sunbeams, 1000);
  const adopted = action(progress, npc, 'buy', listing.id, { now: time });
  assert.equal(adopted.event.type, 'research-hub-purchased');
  const pet = adopted.progress.inventory.at(-1);
  assert.deepEqual({ speciesId: pet.speciesId, variant: pet.variant }, listing.reward.pet);
  assert.ok(adopted.progress.variantDiscoveries.includes(pet.speciesId + ':' + pet.variant));
  assert.equal(progress.inventory.length, 1);
  assert.equal(restoreProgress(adopted.progress, { now: time }).inventory.at(-1).id, pet.id);
});

test('the collector uses the journal index and the specialist counts species and finishes without duplicates', () => {
  let progress = createProgress();
  progress.discovered = PETS.slice(0, 12).map(pet => pet.id);
  progress = action(progress, 'collection-master', 'accept', 'field-index').progress;
  const claimed = action(progress, 'collection-master', 'claim', 'field-index');
  assert.equal(claimed.event.type, 'research-hub-claimed');
  assert.equal(claimed.progress.inventory.length, 1);
  assert.equal(view(claimed.progress, 'collection-master').quests[1].status, 'available');
  assert.equal(view(claimed.progress, 'collection-master').quests[2].status, 'locked');

  progress.variantDiscoveries.push('twigpup:chrome', 'twigpup:shiny-chrome', 'twigpup:metallic', 'not-a-pet:titanium');
  progress = action(progress, 'metallic-specialist', 'accept', 'metal-samples').progress;
  assert.equal(view(progress, 'metallic-specialist').quests[0].current, 2);
  progress.variantDiscoveries.push('budfinch:gold');
  assert.equal(view(progress, 'metallic-specialist').quests[0].status, 'ready');
  assert.equal(action(progress, 'metallic-specialist', 'claim', 'metal-samples').event.type, 'research-hub-claimed');
});

test('the fusion scholarship finances future fusions and uses earned, persistent quest progress', () => {
  let progress = createProgress();
  progress.wallet.crystals = 0;
  progress.wallet.sunbeams = 1500;
  progress.upgradeStones.mythical = 8;
  progress.stats.fusions = 10;
  progress.rebirths = 1;
  progress.xp = 240;
  progress.settings.autoEquip = false;
  for (let id = 2; id <= 16; id++) progress.inventory.push({ ...progress.inventory[0], id: 'pet-' + id });
  progress.nextPetId = 17;
  assert.match(action(progress, 'pet-fusion-scientist', 'buy', 'fusion-reserve-enclosure').event.message, /resonance study/);
  progress = action(progress, 'pet-fusion-scientist', 'accept', 'fusion-scholarship').progress;
  assert.equal(view(progress, 'pet-fusion-scientist').quests[0].current, 0);
  for (let first = 2; first < 14; first += 3) {
    const fused = applyAction(progress, { type: 'fuse', confirm: true,
      petIds: [first, first + 1, first + 2].map(id => 'pet-' + id) }, { now });
    assert.equal(fused.event.type, 'fuse');
    assert.equal(fused.progress.wallet.crystals, 0);
    progress = fused.progress;
  }
  const scholarship = action(progress, 'pet-fusion-scientist', 'claim', 'fusion-scholarship');
  assert.equal(scholarship.event.type, 'research-hub-claimed');
  assert.equal(fusionScholarReward(scholarship.progress), 1);
  const restored = restoreProgress(scholarship.progress, { now });
  const fused = applyAction(restored, { type: 'fuse', confirm: true, petIds: ['pet-14', 'pet-15', 'pet-16'] }, { now });
  assert.equal(fused.event.researchCrystals, 1);
  assert.equal(fused.progress.wallet.crystals, scholarship.progress.wallet.crystals + 1);
  fused.progress.wallet.crystals += 20;
  const reserve = action(fused.progress, 'pet-fusion-scientist', 'buy', 'fusion-reserve-enclosure');
  assert.equal(reserve.event.type, 'research-hub-purchased');
  assert.equal(progression(reserve.progress).capacity - progression(fused.progress).capacity, 64);
});

test('the giant researcher sells an earned calibration that affects real Giant attack stats', () => {
  let progress = createProgress();
  progress.xp = 360;
  progress.rebirths = 1;
  progress.wallet.sunbeams = 500;
  progress.upgradeStones.mythical = 8;
  progress.variantDiscoveries.push('twigpup:giant');
  const giant = { ...progress.inventory[0], variant: 'giant' };
  const npc = 'giant-pet-researcher';
  const offer = 'resonance-field-calibration';
  assert.match(action(progress, npc, 'buy', offer).event.message, /Footprints in the meadow/);
  progress = action(progress, npc, 'accept', 'giant-field-notes').progress;
  progress = action(progress, npc, 'claim', 'giant-field-notes').progress;
  const calibrated = action(progress, npc, 'buy', offer);
  assert.equal(calibrated.event.type, 'research-hub-purchased');
  assert.ok(Math.abs(petCombatStats(giant, calibrated.progress).giantPulse - petCombatStats(giant, progress).giantPulse - .14) < 1e-9);
  assert.deepEqual(restoreProgress(calibrated.progress).researchHub.purchased, [offer]);
});

test('upgrade stock honors previously installed ranks and the outpost requires full progression', () => {
  const progress = createProgress();
  const npc = 'upgrade-merchant';
  const offer = view(progress, npc).offers.find(offer => offer.id === 'magnet-tuning');
  const denied = action(progress, npc, 'buy', offer.id, { action: { upgradeStones: { mythical: 99 } } });
  assert.equal(denied.event.type, 'error');
  assert.match(denied.event.message, /Requires .*Mythical Stone/);
  assert.strictEqual(denied.progress, progress);
  progress.upgradeStones.mythical = offer.stoneCost.amount + 1;
  const paid = action(progress, npc, 'buy', 'magnet-tuning');
  assert.equal(paid.event.type, 'research-hub-purchased');
  assert.deepEqual(paid.event.stoneCost, offer.stoneCost);
  assert.equal(paid.progress.upgradeStones.mythical, 1);
  assert.equal(paid.progress.wallet.sunbeams, progress.wallet.sunbeams - 26);
  assert.equal(paid.progress.upgrades.magnetSpeed, 1);
  assert.equal(action(paid.progress, npc, 'buy', 'magnet-tuning').event.type, 'error');
  assert.equal(action({ ...progress, upgrades: { ...progress.upgrades, magnetSpeed: 2 } }, npc, 'buy', 'magnet-tuning').event.type, 'error');
  const accepted = action(paid.progress, npc, 'accept', 'magnet-prototype').progress;
  assert.equal(view({ ...accepted, wallet: { ...accepted.wallet, sunbeams: 10_000 } }, npc).quests[0].current, 0);
  assert.equal(view({ ...accepted, stats: { ...accepted.stats, goldEarned: 180 } }, npc).quests[0].status, 'ready');

  const endgame = 'endgame-merchant';
  assert.equal(action(progress, endgame, 'talk').event.code, 'research-hub-locked');
  progress.xp = 12 * RESEARCH_REALM.level * (RESEARCH_REALM.level - 1);
  assert.equal(action(progress, endgame, 'talk').event.code, 'research-hub-locked');
  progress.rebirths = RESEARCH_REALM.rebirths;
  assert.equal(action(progress, endgame, 'talk').event.type, 'research-hub-talked');
});

test('save restoration removes malformed accomplishments, unknown stock and old daily IDs', () => {
  const day = now / dayMs;
  const restored = restoreResearchHub({
    introduced: ['fake-contact', 'collection-master', 'collection-master'],
    quests: { 'field-index': { baseline: 0, claimed: 'yes' }, 'keeper-index': { baseline: -1, claimed: true },
      counterfeit: { baseline: 0, claimed: true } },
    purchased: ['magnet-tuning', 'fake-upgrade', 'magnet-tuning'],
    daily: { day, quests: { ['daily-hatch-' + (day - 1)]: { baseline: 0, claimed: true } } }
  });
  assert.deepEqual(restored.introduced, ['collection-master']);
  assert.deepEqual(restored.quests, { 'field-index': { baseline: 0, claimed: false } });
  assert.deepEqual(restored.purchased, ['magnet-tuning']);
  assert.deepEqual(restored.daily.quests, {});
  assert.deepEqual(restoreProgress(createProgress()).researchHub, restoreResearchHub());
});
