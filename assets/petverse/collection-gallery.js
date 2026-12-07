import { isChromaticMaterial } from './appearance-labels.js?v=20261207-1';

const month = new Intl.DateTimeFormat('en', { month: 'long', timeZone: 'UTC' });
const shortMonth = new Intl.DateTimeFormat('en', { month: 'short', timeZone: 'UTC' });
const yearMonth = new Intl.DateTimeFormat('en', { month: 'long', year: 'numeric', timeZone: 'UTC' });

const dateOfMonth = value => Date.UTC(2024, value - 1, 1);

export function formatSeasonOrigin(origin) {
  if (!Number.isInteger(origin?.year) || origin.year < 2000 || origin.year > 9999 ||
      !Number.isInteger(origin.month) || origin.month < 1 || origin.month > 12) return '';
  return yearMonth.format(Date.UTC(origin.year, origin.month - 1, 1));
}

export const collectionMonthLabel = value => month.format(dateOfMonth(value));

function includesAppearance(page, item) {
  if (page.id === 'giant') return item.size === 'giant';
  if (page.id === 'shiny') return item.shiny;
  return page.id === item.id || page.id === item.material;
}

export function collectionGalleries(variants, families) {
  const showcaseOrder = ['normal', 'shiny', 'metallic', 'chrome', 'gold', 'diamond', 'obsidian', 'titanium', 'chromatic', 'giant'];
  const byId = new Map(variants.map(variant => [variant.id, variant]));
  const ordered = [...showcaseOrder.map(id => byId.get(id)).filter(Boolean), ...variants.filter(variant => !showcaseOrder.includes(variant.id))];
  const appearance = variant => ({
    id: `appearance:${variant.id}`, label: variant.name, kind: 'appearance', appearance: variant.id, color: variant.color,
    appearances: [variant.id, ...variants.filter(item => item.id !== variant.id && includesAppearance(variant, item)).map(item => item.id)]
  });
  return [
    { label: '', galleries: [
      { id: 'overview', label: 'All species', kind: 'overview' },
      { id: 'seasonal', label: 'Seasonal museum', kind: 'seasonal', color: '#8da0c1' }
    ] },
    { label: 'Appearances', galleries: ordered.filter(variant => !isChromaticMaterial(variant.material)).map(appearance) },
    { label: 'Chromatic forms', galleries: ordered.filter(variant => isChromaticMaterial(variant.material)).map(appearance) },
    { label: 'Special families', galleries: families.filter(family => family.id !== 'seasonal').map(family => ({
      id: `family:${family.id}`, label: family.label, family: family.id, kind: 'family',
      description: family.description, color: family.accent || family.color
    })) }
  ];
}

export function inGallery(species, gallery, selectedMonth) {
  if (gallery.kind === 'family') return species.family === gallery.family;
  if (gallery.kind === 'seasonal') return Boolean(species.seasonMonth && (!selectedMonth || species.seasonMonth === selectedMonth));
  return true;
}

export function galleryDiscovery(species, gallery, discoveries, appearanceDiscoveries) {
  if (gallery.appearances) return gallery.appearances.some(id => appearanceDiscoveries.has(`${species.id}:${id}`));
  return discoveries.has(species.id);
}

export function galleryCount(species, gallery, selectedMonth, discoveries, appearanceDiscoveries) {
  let total = 0;
  let found = 0;
  for (const entry of species) {
    if (!inGallery(entry, gallery, selectedMonth)) continue;
    total++;
    if (galleryDiscovery(entry, gallery, discoveries, appearanceDiscoveries)) found++;
  }
  return { total, found };
}

export function renderGalleryHeader({ groups, gallery, events, selectedMonth, counts, onGallery, onMonth, el, button }) {
  const header = el('section', 'pv-collection-gallery');
  header.setAttribute('aria-label', 'Pet collection museum');
  header.dataset.galleryKind = gallery.kind;
  const event = gallery.kind === 'seasonal' && events.find(item => item.month === selectedMonth);
  if (event?.color || gallery.color) header.style.setProperty('--pv-gallery-accent', event?.color || gallery.color);
  const heading = el('div', 'pv-gallery-top');
  const title = el('div', 'pv-gallery-title');
  title.append(el('h3', '', event ? event.label : gallery.kind === 'overview' ? 'Collection galleries' : gallery.label));
  if (event?.description || gallery.description) title.append(el('p', 'pv-summary', event?.description || gallery.description));
  const selectLabel = el('label', 'pv-field pv-gallery-select');
  const select = el('select');
  select.dataset.focusKey = 'collection-gallery';
  select.setAttribute('aria-label', 'Collection gallery');
  for (const group of groups) {
    const container = group.label ? el('optgroup') : select;
    if (group.label) container.label = group.label;
    for (const item of group.galleries) container.append(new Option(item.label, item.id, false, gallery.id === item.id));
    if (container !== select) select.append(container);
  }
  select.addEventListener('change', () => onGallery(select.value));
  selectLabel.append(el('span', '', 'Collection gallery'), select);
  heading.append(title, selectLabel);
  header.append(heading);

  if (gallery.kind !== 'overview' && counts.total) {
    const status = el('div', 'pv-gallery-progress');
    const label = el('span', '', `${counts.found} of ${counts.total} discovered`);
    const bar = el('progress', 'pv-progress');
    bar.value = counts.found;
    bar.max = counts.total;
    bar.setAttribute('aria-label', `${event?.label || gallery.label} collection completion`);
    status.append(bar, label);
    header.append(status);
  }

  if (gallery.kind === 'seasonal') {
    const calendar = el('nav', 'pv-museum-calendar');
    calendar.setAttribute('aria-label', 'Seasonal collection calendar');
    calendar.append(button('All months', () => onMonth(0), { key: 'museum-month-all', pressed: !selectedMonth }));
    for (const item of events) {
      const date = dateOfMonth(item.month);
      const name = `${month.format(date)} · ${item.label}`;
      const monthButton = button(shortMonth.format(date), () => onMonth(item.month), {
        key: 'museum-month-' + item.month, pressed: item.month === selectedMonth, label: name
      });
      monthButton.title = name;
      calendar.append(monthButton);
    }
    header.append(calendar, el('p', 'pv-summary', 'Festival collections return each year. Discovered seasonal pets stay in the museum.'));
  }
  return header;
}
