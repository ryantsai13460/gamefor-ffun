import { SEASONAL_EVENTS } from './special-families.js?v=20261207-3';
import { seasonPlan, seasonRewardLock, WINTER_STORY } from './seasonal.js?v=20261207-3';

const shortMonth = new Intl.DateTimeFormat(undefined, { month: 'short', timeZone: 'UTC' });
const fullMonth = new Intl.DateTimeFormat(undefined, { month: 'long', timeZone: 'UTC' });
const dayAndMonth = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', timeZone: 'UTC' });
const monthNames = SEASONAL_EVENTS.map(event => {
  const date = Date.UTC(2024, event.month - 1, 1);
  return { short: shortMonth.format(date), full: fullMonth.format(date) };
});

function renderWinterStory({ el, button }, { stage, onTravel, canTravel }) {
  const story = el('article', 'pv-season-story');
  story.append(el('div', 'pv-season-kicker', `${stage} / ${WINTER_STORY.length} steps`),
    el('h3', '', 'The Winter Crystal'),
    el('p', '', WINTER_STORY[stage]?.objective || 'The Winter Crystal is lit and Gingerbread Village is ready to celebrate.'));
  if (onTravel) story.append(button('Visit Winter Wonderland', () => onTravel('winter-wonderland'),
    { disabled: !canTravel, key: 'winter-travel' }));
  return story;
}

export function renderSeasonMuseum({ el, button }, { progress, selectedMonth, now, online, speciesById,
  onMonth, onAction, onTravel, onInspect, canTravel = true, level = 1 }) {
  const plan = seasonPlan(progress, selectedMonth, now);
  const { current, event, active, started, ready, discovered, winterStage } = plan;
  const panel = el('section', 'pv-section pv-season-museum');
  panel.append(el('h2', '', 'Seasonal Festivals'));
  const times = current && `${dayAndMonth.format(current.startAt)} – ${dayAndMonth.format(current.endAt - 1)}, ${current.year} UTC`;
  const currentText = current ? `${current.label} · ${times}` : 'The current UTC festival is unavailable.';
  panel.append(el('p', 'pv-summary', currentText), el('p', 'pv-season-assurance', online ?
    'Private rooms follow server time. Each calendar collection stays available in the archive.' :
    'Solo festivals follow this device’s UTC date. Each calendar collection stays available in the archive.'));

  const currentTab = button('This month', () => onMonth(null),
    { disabled: !current, pressed: !selectedMonth, key: 'season-current' });
  const calendar = el('div', 'pv-season-calendar');
  calendar.setAttribute('role', 'group');
  calendar.setAttribute('aria-label', 'Festival calendar');
  calendar.append(currentTab);
  for (const [index, monthEvent] of SEASONAL_EVENTS.entries()) {
    const label = monthNames[index];
    const item = button(label.short, () => onMonth(monthEvent.month), {
      label: `${label.full} — ${monthEvent.label}`, pressed: selectedMonth === monthEvent.month,
      key: 'season-month-' + monthEvent.month
    });
    if (monthEvent.month === current?.month) item.dataset.current = '';
    calendar.append(item);
  }
  panel.append(calendar);
  if (!event) return panel;

  const hero = el('header', 'pv-season-hero');
  hero.style.setProperty('--season-color', event.color);
  const kicker = monthNames[event.month - 1].full;
  hero.append(el('p', 'pv-season-kicker', `${kicker} · ${current?.month === event.month ? 'Current festival' : 'Festival archive'}`),
    el('h3', '', event.label), el('p', '', event.description));
  const completion = el('div', 'pv-season-completion');
  const meter = el('progress', 'pv-progress');
  meter.max = event.speciesIds.length;
  meter.value = discovered.length;
  meter.setAttribute('aria-label', `${event.label} collection completion`);
  completion.append(el('strong', '', `${discovered.length} / ${event.speciesIds.length} discovered`), meter);
  hero.append(completion);
  panel.append(hero);

  if (event.month === 12) panel.append(renderWinterStory({ el, button }, { stage: winterStage, onTravel, canTravel }));

  const quest = el('article', 'pv-season-quest');
  quest.append(el('h3', '', 'Companion quest'));
  const detail = el('p', '', ready ? 'Reward ready. Choose a companion from this collection.' :
    started ? 'Break one crystal or hatch one egg after accepting this quest.' :
      'Start the quest, then break one crystal or hatch one egg to earn a companion of your choice.');
  detail.setAttribute('role', 'status');
  quest.append(detail);
  if (active && !started) {
    const tracked = SEASONAL_EVENTS.find(item => item.month === active.month);
    quest.append(button(`Return to ${tracked.label} quest`, () => onMonth(active.month), { key: 'season-track-other' }));
  } else if (!started) {
    quest.append(button('Start companion quest', () => onAction({ type: 'seasonAccept', month: event.month }),
      { primary: true, key: 'season-start' }));
  }
  panel.append(quest);

  const pets = el('ul', 'pv-season-roster');
  pets.setAttribute('aria-label', `${event.label} companions`);
  for (const id of event.speciesIds) {
    const species = speciesById.get(id);
    if (!species) continue;
    const known = discovered.includes(id);
    const lock = seasonRewardLock(species, plan, level);
    const item = el('li', 'pv-season-species');
    const text = el('div', 'pv-season-name');
    text.append(el('strong', '', species.name), el('small', '', known ? 'Limited Edition · Discovered' : 'Limited Edition · Undiscovered'));
    if (lock) text.append(el('small', '', lock));
    item.append(text);
    const controls = el('div', 'pv-season-buttons');
    if (known && onInspect) controls.append(button('Inspect', () => onInspect(id),
      { label: `Inspect ${species.name}`, key: `season-inspect-${id}` }));
    if (ready) controls.append(button('Claim', () => onAction({ type: 'seasonClaim', month: event.month, speciesId: id }),
      { disabled: Boolean(lock), primary: !known, label: `Claim ${species.name}`, key: `season-claim-${id}` }));
    if (controls.childElementCount) item.append(controls);
    pets.append(item);
  }
  panel.append(pets);
  return panel;
}
