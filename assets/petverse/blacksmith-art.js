import * as THREE from './vendor/three/three.module.min.js';
import { BLACKSMITH_BUILDING, BLACKSMITH_OBSTACLES, BLACKSMITH_SITE } from './realm16.js?v=20261203-2';

export function createBlacksmith(kit, { groupAt, label, batch }) {
  const { x, z, width, depth, doorway } = BLACKSMITH_BUILDING;
  const group = groupAt(x, 0, z);
  const roof = new THREE.Group();
  const shell = new THREE.Group();
  group.name = 'Rowan’s Blacksmith';
  group.add(roof, shell);
  const { mesh, paint, steel } = kit;
  const stone = paint('#7e8782');
  const saddle = paint('#aeb1a0');
  const wood = paint('#b48569');
  const timber = paint('#5e5148');
  const slate = paint('#466771');
  const copper = paint('#c89b6c', .01, .4, 'polished');
  const hearth = paint('#ffaa65', .68, .16, 'polished');
  const iron = steel('#80919a');
  const front = depth / 2;
  const flank = width / 2;
  const wall = (parent, material, px, py, pz, w, h, d, rotation) => {
    const part = mesh(parent, 'box', material, px, py, pz, w, h, d, rotation);
    part.castShadow = true;
    return part;
  };

  wall(shell, saddle, 0, .065, 0, width + .45, .13, depth + .37);
  wall(shell, stone, 0, .17, 0, width, .09, depth);
  wall(shell, saddle, 0, .099, front + .3, doorway + .39, .115, .42);
  for (let row = 0; row < 8; row++) {
    for (let column = 0; column < 10; column++) {
      wall(shell, (row * 11 + column * 3) % 7 < 2 ? stone : saddle,
        (column - 4.5) * .57, .225, (row - 3.5) * .66, .542, .035, .628);
    }
  }
  for (const side of [-1, 1]) {
    wall(shell, wood, side * flank, 1.55, 0, .22, 2.7, depth);
    wall(shell, stone, side * flank, .478, 0, .33, .55, depth + .16);
    const w = (width - doorway) / 2;
    const px = side * (flank + doorway * .5) / 2;
    wall(shell, wood, px, 1.55, front, w, 2.7, .22);
    wall(shell, stone, px, .478, front, w, .55, .32);
    wall(shell, copper, px, 1.75, front + .135, .96, .94, .085);
    wall(shell, paint('#ffd8a0', .32), px, 1.75, front + .185, .74, .72, .05);
    wall(shell, timber, px, 1.75, front + .216, .061, .74, .044);
    for (const edge of [-front, front]) wall(shell, timber, side * flank, 1.61, edge, .28, 3.17, .28);
    wall(shell, timber, side * doorway / 2, 1.45, front, .26, 2.51, .31);
    wall(roof, slate, side * 1.69, 3.53, -.03, 3.91, .20, depth + .82, [0, 0, side * -.386]);
    wall(roof, timber, side * 3.50, 2.78, -.03, .17, .24, depth + .93);
    for (let row = 0; row < 5; row++) {
      wall(roof, paint(row % 2 ? '#63838b' : '#648f94'), side * (.165 + row * .68),
        4.22 - row * .278, -.03, .044, .122, depth + .85, [0, 0, side * -.386]);
    }
  }
  wall(shell, wood, 0, 1.55, -front, width, 2.7, .22);
  wall(shell, stone, 0, .477, -front, width, .55, .32);
  wall(shell, timber, 0, 2.75, front, width + .22, .34, .30);

  for (const [y, w] of [[2.91, width], [3.18, 5.1], [3.45, 3.74], [3.72, 2.39], [3.99, 1.05]]) {
    for (const edge of [-front, front]) wall(roof, timber, 0, y, edge, w, .28, .22);
  }
  wall(roof, copper, 0, 4.32, 0, .21, .21, depth + .86);
  wall(roof, stone, -1.6, 4.02, -2.33, .76, 2.06, .77);
  wall(roof, saddle, -1.6, 5.11, -2.33, .99, .23, .99);
  label(roof, 'Rowan’s Blacksmith', '#ffcf98', 5.42, 'Craft and upgrade tools');

  const furnace = new THREE.Group();
  group.add(furnace);
  const glow = new THREE.PointLight('#ff9e64', 7.5, 6, 2);
  glow.position.set(-1.55, 1.27, -1.52);
  furnace.add(glow);
  wall(furnace, stone, -1.6, .71, -2.33, 1.58, 1.22, 1.4);
  wall(furnace, timber, -1.6, .90, -1.609, .81, .74, .031);
  const coals = wall(furnace, hearth, -1.6, .728, -1.578, .75, .23, .042);
  wall(furnace, stone, -1.6, 1.72, -2.33, 1.43, .69, 1.4);
  wall(furnace, saddle, -1.6, 2.14, -2.33, 1.65, .18, 1.54);
  for (let piece = 0; piece < 5; piece++) {
    mesh(furnace, 'facet', piece % 2 ? hearth : copper, -1.88 + piece * .13, .78, -1.541,
      .10, .08 + piece % 3 * .035, .085, [.21, piece * .54, .16]);
  }
  wall(shell, timber, 2.09, .50, -1.93, .70, .55, .68);
  wall(shell, iron, 2.09, .81, -1.93, .45, .30, .44);
  wall(shell, iron, 2.09, 1.045, -1.93, .94, .19, .47);
  mesh(shell, 'cone', iron, 1.52, 1.032, -1.93, .42, .57, .40, [0, 0, Math.PI / 2]);
  for (const offset of [-.60, .13, .88]) {
    wall(shell, timber, 2.62, 1.72, offset, .071, .47, .069);
    wall(shell, iron, 2.62, 1.95, offset, .14, .11, .25);
  }

  const smith = groupAt(BLACKSMITH_SITE.x - x, 0, BLACKSMITH_SITE.z - z, group);
  smith.position.y = .24;
  mesh(smith, 'soft', wood, 0, 1.02, 0, .35, .44, .24);
  mesh(smith, 'box', timber, 0, .86, .13, .44, .43, .23);
  mesh(smith, 'soft', '#d6a27e', 0, 1.57, .012, .235, .253, .212);
  mesh(smith, 'round', '#705c51', 0, 1.46, .16, .18, .135, .087);
  mesh(smith, 'round', iron, 0, 1.766, -.018, .27, .10, .221);
  mesh(smith, 'box', copper, 0, 1.71, .165, .37, .08, .09);
  for (const side of [-1, 1]) {
    mesh(smith, 'soft', '#2f3c47', side * .132, .48, .009, .127, .28, .106);
    mesh(smith, 'soft', '#5b5049', side * .132, .225, .086, .139, .115, .182);
    mesh(smith, 'soft', wood, side * .36, .95, .015, .101, .256, .113, [0, 0, side * .16]);
    mesh(smith, 'round', '#2c2527', side * .085, 1.595, .201, .026, .029, .018);
  }
  const sign = label(smith, 'Blacksmith Rowan', '#ffdeb4', 2.28);
  sign.visible = false;
  batch(shell);
  batch(roof);
  const obstacle = BLACKSMITH_OBSTACLES.map(([px, pz, radius, height]) => ({ x: px, z: pz, radius, height }));
  function occupies(px, pz, padding = 0) {
    return Math.abs(px - x) < flank + padding && Math.abs(pz - z) < front + padding;
  }
  function updateScenery(time, graphics, position) {
    const indoors = position && occupies(position.x, position.z, -.20);
    roof.visible = !indoors;
    sign.visible = Boolean(indoors);
    const spark = graphics.reducedMotion ? 0 : Math.sin(time * 5.4) * .12 + Math.sin(time * 8.6) * .08;
    glow.intensity = 7.5 + spark * 8;
    coals.scale.y = .23 + spark * .08;
  }
  return { target: { ...BLACKSMITH_SITE, group: smith }, obstacles: obstacle, occupies, updateScenery };
}
