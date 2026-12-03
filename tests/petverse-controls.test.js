import assert from 'node:assert/strict';
import test from 'node:test';
import { bindingConflict, controlAction, controlBindings, defaultBindings, restoreBindings } from '../assets/petverse/control-bindings.js';
import { readController } from '../assets/petverse/controller-input.js';

test('bindings reject collisions and reserved keys and retain remapped actions', () => {
  assert.match(bindingConflict(defaultBindings, 'shiftLockKey', 'KeyQ'), /Switch camera shoulder/);
  assert.match(bindingConflict(defaultBindings, 'shiftLockKey', 'Tab'), /reserved/);
  assert.equal(bindingConflict(defaultBindings, 'shiftLockKey', 'KeyC'), '');
  const controls = restoreBindings({ forwardKey: 'ArrowUp', shiftLockKey: 'KeyC' });
  assert.equal(controlAction(controls, 'ArrowUp'), 'forward');
  assert.equal(controlAction(controls, 'KeyW'), undefined);
  assert.equal(controlAction(controls, 'KeyC'), 'shiftLock');
  assert.equal(controlAction(controls, 'KeyF'), 'fullscreen');
});

test('existing custom Shift Lock, sprint and arrow bindings keep a unique key for each action', () => {
  const migrated = restoreBindings({ shiftLockKey: 'KeyQ', sprintKey: 'KeyR' });
  assert.equal(controlAction(migrated, 'KeyQ'), 'shiftLock');
  assert.equal(controlAction(migrated, 'KeyR'), 'sprint');
  assert.equal(controlAction(migrated, migrated.shoulderKey), 'shoulder');
  assert.equal(controlAction(migrated, migrated.recallPetsKey), 'recallPets');
  assert.equal(new Set(Object.values(migrated)).size, controlBindings.length);
  assert.equal(controlAction(migrated, 'ArrowUp'), 'forward');
  assert.equal(controlAction(migrated, 'Escape'), 'escape');
  assert.equal(controlAction(defaultBindings, 'AltRight'), 'slowWalk');
});

test('standard controllers ignore small stick drift and map gameplay buttons', () => {
  const buttons = Array.from({ length: 16 }, (_, i) => ({ pressed: [0, 2, 5, 10].includes(i) }));
  const pad = { index: 1, connected: true, mapping: 'standard', axes: [.07, -.14, .65, 0], buttons };
  const status = readController([null, pad]);
  assert.equal(status.id, 1);
  assert.equal(status.x, 0);
  assert.equal(status.z, 0);
  assert.ok(status.lookX > .5 && status.lookX < .65);
  assert.deepEqual([...status.buttons], ['jump', 'interact', 'shoulder', 'sprint']);
  buttons[12].pressed = true;
  assert.equal(readController([pad]).z, -1);
  assert.equal(readController([{ ...pad, connected: false }]), null);
});
