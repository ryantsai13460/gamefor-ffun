import { PETS, EGGS, VARIANTS, UPGRADES, GENERATIONS, REBIRTH_ALTAR, BESTIARY_HABITATS, OVERWORLD_HABITATS, PET_RARITIES,
  PET_COMBAT_ROLES, achievementStatus, applyAction, awardCrystalBreak, bestiaryCollections, collectEligibleDrops,
  collectionMetrics, createProgress, expeditionCollections, fusionOptions, generationStatus, generatorEggs, giantAwakeningPlan, hatchOdds, hatchPlan, magnetStats,
  overworldCollections, petCombatStats, progression, rebirthPlan, researchDiscoveries, restoreProgress, teamSlotStatus } from './model.js?v=20261207-4';
import { createOnlineClient } from './online.js?v=20261207-4';
import { cameraFovDegrees, defaultPreferences, preferencesKey, rareGlowStrength, readPreferences, writeStorage } from './preferences.js?v=20261207-3';
import { bindingChoices, bindingConflict, controlBindings, keyLabel } from './control-bindings.js?v=20261203-2';
import { maxAdventureBackupBytes, maxSaveSlots, openSaveSlots } from './save-slots.js?v=20261207-4';
import { createSound, hatchRevealCue, isSpecialHatch } from './sound.js?v=20261207-3';
import { createPetPreviews } from './pet-preview.js?v=20261207-4';
import { collectionGalleries, collectionMonthLabel, formatSeasonOrigin, galleryCount, galleryDiscovery,
  inGallery, renderGalleryHeader } from './collection-gallery.js?v=20261207-1';
import { SEASONAL_EVENTS, SPECIAL_FAMILIES } from './special-families.js?v=20261207-3';
import { FARM_AREAS, FARM_PRIORITIES, canFarmArea, canSpawnExotic, createFarmingWorld, crystalRespawnOdds,
  farmSettings, farmingAreaAt } from './farming.js?v=20261207-4';
import { advanceGenerator, canOperateGenerator, GENERATOR_UPGRADES, generatorEggCost,
  generatorPlan, markGeneratorStart } from './generator.js?v=20261202-7';
import { biomeAt, canEnterBiome, expeditionDestination, expeditionEggAt, EXPEDITION_BIOMES, meetsBiomeProgression,
  MEADOW_ARRIVAL, OVERWORLD_BIOMES, REGION_SURVEYS, SPECIAL_BIOMES, TRAVEL_BIOMES } from './biomes.js?v=20261207-3';
import { dimensions, renderDimensionAtlas } from './dimension-atlas.js?v=20261207-4';
import { guideSteps, questJournal, STORY_ATLAS_WAYPOINT, STORY_CHARACTERS, STORY_POSTS } from './story.js?v=20261207-4';
import { createStoryDialogue, createStoryHud, renderQuestJournal } from './story-ui.js?v=20261202-6';
import { petForm } from './pet-forms.js?v=20261207-1';
import { researchBonus } from './family-research.js?v=20261202-7';
import { renderSeasonMuseum } from './seasonal-ui.js?v=20261207-3';
import { seasonKey } from './seasonal.js?v=20261207-3';
import { WINTER_QUEST_SITES } from './winter-biome.js?v=20261202-7';
import { GIANT_MINE_STATION, METALLIC_FORGE_SITE, SPECIAL_RESEARCH_SITES } from './special-biomes.js?v=20261207-3';
import { ARMORY_BLACKSMITH, ARMORY_COLLECTIONS, ARMORY_ITEMS, ARMORY_PRESET_SLOTS, armoryUpgradeLock, canWear,
  craftStatus, createArmory, equipmentBonuses, gearForPet, nearBlacksmith } from './armory.js?v=20261207-3';
import { advanceCrystalBuff, CRYSTAL_BUFFS, crystalBuffReady, crystalResearchLuck, crystalResearchPreview,
  restoreCrystalBuffs } from './crystal-research.js?v=20261207-3';
import { RARITY_SHOP_SITE, RESEARCH_NPCS, RESEARCH_REALM } from './research-sites.js?v=20261203-5';
import { fusionScholarReward, researchNpcView, restoreResearchHub } from './research-hub.js?v=20261207-4';
import { renderResearchDirectory, renderResearchNpc, renderVariantIndex } from './research-ui.js?v=20261207-4';
import { discoveryIndex, giantPulse, metalTrait, traitDescription, variantResearchLock, variantResearchPreview } from './variant-research.js?v=20261207-1';
import { GIANT_PETS } from './giant-pets.js?v=20261207-3';
import { renderGiantIndex } from './giant-index.js?v=20261203-4';
import { formatHatchChance, giantCrystalChance, HATCH_VARIANT_GROUPS } from './rarity-shop.js?v=20261207-4';
import { renderRarityShop, variantChanceLabel } from './rarity-shop-ui.js?v=20261207-4';
import { appearanceCatalog, renderAppearanceIndex } from './appearance-index.js?v=20261207-1';
import { chromaticIndex, isChromaticMaterial, materialResearch, metallicAndChromatic } from './appearance-labels.js?v=20261207-1';
import { metallicProfile } from './metallic-forge.js?v=20261207-4';
import { CHROMATIC_STONE_REGION, formatStoneCost, STONE_NAMES, stoneBalance, stoneCostForUpgrade } from './upgrade-stones.js?v=20261207-4';

const root = document.getElementById('petverse');
const scope = new AbortController();
const { signal } = scope;
const sound = createSound();
const petPreviews = createPetPreviews();
let petStudioDialog;
let wardrobeDialog;
let openingWardrobe = false;
let renderForgePanel;
let forgeLoad;
let forgeFailure = false;
let mineModule;
let mineLoad;
let mineFailure = false;
const forgeSelection = { view: 'collection', tierId: 'chrome', profileId: 'chrome', petId: '' };
let requestedGiantSpecies = '';
let landmarkDialog;
const speciesById = new Map(PETS.map(pet => [pet.id, pet]));
const researchNpcsById = new Map(RESEARCH_NPCS.map(npc => [npc.id, npc]));
const variantById = new Map(VARIANTS.map(variant => [variant.id, variant]));
const eggsById = new Map(EGGS.map(egg => [egg.id, egg]));
const wildlifeHabitats = BESTIARY_HABITATS.filter(habitat =>
  EGGS.some(egg => egg.wildlifeAtlas && egg.habitatId === habitat.id));
const upgradesById = new Map(UPGRADES.map(upgrade => [upgrade.id, upgrade]));
const biomesById = new Map(TRAVEL_BIOMES.map(biome => [biome.id, biome]));
const storyCharacters = new Map(STORY_CHARACTERS.map(character => [character.id, character]));
const storyPosts = new Map(STORY_POSTS.map(post => [post.id, post]));
const overworldIds = new Set(OVERWORLD_BIOMES.map(biome => biome.id));
const specialRealmIds = new Set(SPECIAL_BIOMES.map(biome => biome.id));
const landmarkIds = new Set(REGION_SURVEYS.map(site => site.id));
const allHabitats = [...new Map([...BESTIARY_HABITATS, ...OVERWORLD_HABITATS,
  ...TRAVEL_BIOMES.filter(biome => !BESTIARY_HABITATS.some(habitat => habitat.id === biome.id) &&
    !OVERWORLD_HABITATS.some(habitat => habitat.id === biome.id))].map(habitat => [habitat.id, habitat])).values()];
const petRarityById = new Map(PET_RARITIES.map(rarity => [rarity.id, rarity]));
const currencyNames = { sunbeams: 'Gold', crystals: 'Crystals', ascension: 'Ascension' };
const number = new Intl.NumberFormat('en');
const percent = new Intl.NumberFormat('en', { maximumFractionDigits: 3, style: 'percent' });
const saveDate = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });
const dockItems = [
  ['pets', 'Pets', 'Open inventory', () => openPets('Inventory')],
  ['collection', 'Collection', 'Open collection', () => openPets('Collection')],
  ['upgrades', 'Upgrades', 'Open upgrades', () => openScreen('Upgrades')],
  ['quests', 'Quests', 'Open quest journal', () => openJournal('Quests')],
  ['map', 'Map', 'Open Dimension Atlas', openAtlas],
  ['more', 'More', 'Open more menus', () => openScreen('More')]
];
const rankingMetrics = {
  collectionScore: 'Collection score', uniquePets: 'Unique species', shiny: 'Shiny discoveries', metallic: 'Metallic discoveries',
  chromaticSpecies: 'Chromatic species', giantCrystalsBroken: 'Giant Crystals mined', gold: 'Gold discoveries', diamond: 'Diamond discoveries', obsidian: 'Obsidian discoveries', titanium: 'Titanium discoveries',
  giant: 'Giant discoveries', chrome: 'Chrome discoveries', 'shiny-chrome': 'Shiny Chrome discoveries',
  'giant-titanium': 'Giant Titanium discoveries', 'shiny-giant': 'Shiny Giant discoveries',
  mythic: 'Mythic discoveries', eggsHatched: 'Eggs hatched', resourcesCollected: 'Resources collected', rebirths: 'Rebirths',
  generation: 'Highest generation', achievementPoints: 'Achievement points', goldEarned: 'Gold earned',
  crystalsDestroyed: 'Crystals destroyed', specialCrystalsDestroyed: 'Special crystals destroyed',
  biomesCompleted: 'Biome collections completed', expeditionBonus: 'Expedition bonus',
  bestiarySpecies: 'Bestiary species', bestiaryBonus: 'Bestiary bonus', bestiaryEggsCompleted: 'Bestiary egg sets completed'
};
const settingGroups = ['Controls', 'Graphics', 'General', 'Save Management', 'Guided Mode', 'Generation', 'Stop rules', 'Notifications', 'Audio', 'Inventory', 'Workshop', 'Accessibility'];
const stopLabels = {
  'new-discovery': 'New species discovered', 'new-variant': 'New variant discovered', 'inventory-full': 'Inventory full',
  'insufficient-sunbeams': 'More Gold needed', 'egg-out-of-range': 'Return to the regional egg station'
};
let armoryCollection = ARMORY_COLLECTIONS[0].id;
let smithWaypoint = false;
let researchWaypoint = null;
let selectedNpc = '';
let nextResearchRefresh = null;
let metalIndexTier = 'chrome';
const giantIndexState = { filter: 'all', query: '', page: 0 };
let inventoryTraitFilter = '';
const indexState = Object.fromEntries(['Chromatic Index', 'Shiny Index'].map(name => [name, { filter: 'all', query: '', page: 0 }]));
const toggleableScreens = new Set(['More', 'Help']);
let backToMore = false;

let prefs = readPreferences();
const saveSlots = openSaveSlots({
  getItem: key => localStorage.getItem(key),
  setItem: (key, value) => localStorage.setItem(key, value)
}, { initialGuide: prefs.guide });
const previousSave = saveSlots.getProgress();
let restartStage = saveSlots.getRestartStage();
prefs.guide = saveSlots.getGuide();
let solo = restoreProgress(previousSave) || createProgress();
let progress = solo;
const showWelcome = !previousSave && prefs.guide.mode === 'unselected';
let screen = showWelcome || (prefs.guide.mode === 'guided' && prefs.guide.step < guideSteps.length) ? null : 'Hatch';
let storyDialog;
let openingDialog;
let loadingOpening = false;
let labDialog;
let loadingLab = false;
let restartDialog;
let restartCommitted = false;
let hatchDialog;
let loadingHatchReveal = false;
const soloGuideActions = new Set();
let roomGuide;
let settingsGroup = 'Generation';
let petView = 'Inventory';
let query = '';
let filterVariant = '';
let filterGeneration = '';
let filterBiome = '';
let peers = [];
let self = null;
let room = null;
let soloReturnPosition;
let roomResources = {};
let roomMode = 'create';
let invitation = '';
let roomSize = '4';
let world;
let nearby;
let busy = false;
let activeAction;
let settingQueue = Promise.resolve();
let connecting = false;
let connectionEpoch = 0;
let endpoint = '';
let connectionError = '';
let canStartGuest = false;
let trade;
let tradeDraft;
let auto;
let autoView;
let autoTimer;
let collectTimer;
let feedbackTimer;
let lastReveal;
let storageAvailable = true;
let activeEgg = EGGS[0].id;
let eggView = 'classic';
let eggHabitat = BESTIARY_HABITATS[0].id;
let journalView = 'Milestones';
let rankMetric = 'collectionScore';
let rankFilter = '';
let rankRevision = 0;
let rankState;
let worldReady = false;
let pointerLockState = { active: false, available: false };
let fullscreenError = '';
let farming = null;
let soloFarm;
let farmingTimer;
let previousFarmTick;
let crystalBuffElapsed = 0;
let farmChoice = '';
let crankActive = false;
let crankPending = false;
let stopRequested = false;
let crankSoundAt = 0;
let generatorControls;
let farmingControls;
let income = [];
let upgradeView = 'All';
let researchView = 'Mechanical';
let selectedSeason = null;
let seasonalAccess = '';
let visibleBiome;
let hatchStationInRange;
let expeditionAccess;
let atlasAccess;
let atlasDimension = 'overworld';
let atlasRegion = 'meadow';
let atlasError = '';
let atlasOwnsFullscreen = false;
let portalAnimation;
let questLogAccess;
const expanded = new Set();

function el(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

function button(text, handler, options = {}) {
  const item = el('button', options.className || 'pv-button', text);
  item.type = 'button';
  item.disabled = Boolean(options.disabled);
  item.dataset.focusKey = options.key || text;
  if (options.primary) item.classList.add('pv-primary');
  if (options.pressed !== undefined) item.setAttribute('aria-pressed', String(options.pressed));
  if (options.label) item.setAttribute('aria-label', options.label);
  item.addEventListener('click', handler);
  return item;
}

function row(...children) {
  const area = el('div', 'pv-controls');
  area.append(...children);
  return area;
}

function section(title, description) {
  const area = el('section', 'pv-section');
  area.append(el('h2', '', title));
  if (description) area.append(el('p', 'pv-summary', description));
  return area;
}

function disclosure(key, summary, content) {
  const detail = el('details', 'pv-odds');
  detail.open = expanded.has(key);
  detail.append(el('summary', '', summary), content);
  detail.addEventListener('toggle', () => {
    if (detail.open) expanded.add(key);
    else expanded.delete(key);
  });
  return detail;
}

function format(value) { return number.format(value || 0); }

const header = el('header', 'pv-header');
const brand = el('div', 'pv-brand');
const badge = el('img', 'pv-mark pv-paw');
badge.src = './brand/paw.svg';
badge.alt = '';
badge.width = 34;
badge.height = 34;
const title = el('h1', 'pv-title');
title.setAttribute('aria-label', 'Petverse Online');
title.append(el('span', '', 'Petverse'), el('span', 'pv-wordmark-online', 'Online'));
const status = el('span', 'pv-status', 'Solo');
brand.append(badge, title, status);
const wallet = el('ul', 'pv-wallet');
wallet.setAttribute('aria-label', 'Petverse balances');
const balances = Object.fromEntries(Object.entries(currencyNames).map(([id, name]) => {
  const item = el('li', 'pv-wallet-item');
  const total = el('strong');
  item.dataset.currency = id;
  item.append(el('span', '', name), total);
  wallet.append(item);
  return [id, total];
}));
const level = el('span', 'pv-level');
const fullscreen = button('Fullscreen', toggleFullscreen, { className: 'pv-button pv-fullscreen' });
const headerActions = el('div', 'pv-header-actions');
headerActions.append(button('Atlas', openAtlas, { label: 'Open Dimension Atlas' }),
  button('Giants', () => openJournal('Giant Index'), { label: 'Open Giant Index' }),
  button('Ranks', () => openJournal('Leaderboards'), { label: 'Open Leaderboards' }), fullscreen);
header.append(brand, wallet, level, headerActions);

const modes = el('nav', 'pv-play-modes');
modes.setAttribute('aria-label', 'Play modes');
const soloChoice = button('Play Solo', () => {
  if (self || connecting) leaveOnline();
  else if (!previousSave && prefs.guide.mode === 'unselected') setGuideMode('free');
  closeMenu();
});
const createChoice = button('Create Private Server', () => chooseRoom('create'));
const joinChoice = button('Join With Code', () => chooseRoom('join'));
modes.append(soloChoice, createChoice, joinChoice);
const topHud = el('div', 'pv-top-hud');
const hudDetails = el('details', 'pv-hud-details');
const hudSummary = el('summary', '', 'Team & activity');
const hudActivity = el('div', 'pv-hud-activity');
const hudTeam = el('p');
const hudStones = el('p');
const hudBonus = el('p');
const hudQuest = el('p');
const hudEvent = el('p');
hudActivity.append(hudTeam, hudStones, hudBonus, hudQuest, hudEvent);
hudDetails.append(hudSummary, hudActivity);
header.append(hudDetails);
topHud.append(header, modes);

const layout = el('div', 'pv-layout');
const play = el('section', 'pv-play');
play.setAttribute('aria-label', 'Explore Sunstep Meadow');
const terrain = el('div', 'pv-world');
const portalTransition = el('div', 'pv-atlas-transition');
portalTransition.setAttribute('aria-hidden', 'true');
const worldLabel = el('p', 'pv-world-label', 'Sunstep Meadow');
const worldHelp = el('p', 'pv-world-help');
const worldNotice = el('p', 'pv-world-message', 'Loading the 3D meadow…');
worldNotice.setAttribute('role', 'status');
const touch = el('div', 'pv-touch');
touch.setAttribute('aria-label', 'Movement controls');
const controls = { left: '←', forward: '↑', back: '↓', right: '→', sprint: 'Run' };
for (const [direction, glyph] of Object.entries(controls)) {
  const control = button(glyph, () => {}, { className: direction === 'sprint' ? 'pv-button pv-touch-sprint' : 'pv-touch-direction',
    label: direction === 'sprint' ? 'Hold to sprint' : 'Move ' + direction, pressed: false });
  const set = active => {
    world?.setInput(direction, active);
    control.setAttribute('aria-pressed', String(active));
  };
  control.addEventListener('pointerdown', event => {
    if (!worldReady) return;
    event.preventDefault();
    control.setPointerCapture(event.pointerId);
    set(true);
  });
  for (const event of ['pointerup', 'pointercancel', 'lostpointercapture', 'blur']) {
    control.addEventListener(event, () => set(false));
  }
  control.addEventListener('keydown', event => {
    if (event.key === ' ' || event.key === 'Enter') { event.preventDefault(); set(true); }
  });
  control.addEventListener('keyup', event => {
    if (event.key === ' ' || event.key === 'Enter') { event.preventDefault(); set(false); }
  });
  touch.append(control);
}
const touchStick = el('div', 'pv-touch-stick');
touchStick.setAttribute('aria-hidden', 'true');
touchStick.append(el('span', 'pv-touch-knob'));
let stickPointer = null;
function updateStick(event) {
  const box = touchStick.getBoundingClientRect();
  const radius = box.width * .31;
  if (!radius) return;
  let x = event.clientX - box.left - box.width * .5;
  let y = event.clientY - box.top - box.height * .5;
  const magnitude = Math.hypot(x, y);
  if (magnitude > radius) { x *= radius / magnitude; y *= radius / magnitude; }
  const deadZone = radius * .30;
  for (const [direction, pressed] of Object.entries({ left: x < -deadZone, right: x > deadZone,
    forward: y < -deadZone, back: y > deadZone })) world?.setInput(direction, pressed);
  touchStick.style.setProperty('--pv-stick-x', x + 'px');
  touchStick.style.setProperty('--pv-stick-y', y + 'px');
}
function releaseStick() {
  if (stickPointer === null) return;
  const pointer = stickPointer;
  stickPointer = null;
  if (touchStick.hasPointerCapture(pointer)) touchStick.releasePointerCapture(pointer);
  for (const direction of ['left', 'right', 'forward', 'back']) world?.setInput(direction, false);
  touchStick.style.removeProperty('--pv-stick-x');
  touchStick.style.removeProperty('--pv-stick-y');
}
touchStick.addEventListener('pointerdown', event => {
  if (!worldReady || stickPointer !== null) return;
  event.preventDefault();
  stickPointer = event.pointerId;
  touchStick.setPointerCapture(stickPointer);
  updateStick(event);
});
touchStick.addEventListener('pointermove', event => {
  if (stickPointer === event.pointerId) updateStick(event);
});
for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) touchStick.addEventListener(name, event => {
  if (stickPointer === event.pointerId) releaseStick();
});
window.addEventListener('blur', releaseStick, { signal });
touch.append(touchStick);
touch.append(button('Jump', () => world?.jump(), { className: 'pv-button pv-jump' }),
  button('Shoulder', () => world?.switchShoulder(), { className: 'pv-button pv-touch-shoulder', label: 'Switch camera shoulder' }));
const interact = button('Interact', () => world?.interact(), { className: 'pv-button pv-primary pv-interact', disabled: true });
const talkNpc = button('Talk', () => world?.talk(), { className: 'pv-button pv-primary pv-npc-talk' });
talkNpc.hidden = true;
talkNpc.title = 'Press E to speak';
talkNpc.setAttribute('aria-keyshortcuts', 'E');
const talkKey = el('kbd', 'pv-talk-shortcut', 'E');
talkKey.setAttribute('aria-hidden', 'true');
const resetCamera = button('Reset camera', () => world?.resetCamera(), { className: 'pv-button pv-reset-camera' });
const lockStatus = el('span', 'pv-lock-message');
lockStatus.setAttribute('role', 'status');
lockStatus.hidden = true;
const shiftLock = button('Shift Lock', () => {
  if (screen) closeMenu();
  world?.toggleShiftLock();
}, { className: 'pv-button pv-shift-lock', pressed: false, disabled: true });
const crosshair = el('span', 'pv-crosshair');
crosshair.hidden = true;
crosshair.setAttribute('aria-hidden', 'true');
const farmHud = el('aside', 'pv-farming-hud');
const farmHudTitle = el('strong');
const farmHudMetrics = el('small');
farmHud.append(farmHudTitle, farmHudMetrics);
const crankHud = el('aside', 'pv-crank-hud');
const crankTitle = el('strong');
const crankMeter = el('progress', 'pv-progress');
crankMeter.setAttribute('aria-label', 'Generation Progress');
const crankDetails = el('small');
const stopCranking = button('Stop Cranking', () => void setCranking(false));
crankHud.append(crankTitle, crankMeter, crankDetails, stopCranking);
crankHud.hidden = true;
terrain.append(worldLabel, worldNotice, crosshair, touch, interact, talkNpc, farmHud, crankHud);
const storyHud = createStoryHud({ el, button }, { onMode: setGuideMode, onSkip: skipGuideStep,
  onQuests: () => openJournal('Quests'), onOpening: watchOpening, onStarterLab: openStarterLab, onResumeRestart: resumeRestart });
terrain.append(storyHud.root);
const fieldBar = el('div', 'pv-field-bar');
fieldBar.append(worldHelp, resetCamera, shiftLock, lockStatus);
const toast = el('aside', 'pv-toast');
toast.hidden = true;
toast.setAttribute('role', 'status');
play.append(terrain, portalTransition, fieldBar, toast);

const consolePanel = el('section', 'pv-console');
consolePanel.setAttribute('aria-label', 'Petverse game controls');
const nav = el('nav', 'pv-nav');
nav.setAttribute('aria-label', 'Petverse menus');
const navControls = dockItems.map(([id, label, hint, action]) => {
  const control = button('', () => {
    backToMore = false;
    if (activeDock() === id && (id !== 'more' || screen === 'More')) closeMenu();
    else action();
  }, { key: 'dock-' + id, pressed: activeDock() === id });
  control.dataset.dock = id;
  control.title = hint;
  control.append(icon(id), el('span', 'pv-dock-label', label));
  return control;
});
nav.append(...navControls);
const panel = el('div', 'pv-panel');
const banner = el('p', 'pv-banner');
banner.setAttribute('role', 'status');
banner.hidden = true;
play.append(banner);
const autoPanel = el('div', 'pv-auto-panel');
autoPanel.hidden = true;
consolePanel.append(nav, autoPanel, panel);
layout.append(play, consolePanel);
root.replaceChildren(topHud, layout);
const topHudSize = new ResizeObserver(() => {
  root.style.setProperty('--pv-head-clear', `${topHud.offsetTop + topHud.offsetHeight}px`);
});
topHudSize.observe(topHud);
signal.addEventListener('abort', () => topHudSize.disconnect(), { once: true });
const menuClose = button('', closeMenu, { label: 'Close menu', key: 'close-game-menu', className: 'pv-button pv-close-menu' });
menuClose.title = 'Close menu (Esc)';
menuClose.append(icon('close'));
const menuBack = button('', () => openScreen('More'), { label: 'Back to More', className: 'pv-button pv-menu-back' });
menuBack.title = 'Back to More';
menuBack.append(icon('back'));
consolePanel.append(menuBack, menuClose);

function icon(id) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('class', 'pv-dock-icon');
  svg.setAttribute('aria-hidden', 'true');
  const use = document.createElementNS(svg.namespaceURI, 'use');
  use.setAttribute('href', '#pv-icon-' + id);
  svg.append(use);
  return svg;
}

function activeDock() {
  if (screen === 'Pets') return petView === 'Collection' ? 'collection' : 'pets';
  if (screen === 'Upgrades') return 'upgrades';
  if (screen === 'Journal' && journalView === 'Quests') return 'quests';
  if (screen === 'Atlas') return 'map';
  return screen ? 'more' : '';
}

function openPets(view) {
  petView = view;
  if (view === 'Collection') noteGuideAction('collection');
  openScreen('Pets');
}

function renderMore() {
  const area = section('More');
  const actions = el('div', 'pv-more-grid');
  const append = (label, action) => actions.append(button(label, () => {
    backToMore = true;
    action();
  }));
  append('Hatch', () => openScreen('Hatch'));
  append('Farming', () => openScreen('Farming'));
  append('Giant Crystal Mine', () => openScreen('Giant Mine'));
  append('Metallic Forge', () => openForge('craft'));
  append('Wardrobe', () => void openWardrobe());
  append('Generator', () => openScreen('Generator'));
  append('Explore', () => openScreen('Explore'));
  append('Achievements', () => openJournal('Milestones'));
  append('Statistics', () => openJournal('Statistics'));
  append('Settings', () => openScreen('Settings'));
  append('Giant Index', () => openJournal('Giant Index'));
  append('Metallic Index', () => openForge('collection'));
  append(chromaticIndex, () => openJournal(chromaticIndex));
  append('Shiny Index', () => openJournal('Shiny Index'));
  append('Seasonal Museum', () => openJournal('Seasonal Museum'));
  append('Pet Armory', () => openScreen('Armory'));
  append('Online', () => openScreen('Online'));
  append('Help', () => openScreen('Help'));
  area.append(actions);
  panel.append(area);
}

async function openWardrobe(firstVisit = false) {
  if (openingWardrobe || wardrobeDialog?.open) return;
  openingWardrobe = true;
  const trigger = document.activeElement;
  world?.releaseShiftLock();
  releaseStick();
  try {
    const { showWardrobe } = await import('./wardrobe.js?v=20261207-4');
    if (signal.aborted || root.querySelector('dialog[open]')) return;
    wardrobeDialog = showWardrobe(root, {
      appearance: prefs.avatar, progress, firstVisit, reducedMotion: prefs.graphics.reducedMotion,
      onSave(appearance) {
        prefs.avatar = appearance;
        world?.setAppearance(appearance);
        if (!writeStorage(preferencesKey, prefs)) showFeedback('Your appearance is available for this visit. The browser could not save it.', { error: true });
      },
      onClose() {
        wardrobeDialog = undefined;
        if (firstVisit && !world && !signal.aborted) void startWorld();
        updateWorld();
        if (trigger?.isConnected && trigger !== document.body) trigger.focus({ preventScroll: true });
      }
    });
    updateWorld();
  } catch {
    showFeedback('The wardrobe could not load. You can reopen it from More.', { error: true });
  } finally { openingWardrobe = false; }
}

function openForge(view) {
  forgeSelection.view = view;
  openScreen('Metallic Forge');
}

function nearSite(site, position = world?.getPosition()) {
  return Boolean(position && Math.hypot(position.x - site.x, position.z - site.z) <= site.radius);
}

