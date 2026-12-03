const entriesPerPage = 24;
const filters = [['all', 'All species'], ['registered', 'Registered Giants'], ['unregistered', 'Unregistered Giants'],
  ['exclusive', 'Aetherwatch exclusives']];

export function renderGiantIndex(ui, { catalog, registered, owned, state, onPreview }) {
  const { el, button, row, format, select, petPortrait } = ui;
  const index = el('section', 'pv-giant-index');
  const search = el('input');
  search.type = 'search';
  search.placeholder = 'Name, habitat, or rarity';
  search.setAttribute('aria-label', 'Search Giant Index');
  search.dataset.focusKey = 'giant-index-search';
  search.value = state.query;
  const searchField = el('label', 'pv-field');
  searchField.append(el('span', '', 'Search pets'), search);
  const grid = el('div', 'pv-giant-grid');
  const result = el('p', 'pv-summary pv-giant-index-count');
  result.setAttribute('role', 'status');
  const previous = button('Previous page', () => changePage(-1));
  const next = button('Next page', () => changePage(1));
  const page = el('span', 'pv-summary');
  const pagination = row(previous, page, next);
  pagination.setAttribute('role', 'group');
  pagination.setAttribute('aria-label', 'Giant Index pages');
  const filter = select('Giant Index filter', state.filter, filters, value => {
    state.filter = value;
    state.page = 0;
    paint();
  });
  index.append(row(searchField, filter), result, pagination, grid);
  search.addEventListener('input', () => {
    state.query = search.value;
    state.page = 0;
    paint();
  });

  function changePage(step) {
    state.page += step;
    paint();
    if (document.activeElement === previous && previous.disabled) next.focus();
    else if (document.activeElement === next && next.disabled) previous.focus();
  }

  function paint() {
    const terms = state.query.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const entries = catalog.filter(({ species, search }) => {
      const found = registered.has(species.id);
      const included = state.filter === 'registered' ? found : state.filter === 'unregistered' ? !found :
        state.filter === 'exclusive' ? species.giantExclusive : true;
      return included && terms.every(term => search.includes(term));
    });
    const pages = Math.max(1, Math.ceil(entries.length / entriesPerPage));
    state.page = Math.max(0, Math.min(state.page, pages - 1));
    const from = state.page * entriesPerPage;
    const until = Math.min(entries.length, from + entriesPerPage);
    result.textContent = entries.length ? `${format(from + 1)}–${format(until)} of ${format(entries.length)} species` : 'No species match these filters.';
    page.textContent = `Page ${state.page + 1} of ${pages}`;
    pagination.hidden = pages === 1;
    previous.disabled = state.page === 0;
    next.disabled = state.page === pages - 1;
    grid.replaceChildren(...entries.slice(from, until).map(({ species, rarity }) => {
      const found = registered.has(species.id);
      const pet = owned.get(species.id);
      const card = button('', () => onPreview(species), {
        className: 'pv-giant-card', key: 'giant-' + species.id, label: 'Preview Giant ' + species.name
      });
      card.dataset.registered = String(found);
      card.style.setProperty('--pv-giant-rarity', rarity.color);
      const stage = el('span', 'pv-giant-card-stage');
      stage.append(petPortrait(species, pet?.variant || 'giant'));
      const copy = el('span', 'pv-giant-card-copy');
      copy.append(el('strong', '', species.name), el('small', '', `${rarity.label} · ${found ? 'Registered' : 'Unregistered'}`));
      card.append(stage, copy);
      return card;
    }));
  }

  paint();
  return index;
}
