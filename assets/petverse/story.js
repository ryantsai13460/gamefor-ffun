import { canEnterBiome, meetsBiomeProgression, OVERWORLD_BIOMES } from './biomes.js?v=20261207-3';
import { GENERATOR_SITE } from './generator.js?v=20261202-7';

const [blossom] = OVERWORLD_BIOMES;
const line = (text, choices) => Object.freeze({ text, ...(choices ? { choices: Object.freeze(choices.map(Object.freeze)) } : {}) });
const person = (id, name, title, lines, questIds) => Object.freeze({
  id, name, title, lines: Object.freeze(lines), questIds: Object.freeze(questIds)
});

export const STORY_CHARACTERS = Object.freeze([
  person('professor-pebble', 'Professor Pebble', 'Crystal researcher', [
    line('Welcome to Sunstep. Did you feel that hum in the ground? The crystal fields used to carry it all the way to the next dimension.'),
    line('We called that network the Wayline. Since it fractured, explorers have had to chart the routes again. Companions can still hear the notes trapped in crystals.', [
      { id: 'the-wayline', label: 'What broke the Wayline?', response: 'I found a record of a power surge and a scorched map. I still need the signal from Blossom to learn which came first.' },
      { id: 'first-steps', label: 'How can I help?', response: 'Hatch a companion at the nursery, then let your team work in Sunstep Field. Walk close to the Gold to collect it.' }
    ])
  ], ['signal-under-sunstep']),
  person('mira', 'Mira', 'Route explorer', [
    line('I’ve been following the Wayline’s echoes. You can travel to Blossom Gardens from the Sunstep atlas. Reach Level 2 before you try the survey.'),
    line('The Petal Observatory points toward the old routes. Survey the marker beside it and I can compare your reading with Professor Pebble’s map.')
  ], ['petal-wayline', 'beyond-the-trail']),
  person('gearsmith-atlas', 'Gearsmith Atlas', 'Workshop engineer', [
    line('The flywheel was built around a piece of machinery from the Mechanical Realm. We can make it turn, but the old plans are still out there.'),
    line('Stand at the handle and press E. The crank charges eggs. Leave your pets assigned to a field and they can keep mining while you work.')
  ], ['forge-the-signal', 'a-charge-to-keep']),
  person('luna', 'Luna', 'Collection archivist', [
    line('Some companions leave feather marks in the catalog. Others chew the corners. I keep the originals either way.'),
    line('Open your Pet Journal and choose Collection. Recognize a silhouette? You can use habitat and rarity filters to work out which egg it came from.')
  ], ['living-index', 'shapes-in-the-stone']),
  person('captain-fern', 'Captain Fern', 'Field steward', [
    line('I used to call the team home every time I left a field. Then I built a better map. Give them a field assignment in Farming and they’ll work it while you explore.'),
    line('A Remote magnet can bring back that field’s Gold. It’s sold in Upgrades once you reach Level 2.')
  ], ['field-dispatch']),
  person('crystal-keeper', 'The Crystal Keeper', 'Rebirth Cave keeper', [
    line('The crystals in this cave hold echoes of the companions who came before us. Listen closely and you can almost hear an answer.'),
    line('A rebirth opens another generation. The altar asks for Gold and crystals. Your companions, discoveries and upgrades stay with you.')
  ], ['oath-of-the-keeper'])
]);

const charactersById = new Map(STORY_CHARACTERS.map(character => [character.id, character]));
const post = (id, x, z, details = {}) => {
  const characterId = details.characterId || id;
  return Object.freeze({ id, characterId, name: charactersById.get(characterId).name, x, z, radius: 3, ...details });
};

export const STORY_POSTS = Object.freeze([
  post('professor-pebble', -3, 9.1, { heading: .32 }),
  post('mira', 4.1, -5.7, { heading: -.49 }),
  post('gearsmith-atlas', -16.7, 24, { heading: 1.02 }),
  post('luna', 10.8, 13.9, { heading: -1.1 }),
  post('captain-fern', -2.1, 17.1, { heading: .12 }),
  post('crystal-keeper', -18.1, -12.45, { heading: .78 }),
  post('mira-blossom', blossom.x + 2, blossom.z + 9.2, {
    characterId: 'mira', areaId: blossom.id, heading: -.66,
    lines: Object.freeze([
      line('The signpost to the observatory is west of the nursery. I’ll stay here and watch the gate while you survey it.'),
      line('The Wayline once sent a tune through this valley. When the next crystal breaks, listen for its last note.')
    ])
  })
]);

