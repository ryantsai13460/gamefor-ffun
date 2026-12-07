import { EXPEDITION_BIOMES, SPECIAL_BIOMES, TRAVEL_BIOMES } from './biomes.js?v=20261207-3';
import { CRYSTAL_CHRONICLE, CRYSTAL_DISTRICTS, ETERNAL_CRYSTAL_BIOME } from './realm16.js?v=20261203-2';
import { RESEARCH_DISTRICTS, RESEARCH_NPCS, RESEARCH_REALM } from './research-sites.js?v=20261203-5';
import { CRYSTAL_FAMILIES, CRYSTAL_SITES } from './farming.js?v=20261207-3';

const area = (id, name) => Object.freeze({ id, name });
const dimension = (id, name, names) => Object.freeze({
  id, name, areas: Object.freeze(names)
});

const destinationArea = region => area(region.id, region.label);
const resourceFamilies = new Map(CRYSTAL_FAMILIES.map(family => [family.id, family]));
const liveAreas = new Map(TRAVEL_BIOMES.map(region => [region.id, region]));
const meadowFields = new Set(['sunstep', 'fernwild', 'ember-verge']);

function regionDeposits(id) {
  const ids = new Set(CRYSTAL_SITES.filter(site => id === 'meadow' ? meadowFields.has(site.areaId) : site.areaId === id)
    .map(site => site.familyId));
  return Array.from(ids, value => resourceFamilies.get(value)).filter(Boolean).sort((a, b) => a.maxHealth - b.maxHealth);
}

export const dimensions = Object.freeze([
  dimension('overworld', 'The Overworld', [
    area('meadow', 'Sunstep Meadow'), area('blossom-gardens', 'Blossom Gardens'),
    area('emerald-jungle', 'Emerald Jungle'), area('amber-desert', 'Amber Desert'), area('frostveil-mountains', 'Frostveil Mountains')
  ]),
  dimension('expeditions', 'Biome Expeditions', EXPEDITION_BIOMES.map(destinationArea)),
  ...SPECIAL_BIOMES.map(region => dimension(region.id, region.label, [destinationArea(region)]))
]);

const width = 960;
const height = 560;
const territories = {
  meadow: { x: 480, y: 279, width: 133, height: 67, tilt: .2, color: '#b2bb7c', shadow: '#668560', light: '#c9cc91', ink: '#325846' },
  'blossom-gardens': { x: 484, y: 440, width: 151, height: 60, tilt: .08, color: '#bd9b8b', shadow: '#8b6e78', light: '#e2baac', ink: '#6d4e60' },
  'emerald-jungle': { x: 759, y: 276, width: 132, height: 85, tilt: .14, color: '#68a18a', shadow: '#33746a', light: '#8ebb8a', ink: '#15493e' },
  'amber-desert': { x: 480, y: 104, width: 149, height: 55, tilt: -.07, color: '#c5a269', shadow: '#a4784e', light: '#e6bf76', ink: '#734c31' },
  'frostveil-mountains': { x: 196, y: 276, width: 133, height: 81, tilt: -.12, color: '#95b4b7', shadow: '#699191', light: '#cce1d3', ink: '#375868' }
};

const realmColors = {
  'luminous-grove': ['#6c967a', '#446d62', '#d4dc9f', '#385746'],
  'cloudstep-village': ['#9b9dc2', '#676f9b', '#edd8b3', '#5b5e8d'],
  'giant-crystal-mine': ['#877f9a', '#5a5874', '#e0b7e0', '#545065'],
  'cybernetic-empire': ['#4f877d', '#35575d', '#9be1cf', '#25585d'],
  'chromatic-paradise': ['#9e91b5', '#716594', '#f2b9d4', '#645683'],
  'galaxy-universe': ['#7975a4', '#4a3a6c', '#bea8e6', '#41416d'],
  'elemental-kingdom': ['#93a57c', '#607753', '#d0d398', '#445e51'],
  'ancient-titan-sanctuary': ['#bb9966', '#8f6c4f', '#ebca91', '#694a44'],
  'chrome-kingdom': ['#9cb7c3', '#637f90', '#d7e7e9', '#526981'],
  'golden-empire': ['#c39c68', '#957043', '#f0cd94', '#805841'],
  'diamond-sanctuary': ['#91b8cc', '#607d9e', '#d5f5f7', '#3f6781'],
  'titanium-universe': ['#819eaa', '#596f7d', '#a9e2cf', '#415e68'],
  [ETERNAL_CRYSTAL_BIOME.id]: ['#709eac', '#537491', '#c5e5e6', '#3c5d7a'],
  [RESEARCH_REALM.id]: ['#8fabbc', '#617590', '#d6ebeb', '#4e6a86'],
  'winter-wonderland': ['#aebbd1', '#637ba0', '#e8f5ff', '#557192']
};

