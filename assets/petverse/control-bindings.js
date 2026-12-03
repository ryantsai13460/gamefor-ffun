export const controlBindings = Object.freeze([
  ['forwardKey', 'Walk forward', 'KeyW', 'forward'], ['backKey', 'Walk backward', 'KeyS', 'back'],
  ['leftKey', 'Move left', 'KeyA', 'left'], ['rightKey', 'Move right', 'KeyD', 'right'],
  ['jumpKey', 'Jump', 'Space', 'jump'], ['sprintKey', 'Sprint', 'ControlLeft', 'sprint'],
  ['shiftLockKey', 'Shift Lock', 'ShiftLeft', 'shiftLock'], ['interactKey', 'Interact', 'KeyE', 'interact'],
  ['slowWalkKey', 'Walk slowly', 'AltLeft', 'slowWalk'], ['inventoryKey', 'Inventory', 'KeyI', 'inventory'],
  ['encyclopediaKey', 'Pet encyclopedia', 'KeyB', 'encyclopedia'], ['mapKey', 'World map', 'KeyM', 'map'],
  ['journalKey', 'Quest journal', 'KeyJ', 'journal'], ['recallPetsKey', 'Recall pets', 'KeyR', 'recallPets'],
  ['quickTravelKey', 'Quick teleport', 'KeyT', 'quickTravel'], ['customizePetKey', 'Pet customization', 'KeyP', 'customizePet'],
  ['shoulderKey', 'Switch camera shoulder', 'KeyQ', 'shoulder'], ['fullscreenKey', 'Fullscreen', 'KeyF', 'fullscreen']
].map(([id, label, key, action]) => Object.freeze({ id, label, key, action })));

const letters = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'].map(letter => ['Key' + letter, letter]);
const digits = [...'0123456789'].map(digit => ['Digit' + digit, digit]);
const arrows = [['ArrowUp', 'Up Arrow'], ['ArrowDown', 'Down Arrow'], ['ArrowLeft', 'Left Arrow'], ['ArrowRight', 'Right Arrow']];
const modifiers = [['ShiftLeft', 'Left Shift'], ['ShiftRight', 'Right Shift'], ['ControlLeft', 'Ctrl'],
  ['ControlRight', 'Right Ctrl'], ['AltLeft', 'Alt'], ['AltRight', 'Right Alt']];
export const bindingChoices = Object.freeze([...letters, ...digits, ...arrows, ['Space', 'Space'], ...modifiers]);
const labelByCode = new Map([...bindingChoices, ['Escape', 'Escape'], ['Enter', 'Enter']]);
export const keyLabel = code => labelByCode.get(code) || code || '';

const modifiersById = {
  shiftLockKey: new Set(['ShiftLeft', 'ShiftRight']), sprintKey: new Set(['ControlLeft', 'ControlRight']),
  slowWalkKey: new Set(['AltLeft', 'AltRight'])
};
const modifierCodes = new Set(modifiers.map(([code]) => code));
const reserved = new Set(['Escape', 'Enter', 'Tab', 'Backspace', 'Delete', 'Home', 'End', 'PageUp', 'PageDown', 'MetaLeft', 'MetaRight']);
const fallbackKeys = ['KeyO', 'KeyK', 'KeyL', 'KeyU', 'KeyV', 'KeyX', 'KeyZ', ...letters.map(([code]) => code), ...digits.map(([code]) => code)];

function usable(id, code) {
  return labelByCode.has(code) && !reserved.has(code) && (!modifierCodes.has(code) || modifiersById[id]?.has(code));
}

export function bindingConflict(controls, id, code) {
  if (!usable(id, code)) return 'Choose a letter, number, arrow, Space, or this action’s modifier. Browser navigation keys stay reserved.';
  const match = controlBindings.find(binding => binding.id !== id && controls[binding.id] === code);
  return match ? `${keyLabel(code)} is already assigned to ${match.label}.` : '';
}

export const defaultBindings = Object.freeze(Object.fromEntries(controlBindings.map(({ id, key }) => [id, key])));

export function restoreBindings(stored) {
  const result = {};
  const assigned = new Set();
  // Keep explicit legacy bindings, including Shift Lock on Q and sprint on R or B.
  for (const { id } of controlBindings) {
    const code = stored?.[id];
    if (!usable(id, code) || assigned.has(code)) continue;
    result[id] = code;
    assigned.add(code);
  }
  for (const { id, key } of controlBindings) {
    if (result[id]) continue;
    const code = assigned.has(key) ? fallbackKeys.find(candidate => !assigned.has(candidate)) : key;
    result[id] = code;
    assigned.add(code);
  }
  return result;
}

const baseAliases = { ArrowUp: 'forward', ArrowDown: 'back', ArrowLeft: 'left', ArrowRight: 'right',
  Enter: 'interact', Escape: 'escape' };

export function controlAction(controls, code) {
  const exact = controlBindings.find(binding => (controls[binding.id] || binding.key) === code);
  if (exact) return exact.action;
  if (code === 'ControlRight' && controls.sprintKey === 'ControlLeft') return 'sprint';
  if (code === 'ShiftRight' && controls.shiftLockKey === 'ShiftLeft') return 'shiftLock';
  if (code === 'AltRight' && controls.slowWalkKey === 'AltLeft') return 'slowWalk';
  return Object.hasOwn(baseAliases, code) ? baseAliases[code] : undefined;
}