const postsById = new Map(STORY_POSTS.map(location => [location.id, location]));

export function storyCharacterAt(postId) {
  const location = postsById.get(postId);
  const character = charactersById.get(location?.characterId);
  return location?.lines ? { ...character, lines: location.lines } : character;
}

const position = (x, z, label, areaId) => Object.freeze({ x, z, label, ...(areaId ? { areaId } : {}) });
const postWaypoint = id => {
  const location = postsById.get(id);
  return position(location.x, location.z, location.name, location.areaId);
};
const nursery = position(-3.08, -2.75, 'Sunmeadow Egg');
const field = position(0, 14.5, 'Sunstep Field');
const atlas = position(5.3, -7.4, 'Dimension Atlas');
export { atlas as STORY_ATLAS_WAYPOINT };
const crank = position(GENERATOR_SITE.x, GENERATOR_SITE.z, 'Crank Workshop');
const altar = position(-22, -19, 'Rebirth Cave');
const observatory = position(blossom.survey.x, blossom.survey.z, 'Petal Observatory', blossom.id);

const objective = (id, label, target, waypoint = null) => Object.freeze({ id, label, target, waypoint });
const reward = (gold, crystals = 0, ascension = 0) => Object.freeze({ gold, crystals, ascension });
const quest = (id, title, characterId, category, description, objectives, payout, prerequisite) => Object.freeze({
  id, title, characterId, category, description, objectives: Object.freeze(objectives), reward: payout, prerequisite
});

export const STORY_QUESTS = Object.freeze([
  quest('signal-under-sunstep', 'A Signal Under Sunstep', 'professor-pebble', 'Story',
    'Gather the first readings for Pebble’s fractured Wayline map.', [
      objective('hatches', 'Hatch a companion', 1, nursery),
      objective('breaks', 'Have your team fracture crystals', 2, field),
      objective('gold-earned', 'Collect Gold', 18, field)
    ], reward(42, 3)),
  quest('petal-wayline', 'The Petal Wayline', 'mira', 'Story', 'Follow the signal out of Sunstep and record the old observatory.', [
    objective('blossom-open', 'Reach Level 2 to survey Blossom Gardens', 1, atlas),
    objective('petal-survey', 'Survey the Petal Observatory', 1, observatory)
  ], reward(70, 4), 'signal-under-sunstep'),
  quest('forge-the-signal', 'Forge the Signal', 'gearsmith-atlas', 'Story', 'Put the observatory reading through Atlas’s flywheel and see how it answers.', [
    objective('crank-starts', 'Start the workshop crank', 1, crank),
    objective('charge', 'Generate 8 units of crank charge', 8, crank)
  ], reward(90, 6), 'petal-wayline'),
  quest('oath-of-the-keeper', 'The Keeper’s Oath', 'crystal-keeper', 'Story', 'Carry the restored signal to the cave and answer the altar.', [
    objective('rebirths', 'Complete a rebirth at the cave altar', 1, altar)
  ], reward(125, 8, 3), 'forge-the-signal'),
  quest('field-dispatch', 'Field Dispatch', 'captain-fern', 'Farming', 'Give your team a place to work and learn the rhythm of the crystal fields.', [
    objective('assignments', 'Assign your team to a field', 1, field),
    objective('breaks', 'Fracture crystals with your team', 4, field)
  ], reward(44, 4)),
  quest('living-index', 'The Living Index', 'luna', 'Collection', 'Help Luna sketch the first page of her field guide.', [
    objective('species', 'Discover distinct species', 4, nursery)
  ], reward(62, 3)),
  quest('shapes-in-the-stone', 'Shapes in the Stone', 'luna', 'Collection', 'Study what changes when three matching companions are fused.', [
    objective('fusions', 'Complete a companion fusion', 1)
  ], reward(100, 3, 1), 'living-index'),
  quest('beyond-the-trail', 'Beyond the Trail', 'mira', 'Exploration', 'Bring back two landmark readings from the Overworld.', [
    objective('surveys', 'Survey regional landmarks', 2, atlas)
  ], reward(86, 6)),
  quest('a-charge-to-keep', 'A Charge to Keep', 'gearsmith-atlas', 'Workshop', 'Use stored charge to hatch a companion through the workshop.', [
    objective('charged-hatches', 'Complete a charged egg hatch', 1, crank)
  ], reward(72, 4))
]);

