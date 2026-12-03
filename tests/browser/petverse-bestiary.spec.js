import { expect, test } from '@playwright/test';
import { EXPEDITION_BIOMES, expeditionEggAt } from '../../assets/petverse/biomes.js';
import { applyAction, collectionMetrics, createProgress, EGGS, hatchOdds, PETS, VARIANTS } from '../../assets/petverse/model.js';
import { preferencesKey, soloKey } from '../../assets/petverse/preferences.js';

const route = '/#play/petverse-online?start=1&view=embedded';
const gameFrame = page => page.frameLocator('iframe[title="Petverse Online"]');
const surface = frame => frame.locator('.pv-world canvas');
const button = (scope, name) => scope.getByRole('button', { name, exact: true });
const menu = (frame, name) => button(frame.getByRole('navigation', { name: 'Petverse menus' }), name);
const eggCard = (frame, egg) => frame.locator(`[data-egg-id="${egg.id}"]`);
const collectionCards = frame => frame.locator('.pv-collection-card');
const coast = EXPEDITION_BIOMES.find(biome => biome.id === 'glasswater');

test.use({ launchOptions: {
  executablePath: process.env.ARCADE_CHROMIUM || undefined,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
} });

test.beforeEach(async ({ page }) => {
  await page.route('https://**/*', request => request.abort());
});

async function openPetverse(page, progress, { roll = .01, observePosition = false } = {}) {
  // Freeze only the draws, while paying and hatching through the actual game controls.
  progress.farming.enabled = false;
  await page.addInitScript(({ progress, roll, soloKey, preferencesKey }) => {
    if (!location.pathname.endsWith('/petverse/index.html')) return;
    Math.random = () => roll;
    if (!localStorage.getItem(soloKey)) localStorage.setItem(soloKey, JSON.stringify(progress));
    if (!localStorage.getItem(preferencesKey)) localStorage.setItem(preferencesKey, JSON.stringify({
      graphics: { quality: 'low', particles: 'off' }, audio: { enableAmbient: false, enableMusic: false }
    }));
  }, { progress, roll, soloKey, preferencesKey });
  if (observePosition) await page.route('**/petverse/world.js*', async request => {
    const response = await request.fetch();
    // Read the scene position while the browser moves the player with the keyboard.
    const source = (await response.text()).replace('export function mountWorld(', 'function mountObservedWorld(');
    await request.fulfill({ response, body: source + `
      export function mountWorld(...args) {
        const world = mountObservedWorld(...args);
        window.readPetverseStationPosition = () => world.getPosition();
        return world;
      }` });
  });
  await page.goto(route);
  const frame = gameFrame(page);
  await expect(surface(frame)).toBeVisible({ timeout: 24_000 });
  await expect(frame.locator('.pv-world-message')).toBeHidden({ timeout: 20_000 });
  await button(frame, 'Play Solo').click();
  return frame;
}

const readSave = frame => surface(frame).evaluate((_, key) => JSON.parse(localStorage.getItem(key)), soloKey);
const readPosition = frame => surface(frame).evaluate(() => window.readPetverseStationPosition());

function speciesRoll(progress, egg, speciesId) {
  const pool = hatchOdds(progress, egg.id).pool;
  const index = pool.findIndex(record => record.speciesId === speciesId);
  expect(index).toBeGreaterThanOrEqual(0);
  const total = pool.reduce((weight, record) => weight + record.weight, 0);
  const lower = pool.slice(0, index).reduce((weight, record) => weight + record.weight, 0);
  return (lower + pool[index].weight / 2) / total;
}

async function openCollection(frame) {
  await menu(frame, 'Pets').click();
  await button(frame, 'Collection').click();
  await expect(frame.getByRole('heading', { name: 'Pet journal', exact: true })).toBeVisible();
}

async function openBestiaryEggs(frame, habitat = 'sunstep') {
  await menu(frame, 'Hatch').click();
  await button(frame, 'Bestiary eggs').click();
  await frame.getByLabel('Egg habitat', { exact: true }).selectOption(habitat);
}

async function walkAxis(page, frame, key, axis, target) {
  const scene = page.frames().find(child => /\/petverse\/index\.html(?:\?|$)/.test(child.url()));
  const sign = Math.sign(target - (await readPosition(frame))[axis]);
  await surface(frame).focus();
  await page.keyboard.down(key);
  try {
    await scene.waitForFunction(({ axis, target, sign }) =>
      sign * (target - window.readPetverseStationPosition()[axis]) < .35,
    { axis, target, sign }, { timeout: 18_000 });
  } finally {
    await page.keyboard.up(key);
  }
}

