import { SEASONAL_EVENTS, seasonalEventAt } from './special-families.js?v=20261203-2';
import { WINTER_QUEST_SITES } from './winter-biome.js?v=20261202-7';

export const SEASON_ACTIONS = Object.freeze(['seasonAccept', 'seasonClaim', 'seasonVisit']);

export const WINTER_STORY = Object.freeze([
  Object.freeze({ siteId: 'winter-caretaker', objective: 'Meet the caretaker in Gingerbread Village.',
    dialogue: 'The Winter Crystal has gone dark. Please find the keeper at the Reindeer Sanctuary. They know how to relight it.' }),
  Object.freeze({ siteId: 'winter-keeper', objective: 'Ask the keeper at the Reindeer Sanctuary for help.',
    dialogue: 'The reindeer saved a spark from the celebration lanterns. Carry it to the Winter Crystal in the central plaza.' }),
  Object.freeze({ siteId: 'winter-crystal', objective: 'Restore the Winter Crystal in the central plaza.',
    dialogue: 'The spark takes hold. The Winter Crystal lights the valley again. Return to the caretaker with the news.' }),
  Object.freeze({ siteId: 'winter-caretaker', objective: 'Return to the caretaker in Gingerbread Village.',
    dialogue: 'The village can celebrate again! Take 120 Gold and 5 Crystals for helping us restore the winter lights.' })
]);

const winterDone = 'The Winter Crystal is restored. The village lanterns are ready for the celebration.';

function eventForMonth(month) {
  return Number.isInteger(month) && SEASONAL_EVENTS.find(event => event.month === month);
}

function count(value) {
  return Number.isSafeInteger(value) && value >= 0 ? value : 0;
}

export function restoreSeasons(saved) {
  const active = saved?.active;
  return {
    active: eventForMonth(active?.month) ? {
      month: active.month, crystals: count(active.crystals), eggs: count(active.eggs), startedAt: count(active.startedAt)
    } : null,
    winterStage: Math.min(WINTER_STORY.length, count(saved?.winterStage))
  };
}

export function seasonPlan(progress, month, now) {
  const current = Number.isFinite(now) ? seasonalEventAt(now) : null;
  const event = eventForMonth(month) || current;
  const active = progress.seasonal?.active;
  const started = Boolean(event && active?.month === event.month);
  const discovered = event ? event.speciesIds.filter(id => progress.discovered.includes(id)) : [];
  const ready = started && (count(progress.stats?.crystalsDestroyed) > active.crystals ||
    count(progress.stats?.eggsHatched) > active.eggs);
  return { current, event, active, started, ready, discovered,
    winterStage: progress.seasonal?.winterStage || 0 };
}

export function seasonKey(progress, now) {
  const plan = seasonPlan(progress, progress.seasonal?.active?.month, now);
  return [plan.current?.id || '', plan.active?.month || '', Number(plan.ready), plan.winterStage].join(':');
}

export function seasonRewardLock(species, plan, level) {
  const requiredLevel = species?.preferredVariant === 'giant' ? 7 : species?.preferredVariant === 'titanium' ? 5 : 0;
  return requiredLevel && (level < requiredLevel || plan.discovered.length < 3)
    ? `Requires Level ${requiredLevel} and 3 discoveries in this collection.` : '';
}

export function winterSiteAt(position) {
  if (!Number.isFinite(position?.x) || !Number.isFinite(position?.z)) return null;
  return Object.entries(WINTER_QUEST_SITES).find(([, site]) =>
    Math.hypot(position.x - site.x, position.z - site.z) <= site.radius)?.[0] || null;
}

function failure(progress, code, message) {
  return { progress, event: { type: 'error', code, message } };
}

function visitWinter(progress, action, position, addNumber) {
  if (winterSiteAt(position) !== action.siteId || !action.siteId) {
    return failure(progress, 'season-site-out-of-range', 'Approach the winter landmark before interacting.');
  }
  const seasonal = restoreSeasons(progress.seasonal);
  const step = WINTER_STORY[seasonal.winterStage];
  if (step?.siteId !== action.siteId) {
    const greeting = WINTER_QUEST_SITES[action.siteId]?.greeting;
    return { progress, event: { type: 'season-visited', siteId: action.siteId,
      stage: seasonal.winterStage, message: step ? (greeting || step.objective) : winterDone } };
  }
  seasonal.winterStage++;
  const next = { ...progress, seasonal };
  if (seasonal.winterStage === WINTER_STORY.length) {
    next.wallet = { ...progress.wallet, sunbeams: addNumber(progress.wallet.sunbeams, 120),
      crystals: addNumber(progress.wallet.crystals, 5) };
  }
  return { progress: next, event: { type: 'season-visited', siteId: action.siteId,
    stage: seasonal.winterStage, message: step.dialogue } };
}

export function applySeasonAction(progress, action, { now, position, receivePet, canReceivePet, rollVariant, random,
  addNumber, speciesById, level = 1 } = {}) {
  if (action.type === 'seasonVisit') return visitWinter(progress, action, position, addNumber);
  const event = eventForMonth(action.month);
  if (!event) return failure(progress, 'season-unknown', 'Choose a festival from the UTC calendar.');
  const seasonal = restoreSeasons(progress.seasonal);
  if (action.type === 'seasonAccept') {
    if (seasonal.active?.month === action.month) {
      return failure(progress, 'season-already-tracked', 'This festival quest is already tracked.');
    }
    if (seasonal.active) {
      return failure(progress, 'season-quest-in-progress', 'Complete the tracked festival quest before starting another.');
    }
    seasonal.active = { month: action.month, crystals: count(progress.stats?.crystalsDestroyed),
      eggs: count(progress.stats?.eggsHatched), startedAt: count(now) };
    return { progress: { ...progress, seasonal }, event: { type: 'season-accepted', month: action.month,
      message: 'Break one crystal or hatch one egg to earn a festival companion.' } };
  }
  const plan = seasonPlan(progress, action.month, now);
  if (!plan.ready) {
    return failure(progress, 'season-quest-incomplete', 'Finish the tracked quest before claiming its reward.');
  }
  if (!event.speciesIds.includes(action.speciesId)) {
    return failure(progress, 'season-invalid-companion', 'Choose a companion from the tracked festival.');
  }
  const lock = seasonRewardLock(speciesById?.get(action.speciesId), plan, level);
  if (lock) return failure(progress, 'season-companion-locked', lock);
  if (!canReceivePet(progress)) {
    return failure(progress, 'inventory-full', 'Free an inventory slot before claiming your festival companion.');
  }
  const next = structuredClone(progress);
  next.seasonal = { ...seasonal, active: null };
  const variant = rollVariant?.(progress, action.speciesId, random) || 'normal';
  const { pet } = receivePet(next, action.speciesId, variant, now);
  return { progress: next, event: { type: 'season-claimed', month: action.month, pet,
    message: 'Festival companion added to your collection.' } };
}
