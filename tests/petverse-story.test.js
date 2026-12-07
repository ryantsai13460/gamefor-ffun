import assert from 'node:assert/strict';
import test from 'node:test';
import { createFarmingWorld } from '../assets/petverse/farming.js';
import { applyAction, awardCrystalBreak, collectEligibleDrops, createProgress,
  petCombatStats, restoreProgress, SPAWN } from '../assets/petverse/model.js';
import { guideSteps, questJournal, STORY_CHARACTERS, STORY_POSTS, STORY_QUESTS } from '../assets/petverse/story.js';

const [pebble] = STORY_POSTS;
const starterQuest = 'signal-under-sunstep';
const action = (type, questId = starterQuest) => ({ type, questId });
const row = (progress, id = starterQuest) => questJournal(progress).find(item => item.id === id);
const talk = (progress, location, choice) => applyAction(progress,
  { type: 'story-talk', postId: location.id, ...(choice === undefined ? {} : { choice }) }, { position: location });

test('existing profiles gain an empty quest journal, and real visits unlock the correct conversations', () => {
  const oldSave = createProgress();
  delete oldSave.story;
  const save = restoreProgress(oldSave);
  assert.deepEqual(save.story, { met: [], choices: {}, accepted: [], claimed: [], activeQuest: null });
  assert.deepEqual(save.inventory, oldSave.inventory);
  assert.equal(row(save).status, 'locked');
  assert.equal(applyAction(save, action('quest-accept')).event.code, 'quest-unavailable');
  assert.equal(applyAction(save, { type: 'story-talk', postId: pebble.id }, { position: SPAWN }).event.code, 'talk-out-of-range');
  assert.equal(talk(save, pebble, 'invalid-answer').event.code, 'dialogue-choice-unknown');
  const visit = talk(save, pebble, 'the-wayline');
  assert.equal(visit.event.type, 'story-talked');
  assert.equal(row(visit.progress).status, 'offered');
  assert.deepEqual(restoreProgress(JSON.parse(JSON.stringify(visit.progress))).story.choices, { [pebble.id]: 'the-wayline' });
  const blossomVisit = talk(save, STORY_POSTS.find(location => location.id === 'mira-blossom'));
  assert.equal(blossomVisit.event.type, 'story-talked');
  assert.equal(row(blossomVisit.progress, 'petal-wayline').status, 'locked');
  assert.equal(new Set(STORY_POSTS.map(post => post.id)).size, STORY_POSTS.length);
  assert.ok(STORY_CHARACTERS.every(person => person.questIds.every(id => STORY_QUESTS.some(quest => quest.id === id))));
  assert.equal(new Set(guideSteps.map(step => step.id)).size, 16);
});

test('the main quest unpins, waits for real hatching and paid crystal rewards, and pays exactly once', () => {
  const arrived = talk(createProgress(), pebble).progress;
  const accepted = applyAction(arrived, action('quest-accept'));
  assert.equal(accepted.event.type, 'quest-accepted');
  assert.equal(accepted.progress.story.activeQuest, starterQuest);
  assert.equal(row(accepted.progress).status, 'active');
  assert.equal(applyAction(accepted.progress, action('quest-claim')).event.code, 'quest-incomplete');
  const unpinned = applyAction(accepted.progress, { type: 'quest-pin', questId: null });
  assert.equal(unpinned.progress.story.activeQuest, null);
  const pinned = applyAction(unpinned.progress, action('quest-pin'));
  assert.equal(pinned.progress.story.activeQuest, starterQuest);

  const hatch = applyAction(pinned.progress, { type: 'hatch', eggId: 'sunmeadow' }, { now: 1, random: () => .95 });
  assert.equal(hatch.event.type, 'hatch');
  const originalWallet = hatch.progress.wallet.sunbeams;
  const player = { id: 'guest', position: { x: 0, z: 14.5 }, progress: hatch.progress };
  const world = createFarmingWorld({ stats: petCombatStats, random: () => .99 });
  for (let now = 100; now <= 16_000 && row(player.progress).status !== 'ready'; now += 100) {
    world.advance([player], now, (_, reward) => {
      const result = awardCrystalBreak(player.progress, reward);
      assert.equal(result.event.type, 'crystal-break');
      player.progress = result.progress;
      return true;
    });
    const nearby = player.progress.drops.find(drop => drop.readyAt <= now);
    if (nearby) player.position = { x: nearby.x, z: nearby.z };
    player.progress = collectEligibleDrops(player.progress, { now, position: player.position, autoOnly: false }).progress;
  }
  assert.equal(row(player.progress).status, 'ready');
  assert.ok(player.progress.wallet.sunbeams >= originalWallet + 18);
  const earned = applyAction(player.progress, action('quest-claim'));
  assert.equal(earned.event.type, 'quest-claimed');
  assert.equal(earned.progress.wallet.sunbeams, player.progress.wallet.sunbeams + 42);
  assert.equal(earned.progress.wallet.crystals, player.progress.wallet.crystals + 3);
  assert.equal(earned.progress.story.activeQuest, null);

  const reloaded = restoreProgress(JSON.parse(JSON.stringify(earned.progress)));
  assert.equal(row(reloaded).status, 'claimed');
  assert.equal(row(reloaded, 'petal-wayline').status, 'locked');
  assert.equal(applyAction(reloaded, action('quest-claim')).event.code, 'quest-incomplete');
  assert.deepEqual(reloaded.wallet, earned.progress.wallet);
  const mira = STORY_POSTS.find(location => location.id === 'mira');
  assert.equal(row(talk(reloaded, mira).progress, 'petal-wayline').status, 'offered');
});