const expeditionTerritories = Object.fromEntries(EXPEDITION_BIOMES.map((region, index) => [region.id, {
  x: [750, 465, 205][index], y: [312, 202, 334][index], width: 113, height: 70, tilt: [-.11, .14, -.22][index],
  color: ['#67a49b', '#a0b9c7', '#af8a8f'][index], shadow: ['#497872', '#6894aa', '#785d74'][index],
  light: ['#a7d7bc', '#e3e8e0', '#e6b7a0'][index], ink: ['#315e5d', '#456e89', '#68445e'][index]
}]));

function territoryOf(id) {
  const [color, shadow, light, ink] = realmColors[id];
  return { x: 480, y: 311, width: 299, height: 171, tilt: -.1, color, shadow, light, ink };
}

function coastline(context, seed, radiusX, radiusY) {
  context.beginPath();
  for (let segment = 0; segment < 80; segment++) {
    const t = segment * Math.PI / 40;
    const rock = 1 + Math.sin(t * 5 + seed) * .075 + Math.cos(t * 7 - seed) * .044 + Math.sin(t * 3 + seed) * .075;
    const x = Math.cos(t) * radiusX * rock;
    const y = Math.sin(t) * radiusY * rock;
    if (segment === 0) context.moveTo(x, y);
    else context.lineTo(x, y);
  }
  context.closePath();
}

function mountain(context, x, y, size, terrain) {
  context.fillStyle = terrain.ink;
  context.beginPath();
  context.moveTo(x - size * .76, y);
  context.lineTo(x - size * .22, y - size);
  context.lineTo(x + size * .66, y);
  context.closePath();
  context.fill();
  context.fillStyle = terrain.light;
  context.beginPath();
  context.moveTo(x - size * .58, y - size * .33);
  context.lineTo(x - size * .22, y - size);
  context.lineTo(x + size * .1, y - size * .62);
  context.lineTo(x - size * .24, y - size * .66);
  context.lineTo(x - size * .45, y - size * .39);
  context.fill();
}

function foliage(context, x, y, size, color) {
  context.fillStyle = color;
  context.beginPath();
  context.ellipse(x, y, size * 1.25, size * .7, -.55, 0, Math.PI * 2);
  context.fill();
  context.beginPath();
  context.ellipse(x + size * .5, y + size * .33, size * .83, size * .68, .19, 0, Math.PI * 2);
  context.fill();
}