function renderForge() {
  if (renderForgePanel) {
    panel.append(renderForgePanel({ el, button, row, section, statLine, select, format, petPortrait }, {
      progress, position: world?.getPosition(), speciesById, areaById: biomesById, selection: forgeSelection, onRefresh: refreshPanel,
      nearForge: nearSite(METALLIC_FORGE_SITE), inChrome: visibleBiome === METALLIC_FORGE_SITE.areaId, canTravel: worldReady,
      onTravel: () => void routeToSite(METALLIC_FORGE_SITE),
      onVisitMine: id => void travelTo(id),
      onInspect: (species, variant, metallicId) => inspectPet(species, [variant], variant,
        null, null, { previewMetallicId: metallicId }),
      onCraft: (petId, profileId) => void act({ type: 'metallic-craft', petId, profileId, confirm: true }),
      onResearch: id => void act({ type: 'metallic-research', id })
    }));
    return;
  }
  panel.append(section('Metallic Forge', forgeFailure ? 'The forge could not load. Reopen the menu to try again.' : 'Opening the forge…'));
  if (forgeLoad || forgeFailure) return;
  forgeLoad = import('./metallic-forge-ui.js?v=20261207-4').then(module => {
    renderForgePanel = module.renderMetallicForge;
  }, () => { forgeFailure = true; }).finally(() => {
    forgeLoad = undefined;
    if (screen === 'Metallic Forge') refreshPanel();
    forgeFailure = false;
  });
}

function renderGiantMine() {
  const inMine = visibleBiome === GIANT_MINE_STATION.areaId;
  const nearStation = nearSite(GIANT_MINE_STATION);
  const area = section('Giant Crystal Mine', 'Bring a mining team to the excavation floor. Mine deposits to earn fragments and expand your equipment.');
  area.append(row(button(inMine ? 'Mark the mine controls' : 'Travel to Giant Crystal Mine',
    () => void routeToSite(GIANT_MINE_STATION), { disabled: !worldReady || nearStation }),
    button('Farming controls', () => openScreen('Farming'))));
  panel.append(area);
  if (!mineModule) {
    area.append(statLine(mineFailure ? 'The mining journal could not load. Try reopening it.' : 'Opening the mining journal…'));
    if (!mineLoad && !mineFailure) {
      mineLoad = import('./giant-mining.js?v=20261207-4').then(module => { mineModule = module; },
        () => { mineFailure = true; }).finally(() => {
        mineLoad = undefined;
        if (screen === 'Giant Mine') refreshPanel();
        mineFailure = false;
      });
    }
    return;
  }
  const mining = mineModule.giantMiningStatus(progress);
  area.append(upgradeStoneBalances());
  const assignment = farmSettings(progress);
  const deployed = assignment.enabled && assignment.area === GIANT_MINE_STATION.areaId;
  area.append(button(deployed ? 'Team assigned to the mine' : 'Assign team to the mine',
    () => void updateFarmSettings({ area: GIANT_MINE_STATION.areaId, policy: 'giant', enabled: true }),
    { disabled: deployed || !canFarmArea(progress, GIANT_MINE_STATION.areaId) }));
  if (!mining.available) area.append(statLine('Excavation unlocks at level 12 with two rebirths.'));
  if (!nearStation) area.append(statLine('Approach the mine controls to upgrade equipment or awaken a Giant.'));
  const facts = el('dl', 'pv-workshop-stats');
  metric(facts, 'Fragments', format(mining.fragments));
  metric(facts, 'Deposits broken', format(mining.breaks));
  metric(facts, 'Recorded strikes', format(mining.strikes));
  area.append(facts);
  if (mining.nextMilestone) {
    const { level, breaks, strikes, fragments } = mining.nextMilestone;
    area.append(statLine(`Milestone ${level} · ${format(mining.breaks)} / ${format(breaks)} deposits · ` +
      `${format(mining.strikes)} / ${format(strikes)} strikes · ${format(fragments)} bonus fragments`));
  }
  area.append(el('h3', '', 'Mining equipment'));
  for (const upgrade of mining.equipment) {
    const card = el('article', 'pv-card');
    card.append(el('h4', '', upgrade.name), statLine(`Rank ${upgrade.rank} / ${upgrade.maxRank}`), statLine(upgrade.effect));
    if (upgrade.cost) card.append(statLine(`${format(upgrade.cost.sunbeams)} Gold · ${format(upgrade.cost.crystals)} Crystals · ` +
      formatStoneCost(upgrade.stoneCost, format)));
    if (upgrade.requiresMilestone > mining.milestone) card.append(statLine(`Requires milestone ${upgrade.requiresMilestone}`));
    card.append(button('Upgrade ' + upgrade.name, () => void act({ type: 'upgrade-giant-mining', id: upgrade.id }),
      { disabled: !nearStation || !upgrade.eligible || progress.wallet.sunbeams < (upgrade.cost?.sunbeams ?? Infinity) ||
        progress.wallet.crystals < (upgrade.cost?.crystals ?? Infinity) || !upgrade.stoneAffordable }));
    area.append(card);
  }
  const awakeningPrice = `${format(mining.claimCost.fragments)} fragments · ${format(mining.claimCost.sunbeams)} Gold · ${format(mining.claimCost.crystals)} Crystals`;
  area.append(el('h3', '', 'Awaken from fragments'), statLine(awakeningPrice),
    el('p', 'pv-summary', 'Register a Titanium companion of the same species before using fragments to awaken its Giant.'));
  if (!mining.eligibleSpecies.length) area.append(statLine('No Titanium species eligible yet.'));
  else {
    if (!mining.eligibleSpecies.includes(requestedGiantSpecies)) requestedGiantSpecies = mining.eligibleSpecies[0];
    area.append(select('Giant species', requestedGiantSpecies, mining.eligibleSpecies.map(id =>
      [id, speciesById.get(id)?.name || id]), id => { requestedGiantSpecies = id; }),
      button('Awaken with fragments', () => confirmFragmentAwakening(requestedGiantSpecies, awakeningPrice),
        { disabled: !nearStation || !mining.available || mining.fragments < mining.claimCost.fragments || progress.wallet.sunbeams < mining.claimCost.sunbeams ||
          progress.wallet.crystals < mining.claimCost.crystals }));
  }
}

function confirmFragmentAwakening(speciesId, price) {
  const trigger = document.activeElement;
  const dialog = el('dialog', 'pv-dialog');
  const question = 'Awaken Giant ' + speciesById.get(speciesId)?.name + '?';
  dialog.setAttribute('aria-label', question);
  dialog.append(el('h2', '', question), statLine(price),
    row(button('Cancel', () => dialog.close()), button('Confirm awakening', () => {
      dialog.close();
      void act({ type: 'claim-giant-fragments', speciesId });
    }, { primary: true })));
  root.append(dialog);
  dialog.addEventListener('close', () => {
    dialog.remove();
    if (trigger?.isConnected) trigger.focus({ preventScroll: true });
  }, { once: true });
  dialog.showModal();
}

function renderHelp() {
  const area = section('Controls', 'Use WASD or the arrow keys to move. Drag to orbit and scroll to zoom.');
  area.append(statLine(`${keyLabel(prefs.controls.interactKey)} · Interact with eggs, resources, and characters`),
    statLine('Escape · Close the current menu'), statLine('On touch screens, use the left joystick to move and drag the world to turn the camera.'),
    button('Control settings', () => { settingsGroup = 'Controls'; openScreen('Settings'); }));
  panel.append(area);
}

function showFeedback(text, options = {}) {
  clearTimeout(feedbackTimer);
  banner.textContent = text || '';
  banner.hidden = !text;
  banner.dataset.error = String(Boolean(options.error));
  if (options.pet) {
    const species = speciesById.get(options.pet.speciesId);
    toast.replaceChildren(petPortrait(species, options.pet.variant, true, options.pet.metallicId), el('strong', '', text));
    toast.hidden = false;
    feedbackTimer = setTimeout(() => { toast.hidden = true; }, 4500);
  } else {
    toast.hidden = true;
  }
}

function currentField() {
  const position = world?.getPosition();
  return position && farmingAreaAt(position);
}

function farmingReadout() {
  const settings = farmSettings(progress);
  const area = FARM_AREAS.find(item => item.id === settings.area) || currentField();
  const owner = self?.id || 'solo';
  const working = farming?.pets?.filter(pet => pet.ownerId === owner && pet.targetId).length || 0;
  const windowMs = 20_000;
  income = income.filter(entry => Date.now() - entry.at <= windowMs);
  const earned = income.reduce((total, entry) => total + entry.gold, 0);
  return { area, assigned: Boolean(settings.area), working, goldPerSecond: (earned / (windowMs / 1000)).toFixed(1) };
}

function updateActivity() {
  const fields = farmingReadout();
  const generator = generatorPlan(progress);
  const fieldName = fields.area?.label || 'No nearby field';
  farmHudTitle.textContent = fields.assigned ? fieldName + ' · Assigned' : fieldName;
  const data = [];
  if (prefs.workshop.showPetActivity) data.push(fields.working + ' active');
  if (prefs.workshop.showIncome) data.push(fields.goldPerSecond + ' Gold/s');
  farmHudMetrics.textContent = data.join(' · ');
  farmHud.hidden = !prefs.graphics.showHudDetails || prefs.graphics.minimalHud;
  crankHud.hidden = !crankActive;
  if (nearby?.type === 'generator') setProximity(nearby);
  crankTitle.textContent = generator.machine;
  crankMeter.hidden = !prefs.workshop.showProgress;
  crankMeter.max = generator.capacity;
  crankMeter.value = generator.energy;
  crankDetails.textContent = [format(Math.floor(generator.energy / 1000)) + ' / ' + format(generator.capacity / 1000) + ' energy', ...data].join(' · ');
  stopCranking.disabled = crankPending;
  if (farmingControls) {
    const here = currentField();
    farmingControls.summary.textContent = (fields.assigned ? 'Assigned to ' : 'Following you · ') + fieldName;
    farmingControls.active.textContent = `${fields.working}/${progress.equipped.length}`;
    farmingControls.crystals.textContent = format(progress.stats.crystalsDestroyed);
    farmingControls.income.textContent = fields.goldPerSecond;
    farmingControls.assign.disabled = !here || !canFarmArea(progress, here.id);
    const buffs = progress.crystalBuffs;
    const activeBuff = CRYSTAL_BUFFS.find(buff => buff.id === buffs.active);
    farmingControls.buffStatus.textContent = activeBuff ? `${activeBuff.name} · ${format(Math.ceil(buffs.remainingMs / 1000))} s left` : 'No Crystal Buff active';
    for (const [id, state] of farmingControls.buffs) {
      const charges = crystalBuffReady(progress, id);
      state.charges.textContent = `${format(charges)} ${charges === 1 ? 'charge' : 'charges'} available`;
      state.activate.disabled = Boolean(activeBuff) || !charges;
    }
  }
  if (generatorControls) {
    const near = canOperateGenerator(world?.getPosition());
    generatorControls.meter.max = generator.capacity;
    generatorControls.meter.value = generator.energy;
    generatorControls.start.disabled = crankActive || crankPending || !near;
    generatorControls.status.textContent = crankActive ? 'Cranking' : near ? 'Ready to operate' : 'Approach the crank in the southwest workshop.';
    generatorControls.energy.textContent = format(Math.floor(generator.energy / 1000)) + ' / ' + format(generator.capacity / 1000);
    generatorControls.total.textContent = format(Math.floor(generator.produced / 1000));
    generatorControls.field.textContent = fieldName;
    generatorControls.active.textContent = String(fields.working);
    generatorControls.income.textContent = fields.goldPerSecond;
    const egg = eggsById.get(generator.eggId);
    generatorControls.claim.disabled = !near || !generator.ready || progress.wallet.sunbeams < generatorEggCost(egg);
  }
}

function updateHeader() {
  const stats = progression(progress);
  for (const [id, total] of Object.entries(balances)) total.textContent = format(progress.wallet[id]);
  const scores = collectionMetrics(progress);
  hudTeam.textContent = `${progress.equipped.length}/${stats.equipSlots} equipped · ${format(stats.teamDamageRate)} damage/s`;
  hudStones.textContent = Object.keys(STONE_NAMES).map(stone => formatStoneCost({ stone, amount: stoneBalance(progress, stone) }, format)).join(' · ');
  hudBonus.textContent = `${format(scores.collectionScore)} collection points · ${format(scores.rebirths)} rebirths`;
  const quest = trackedQuest();
  hudQuest.textContent = quest ? 'Tracked quest · ' + quest.title : 'No quest tracked';
  const event = SEASONAL_EVENTS[new Date(currentSeasonTime()).getUTCMonth()];
  hudEvent.textContent = event ? 'This month · ' + (event.name || event.label) : '';
  hudEvent.hidden = !event;
  level.textContent = 'Lv ' + stats.level + ' · Gen ' + scores.generation + ' · ' + scores.rebirths + ' rebirths · ' + format(scores.collectionScore) + ' points';
  status.textContent = connecting ? 'Connecting' : self ? 'Online · ' + (peers.length + 1) : 'Solo';
  status.dataset.state = self ? 'online' : 'solo';
  status.setAttribute('aria-label', self ? (peers.length + 1) + ' real players online' : status.textContent);
  soloChoice.setAttribute('aria-pressed', String(!self && !connecting && screen !== 'Online'));
  createChoice.setAttribute('aria-pressed', String(screen === 'Online' && roomMode === 'create'));
  joinChoice.setAttribute('aria-pressed', String(screen === 'Online' && roomMode === 'join'));
  updateActivity();
}

function updateWorld(farmingEvents) {
  root.dataset.reducedMotion = String(prefs.graphics.reducedMotion);
  root.dataset.hudDetails = String(prefs.graphics.showHudDetails);
  root.dataset.hudMinimal = String(prefs.graphics.minimalHud);
  root.style.setProperty('--pv-touch-scale', .85 + prefs.controls.touchSize * .45);
  if (prefs.graphics.minimalHud && hudDetails.open) hudDetails.open = false;
  root.dataset.farmingMovement = String(screen === 'Farming' && prefs.workshop.moveWhileFarming);
  root.style.setProperty('--pv-hud-scale', .8 + (prefs.graphics.hudSize ?? .5) * .4);
  const interactKey = keyLabel(prefs.controls.interactKey);
  worldHelp.textContent = `Drag to orbit · ${interactKey} to interact · ${keyLabel(prefs.controls.fullscreenKey)} for fullscreen`;
  talkKey.textContent = interactKey;
  talkNpc.title = 'Press ' + interactKey + ' to speak';
  talkNpc.setAttribute('aria-keyshortcuts', interactKey);
  updateLockControl();
  updateStoryHud();
  const visibleProgress = self ? { ...progress, nodeReadyAt: { ...progress.nodeReadyAt, ...roomResources } } : progress;
  const generator = generatorPlan(progress);
  const modalOpen = Boolean(restartStage || connecting || root.querySelector('dialog[open]'));
  world?.update({ progress: visibleProgress, peers, graphics: prefs.graphics, controls: prefs.controls,
    overlayOpen: Boolean(screen || modalOpen),
    farmingMovement: screen === 'Farming' && prefs.workshop.moveWhileFarming && !modalOpen,
    renderSuspended: Boolean(connecting || wardrobeDialog?.open || petStudioDialog?.open || openingDialog?.open || hatchDialog?.open || labDialog?.open ||
      screen === 'Metallic Forge' || screen === 'Journal' && journalView === 'Giant Index'),
    magnetPreview: screen === 'Upgrades', waypoint: activeWaypoint(),
    farming, farmingEvents, farmOwnerId: self?.id || 'solo', generator: { active: crankActive, ratio: generator.ratio,
      tier: generator.tier, rate: generator.speed, animate: prefs.workshop.crankAnimations } });
}

function refreshPanel({ resetScroll = false } = {}) {
  const focus = panel.contains(document.activeElement) ? document.activeElement.dataset.focusKey : null;
  const scroll = panel.scrollTop;
  const atlasScroll = screen === 'Atlas' ? [
    '.pv-atlas-body', '.pv-atlas-dimensions', '.pv-atlas-realm-list', '.pv-atlas-details'
  ].map(selector => {
    const element = panel.querySelector(selector);
    return [selector, element?.scrollLeft || 0, element?.scrollTop || 0];
  }) : [];
  root.dataset.menuOpen = String(Boolean(screen));
  root.dataset.screen = screen?.toLowerCase() || '';
  root.dataset.journalView = screen === 'Journal' ? journalView.toLowerCase() : '';
  play.inert = screen === 'Atlas' || screen === 'Journal' && journalView === 'Giant Index';
  panel.hidden = !screen;
  menuClose.hidden = !screen;
  menuBack.hidden = !screen || !backToMore || screen === 'More';
  for (const node of navControls) node.setAttribute('aria-pressed', String(node.dataset.dock === activeDock()));
  panel.replaceChildren();
  generatorControls = farmingControls = undefined;
  if (screen === 'More') renderMore();
  if (screen === 'Help') renderHelp();
  if (screen === 'Explore') renderExpedition();
  if (screen === 'Atlas') renderAtlas();
  if (screen === 'Hatch') renderHatch();
  if (screen === 'Pets') renderPets();
  if (screen === 'Farming') renderFarming();
  if (screen === 'Giant Mine') renderGiantMine();
  if (screen === 'Metallic Forge') renderForge();
  if (screen === 'Armory') renderArmory();
  if (screen === 'Research Hub') renderResearchHub();
  if (screen === 'Shiny Shop') renderShinyShop();
  if (screen === 'Generator') renderGenerator();
  if (screen === 'Upgrades') renderUpgrades();
  if (screen === 'Journal') renderJournal();
  if (screen === 'Settings') renderSettings();
  if (screen === 'Online') renderOnline();
  syncAutoPanel();
  updateActivity();
  updateStoryHud();
  panel.scrollTop = resetScroll ? 0 : scroll;
  for (const [selector, left, top] of atlasScroll) {
    if (!resetScroll) panel.querySelector(selector)?.scrollTo(left, top);
  }
  if (focus) [...panel.querySelectorAll('[data-focus-key]')].find(node => node.dataset.focusKey === focus)?.focus({ preventScroll: true });
}

function closeMenu() {
  openScreen(null);
  terrain.querySelector('canvas')?.focus({ preventScroll: true });
}

function openScreen(next) {
  const focusWasInPanel = panel.contains(document.activeElement);
  if (!next || next === 'More') backToMore = false;
  if (next && storyDialog?.open) storyDialog.close();
  if (next && petStudioDialog?.open) petStudioDialog.close();
  if (next && wardrobeDialog?.open) wardrobeDialog.close();
  if (screen === 'Atlas' && next !== 'Atlas' && atlasOwnsFullscreen) {
    atlasOwnsFullscreen = false;
    if (document.fullscreenElement === root) void document.exitFullscreen().catch(() => {});
  }
  if (screen !== next) releaseStick();
  screen = next;
  updateHeader();
  updateWorld();
  refreshPanel({ resetScroll: true });
  if (next && focusWasInPanel && !panel.contains(document.activeElement)) {
    const heading = panel.querySelector('h2');
    if (heading) {
      heading.tabIndex = -1;
      heading.focus({ preventScroll: true });
    }
  }
  if (next === 'Journal' && journalView === 'Leaderboards') void updateLeaderboard();
}

function updateLockControl(state = pointerLockState) {
  pointerLockState = state;
  shiftLock.disabled = !prefs.controls.shiftLockEnabled || !state.available || Boolean(state.pending);
  shiftLock.setAttribute('aria-pressed', String(Boolean(state.active)));
  root.dataset.shiftLocked = String(Boolean(state.active));
  crosshair.hidden = !state.active || !prefs.controls.crosshairEnabled;
  shiftLock.title = state.active ? 'Press Escape to release the pointer' :
    state.reason || 'Lock the pointer for mouse-look and strafing';
  lockStatus.textContent = state.active ? 'Esc to release' : state.reason || '';
  lockStatus.hidden = !lockStatus.textContent;
}

function guidePreferences() { return roomGuide?.preferences || prefs.guide; }

function activeGuideStep() {
  const guide = guidePreferences();
  return guide.mode === 'guided' ? guideSteps[guide.step] : null;
}

function trackedQuest() {
  const tracked = progress.story?.activeQuest;
  return tracked ? questJournal(progress).find(quest => quest.id === tracked && ['active', 'ready'].includes(quest.status)) : null;
}

function questAccessKey(quests = questJournal(progress)) {
  return quests.map(quest => quest.status + ':' + quest.objectives.map(objective => objective.current).join(',')).join('|');
}

function activeWaypoint() {
  if (screen || storyDialog?.open) return null;
  if (researchWaypoint) return researchWaypoint;
  if (smithWaypoint) return ARMORY_BLACKSMITH;
  if (!guidePreferences().waypoints) return null;
  const step = activeGuideStep();
  const quest = trackedQuest();
  const goal = quest?.objectives.find(objective => !objective.complete);
  const waypoint = step ? step.waypoint : goal?.waypoint || quest?.waypoint;
  if (!waypoint) return null;
  const here = visibleBiome || 'meadow';
  if ((waypoint.areaId || 'meadow') === here) return waypoint;
  const destination = biomesById.get(waypoint.areaId);
  return here === 'meadow' && destination ? { ...STORY_ATLAS_WAYPOINT, label: 'Atlas · ' + destination.label } : null;
}

function updateStoryHud() {
  const guide = guidePreferences();
  const onboarding = Boolean(restartStage);
  header.inert = modes.inert = consolePanel.inert = fieldBar.inert = touch.inert = onboarding;
  const hidden = Boolean(screen || storyDialog?.open || self && guide.mode === 'unselected');
  storyHud.update({
    showChoice: !previousSave && guide.mode === 'unselected',
    showStarterLab: canChooseStarter(),
    restartStage,
    step: activeGuideStep(), stepNumber: guide.step + 1, stepCount: guideSteps.length,
    quest: hidden || activeGuideStep() ? null : trackedQuest(), hide: hidden
  });
}

function saveGuide() {
  if (!roomGuide) {
    if (!saveSlots.saveGuide(prefs.guide)) showFeedback('The browser could not save this adventure’s guide settings.', { error: true });
    writeStorage(preferencesKey, prefs);
  }
  updateStoryHud();
  queueMicrotask(updateWorld);
}

function setGuideMode(mode, { reset = false } = {}) {
  const guide = guidePreferences();
  const guideActions = roomGuide?.actions || soloGuideActions;
  if (reset) {
    guideActions.clear();
    guide.step = 0;
  }
  guide.mode = mode;
  if (mode === 'guided' && meetsBiomeProgression(progress, 'blossom-gardens')) noteGuideAction('unlock');
  saveGuide();
  if (screen === 'Settings') refreshPanel();
  else if (!storyDialog?.open) terrain.querySelector('canvas')?.focus({ preventScroll: true });
}

function advanceGuide(skip = false) {
  const guide = guidePreferences();
  const guideActions = roomGuide?.actions || soloGuideActions;
  let step = activeGuideStep();
  if (!step || !skip && !guideActions.has(step.action)) return;
  do {
    guideActions.delete(step.action);
    guide.step += 1;
    step = activeGuideStep();
  } while (step && guideActions.has(step.action));
  saveGuide();
  if (!step) showFeedback('You finished the guide. The quest journal is available anytime.');
}

function skipGuideStep() { advanceGuide(true); }

function noteGuideAction(action) {
  if (!activeGuideStep()) return;
  const actions = roomGuide?.actions || soloGuideActions;
  actions.add(action);
  advanceGuide();
}

function openStoryDialogue(post) {
  if (storyDialog?.open) return;
  const character = storyCharacters.get(post.characterId);
  if (!character) return;
  if (screen) closeMenu();
  const contract = {
    questForId: id => questJournal(progress).find(quest => quest.id === id),
    canAccept: () => !activeAction,
    async onAnswer(choice) {
      const epoch = connectionEpoch;
      await activeAction;
      if (epoch !== connectionEpoch) return null;
      return act({ type: 'story-talk', postId: post.id, choice });
    },
    async onAccept(questId) {
      const epoch = connectionEpoch;
      await activeAction;
      if (epoch !== connectionEpoch) return null;
      return act({ type: 'quest-accept', questId });
    },
    onJournal: () => openJournal('Quests'),
    onClose() {
      storyDialog?.remove();
      storyDialog = undefined;
      updateStoryHud();
      updateWorld();
      if (!screen) terrain.querySelector('canvas')?.focus({ preventScroll: true });
    }
  };
  const conversation = createStoryDialogue({ el, button }, { ...character, lines: post.lines || character.lines }, contract);
  storyDialog = conversation.dialog;
  root.append(storyDialog);
  world?.releaseShiftLock();
  storyDialog.showModal();
  conversation.focus();
  updateStoryHud();
  updateWorld();
  void contract.onAnswer();
}

function compatibleOnlineProgress(next) {
  if (next.armory && next.crystalBuffs && next.favoriteFarmAreas && next.researchHub) return next;
  return { ...next, armory: next.armory ?? createArmory(), crystalBuffs: next.crystalBuffs ?? restoreCrystalBuffs(),
    favoriteFarmAreas: next.favoriteFarmAreas ?? [], researchHub: next.researchHub ?? restoreResearchHub() };
}

function commit(next, farmingEvents, { alreadySaved = false } = {}) {
  progress = self ? compatibleOnlineProgress(next) : next;
  if (!self) {
    solo = next;
    storageAvailable = alreadySaved || saveSlots.saveProgress(solo);
  }
  updateHeader();
  updateOpenStoneBalances();
  updateWorld(farmingEvents);
  if (activeGuideStep() && meetsBiomeProgression(progress, 'blossom-gardens')) noteGuideAction('unlock');
}

function toggleSetting(data) {
  const epoch = connectionEpoch;
  settingQueue = settingQueue.then(async () => {
    await activeAction;
    if (epoch === connectionEpoch) return act({ type: 'settings', settings: data });
  });
  return settingQueue;
}

function act(action, options) {
  if (activeAction || connecting || restartStage || restartDialog?.open || restartCommitted) return Promise.resolve(null);
  activeAction = executeAction(action, options).finally(() => { activeAction = undefined; });
  return activeAction;
}

async function executeAction(action, { quiet = false, automatic = false } = {}) {
  if (busy || connecting) return null;
  busy = true;
  const epoch = connectionEpoch;
  try {
    const result = self ? await online.command(action) : applyAction(progress, action, { position: world?.getPosition(), cranking: crankActive });
    if (epoch !== connectionEpoch) return null;
    commit(result.progress);
    if (result.event.type === 'error') {
      if (!quiet && !automatic) showFeedback(result.event.message, { error: true });
    } else {
      reportAction(result.event, action, { quiet, automatic });
      if (!storageAvailable && !self) showFeedback('Progress is available for this visit. This browser could not save it.', { error: true });
    }
    busy = false;
    if (action.type === 'collect') refreshRewardsPanel();
    else refreshPanel();
    return result.event;
  } catch (error) {
    if (!quiet) showFeedback(error.message || 'This action could not be completed.', { error: true });
    return { type: 'error', code: 'connection', message: error.message };
  } finally {
    busy = false;
  }
}

function describePet(pet) {
  const species = speciesById.get(pet.speciesId);
  const variant = variantById.get(pet.variant);
  const finish = pet.metallicId && metallicProfile(pet)?.name;
  if (finish && !pet.nickname) return [petForm(pet.variant).size === 'giant' ? 'Giant' : '', finish, species?.name].filter(Boolean).join(' ');
  return pet.nickname || [variant?.id !== 'normal' ? variant?.name : '', species?.name].filter(Boolean).join(' ');
}