test('the mobile bestiary browses the full catalog and can filter by rarity', async ({ page }) => {
  test.setTimeout(75_000);
  await page.setViewportSize({ width: 390, height: 844 });
  const frame = await openPetverse(page, createProgress());
  await openCollection(frame);
  const discovered = new Intl.NumberFormat('en', { maximumFractionDigits: 3, style: 'percent' }).format(1 / PETS.length);
  await expect(frame.getByText(`1 of ${PETS.length} species discovered · ${discovered}`, { exact: true })).toBeVisible();
  await expect(frame.getByText(`Showing 1–24 of ${PETS.length.toLocaleString('en')} species`, { exact: true })).toBeVisible();
  await expect(collectionCards(frame)).toHaveCount(24);
  const firstPage = await collectionCards(frame).getByRole('heading').allTextContents();
  await button(frame, 'Next page').click();
  await expect(frame.getByText(`Page 2 of ${Math.ceil(PETS.length / 24)}`, { exact: true })).toBeVisible();
  const secondPage = await collectionCards(frame).getByRole('heading').allTextContents();
  expect(secondPage).toHaveLength(24);
  expect(secondPage.some(name => firstPage.includes(name))).toBe(false);

  await frame.getByLabel('Rarity', { exact: true }).selectOption('primordial');
  const primordial = PETS.filter(pet => pet.rarity === 'primordial');
  await expect(collectionCards(frame)).toHaveCount(Math.min(24, primordial.length));
  await expect(frame.getByText(`Showing 1–${Math.min(24, primordial.length)} of ${primordial.length} species`, { exact: true })).toBeVisible();
  const [top] = primordial;
  await frame.getByRole('searchbox', { name: 'Search pets', exact: true }).fill(top.name);
  await expect(collectionCards(frame)).toHaveCount(1);
  await expect(collectionCards(frame).getByRole('heading', { name: top.name, exact: true })).toBeVisible();
  await expect(collectionCards(frame)).toHaveAttribute('data-discovered', 'false');
  const overflow = await surface(frame).evaluate(canvas => canvas.ownerDocument.documentElement.scrollWidth > window.innerWidth);
  expect(overflow).toBe(false);
});

test('seasonal and appearance galleries remember combined forms and manage owned companions', async ({ page }) => {
  test.setTimeout(85_000);
  await page.setViewportSize({ width: 440, height: 875 });
  const start = createProgress();
  const species = PETS.find(pet => pet.seasonMonth === 12);
  start.inventory.push({ id: 'pet-2', speciesId: species.id, variant: 'giant-titanium',
    obtainedAt: Date.UTC(2025, 11, 10), seasonOrigin: { year: 2025, month: 12 }, favorite: false, locked: false });
  start.nextPetId = 3;
  const frame = await openPetverse(page, start);
  await openCollection(frame);
  const gallery = frame.getByLabel('Collection gallery', { exact: true });
  const search = frame.getByRole('searchbox', { name: 'Search pets', exact: true });
  await gallery.selectOption('family:mechanical');
  await expect(frame.getByRole('progressbar', { name: 'Mechanical collection completion' })).toBeVisible();
  const silhouette = collectionCards(frame).first().locator('.pv-pet-silhouette');
  await silhouette.scrollIntoViewIfNeeded();
  await expect(silhouette).toHaveAttribute('data-model-preview', 'ready', { timeout: 15_000 });
  await gallery.selectOption('appearance:chrome');
  await expect(frame.getByRole('progressbar', { name: 'Chrome collection completion' })).toHaveAttribute('value', '0');
  await gallery.selectOption('appearance:giant');
  await expect(frame.getByRole('progressbar', { name: 'Giant collection completion' })).toHaveAttribute('value', '1');
  await search.fill(species.name);
  const card = collectionCards(frame).filter({ has: frame.getByRole('heading', { name: species.name, exact: true }) });
  await expect(card).toHaveAttribute('data-discovered', 'true');
  await expect(card.getByText('First obtained in December 2025')).toBeVisible();
  const favorite = button(card, 'Favorite Giant Titanium ' + species.name);
  const lock = button(card, 'Lock Giant Titanium ' + species.name);
  await favorite.click();
  await lock.click();
  await expect(favorite).toHaveAttribute('aria-pressed', 'true');
  await expect(lock).toHaveAttribute('aria-pressed', 'true');
  await frame.getByLabel('Ownership', { exact: true }).selectOption('locked');
  await expect(card).toBeVisible();
  await frame.getByLabel('Ownership', { exact: true }).selectOption('');
  await search.clear();
  await gallery.selectOption('seasonal');
  const calendar = frame.getByRole('navigation', { name: 'Seasonal collection calendar' });
  await expect(calendar.getByRole('button')).toHaveCount(13);
  await calendar.getByRole('button', { name: /^January/ }).click();
  await expect(frame.getByRole('heading', { name: species.name, exact: true })).toHaveCount(0);
  await calendar.getByRole('button', { name: /^December/ }).click();
  await expect(card).toBeVisible();
  await button(card, 'Inspect ' + species.name).click();
  const studio = frame.getByRole('dialog', { name: species.name });
  await expect(studio.locator('.pv-studio-stage canvas')).toBeVisible();
  await expect(studio.getByText('December 2025', { exact: true })).toBeVisible();
  await button(studio, 'Moonlight').click();
  await expect(studio.locator('.pv-studio-stage')).toHaveAttribute('data-lighting', 'moonlight');
  await button(studio, 'Crystal strike').click();
  await expect(button(studio, 'Crystal strike')).toHaveAttribute('aria-pressed', 'true');
});