function decorate(context, id, terrain) {
  if (id === 'luminous-grove') {
    for (const [x, y, size] of [[-90, 1, 23], [-38, -31, 34], [28, 20, 23], [82, -11, 22], [-45, 58, 15], [91, 52, 17]]) {
      context.fillStyle = terrain.ink;
      context.fillRect(x - 2, y - size * .25, 4, size * .82);
      context.beginPath();
      context.ellipse(x, y - size * .24, size * .76, size * .39, 0, Math.PI, Math.PI * 2);
      context.fillStyle = '#b66e8a';
      context.fill();
      context.strokeStyle = terrain.ink;
      context.lineWidth = 1.45;
      context.stroke();
    }
    return;
  }
  if (id === 'cloudstep-village') {
    for (const [x, y, size] of [[-122, 31, 24], [-83, -22, 28], [23, -53, 41], [104, -9, 28], [135, 48, 23]]) {
      mountain(context, x, y, size, terrain);
      context.fillStyle = terrain.ink;
      context.fillRect(x - 1, y - size * .17, 3, size * .69);
      context.beginPath();
      context.moveTo(x, y - size * .14);
      context.quadraticCurveTo(x + size * .41, y - size * .41, x + size * .52, y + size * .22);
      context.lineTo(x, y + size * .28);
      context.fillStyle = terrain.light;
      context.fill();
    }
    return;
  }
  if (id === RESEARCH_REALM.id) {
    context.strokeStyle = terrain.ink;
    context.lineWidth = 2.5;
    context.beginPath();
    context.moveTo(0, 119);
    context.lineTo(0, -93);
    context.moveTo(-100, -34);
    context.quadraticCurveTo(-46, 46, 0, 4);
    context.quadraticCurveTo(59, 39, 112, -43);
    context.stroke();
    for (const [x, y, size] of [[-102, -35, 17], [0, -95, 26], [107, -42, 19]]) {
      context.fillStyle = terrain.light;
      context.strokeStyle = terrain.ink;
      context.beginPath();
      context.ellipse(x, y, size, size * .57, -.1, 0, Math.PI * 2);
      context.fill();
      context.stroke();
      mountain(context, x, y - 3, size * .66, terrain);
    }
    return;
  }
  if (id === ETERNAL_CRYSTAL_BIOME.id) {
    context.save();
    context.strokeStyle = terrain.light;
    context.lineWidth = 2.5;
    context.setLineDash([5, 6]);
    for (const districts of [[0, 1], [2, 3], [4, 5], [6]]) {
      context.beginPath();
      context.moveTo(0, 128);
      for (const index of districts) {
        const district = CRYSTAL_DISTRICTS[index];
        context.lineTo(district.x * 9.6, district.z * 5.2);
      }
      context.stroke();
    }
    context.setLineDash([]);
    for (const district of CRYSTAL_DISTRICTS) {
      const px = district.x * 9.6;
      const py = district.z * 5.2;
      context.fillStyle = district.accent;
      context.strokeStyle = terrain.ink;
      context.beginPath();
      context.moveTo(px, py - 7);
      context.lineTo(px + 6, py);
      context.lineTo(px, py + 7);
      context.lineTo(px - 6, py);
      context.closePath();
      context.fill();
      context.stroke();
    }
    context.restore();
    return;
  }
  if (realmColors[id]) {
    context.strokeStyle = terrain.ink;
    context.lineWidth = 2.2;
    // These routes are a schematic of the walked path. Both trails begin at the return gate.
    context.setLineDash([5, 7]);
    context.beginPath();
    context.moveTo(0, 134);
    context.bezierCurveTo(-39, 57, 56, -36, 92, -66);
    context.moveTo(0, 27);
    context.quadraticCurveTo(-88, -16, -39, -97);
    context.stroke();
    context.setLineDash([]);
    for (let index = 0; index < 23; index++) {
      const angle = index * 4.19;
      const x = Math.cos(angle) * (154 + index % 5 * 21);
      const y = Math.sin(angle) * (76 + index % 4 * 15);
      const size = 9 + index % 5 * 5;
      if (id === 'elemental-kingdom' || id === 'winter-wonderland') {
        foliage(context, x, y, size * .57, index % 2 ? terrain.ink : terrain.shadow);
      } else {
        mountain(context, x, y, size, terrain);
      }
    }
    return;
  }

  if (id === 'frostveil-mountains') {
    for (const [x, y, size] of [[-70, -10, 32], [-34, -20, 43], [9, -14, 35], [54, 0, 27], [-73, 21, 18], [69, 18, 15]]) {
      mountain(context, x, y, size, terrain);
    }
    return;
  }

  if (id === 'amber-desert') {
    for (const [x, y, radius] of [[-72, -5, 39], [-26, -12, 28], [37, -5, 38], [74, 14, 28], [9, 26, 36]]) {
      context.strokeStyle = terrain.ink;
      context.lineWidth = 1.4;
      context.beginPath();
      context.ellipse(x, y, radius, radius * .26, -.26, Math.PI, Math.PI * 1.8);
      context.stroke();
      context.strokeStyle = terrain.light;
      context.beginPath();
      context.ellipse(x + 1, y + 3, radius, radius * .25, -.26, Math.PI, Math.PI * 1.8);
      context.stroke();
    }
    return;
  }

  if (id === 'blossom-gardens') {
    context.lineWidth = 2;
    context.strokeStyle = terrain.light;
    for (const x of [-35, 0, 35]) {
      context.beginPath();
      context.ellipse(x, -5, 13, 35, .77, 0, Math.PI * 2);
      context.stroke();
    }
  }

  const grove = id === 'emerald-jungle';
  for (let index = 0; index < (grove ? 29 : 16); index++) {
    const t = index * 2.39996;
    const radius = 30 + index % 6 * 8;
    const x = Math.cos(t) * radius * 1.34;
    const y = Math.sin(t) * radius * .62;
    const size = grove ? 7 + index % 8 : 3 + index % 5;
    const color = id === 'blossom-gardens' && index % 3 ? '#f2cebb' : index % 3 === 0 ? terrain.ink : terrain.shadow;
    foliage(context, x, y, size, color);
  }
}