async function revealHatch(result, { cue, animate = true } = {}) {
  const { event, charged, source } = result;
  const egg = eggsById.get(event.eggId);
  if ((!egg && !source) || loadingHatchReveal || hatchDialog?.open || openingDialog?.open || labDialog?.open || petStudioDialog?.open) {
    if (cue) sound.play(cue);
    return;
  }
  const epoch = connectionEpoch;
  const focusKey = document.activeElement?.dataset.focusKey;
  const discoveries = new Set(event.newSpecies);
  const firstForms = new Set(event.newVariants);
  const entries = event.pets.flatMap(pet => {
    const species = speciesById.get(pet.speciesId);
    if (!species) return [];
    return [{ pet, species, rarity: petRarityById.get(species.rarity)?.label || species.rarity,
      variant: pet.metallicId && metallicProfile(pet)?.name || variantById.get(pet.variant)?.name || pet.variant,
      discovered: discoveries.delete(species.id),
      appearanceDiscovered: firstForms.has(pet.id), previousPet: event.previousPet }];
  });
  if (!entries.length) {
    if (cue) sound.play(cue);
    return;
  }
  loadingHatchReveal = true;
  releaseStick();
  world?.releaseShiftLock();
  try {
    const { openHatchReveal } = await import('./hatch-reveal.js?v=20261207-4');
    if (signal.aborted || epoch !== connectionEpoch) return;
    if (openingDialog?.open || labDialog?.open || petStudioDialog?.open) {
      if (cue) sound.play(cue);
      return;
    }
    hatchDialog = openHatchReveal(root, { el, button, egg, entries, charged, source,
      effects: prefs.graphics.particles !== 'off' && !prefs.graphics.reducedEffects, graphics: prefs.graphics,
      reducedMotion: !animate || prefs.graphics.reducedMotion,
      onSound() { if (cue) sound.play(cue); },
      onClose() {
        hatchDialog = undefined;
        if (signal.aborted) return;
        updateWorld();
        const focus = focusKey && [...root.querySelectorAll('[data-focus-key]')].find(node =>
          node.dataset.focusKey === focusKey && !node.closest('[hidden]') && !node.disabled);
        (focus || terrain.querySelector('canvas'))?.focus({ preventScroll: true });
      } });
    window.frameElement?.scrollIntoView({ block: 'center', inline: 'nearest' });
    updateWorld();
  } catch {
    // The already committed hatch stays in Latest hatch and the inventory.
    if (cue) sound.play(cue);
  } finally { loadingHatchReveal = false; }
}

function reportAction(event, action, { quiet, automatic }) {
  const guideAction = {
    hatch: 'hatch', equip: 'equip', 'equip-best': 'equip', collect: 'collect', upgrade: 'upgrade',
    'expedition-travel': 'unlock', 'story-talked': 'talk', fuse: 'fusion'
  }[event.type];
  if (guideAction) noteGuideAction(guideAction);
  if (event.type === 'farm-settings' && event.farming.area) noteGuideAction('assign');
  if (event.type === 'hatch') {
    lastReveal = { event, charged: action.type === 'generatorClaim' || event.fromGenerator === true };
    const titan = event.pets.find(pet => petForm(pet.variant).material === 'titanium');
    const notified = event.pets.filter(pet => isSpecialHatch(pet.variant) && prefs.notifications[pet.variant]);
    const interesting = ['titanium', 'chromatic', 'shiny', 'giantReveal', 'rare' ]
      .map(cue => notified.find(pet => hatchRevealCue(pet.variant) === cue)).find(Boolean);
    const discovered = event.pets.find(pet => event.newSpecies.includes(pet.speciesId));
    const topDiscovery = prefs.notifications.newPet && event.pets.find(pet => event.newSpecies.includes(pet.speciesId) &&
      petRarityById.get(speciesById.get(pet.speciesId)?.rarity)?.points >= petRarityById.get('mythic').points);
    const spotlight = interesting || topDiscovery || (prefs.notifications.newPet && discovered ? { ...discovered, variant: 'normal' } : null);
    const rareForm = event.pets.some(pet => isSpecialHatch(pet.variant));
    const animate = prefs.reveal.animations && !prefs.graphics.reducedMotion &&
      (rareForm ? prefs.reveal.specialAnimations && (!titan || prefs.reveal.titaniumAnimation) : !prefs.reveal.skipCommon);
    const cue = interesting ? hatchRevealCue(interesting.variant) : topDiscovery ? 'rare' : 'hatch';
    const stoppedOnRare = event.stopReason && rareForm;
    const newRare = interesting && event.newVariants?.includes(interesting.id);
    if (animate && (!automatic || stoppedOnRare || newRare)) void revealHatch(lastReveal, { cue });
    else {
      if (animate) world?.showBurst({ kind: 'hatch', variant: titan?.variant || interesting?.variant || (topDiscovery ? 'mythic' : 'normal') });
      sound.play(cue);
    }
    if (spotlight) showFeedback('Discovered ' + describePet(spotlight) + ' · ' +
      petRarityById.get(speciesById.get(spotlight.speciesId).rarity).label, { pet: spotlight });
    else if (!automatic && !quiet) showFeedback('Hatched ' + event.pets.map(describePet).join(', ') + '.');
  } else if (event.type === 'gather') {
    world?.showBurst({ kind: 'gather', nodeId: action.nodeId });
  } else if (event.type === 'collect') {
    if (event.crystalId || event.areaId || event.remote) income.push({ at: Date.now(), gold: event.sunbeams });
    const showAmount = prefs.graphics.collectionNumbers && (!event.remote || prefs.workshop.showRemoteRewards);
    world?.showBurst({ kind: 'collect', nodeId: event.nodeId, amount: showAmount ? event.sunbeams : undefined, currency: 'gold' });
    sound.play('gold');
    if (!quiet) showFeedback('Collected ' + format(event.sunbeams) + ' Gold' +
      (event.crystals ? ' and ' + format(event.crystals) + (event.crystals === 1 ? ' Crystal.' : ' Crystals.') : '.'));
  } else if (event.type === 'fuse') {
    if (prefs.reveal.animations && !prefs.graphics.reducedMotion) world?.showBurst({ kind: 'hatch', variant: event.pet.variant });
    sound.play('fusion');
    showFeedback('Fused ' + describePet(event.pet) + (event.researchCrystals ? ` · +${event.researchCrystals} Crystal` : ''), { pet: event.pet });
  } else if (event.type === 'metallic-crafted') {
    showFeedback('Forged ' + describePet(event.pet), { pet: event.pet });
    if (prefs.reveal.animations && prefs.reveal.specialAnimations && !prefs.graphics.reducedMotion) {
      void revealHatch({ source: 'metallic-forge', event: { pets: [event.pet], previousPet: event.previousPet,
        newSpecies: [], newVariants: event.freshVariant ? [event.pet.id] : [] } }, { cue: 'fusion' });
    } else sound.play('fusion');
  } else if (event.type === 'giant-claimed') {
    reportGiantDiscovery(event);
  } else if (event.type === 'giant-awakened') {
    if (!prefs.graphics.reducedMotion) world?.showBurst({ kind: 'hatch', variant: event.pet.variant });
    sound.play('rare');
    showFeedback(speciesById.get(event.pet.speciesId).name + ' awakened as ' + variantById.get(event.pet.variant).name + '.', { pet: event.pet });
  } else if (event.type === 'expedition-travel') {
    arriveAtExpedition(event.areaId, event.position);
  } else if (event.type === 'landmark-surveyed') {
    sound.play('gather');
    showFeedback('Surveyed ' + event.name + ' · +' + format(event.crystals) + ' Crystals');
    if (event.story) {
      const dialog = el('dialog', 'pv-dialog');
      landmarkDialog = dialog;
      const close = button('Continue', () => dialog.close(), { primary: true });
      dialog.append(el('h2', '', event.name), el('p', 'pv-summary', event.story), close);
      dialog.addEventListener('close', () => {
        landmarkDialog = undefined;
        dialog.remove();
        updateWorld();
        terrain.querySelector('canvas')?.focus({ preventScroll: true });
      }, { once: true });
      root.append(dialog);
      dialog.showModal();
      updateWorld();
    }
  } else if (event.type === 'crystal-buff-activated') {
    showFeedback(event.name + ' activated.');
  } else if (event.type === 'pets-protected') {
    showFeedback(`${event.count} ${event.count === 1 ? 'pet protected' : 'pets protected'}.`);
  } else if (event.type.startsWith('armory-')) {
    showFeedback(event.message);
  } else if (event.type === 'upgrade') {
    sound.play('upgrade');
    showFeedback((UPGRADES.find(upgrade => upgrade.id === action.id)?.name || 'Upgrade') + ' purchased.');
  } else if (event.type === 'rebirth') {
    if (prefs.reveal.animations && !prefs.graphics.reducedMotion) world?.showBurst({ kind: 'hatch', variant: 'mythic' });
    sound.play('rare');
    showFeedback('Rebirth complete. Your permanent bonuses and generation have been updated.');
  } else if (event.type === 'claim') {
    sound.play('rare');
    showFeedback('Achievement reward claimed.');
  } else if (event.type === 'quest-claimed') {
    sound.play('rare');
    showFeedback('Quest reward claimed.');
  } else if (event.type === 'quest-accepted') {
    showFeedback('Quest added to your journal.');
  } else if (event.type === 'season-claimed') {
    sound.play('rare');
    showFeedback(event.message || 'Collected ' + describePet(event.pet), { pet: event.pet });
  } else if (event.type === 'season-visited' || event.type === 'season-accepted') {
    showFeedback(event.message);
  } else if (event.type.startsWith('research-hub-') && event.type !== 'research-hub-talked') {
    if (event.type !== 'research-hub-accepted') sound.play('upgrade');
    showFeedback(event.message || (event.type === 'research-hub-accepted' ? 'Quest accepted.' : 'Reward received.'));
  }
}

function petPortrait(species, variant = 'normal', showColors = true, metallicId) {
  const portrait = el('span', 'pv-pet-symbol');
  portrait.setAttribute('aria-hidden', 'true');
  portrait.dataset.shape = species?.shape || 'round';
  portrait.dataset.variant = variant;
  if (metallicId) portrait.dataset.metallic = metallicId;
  portrait.style.setProperty('--pv-pet-color', species?.color || '#b39268');
  portrait.style.setProperty('--pv-pet-accent', species?.accent || '#fff5d6');
  portrait.append(el('span', 'pv-pet-head'));
  if (species) petPreviews.attach(portrait, species, variant, metallicId);
  if (!showColors) portrait.classList.add('pv-pet-silhouette');
  return portrait;
}

function statLine(text) { return el('p', 'pv-stats', text); }

function changePreference(group, id, value) {
  if (group === 'guide') {
    guidePreferences()[id] = value;
    saveGuide();
    return;
  }
  prefs[group][id] = value;
  if (!writeStorage(preferencesKey, prefs)) showFeedback('Settings are active for this visit. This browser could not save them.', { error: true });
  sound.configure(prefs.audio);
  updateWorld();
  updateActivity();
}

function checkbox(label, value, change, hint) {
  const field = el('label', 'pv-setting');
  const copy = el('span', 'pv-setting-copy');
  copy.append(el('strong', '', label));
  if (hint) copy.append(el('small', '', hint));
  const input = el('input');
  input.type = 'checkbox';
  input.checked = value;
  input.dataset.focusKey = label;
  input.addEventListener('change', () => change(input.checked));
  field.append(copy, input);
  return field;
}

function select(label, value, choices, change) {
  const field = el('label', 'pv-field');
  const input = el('select');
  input.setAttribute('aria-label', label);
  input.dataset.focusKey = label;
  for (const [id, name] of choices) input.append(new Option(name, id, false, id === value));
  input.addEventListener('change', () => change(input.value));
  field.append(el('span', '', label), input);
  return field;
}

function slider(label, id, group = 'audio', formatValue = value => value + '%') {
  const field = el('label', 'pv-field pv-volume');
  const output = el('span', 'pv-volume-value');
  const input = el('input');
  input.type = 'range';
  input.min = 0;
  input.max = 100;
  input.step = 1;
  input.value = Math.round(prefs[group][id] * 100);
  input.setAttribute('aria-label', label);
  function showValue() {
    const value = formatValue(Number(input.value));
    output.textContent = value;
    input.setAttribute('aria-valuetext', value);
  }
  showValue();
  input.addEventListener('input', () => {
    showValue();
    changePreference(group, id, Number(input.value) / 100);
  });
  field.append(el('span', '', label), output, input);
  return field;
}

function oddsList(records, name, odds) {
  const list = el('dl', 'pv-odds-list');
  const total = records.reduce((sum, record) => sum + record.weight, 0);
  for (const record of records) {
    list.append(el('dt', '', name(record)), el('dd', '', percent.format(record.weight / total) + (odds?.(record) || '')));
  }
  return list;
}

function variantOddsList(records) {
  const list = el('dl', 'pv-odds-list');
  const total = records.reduce((sum, record) => sum + record.weight, 0);
  for (const record of records) {
    const group = isChromaticMaterial(record.material) ? ' · Chromatic' : '';
    list.append(el('dt', '', record.name + group),
      el('dd', '', `${formatHatchChance(record.weight, total)} · ×${record.damageMultiplier} damage`));
  }
  return list;
}

function unlockRequirement(biome) {
  if (biome.seasonMonth) return 'Access through the Seasonal Museum';
  return 'Level ' + biome.level + (biome.rebirths ? ' · ' + biome.rebirths + (biome.rebirths === 1 ? ' rebirth' : ' rebirths') : '');
}

function expeditionAccessKey() {
  return [worldReady, ...EXPEDITION_BIOMES.map(biome => canEnterBiome(progress, biome.id))].join('/');
}

function atlasAccessKey() {
  return [worldReady, visibleBiome, progress.discovered.length, progress.achievements.length, progress.surveyed?.length,
    ...TRAVEL_BIOMES.map(biome => canEnterBiome(progress, biome.id))].join('/');
}

function openAtlas() {
  const current = biomeAt(world?.getPosition())?.id;
  atlasDimension = dimensions.find(item => item.areas.some(area => area.id === current))?.id || 'overworld';
  atlasRegion = dimensions.find(item => item.id === atlasDimension)?.areas.find(area => area.id === current)?.id || 'meadow';
  atlasError = '';
  openScreen('Atlas');
  panel.querySelector('[data-focus-key="atlas-close"]')?.focus({ preventScroll: true });
}

async function toggleAtlasFullscreen() {
  try {
    if (document.fullscreenElement === root) {
      await document.exitFullscreen();
      atlasOwnsFullscreen = false;
    } else {
      await root.requestFullscreen();
      atlasOwnsFullscreen = true;
    }
    atlasError = '';
  } catch {
    atlasError = 'Browser fullscreen is unavailable. The atlas still fills the game.';
  }
  if (screen === 'Atlas') refreshPanel();
}

function renderAtlas() {
  atlasAccess = atlasAccessKey();
  const current = biomeAt(world?.getPosition())?.id || 'meadow';
  const collections = new Map(overworldCollections(progress).map(collection => [collection.id, collection]));
  const achievements = new Map(achievementStatus(progress).map(achievement => [achievement.id, achievement]));
  const meadowEggs = [eggsById.get('sunmeadow'), eggsById.get('moonbloom')];
  const meadowSpecies = new Set(meadowEggs.flatMap(egg => egg.pool.map(pet => pet.speciesId)));
  const discovered = new Set(progress.discovered);
  const localSpecies = species => [...species].filter(id => discovered.has(id)).map(id => speciesById.get(id).name);
  const meadowDiscovered = localSpecies(meadowSpecies);
  const regions = new Map([['meadow', {
    current: current === 'meadow', unlocked: true,
    description: 'Sunstep is home to the portal hub, the crank workshop, and the first crystal fields.',
    collection: { discovered: meadowDiscovered.length, total: meadowSpecies.size },
    eggs: meadowEggs, species: meadowDiscovered, achievement: achievements.get('meadow-complete')
  }]]);
  for (const biome of TRAVEL_BIOMES) {
    const egg = eggsById.get(biome.eggId);
    regions.set(biome.id, {
      current: current === biome.id, unlocked: canEnterBiome(progress, biome.id), requirement: unlockRequirement(biome),
      description: biome.description, collection: collections.get(biome.id),
      eggs: egg ? [egg] : [], species: egg ? localSpecies(egg.pool.map(entry => entry.speciesId)) : [], achievement: achievements.get(biome.achievementId),
      survey: biome.survey && { label: biome.survey.label, found: progress.surveyed?.includes(biome.survey.id) }
    });
  }

  panel.append(renderDimensionAtlas({ el, button }, {
    dimension: atlasDimension, region: atlasRegion, location: biomesById.get(current)?.label || 'Sunstep Meadow',
    fullscreen: document.fullscreenElement === root, error: atlasError, ready: worldReady, regions, format, surveyed: progress.surveyed,
    toggleFullscreen: toggleAtlasFullscreen, close: closeMenu,
    selectDimension(id) {
      atlasDimension = id;
      const destination = dimensions.find(dimension => dimension.id === id);
      atlasRegion = destination.areas.some(area => area.id === current) ? current : destination.areas[0].id;
      atlasError = '';
      refreshPanel();
    },
    selectRegion(id) {
      atlasRegion = id;
      atlasError = '';
      refreshPanel();
      if (root.clientWidth <= 790) panel.querySelector('.pv-atlas-details')?.scrollIntoView({ block: 'nearest' });
    },
    claim: id => void act({ type: 'claim', achievementId: id }),
    async travel(id) {
      if (!await travelTo(id) && screen === 'Atlas') {
        atlasError = 'Travel is unavailable right now. Try again in a moment.';
        refreshPanel();
      }
    }
  }));
}

function renderExpedition() {
  expeditionAccess = expeditionAccessKey();
  const location = biomeAt(world?.getPosition());
  const area = section('Biome expeditions', 'Travel to a field, find its egg station, and build a team strong enough to mine its crystals.');
  const current = el('div', 'pv-expedition-location');
  current.append(el('span', '', 'Current location'), el('strong', '', location?.label || 'Sunstep Meadow'));
  if (location) current.append(button('Return to Sunstep Meadow', () => void travelTo('meadow'), { disabled: !worldReady }));
  area.append(current, button('Dimension Atlas', openAtlas, { label: 'Open Dimension Atlas', primary: true }));
  const outpost = section(RESEARCH_REALM.label, RESEARCH_REALM.description);
  const outpostOpen = canEnterBiome(progress, RESEARCH_REALM.id);
  outpost.append(statLine('Giant nursery and endgame merchant · ' + unlockRequirement(RESEARCH_REALM)),
    row(button('Travel to ' + RESEARCH_REALM.label, () => void travelTo(RESEARCH_REALM.id), { disabled: !worldReady || !outpostOpen || location?.id === RESEARCH_REALM.id }),
      button('Researchers and merchants', () => { selectedNpc = ''; openScreen('Research Hub'); })));
  const sets = new Map(expeditionCollections(progress).map(collection => [collection.id, collection]));
  for (const biome of EXPEDITION_BIOMES) {
    const open = canEnterBiome(progress, biome.id);
    const egg = eggsById.get(biome.eggId);
    const card = el('article', 'pv-card pv-expedition-card');
    card.dataset.theme = biome.theme;
    const status = el('span', 'pv-expedition-status', location?.id === biome.id ? 'You are here' : open ? 'Open' : unlockRequirement(biome));
    const heading = el('div', 'pv-expedition-heading');
    heading.append(el('h3', '', biome.label), status);
    card.append(heading, el('p', 'pv-summary', biome.description), statLine('Hatching and mining · ' + unlockRequirement(biome)),
      statLine(egg.name + ' · ' + format(egg.cost) + ' Gold · ' + sets.get(biome.id).discovered + ' / ' + sets.get(biome.id).total + ' species'),
      button('Travel to ' + biome.label, () => void travelTo(biome.id), { primary: open, disabled: !worldReady || !open || location?.id === biome.id }));
    area.append(card);
  }
  panel.append(area, outpost, expeditionScoreSection());
}

function expeditionScoreSection(showSets = false) {
  const scores = collectionMetrics(progress);
  const area = section('Expedition collection');
  const totals = el('dl', 'pv-workshop-stats');
  metric(totals, 'Collection score', format(scores.collectionScore));
  metric(totals, 'Discovery points', format(scores.discoveryPoints));
  metric(totals, 'Expedition bonus', '+' + format(scores.expeditionBonus));
  metric(totals, 'Completed biome sets', scores.biomesCompleted + ' / ' + EXPEDITION_BIOMES.length);
  area.append(totals);
  if (showSets) {
    const list = el('div', 'pv-cards');
    for (const collection of expeditionCollections(progress)) {
      const card = el('article', 'pv-card');
      const meter = el('progress', 'pv-progress');
      meter.value = collection.discovered;
      meter.max = collection.total;
      meter.setAttribute('aria-label', collection.label + ' pet collection');
      card.append(el('h3', '', collection.label), meter, statLine(collection.discovered + ' / ' + collection.total + ' species'),
        el('p', 'pv-summary', format(collection.points) + ' discovery points · ' + format(collection.bonus) + ' / ' +
          format(collection.possibleBonus) + ' set bonus'));
      list.append(card);
    }
    area.append(list, el('p', 'pv-summary', 'Each biome awards bonus points at three species and again when you complete its collection.'));
  }
  return area;
}

function arriveAtExpedition(areaId, position) {
  const destination = biomesById.get(areaId);
  const label = destination?.label || 'Sunstep Meadow';
  crankActive = false;
  if (overworldIds.has(areaId) || specialRealmIds.has(areaId) && destination?.eggId || areaId === RESEARCH_REALM.id) {
    eggView = areaId === RESEARCH_REALM.id ? 'giant' : overworldIds.has(areaId) ? 'overworld' : 'special';
    activeEgg = destination.eggId;
  }
  stopAuto('Traveled to ' + label);
  world?.setPosition(position, { reorient: true });
  updateLocation(biomeAt(position));
  closeMenu();
  sound.play('portal');
  portalAnimation?.cancel();
  if (!prefs.graphics.reducedMotion && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    portalAnimation = portalTransition.animate([{ opacity: .72 }, { opacity: .25, offset: .65 }, { opacity: 0 }],
      { duration: 640, easing: 'ease-out' });
  }
  showFeedback('Arrived at ' + label + '.');
}

async function travelTo(areaId) {
  if (!worldReady || busy || connecting || crankPending) return false;
  const destination = expeditionDestination(progress, areaId);
  if (!destination) {
    showFeedback('Meet the biome requirements to travel there.', { error: true });
    return false;
  }
  if (self) return (await act({ type: 'expedition-travel', areaId }))?.type === 'expedition-travel';
  if (crankActive) await setCranking(false);
  arriveAtExpedition(areaId, destination);
  return true;
}

function renderHatch() {
  const facts = progression(progress);
  const autoLimit = Number(prefs.hatching.autoLimit) || null;
  const area = section('Egg nursery', 'Send your pets to break crystals, collect the Gold, and hatch stronger companions.');
  const stats = statLine(format(progress.stats.eggsHatched) + ' hatched · ' + progress.discovered.length + '/' + PETS.length + ' discovered · ' + progress.stats.shinies + ' shiny');
  const modes = row(button('Classic eggs', () => {
    eggView = 'classic';
    refreshPanel({ resetScroll: true });
  }, { pressed: eggView === 'classic' }), button('Overworld eggs', () => {
    eggView = 'overworld';
    refreshPanel({ resetScroll: true });
  }, { pressed: eggView === 'overworld' }), button('Bestiary eggs', () => {
    const current = biomeAt(world?.getPosition());
    if (eggView !== 'bestiary' && current && !overworldIds.has(current.id)) eggHabitat = current.id;
    eggView = 'bestiary';
    refreshPanel({ resetScroll: true });
  }, { pressed: eggView === 'bestiary' }), button('Wildlife Atlas eggs', () => {
    const localHabitat = biomeAt(world?.getPosition())?.id;
    if (wildlifeHabitats.some(habitat => habitat.id === localHabitat)) eggHabitat = localHabitat;
    else if (!wildlifeHabitats.some(habitat => habitat.id === eggHabitat)) eggHabitat = wildlifeHabitats[0].id;
    eggView = 'wildlife';
    refreshPanel({ resetScroll: true });
  }, { pressed: eggView === 'wildlife' }), button('Special family eggs', () => {
    eggView = 'special';
    refreshPanel({ resetScroll: true });
  }, { pressed: eggView === 'special' }), button('Giant eggs', () => {
    eggView = 'giant';
    refreshPanel({ resetScroll: true });
  }, { pressed: eggView === 'giant' }));
  modes.setAttribute('role', 'group');
  modes.setAttribute('aria-label', 'Egg groups');
  const standardForms = hatchOdds(progress, EGGS[0].id).variants;
  area.append(stats,
    statLine(`Metallic · ${variantChanceLabel(standardForms, 'metallic')} per eligible egg`),
    statLine(`Chromatic · ${variantChanceLabel(standardForms, 'chromatic')} per eligible egg`),
    row(button('Shiny Upgrade Shop', () => openScreen('Shiny Shop'))), modes);
  if (progress.upgrades.autoHatch) area.append(select('Auto-hatch session limit', prefs.hatching.autoLimit,
    [['none', 'Until a stop rule'], ['10', '10 eggs'], ['25', '25 eggs'], ['50', '50 eggs'], ['100', '100 eggs']], value => {
      changePreference('hatching', 'autoLimit', value);
      refreshPanel();
    }));
  if (eggView === 'bestiary' || eggView === 'wildlife') area.append(select('Egg habitat', eggHabitat,
    (eggView === 'wildlife' ? wildlifeHabitats : BESTIARY_HABITATS).map(habitat => [habitat.id, habitat.label]), id => {
      eggHabitat = id;
      refreshPanel({ resetScroll: true });
    }));
  const cards = el('div', 'pv-cards');
  const selected = eggsById.get(activeEgg);
  const visibleEggs = EGGS.filter(egg => {
    if (eggView === 'bestiary') return egg.bestiary && !egg.wildlifeAtlas && egg.habitatId === eggHabitat;
    if (eggView === 'wildlife') return egg.wildlifeAtlas && egg.habitatId === eggHabitat;
    if (eggView === 'overworld') return overworldIds.has(egg.biomeId);
    if (eggView === 'giant') return egg.biomeId === RESEARCH_REALM.id;
    if (eggView === 'special') return !egg.giantExclusive && specialRealmIds.has(egg.biomeId);
    return !egg.bestiary && egg.biomeId !== RESEARCH_REALM.id && !overworldIds.has(egg.biomeId) && !specialRealmIds.has(egg.biomeId);
  });
  const orderedEggs = selected?.biomeId && visibleEggs.includes(selected) ?
    [selected, ...visibleEggs.filter(egg => egg !== selected)] : visibleEggs;
  for (const egg of orderedEggs) {
    const card = el('article', 'pv-card pv-egg-card');
    card.dataset.eggId = egg.id;
    card.dataset.current = String(egg.id === activeEgg);
    const eggArt = el('span', 'pv-egg-art');
    eggArt.style.setProperty('--pv-egg-color', egg.color);
    eggArt.setAttribute('aria-hidden', 'true');
    const name = el('div');
    name.append(el('h3', '', egg.name), el('p', 'pv-summary', format(egg.cost) + ' Gold per egg'));
    const head = el('div', 'pv-card-head');
    head.append(eggArt, name);
    card.append(head, el('p', 'pv-summary', egg.description));
    if (egg.giantExclusive) card.append(statLine('Guaranteed Giant from the matching Titanium species you’ve registered'));
    const biome = biomesById.get(egg.biomeId);
    if (biome && !meetsBiomeProgression(progress, biome.id)) {
      card.append(statLine(biome.label + ' · ' + unlockRequirement(biome)));
    } else if (facts.generation < egg.generation) {
      card.append(statLine('Unlocks in Generation ' + egg.generation));
    } else if (facts.level < egg.level) {
      card.append(statLine('Unlocks at Level ' + egg.level));
    } else if (egg.giantExclusive && hatchPlan(progress, egg.id).code === 'giant-titanium-required') {
      card.append(statLine('Register an Aetherwatch Titanium companion to add its Giant to this egg.'));
    } else if (biome && !expeditionEggAt(world?.getPosition(), biome.id)) {
      card.append(statLine('Hatch at the egg station in ' + biome.label + '.'));
      if (biomeAt(world?.getPosition())?.id !== biome.id) {
        card.append(button('Travel to ' + biome.label, () => void travelTo(biome.id), { disabled: !worldReady }));
      }
    } else {
      const hatch = button('Hatch egg', () => {
        activeEgg = egg.id;
        void act({ type: 'hatch', eggId: egg.id, mode: 'manual', count: 1 });
      }, { primary: true, label: 'Hatch ' + egg.name });
      const actions = row(hatch);
      if (progress.upgrades.multiHatch) actions.append(button('Hatch ×3', () => void act({ type: 'hatch', eggId: egg.id, mode: 'manual', count: 3 }),
        { label: 'Hatch three ' + egg.name + 's' }));
      if (progress.upgrades.autoHatch) actions.append(button('Auto hatch', () => startAuto(egg.id),
        { label: 'Auto hatch ' + egg.name, disabled: auto?.state === 'active' || auto?.state === 'paused' }));
      card.append(actions);
      if (progress.upgrades.autoHatch && autoLimit) {
        card.append(el('p', 'pv-summary', 'Auto hatch up to ' + autoLimit + ' eggs · ' + format(autoLimit * egg.cost) + ' Gold max'));
      }
    }
    const odds = hatchOdds(progress, egg.id);
    card.append(disclosure('egg-rarity-odds-' + egg.id, 'Rarity odds',
      oddsList(odds.rarities, rarity => rarity.label)),
    disclosure('egg-odds-' + egg.id, 'Species odds',
      oddsList(odds.pool, reward => speciesById.get(reward.speciesId).name)));
    cards.append(card);
  }
  area.append(cards, disclosure('variant-odds', 'Variant odds and power',
    variantOddsList([...standardForms].sort((a, b) => a.damageMultiplier - b.damageMultiplier))));
  panel.append(area);
  if (lastReveal?.event.pets.length && prefs.reveal.results) {
    const reveal = section('Latest hatch');
    reveal.classList.add('pv-hatch-result');
    const list = el('div', 'pv-cards');
    for (const pet of lastReveal.event.pets) list.append(petEntry(pet));
    const play = prefs.reveal.animations && !prefs.graphics.reducedMotion &&
      (prefs.reveal.titaniumAnimation || !lastReveal.event.pets.some(pet => petForm(pet.variant).material === 'titanium'));
    reveal.append(list, button(play ? 'Replay 3D hatch' : 'View 3D hatch results', () => void revealHatch(lastReveal, { animate: play })));
    panel.append(reveal);
  }
  if (progress.hatchHistory.length) {
    const history = el('ul', 'pv-list');
    for (const entry of progress.hatchHistory.slice(0, 8)) {
      const result = Array.isArray(entry.pets) ? entry.pets.map(describePet).join(', ') : describePet(entry);
      if (result) history.append(el('li', '', result));
    }
    if (history.childElementCount) panel.append(disclosure('hatch-history', 'Recent hatches', history));
  }
}