const questsById = new Map(STORY_QUESTS.map(item => [item.id, item]));
const guide = (id, title, description, action, waypoint = null) => Object.freeze({ id, title, description, action, waypoint });

export const guideSteps = Object.freeze([
  guide('field-steps', 'Take your first steps', 'Walk with WASD or the arrow keys. On touch, use the movement pad.', 'move'),
  guide('a-quick-dash', 'Try sprinting', 'Use your sprint key while moving. With the default controls, you can use Ctrl or R.', 'sprint'),
  guide('leave-the-ground', 'Jump', 'Press Space or tap Jump.', 'jump'),
  guide('look-around', 'Look around', 'Drag on the meadow to orbit the camera.', 'look'),
  guide('camera-ready', 'Try Shift Lock', 'Press Left Shift or use Shift Lock. Press Esc to release it. You can skip this step on touch.', 'shift-lock'),
  guide('meet-pebble', 'Meet Professor Pebble', 'Approach Pebble and press E, or choose the Talk button.', 'talk', postWaypoint('professor-pebble')),
  guide('hatch-a-friend', 'Hatch a companion', 'Use Hatch or walk to the Sunmeadow Egg. A hatch costs 18 Gold.', 'hatch', nursery),
  guide('bring-a-friend', 'Manage your team', 'Open Pets and choose Equip best or equip a companion from its card.', 'equip'),
  guide('first-fracture', 'Break a crystal', 'Walk into Sunstep Field. Equipped companions target nearby crystals when automatic targeting is on.', 'crystal-break', field),
  guide('magnet-gold', 'Collect the Gold', 'Move close to the Gold piles and let your magnet draw them in.', 'collect', field),
  guide('buy-an-upgrade', 'Train your team', 'Open Upgrades and buy a rank with the Mythical Stones earned by your team.', 'upgrade'),
  guide('open-collection', 'Browse your collection', 'Open Pets → Collection. Try filtering by rarity or habitat.', 'collection'),
  guide('assign-a-field', 'Assign a field', 'Open Farming to select an unlocked field. Your team can keep working while you explore.', 'assign', field),
  guide('charge-a-hatch', 'Turn the crank', 'Walk to the workshop and press E at the handle.', 'crank', crank),
  guide('first-gate', 'Prepare for Blossom', 'Find Blossom Gardens in the Dimension Atlas. Reach Level 2 to survey its observatory.', 'unlock', atlas),
  guide('try-fusion', 'Try a fusion', 'Gather three matching eligible companions. Open Pets → Fusion when you’re ready.', 'fusion')
]);

export const STORY_ACTIONS = Object.freeze(['story-talk', 'quest-accept', 'quest-pin', 'quest-claim']);
const emptyStory = () => ({ met: [], choices: {}, accepted: [], claimed: [], activeQuest: null });

export function restoreStory(value) {
  if (!value || typeof value !== 'object') return emptyStory();
  const met = STORY_CHARACTERS.filter(item => Array.isArray(value.met) && value.met.includes(item.id)).map(item => item.id);
  const choices = {};
  for (const character of STORY_CHARACTERS) {
    if (!met.includes(character.id)) continue;
    const chosen = value.choices?.[character.id];
    if (character.lines.some(item => item.choices?.some(choice => choice.id === chosen))) choices[character.id] = chosen;
  }
  const accepted = STORY_QUESTS.filter(item => Array.isArray(value.accepted) && value.accepted.includes(item.id)).map(item => item.id);
  const claimed = STORY_QUESTS.filter(item => accepted.includes(item.id) && Array.isArray(value.claimed) && value.claimed.includes(item.id))
    .map(item => item.id);
  const activeQuest = accepted.includes(value.activeQuest) && !claimed.includes(value.activeQuest) ? value.activeQuest : null;
  return { met, choices, accepted, claimed, activeQuest };
}

function milestoneValues(progress) {
  return {
    hatches: progress.stats?.eggsHatched || 0,
    breaks: progress.stats?.crystalsDestroyed || 0,
    'gold-earned': progress.stats?.goldEarned || 0,
    'blossom-open': Number(meetsBiomeProgression(progress, blossom.id)),
    'petal-survey': Number(Boolean(progress.surveyed?.includes(blossom.survey.id))),
    'crank-starts': progress.generator?.operations || 0,
    charge: Math.floor((progress.generator?.produced || 0) / 1000),
    rebirths: progress.rebirths || 0,
    assignments: (progress.assignedFarmAreas || []).length,
    species: (progress.discovered || []).length,
    fusions: progress.stats?.fusions || 0,
    surveys: (progress.surveyed || []).length,
    'charged-hatches': progress.generator?.hatches || 0
  };
}

