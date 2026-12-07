const detourAngles = [Math.PI / 6, Math.PI / 3, Math.PI / 2, Math.PI * 2 / 3];
const travelEpsilon = .018;

function offset(position, angle, distance) {
  return {
    x: position.x + Math.cos(angle) * distance,
    z: position.z + Math.sin(angle) * distance
  };
}

function clearSegment(position, angle, distance, open) {
  const intervals = Math.max(2, Math.ceil(distance / .3));
  for (let index = 1; index <= intervals; index++) {
    const point = offset(position, angle, distance * index / intervals);
    if (!open(point.x, point.z)) return false;
  }
  return true;
}

/** Advance along a clear route with enough flank memory to round an obstacle. */
export function followStep(position, target, requestedStep, side, open) {
  const dx = target.x - position.x;
  const dz = target.z - position.z;
  const distance = Math.hypot(dx, dz);
  const step = Math.min(requestedStep, distance);
  if (!Number.isFinite(step) || step <= 1e-6) return { x: position.x, z: position.z, side };
  const heading = Math.atan2(dz, dx);
  const lookAhead = Math.min(distance, Math.max(step, .78, step * 2.6));
  if (clearSegment(position, heading, lookAhead, open)) return { ...offset(position, heading, step), side: 0 };

  // Once committed to a flank, keep it until the forward lane opens.
  const turns = side < 0 ? [-1, 1] : [1, -1];
  for (const turn of turns) {
    for (const angle of detourAngles) {
      const direction = heading + angle * turn;
      if (clearSegment(position, direction, step, open)) return { ...offset(position, direction, step), side: turn };
    }
  }
  return { x: position.x, z: position.z, side };
}

const compactColumns = [0, 1, -1];
const splitColumns = [1, -1];

export function companionFormationSlot(index, size, scale, { giant = false, waiting = false } = {}) {
  if (giant) {
    const row = Math.floor(index / 2);
    const extra = Math.max(0, scale - 3);
    return {
      side: splitColumns[index % 2] * ((waiting ? 2.06 : 4.65) + extra + row * .62),
      back: (waiting ? 1.44 : 3.25) + extra + row * 3.35
    };
  }
  const single = size === 1;
  const columns = size > 4 ? compactColumns : splitColumns;
  const row = Math.floor(index / columns.length);
  const spacing = size > 4 ? 1.75 : 1.25;
  return {
    side: single ? 1.35 * scale : columns[index % columns.length] * (spacing * scale + row * .18),
    back: 1.68 * scale + row * Math.max(1.4, scale * 1.62) + (size > 4 ? .24 : 0)
  };
}

const slotOffsets = [
  [1, 1, 0], [1, 1, 1.45], [.72, .60, .14], [1.27, 1, .32],
  [-1, 1, .9], [-1, .65, .14], [0, 1, 2.3], [1, -.54, 0], [-1, -.54, 0]
];

/** Find the closest viable formation slot, ranking open spaces before crowded ones. */
export function companionTarget(anchor, facing, side, back, { scale, limit, open, occupied }) {
  const sin = Math.sin(facing);
  const cos = Math.cos(facing);
  const margin = Math.min(scale * .35, limit / 10);
  const clearance = Math.min(2.4, scale * .93);
  const clamp = number => Math.max(-limit + margin, Math.min(limit - margin, number));
  let backup;
  let bestOverlap = Infinity;
  for (const [sideFactor, backFactor, rear] of slotOffsets) {
    const lateral = side * sideFactor;
    const following = back * backFactor + rear;
    const x = clamp(anchor.x - sin * following + cos * lateral);
    const z = clamp(anchor.z - cos * following - sin * lateral);
    if (Math.hypot(x - anchor.x, z - anchor.z) < clearance || !open(x, z, margin)) continue;
    let overlap = 0;
    for (const other of occupied || []) {
      overlap += Math.max(0, .60 * (scale + other.scale) - Math.hypot(other.target.x - x, other.target.z - z));
    }
    if (overlap === 0) return { x, z };
    if (overlap < bestOverlap) {
      backup = { x, z };
      bestOverlap = overlap;
    }
  }
  return backup;
}

/** Accelerate away from rest and brake before the target; side belongs to this pet only. */
export function approachCompanion(position, target, previous, { dt, huge = false, working = false, preferredSide = 0, open }) {
  const distance = Math.hypot(target.x - position.x, target.z - position.z);
  const elapsed = Math.max(0, Number.isFinite(dt) ? dt : 0);
  const prior = previous?.speed || 0;
  const speedLimit = huge ? 9.8 : working ? 8.6 : 11.8;
  const acceleration = huge ? 13 : 22;
  const braking = huge ? 21 : 30;
  const desired = Math.min(speedLimit, Math.sqrt(2 * braking * Math.max(0, distance - .065)), distance * 5.5);
  const speed = Math.max(prior - braking * elapsed, Math.min(prior + acceleration * elapsed, desired));
  const amount = Math.min(distance, (prior + speed) * .5 * elapsed);
  const next = followStep(position, target, amount, previous?.side || preferredSide, open);
  const moved = Math.hypot(next.x - position.x, next.z - position.z);
  return { ...next, speed: Math.min(speed, elapsed ? moved / elapsed + acceleration * elapsed : speed) };
}

/** Maintain a small space between approaching companions without forcing a blocked route. */
export function companionSpace(position, scale, occupied, elapsed, open) {
  let dx = 0, dz = 0;
  for (const other of occupied || []) {
    const point = other.group.position;
    const x = position.x - point.x;
    const z = position.z - point.z;
    const distance = Math.hypot(x, z);
    const safe = .48 * (scale + other.scale);
    if (distance < travelEpsilon || distance >= safe) continue;
    const push = Math.min(safe - distance, elapsed * 2.4) / distance;
    dx += x * push;
    dz += z * push;
  }
  const x = position.x + dx;
  const z = position.z + dz;
  return (dx || dz) && open(position.x + dx / 2, position.z + dz / 2) && open(x, z) ? { x, z } : position;
}