function paintMap(canvas, chart = territories) {
  const context = canvas.getContext('2d');
  if (!context) return;
  const density = Math.min(1.5, Math.max(1, globalThis.devicePixelRatio || 1));
  canvas.width = width * density;
  canvas.height = height * density;
  context.scale(density, density);

  const water = context.createLinearGradient(0, 0, width, height);
  water.addColorStop(0, '#294b42');
  water.addColorStop(.55, '#1a3c38');
  water.addColorStop(1, '#132f31');
  context.fillStyle = water;
  context.fillRect(0, 0, width, height);
  context.strokeStyle = '#b7d2b51b';
  context.lineWidth = 1;
  context.beginPath();
  for (let x = 0; x < width; x += 32) { context.moveTo(x, 0); context.lineTo(x, height); }
  for (let y = 0; y < height; y += 32) { context.moveTo(0, y); context.lineTo(width, y); }
  context.stroke();

  // Compass lines represent portal routes between the separated islands.
  context.strokeStyle = '#f8dfa57a';
  context.lineWidth = 1.7;
  context.setLineDash([4, 9]);
  for (const [id, terrain] of Object.entries(chart)) {
    if (id === 'meadow' || !chart.meadow) continue;
    context.beginPath();
    context.moveTo(chart.meadow.x, chart.meadow.y);
    context.quadraticCurveTo((terrain.x + chart.meadow.x) / 2 + 20, (terrain.y + chart.meadow.y) / 2 - 13, terrain.x, terrain.y);
    context.stroke();
  }
  context.setLineDash([]);

  for (const [index, [id, terrain]] of Object.entries(chart).entries()) {
    const { x, y, width: radiusX, height: radiusY, tilt } = terrain;
    context.save();
    context.translate(x, y);
    context.rotate(tilt);
    for (const distance of [15, 27, 40]) {
      coastline(context, index + .8, radiusX + distance, radiusY + distance * .7);
      context.strokeStyle = '#cce4b935';
      context.stroke();
    }
    coastline(context, index + .8, radiusX + 4, radiusY + 4);
    context.fillStyle = terrain.shadow;
    context.fill();
    coastline(context, index + .8, radiusX, radiusY);
    const land = context.createLinearGradient(-radiusX, -radiusY, radiusX, radiusY);
    land.addColorStop(0, terrain.light);
    land.addColorStop(1, terrain.color);
    context.fillStyle = land;
    context.fill();
    context.strokeStyle = '#f1e5bfbb';
    context.stroke();

    context.save();
    context.clip();
    for (let index = 0; index < 17; index++) {
      context.beginPath();
      const y = index * 7 - 53;
      context.moveTo(-radiusX * 1.25, y);
      context.bezierCurveTo(-radiusX * .52, y - 24, radiusX * .32, y + 18, radiusX * 1.24, y - 9);
      context.strokeStyle = index % 4 ? '#ffffe425' : '#ffffea50';
      context.stroke();
    }
    decorate(context, id, terrain);
    context.restore();
    context.restore();
  }
}

