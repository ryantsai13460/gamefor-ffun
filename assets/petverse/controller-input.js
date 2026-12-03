const DEADZONE = .19;
const BUTTONS = [
  [0, 'jump'], [2, 'interact'], [3, 'inventory'], [4, 'map'], [5, 'shoulder'],
  [6, 'slowWalk'], [8, 'quickTravel'], [9, 'escape'], [10, 'sprint']
];

function stick(x, y) {
  const radius = Math.hypot(x, y);
  if (radius <= DEADZONE) return [0, 0];
  const magnitude = Math.min(1, (radius - DEADZONE) / (1 - DEADZONE)) / radius;
  return [x * magnitude, y * magnitude];
}

export function readController(gamepads) {
  for (const pad of gamepads || []) {
    if (!pad?.connected || pad.mapping !== 'standard') continue;
    const pressed = index => Boolean(pad.buttons[index]?.pressed);
    let [x, z] = stick(pad.axes[0] || 0, pad.axes[1] || 0);
    const [lookX, lookY] = stick(pad.axes[2] || 0, pad.axes[3] || 0);
    const dpadX = Number(pressed(15)) - Number(pressed(14));
    const dpadZ = Number(pressed(13)) - Number(pressed(12));
    if (dpadX || dpadZ) [x, z] = [dpadX, dpadZ];
    return { id: pad.index, x, z, lookX, lookY, buttons: new Set(BUTTONS.filter(([index]) => pressed(index)).map(([, action]) => action)) };
  }
  return null;
}
