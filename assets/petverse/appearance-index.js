const pageSize = 24;
const milestones = [1, 5, 25, 100];

export function appearanceCatalog(catalog, history, matches, timestamps = {}) {
  const discoveries = new Map();
  for (const key of history) {
    const divider = key.indexOf(':');
    const variant = key.slice(divider + 1);
    if (divider < 1 || !matches(variant)) continue;
    const id = key.slice(0, divider);
    const record = discoveries.get(id) || { variants: [], firstAt: null };
    const date = timestamps[key];
    record.variants.push(variant);
    if (Number.isFinite(date) && (!record.firstAt || date < record.firstAt)) record.firstAt = date;
    discoveries.set(id, record);
  }
  return catalog.map(species => ({ species, discovery: discoveries.get(species.id) }));
}

export function renderAppearanceIndex({ el, button, row, section, format, select, petPortrait }, {
  title, entries, ownedCount, owned, silhouetteVariant, state, onInspect, dateLabel
}) {
  const registered = entries.filter(entry => entry.discovery).length;
  const completion = entries.length ? registered / entries.length : 0;
  const area = section(title, `${format(registered)} of ${format(entries.length)} species · ${new Intl.NumberFormat('en', {
    style: 'percent', maximumFractionDigits: 2
  }).format(completion)} complete`);
  const progress = el('progress', 'pv-progress');
  progress.max = Math.max(entries.length, 1);
  progress.value = registered;
  progress.setAttribute('aria-label', title + ' completion');
  const goal = milestones.find(target => target > registered && target <= entries.length);
  area.append(progress, el('p', 'pv-summary', `${format(ownedCount)} currently in your inventory · ${goal ?
    'Next milestone: ' + format(goal) + ' species' : 'All collection milestones reached'}`));
  const search = el('input');
  search.type = 'search';
  search.placeholder = 'Search by species';
  search.value = state.query;
  search.dataset.focusKey = title + ' search';
  const label = el('label', 'pv-field');
  label.append(el('span', '', 'Search species'), search);
  const mode = select('Show', state.filter, [['all', 'All species'], ['known', 'Discovered'], ['unknown', 'Undiscovered']], value => {
    state.filter = value;
    state.page = 0;
    paint();
  });
  const results = el('p', 'pv-summary');
  results.setAttribute('role', 'status');
  const grid = el('div', 'pv-giant-grid pv-appearance-grid');
  const previous = button('Previous page', () => change(-1));
  const next = button('Next page', () => change(1));
  const page = el('span', 'pv-summary');
  const navigation = row(previous, page, next);
  navigation.setAttribute('aria-label', title + ' pages');
  area.append(row(label, mode), results, navigation, grid);
  search.addEventListener('input', () => {
    state.query = search.value;
    state.page = 0;
    paint();
  });

  function change(step) {
    state.page += step;
    paint();
    if (document.activeElement === previous && previous.disabled) next.focus();
    else if (document.activeElement === next && next.disabled) previous.focus();
  }

  function paint() {
    const query = state.query.trim().toLocaleLowerCase();
    const matches = entries.filter(({ species, discovery }) =>
      (state.filter === 'all' || (state.filter === 'known') === Boolean(discovery)) &&
      species.name.toLocaleLowerCase().includes(query));
    const pages = Math.ceil(matches.length / pageSize) || 1;
    state.page = Math.max(0, Math.min(pages - 1, state.page));
    const start = state.page * pageSize;
    const end = Math.min(matches.length, start + pageSize);
    results.textContent = matches.length ? `${format(start + 1)}–${format(end)} of ${format(matches.length)} species` : 'No matching species.';
    navigation.hidden = pages === 1;
    page.textContent = `Page ${state.page + 1} of ${pages}`;
    previous.disabled = state.page === 0;
    next.disabled = state.page === pages - 1;
    grid.replaceChildren(...matches.slice(start, end).map(({ species, discovery }) => {
      const pet = owned.get(species.id);
      const card = discovery ? button('', () => onInspect(species, discovery.variants, pet), {
        className: 'pv-giant-card', label: 'Inspect ' + species.name
      }) : el('article', 'pv-giant-card');
      card.dataset.registered = String(Boolean(discovery));
      const art = el('span', 'pv-giant-card-stage');
      art.append(petPortrait(species, pet?.variant || discovery?.variants[0] || silhouetteVariant, Boolean(discovery)));
      const description = el('span', 'pv-giant-card-copy');
      description.append(el('strong', '', species.name), el('small', '', discovery ?
        (discovery.firstAt ? 'Discovered · ' + dateLabel(discovery.firstAt) : 'Discovered') : 'Undiscovered'));
      card.append(art, description);
      return card;
    }));
  }

  paint();
  return area;
}
