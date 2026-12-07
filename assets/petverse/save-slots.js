import { soloKey } from './preferences.js?v=20261207-1';
import { restoreProgress } from './model.js?v=20261207-1';
import { migratePetForm } from './pet-forms.js?v=20261207-1';

export const saveSlotsKey = 'ffun-petverse-save-slots-v1';
export const preChromaticBackupKey = 'ffun-petverse-pre-chromatic-v1';
export const maxSaveSlots = 5;
export const maxAdventureBackupBytes = 3 * 1024 * 1024;

const schema = 1;
const defaultGuide = () => ({ mode: 'unselected', step: 0, waypoints: true });
const count = value => Number.isSafeInteger(value) && value >= 0;
const record = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const vacant = slot => slot.progress === null && !slot.restartStage;
const oldAppearance = value => typeof value === 'string' && migratePetForm(value) !== value;

function needsChromaticBackup(progress) {
  return progress?.version === 1 && progress.formSchema === undefined && Array.isArray(progress.inventory) &&
    (progress.inventory.some(pet => oldAppearance(pet?.variant)) ||
      Array.isArray(progress.variantDiscoveries) && progress.variantDiscoveries.some(key => typeof key === 'string' && oldAppearance(key.split(':')[1])) ||
      Array.isArray(progress.hatchHistory) && progress.hatchHistory.some(record => Array.isArray(record?.pets) &&
        record.pets.some(pet => oldAppearance(pet?.variant))));
}

function saveBeforeChromatic(storage, state) {
  try {
    const backup = JSON.parse(storage.getItem(preChromaticBackupKey)) || { slots: [] };
    if (!Array.isArray(backup.slots)) return;
    const slots = state.slots.filter(slot => needsChromaticBackup(slot.progress) && !backup.slots.some(saved => saved.id === slot.id));
    if (slots.length) storage.setItem(preChromaticBackupKey, JSON.stringify({ slots: [...backup.slots, ...slots] }));
  } catch { /* The normal save remains available if backup storage has no space. */ }
}

function cleanGuide(guide) {
  const mode = ['unselected', 'guided', 'free'].includes(guide?.mode) ? guide.mode : 'unselected';
  return { mode, step: count(guide?.step) ? guide.step : 0, waypoints: guide?.waypoints !== false };
}

function parseAdventureBackup(text, now) {
  if (typeof text !== 'string' || text.length > maxAdventureBackupBytes ||
      new TextEncoder().encode(text).byteLength > maxAdventureBackupBytes) return null;
  try {
    const file = JSON.parse(text);
    if (file?.game !== 'Petverse Online' || file.schema !== schema || !count(file.adventure) || file.adventure < 1 ||
        !count(file.savedAt) || file.savedAt > 8.64e15 || !record(file.progress) || !record(file.progress.wallet) ||
        !record(file.guide)) return null;
    const progress = restoreProgress(file.progress, { now, strict: true });
    return progress && { savedAt: file.savedAt, progress, guide: cleanGuide(file.guide) };
  } catch { return null; }
}

function newSlot(id, savedAt, progress = null, guide = defaultGuide()) {
  return { id, revision: 0, savedAt, progress, guide };
}

function readState(storage) {
  const raw = storage.getItem(saveSlotsKey);
  if (raw === null) return null;
  const state = JSON.parse(raw);
  const ids = new Set();
  if (state?.schema !== schema || !count(state.nextId) || !Array.isArray(state.slots) || !state.slots.length ||
      state.slots.length > maxSaveSlots) throw new Error('Invalid save slots');
  for (const slot of state.slots) {
    const restartStage = slot?.restartStage;
    if (!count(slot?.id) || slot.id < 1 || slot.id >= state.nextId || ids.has(slot.id) || !count(slot.revision) ||
        !count(slot.savedAt) || slot.savedAt > 8.64e15 || !record(slot.guide) || slot.progress !== null && !record(slot.progress) ||
        restartStage !== undefined && (slot.progress !== null || !['opening', 'starter'].includes(restartStage))) {
      throw new Error('Invalid save slot');
    }
    ids.add(slot.id);
  }
  if (!ids.has(state.activeId)) throw new Error('Missing active save');
  return state;
}