export function questJournal(progress) {
  const story = progress.story || emptyStory();
  const values = milestoneValues(progress);
  return STORY_QUESTS.map(item => {
    const objectives = item.objectives.map(entry => ({
      ...entry, current: Math.min(entry.target, values[entry.id]), complete: values[entry.id] >= entry.target
    }));
    const available = story.met.includes(item.characterId) && (!item.prerequisite || story.claimed.includes(item.prerequisite));
    let status = 'locked';
    if (story.claimed.includes(item.id)) status = 'claimed';
    else if (story.accepted.includes(item.id)) status = objectives.every(entry => entry.complete) ? 'ready' : 'active';
    else if (available) status = 'offered';
    return { ...item, objectives, status };
  });
}

function storyError(progress, code, message) {
  return { progress, event: { type: 'error', code, message } };
}

function talk(progress, story, action, position) {
  const location = postsById.get(action.postId);
  if (!location || !Number.isFinite(position?.x) || !Number.isFinite(position?.z) ||
      (location.areaId && !canEnterBiome(progress, location.areaId)) ||
      Math.hypot(position.x - location.x, position.z - location.z) > location.radius) {
    return storyError(progress, 'talk-out-of-range', 'Move closer to the character to talk.');
  }
  const character = storyCharacterAt(location.id);
  const chosen = action.choice;
  const option = chosen === undefined ? null : character.lines.flatMap(item => item.choices || []).find(item => item.id === chosen);
  if (chosen !== undefined && !option) return storyError(progress, 'dialogue-choice-unknown', 'Choose one of the current dialogue options.');
  const id = character.id;
  const met = story.met.includes(id) ? story.met : [...story.met, id];
  const choices = option && story.choices[id] !== option.id ? { ...story.choices, [id]: option.id } : story.choices;
  const next = met !== story.met || choices !== story.choices ? { ...progress, story: { ...story, met, choices } } : progress;
  return { progress: next, event: { type: 'story-talked', characterId: id, postId: location.id, ...(option ? { choice: option.id } : {}) } };
}

export function applyStoryAction(progress, action, position) {
  if (!STORY_ACTIONS.includes(action?.type)) return storyError(progress, 'unknown-action', 'Choose a story action.');
  const story = progress.story || emptyStory();
  if (action.type === 'story-talk') return talk(progress, story, action, position);
  if (action.type === 'quest-pin' && action.questId === null) {
    const next = story.activeQuest ? { ...progress, story: { ...story, activeQuest: null } } : progress;
    return { progress: next, event: { type: 'quest-pinned', questId: null } };
  }

  const item = questsById.get(action.questId);
  if (!item) return storyError(progress, 'quest-unknown', 'Choose a quest from the journal.');
  const { id } = item;
  const status = questJournal(progress).find(entry => entry.id === id).status;
  if (action.type === 'quest-accept') {
    if (status !== 'offered') return storyError(progress, 'quest-unavailable', 'This quest is already recorded or still locked.');
    return { progress: { ...progress, story: { ...story, accepted: [...story.accepted, id], activeQuest: story.activeQuest || id } },
      event: { type: 'quest-accepted', questId: id } };
  }
  if (action.type === 'quest-pin') {
    if (!['active', 'ready'].includes(status)) return storyError(progress, 'quest-unavailable', 'Accept an available quest before pinning it.');
    return { progress: { ...progress, story: { ...story, activeQuest: id } }, event: { type: 'quest-pinned', questId: id } };
  }
  if (status !== 'ready') return storyError(progress, 'quest-incomplete', 'Complete and accept this quest before claiming its reward.');
  const wallet = {
    sunbeams: progress.wallet.sunbeams + item.reward.gold,
    crystals: progress.wallet.crystals + item.reward.crystals,
    ascension: progress.wallet.ascension + item.reward.ascension
  };
  if (Object.values(wallet).some(amount => amount > 1_000_000_000)) {
    return storyError(progress, 'quest-wallet-full', 'Make room in your wallet before claiming this reward.');
  }
  return { progress: { ...progress, wallet, story: {
    ...story, claimed: [...story.claimed, id], activeQuest: story.activeQuest === id ? null : story.activeQuest
  } }, event: { type: 'quest-claimed', questId: id, reward: item.reward } };
}