test('a paid Clover hatch uses real odds and saves a discovered Primordial', async ({ page }) => {
  test.setTimeout(80_000);
  await page.setViewportSize({ width: 390, height: 844 });
  const start = createProgress();
  const egg = EGGS.find(egg => egg.id === 'clover-egg');
  const species = PETS.find(pet => pet.eggId === egg.id && pet.rarity === 'primordial');
  const roll = speciesRoll(start, egg, species.id);
  const expected = applyAction(start, { type: 'hatch', eggId: egg.id, mode: 'manual', count: 1 }, { now: 1, random: () => roll });
  expect(expected.event.type).toBe('hatch');
  expect(expected.event.pets[0].speciesId).toBe(species.id);
  const variant = VARIANTS.find(item => item.id === expected.event.pets[0].variant);
  const visibleName = variant.id === 'normal' ? species.name : variant.name + ' ' + species.name;
  const frame = await openPetverse(page, start, { roll });
  await openBestiaryEggs(frame);
  const card = eggCard(frame, egg);
  await expect(card.getByRole('heading', { name: 'Clover Egg', exact: true })).toBeVisible();
  const rarityOdds = card.locator('details').filter({ hasText: 'Rarity odds' });
  await rarityOdds.locator('summary').click();
  await expect(rarityOdds).toContainText('Primordial');
  await expect(rarityOdds.getByText('0.3%', { exact: true })).toBeVisible();
  await button(card, 'Hatch Clover Egg').click();
  await expect.poll(async () => (await readSave(frame)).stats.eggsHatched).toBe(start.stats.eggsHatched + 1);

  const saved = await readSave(frame);
  expect(saved.wallet.sunbeams).toBe(start.wallet.sunbeams - egg.cost);
  expect(saved.discovered).toContain(species.id);
  expect(saved.equipped).toContain(expected.event.pets[0].id);
  expect(saved.hatchHistory[0]).toMatchObject({ eggId: egg.id, spent: egg.cost, pets: expected.event.pets.map(({ id, speciesId, variant }) => ({ id, speciesId, variant })) });
  expect(collectionMetrics(saved).collectionScore).toBe(collectionMetrics(expected.progress).collectionScore);
  await expect(frame.getByRole('heading', { name: visibleName, exact: true }).first()).toBeVisible();
  await button(frame, 'Close menu').click();
  await expect(frame.locator('.pv-world [data-pet-variant]').filter({ hasText: species.name })).toHaveCount(1);

  await page.reload();
  await expect(surface(frame)).toBeVisible({ timeout: 24_000 });
  await openCollection(frame);
  await frame.getByLabel('Rarity', { exact: true }).selectOption('primordial');
  await frame.getByRole('searchbox', { name: 'Search pets', exact: true }).fill(species.name);
  await expect(collectionCards(frame)).toHaveCount(1);
  await expect(collectionCards(frame)).toHaveAttribute('data-discovered', 'true');
  expect(collectionMetrics(await readSave(frame)).collectionScore).toBe(collectionMetrics(saved).collectionScore);
});

test('a coastal bestiary hatch uses its unlocked physical station and gold cost', async ({ page }) => {
  test.setTimeout(100_000);
  const start = createProgress();
  start.xp = 72;
  start.wallet.sunbeams = 400;
  const egg = EGGS.find(egg => egg.bestiary && egg.habitatId === coast.id && egg.level === 3);
  expect(egg).toBeTruthy();
  const frame = await openPetverse(page, start, { observePosition: true });
  await openBestiaryEggs(frame, coast.id);
  await expect(eggCard(frame, egg)).toContainText('Hatch at the egg station in Glasswater Coast.');
  await expect(button(eggCard(frame, egg), 'Hatch ' + egg.name)).toHaveCount(0);

  await menu(frame, 'Explore').click();
  await button(frame, 'Travel to ' + coast.label).click();
  await expect.poll(async () => (await readPosition(frame)).x).toBeCloseTo(coast.arrival.x, 1);
  await button(frame, 'Reset camera').click();
  // The regional camera faces east, so forward crosses the boardwalk and left turns toward the station.
  await walkAxis(page, frame, 'KeyW', 'x', 42);
  await walkAxis(page, frame, 'KeyA', 'z', 7);
  await walkAxis(page, frame, 'KeyW', 'x', 43.5);
  expect(expeditionEggAt(await readPosition(frame), coast.id)).toBe(true);

  await openBestiaryEggs(frame, coast.id);
  await button(eggCard(frame, egg), 'Hatch ' + egg.name).click();
  await expect.poll(async () => (await readSave(frame)).stats.eggsHatched).toBe(1);
  const saved = await readSave(frame);
  expect(saved.wallet.sunbeams).toBe(start.wallet.sunbeams - egg.cost);
  expect(saved.hatchHistory[0]).toMatchObject({ eggId: egg.id, spent: egg.cost });
  const species = PETS.find(pet => pet.id === saved.hatchHistory[0].pets[0].speciesId);
  expect(species).toMatchObject({ habitatId: coast.id, eggId: egg.id });
});