/** Bind progress writes to the adventure loaded by this document. */
export function openSaveSlots(storage, { initialGuide, now = Date.now } = {}) {
  let storedAtOpen;
  let legacy = null;
  try { storedAtOpen = readState(storage); } catch { storedAtOpen = undefined; }
  if (!storedAtOpen) {
    try {
      const old = JSON.parse(storage.getItem(soloKey));
      if (record(old)) legacy = old;
    } catch { /* An unreadable old save leaves the fallback at null. */ }
  }
  const initial = storedAtOpen || { schema, activeId: 1, nextId: 2, slots: [newSlot(1, 0, legacy, cleanGuide(initialGuide))] };
  if (storedAtOpen !== undefined) saveBeforeChromatic(storage, initial);
  const loadedId = initial.activeId;
  let current = initial;
  let hasStoredState = Boolean(storedAtOpen);
  let revision = initial.slots.find(slot => slot.id === loadedId).revision;

  function transact(change, { selection = false, mirrorProgress = false } = {}) {
    try {
      if (storedAtOpen === undefined) return false;
      const latest = readState(storage);
      if (!latest && hasStoredState) return false;
      const state = latest || initial;
      const slot = state.slots.find(item => item.id === loadedId);
      if (!slot || slot.revision !== revision || selection && state.activeId !== loadedId) return false;
      const next = change(state, slot);
      if (!next) return false;
      // All solo progress and the slot selection commit together in one write.
      storage.setItem(saveSlotsKey, JSON.stringify(next));
      current = next;
      hasStoredState = true;
      revision = next.slots.find(item => item.id === loadedId)?.revision;
      if (selection || mirrorProgress && next.activeId === loadedId) {
        const active = next.slots.find(item => item.id === next.activeId);
        try { storage.setItem(soloKey, JSON.stringify(active.progress)); } catch { /* Compatibility mirror only. */ }
      }
      return true;
    } catch { return false; }
  }

  function updateSlot(change, options) {
    return transact((state, slot) => {
      const fields = change(slot);
      if (!fields) return null;
      return { ...state, slots: state.slots.map(item => item === slot ?
        { ...slot, ...fields, revision: slot.revision + 1, savedAt: now() } : item) };
    }, options);
  }

  return {
    get activeId() { return current.activeId; },
    getProgress() { return current.slots.find(slot => slot.id === current.activeId).progress; },
    getGuide() { return cleanGuide(current.slots.find(slot => slot.id === current.activeId).guide); },
    getRestartStage() { return current.slots.find(slot => slot.id === current.activeId).restartStage; },
    list() {
      return current.slots.map(({ id, savedAt, progress }) => ({ id, savedAt,
        pets: progress?.inventory?.length || 0, gold: progress?.wallet?.sunbeams || 0,
        rebirths: progress?.rebirths || 0, started: Boolean(progress) }));
    },
    saveProgress(progress) { return updateSlot(slot => !slot.restartStage && { progress }, { mirrorProgress: true }); },
    saveGuide(guide) { return updateSlot(slot => !slot.restartStage && { guide: cleanGuide(guide) }); },
    restart(id) {
      const confirmed = current.slots.find(slot => slot.id === id);
      return transact(state => {
        const selected = state.slots.find(slot => slot.id === id);
        if (!selected || selected.revision !== confirmed?.revision) return null;
        const restarted = { ...newSlot(id, now()), revision: selected.revision + 1, restartStage: 'opening' };
        return { ...state, activeId: id, slots: state.slots.map(slot => slot === selected ? restarted : slot) };
      }, { selection: true });
    },
    advanceRestart() {
      return updateSlot(slot => slot.restartStage === 'opening' && { restartStage: 'starter' }, { selection: true });
    },
    finishRestart(progress) {
      return updateSlot(slot => slot.restartStage === 'starter' && record(progress) && {
        progress, guide: { ...defaultGuide(), mode: 'guided' }, restartStage: undefined
      }, { selection: true });
    },
    create() {
      return transact(state => state.slots.length < maxSaveSlots ? {
        ...state, activeId: state.nextId, nextId: state.nextId + 1,
        slots: [...state.slots, newSlot(state.nextId, now())]
      } : null, { selection: true });
    },
    hasImportSpace() { return current.slots.length < maxSaveSlots || current.slots.some(vacant); },
    importBackup(text) {
      const backup = parseAdventureBackup(text, now());
      if (!backup) return false;
      return transact(state => {
        const empty = state.slots.find(vacant);
        if (empty) {
          const restored = { ...empty, ...backup, revision: empty.revision + 1 };
          return { ...state, activeId: empty.id, slots: state.slots.map(slot => slot === empty ? restored : slot) };
        }
        if (state.slots.length >= maxSaveSlots) return null;
        const restored = newSlot(state.nextId, backup.savedAt, backup.progress, backup.guide);
        return { ...state, activeId: restored.id, nextId: restored.id + 1, slots: [...state.slots, restored] };
      }, { selection: true });
    },
    select(id) {
      return transact(state => state.slots.some(slot => slot.id === id) ? { ...state, activeId: id } : null,
        { selection: true });
    },
    remove(id) {
      return transact(state => {
        if (!state.slots.some(slot => slot.id === id)) return null;
        const slots = state.slots.filter(slot => slot.id !== id);
        if (!slots.length) return { ...state, activeId: state.nextId, nextId: state.nextId + 1,
          slots: [newSlot(state.nextId, now())] };
        return { ...state, slots, activeId: state.activeId === id ? slots[0].id : state.activeId };
      }, { selection: true });
    },
    export(id) {
      const slot = current.slots.find(item => item.id === id);
      return slot?.progress ? { game: 'Petverse Online', schema, adventure: slot.id,
        savedAt: slot.savedAt, progress: slot.progress, guide: cleanGuide(slot.guide) } : null;
    },
    exportBeforeChromatic(id) {
      try {
        const backup = JSON.parse(storage.getItem(preChromaticBackupKey));
        const slot = backup?.slots?.find(slot => slot.id === id);
        return slot?.progress ? { game: 'Petverse Online', schema, adventure: slot.id,
          savedAt: slot.savedAt, progress: slot.progress, guide: cleanGuide(slot.guide) } : null;
      } catch { return null; }
    }
  };
}