function textForStop(reason) {
  if (reason?.startsWith('variant:')) return variantById.get(reason.slice(8))?.name + ' hatched';
  return stopLabels[reason] || reason || 'Stopped by you';
}

function buildAutoPanel() {
  const area = section('Auto-hatch session');
  area.classList.add('pv-auto-status');
  const headline = statLine('');
  const totals = el('p', 'pv-summary');
  const budget = el('p', 'pv-summary');
  const ruleText = el('p', 'pv-summary');
  const rules = button('Edit stop rules', () => {
    settingsGroup = 'Stop rules';
    openScreen('Settings');
  });
  const pause = button('Pause', () => {
    clearTimeout(autoTimer);
    auto.state = 'paused';
    auto.reason = '';
    refreshPanel();
    autoView.resume.focus({ preventScroll: true });
  }, { label: 'Pause auto hatch' });
  const resume = button('Resume', () => {
    auto.state = 'active';
    auto.reason = '';
    refreshPanel();
    autoView.pause.focus({ preventScroll: true });
    scheduleAuto();
  }, { label: 'Resume auto hatch', primary: true });
  const stop = button('Stop', () => {
    stopAuto();
    refreshPanel();
    rules.focus({ preventScroll: true });
  }, { label: 'Stop auto hatch' });
  const ruleDetails = el('details', 'pv-auto-rules');
  ruleDetails.append(el('summary', '', 'Active stop conditions'), ruleText);
  area.append(headline, totals, budget, row(pause, resume, stop, rules), ruleDetails);
  autoPanel.append(area);
  return { headline, totals, budget, ruleText, pause, resume, stop };
}

function syncAutoPanel() {
  autoPanel.hidden = !auto;
  if (!auto) {
    if (autoView) autoPanel.replaceChildren();
    autoView = undefined;
    return;
  }
  autoView ||= buildAutoPanel();
  const state = auto.state === 'active' ? 'Running' : auto.state === 'paused' ? 'Paused' : 'Stopped';
  autoView.headline.textContent = state + (auto.reason ? ' · ' + auto.reason : ' · ' + eggsById.get(auto.eggId).name);
  autoView.totals.textContent = auto.count + ' hatched · ' + format(auto.spent) + ' Gold spent · ' + auto.shinies +
    ' shiny · ' + auto.rare + ' variants · ' + (progression(progress).hatchInterval / 1000) + 's interval';
  autoView.budget.hidden = !auto.limit;
  autoView.budget.textContent = auto.limit ?
    'Session limit · ' + auto.limit + ' eggs · ' + format(auto.limit * eggsById.get(auto.eggId).cost) + ' Gold max' : '';
  const rules = VARIANTS.slice(1).filter(item => progress.settings.stopVariants[item.id]).map(item => item.name);
  if (progress.settings.stopOnNew) rules.push('New discovery');
  if (progress.settings.stopOnNewVariant) rules.push('New variant');
  if (progress.settings.stopOnFull) rules.push('Inventory full');
  autoView.ruleText.textContent = [...rules, 'Out of Gold'].join(', ');
  autoView.pause.hidden = auto.state !== 'active';
  autoView.resume.hidden = auto.state !== 'paused';
  autoView.stop.hidden = auto.state === 'stopped';
}

function stopAuto(reason = '', paused = false) {
  clearTimeout(autoTimer);
  if (!auto || auto.state === 'stopped') return;
  auto.state = paused ? 'paused' : 'stopped';
  auto.reason = reason;
}

function startAuto(eggId) {
  const plan = hatchPlan(progress, eggId, { mode: 'auto' });
  if (plan.code && !plan.retryAt) {
    showFeedback(textForStop(plan.code), { error: true });
    return;
  }
  activeEgg = eggId;
  auto = { eggId, state: 'active', reason: '', limit: Number(prefs.hatching.autoLimit) || null, count: 0, spent: 0, shinies: 0, rare: 0 };
  refreshPanel();
  scheduleAuto();
}

function scheduleAuto(delay = 75) {
  clearTimeout(autoTimer);
  if (auto?.state !== 'active') return;
  const wait = Math.max(delay, progress.hatchReadyAt - Date.now());
  autoTimer = setTimeout(runAuto, wait);
}

async function runAuto() {
  const session = auto;
  if (session?.state !== 'active') return;
  if (busy || activeAction || loadingHatchReveal || hatchDialog?.open || document.hidden) { scheduleAuto(500); return; }
  const remaining = session.limit ? session.limit - session.count : Infinity;
  const limitReason = 'Reached the ' + session.limit + '-egg limit';
  if (remaining <= 0) {
    stopAuto(limitReason);
    refreshPanel();
    return;
  }
  const batchSize = progress.upgrades.multiHatch && progress.settings.multiHatch ? 3 : 1;
  const event = await act({ type: 'hatch', eggId: session.eggId, mode: 'auto',
    count: Math.min(batchSize, remaining) }, { automatic: true });
  if (session !== auto) return;
  if (!event) { scheduleAuto(500); return; }
  if (event.type === 'hatch') {
    session.count += event.pets.length;
    session.spent += event.spent;
    session.shinies += event.pets.filter(pet => petForm(pet.variant).shiny).length;
    session.rare += event.pets.filter(pet => pet.variant !== 'normal').length;
    if (event.stopReason) stopAuto(textForStop(event.stopReason));
    else if (event.pets.length >= remaining) stopAuto(limitReason);
  } else if (event.type === 'error' && !event.retryAt) {
    stopAuto(event.message || textForStop(event.stopReason || event.code),
      event.code === 'inventory-full' && !progress.settings.stopOnFull);
  }
  refreshPanel();
  if (session.state === 'active') scheduleAuto(event.retryAt ? Math.max(75, event.retryAt - Date.now()) : 75);
}

const petPageSize = 24;
const petPages = { Inventory: 1, Collection: 1 };
const journalHabitats = new Map(allHabitats.map(habitat => [habitat.id, habitat]));
const journalEggs = new Map(EGGS.flatMap(egg => egg.pool.map(({ speciesId }) => [speciesId, egg])));
const galleryGroups = collectionGalleries(VARIANTS, SPECIAL_FAMILIES);
const galleriesById = new Map(galleryGroups.flatMap(group => group.galleries.map(gallery => [gallery.id, gallery])));
const familiesById = new Map(SPECIAL_FAMILIES.map(family => [family.id, family]));
const festivalsByMonth = new Map(SEASONAL_EVENTS.map(event => [event.month, event]));
const originalHabitats = { sunmeadow: 'sunstep', moonbloom: 'fernwild', embergeode: 'emberdeep' };
const journalSpecies = PETS.map(species => {
  const egg = journalEggs.get(species.id);
  const habitat = journalHabitats.get(species.habitatId || species.biomeId || originalHabitats[egg?.id]);
  const rarity = petRarityById.get(species.rarity);
  const family = familiesById.get(species.family);
  const festival = festivalsByMonth.get(species.seasonMonth);
  const search = [species.name, rarity.label, habitat?.label, egg?.name, family?.label, festival?.label,
    festival ? collectionMonthLabel(festival.month) : '', festival ? 'seasonal limited edition' : ''].join(' ').toLowerCase();
  return { species, egg, habitat, rarity, family, festival, search };
});
const journalSpeciesById = new Map(journalSpecies.map(entry => [entry.species.id, entry]));
const giantCatalog = [...journalSpecies].sort((first, second) => first.species.name.localeCompare(second.species.name, 'en'));
let filterRarity = '';
let filterDiscovery = '';
let collectionOrder = 'catalog';
let selectedGallery = 'overview';
let selectedSeasonMonth = 0;
let filterOwnership = '';

function rarityBadge(card, species) {
  const rarity = petRarityById.get(species.rarity);
  card.dataset.rarity = rarity.id;
  card.style.setProperty('--pv-journal-rarity', rarity.color);
  return el('span', 'pv-rarity-badge', rarity.label);
}

function inspectPet(species, variants, initialVariant, ownedPet = null, previewItem = null,
  { giantIndex = false, awakeningPet, previewMetallicId } = {}) {
  if (petStudioDialog?.open) return;
  const dialog = el('dialog', 'pv-dialog pv-pet-studio');
  if (giantIndex) dialog.classList.add('pv-giant-studio');
  petStudioDialog = dialog;
  const trigger = document.activeElement;
  const title = el('h2', '', species.name);
  title.id = 'pv-studio-title';
  dialog.setAttribute('aria-labelledby', title.id);
  const heading = el('div', 'pv-studio-heading');
  const identity = el('div');
  const entry = journalSpeciesById.get(species.id);
  identity.append(title, row(rarityBadge(identity, species), el('span', 'pv-pet-meta',
    [entry.habitat?.label, entry.family?.label, entry.festival ? 'Limited edition' : ''].filter(Boolean).join(' · '))));
  const done = button('Close', () => dialog.close(), { label: 'Close creature inspection' });
  done.autofocus = true;
  heading.append(identity, done);

  const stage = el('div', 'pv-studio-stage');
  const canvas = el('canvas');
  canvas.setAttribute('aria-label', 'Rotatable 3D model of ' + species.name);
  canvas.setAttribute('aria-describedby', 'pv-studio-orbit-help');
  canvas.tabIndex = 0;
  canvas.hidden = true;
  const loading = el('p', 'pv-studio-loading', 'Preparing 3D preview…');
  loading.setAttribute('role', 'status');
  stage.append(canvas, loading);
  const orbitHelp = el('p', 'pv-studio-help', 'Drag or use the arrow keys to rotate. Scroll or use + / − to zoom.');
  orbitHelp.id = 'pv-studio-orbit-help';

  let studio;
  const viewButtons = row(...[['Front', 'front'], ['Side', 'side'], ['Rear', 'rear'], ['Reset view', 'reset']].map(([label, view]) =>
    button(label, () => studio?.setView(view), { disabled: true })),
  button('−', () => studio?.zoom(1 / 1.2), { label: 'Zoom out', disabled: true }),
  button('+', () => studio?.zoom(1.2), { label: 'Zoom in', disabled: true }));
  viewButtons.classList.add('pv-studio-actions');
  viewButtons.setAttribute('role', 'group');
  viewButtons.setAttribute('aria-label', 'Camera views');
  const motionButtons = new Map([['Idle', 'idle'], ['Movement', 'move'], ['Run or fly', 'run'], ['Greet', 'greet'],
    ['Crystal strike', 'attack']].map(([label, mode]) =>
    [mode, button(label, () => setMotion(mode), { pressed: mode === 'idle', disabled: true })]));
  const motions = row(...motionButtons.values());
  motions.classList.add('pv-studio-actions');
  motions.setAttribute('role', 'group');
  motions.setAttribute('aria-label', 'Animation preview');
  const lightingButtons = new Map([['Daylight', 'daylight'], ['Moonlight', 'moonlight'], ['Neutral', 'neutral']].map(([label, preset]) =>
    [preset, button(label, () => {
      studio?.setLighting(preset);
      for (const [name, control] of lightingButtons) control.setAttribute('aria-pressed', String(name === preset));
    }, { pressed: preset === 'daylight', disabled: true })]));
  const lighting = row(...lightingButtons.values());
  lighting.classList.add('pv-studio-actions');
  lighting.setAttribute('role', 'group');
  lighting.setAttribute('aria-label', 'Studio lighting');

  function setMotion(mode) {
    studio?.setMode(mode);
    for (const [itemMode, item] of motionButtons) item.setAttribute('aria-pressed', String(mode === itemMode));
  }

  const sidebar = el('div', 'pv-studio-spec');
  const dimensions = el('dl', 'pv-studio-stats');
  const registration = el('p', 'pv-studio-source');
  let variant = initialVariant;
  let preview = previewItem;
  let comparisonId = '';
  const slotNames = { head: 'Head', chest: 'Body', legs: 'Legs', wings: 'Wings', tail: 'Tail', halo: 'Crown or halo', equipment: 'Equipment' };
  const currentPet = () => progress.inventory.find(pet => pet.id === ownedPet?.id);
  const gearStatus = el('p', 'pv-summary');
  gearStatus.setAttribute('role', 'status');
  const wardrobe = el('div', 'pv-studio-wardrobe');
  if (variants.length > 1) sidebar.append(select(giantIndex ? 'Giant appearance' : 'Discovered appearance', variant,
    variants.map(item => [item, variantById.get(item).name]), value => { variant = value; setAppearance(); }));
  if (giantIndex) sidebar.append(registration);
  sidebar.append(el('h3', '', ownedPet ? 'Your companion' : 'Species details'), dimensions);
  if (species.description) sidebar.append(el('p', 'pv-studio-source', species.description));
  if (entry.egg) sidebar.append(el('p', 'pv-studio-source', 'Hatches from ' + entry.egg.name));
  if (entry.festival) sidebar.append(el('p', 'pv-studio-source', `Collection · ${entry.festival.label}`));
  if (awakeningPet) sidebar.append(button('Giant awakening', () => confirmGiantAwakening(awakeningPet.id, () => dialog.close()), { primary: true }));

  if (ownedPet) {
    const nameField = el('label', 'pv-field');
    const nickname = el('input');
    nickname.maxLength = 24;
    nickname.value = ownedPet.nickname || '';
    nameField.append(el('span', '', 'Pet nickname'), nickname);
    sidebar.append(nameField, button('Save nickname', async () => {
      const result = await act({ type: 'rename-pet', petId: ownedPet.id, nickname: nickname.value });
      gearStatus.textContent = result?.message || (result ? 'Nickname saved.' : 'Wait for the current action to finish.');
      setAppearance();
    }));
    const compatible = ARMORY_ITEMS.filter(item => canWear(item, species, ownedPet));
    sidebar.append(select('Preview armor or equipment', preview?.id || '', [['', 'Show fitted items'], ...compatible.map(item =>
      [item.id, item.name + (progress.armory.unlocked.includes(item.id) ? '' : ' (recipe)')])], id => {
      preview = compatible.find(item => item.id === id);
      setAppearance();
      refreshWardrobe();
    }), wardrobe, gearStatus);
    const others = progress.inventory.filter(pet => pet.id !== ownedPet.id);
    if (others.length) sidebar.append(select('Compare with another pet', '', [['', 'Choose a companion'], ...others.map(pet =>
      [pet.id, describePet(pet) + ' · ' + pet.id])], value => { comparisonId = value; setAppearance(); }));
  }

  async function fitItem(action) {
    const result = await act(action);
    gearStatus.textContent = result?.message || 'Wait for the current action to finish.';
    setAppearance();
    refreshWardrobe();
  }

  function refreshWardrobe() {
    const pet = currentPet();
    if (!pet) return;
    const fitted = gearForPet(progress, pet);
    wardrobe.replaceChildren(el('h3', '', 'Fitted gear'));
    if (!fitted.length) wardrobe.append(el('p', 'pv-summary', 'No fitted items.'));
    for (const item of fitted) wardrobe.append(row(el('span', '', `${slotNames[item.slot]} · ${item.name}`),
      button('Remove', () => fitItem({ type: 'armoryRemove', petId: pet.id, slot: item.slot }), { label: 'Remove ' + item.name })));
    if (!preview) return;
    const owned = progress.armory.unlocked.includes(preview.id);
    const inUse = preview.kind === 'equipment' && Object.entries(progress.armory.loadouts)
      .some(([id, loadout]) => id !== pet.id && loadout.equipment === preview.id);
    wardrobe.append(el('p', 'pv-summary', (preview.kind === 'cosmetic' ? 'Cosmetic · ' : 'Equipment · ') + preview.description),
      owned ? button('Equip ' + preview.name, () => fitItem({ type: 'armoryEquip', petId: pet.id, itemId: preview.id }),
        { primary: true, disabled: inUse || fitted.some(item => item.id === preview.id) }) :
        button('View recipe', () => { armoryCollection = preview.collection; dialog.close(); openScreen('Armory'); }));
    if (inUse) wardrobe.append(el('p', 'pv-summary', 'Remove this equipment from its current companion to move it here.'));
  }

  function setAppearance() {
    const selected = currentPet();
    const specimen = selected?.variant === variant ? selected : null;
    const metallicId = previewMetallicId || specimen?.metallicId;
    const displayed = specimen || { speciesId: species.id, variant, metallicId };
    const stats = petCombatStats(displayed, specimen ? progress : undefined);
    let gear = gearForPet(progress, specimen);
    if (preview) gear = [...gear.filter(item => item.slot !== preview.slot), preview];
    const scale = studio?.setVariant(variant, stats, gear, metallicId);
    title.textContent = selected?.nickname || species.name;
    if (giantIndex) registration.textContent = progress.variantDiscoveries.includes(`${species.id}:${variant}`) ?
      'Registered in your Giant Index' : 'Preview · This form is still unregistered';
    dimensions.replaceChildren();
    metric(dimensions, 'Variant', variantById.get(variant).name);
    if (metallicId) metric(dimensions, previewMetallicId ? 'Finish preview' : 'Forged finish', metallicProfile(displayed)?.name);
    const season = formatSeasonOrigin(specimen?.seasonOrigin);
    if (season) metric(dimensions, 'First obtained', season);
    if (species.generation) metric(dimensions, 'Generation', String(species.generation));
    if (scale) metric(dimensions, 'Relative size', `${format(scale)}×`);
    if (species.combatRole in PET_COMBAT_ROLES) metric(dimensions, 'Farming role', PET_COMBAT_ROLES[species.combatRole].label);
    metric(dimensions, specimen ? 'Damage' : 'Base damage', format(stats.damage) + ' / hit');
    metric(dimensions, 'Attack rate', format(stats.attackRate) + ' hits/s');
    metric(dimensions, 'Travel speed', format(stats.moveSpeed) + ' m/s');
    metric(dimensions, 'Attack reach', format(stats.attackRange) + ' m');
    const form = petForm(variant);
    const trait = metalTrait(form, specimen ? progress.upgrades : undefined);
    if (trait) metric(dimensions, trait.trait, traitDescription(trait));
    const pulse = giantPulse(form, specimen ? progress.upgrades : undefined);
    if (pulse) metric(dimensions, 'Giant Resonance', `+${percent.format(pulse)} damage on every fourth landed crystal hit`);
    if (specimen) {
      const equippedGear = equipmentBonuses(progress, specimen);
      if (equippedGear.gold) metric(dimensions, 'Gold from earned breaks', '+' + percent.format(equippedGear.gold));
    }
    const comparison = progress.inventory.find(pet => pet.id === comparisonId);
    if (comparison) {
      const other = petCombatStats(comparison, progress);
      metric(dimensions, describePet(comparison), `${format(other.damage)} / hit · ${format(other.attackRate)} hits/s`);
    }
  }

  function unavailable() {
    studio?.dispose();
    studio = undefined;
    loading.hidden = false;
    loading.textContent = 'This device could not start the 3D preview.';
    canvas.hidden = true;
    for (const item of [...viewButtons.children, ...motionButtons.values(), ...lightingButtons.values()]) item.disabled = true;
  }

  const presentation = el('div', 'pv-studio-display');
  presentation.append(stage, viewButtons, motions, lighting, orbitHelp);
  if (prefs.graphics.reducedMotion) presentation.append(el('p', 'pv-studio-help', 'Reduced motion is enabled.'));
  const layout = el('div', 'pv-studio-layout');
  layout.append(presentation, sidebar);
  dialog.append(heading, layout);
  dialog.addEventListener('close', () => {
    studio?.dispose();
    if (petStudioDialog === dialog) petStudioDialog = undefined;
    dialog.remove();
    updateWorld();
    if (!trigger?.isConnected) {
      const key = trigger?.dataset.focusKey;
      [...panel.querySelectorAll('[data-focus-key]')].find(node => node.dataset.focusKey === key)?.focus({ preventScroll: true });
    }
  }, { once: true });
  root.append(dialog);
  dialog.showModal();
  window.frameElement?.scrollIntoView({ block: 'center', inline: 'nearest' });
  world?.update({ renderSuspended: true });
  setAppearance();
  refreshWardrobe();
  void import('./pet-studio.js?v=20261207-4').then(({ mountPetStudio }) => {
    if (!dialog.open) return;
    canvas.hidden = false;
    const graphics = prefs.graphics;
    const appearanceEffects = { shine: graphics.petGlow && graphics.shinyEffects, metalGlints: graphics.petGlow && graphics.chromeSparkles,
      intensity: graphics.sparkleIntensity * (graphics.reducedEffects ? .32 : 1),
      quality: graphics.quality, reducedFlash: graphics.reducedFlash || graphics.reducedEffects,
      bloom: graphics.metallicBloom, trails: graphics.metallicTrails,
      particles: graphics.reducedEffects && graphics.particles !== 'off' ? 'low' : graphics.particles };
    studio = mountPetStudio(stage, species, { reducedMotion: graphics.reducedMotion, appearanceEffects,
      glowStrength: rareGlowStrength(graphics),
      environmentReflections: graphics.environmentReflections, large: giantIndex, onUnavailable: unavailable });
    setAppearance();
    loading.hidden = true;
    for (const item of [...viewButtons.children, ...motionButtons.values(), ...lightingButtons.values()]) item.disabled = false;
  }).catch(unavailable);
}

function petEntry(pet, manage = false, bulkSelection = null) {
  const species = speciesById.get(pet.speciesId);
  const card = el('article', 'pv-card pv-pet-card');
  const badge = rarityBadge(card, species);
  const head = el('div', 'pv-card-head');
  const copy = el('div');
  const equipped = progress.equipped.includes(pet.id);
  const stats = petCombatStats(pet, progress);
  const role = PET_COMBAT_ROLES[species.combatRole]?.label;
  copy.append(el('h3', '', describePet(pet)), row(badge, el('span', 'pv-pet-meta',
    [species.generation ? 'Gen ' + species.generation : '', role, equipped ? 'Equipped' : ''].filter(Boolean).join(' · '))),
    el('p', 'pv-summary', `${stats.damage} damage · ${stats.attackRate} hits/s · ${stats.moveSpeed} m/s · ${stats.attackRange} m reach`));
  head.append(petPortrait(species, pet.variant, true, pet.metallicId), copy);
  card.append(head);
  if (bulkSelection) card.append(checkbox('Select ' + describePet(pet), bulkSelection.ids.has(pet.id), enabled => {
    if (enabled && bulkSelection.ids.size >= 64) return bulkSelection.update();
    if (enabled) bulkSelection.ids.add(pet.id);
    else bulkSelection.ids.delete(pet.id);
    bulkSelection.update(false);
  }, pet.locked ? 'Protected' : undefined));
  if (manage) {
    const name = describePet(pet);
    card.append(row(button('Inspect', () => inspectPet(species, [pet.variant], pet.variant, pet),
      { label: 'Inspect ' + name, key: 'inspect-' + pet.id }),
    ...(petForm(pet.variant).size !== 'giant' ? [button('Make Giant', () => confirmGiantAwakening(pet.id),
      { label: 'Make ' + name + ' Giant', key: 'awaken-' + pet.id })] : []),
    ...(equipped && worldReady ? [button('Greet', () => {
      if (world?.greetPet?.(pet.id)) closeMenu();
      else showFeedback(name + ' is out of greeting range. Get closer and try again.');
    }, { label: 'Greet ' + name, key: 'greet-' + pet.id })] : []),
    button(equipped ? 'Unequip' : 'Equip', () => act({ type: 'equip', petId: pet.id }),
      { label: (equipped ? 'Unequip ' : 'Equip ') + name, key: 'equip-' + pet.id, pressed: equipped }),
    button(pet.favorite ? 'Favorited' : 'Favorite', () => act({ type: 'favorite', petId: pet.id }),
      { label: 'Favorite ' + name, key: 'favorite-' + pet.id, pressed: pet.favorite }),
    button(pet.locked ? 'Locked' : 'Lock', () => act({ type: 'lock', petId: pet.id }),
      { label: 'Lock ' + name, key: 'lock-' + pet.id, pressed: pet.locked }),
    ...(!pet.locked && !pet.favorite && !equipped && progress.inventory.length > 1 ? [
      button('Release', () => confirmRelease(pet), { label: 'Release ' + name, key: 'release-' + pet.id })
    ] : [])));
  }
  return card;
}

function collectionEntry({ species, habitat, egg, family, festival }, gallery, discovered, variantDiscoveries, ownedPets) {
  const card = el('article', 'pv-card pv-collection-card');
  const encountered = galleryDiscovery(species, gallery, discovered, variantDiscoveries);
  card.dataset.discovered = String(encountered);
  const badge = rarityBadge(card, species);
  const head = el('div', 'pv-card-head');
  const copy = el('div');
  const variants = VARIANTS.filter(item => variantDiscoveries.has(species.id + ':' + item.id));
  const discoveredAppearance = gallery.appearances?.find(id => variantDiscoveries.has(species.id + ':' + id));
  const appearance = discoveredAppearance || gallery.appearance || variants[0]?.id || 'normal';
  copy.append(el('h3', '', species.name), row(badge, el('span', 'pv-pet-meta', habitat?.label || '')),
    el('p', 'pv-summary', encountered ? variants.map(item => item.name).join(', ') || 'Discovered' : 'Undiscovered'));
  head.append(petPortrait(species, encountered ? appearance : 'normal', encountered), copy);
  card.append(head);
  const source = [family?.label, festival ? 'Limited edition · ' + collectionMonthLabel(festival.month) : egg?.name].filter(Boolean);
  if (source.length) card.append(el('p', 'pv-summary pv-journal-egg', source.join(' · ')));
  if (encountered) {
    const appearances = variants.length ? variants.map(item => item.id) : ['normal'];
    const ownedAppearances = ownedPets.filter(pet => !gallery.appearances || gallery.appearances.includes(pet.variant));
    const pet = ownedAppearances.length === 1 ? ownedAppearances[0] : null;
    const controls = row(button('Inspect', () => inspectPet(species, appearances, appearance, pet),
      { label: 'Inspect ' + species.name, key: 'inspect-species-' + species.id }));
    if (pet) {
      const name = describePet(pet);
      controls.append(button(pet.favorite ? 'Favorited' : 'Favorite', () => act({ type: 'favorite', petId: pet.id }),
        { label: 'Favorite ' + name, key: 'gallery-favorite-' + pet.id, pressed: pet.favorite }),
      button(pet.locked ? 'Locked' : 'Lock', () => act({ type: 'lock', petId: pet.id }),
        { label: 'Lock ' + name, key: 'gallery-lock-' + pet.id, pressed: pet.locked }));
      const origin = formatSeasonOrigin(pet.seasonOrigin);
      if (origin) card.append(el('p', 'pv-summary', 'First obtained in ' + origin));
    } else if (ownedAppearances.length > 1) {
      controls.append(button('Manage in inventory', () => {
        query = species.name;
        filterRarity = filterBiome = filterVariant = filterGeneration = '';
        petPages.Inventory = 1;
        petView = 'Inventory';
        refreshPanel({ resetScroll: true });
        panel.querySelector('[data-focus-key="search-pets"]')?.focus();
      }, { label: 'Manage your ' + species.name + ' pets in inventory', key: 'gallery-inventory-' + species.id }));
    }
    card.append(controls);
  }
  return card;
}

