import assert from 'node:assert/strict';
import test from 'node:test';
import { approachCompanion, companionFormationSlot, companionSpace, companionTarget, followStep } from '../assets/petverse/companion-path.js';
import { PETS } from '../assets/petverse/model.js';
import { animateCompanion, createModelKit, createPet } from '../assets/petverse/models.js';

const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const alwaysOpen = () => true;

test('companions accelerate and brake across frame rates without snapping to formation', () => {
  const target = { x: 6, z: 0 };
  for (const rate of [30, 60, 120]) {
    const dt = 1 / rate;
    let state = { x: 0, z: 0, speed: 0, side: 0 };
    let afterFirst = 0, peakSpeed = 0;
    for (let index = 0; index < rate * 3; index++) {
      const next = approachCompanion(state, target, state, { dt, open: alwaysOpen });
      if (!index) afterFirst = next.x;
      peakSpeed = Math.max(peakSpeed, next.speed);
      assert.ok(next.x >= state.x && next.x <= target.x);
      assert.ok(next.speed - state.speed <= 22 * dt + 1e-9);
      state = next;
    }
    assert.ok(afterFirst > 0 && afterFirst < .02, 'the first movement starts slowly');
    assert.ok(peakSpeed > 4);
    assert.ok(distance(state, target) < .075 && state.speed < .05);
  }
});

test('companions hold one flank around two obstacles and do not cross a thin wall', () => {
  const wall = followStep({ x: 0, z: 0 }, { x: 2, z: 0 }, 1.2, 0, x => x < .37 || x > .59);
  assert.ok(wall.x < .37);
  let state = { x: 0, z: 0, speed: 0, side: 0 };
  const target = { x: 8, z: 0 };
  const open = (x, z) => Math.hypot(x - 2, z) > 1.25 && Math.hypot(x - 5, z - .5) > .8;
  const flank = new Set();
  for (let frame = 0; frame < 180; frame++) {
    state = approachCompanion(state, target, state, { dt: 1 / 60, open });
    if (state.side) flank.add(state.side);
    assert.ok(open(state.x, state.z));
  }
  assert.ok(flank.size > 0);
  assert.ok(distance(state, target) < .075);
});

test('eight normal companions settle in staggered rows and giants leave clearance', () => {
  const leader = { x: 2, z: 3 };
  const party = [];
  for (let index = 0; index < 8; index++) {
    const { side, back } = companionFormationSlot(index, 8, 1);
    const target = companionTarget(leader, Math.PI / 3, side, back, { scale: 1, limit: 50, open: alwaysOpen, occupied: party });
    assert.ok(distance(target, leader) > 1.5);
    assert.ok(party.every(entry => distance(entry.target, target) >= 1.2));
    party.push({ scale: 1, target });
  }
  const compact = companionFormationSlot(0, 4, 1);
  assert.ok(compact.side < companionFormationSlot(1, 8, 1).side);
  const openMeadow = companionFormationSlot(1, 8, 4.5, { giant: true });
  const cave = companionFormationSlot(1, 8, 4.5, { giant: true, waiting: true });
  assert.ok(Math.abs(openMeadow.side) > Math.abs(cave.side));
  assert.ok(cave.back > 2 && openMeadow.back > cave.back);
  const neighbor = { group: { position: { x: -.4, z: 0 } }, scale: 1 };
  const start = { x: 0, z: 0 };
  assert.ok(companionSpace(start, 1, [neighbor], .07, alwaysOpen).x > start.x);
  assert.deepEqual(companionSpace(start, 1, [neighbor], .07, x => x < .01), start);
});

test('the Frostveil bird banks gradually, dips toward a crystal and resets with reduced motion', () => {
  const kit = createModelKit();
  try {
    const bird = createPet(PETS.find(species => species.id === 'silver-tack'), 'normal', kit);
    const rig = bird.userData.featuredRig;
    animateCompanion(bird, 2, { state: 'idle', dt: 1 / 60 });
    const idle = rig.body.position.y;
    const pose = { activity: .7, pace: 4.5, working: true, strikeAge: .14, turn: 2, dt: 1 / 60 };
    animateCompanion(bird, 2, pose);
    assert.ok(rig.bodyMotion.turn > 0 && rig.bodyMotion.turn < 1, 'turning starts gradually');
    assert.ok(rig.body.rotation.x > .1);
    assert.ok(rig.body.position.y < idle);
    animateCompanion(bird, 2, { ...pose, reducedMotion: true });
    assert.equal(rig.bodyMotion.turn, 0);
    assert.equal(rig.bodyMotion.activity, 0);
  } finally { kit.dispose(); }
});
