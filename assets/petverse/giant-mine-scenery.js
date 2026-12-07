import * as THREE from './vendor/three/three.module.min.js';
import { GIANT_MINE_FIXTURES } from './special-biomes.js?v=20261207-3';

export function createGiantMineScenery({ region, group, kit, batch, at, floor, palette, label, obstacles }) {
  const { mesh, paint } = kit;
  const { cliffs, lamps, cart } = GIANT_MINE_FIXTURES;
  const charcoal = paint('#292733');
  const slate = paint(palette.rim, 0, .08);
  const seam = paint('#80647b');
  const frost = paint('#715d79');
  const wood = paint('#8c5342');
  const woodEdge = paint('#b57c55');
  const iron = paint('#424452', 0, .53, 'polished');
  const brass = paint('#dcac63', .06, .38, 'polished');
  const lantern = paint('#ffd697', .76, .13, 'polished');
  const glass = paint('#a6f3d1', .17, .32, 'polished');
  const scenery = new THREE.Group();
  scenery.name = 'Giant Mine rails and quarry works';
  group.add(scenery);

  function scaffold(x, z, name, build) {
    const prop = at(x, z, name);
    scenery.attach(prop);
    build(prop);
    return prop;
  }

  function block([x, z, radius], height) {
    obstacles.push({ x: region.x + x, z: region.z + z, radius, height });
  }

  for (const [index, fixture] of cliffs.entries()) {
    const [x, z, radius] = fixture;
    const height = [3.8, 4.9, 5.7, 4.6, 3.6][index];
    scaffold(x, z, 'Layered quarry face', rock => {
      mesh(rock, 'facet', charcoal, 0, .33 * height, 0, radius * 1.12, height * .65, radius * .61,
        [0, index * .32, (index - 2) * -.062]);
      mesh(rock, 'facet', slate, -.24, .59 * height, .09, radius * .8, height * .44, radius * .47,
        [.08, index * .73, .16]);
      mesh(rock, 'facet', frost, .42, .72 * height, -.28, radius * .61, height * .43, radius * .45,
        [0, index * .38, -.21]);
      for (const [band, y] of [[0, .24], [1, .47], [2, .70]]) {
        mesh(rock, 'gem', band === 1 ? seam : slate, (band - 1) * .31, height * y, radius * .42, radius * .67,
          .10 + band * .024, .24, [0, -.12 + index * .055, -.13]);
      }
    });
    block(fixture, height);
  }

  const shaft = scaffold(0, -13.0, 'Timber-framed excavation shaft', portal => {
    // A set-back shutter marks a closed haulage shaft while leaving the dig field open.
    mesh(portal, 'box', charcoal, 0, 1.37, -.07, 3.0, 2.70, .35);
    for (let plank = 0; plank < 7; plank++) {
      mesh(portal, 'box', plank % 2 ? wood : charcoal, 0, .36 + plank * .336, .15, 2.78, .25, .10);
    }
    for (const side of [-1, 1]) {
      mesh(portal, 'box', wood, side * 1.62, 1.48, .43, .35, 3.09, .47, [0, 0, -.09 * side]);
      mesh(portal, 'box', woodEdge, side * 1.65, 1.48, .68, .085, 2.82, .031, [0, 0, -.09 * side]);
      mesh(portal, 'box', iron, side * 1.72, .21, .45, .56, .45, .66);
      mesh(portal, 'box', brass, side * 1.53, 2.53, .68, .44, .13, .14);
      mesh(portal, 'box', wood, side * 1.11, 2.67, .41, .86, .24, .43, [0, 0, side * .64]);
      mesh(portal, 'beam', iron, side * .91, 1.33, .25, .07, 2.56, .08);
    }
    mesh(portal, 'box', woodEdge, 0, 3.07, .45, 3.63, .35, .57);
    mesh(portal, 'box', iron, 0, 3.4, .28, 3.95, .16, .83);
    mesh(portal, 'box', charcoal, 0, 2.95, .75, 1.86, .32, .12);
    mesh(portal, 'box', brass, 0, 2.81, .83, 1.61, .045, .06);
  });
  label(shaft, 'North Quarry', '#ffe2b3', 3.8, 'Haulage shaft sealed');

  const rails = new THREE.CatmullRomCurve3([[-5.0, 10.5], [-4.8, 8.6], [-4.6, 5], [-4.29, 1],
    [-3.7, -3.8], [-2.1, -7.4], [0, -10.2], [0, -12.95]].map(([x, z]) => new THREE.Vector3(x, 0, z)));
  let last = rails.getPointAt(0);
  const railSteps = 25;
  for (let step = 1; step <= railSteps; step++) {
    const next = rails.getPointAt(step / railSteps);
    const x = (next.x + last.x) / 2;
    const z = (next.z + last.z) / 2;
    const heading = Math.atan2(next.x - last.x, next.z - last.z);
    const trackLength = Math.hypot(next.x - last.x, next.z - last.z);
    const y = floor(x, z);
    mesh(scenery, 'box', wood, x, y + .043, z, 1.30, .08, .20, [0, heading, 0]);
    for (const side of [-1, 1]) {
      const rx = x + side * .46 * Math.cos(heading);
      const rz = z - side * .46 * Math.sin(heading);
      mesh(scenery, 'box', iron, rx, floor(rx, rz) + .084, rz, .088, .086, trackLength + .06, [0, heading, 0]);
    }
    last = next;
  }

  for (const fixture of lamps) {
    const [x, z] = fixture;
    scaffold(x, z, 'Amber mine lantern', stand => {
      mesh(stand, 'beam', iron, 0, .095, 0, .29, .19, .29);
      mesh(stand, 'box', wood, 0, .84, 0, .15, 1.67, .17);
      mesh(stand, 'box', woodEdge, 0, 1.64, 0, .51, .12, .16);
      mesh(stand, 'box', iron, .19, 1.37, 0, .25, .36, .26);
      mesh(stand, 'box', lantern, .19, 1.38, .13, .15, .23, .035);
      mesh(stand, 'box', lantern, .325, 1.38, 0, .038, .23, .14);
      mesh(stand, 'beam', brass, .19, 1.56, 0, .22, .12, .21, [0, .38, 0]);
    });
    block(fixture, 1.75);
  }

  scaffold(cart[0], cart[1], 'Loaded ore wagon', wagon => {
    wagon.rotation.y = -.05;
    mesh(wagon, 'box', iron, 0, .34, 0, .98, .13, 1.58);
    mesh(wagon, 'box', wood, 0, .71, 0, .83, .63, 1.18);
    for (const side of [-1, 1]) {
      for (const end of [-1, 1]) {
        mesh(wagon, 'beam', iron, side * .51, .23, end * .49, .24, .13, .24, [0, 0, Math.PI / 2]);
        mesh(wagon, 'beam', brass, side * .588, .23, end * .49, .10, .09, .10, [0, 0, Math.PI / 2]);
      }
      mesh(wagon, 'box', woodEdge, side * .49, .80, 0, .16, .69, 1.37, [0, 0, side * -.22]);
      mesh(wagon, 'box', iron, side * .54, 1.1, 0, .12, .075, 1.46);
      mesh(wagon, 'box', brass, side * .53, .67, 0, .09, .31, .15);
    }
    for (const [index, x, z] of [[0, -.22, -.34], [1, .14, -.21], [2, .27, .15], [3, -.13, .22], [4, .09, .46]]) {
      mesh(wagon, 'gem', index % 2 ? glass : seam, x, 1.10, z, .20 + index % 2 * .055,
        .27 + index % 3 * .07, .23, [.12, index * .25, -.23 + index * .14]);
    }
    mesh(wagon, 'box', iron, 0, .39, .91, .18, .10, .34);
  });
  block(cart, 1.47);
  batch(scenery);
}
