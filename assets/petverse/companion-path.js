const detourAngles = [Math.PI / 5, Math.PI * 2 / 5, Math.PI * 3 / 5];

export function followStep(position, target, step, side, open) {
  const heading = Math.atan2(target.z - position.z, target.x - position.x);
  const lookAhead = Math.min(step * 2.6, Math.hypot(target.x - position.x, target.z - position.z));
  function tryDirection(angle, distance) {
    const dx = Math.cos(angle), dz = Math.sin(angle);
    const x = position.x + dx * step, z = position.z + dz * step;
    if (open(x, z) && (distance <= step || open(position.x + dx * distance, position.z + dz * distance))) return { x, z };
    return null;
  }
  const direct = tryDirection(heading, lookAhead);
  if (direct) return { ...direct, side: 0 };
  for (const angle of detourAngles) {
    for (const turn of side < 0 ? [-1, 1] : [1, -1]) {
      const detour = tryDirection(heading + angle * turn, step);
      if (detour) return { ...detour, side: turn };
    }
  }
  return { x: position.x, z: position.z, side: 0 };
}