function appendCollectionTotals(area, discovered, variantDiscoveries) {
  const scores = collectionMetrics(progress);
  area.append(statLine(discovered.size + ' of ' + PETS.length + ' species discovered · ' + percent.format(discovered.size / PETS.length)));
  const score = el('dl', 'pv-workshop-stats');
  metric(score, 'Collection score', format(scores.collectionScore));
  metric(score, 'Bestiary bonus', '+' + format(scores.bestiaryBonus));
  area.append(score);
  const totals = el('dl', 'pv-workshop-stats');
  for (const variant of VARIANTS) {
    const found = PETS.filter(species => variantDiscoveries.has(species.id + ':' + variant.id)).length;
    metric(totals, variant.name, found + ' / ' + PETS.length);
  }
  const habitats = el('div', 'pv-cards');
  for (const collection of bestiaryCollections(progress)) {
    const card = el('article', 'pv-card');
    const meter = el('progress', 'pv-progress');
    meter.max = collection.total;
    meter.value = collection.discovered;
    meter.setAttribute('aria-label', collection.label + ' bestiary collection');
    card.append(el('h3', '', collection.label), meter,
      statLine(collection.discovered + ' / ' + collection.total + ' species · ' + collection.completeEggs + ' / ' + collection.totalEggs + ' egg sets'),
      el('p', 'pv-summary', format(collection.bonus) + ' / ' + format(collection.possibleBonus) + ' bonus points'));
    habitats.append(card);
  }
  area.append(disclosure('bestiary-habitat-totals', 'Habitat collection totals', habitats),
    disclosure('discovery-totals', 'Variant collection totals', totals),
    disclosure('original-expedition-totals', 'Original expedition sets', expeditionScoreSection(true)));
}

function equippedTeam(facts) {
  const team = el('section', 'pv-equipped-team');
  team.setAttribute('aria-label', 'Equipped team');
  const title = el('div', 'pv-equipped-title');
  title.append(el('h3', '', 'Equipped team'), statLine(progress.equipped.length + ' / ' + facts.equipSlots +
    ' equipped · ' + format(facts.teamDamageRate) + ' team damage/s'));
  const slots = el('ol', 'pv-equipped-slots');
  const owned = new Map(progress.inventory.map(pet => [pet.id, pet]));
  for (const { number, petId, requirement } of teamSlotStatus(progress)) {
    const slot = el('li', 'pv-equipped-slot');
    const pet = owned.get(petId);
    const copy = el('div', 'pv-equipped-slot-text');
    if (pet) {
      const species = speciesById.get(pet.speciesId);
      const stats = petCombatStats(pet, progress);
      slot.dataset.state = 'equipped';
      slot.append(petPortrait(species, pet.variant, true, pet.metallicId));
      copy.append(el('strong', '', describePet(pet)),
        el('small', '', 'Slot ' + number + ' · ' + format(stats.damage) + ' damage'));
    } else if (requirement) {
      slot.dataset.state = 'locked';
      copy.append(el('strong', '', 'Locked slot ' + number),
        el('small', '', 'Team size rank ' + requirement.rank + ' · Level ' + requirement.level +
          ' · ' + formatStoneCost(requirement.stoneCost, format)));
    } else {
      slot.dataset.state = 'open';
      copy.append(el('strong', '', 'Open slot ' + number));
    }
    slot.append(copy);
    slots.append(slot);
  }
  const best = button('Equip best', () => act({ type: 'equip-best' }), { key: 'equip-team-best', primary: true });
  const clear = button('Unequip all', async () => {
    const event = await act({ type: 'unequip-all' });
    if (event?.type === 'unequip-all' && screen === 'Pets' && petView === 'Inventory') {
      panel.querySelector('[data-focus-key="equip-team-best"]')?.focus({ preventScroll: true });
    }
  }, { disabled: !progress.equipped.length, key: 'unequip-team-all' });
  team.append(title, slots, row(best, clear));
  return team;
}

function renderPets() {
  const facts = progression(progress);
  const area = section('Pet journal', progress.inventory.length + ' / ' + facts.capacity + ' pets');
  area.classList.add('pv-inventory-screen');
  area.append(row(...['Inventory', 'Collection', 'Fusion'].map(view => button(view, () => {
    petView = view;
    if (view === 'Collection') noteGuideAction('collection');
    refreshPanel();
  }, { pressed: petView === view })), button('Pet Armory', () => openScreen('Armory')),
    button('Giant Index', () => openJournal('Giant Index')), button(chromaticIndex, () => openJournal(chromaticIndex))));
  if (petView === 'Fusion') {
    renderFusion(area);
    panel.append(area);
    return;
  }
  const inventory = petView === 'Inventory';
  const discovered = new Set(progress.discovered);
  const variantDiscoveries = new Set(progress.variantDiscoveries);
  const gallery = galleriesById.get(selectedGallery);
  const ownedBySpecies = new Map();
  if (!inventory) for (const pet of progress.inventory) {
    const owned = ownedBySpecies.get(pet.speciesId);
    if (owned) owned.push(pet);
    else ownedBySpecies.set(pet.speciesId, [pet]);
  }
  const filters = el('div', 'pv-filters pv-pet-filters');
  const search = el('input');
  search.type = 'search';
  search.placeholder = 'Name, family, habitat or rarity';
  search.value = query;
  search.setAttribute('aria-label', 'Search pets');
  search.dataset.focusKey = 'search-pets';
  search.addEventListener('input', () => { query = search.value; filterChanged(); });
  const searchLabel = el('label', 'pv-field');
  searchLabel.append(el('span', '', 'Search pets'), search);
  filters.append(searchLabel,
    select('Rarity', filterRarity, [['', 'All rarities'], ...PET_RARITIES.map(item => [item.id, item.label])], value => {
      filterRarity = value;
      filterChanged();
    }),
    select('Habitat', filterBiome, [['', 'All habitats'], ...allHabitats.map(item => [item.id, item.label])], value => {
      filterBiome = value;
      filterChanged();
    }),
    select('Generation', filterGeneration, [['', 'All generations'], ...GENERATIONS.map(item => [String(item.id), item.name])], value => {
      filterGeneration = value;
      filterChanged();
    }));
  const cards = el('div', 'pv-cards pv-inventory-cards');
  const results = statLine('');
  results.setAttribute('role', 'status');
  results.classList.add('pv-pet-results');
  const previous = button('Previous page', () => turnPage(-1), { key: 'pet-page-previous' });
  const next = button('Next page', () => turnPage(1), { key: 'pet-page-next' });
  const pageStatus = el('span', 'pv-pet-page-status');
  const pages = el('nav', 'pv-pet-pagination');
  pages.setAttribute('aria-label', 'Pet journal pages');
  pages.append(previous, pageStatus, next);
  let selecting = false;
  const selected = new Set();
  const selectionStatus = statLine('');
  const protect = button('Protect selected', () => void act({ type: 'protect-pets', petIds: [...selected] }), { disabled: true });
  const beginSelection = button('Select multiple', () => {
    selecting = !selecting;
    if (!selecting) selected.clear();
    beginSelection.textContent = selecting ? 'Cancel selection' : 'Select multiple';
    selectionStatus.hidden = protect.hidden = !selecting;
    refreshCards();
  });
  selectionStatus.hidden = protect.hidden = true;
  const bulkSelection = { ids: selected, update(refresh = true) {
    selectionStatus.textContent = `${selected.size}/64 selected`;
    protect.disabled = !selected.size;
    if (refresh) refreshCards();
  } };
  if (inventory) {
    filters.append(select('Variant', filterVariant, [['', 'All variants'], ...VARIANTS.map(item => [item.id, item.name])], value => {
      filterVariant = value;
      filterChanged();
    }), select('Companion traits', inventoryTraitFilter, [['', 'Any trait'], ['giant', 'Giant Resonance'],
      ['metal', metallicAndChromatic], ['equipped', 'Equipped'], ['protected', 'Protected']], value => {
      inventoryTraitFilter = value;
      filterChanged();
    }), select('Sort pets', prefs.inventory.sort,
      [['power', 'Farming strength'], ['rarity', 'Rarity'], ['generation', 'Generation'], ['variant', 'Variant'], ['name', 'Name'], ['recent', 'Recently obtained']], value => {
        changePreference('inventory', 'sort', value);
        filterChanged();
      }));
    area.append(equippedTeam(facts), row(beginSelection, protect, selectionStatus));
  } else {
    area.append(renderGalleryHeader({ groups: galleryGroups, gallery, events: SEASONAL_EVENTS, selectedMonth: selectedSeasonMonth,
      counts: galleryCount(PETS, gallery, selectedSeasonMonth, discovered, variantDiscoveries),
      onGallery: value => { selectedGallery = value; refreshGallery(); },
      onMonth: value => { selectedSeasonMonth = value; refreshGallery(); }, el, button }));
    if (gallery.kind === 'overview') appendCollectionTotals(area, discovered, variantDiscoveries);
    if (gallery.kind === 'seasonal') area.append(row(button('Seasonal quests', () => openJournal('Seasonal Museum'))));
    filters.append(
      select('Discovery', filterDiscovery, [['', 'Any discovery status'], ['known', 'Discovered'], ['missing', 'Undiscovered']], value => {
        filterDiscovery = value;
        filterChanged();
      }),
      select('Ownership', filterOwnership, [['', 'Any ownership status'], ['owned', 'In inventory'],
        ['favorite', 'Favorites'], ['locked', 'Locked']], value => {
        filterOwnership = value;
        filterChanged();
      }),
      select('Sort collection', collectionOrder,
        [['catalog', 'Catalog order'], ['rarity', 'Highest rarity'], ['power', 'Highest base power'], ['name', 'Name']], value => {
          collectionOrder = value;
          filterChanged();
        }));
  }
  area.append(filters, results, pages, cards);
  panel.append(area);

  function filterChanged() {
    petPages.Inventory = petPages.Collection = 1;
    refreshCards();
  }

  function refreshGallery() {
    petPages.Collection = 1;
    refreshPanel();
  }

  function turnPage(step) {
    petPages[petView] += step;
    refreshCards();
    if (step === -1 && previous.disabled) next.focus();
    else if (step === 1 && next.disabled) previous.focus();
  }

  function refreshCards() {
    const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const matches = entry => (!filterGeneration || String(entry.species.generation) === filterGeneration) &&
      (!filterBiome || entry.habitat?.id === filterBiome) && (!filterRarity || entry.rarity.id === filterRarity) &&
      terms.every(term => entry.search.includes(term));
    const matching = inventory
      ? matchingOwnedPets(matches)
      : matchingCollection(matches, gallery, discovered, variantDiscoveries, ownedBySpecies);
    const limit = Math.max(1, Math.ceil(matching.length / petPageSize));
    const current = petPages[petView] = Math.max(1, Math.min(limit, petPages[petView]));
    const start = (current - 1) * petPageSize;
    const page = matching.slice(start, start + petPageSize);
    const displayed = page.length === 1 ? String(start + 1) : `${start + 1}–${start + page.length}`;
    const unit = inventory ? (matching.length === 1 ? 'pet' : 'pets') : 'species';
    results.textContent = matching.length ? `Showing ${displayed} of ${format(matching.length)} ${unit}` : 'No pets match these filters.';
    pages.hidden = limit === 1;
    pageStatus.textContent = 'Page ' + current + ' of ' + limit;
    previous.disabled = current === 1;
    next.disabled = current === limit;
    bulkSelection.update(false);
    cards.replaceChildren(...page.map(entry => inventory ? petEntry(entry.pet, true, selecting ? bulkSelection : null) :
      collectionEntry(entry, gallery, discovered, variantDiscoveries, ownedBySpecies.get(entry.species.id) || [])));
  }
  refreshCards();
}