function badge(el, label, status) {
  const node = el('span', 'pv-atlas-badge', label);
  node.dataset.status = status;
  return node;
}

function collectionPanel(el, label, current, total) {
  const group = el('div', 'pv-atlas-progress');
  const line = el('div', 'pv-atlas-detail-line');
  line.append(el('span', '', label), el('strong', '', current + ' / ' + total));
  const meter = el('progress');
  meter.max = total;
  meter.value = current;
  meter.setAttribute('aria-label', label);
  group.append(line, meter);
  return group;
}

function renderRegion({ el, button }, model, region, data) {
  const detail = el('section', 'pv-atlas-details');
  detail.setAttribute('aria-labelledby', 'pv-atlas-region');
  const title = el('h3', '', region.name);
  title.id = 'pv-atlas-region';
  detail.append(title);
  if (!data) {
    detail.append(el('p', 'pv-atlas-copy', 'Destination information is temporarily unavailable.'));
    return detail;
  }

  detail.append(badge(el, data.current ? 'You are here' : data.unlocked ? 'Open to visitors' : data.requirement,
    data.current ? 'current' : data.unlocked ? 'open' : 'locked'), el('p', 'pv-atlas-copy', data.description));
  const deposits = regionDeposits(region.id);
  if (deposits.length) {
    const resources = el('div', 'pv-atlas-milestone');
    const lower = deposits[0].maxHealth;
    const upper = deposits.at(-1).maxHealth;
    const suggestedDps = Math.max(1, Math.ceil(lower / 30));
    const field = liveAreas.get(region.id);
    resources.append(el('h4', '', 'Mining'),
      el('strong', '', 'Suggested team damage · ' + model.format(suggestedDps) + ' / sec'),
      el('p', 'pv-atlas-copy', 'Estimated for the smallest unmodified deposit in 30 seconds.'),
      el('p', 'pv-atlas-copy', (lower === upper ? model.format(lower) : model.format(lower) + '–' + model.format(upper)) + ' base crystal health'),
      el('p', 'pv-atlas-copy', deposits.map(deposit => deposit.label).join(' · ')));
    if (field?.level > 1) resources.append(el('p', '', 'Mining progression · Level ' + field.level +
      (field.rebirths ? ' · ' + field.rebirths + (field.rebirths === 1 ? ' rebirth' : ' rebirths') : '')));
    detail.append(resources);
  }
  if (data.collection?.total > 0) {
    detail.append(collectionPanel(el, 'Species discovered', data.collection.discovered, data.collection.total));
    if (data.species.length) {
      const discoveries = el('details', 'pv-atlas-discoveries');
      const list = el('ul');
      for (const name of data.species) list.append(el('li', '', name));
      discoveries.append(el('summary', '', 'Discovered pets'), list);
      detail.append(discoveries);
    }
  }
  if (data.eggs.length) {
    const eggs = el('div', 'pv-atlas-eggs');
    eggs.append(el('h4', '', 'Egg stations'));
    const list = el('ul');
    for (const egg of data.eggs) {
      const entry = el('li');
      entry.append(el('span', '', egg.name), el('span', '', model.format(egg.cost) + ' Gold · Level ' + egg.level));
      list.append(entry);
    }
    eggs.append(list);
    detail.append(eggs);
  }

  if (data.achievement) {
    const achievement = data.achievement;
    const group = el('div', 'pv-atlas-milestone');
    group.append(el('h4', '', 'Regional achievement'), el('strong', '', achievement.name),
      el('p', 'pv-atlas-copy', achievement.description),
      collectionPanel(el, 'Achievement progress', Math.min(achievement.current, achievement.target), achievement.target));
    if (achievement.isClaimed) group.append(badge(el, 'Reward claimed', 'open'));
    if (achievement.isReady) group.append(button('Claim ' + model.format(achievement.reward) + ' Ascension',
      () => model.claim(achievement.id), { label: 'Claim ' + achievement.name, key: 'atlas-claim-' + achievement.id, primary: true }));
    detail.append(group);
  }

  if (data.survey) {
    const survey = el('div', 'pv-atlas-milestone');
    survey.append(el('h4', '', 'Landmark survey'), el('strong', '', data.survey.label),
      badge(el, data.survey.found ? 'Survey recorded' : 'Unsurveyed', data.survey.found ? 'open' : 'locked'));
    detail.append(survey);
  }

  if (region.id === ETERNAL_CRYSTAL_BIOME.id) {
    const districts = el('details', 'pv-atlas-discoveries');
    const places = el('ul');
    for (const district of CRYSTAL_DISTRICTS) {
      const entry = el('li', '');
      entry.append(el('strong', '', district.label), el('p', 'pv-atlas-copy', district.description));
      places.append(entry);
    }
    districts.append(el('summary', '', 'Explore all seven districts'), places);
    const chronicle = el('div', 'pv-atlas-milestone');
    const surveyed = new Set(model.surveyed);
    const next = CRYSTAL_CHRONICLE.find(chapter => !surveyed.has(chapter.id));
    chronicle.append(el('h4', '', 'Crystal Chronicle'),
      collectionPanel(el, 'Research records', CRYSTAL_CHRONICLE.filter(chapter => surveyed.has(chapter.id)).length, CRYSTAL_CHRONICLE.length),
      el('p', 'pv-atlas-copy', next ? 'Next stop · ' + next.label : 'The story of the seedstone is complete.'));
    if (surveyed.size) {
      const records = el('details', 'pv-atlas-discoveries');
      const stories = el('ul');
      for (const chapter of CRYSTAL_CHRONICLE.filter(chapter => surveyed.has(chapter.id))) {
        stories.append(el('li', '', chapter.story));
      }
      if (stories.childElementCount) {
        records.append(el('summary', '', 'Read recorded chapters'), stories);
        chronicle.append(records);
      }
    }
    detail.append(districts, chronicle);
  }
  if (region.id === 'meadow' || region.id === RESEARCH_REALM.id) {
    const destinations = el('details', 'pv-atlas-discoveries');
    const places = el('ul');
    const stations = RESEARCH_NPCS.filter(site => site.areaId === region.id);
    if (region.id === 'meadow') {
      for (const [key, district] of Object.entries(RESEARCH_DISTRICTS)) {
        const item = el('li');
        item.append(el('strong', '', district.label),
          el('p', 'pv-atlas-copy', stations.filter(station => station.district === key).map(station => station.label).join(' · ')),
          el('p', 'pv-atlas-copy', district.heading));
        places.append(item);
      }
    } else {
      const station = stations[0];
      places.append(el('li', '', station.label + ' · West of the central trail.'),
        el('li', '', 'Giant nursery · East of the central trail.'), el('li', '', 'Observatory · Follow the trail north.'));
    }
    destinations.append(el('summary', '', 'Find research and merchants'), places);
    detail.append(destinations);
  }

  if (!data.unlocked) detail.append(el('p', 'pv-atlas-lock', 'Unlocks at ' + data.requirement));
  detail.append(button('Travel to ' + region.name, () => model.travel(region.id), {
    key: 'atlas-travel-' + region.id, primary: true, disabled: !model.ready || data.current || !data.unlocked
  }));
  return detail;
}

export function renderDimensionAtlas({ el, button }, model) {
  const realm = dimensions.find(dimension => dimension.id === model.dimension) || dimensions[0];
  const picked = realm.areas.find(region => region.id === model.region) || realm.areas[0];
  const chart = realm.id === 'overworld' ? territories : realm.id === 'expeditions' ? expeditionTerritories :
    { [realm.id]: territoryOf(realm.id) };
  const atlas = el('article', 'pv-atlas');
  atlas.setAttribute('aria-labelledby', 'pv-atlas-title');

  const header = el('header', 'pv-atlas-header');
  const identity = el('div', 'pv-atlas-identity');
  const title = el('h2', '', 'Dimension Atlas');
  title.id = 'pv-atlas-title';
  identity.append(title, el('p', '', 'Current location · ' + model.location));
  if (model.error) {
    const message = el('p', 'pv-atlas-error', model.error);
    message.setAttribute('role', 'alert');
    identity.append(message);
  }
  const actions = el('div', 'pv-atlas-actions');
  actions.append(button(model.fullscreen ? 'Exit map fullscreen' : 'Fullscreen map', model.toggleFullscreen, { key: 'atlas-fullscreen' }),
    button('Close atlas', model.close, { key: 'atlas-close' }));
  header.append(identity, actions);
  atlas.append(header);

  const body = el('div', 'pv-atlas-body');
  const nav = el('nav', 'pv-atlas-dimensions');
  nav.setAttribute('aria-label', 'Dimensions');
  nav.append(el('h3', '', 'Dimensions'));
  const realms = el('div', 'pv-atlas-realm-list');
  for (const dimension of dimensions) {
    const active = dimension.id === realm.id;
    const status = dimension.areas.length > 1 ? dimension.areas.length + ' destinations' : 'Playable';
    const selectRealm = button(dimension.name, () => model.selectDimension(dimension.id), {
      label: dimension.name, key: 'atlas-realm-' + dimension.id, pressed: active
    });
    selectRealm.setAttribute('aria-description', status);
    const state = el('small', '', status);
    state.setAttribute('aria-hidden', 'true');
    selectRealm.append(state);
    realms.append(selectRealm);
  }
  nav.append(realms);
  body.append(nav);

  const center = el('section', 'pv-atlas-center');
  center.setAttribute('aria-label', realm.name + ' areas');
  const heading = el('div', 'pv-atlas-realm-heading');
  heading.append(el('h3', '', realm.name), badge(el, 'Playable', 'open'));
  center.append(heading);

  const locations = el('div', 'pv-atlas-map');
  const map = el('canvas', 'pv-atlas-cartography');
  map.setAttribute('aria-hidden', 'true');
  locations.append(map);
  paintMap(map, chart);
  for (const region of realm.areas) {
    const data = model.regions.get(region.id);
    const status = data?.current ? 'You are here' : data?.unlocked ? 'Open to visitors' : data?.requirement || 'Unavailable';
    const marker = button(region.name, () => model.selectRegion(region.id), {
      label: region.name, key: 'atlas-region-' + region.id, pressed: region.id === picked.id
    });
    marker.dataset.status = data?.current ? 'current' : data?.unlocked ? 'open' : data ? 'locked' : 'planned';
    marker.setAttribute('aria-description', status);
    const state = el('small', '', status);
    state.setAttribute('aria-hidden', 'true');
    marker.append(state);
    const territory = chart[region.id];
    marker.style.setProperty('--atlas-x', (territory.x / width * 100) + '%');
    marker.style.setProperty('--atlas-y', (territory.y / height * 100) + '%');
    locations.append(marker);
  }
  center.append(locations);
  const footer = el('div', 'pv-atlas-caption');
  const mapDescription = realm.id === 'overworld' ? 'Portal routes · schematic' : realm.id === 'expeditions' ? 'Expedition map · schematic' : 'Trails · schematic';
  footer.append(el('span', '', mapDescription),
    el('span', '', realm.areas.length + (realm.areas.length === 1 ? ' destination' : ' destinations')));
  mapCompass(el, locations);
  center.append(footer);
  body.append(center, renderRegion({ el, button }, model, picked, model.regions.get(picked.id)));
  atlas.append(body);
  return atlas;
}

function mapCompass(el, map) {
  const compass = el('span', 'pv-atlas-compass', 'N');
  compass.setAttribute('aria-hidden', 'true');
  map.append(compass);
}