function matchingOwnedPets(matches) {
  const sort = prefs.inventory.sort;
  const matching = [];
  for (const pet of progress.inventory) {
    if (inventoryTraitFilter === 'giant' && petForm(pet.variant).size !== 'giant' ||
        inventoryTraitFilter === 'metal' && !metalTrait(petForm(pet.variant)) ||
        inventoryTraitFilter === 'equipped' && !progress.equipped.includes(pet.id) ||
        inventoryTraitFilter === 'protected' && !pet.locked && !pet.favorite) continue;
    const entry = journalSpeciesById.get(pet.speciesId);
    const availableEntry = pet.nickname && entry ? { ...entry, search: `${entry.search} ${pet.nickname.toLowerCase()}` } : entry;
    if (availableEntry && matches(availableEntry) && (!filterVariant || pet.variant === filterVariant)) {
      const power = sort === 'power' ? petCombatStats(pet, progress).farmingPower : 0;
      matching.push({ ...entry, pet, power });
    }
  }
  const selectors = {
    power: (a, b) => b.power - a.power,
    rarity: (a, b) => b.rarity.points - a.rarity.points,
    generation: (a, b) => (b.species.generation || 0) - (a.species.generation || 0),
    variant: (a, b) => VARIANTS.indexOf(variantById.get(b.pet.variant)) - VARIANTS.indexOf(variantById.get(a.pet.variant)),
    name: (a, b) => describePet(a.pet).localeCompare(describePet(b.pet)),
    recent: (a, b) => b.pet.obtainedAt - a.pet.obtainedAt
  };
  const compare = selectors[sort] || selectors.power;
  matching.sort((a, b) => Number(b.pet.favorite) - Number(a.pet.favorite) || compare(a, b));
  if (prefs.inventory.showDuplicates) return matching;
  const seen = new Set();
  return matching.filter(({ pet }) => {
    const key = pet.speciesId + ':' + pet.variant;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function matchingCollection(matches, gallery, discovered, variantDiscoveries, ownedBySpecies) {
  const matching = journalSpecies.filter(entry => {
    const { species } = entry;
    if (!matches(entry) || !inGallery(species, gallery, selectedSeasonMonth)) return false;
    if (filterDiscovery && galleryDiscovery(species, gallery, discovered, variantDiscoveries) !== (filterDiscovery === 'known')) return false;
    return !filterOwnership || ownedBySpecies.get(species.id)?.some(pet =>
      (!gallery.appearances || gallery.appearances.includes(pet.variant)) && (filterOwnership === 'owned' || pet[filterOwnership]));
  });
  const selectors = {
    rarity: (a, b) => b.rarity.points - a.rarity.points,
    power: (a, b) => b.species.power - a.species.power,
    name: (a, b) => a.species.name.localeCompare(b.species.name)
  };
  if (selectors[collectionOrder]) matching.sort(selectors[collectionOrder]);
  return matching;
}

function renderFusion(area) {
  const choices = fusionOptions(progress);
  area.append(el('p', 'pv-summary', 'Fuse three eligible duplicates. Equipped, locked and favorited companions are protected.'));
  if (fusionScholarReward(progress)) area.append(statLine('Fusion Scholarship · earn 1 Crystal per successful fusion.'));
  for (const plan of choices) {
    const card = el('article', 'pv-card');
    const before = petCombatStats(plan.consumed[0], progress);
    const after = petCombatStats(plan.result, progress);
    const preview = `${format(before.damage)} → ${format(after.damage)} damage/hit · ${format(before.attackRate)} → ${format(after.attackRate)} hits/s`;
    card.append(el('h3', '', describePet(plan.result)), el('p', 'pv-summary',
      plan.consumed.map(pet => describePet(pet) + ' #' + pet.id.replace('pet-', '')).join(' · ')),
    statLine(preview),
    button('Review fusion', () => {
      const dialog = el('dialog', 'pv-dialog');
      dialog.append(el('h2', '', 'Fuse into ' + describePet(plan.result) + '?'),
        el('p', 'pv-summary', 'These companions will be consumed.'),
        statLine(preview),
        ...plan.consumed.map(pet => el('p', 'pv-summary', describePet(pet) + ' #' + pet.id.replace('pet-', ''))),
        row(button('Cancel', () => dialog.close()), button('Confirm fusion', () => {
          dialog.close();
          void act({ type: 'fuse', petIds: plan.petIds, confirm: true });
        }, { primary: true })));
      dialog.addEventListener('close', () => dialog.remove(), { once: true });
      root.append(dialog);
      dialog.showModal();
    }));
    area.append(card);
  }
  if (!choices.length) area.append(statLine('Hatch more duplicates or unequip and unlock pets you want to fuse.'));
}

function updateFarmSettings(settings) {
  return act({ type: 'farm-settings', settings });
}

function upgradeStoneBalances() {
  const balances = el('dl', 'pv-workshop-stats');
  balances.setAttribute('aria-label', 'Upgrade stone balances');
  for (const [stone, label] of Object.entries(STONE_NAMES)) {
    const value = metric(balances, label, format(stoneBalance(progress, stone)));
    value.dataset.stone = stone;
  }
  return balances;
}

function updateOpenStoneBalances() {
  for (const total of panel.querySelectorAll('[data-stone]')) {
    total.textContent = format(stoneBalance(progress, total.dataset.stone));
  }
}

function renderFarming() {
  const settings = farmSettings(progress);
  const area = section('Crystal farming');
  const summary = el('p', 'pv-summary');
  const stats = el('dl', 'pv-workshop-stats');
  const active = metric(stats, 'Active Pets');
  const crystals = metric(stats, 'Crystals Destroyed');
  const incomeValue = metric(stats, 'Gold Per Second');
  const unlocked = FARM_AREAS.filter(item => canFarmArea(progress, item.id));
  const favorites = new Set(progress.favoriteFarmAreas);
  const ordered = [...unlocked].sort((first, second) => Number(favorites.has(second.id)) - Number(favorites.has(first.id)));
  const assign = button('Assign Pets Here', () => void act({ type: 'assign-farm-here' }), { primary: true });
  farmChoice = unlocked.some(item => item.id === farmChoice) ? farmChoice : settings.area || unlocked[0].id;
  const favoriteButton = button(favorites.has(farmChoice) ? 'Remove favorite' : 'Favorite field', () =>
    void act({ type: 'favorite-farm-field', id: farmChoice }));
  area.append(summary, statLine(prefs.workshop.moveWhileFarming ? 'Movement stays on while Farming is open.' : 'Movement is paused while Farming is open.'), stats,
    upgradeStoneBalances(), el('p', 'pv-summary', 'Every crystal takes several strikes. Keep an eye on its health bar to see how your team is doing.'),
    checkbox('Move while Farming is open', prefs.workshop.moveWhileFarming, value => {
      changePreference('workshop', 'moveWhileFarming', value);
      refreshPanel();
    }), row(assign,
    button('Recall All Pets', () => updateFarmSettings({ area: null, enabled: false })),
    button('Follow Player', () => updateFarmSettings({ area: null, enabled: true }))),
  select('Change farming area', farmChoice, ordered.map(item => [item.id, (favorites.has(item.id) ? '★ ' : '') + item.label]), id => {
    farmChoice = id;
    refreshPanel();
  }),
  row(button('Assign selected area', () => updateFarmSettings({ area: farmChoice, enabled: true })), favoriteButton),
  checkbox('Automatic Crystal Targeting', settings.enabled, enabled => updateFarmSettings({ enabled })),
  checkbox('Prioritize Special Crystals', settings.preferSpecial, preferSpecial => updateFarmSettings({ preferSpecial })),
  select('Target priority', settings.policy, FARM_PRIORITIES.map(item => [item.id, item.label]), policy => updateFarmSettings({ policy })));
  for (const reward of progress.minedGiants?.pending || []) {
    const species = speciesById.get(reward.speciesId);
    if (species) area.append(row(statLine(`Giant ${species.name} is waiting for a free inventory slot.`),
      button('Collect Giant', () => void act({ type: 'claim-mined-giant', id: reward.id }), { label: 'Collect Giant ' + species.name })));
  }
  const giantLuck = giantCrystalChance(progress.upgrades);
  area.append(statLine(`Giant Crystal · ${formatHatchChance(giantLuck.weight, giantLuck.total)} per eligible mined respawn (Level 3+ fields)`));
  const field = FARM_AREAS.find(item => item.id === farmChoice);
  const luck = crystalResearchLuck(progress);
  const odds = crystalRespawnOdds(progress.upgrades.specialCrystalLuck, canSpawnExotic(progress),
    field?.id === 'chromatic-paradise' ? progress.upgrades.chromaticCrystalLuck : 0, luck);
  area.append(disclosure('respawn-odds', 'Crystal respawn chances', el('p', 'pv-summary',
    'When your team earns the break · ' + percent.format(odds.gleam) + ' Gleam · ' +
    (odds.exotic ? percent.format(odds.exotic) + ' Exotic' : 'Exotic unlocks at Level 4 or after a rebirth') + '.' +
    (luck.metallic ? ' Eligible Quartz and Chromatic sites in advanced fields have a ' + percent.format(luck.metallic) + ' Chrome formation chance.' : ''))));
  const locked = FARM_AREAS.filter(item => !canFarmArea(progress, item.id));
  if (locked.length) area.append(...locked.map(field => statLine(field.label + ' unlocks at Level ' + field.level +
    (field.rebirths ? ' after ' + field.rebirths + ' rebirth' : ''))));
  area.append(el('p', 'pv-summary', magnetStats(progress).remote ? 'Remote magnet collects drops from your assigned field.' :
    'Buy Remote Magnet to collect Gold while your team works in a different field.'),
  row(button('Magnet upgrades', () => { upgradeView = 'Farming'; openScreen('Upgrades'); }),
    button('Crystal Research', () => { upgradeView = 'Research'; researchView = 'Crystals'; openScreen('Upgrades'); })));
  const buffSection = section('Crystal Buffs', 'Earn charges through farming and exploration. Activate one buff at a time.');
  const buffStatus = statLine('');
  const buffs = new Map();
  const cards = el('div', 'pv-cards');
  for (const buff of CRYSTAL_BUFFS) {
    const card = el('article', 'pv-card');
    const charges = statLine('');
    const activate = button('Activate', () => void act({ type: 'activate-crystal-buff', id: buff.id }),
      { label: 'Activate ' + buff.name, disabled: true });
    card.append(el('h3', '', buff.name), el('p', 'pv-summary', buff.description), statLine(buff.metric), charges, activate);
    buffs.set(buff.id, { charges, activate });
    cards.append(card);
  }
  buffSection.append(buffStatus, cards);
  farmingControls = { summary, active, crystals, income: incomeValue, assign, buffStatus, buffs };
  panel.append(area, buffSection);
}

function renderArmory() {
  const position = world?.getPosition();
  const facts = progression(progress);
  const visit = nearBlacksmith(position);
  const area = section('Pet Armory', visit ? 'You’re at the Sunstep Blacksmith.' : 'Visit the Sunstep Blacksmith in the meadow to craft your selections.');
  const selected = progress.inventory.find(pet => pet.id === progress.equipped[0]) || progress.inventory[0];
  area.append(row(button('Customize companion', () => selected && inspectPet(speciesById.get(selected.speciesId), [selected.variant], selected.variant, selected)),
    button('Armory research', () => { upgradeView = 'Research'; researchView = 'Armory'; openScreen('Upgrades'); }),
    ...(!visit && (visibleBiome || 'meadow') === 'meadow' ? [button('Mark the Blacksmith', () => { smithWaypoint = true; closeMenu(); })] : [])),
  select('Armory collection', armoryCollection, ARMORY_COLLECTIONS.map(item => [item.id, item.label]), value => {
    armoryCollection = value;
    refreshPanel();
  }));
  const cards = el('div', 'pv-cards');
  for (const item of ARMORY_ITEMS.filter(item => item.collection === armoryCollection)) {
    const card = el('article', 'pv-card');
    const plan = craftStatus(progress, item, { level: facts.level, position, speciesById });
    const sample = [...(selected ? [selected] : []), ...progress.inventory].find(pet => canWear(item, speciesById.get(pet.speciesId), pet));
    const cost = Object.entries(item.cost).map(([key, value]) => `${format(value)} ${currencyNames[key]}`).join(' · ');
    const bonusLabels = { damage: 'damage', rate: 'attack rate', speed: 'travel speed', gold: 'Gold from earned breaks' };
    card.append(el('h3', '', item.name), statLine(item.kind === 'equipment' ? 'Stat equipment' : 'Cosmetic'),
      el('p', 'pv-summary', item.description), statLine(cost), statLine(plan.message));
    if (item.bonuses) card.append(statLine(Object.entries(item.bonuses).map(([id, value]) => `+${percent.format(value)} ${bonusLabels[id]}`).join(' · ')));
    card.append(row(button('Preview', () => inspectPet(speciesById.get(sample.speciesId), [sample.variant], sample.variant, sample, item),
      { label: 'Preview ' + item.name, disabled: !sample }), button('Craft', () => void act({ type: 'armoryCraft', itemId: item.id }),
      { label: 'Craft ' + item.name, disabled: !plan.available, primary: true })));
    cards.append(card);
  }
  area.append(cards);
  const presets = section('Wardrobe presets', 'Save up to three gear layouts. Applying one replaces your currently fitted cosmetics and equipment.');
  for (const slot of ARMORY_PRESET_SLOTS) {
    const preset = progress.armory.presets[slot];
    const size = preset ? Object.keys(preset.loadouts).length : 0;
    const save = () => void act({ type: 'armorySavePreset', slot });
    const clear = () => void act({ type: 'armoryDeletePreset', slot });
    presets.append(el('h3', '', 'Preset ' + slot), statLine(preset ? `${size} ${size === 1 ? 'companion' : 'companions'} with fitted gear` : 'Empty slot'),
      row(button(preset ? 'Replace' : 'Save current gear', save, { label: 'Save wardrobe preset ' + slot }),
        button('Apply', () => void act({ type: 'armoryApplyPreset', slot }), { label: 'Apply wardrobe preset ' + slot, disabled: !preset }),
        button('Clear', clear, { label: 'Clear wardrobe preset ' + slot, disabled: !preset })));
  }
  panel.append(area, presets);
}

const researchUi = { el, section, row, button, statLine, select, format, percent, petPortrait, metric };

function renderShinyShop() {
  panel.append(renderRarityShop(researchUi, {
    site: RARITY_SHOP_SITE, progress, level: progression(progress).level, position: world?.getPosition(),
    odds: hatchOdds(progress, EGGS[0].id).variants,
    async onMark() {
      if (visibleBiome && !await travelTo('meadow')) return;
      researchWaypoint = { ...RARITY_SHOP_SITE, areaId: undefined };
      closeMenu();
    },
    onBuy: id => void act({ type: 'upgrade', id }), onHatch: () => openScreen('Hatch')
  }));
}

function openResearch(group) {
  researchView = group;
  upgradeView = 'Research';
  openScreen('Upgrades');
}

function openResearchNpc(id, talk = false) {
  selectedNpc = id;
  if (talk) {
    researchWaypoint = null;
    void act({ type: 'research-hub', npcId: id, step: 'talk' });
  }
  openScreen('Research Hub');
}

async function routeToResearchNpc(npc) {
  return routeToSite(npc, npc.name + ' · ' + npc.label);
}

async function routeToSite(site, label = site.label) {
  const location = biomeAt(world?.getPosition())?.id || 'meadow';
  if (location !== site.areaId && !await travelTo(site.areaId)) return;
  researchWaypoint = { ...site, areaId: site.areaId === 'meadow' ? undefined : site.areaId, label };
  closeMenu();
}

function renderResearchHub() {
  nextResearchRefresh = null;
  const directory = button('All researchers and merchants', () => { selectedNpc = ''; refreshPanel({ resetScroll: true }); });
  const npc = researchNpcsById.get(selectedNpc);
  if (!npc) {
    panel.append(renderResearchDirectory(researchUi, { introduced: progress.researchHub?.introduced, onSelect: openResearchNpc }));
    return;
  }
  panel.append(directory);
  const view = researchNpcView(progress, npc.id, { now: currentSeasonTime(), level: progression(progress).level,
    speciesById, metrics: collectionMetrics(progress), position: world?.getPosition() });
  if (!view) return;
  if (view.resetAt > currentSeasonTime()) nextResearchRefresh = view.resetAt;
  const shortcuts = {
    'giant-pet-researcher': [['Giant Index', () => openJournal('Giant Index')], ['Giant Research', () => openResearch('Giant')]],
    'metallic-specialist': [['Metallic Index', () => openJournal('Metallic Index')], [chromaticIndex, () => openJournal(chromaticIndex)], [materialResearch, () => openResearch('Metallic')]],
    'pet-fusion-scientist': [['Fusion', () => { petView = 'Fusion'; openScreen('Pets'); }]],
    'upgrade-merchant': [['Workshop upgrades', () => { upgradeView = 'All'; openScreen('Upgrades'); }]],
    'endgame-merchant': [['Giant Nursery', () => { eggView = 'giant'; openScreen('Hatch'); }]],
    'collection-master': [['Collection', () => { petView = 'Collection'; openScreen('Pets'); }], ['Milestones', () => openJournal('Milestones')]]
  }[npc.id] || [];
  panel.append(renderResearchNpc(researchUi, { view, speciesById, upgradesById, shortcuts, nextRefresh: nextResearchRefresh,
    canRoute: worldReady && canEnterBiome(progress, npc.areaId), onRoute: () => void routeToResearchNpc(npc),
    onAction: (step, id) => void act({ type: 'research-hub', npcId: npc.id, step, id }) }));
}

function metric(list, label, value = '') {
  const item = el('div');
  const total = el('dd', '', value);
  item.append(el('dt', '', label), total);
  list.append(item);
  return total;
}

function renderGenerator() {
  const plan = generatorPlan(progress);
  const area = section(plan.machine);
  const status = el('p', 'pv-summary');
  const meter = el('progress', 'pv-progress');
  meter.setAttribute('aria-label', 'Stored generator energy');
  const stats = el('dl', 'pv-workshop-stats');
  metric(stats, 'Generation', String(progression(progress).generation));
  metric(stats, 'Generation Speed', plan.speed + ' energy/s');
  const energy = metric(stats, 'Stored Energy');
  const total = metric(stats, 'Energy Produced');
  const field = metric(stats, 'Current Farming Area');
  const active = metric(stats, 'Active Pets');
  const income = metric(stats, 'Gold Per Second');
  metric(stats, 'Generator Upgrade Level', String(plan.upgradeRanks));
  metric(stats, 'Cost Per Charge', plan.threshold / 1000 + ' energy');
  const start = button('Start Cranking', () => void setCranking(true), { primary: true });
  const egg = eggsById.get(plan.eggId);
  const claim = button('Hatch Charged Egg', () => void act({ type: 'generatorClaim', eggId: plan.eggId }), { primary: true });
  const unlocked = generatorEggs(progress);
  area.append(status, meter, stats, start,
    select('Generator egg', plan.eggId, unlocked.map(item => [item.id, item.name]), eggId => void act({ type: 'generatorSelect', eggId })),
    statLine('A full charge hatches one ' + egg.name + ' for ' + generatorEggCost(egg) + ' Gold.'), claim,
    button('Generator upgrades', () => { upgradeView = 'Generator'; openScreen('Upgrades'); }));
  if (plan.nextMachine) area.append(statLine(plan.nextMachine.name + ' unlocks at Level ' + plan.nextMachine.level +
    (plan.nextMachine.rebirths ? ' after rebirth.' : '.')));
  generatorControls = { meter, start, status, energy, total, field, active, income, claim };
  panel.append(area);
}

function renderUpgrades() {
  const facts = progression(progress);
  const researchTitle = researchView === 'Metallic' ? materialResearch :
    Object.values(SPECIAL_RESEARCH_SITES).find(site => site.group === researchView)?.label;
  const area = section(upgradeView === 'Research' ? researchTitle || researchView + ' Research' : 'Meadow workshop');
  const stats = magnetStats(progress);
  const precise = value => Number(value.toFixed(2));
  const sources = el('div');
  sources.append(el('p', 'pv-summary', 'Your team earns Mythical Stones from every crystal it breaks. Exotic and Giant formations also give Chromatic Stones. Every crystal in Chromatic Paradise gives a Chromatic Stone.'),
    button('Travel to Chromatic Paradise', () => void travelTo(CHROMATIC_STONE_REGION), { disabled: !worldReady }));
  area.append(upgradeStoneBalances(), disclosure('upgrade-stone-sources', 'Where to earn upgrade stones', sources));
  if (self && !progress.upgradeStones) area.append(statLine('This private room needs the current Petverse server for upgrade stones.'));
  if (upgradeView !== 'Research') {
    area.append(statLine('Magnet · ' + precise(stats.radius) + ' m range · ' + precise(stats.speed) + ' attraction speed'));
  }
  area.append(row(...['All', 'Farming', 'Generator', 'Research'].map(view => button(view, () => { upgradeView = view; refreshPanel(); },
      { label: view + ' upgrades only', pressed: view === upgradeView }))));
  area.append(button('Shiny Upgrade Shop', () => openScreen('Shiny Shop')));
  if (upgradeView === 'Research') {
    const groups = [...new Set(UPGRADES.filter(item => item.group && !item.shop).map(item => item.group))];
    area.append(select('Research collection', researchView, groups.map(group =>
      [group, group === 'Metallic' ? materialResearch : group]), value => {
      researchView = value;
      refreshPanel();
    }));
  }
  const magnetStatsKeys = { magnetRange: ['radius', ' m pickup range'], magnetSpeed: ['speed', ' attraction speed'], magnetEfficiency: ['efficiency', ' reward multiplier'],
    ascensionReach: ['radius', ' m pickup range'], ascensionYield: ['efficiency', ' reward multiplier'] };
  const cards = el('div', 'pv-cards');
  const generatorIds = new Set(GENERATOR_UPGRADES.map(upgrade => upgrade.id));
  const farmingIds = new Set(['petDamage', 'attackRate', 'petSpeed', 'specialCrystalLuck', 'remoteMagnet', 'autoCollect', 'harvest']);
  for (const upgrade of UPGRADES) {
    if (upgrade.shop || (upgradeView === 'Research' ? upgrade.group !== researchView : upgrade.group)) continue;
    if (upgradeView === 'Generator' && !generatorIds.has(upgrade.id)) continue;
    if (upgradeView === 'Farming' && !farmingIds.has(upgrade.id) && !magnetStatsKeys[upgrade.id] && !upgrade.id.startsWith('magnet')) continue;
    const rank = progress.upgrades[upgrade.id] || 0;
    const cost = rank < upgrade.costs.length ? stoneCostForUpgrade(upgrade, rank) : undefined;
    const card = el('article', 'pv-card');
    card.append(el('h3', '', upgrade.name), el('p', 'pv-summary', upgrade.description),
      statLine('Rank ' + rank + '/' + upgrade.costs.length));
    const stat = magnetStatsKeys[upgrade.id];
    if (stat && cost !== undefined) {
      const next = magnetStats({ ...progress, upgrades: { ...progress.upgrades, [upgrade.id]: rank + 1 } });
      card.append(el('p', 'pv-summary', 'Next rank gives ' + precise(next[stat[0]]) + stat[1] + '.'));
    }
    if (upgrade.id === 'variantLuck') {
      const current = hatchOdds(progress, EGGS[0].id).variants;
      const next = cost === undefined ? null : hatchOdds({ ...progress, upgrades: { ...progress.upgrades, variantLuck: rank + 1 } }, EGGS[0].id).variants;
      const values = el('dl', 'pv-workshop-stats');
      for (const { id, label } of HATCH_VARIANT_GROUPS) {
        if (id === 'giant') continue;
        const chance = variantChanceLabel(current, id);
        metric(values, label, next ? `${chance} → ${variantChanceLabel(next, id)}` : chance);
      }
      card.append(values);
    }
    const combatMeasures = { petDamage: ['damage', ' base damage per hit'], attackRate: ['attackRate', ' hits/s'], petSpeed: ['moveSpeed', ' m/s'] };
    const measure = combatMeasures[upgrade.id];
    const first = measure && progress.inventory.find(pet => progress.equipped.includes(pet.id));
    if (first && cost !== undefined) {
      const current = petCombatStats(first, progress)[measure[0]];
      const next = petCombatStats(first, { ...progress, upgrades: { ...progress.upgrades, [upgrade.id]: rank + 1 } })[measure[0]];
      card.append(statLine(`${describePet(first)} · ${format(current)} → ${format(next)}${measure[1]} (+${percent.format((next - current) / current)})`));
    }
    if (generatorIds.has(upgrade.id) && cost !== undefined) {
      const next = generatorPlan({ ...progress, upgrades: { ...progress.upgrades, [upgrade.id]: rank + 1 } });
      card.append(statLine(`Next rank · ${next.speed} energy/s · ${next.capacity / 1000} stored · ${next.threshold / 1000} per charge`));
    }
    const discoveryCount = upgrade.family ? researchDiscoveries(progress, upgrade.family) : 0;
    const variantLock = variantResearchLock(progress, upgrade, speciesById);
    if (upgrade.group) {
      const display = value => ['material', 'giant-resonance'].includes(upgrade.research) ? variantResearchPreview(upgrade, value) :
        upgrade.research === 'crystal' ? crystalResearchPreview(upgrade.id, value) : researchBonus(upgrade, value);
      card.append(statLine('Current bonus ' + display(rank)));
      if (cost !== undefined) card.append(statLine('Next rank ' + display(rank + 1)));
    }
    if (cost) card.append(statLine(formatStoneCost(cost, format)));
    if (cost === undefined) card.append(statLine('Fully upgraded'));
    else if (facts.level < upgrade.level) card.append(statLine('Unlocks at Level ' + upgrade.level));
    else if (upgrade.rebirths > facts.rebirths) card.append(statLine('Unlocks after rebirth'));
    else if (armoryUpgradeLock(progress, upgrade)) card.append(statLine(armoryUpgradeLock(progress, upgrade)));
    else if (variantLock) card.append(statLine(variantLock));
    else if (upgrade.family && discoveryCount < upgrade.discoveries) {
      card.append(statLine('Discover ' + upgrade.discoveries + ' ' + upgrade.group.toLowerCase() +
        ' companions (' + discoveryCount + '/' + upgrade.discoveries + ')'));
    }
    else {
      card.append(button('Buy upgrade', () => act({ type: 'upgrade', id: upgrade.id }),
        { primary: true, label: 'Buy ' + upgrade.name, disabled: stoneBalance(progress, cost.stone) < cost.amount }));
    }
    cards.append(card);
  }
  area.append(cards);
  panel.append(area);
}

function openJournal(view) {
  journalView = view;
  openScreen('Journal');
  if (view === 'Quests') panel.querySelector('[data-focus-key="quest-heading"]')?.focus();
}

function currentSeasonTime() {
  return self ? online.currentSeasonTime() : Date.now();
}

function refreshSeasonMuseum() {
  if (screen === 'Journal' && journalView === 'Seasonal Museum' &&
      seasonalAccess !== seasonKey(progress, currentSeasonTime())) refreshPanel();
  if (screen === 'Research Hub' && nextResearchRefresh && currentSeasonTime() >= nextResearchRefresh) refreshPanel();
}

function renderJournal() {
  const scores = collectionMetrics(progress);
  const area = section('Meadow journal', format(scores.collectionScore) + ' collection points · Generation ' + scores.generation);
  area.append(row(...['Milestones', 'Quests', 'Rebirth Cave', 'Leaderboards', 'Seasonal Museum', 'Giant Index', 'Metallic Index', chromaticIndex, 'Shiny Index'].map(view =>
    button(view, () => openJournal(view), { pressed: view === journalView }))));
  area.append(button('Researchers and merchants', () => { selectedNpc = ''; openScreen('Research Hub'); }));
  panel.append(area);
  if (journalView === 'Quests') {
    const quests = questJournal(progress);
    questLogAccess = questAccessKey(quests);
    panel.append(renderQuestJournal({ el, button }, {
      quests, activeQuest: progress.story?.activeQuest, format,
      characterName: id => storyCharacters.get(id)?.name,
      onAccept: questId => void act({ type: 'quest-accept', questId }),
      onTrack: questId => void act({ type: 'quest-pin', questId: progress.story?.activeQuest === questId ? null : questId }),
      onClaim: questId => void act({ type: 'quest-claim', questId })
    }));
  }
  else if (journalView === 'Rebirth Cave') renderRebirth();
  else if (journalView === 'Leaderboards') renderRanks(scores);
  else if (journalView === 'Giant Index') renderCompleteGiantIndex();
  else if (journalView === chromaticIndex || journalView === 'Shiny Index') renderFormIndex(journalView);
  else if (journalView === 'Statistics') renderStatistics(scores);
  else if (journalView === 'Metallic Index') {
    panel.append(button('View all 100 Metallic finishes', () => openForge('collection'), { primary: true }));
    const known = new Set(progress.variantDiscoveries);
    panel.append(...renderVariantIndex(researchUi, {
      progress, index: discoveryIndex(progress, speciesById), filter: metalIndexTier, speciesById, variantById,
      variantsFor: id => VARIANTS.filter(form => known.has(id + ':' + form.id)),
      odds: hatchOdds(progress, EGGS[0].id).variants,
      achievements: achievementStatus(progress).filter(item => item.id === 'metal-index-complete'),
      onResearch: () => openResearch('Metallic'), onTrack: () => openResearchNpc('metallic-specialist'),
      onVariant: () => openJournal('Giant Index'), onClaim: achievementId => void act({ type: 'claim', achievementId }),
      onFilter(value) {
        metalIndexTier = value;
        refreshPanel();
      },
      onInspect(pet, variants) {
        const owned = progress.inventory.find(item => item.speciesId === pet.id && variants.includes(item.variant));
        inspectPet(pet, variants, owned?.variant || variants[0], owned);
      }
    }));
  }
  else if (journalView === 'Seasonal Museum') {
    const now = currentSeasonTime();
    seasonalAccess = seasonKey(progress, now);
    panel.append(renderSeasonMuseum({ el, button }, {
      progress, now, selectedMonth: selectedSeason, online: Boolean(self), speciesById, canTravel: worldReady,
      level: progression(progress).level,
      onMonth(month) { selectedSeason = month; refreshPanel(); },
      onAction: action => void act(action),
      onTravel: id => void travelTo(id),
      onInspect(id) {
        const species = speciesById.get(id);
        const owned = progress.inventory.find(pet => pet.speciesId === id);
        const variants = VARIANTS.filter(form => progress.variantDiscoveries.includes(id + ':' + form.id)).map(form => form.id);
        if (species && variants.length) inspectPet(species, owned ? [owned.variant] : variants, owned?.variant || variants[0], owned);
      }
    }));
  }
  else renderMilestones(scores);
}

function renderStatistics(scores) {
  const area = section('Adventure statistics');
  const list = el('dl', 'pv-workshop-stats');
  for (const [id, label] of Object.entries(rankingMetrics)) {
    if (Number.isFinite(scores[id])) metric(list, label, format(scores[id]));
  }
  area.append(list);
  panel.append(area);
}

function renderFormIndex(title) {
  const chromatic = title === chromaticIndex;
  const matches = variant => chromatic ? isChromaticMaterial(petForm(variant).material) : petForm(variant).shiny;
  const inventory = progress.inventory.filter(pet => matches(pet.variant));
  const entries = appearanceCatalog(PETS, progress.variantDiscoveries, matches, chromatic ? progress.chromaticDiscoveredAt : undefined);
  const available = entries.filter(({ species, discovery }) => !species.giantExclusive || discovery);
  panel.append(renderAppearanceIndex({ el, button, row, section, format, select, petPortrait }, {
    title, entries: available, ownedCount: inventory.length, owned: new Map(inventory.map(pet => [pet.speciesId, pet])),
    silhouetteVariant: chromatic ? 'chromatic' : 'shiny', state: indexState[title],
    onInspect: (species, variants, pet) => inspectPet(species, variants, pet?.variant || variants[0], pet),
    dateLabel: value => saveDate.format(value)
  }));
}

function renderCompleteGiantIndex() {
  const known = new Set(progress.variantDiscoveries);
  const index = discoveryIndex(progress, speciesById);
  const giants = new Map();
  const awakenable = new Map();
  for (const pet of progress.inventory) {
    const group = petForm(pet.variant).size === 'giant' ? giants : awakenable;
    if (!group.has(pet.speciesId)) group.set(pet.speciesId, pet);
  }
  const rewardEntries = achievementStatus(progress).filter(item => ['giant-index-five', 'giant-resonance-complete'].includes(item.id));
  const intro = section('Giant Index', `${format(index.giants.size)} of ${format(PETS.length)} Giant species registered · ${index.exclusive.size}/${GIANT_PETS.length} Aetherwatch exclusives`);
  intro.classList.add('pv-giant-index-intro');
  intro.append(el('p', 'pv-summary', 'Choose any pet to see its Giant form in 3D. You can awaken an owned pet from your inventory.'),
    row(button('Giant research', () => openResearch('Giant'), { primary: true }),
      button('Find Dr. Lark', () => openResearchNpc('giant-pet-researcher')),
      button(chromaticIndex, () => openJournal(chromaticIndex), { label: 'Switch to ' + chromaticIndex })),
    statLine(`Resonance · +${percent.format(giantPulse(petForm('giant'), progress.upgrades))} damage on every fourth landed crystal hit.`));
  const grid = renderGiantIndex(researchUi, {
    catalog: giantCatalog, registered: index.giants, owned: giants, state: giantIndexState,
    onPreview(pet) {
      const owned = giants.get(pet.id);
      const variants = ['giant', ...VARIANTS.filter(form => form.id !== 'giant' && form.size === 'giant' &&
        known.has(`${pet.id}:${form.id}`)).map(form => form.id)];
      inspectPet(pet, variants, owned?.variant || 'giant', owned, null, { giantIndex: true, awakeningPet: awakenable.get(pet.id) });
    }
  });
  const rewards = el('div', 'pv-cards');
  for (const item of rewardEntries) {
    const card = el('article', 'pv-card');
    card.append(el('h3', '', item.name), statLine(`${item.current}/${item.target} · ${item.reward} Ascension`),
      button(item.isClaimed ? 'Claimed' : 'Claim reward', () => void act({ type: 'claim', achievementId: item.id }),
        { label: 'Claim ' + item.name, disabled: !item.isReady }));
    rewards.append(card);
  }
  panel.append(intro, grid, disclosure('giant-index-rewards', 'Collection rewards', rewards));
}

function renderMilestones(scores) {
  const generations = section('Generations', 'Grow your collection and rebirth at the cave to unlock later eggs.');
  for (const generation of generationStatus(progress)) {
    const card = el('article', 'pv-card');
    const bar = el('progress', 'pv-progress');
    bar.max = generation.total || 1;
    bar.value = generation.discovered;
    bar.setAttribute('aria-label', generation.name + ' collection completion');
    card.append(el('h3', '', generation.name), el('p', 'pv-summary', generation.description), bar,
      statLine(generation.discovered + ' of ' + generation.total + ' discovered · ' + percent.format(generation.discovered / bar.max) +
        ' · ' + (generation.unlocked ? 'Unlocked' : generation.rebirths + ' rebirths required')));
    generations.append(card);
  }
  const milestones = section('Achievements', format(scores.achievementPoints) + ' achievement points');
  for (const achievement of achievementStatus(progress)) {
    const card = el('article', 'pv-card');
    const bar = el('progress', 'pv-progress');
    bar.max = achievement.target;
    bar.value = Math.min(achievement.current, achievement.target);
    bar.setAttribute('aria-label', achievement.name + ' completion');
    card.append(el('h3', '', achievement.name), el('p', 'pv-summary', achievement.description), bar,
      statLine(Math.min(achievement.current, achievement.target) + '/' + achievement.target));
    if (achievement.isClaimed) card.append(el('p', 'pv-summary', 'Reward claimed'));
    else card.append(button('Claim ' + achievement.reward + ' Ascension', () => act({ type: 'claim', achievementId: achievement.id }),
      { label: 'Claim ' + achievement.name, primary: achievement.isReady, disabled: !achievement.isReady }));
    milestones.append(card);
  }
  panel.append(generations, milestones);
}

function isAtAltar(position = world?.getPosition()) {
  return Boolean(position && Math.hypot(position.x - REBIRTH_ALTAR.x, position.z - REBIRTH_ALTAR.z) <= REBIRTH_ALTAR.radius);
}

function renderRebirth() {
  const plan = rebirthPlan(progress);
  const { requirements, rewards } = plan;
  const area = section('Rebirth Altar', 'Follow the stone path to the southwest cave to bring your offering to the altar.');
  const old = collectionMetrics(progress);
  const stats = el('dl', 'pv-odds-list');
  for (const [label, value] of [
    ['Previous rebirths', plan.count], ['Required level', requirements.level], ['Gold offered', requirements.sunbeams],
    ['Crystals offered', requirements.crystals], ['Ascension earned', rewards.ascension], ['Generation after rebirth', rewards.generation]
  ]) stats.append(el('dt', '', label), el('dd', '', format(value)));
  area.append(stats, statLine('Permanent bonuses · +' + percent.format(rewards.resourceBonus) + ' gathering yield and +' + rewards.magnetBonus + ' m magnet range'),
    el('p', 'pv-summary', 'Pets, discoveries, XP and purchased upgrades stay with you.'));
  if (rewards.generation > old.generation) area.append(statLine('A new generation and the Ember Geode egg unlock with this rebirth.'));
  if (!isAtAltar()) area.append(statLine('Walk up to the altar to rebirth.'));
  else if (!plan.available) area.append(statLine('Meet the level and resource requirements for the next rebirth.'));
  area.append(button('Begin rebirth', () => confirmRebirth(plan), { primary: true, disabled: !plan.available || !isAtAltar() }));
  panel.append(area);
}

function confirmRebirth(plan) {
  const dialog = el('dialog', 'pv-dialog');
  dialog.append(el('h2', '', 'Offer resources at the altar?'),
    el('p', 'pv-summary', 'Spend ' + format(plan.requirements.sunbeams) + ' Gold and ' + format(plan.requirements.crystals) +
      ' Crystals. You keep your pets, discoveries and upgrades.'),
    row(button('Cancel', () => dialog.close()), button('Confirm rebirth', () => {
      dialog.close();
      void act({ type: 'rebirth', confirm: true });
    }, { primary: true })));
  dialog.addEventListener('close', () => dialog.remove(), { once: true });
  root.append(dialog);
  dialog.showModal();
}

function renderRanks(scores) {
  const area = section('Leaderboards', self ? 'Saved statistics from explorers in your current private meadow.' : 'Your score from this solo save. Join a private meadow to rank with friends.');
  area.classList.add('pv-rankings');
  area.append(select('Ranking', rankMetric, Object.entries(rankingMetrics), metric => {
    rankMetric = metric;
    rankState = undefined;
    refreshPanel();
    void updateLeaderboard();
  }), statLine('Your ' + rankingMetrics[rankMetric].toLowerCase() + ' · ' + format(scores[rankMetric])),
  row(button(document.fullscreenElement === panel ? 'Exit rankings fullscreen' : 'Fullscreen rankings', async () => {
    try {
      if (document.fullscreenElement === panel) await document.exitFullscreen();
      else await panel.requestFullscreen();
    } catch { showFeedback('Fullscreen rankings are unavailable in this browser.', { error: true }); }
    refreshPanel();
  }), button('Back to meadow', async () => {
    if (document.fullscreenElement === panel) await document.exitFullscreen();
    closeMenu();
    terrain.querySelector('canvas')?.focus();
  })));
  if (self) {
    const filter = el('label', 'pv-field');
    const search = el('input');
    search.type = 'search';
    search.value = rankFilter;
    search.dataset.focusKey = 'rank-filter';
    filter.append(el('span', '', 'Search ranked explorers'), search);
    const list = el('ol', 'pv-ranking-list');
    search.addEventListener('input', () => { rankFilter = search.value; paint(); });
    area.append(filter, button('Refresh rankings', updateLeaderboard), list);
    paint();

    function paint() {
      list.replaceChildren();
      if (!rankState || rankState.metric !== rankMetric || rankState.roomId !== room?.id) {
        list.append(el('li', 'pv-summary', 'Loading verified rankings…'));
      } else if (rankState.error) list.append(el('li', 'pv-summary', rankState.error));
      else {
        for (const [index, entry] of rankState.entries.entries()) {
          if (!entry.name.toLowerCase().includes(rankFilter.trim().toLowerCase())) continue;
          const item = el('li');
          item.append(el('small', '', String(index + 1)), el('span', '', entry.name), el('strong', '', format(entry.score)));
          list.append(item);
        }
        if (!list.childElementCount) list.append(el('li', 'pv-summary', 'No matching explorers.'));
      }
    }
  }
  panel.append(area);
}

async function updateLeaderboard() {
  if (!self || !room) return;
  const metric = rankMetric;
  const roomId = room.id;
  const revision = ++rankRevision;
  try {
    const result = await online.leaderboard(metric);
    if (revision === rankRevision && room?.id === roomId) rankState = { ...result, roomId };
  } catch (error) {
    if (revision === rankRevision && room?.id === roomId) rankState = { metric, roomId, error: error.message };
  }
  if (revision === rankRevision && screen === 'Journal' && journalView === 'Leaderboards') refreshPanel();
}

function renderSettings() {
  const area = section('Settings');
  const tabs = row(...settingGroups.map(group => button(group, () => {
    settingsGroup = group;
    refreshPanel();
  }, { pressed: settingsGroup === group })));
  tabs.classList.add('pv-settings-nav');
  area.append(tabs);
  const group = el('div', 'pv-settings-group');
  group.append(el('h3', '', settingsGroup));
  const gameSetting = (label, id, hint) => checkbox(label, progress.settings[id], value => toggleSetting({ [id]: value }), hint);
  const choice = (group, id, label, hint) => checkbox(label, (group === 'guide' ? guidePreferences() : prefs[group])[id], value => {
    changePreference(group, id, value);
    if (group === 'reveal') refreshPanel();
  }, hint);
  if (settingsGroup === 'Generation') {
    group.append(statLine('Hatch interval · ' + progression(progress).hatchInterval / 1000 + ' seconds'),
      gameSetting('Auto Equip Best', 'autoEquip', 'Choose the strongest pets when you hatch a companion.'),
      gameSetting('Lock Rare Pets', 'lockRare', 'Lock new rare pets and variants to protect them from trades.'));
    if (progress.upgrades.multiHatch) group.append(gameSetting('Multi-Hatch in auto mode', 'multiHatch', 'Attempt up to three eggs per paid hatch cycle.'));
    else group.append(el('p', 'pv-summary', 'Multi-Hatch is available at the workshop from Level 3.'));
    if (progress.upgrades.autoCollect) group.append(gameSetting('Auto Collect', 'autoCollect', 'Gather ready resources near your equipped team.'));
    else group.append(el('p', 'pv-summary', 'Auto Collect becomes available from Level 3.'));
    group.append(choice('reveal', 'animations', 'Generation animations'), choice('reveal', 'titaniumAnimation', 'Titanium discovery animation'),
      choice('reveal', 'skipCommon', 'Skip ordinary hatch animations'),
      choice('reveal', 'specialAnimations', 'Play rare discovery animations'),
      choice('reveal', 'results', 'Show generation results'), statLine(format(progress.stats.eggsHatched) + ' total hatched · ' +
        format(progress.stats.rareVariants) + ' rare variants'));
  } else if (settingsGroup === 'Stop rules') {
    for (const variant of VARIANTS.slice(1)) group.append(checkbox('Stop When ' + variant.name, progress.settings.stopVariants[variant.id],
      value => toggleSetting({ stopVariants: { [variant.id]: value } }),
      variant.id === 'shiny' ? 'When off, shiny pets do not stop a hatch session.' : undefined));
    group.append(gameSetting('Stop When a New Pet Is Discovered', 'stopOnNew'), gameSetting('Stop When a New Variant Is Discovered', 'stopOnNewVariant'),
      gameSetting('Stop When Inventory Is Full', 'stopOnFull', 'When off, a full habitat pauses hatching until you can resume.'),
      el('p', 'pv-summary', 'Auto-hatch always stops when you run out of Gold.'));
  } else if (settingsGroup === 'Notifications') {
    for (const variant of VARIANTS.slice(1)) group.append(choice('notifications', variant.id, variant.name + ' notifications'));
    group.append(choice('notifications', 'newPet', 'New species notifications'),
      choice('audio', 'enableRare', 'Notification sound'), choice('audio', 'enableTitanium', 'Titanium discovery sound'),
      slider('Notification volume', 'rare'));
  } else if (settingsGroup === 'Audio') {
    for (const [id, label] of Object.entries({
      master: 'Master volume', music: 'Music volume', ambient: 'Ambient volume', effects: 'Effects volume',
      hatch: 'Hatching volume', rare: 'Rare discovery volume', ui: 'Interface volume'
    })) group.append(slider(label, id));
    for (const [id, label] of Object.entries({
      enableMusic: 'Music', enableAmbient: 'World ambience', enableEffects: 'Gameplay sound effects',
      enableCrystalHits: 'Crystal impact sounds', enableCrystalBreaks: 'Crystal breaking sounds',
      enableHatch: 'Hatching sounds', enableRare: 'Rare discovery sounds', enableUI: 'Interface sounds',
      muteBackground: 'Mute when the game is in the background'
    })) group.append(choice('audio', id, label));
  } else if (settingsGroup === 'Controls') {
    group.append(choice('controls', 'shiftLockEnabled', 'Shift Lock', 'Toggle in the game to use mouse-look and strafe. Press Escape to release the pointer.'),
      select('Shift Lock activation', prefs.controls.shiftLockMode, [['toggle', 'Press to toggle'], ['hold', 'Hold the key']],
        value => changePreference('controls', 'shiftLockMode', value)),
      choice('controls', 'sprintEnabled', 'Sprint', 'Move faster while sprint is active.'),
      select('Sprint activation', prefs.controls.sprintMode, [['hold', 'Hold the key'], ['toggle', 'Press to toggle']],
        value => changePreference('controls', 'sprintMode', value)),
      choice('controls', 'crosshairEnabled', 'Show Shift Lock crosshair'),
      choice('controls', 'controllerEnabled', 'Enable game controller'),
      slider('Touch control size', 'touchSize', 'controls', value => Math.round(85 + value * .45) + '%'),
      choice('graphics', 'firstPerson', 'First-person camera'),
      slider('Camera distance', 'cameraDistance', 'graphics'), slider('Camera sensitivity', 'cameraSensitivity', 'graphics'),
      slider('Camera field of view', 'cameraFov', 'graphics', value => Math.round(cameraFovDegrees(value / 100)) + '°'),
      slider('Shift Lock shoulder offset', 'cameraShoulder', 'graphics', value => value === 50 ? 'Centered' :
        `${Math.abs(value - 50) * 2}% ${value < 50 ? 'left' : 'right'}`));
    const bindings = el('div', 'pv-cards pv-binding-grid');
    const bindingWarning = el('p', 'pv-summary');
    bindingWarning.setAttribute('role', 'status');
    for (const { id, label } of controlBindings) {
      const field = select(label + ' key', prefs.controls[id], bindingChoices, value => {
        const problem = bindingConflict(prefs.controls, id, value);
        bindingWarning.textContent = problem;
        if (problem) field.querySelector('select').value = prefs.controls[id];
        else changePreference('controls', id, value);
      });
      bindings.append(field);
    }
    group.append(el('h4', '', 'Keyboard bindings'), bindingWarning, bindings, statLine('Escape · Settings or close menu. Mouse wheel · Zoom.'),
      button('Reset Controls', () => {
        prefs.controls = defaultPreferences().controls;
        if (!writeStorage(preferencesKey, prefs)) showFeedback('This browser could not save the new controls.', { error: true });
        updateWorld();
        refreshPanel();
      }), statLine('Controller · left stick or D-pad to move, right stick to look, A jump, X interact, Y inventory, LB map, RB shoulder, LT slow walk, left-stick press sprint, View quick travel, Menu settings.'));
  } else if (settingsGroup === 'Graphics') {
    const qualityOptions = [['low', 'Low'], ['medium', 'Medium'], ['high', 'High'], ['ultra', 'Ultra']];
    group.append(select('Graphics quality', prefs.graphics.quality, qualityOptions,
      value => changePreference('graphics', 'quality', value)),
    slider('Render resolution', 'resolution', 'graphics'),
    slider('Draw distance', 'drawDistance', 'graphics'),
    select('Shadow quality', prefs.graphics.shadowQuality, qualityOptions, value => changePreference('graphics', 'shadowQuality', value)),
    select('Texture quality', prefs.graphics.textureQuality, qualityOptions.slice(0, 3), value => changePreference('graphics', 'textureQuality', value)),
    select('Particles', prefs.graphics.particles, [['off', 'Off'], ['low', 'Low'], ['medium', 'Medium'], ['high', 'High']],
      value => changePreference('graphics', 'particles', value)), slider('Camera sensitivity', 'cameraSensitivity', 'graphics'),
    choice('graphics', 'ambientOcclusion', 'Ambient occlusion', 'Adds contact shadows on High and Ultra.'),
    choice('graphics', 'environmentReflections', 'Environmental reflections', 'Reflects the surroundings on Metallic and Chromatic pets and in High and Ultra environments.'),
    choice('graphics', 'chromeSparkles', metallicAndChromatic + ' sparkles'), slider('Sparkle intensity', 'sparkleIntensity', 'graphics'),
    choice('graphics', 'metallicBloom', 'Metallic bloom'),
    choice('graphics', 'metallicTrails', 'Metallic movement trails'),
    choice('graphics', 'reducedFlash', 'Reduced flashes'),
    choice('graphics', 'reducedEffects', 'Reduced effects', 'Softens pet glow and sparkles and turns off bloom and shake.'),
    slider('HUD size', 'hudSize', 'graphics', value => Math.round(80 + value * .4) + '%'),
    choice('graphics', 'showHudDetails', 'Show farming HUD'),
    choice('graphics', 'minimalHud', 'Minimal HUD', 'Keep your balances and zone in view while hiding optional status details.'),
    choice('graphics', 'compactGiants', 'Compact Giant, Titanium, and Chromatic pets', 'Makes oversized pets smaller on this screen while keeping their stats and farming positions.'));
    for (const [id, label] of Object.entries({
      shadows: 'Dynamic shadows', antiAliasing: 'Anti-aliasing', bloom: 'Bloom',
      petGlow: 'Pet glow', shinyEffects: 'Shiny effects', rareAnimations: 'Rare variant animations', giantEffects: 'Giant pet effects',
      showPeerGiants: 'Show other players’ Giant pets',
      showPeerPets: 'Show other players’ pets', showPeerTitanium: 'Show other players’ Titanium and Chromatic pets', showPetNames: 'Show pet names',
      collectionNumbers: 'Collection numbers', shake: 'Camera shake', reducedMotion: 'Reduced motion'
    })) group.append(choice('graphics', id, label));
  } else if (settingsGroup === 'Inventory') {
    group.append(choice('inventory', 'showDuplicates', 'Show duplicates'), select('Sort pets by', prefs.inventory.sort,
      [['power', 'Farming strength'], ['rarity', 'Rarity'], ['generation', 'Generation'], ['variant', 'Variant'], ['name', 'Name'], ['recent', 'Recently obtained']],
      value => changePreference('inventory', 'sort', value)),
    gameSetting('Auto Equip Best', 'autoEquip'), gameSetting('Lock Rare Pets', 'lockRare'));
  } else if (settingsGroup === 'Workshop') {
    for (const [id, label, hint] of [
      ['keepAssigned', 'Keep Pets in Assigned Area', 'Remember the assignment when you return to this save.'],
      ['recallOnWorldChange', 'Recall Pets When Changing Worlds', 'Release an assignment when entering solo play or a private room.'],
      ['generatorSounds', 'Generator Sounds'], ['crankAnimations', 'Crank Animations'], ['showProgress', 'Show Generation Progress'],
      ['showRemoteRewards', 'Show Remote Farming Rewards'], ['showIncome', 'Show Gold Per Second'], ['showPetActivity', 'Show Pet Activity'],
      ['moveWhileFarming', 'Move while Farming is open']
    ]) group.append(choice('workshop', id, label, hint));
    group.append(checkbox('Automatic Crystal Targeting', farmSettings(progress).enabled, enabled => updateFarmSettings({ enabled })),
      gameSetting('Auto-Collect Gold Drops', 'autoCollectGold', 'Requires the Auto Collect upgrade.'));
  } else if (settingsGroup === 'Save Management') {
    renderSaveManagement(group);
  } else if (settingsGroup === 'General') {
    group.append(button(document.fullscreenElement ? 'Exit fullscreen' : 'Fullscreen game', toggleFullscreen),
      button('Watch opening', watchOpening),
      el('p', 'pv-summary', 'Your solo save lives in this browser. Connected players save their separate guest profile on the server.'));
    if (fullscreenError) group.append(el('p', 'pv-summary', fullscreenError));
  } else if (settingsGroup === 'Guided Mode') {
    const guide = guidePreferences();
    const step = activeGuideStep();
    group.append(el('p', 'pv-summary', step ? 'Current objective · ' + step.title :
      guide.mode === 'guided' ? 'The guide is complete.' : 'Explore at your own pace or follow the introductory guide.'),
    choice('guide', 'waypoints', 'Show story and guide waypoints'),
    row(button('Free Exploration', () => setGuideMode('free'), { pressed: guide.mode === 'free' }),
      button('Restart tutorial', restartTutorial, { primary: true })));
    if (guide.mode === 'free' && guide.step > 0 && guide.step < guideSteps.length) {
      group.append(button('Resume guide', () => { setGuideMode('guided'); closeMenu(); }));
    }
  } else if (settingsGroup === 'Accessibility') {
    group.append(choice('graphics', 'reducedMotion', 'Reduced motion'), choice('graphics', 'showPetNames', 'Show pet names'),
      el('p', 'pv-summary', 'Move with WASD, the arrow keys, or the on-screen controls. Use E to interact and Space to jump.'));
  }
  area.append(group, button(settingsGroup === 'Save Management' ? 'Reset Settings Only' : 'Reset settings', askReset));
  panel.append(area);
}

function restartTutorial() {
  setGuideMode('guided', { reset: true });
  closeMenu();
}

function canChooseStarter() {
  const starter = progress.inventory[0];
  return !previousSave && !self && !connecting && !activeAction && !progress.xp && !progress.rebirths &&
    !progress.drops.length && progress.wallet.sunbeams === 40 && progress.inventory.length === 1 &&
    starter?.speciesId === 'twigpup' && starter.obtainedAt === 0 && !starter.locked && !starter.favorite &&
    Object.values(progress.stats).every(value => value === 0);
}

async function openStarterLab() {
  const restarting = restartStage === 'starter';
  const canOpen = () => restarting ? restartStage === 'starter' : !restartStage && canChooseStarter();
  if (loadingLab || labDialog?.open || !canOpen()) return;
  loadingLab = true;
  const trigger = document.activeElement;
  world?.releaseShiftLock();
  try {
    const { showStarterLab, starterSpecies } = await import('./starter-lab.js?v=20261207-4');
    if (signal.aborted || !canOpen()) return;
    const options = Object.keys(starterSpecies).map(id => {
      const species = speciesById.get(id);
      const combat = petCombatStats({ speciesId: id, variant: 'normal' }, progress);
      return { species, combat };
    });
    labDialog = showStarterLab(root, { el, button, options, reducedMotion: prefs.graphics.reducedMotion,
      choose(id) {
        if (!canOpen() || !Object.hasOwn(starterSpecies, id)) return 'This adventure already has a starting companion.';
        const base = restarting ? createProgress() : progress;
        const pet = { ...base.inventory[0], speciesId: id, obtainedAt: Date.now() };
        const next = { ...base, inventory: [pet], equipped: [pet.id], discovered: [id], variantDiscoveries: [`${id}:normal`] };
        if (restarting) {
          if (!saveSlots.finishRestart(next)) return 'Your choice could not be saved. Try again or reload to resume starter selection.';
          restartStage = undefined;
          prefs.guide = saveSlots.getGuide();
        }
        commit(next, undefined, { alreadySaved: restarting });
        return true;
      },
      close() {
        labDialog = undefined;
        updateWorld();
        if (restartStage) focusRestartControl();
        else if (restarting) terrain.querySelector('canvas')?.focus({ preventScroll: true });
        else if (trigger?.isConnected && !trigger.hidden) trigger.focus({ preventScroll: true });
        else storyHud.root.querySelector('button')?.focus({ preventScroll: true });
      }
    });
    window.frameElement?.scrollIntoView({ block: 'center', inline: 'nearest' });
    updateWorld();
  } catch {
    showFeedback('The research lab could not load. Try opening it again.', { error: true });
  } finally { loadingLab = false; }
}

function focusRestartControl() {
  storyHud.root.querySelector('.pv-restart-resume')?.focus({ preventScroll: true });
}

function resumeRestart() {
  if (restartStage === 'opening') void watchOpening(true);
  else if (restartStage === 'starter') void openStarterLab();
}

async function watchOpening(restarting = false) {
  restarting = restarting === true;
  if (openingDialog || loadingOpening) return;
  loadingOpening = true;
  const trigger = document.activeElement;
  world?.releaseShiftLock();
  try {
    const { openOpeningCinematic } = await import('./opening-cinematic.js?v=20261207-4');
    if (signal.aborted) return;
    openingDialog = openOpeningCinematic(root, { el, button,
      reducedMotion: prefs.graphics.reducedMotion,
      onClose(reason) {
        openingDialog = undefined;
        if (restarting && reason !== 'pagehide' && !signal.aborted && restartStage === 'opening') {
          if (saveSlots.advanceRestart()) {
            restartStage = 'starter';
            updateWorld();
            resumeRestart();
          } else {
            showFeedback('The next step could not be saved. Reload to resume this adventure.', { error: true });
            focusRestartControl();
          }
          return;
        }
        if (trigger?.isConnected) trigger.focus({ preventScroll: true });
        updateWorld();
      } });
    if (restarting) window.frameElement?.scrollIntoView({ block: 'center', inline: 'nearest' });
    updateWorld();
  } catch {
    showFeedback('The opening could not load. Try watching it again.', { error: true });
  } finally { loadingOpening = false; }
}

function changeSave(change, reload = true, failureMessage) {
  if (self || connecting) return;
  if ((!storageAvailable && !saveSlots.saveProgress(solo)) || !change()) {
    showFeedback(failureMessage ?? 'This browser could not update your save slots. Export any unsaved progress before reloading.', { error: true });
    return;
  }
  storageAvailable = true;
  if (!reload) { refreshPanel(); return; }
  stopAuto('Changed adventure');
  window.location.reload();
}

function exportAdventure(id) {
  const file = saveSlots.export(id);
  if (!self && !storageAvailable && id === saveSlots.activeId) {
    exportSaveFile({ ...file, game: 'Petverse Online', schema: 1, adventure: id, savedAt: Date.now(), progress: solo, guide: prefs.guide });
  } else if (file) exportSaveFile(file);
}

function exportSaveFile(file, suffix = '') {
  const url = URL.createObjectURL(new Blob([JSON.stringify(file, null, 2)], { type: 'application/json' }));
  const link = el('a');
  link.href = url;
  link.download = `petverse-adventure-${file.adventure}${suffix}.json`;
  link.hidden = true;
  root.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function importSaveControl(online) {
  const picker = el('input');
  picker.type = 'file';
  picker.accept = '.json,application/json';
  picker.hidden = true;
  const trigger = button('Import Save', () => {
    if (!saveSlots.hasImportSpace()) {
      showFeedback('All five adventure slots are in use. Keep your backup until a slot is available.', { error: true });
      return;
    }
    picker.click();
  }, { disabled: online });

  picker.addEventListener('change', async () => {
    const file = picker.files[0];
    picker.value = '';
    if (!file) return;
    if (file.size > maxAdventureBackupBytes) {
      showFeedback('Choose a Petverse adventure backup under 3 MiB.', { error: true });
      return;
    }
    trigger.disabled = true;
    let text;
    try {
      text = await file.text();
    } catch {
      showFeedback('This browser could not read the backup file.', { error: true });
      return;
    } finally {
      trigger.disabled = Boolean(self || connecting);
    }
    if (self || connecting) return;
    if (activeAction || crankPending) {
      showFeedback('An action is still finishing. Try importing again in a moment.', { error: true });
      return;
    }
    changeSave(() => saveSlots.importBackup(text), true,
      'Could not import this adventure. Check your Petverse backup and make sure this browser has a free slot and storage space.');
  });
  return [trigger, picker];
}

function confirmDeleteAdventure(slot) {
  const dialog = el('dialog', 'pv-dialog');
  const title = el('h2', '', `Delete Adventure ${slot.id}?`);
  title.id = 'pv-delete-adventure-title';
  dialog.setAttribute('aria-labelledby', title.id);
  const cancel = button('Cancel', () => dialog.close());
  dialog.append(title, el('p', 'pv-summary', 'This permanently removes this adventure’s pets, Gold, quests, and upgrades from this browser.'),
    row(cancel, button('Permanently delete adventure', () => {
      dialog.close();
      changeSave(() => saveSlots.remove(slot.id), slot.id === saveSlots.activeId);
    })));
  dialog.addEventListener('close', () => dialog.remove(), { once: true });
  root.append(dialog);
  dialog.showModal();
  cancel.focus();
}

function confirmRestartAdventure(slot) {
  if (self || connecting || restartDialog?.open || restartCommitted) return;
  const dialog = el('dialog', 'pv-dialog pv-restart-confirm');
  const title = el('h2', '', `Restart Adventure ${slot.id}?`);
  title.id = 'pv-restart-adventure-title';
  dialog.setAttribute('aria-labelledby', title.id);
  const description = el('p', 'pv-summary', 'All gameplay progress in this save slot will be permanently erased, including pets and rare forms, currencies, upgrades, rebirths, unlocks, quests, and scores. You will start again in Sunstep. Your other save slots and device settings are kept.');
  description.id = 'pv-restart-adventure-description';
  dialog.setAttribute('aria-describedby', description.id);
  const form = el('form');
  const field = el('label', 'pv-field', 'Type RESTART to confirm');
  const input = el('input');
  input.type = 'text';
  input.autocomplete = 'off';
  input.autocapitalize = 'characters';
  input.spellcheck = false;
  input.required = true;
  field.append(input);
  const feedback = el('p', 'pv-summary');
  feedback.setAttribute('role', 'alert');
  feedback.hidden = true;
  const cancel = button('Cancel', () => dialog.close());
  const backup = button('Export Save', () => exportAdventure(slot.id), {
    disabled: !slot.started && (slot.id !== saveSlots.activeId || storageAvailable)
  });
  const confirm = button('Restart Entire Adventure', () => {}, { className: 'pv-button pv-danger', disabled: true });
  confirm.type = 'submit';
  const trigger = document.activeElement;
  input.addEventListener('input', () => { confirm.disabled = input.value !== 'RESTART'; });
  form.addEventListener('submit', event => {
    event.preventDefault();
    if (input.value !== 'RESTART' || self || connecting || restartCommitted) return;
    if (activeAction || crankPending) {
      feedback.hidden = false;
      feedback.textContent = 'An action is still finishing. Try again in a moment.';
      return;
    }
    if (!saveSlots.restart(slot.id)) {
      feedback.hidden = false;
      feedback.textContent = 'This browser could not restart the save. Export a backup and reload if you have this adventure open elsewhere.';
      return;
    }
    restartCommitted = true;
    confirm.disabled = true;
    cancel.disabled = true;
    backup.disabled = true;
    stopAuto('Restarted adventure');
    window.location.reload();
  });
  form.append(field, feedback, row(cancel, backup, confirm));
  dialog.append(title, description, form);
  dialog.addEventListener('close', () => {
    restartDialog = undefined;
    dialog.remove();
    updateWorld();
    if (trigger?.isConnected) trigger.focus({ preventScroll: true });
  }, { once: true });
  root.append(dialog);
  restartDialog = dialog;
  dialog.showModal();
  updateWorld();
  cancel.focus();
}

function renderSaveManagement(group) {
  const slots = saveSlots.list();
  const online = Boolean(self || connecting);
  group.append(el('p', 'pv-summary', online ? 'Return to solo play to change local adventures. Your private-room profile saves separately.' :
    'Each solo adventure keeps its own pets, Gold, quests, and tutorial progress in this browser.'),
  row(button('Continue Adventure', closeMenu, { primary: true, disabled: online }),
    button('Create New Adventure', () => changeSave(() => saveSlots.create()), { disabled: online || slots.length >= maxSaveSlots }),
    ...importSaveControl(online),
    button('Restart Tutorial Only', restartTutorial, { disabled: online })));
  const cards = el('ul', 'pv-cards');
  for (const slot of slots) {
    const beforeChromatic = saveSlots.exportBeforeChromatic?.(slot.id);
    const active = slot.id === saveSlots.activeId;
    const label = `Adventure ${slot.id}`;
    const card = el('li', 'pv-card');
    const canExport = slot.started || active && !online && !storageAvailable;
    card.append(el('h4', '', label + (active ? ' · Current' : '')),
      el('p', '', slot.started ? `${format(slot.pets)} pets · ${format(slot.gold)} Gold · ${format(slot.rebirths)} rebirths` : 'New adventure'));
    if (slot.started && slot.savedAt) card.append(el('p', '', 'Last saved ' + saveDate.format(slot.savedAt)));
    card.append(row(button('Select Save Slot', () => changeSave(() => saveSlots.select(slot.id)), { label: `Select ${label}`, disabled: online || active }),
        button('Export Save', () => exportAdventure(slot.id), { label: `Export ${label}`, disabled: !canExport }),
        button('Restart Entire Adventure', () => confirmRestartAdventure(slot), { label: `Restart Entire Adventure — ${label}`,
          className: 'pv-button pv-danger', disabled: online || !slot.started && !active }),
        button('Delete save', () => confirmDeleteAdventure(slot), { label: `Delete ${label}`, disabled: online })));
    if (beforeChromatic) card.append(button('Export pre-Chromatic backup', () => exportSaveFile(beforeChromatic, '-before-chromatic'),
      { label: 'Export pre-Chromatic backup for ' + label, disabled: online }));
    cards.append(card);
  }
  group.append(cards);
}

function askReset() {
  const dialog = el('dialog', 'pv-dialog');
  const close = () => dialog.close();
  dialog.append(el('h2', '', 'Restore default settings?'),
    el('p', 'pv-summary', 'Your pets, upgrades and balances will stay in your save.'), row(button('Cancel', close),
      button('Restore defaults', () => {
        const { guide, avatar } = prefs;
        prefs = defaultPreferences();
        prefs.guide = guide;
        prefs.avatar = avatar;
        writeStorage(preferencesKey, prefs);
        sound.configure(prefs.audio);
        updateWorld();
        void toggleSetting(createProgress().settings);
        close();
        refreshPanel();
      }, { primary: true })));
  dialog.addEventListener('close', () => dialog.remove(), { once: true });
  root.append(dialog);
  dialog.showModal();
}

function confirmRelease(pet) {
  const name = describePet(pet);
  const dialog = el('dialog', 'pv-dialog');
  dialog.append(el('h2', '', 'Release ' + name + '?'),
    el('p', 'pv-summary', 'This frees a habitat space. The pet stays recorded in your collection journal.'),
    row(button('Cancel', () => dialog.close()), button('Release pet', () => {
      dialog.close();
      void act({ type: 'release', petId: pet.id, confirm: true });
    }, { primary: true })));
  dialog.addEventListener('close', () => dialog.remove(), { once: true });
  root.append(dialog);
  dialog.showModal();
}

function confirmGiantAwakening(petId, onSuccess = () => {}) {
  if (root.querySelector('.pv-giant-awakening[open]')) return;
  const plan = giantAwakeningPlan(progress, petId);
  if (!plan.pet || !plan.result) return;
  const species = speciesById.get(plan.pet.speciesId);
  const dialog = el('dialog', 'pv-dialog pv-giant-awakening');
  const title = el('h2', '', 'Awaken ' + describePet(plan.pet));
  title.id = 'pv-giant-awakening-title';
  dialog.setAttribute('aria-labelledby', title.id);
  const cost = Object.entries(plan.cost).map(([currency, amount]) => `${format(amount)} ${currencyNames[currency]}`).join(' and ');
  const note = el('p', 'pv-summary', plan.message);
  note.setAttribute('role', 'status');
  const confirm = button('Confirm awakening', async () => {
    confirm.disabled = true;
    const event = await act({ type: 'awaken-giant', petId, confirm: true });
    if (event?.type === 'giant-awakened') {
      dialog.close();
      onSuccess();
    } else {
      confirm.disabled = false;
      note.textContent = event?.message || 'Wait for the current action to finish and try again.';
    }
  }, { primary: true, disabled: !plan.available });
  dialog.append(title, el('p', 'pv-summary', `${variantById.get(plan.pet.variant).name} → ${variantById.get(plan.result).name}`),
    el('p', 'pv-summary', `${species.name} keeps its name, fitted gear and protection. Its current form remains in your collection record.`),
    statLine(`Cost · ${cost}`), note, row(button('Cancel', () => dialog.close()), confirm));
  dialog.addEventListener('close', () => { dialog.remove(); updateWorld(); }, { once: true });
  root.append(dialog);
  dialog.showModal();
}

async function toggleFullscreen() {
  world?.releaseShiftLock?.();
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await root.requestFullscreen();
    fullscreenError = '';
  } catch {
    fullscreenError = 'Fullscreen is unavailable in this browser.';
  }
  fullscreen.textContent = document.fullscreenElement === root ? 'Exit fullscreen' : 'Fullscreen';
  refreshPanel();
}

document.addEventListener('fullscreenchange', () => {
  fullscreen.textContent = document.fullscreenElement === root ? 'Exit fullscreen' : 'Fullscreen';
  if (document.fullscreenElement !== root) atlasOwnsFullscreen = false;
  if (screen === 'Atlas') refreshPanel();
}, { signal });

function chooseRoom(mode) {
  if (!self && !connecting) {
    roomMode = mode;
    connectionError = '';
    canStartGuest = false;
  }
  openScreen('Online');
}

function renderOnline() {
  const area = section('Meadow online', self ? 'Connected as ' + self.name + '.' :
    'Private play uses a running Petverse server. Your online journal and solo save are separate.');
  if (!self) {
    area.append(row(button('Create private world', () => chooseRoom('create'), { pressed: roomMode === 'create', disabled: connecting }),
      button('Join an invitation', () => chooseRoom('join'), { pressed: roomMode === 'join', disabled: connecting })));
    const form = el('form', 'pv-connect');
    const label = el('label', 'pv-field');
    const input = el('input');
    input.type = 'url';
    input.placeholder = 'wss://your-petverse-server';
    input.value = endpoint;
    input.maxLength = 250;
    input.disabled = connecting;
    input.required = true;
    input.spellcheck = false;
    input.autocomplete = 'off';
    input.addEventListener('input', () => {
      endpoint = input.value;
      canStartGuest = false;
      newGuestButton?.remove();
    });
    label.append(el('span', '', 'Server endpoint'), input);
    form.append(label);
    if (roomMode === 'join') {
      const codeLabel = el('label', 'pv-field');
      const code = el('input');
      code.type = 'text';
      code.maxLength = 14;
      code.required = true;
      code.disabled = connecting;
      code.autocapitalize = 'characters';
      code.autocomplete = 'off';
      code.spellcheck = false;
      code.placeholder = 'PET-…';
      code.value = invitation;
      code.addEventListener('input', () => { invitation = code.value; });
      codeLabel.append(el('span', '', 'Invitation code'), code);
      form.append(codeLabel);
    } else {
      form.append(select('Maximum players', roomSize, ['2', '3', '4', '6', '8', '12', '16'].map(size => [size, size]), size => { roomSize = size; }));
    }
    const join = el('button', 'pv-button pv-primary', connecting ? 'Connecting…' :
      roomMode === 'create' ? 'Create private meadow' : 'Join private meadow');
    join.type = 'submit';
    join.disabled = connecting || busy;
    form.addEventListener('submit', event => {
      event.preventDefault();
      endpoint = input.value.trim();
      void joinOnline();
    });
    form.append(join);
    if (connecting) form.append(button('Cancel connection', leaveOnline));
    if (connectionError) {
      const error = el('p', 'pv-summary', connectionError);
      error.setAttribute('role', 'alert');
      form.append(error);
    }
    const newGuestButton = canStartGuest ? button('Start a new guest profile', () => joinOnline(true)) : null;
    if (newGuestButton) form.append(newGuestButton);
    area.append(form);
  } else {
    area.append(statLine((room?.playerCount || peers.length + 1) + '/' + (room?.maxPlayers || peers.length + 1) +
      ' connected · Invite only'), button('Leave meadow', leaveOnline));
    if (room?.code && room.hostId === self.id) area.append(renderHostControls());
    if (trade && trade.state !== 'closed') area.append(renderTrade());
    const list = el('ul', 'pv-list pv-peers');
    for (const peer of peers) {
      const item = el('li');
      item.append(el('span', '', peer.name + (peer.id === room?.hostId ? ' · Host' : '')), button('Offer trade', () => tradeAction('invite', { peerId: peer.id }),
        { label: 'Offer trade to ' + peer.name, disabled: Boolean(trade && trade.state !== 'closed') }));
      list.append(item);
    }
    if (!peers.length) list.append(el('li', 'pv-summary', 'You’re the first player in this meadow.'));
    area.append(list);
  }
  panel.append(area);
}

function renderHostControls() {
  const card = el('section', 'pv-card pv-invite-card');
  const label = el('label', 'pv-field');
  const code = el('input');
  code.value = room.code;
  code.readOnly = true;
  code.spellcheck = false;
  code.setAttribute('aria-label', 'Invite code');
  label.append(el('span', '', 'Invite code'), code);
  card.append(el('h3', '', 'Host controls'), label,
    el('p', 'pv-summary', 'Share this code privately with friends who use the same server endpoint.'),
    row(button('Copy invite code', async () => {
      try { await navigator.clipboard.writeText(code.value); showFeedback('Invite code copied.'); }
      catch { code.focus(); code.select(); showFeedback('The invite code is selected. Copy it from the field.'); }
    }), button('Regenerate code', () => changeRoom('regenerate')), button('Close server', askCloseRoom)));
  if (Number.isFinite(room.expiresAt)) {
    card.append(el('p', 'pv-summary', 'Room expires ' + new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(room.expiresAt) + '.'));
  }
  return card;
}

async function changeRoom(step) {
  try {
    await online.room(step);
    if (step === 'regenerate') showFeedback('New invitation created. The previous code has expired.');
  } catch (error) { showFeedback(error.message, { error: true }); }
}

function askCloseRoom() {
  const dialog = el('dialog', 'pv-dialog');
  dialog.append(el('h2', '', 'Close this private world?'),
    el('p', 'pv-summary', 'Everyone will return to solo. Online profiles keep their saved progress.'),
    row(button('Keep room open', () => dialog.close()), button('Close private world', () => {
      dialog.close();
      void changeRoom('close');
    }, { primary: true })));
  dialog.addEventListener('close', () => dialog.remove(), { once: true });
  root.append(dialog);
  dialog.showModal();
}

function renderTrade() {
  const current = trade;
  const area = el('section', 'pv-card pv-trade');
  area.append(el('h3', '', 'Trade with ' + current.peer.name));
  const cancel = button('Cancel trade', () => tradeAction('cancel', { tradeId: current.id }));
  if (current.state === 'invited') {
    area.append(el('p', 'pv-summary', current.initiatedByMe ? 'Waiting for player to accept.' : 'This player invited you to trade pets.'));
    area.append(row(...(current.initiatedByMe ? [] : [button('Accept trade', () => tradeAction('accept', { tradeId: current.id }), { primary: true })]), cancel));
    return area;
  }
  const lists = el('div', 'pv-trade-offers');
  for (const [heading, pets] of [['Your offer', current.mine], ['Their offer', current.theirs]]) {
    const item = el('div');
    item.append(el('h4', '', heading));
    const list = el('ul', 'pv-list');
    for (const pet of pets) list.append(el('li', '', describePet(pet)));
    if (!pets.length) list.append(el('li', 'pv-summary', 'No pets offered'));
    item.append(list);
    lists.append(item);
  }
  area.append(lists);
  const offered = current.mine.map(pet => pet.id).sort().join(',');
  if (tradeDraft?.id !== current.id || tradeDraft.offered !== offered) {
    tradeDraft = { id: current.id, offered, selection: new Set(current.mine.map(pet => pet.id)) };
  }
  const { selection } = tradeDraft;
  const petList = el('div', 'pv-trade-pets');
  for (const pet of progress.inventory.filter(pet => !pet.locked && !pet.favorite && !progress.equipped.includes(pet.id))) petList.append(checkbox(describePet(pet), selection.has(pet.id), selected => {
    if (selected) selection.add(pet.id);
    else selection.delete(pet.id);
    syncOffer();
  }));
  if (!petList.childElementCount) petList.append(el('p', 'pv-summary', 'Unlock an eligible pet to include it in a trade.'));
  const confirm = button(current.confirmedByMe ? 'Offer confirmed' : 'Confirm trade', () => tradeAction('confirm', {
    tradeId: current.id, revision: current.revision
  }), { primary: true });
  const saveOffer = button('Save offer', () => tradeAction('offer', { tradeId: current.id, petIds: [...selection] }));
  function syncOffer() {
    const changed = [...selection].sort().join(',') !== offered;
    saveOffer.disabled = !changed || selection.size > 4;
    confirm.disabled = changed || current.confirmedByMe || !current.mine.length || !current.theirs.length;
  }
  syncOffer();
  area.append(disclosure('trade-selection', 'Choose pets to offer', petList), statLine(current.confirmedByPeer ? 'Other player confirmed.' : 'Both players must confirm the same offer.'),
    row(saveOffer, confirm, cancel));
  return area;
}

async function tradeAction(step, fields) {
  try { await online.trade(step, fields); }
  catch (error) { showFeedback(error.message || 'The trade could not be completed.', { error: true }); }
}

async function setCranking(active) {
  if (crankPending) {
    if (!active) stopRequested = true;
    return;
  }
  if (active === crankActive || connecting) return;
  if (active && (!worldReady || !canOperateGenerator(world?.getPosition()) || document.hidden)) {
    showFeedback('Approach the crank in the southwest workshop.', { error: true });
    return;
  }
  const epoch = connectionEpoch;
  crankPending = true;
  updateActivity();
  try {
    if (self) {
      const result = await online.command({ type: active ? 'generatorStart' : 'generatorStop' });
      if (epoch !== connectionEpoch) return;
      if (result.event.type === 'error') {
        showFeedback(result.event.message, { error: true });
        return;
      }
      crankActive = active;
      commit(result.progress);
    } else {
      crankActive = active;
      previousFarmTick = Date.now();
      if (active) commit(markGeneratorStart(progress));
    }
    if (crankActive) {
      crankSoundAt = 0;
      closeMenu();
      noteGuideAction('crank');
    }
  } catch (error) {
    if (epoch === connectionEpoch) showFeedback(error.message || 'The generator did not respond.', { error: true });
  } finally {
    if (epoch === connectionEpoch) {
      crankPending = false;
      updateActivity();
      updateWorld();
      const shouldStop = stopRequested || document.hidden || !canOperateGenerator(world?.getPosition());
      stopRequested = false;
      if (active && crankActive && shouldStop) void setCranking(false);
    }
  }
}

function reportGiantDiscovery(discovery) {
  if (!discovery) return;
  const species = speciesById.get(discovery.speciesId);
  if (discovery.pending) {
    showFeedback(`Giant ${species?.name || 'companion'} rescued. Free an inventory slot, then collect it in Farming.`);
    return;
  }
  const pet = discovery.pet;
  if (!pet) return;
  showFeedback('Discovered ' + describePet(pet), { pet });
  const cue = 'giantReveal';
  if (prefs.reveal.animations && prefs.reveal.specialAnimations && !prefs.graphics.reducedMotion) {
    void revealHatch({ source: 'giant-crystal', event: { pets: [pet],
      newSpecies: discovery.fresh ? [pet.speciesId] : [], newVariants: discovery.freshVariant ? [pet.id] : [] } }, { cue });
  } else sound.play(cue);
}

function showFarmingEvents(events = []) {
  if (events.some(event => event.type === 'break' && event.ownerId === (self?.id || 'solo'))) noteGuideAction('crystal-break');
  const position = world?.getPosition();
  if (position) {
    const nearbyEffect = event => Math.hypot(event.x - position.x, event.z - position.z) < 13;
    if (farming?.crystals?.some(crystal => crystal.giantCrystal && crystal.health > 0 && nearbyEffect(crystal))) {
      sound.play('giantAmbient');
    }
    if (events.some(event => event.type === 'break' && nearbyEffect(event))) sound.play('crystalBreak');
    else if (events.some(event => event.type === 'damage' && nearbyEffect(event))) sound.play('crystalHit');
  }
  const giant = events.find(event => event.type === 'giant-discovery' &&
    (event.areaId === farmSettings(progress).area || event.areaId === currentField()?.id));
  if (position && events.some(event => event.type === 'giant-stage' && event.giantStage === 3 &&
      Math.hypot(event.x - position.x, event.z - position.z) < 19)) sound.play('giantCritical');
  if (giant) {
    sound.play('giantDiscovery');
    showFeedback('A Giant Crystal formed in ' + (FARM_AREAS.find(area => area.id === giant.areaId)?.label || 'your field') + '.');
    toast.replaceChildren(el('strong', '', 'Giant Crystal discovered'),
      button('Send pets to this field', () => void updateFarmSettings({ area: giant.areaId, policy: 'giant', enabled: true }),
        { disabled: !canFarmArea(progress, giant.areaId) }));
    toast.hidden = false;
    feedbackTimer = setTimeout(() => { toast.hidden = true; }, 9500);
    return;
  }
  const found = events.find(event => event.type === 'respawn' && event.specialTier && event.specialTier !== 3 &&
    (event.areaId === farmSettings(progress).area || event.areaId === currentField()?.id));
  if (found) {
    toast.replaceChildren(el('strong', '', 'A special crystal appeared in your field.'));
    toast.hidden = false;
    clearTimeout(feedbackTimer);
    feedbackTimer = setTimeout(() => { toast.hidden = true; }, 3500);
  }
}

function tickFarming() {
  const now = Date.now();
  const elapsed = now - (previousFarmTick || now);
  previousFarmTick = now;
  if (!worldReady || document.hidden || connecting || restartStage || restartDialog?.open || restartCommitted || labDialog?.open || loadingLab) return;
  if (!previousSave && (openingDialog?.open || loadingOpening)) return;
  refreshSeasonMuseum();
  if (crankActive && prefs.workshop.generatorSounds && now >= crankSoundAt) {
    sound.play('crank');
    crankSoundAt = now + 760;
  }
  if (self) return;
  if (crankActive && !canOperateGenerator(world.getPosition())) void setCranking(false);
  const position = world.getPosition();
  let next = crankActive ? advanceGenerator(progress, elapsed) : progress;
  crystalBuffElapsed = progress.crystalBuffs.active ? crystalBuffElapsed + elapsed : 0;
  if (progress.crystalBuffs.active && crystalBuffElapsed >= Math.min(1000, progress.crystalBuffs.remainingMs)) {
    next = advanceCrystalBuff(next, crystalBuffElapsed);
    crystalBuffElapsed = 0;
  }
  const discoveries = [];
  let miningMilestone;
  let mined = false;
  let earnedStones = false;
  const events = soloFarm.advance([{ id: 'solo', position, progress: next }], now, (_, reward) => {
    const awarded = awardCrystalBreak(next, reward, { now });
    if (awarded.event.type === 'error') return false;
    next = awarded.progress;
    earnedStones ||= Boolean(awarded.event.stonesEarned?.mythical || awarded.event.stonesEarned?.chromatic);
    if (awarded.event.giantDiscovery) discoveries.push(awarded.event.giantDiscovery);
    if (awarded.event.mining) {
      mined = true;
      miningMilestone = awarded.event.mining.milestoneReached || miningMilestone;
    }
    return true;
  });
  const rewards = collectEligibleDrops(next, { now, position, cranking: crankActive });
  next = rewards.progress;
  for (const event of rewards.events) reportAction(event, {}, { quiet: true });
  farming = soloFarm.snapshot();
  if (next !== progress) {
    commit(next, events);
    refreshSeasonMuseum();
    if (rewards.events.length || earnedStones || screen === 'Journal' && journalView === 'Quests' ||
      screen === 'Research Hub' && events.some(event => event.type === 'break' && event.ownerId === 'solo')) refreshRewardsPanel();
  }
  else {
    updateActivity();
    updateWorld(events);
  }
  showFarmingEvents(events);
  if (miningMilestone) reportMiningMilestone(miningMilestone);
  if (mined && screen === 'Giant Mine') refreshPanel();
  for (const discovery of discoveries) reportGiantDiscovery(discovery);
  if (discoveries.length && (screen === 'Farming' || screen === 'Journal' && journalView === 'Giant Index')) refreshPanel();
}

function reportMiningMilestone(milestone) {
  showFeedback(`Excavation milestone ${milestone.level} complete · ${format(milestone.fragments)} bonus fragments.`);
}

function refreshRewardsPanel() {
  if (['Research Hub', 'Hatch', 'Upgrades', 'Giant Mine', 'Metallic Forge', 'Shiny Shop'].includes(screen) ||
      (screen === 'Explore' && expeditionAccess !== expeditionAccessKey()) ||
      (screen === 'Atlas' && atlasAccess !== atlasAccessKey()) ||
      (screen === 'Journal' && journalView === 'Quests' && questLogAccess !== questAccessKey())) refreshPanel();
}

const online = createOnlineClient({
  onPeers(next) {
    const oldMembers = peers.map(peer => peer.id).join(',');
    peers = next;
    updateHeader();
    updateWorld();
    if (screen === 'Online' && oldMembers !== peers.map(peer => peer.id).join(',')) refreshPanel();
  },
  onPosition(position) { world?.setPosition(position); },
  onRoom(next) {
    room = next;
    if (screen === 'Online') refreshPanel();
    if (screen === 'Journal' && journalView === 'Leaderboards') void updateLeaderboard();
  },
  onResources(nodeReadyAt) {
    roomResources = nodeReadyAt;
    updateWorld();
  },
  onFarm(next, generator) {
    if (!self || !next) return;
    farming = next;
    if (!crankPending) crankActive = generator?.active === true;
    updateActivity();
    updateWorld(next.events);
    showFarmingEvents(next.events);
  },
  onRoomClosed({ message }) {
    clearOnline();
    invitation = '';
    connectionError = message || 'The host closed this private world.';
    openScreen('Online');
  },
  onProgress(next, event) {
    if (!self) return;
    if (event.type === 'collect') reportAction(event, {}, { quiet: true });
    commit(next);
    refreshSeasonMuseum();
    if (event.mining) {
      if (event.mining.milestoneReached) reportMiningMilestone(event.mining.milestoneReached);
      if (screen === 'Giant Mine') refreshPanel();
    }
    if (event.giantDiscovery) {
      reportGiantDiscovery(event.giantDiscovery);
      if (screen === 'Farming' || screen === 'Journal' && journalView === 'Giant Index') refreshPanel();
    }
    if (event.type === 'trade') {
      showFeedback('Trade complete. Your new pets are in the journal.');
      refreshPanel();
    } else if (event.type === 'collect' || event.stonesEarned || screen === 'Journal' && journalView === 'Quests' ||
      screen === 'Research Hub' && event.type === 'crystal-break') refreshRewardsPanel();
  },
  onTrade(next) {
    trade = next;
    if (next.state === 'closed') tradeDraft = undefined;
    if (next.state === 'invited' && !next.initiatedByMe) {
      showFeedback(next.peer.name + ' sent a trade invitation. Open Online to respond.');
    } else if (next.state === 'closed' && next.message) showFeedback(next.message);
    if (screen === 'Online') refreshPanel();
  },
  onClose({ unexpected, message }) {
    if (self && unexpected) {
      clearOnline();
      connectionError = message || 'The connection ended. Rejoin to resume your server save.';
      openScreen('Online');
    }
  }
});

async function joinOnline(newGuest = false) {
  if (connecting || busy) return;
  const previousPosition = world?.getPosition();
  stopAuto('Connecting to another save');
  void setCranking(false);
  connecting = true;
  connectionError = '';
  canStartGuest = false;
  const revision = ++connectionEpoch;
  updateHeader();
  updateWorld();
  refreshPanel();
  try {
    const joined = await online.connect(endpoint, { newGuest, mode: roomMode, code: invitation, maxPlayers: Number(roomSize) });
    if (revision !== connectionEpoch) return;
    soloReturnPosition = previousPosition;
    self = joined.self;
    roomGuide = { preferences: { ...prefs.guide }, actions: new Set() };
    peers = joined.peers;
    room = joined.room;
    roomResources = joined.nodeReadyAt;
    farming = joined.farm;
    crankActive = joined.generator?.active === true;
    world?.setPosition(joined.self);
    progress = compatibleOnlineProgress(joined.progress);
    online.setBuffPresence(!document.hidden);
    income = [];
    lastReveal = undefined;
    auto = undefined;
    showFeedback('');
  } catch (error) {
    if (revision === connectionEpoch) {
      connectionError = error.message;
      canStartGuest = error.code === 'invalid_token';
    }
  } finally {
    if (revision === connectionEpoch) {
      connecting = false;
      updateHeader();
      updateWorld();
      refreshPanel();
    }
  }
  if (self && (!prefs.workshop.keepAssigned || prefs.workshop.recallOnWorldChange)) {
    await updateFarmSettings({ area: null });
  }
}

function clearOnline() {
  const wasOnline = Boolean(self);
  connectionEpoch++;
  hatchDialog?.close();
  connecting = false;
  stopAuto('Session ended');
  if (room) {
    if (room.code) invitation = room.code;
    roomMode = 'join';
  }
  self = null;
  roomGuide = undefined;
  peers = [];
  room = null;
  roomResources = {};
  farming = null;
  income = [];
  crankActive = false;
  crankPending = false;
  stopRequested = false;
  rankState = undefined;
  rankRevision++;
  trade = undefined;
  tradeDraft = undefined;
  auto = undefined;
  lastReveal = undefined;
  progress = solo;
  if (wasOnline) {
    const position = soloReturnPosition || MEADOW_ARRIVAL;
    world?.setPosition(position, { reorient: true });
    updateLocation(biomeAt(position));
    soloReturnPosition = undefined;
  }
  if (wasOnline && (!prefs.workshop.keepAssigned || prefs.workshop.recallOnWorldChange) && farmSettings(solo).area) {
    commit(applyAction(solo, { type: 'farm-settings', settings: { area: null } }).progress);
  }
  updateHeader();
  updateWorld();
}

function leaveOnline() {
  online.disconnect();
  clearOnline();
  connectionError = '';
  showFeedback('');
  refreshPanel();
}

function setProximity(target) {
  nearby = target;
  interact.textContent = target?.type === 'gather' ? 'Gather ' + target.label : target?.type === 'generator' ?
    (`Press ${keyLabel(prefs.controls.interactKey)} to ${crankActive ? 'Stop' : 'Operate'} Generator`) : target?.label || 'Interact';
  interact.disabled = !target;
}

function setTalkProximity(target) {
  talkNpc.hidden = !target;
  if (target) talkNpc.replaceChildren(target.label, talkKey);
}

function updateLocation(biome) {
  if (visibleBiome === biome?.id) return;
  visibleBiome = biome?.id;
  sound.setHabitat(visibleBiome);
  worldLabel.textContent = biome?.label || 'Sunstep Meadow';
  play.setAttribute('aria-label', 'Explore ' + worldLabel.textContent);
  if (screen === 'Explore' || screen === 'Atlas') refreshPanel();
}

let altarNearby = false;

async function startWorld() {
  try {
    const { mountWorld } = await import('./world.js?v=20261207-4');
    if (signal.aborted) return;
    world = mountWorld(terrain, {
      appearance: prefs.avatar,
      onGather: nodeId => void act({ type: 'gather', nodeId }),
      async onCollect(dropId) {
        if (document.hidden || connecting) return false;
        const event = await act({ type: 'collect', dropId }, { quiet: false });
        return event?.type === 'collect';
      },
      onInteract(id) {
        if (id === METALLIC_FORGE_SITE.id) { researchWaypoint = null; openForge('craft'); }
        else if (id === GIANT_MINE_STATION.id) { researchWaypoint = null; openScreen('Giant Mine'); }
        else if (storyPosts.has(id)) openStoryDialogue(storyPosts.get(id));
        else if (id === RARITY_SHOP_SITE.id) { researchWaypoint = null; openScreen('Shiny Shop'); }
        else if (researchNpcsById.has(id)) openResearchNpc(id, true);
        else if (id === ARMORY_BLACKSMITH.id) { smithWaypoint = false; openScreen('Armory'); }
        else if (Object.hasOwn(WINTER_QUEST_SITES, id)) void act({ type: 'seasonVisit', siteId: id });
        else if (Object.hasOwn(SPECIAL_RESEARCH_SITES, id)) {
          researchView = SPECIAL_RESEARCH_SITES[id].group;
          upgradeView = 'Research';
          openScreen('Upgrades');
        }
        else if (id === 'generator') void setCranking(!crankActive);
        else if (id === 'stop-generator') void setCranking(false);
        else if (id === 'upgrades') { upgradeView = 'All'; openScreen('Upgrades'); }
        else if (id === 'rebirth') openJournal('Rebirth Cave');
        else if (id === 'leaderboard') openJournal('Leaderboards');
        else if (id === 'dimension-atlas') openAtlas();
        else if (id === 'return-to-sunstep') void travelTo('meadow');
        else if (landmarkIds.has(id)) void act({ type: 'survey-landmark', id });
        else {
          const egg = eggsById.get(id);
          if (egg) {
            activeEgg = id;
            if (egg.biomeId === RESEARCH_REALM.id) eggView = 'giant';
            else if (egg.wildlifeAtlas) { eggView = 'wildlife'; eggHabitat = egg.habitatId; }
            else if (specialRealmIds.has(egg.biomeId)) eggView = 'special';
            else if (overworldIds.has(egg.biomeId)) eggView = 'overworld';
            else if (eggView === 'bestiary' && egg.biomeId) eggHabitat = egg.biomeId;
            else eggView = 'classic';
          }
          openScreen('Hatch');
        }
      },
      onShoulderChange: value => changePreference('graphics', 'cameraShoulder', value),
      onShortcut(action) {
        if (action === 'inventory') { petView = 'Inventory'; openScreen('Pets'); }
        else if (action === 'encyclopedia') { petView = 'Collection'; openScreen('Pets'); }
        else if (action === 'map') openAtlas();
        else if (action === 'journal') openJournal('Quests');
        else if (action === 'recallPets') void updateFarmSettings({ area: null, enabled: false });
        else if (action === 'quickTravel') openScreen('Explore');
        else if (action === 'customizePet') {
          const pet = progress.inventory.find(item => item.id === progress.equipped[0]) || progress.inventory[0];
          if (pet) inspectPet(speciesById.get(pet.speciesId), [pet.variant], pet.variant, pet);
        } else if (action === 'fullscreen') void toggleFullscreen();
        else if (action === 'escape') {
          if (screen) closeMenu();
          else if (!document.fullscreenElement) openScreen('Settings');
        }
      },
      onMove(position) {
        if (self) online.move(position);
        if (crankActive && !canOperateGenerator(position)) void setCranking(false);
        if (farmingControls || generatorControls) updateActivity();
        const station = TRAVEL_BIOMES.find(item => expeditionEggAt(position, item.id));
        if (station?.id !== hatchStationInRange) {
          hatchStationInRange = station?.id;
          const automaticBiome = eggsById.get(auto?.eggId)?.biomeId;
          if (automaticBiome && automaticBiome !== station?.id) stopAuto(stopLabels['egg-out-of-range']);
          if (screen === 'Hatch') refreshPanel();
          else syncAutoPanel();
        }
        const canReach = isAtAltar(position);
        if (canReach !== altarNearby) {
          altarNearby = canReach;
          if (screen === 'Journal' && journalView === 'Rebirth Cave') refreshPanel();
        }
      },
      onBiome: updateLocation,
      onGuideAction: noteGuideAction,
      onLockChange: updateLockControl,
      onProximity: setProximity,
      onStoryProximity: setTalkProximity,
      onReady({ available }) {
        worldReady = available;
        worldNotice.hidden = available;
        worldNotice.textContent = available ? '' : '3D graphics are unavailable on this device.';
        if (['Explore', 'Atlas', 'Metallic Forge', 'Giant Mine', 'Upgrades'].includes(screen)) refreshPanel();
      }
    });
    soloFarm = createFarmingWorld({ stats: petCombatStats });
    if (!self) farming = soloFarm.snapshot();
    if (self) world.setPosition(self);
    updateWorld();
  } catch {
    worldNotice.textContent = 'The meadow could not load. Try reopening the game.';
  }
}

sound.configure(prefs.audio);
root.addEventListener('pointerdown', event => {
  root.dataset.inputMode = event.pointerType === 'touch' ? 'touch' : 'mouse';
}, { capture: true, signal });
root.addEventListener('keydown', event => {
  if (event.ctrlKey || event.metaKey) return;
  if (event.code === 'Escape' && screen && !root.querySelector('dialog[open]')) {
    root.dataset.inputMode = 'keyboard';
    event.preventDefault();
    event.stopPropagation();
    closeMenu();
  } else if (!event.target.matches('input, textarea, select, [contenteditable]')) {
    root.dataset.inputMode = 'keyboard';
  }
}, { capture: true, signal });
play.addEventListener('pointerdown', () => {
  if (toggleableScreens.has(screen) && !root.querySelector('dialog[open]')) closeMenu();
}, { signal });
root.addEventListener('pointerdown', () => void sound.unlock(), { capture: true, once: true, signal });
root.addEventListener('keydown', () => void sound.unlock(), { capture: true, once: true, signal });
root.addEventListener('click', event => {
  if (event.target.closest('button')) sound.play('ui');
}, { signal });

collectTimer = setInterval(() => {
  if (nearby?.type !== 'gather' || document.hidden || busy || connecting ||
      !progress.upgrades.autoCollect || !progress.settings.autoCollect ||
      Math.max(progress.nodeReadyAt[nearby.id] || 0, roomResources[nearby.id] || 0) > Date.now()) return;
  void act({ type: 'gather', nodeId: nearby.id, mode: 'auto' }, { quiet: true });
}, 550);
farmingTimer = setInterval(tickFarming, 200);

document.addEventListener('visibilitychange', () => {
  previousFarmTick = Date.now();
  online.setBuffPresence(!document.hidden);
  if (document.hidden) void setCranking(false);
}, { signal });

window.addEventListener('pagehide', event => {
  petStudioDialog?.close();
  hatchDialog?.close();
  stopAuto('Game closed');
  online.disconnect();
  clearOnline();
  if (event.persisted) { refreshPanel(); return; }
  clearInterval(collectTimer);
  clearInterval(farmingTimer);
  clearTimeout(feedbackTimer);
  scope.abort();
  online.destroy();
  world?.destroy();
  petPreviews.dispose();
  sound.destroy();
}, { signal });

if (!prefs.workshop.keepAssigned && farmSettings(solo).area) {
  commit(applyAction(solo, { type: 'farm-settings', settings: { area: null } }).progress);
}
const indexRoutes = { '#giant-index': 'Giant Index', '#metallic-index': 'Metallic Forge',
  '#chromatic-index': chromaticIndex, '#shiny-index': 'Shiny Index' };
if (!restartStage && indexRoutes[location.hash]) {
  screen = indexRoutes[location.hash] === 'Metallic Forge' ? 'Metallic Forge' : 'Journal';
  journalView = indexRoutes[location.hash];
}
window.addEventListener('hashchange', () => {
  if (restartStage || !indexRoutes[location.hash]) return;
  if (location.hash === '#metallic-index') openForge('collection');
  else openJournal(indexRoutes[location.hash]);
}, { signal });
updateHeader();
refreshPanel();
if (!restartStage && !previousSave && !prefs.avatar?.complete && location.hash === '') {
  void openWardrobe(true).then(() => {
    if (!wardrobeDialog && !world && !signal.aborted) void startWorld();
  });
} else {
  void startWorld();
  if (restartStage) resumeRestart();
}
window.addEventListener('pageshow', event => { if (event.persisted && restartStage) resumeRestart(); }, { signal });
