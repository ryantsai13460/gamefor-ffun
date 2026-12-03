import * as THREE from './vendor/three/three.module.min.js';
import { OUTPOST_OBSERVATORY, RESEARCH_DISTRICTS, RESEARCH_NPCS, RESEARCH_REALM, SUNSTEP_RESEARCH_SITES,
  researchStationObstacles } from './research-sites.js?v=20261203-5';

const TAU = Math.PI * 2;
const timber = '#62524f';
const trim = '#d0b388';
const stone = '#7a8c8c';
const tile = '#a4aaa3';
const ivory = '#e9daca';
const iron = '#58676f';

const staffStyles = {
  research: { coat: '#3d7069', skin: '#cf997b', hair: '#574a4e', gear: 'visor' },
  metals: { coat: '#4e647a', skin: '#e6ba99', hair: '#a96f58', gear: 'helmet' },
  market: { coat: '#8e604d', skin: '#af725b', hair: '#302a37', gear: 'hat' },
  quests: { coat: '#507d71', skin: '#e6be9a', hair: '#7b654c', gear: 'cap' },
  fusion: { coat: '#655a8b', skin: '#be8967', hair: '#41405d', gear: 'visor' },
  upgrade: { coat: '#6d734e', skin: '#ca9670', hair: '#664853', gear: 'helmet' },
  endgame: { coat: '#49486d', skin: '#b4826d', hair: '#9f91a5', gear: 'hat' },
  collection: { coat: '#926959', skin: '#e4ad91', hair: '#68464e', gear: 'cap' },
  rarity: { coat: '#536188', skin: '#ad745c', hair: '#382c49', gear: 'hat' }
};

function placeStaff(group, kit, npc, animated) {
  const { mesh, paint } = kit;
  const { coat, skin, hair, gear } = staffStyles[npc.role];
  const staff = new THREE.Group();
  staff.position.y = .145;
  staff.name = npc.name;
  group.add(staff);
  const marker = new THREE.Group();
  group.add(marker);
  const badge = paint(npc.accent, .12, .16, 'polished');
  const body = new THREE.Group();
  body.name = 'Staff body';
  body.position.y = .87;
  staff.add(body);
  const arms = [];
  for (const side of [-1, 1]) {
    mesh(staff, 'soft', '#39424c', side * .142, .35, -.027, .135, .28, .112);
    mesh(staff, 'soft', timber, side * .142, .12, .062, .144, .102, .179);
    const upper = new THREE.Group();
    const lower = new THREE.Group();
    upper.position.set(side * .26, .317, -.035);
    lower.position.y = -.22;
    upper.name = side < 0 ? 'Left shoulder' : 'Right shoulder';
    lower.name = 'Elbow';
    body.add(upper);
    upper.add(lower);
    mesh(upper, 'soft', coat, 0, -.108, 0, .105, .160, .112);
    mesh(lower, 'soft', coat, 0, -.080, 0, .092, .137, .104);
    mesh(lower, 'soft', skin, 0, -.200, .016, .074, .075, .087);
    arms.push({ upper, lower, side });
  }
  mesh(body, 'soft', coat, 0, .07, -.035, .295, .42, .231);
  mesh(body, 'box', badge, .092, .146, .179, .138, .082, .033, [0, .2, -.15]);
  if (npc.role === 'rarity') {
    mesh(body, 'box', badge, 0, -.19, .137, .438, .051, .137);
    mesh(body, 'gem', badge, 0, .269, .131, .069, .095, .052);
  }
  const head = new THREE.Group();
  head.name = 'Staff head';
  head.position.y = .49;
  body.add(head);
  mesh(head, 'soft', skin, 0, .083, .03, .222, .248, .217);
  mesh(head, 'soft', hair, 0, .214, -.043, .232, .181, .231);
  const eyes = [];
  for (const side of [-1, 1]) {
    mesh(head, 'soft', hair, side * .187, .103, .01, .056, .112, .11);
    eyes.push(mesh(head, 'round', '#332b3b', side * .078, .103, .231, .025, .029, .014));
  }
  mesh(head, 'round', skin, 0, .041, .237, .043, .039, .034);
  if (gear === 'hat' || gear === 'cap') {
    mesh(head, 'beam', coat, 0, .276, .015, gear === 'hat' ? .35 : .238, .057, .31);
    mesh(head, 'soft', coat, 0, .322, -.052, .239, .119, .221);
    if (gear === 'hat') mesh(head, 'beam', npc.accent, 0, .299, -.046, .202, .045, .196);
  } else if (gear === 'helmet') {
    mesh(head, 'soft', paint(iron, .02, .27, 'polished'), 0, .296, -.016, .267, .145, .232);
    mesh(head, 'box', badge, 0, .281, .222, .30, .070, .065);
  } else {
    for (const side of [-1, 1]) {
      mesh(head, 'ring', iron, side * .083, .104, .241, .071, .054, .062);
    }
    mesh(head, 'box', iron, 0, .122, .256, .044, .021, .021);
  }
  const guide = mesh(marker, 'gem', badge, 0, 2.075, .017, .087, .139, .087);
  animated.push((time, moving, position) => {
    const phase = npc.x * .51 + npc.z * .26;
    const cycle = moving ? time : 0;
    const awake = moving ? 1 : 0;
    const near = moving && position ? 1 - THREE.MathUtils.smoothstep(
      Math.hypot(position.x - npc.x, position.z - npc.z), 2, 6) : 0;
    const wave = near * (.5 + .5 * Math.sin(cycle * 1.45 + phase)) ** 6;
    body.position.y = .87 + awake * .016 * Math.sin(cycle * 2.25 + phase);
    body.rotation.z = awake * .029 * Math.sin(cycle * 1.26 + phase);
    head.rotation.x = awake * .056 * Math.sin(cycle * 1.7 + phase) + wave * .085;
    head.rotation.y = awake * .095 * Math.sin(cycle * .93 + phase);
    if (near) {
      const direction = Math.atan2(position.x - npc.x, position.z - npc.z) - npc.heading;
      const turn = Math.atan2(Math.sin(direction), Math.cos(direction));
      head.rotation.y += THREE.MathUtils.clamp(turn, -.56, .56) * near;
    }
    const blinkPhase = THREE.MathUtils.euclideanModulo(cycle + phase, 4.65);
    const open = 1 - awake * Math.max(0, 1 - Math.abs(blinkPhase - .15) / .115);
    for (const eye of eyes) eye.scale.y = .029 * (.15 + .85 * open);
    for (const { upper, lower, side } of arms) {
      const welcoming = side > 0 ? wave : 0;
      upper.rotation.x = .09 + awake * side * .06 * Math.sin(cycle * 1.58 + phase) - welcoming * 1.18;
      upper.rotation.z = side * (.18 + welcoming * .26);
      lower.rotation.x = -.08 - welcoming * (.80 + .39 * Math.sin(cycle * 9));
    }
    guide.rotation.y = moving ? time * .58 : .37;
    guide.position.y = 2.075 + awake * .055 * Math.sin(cycle * 1.9 + phase);
  });
  return staff;
}

function advanceStation(group, kit, npc) {
  const { mesh, paint, steel } = kit;
  const accent = paint(npc.accent, .05, .24, 'polished');
  const rarity = npc.role === 'rarity';
  const common = new THREE.Group();
  group.add(common);
  mesh(common, 'beam', stone, 0, .045, -.36, 2.34, .09, 1.84, [0, .098, 0]);
  mesh(common, 'beam', tile, 0, .102, -.36, 2.24, .10, 1.77, [0, .098, 0]);

  if (npc.covered) {
    const canvas = paint(npc.role === 'endgame' ? '#526780' : staffStyles[npc.role].coat);
    const cloth = paint(npc.accent);
    for (const side of [-1, 1]) {
      for (const z of [-1.74, .42]) {
        mesh(common, 'box', rarity ? iron : timber, side * 1.91, 1.27, z, .135, 2.42, .135);
        mesh(common, 'box', trim, side * 1.91, 2.39, z, .186, .113, .181);
      }
      if (rarity) {
        mesh(common, 'ring', paint('#fff5bf', .25, .28, 'polished'), side * 1.73, 2.00, .54, .16, .16, .16);
        mesh(common, 'gem', paint('#fff5bf', .22, .13, 'polished'), side * 1.73, 2.00, .545, .06, .12, .06);
      }
    }
    for (let column = 0; column < 9; column++) {
      const x = (column - 4) * .466;
      const shade = column % 2 ? canvas : cloth;
      mesh(common, 'box', shade, x, 2.46, -.63, .473, .093, 2.61, [.13, 0, 0]);
      mesh(common, 'box', shade, x, 2.229, .674, .465, .189, .043, [.09, 0, 0]);
    }
    mesh(common, 'box', timber, 0, .42, -1.28, 2.99, .61, .54);
    mesh(common, 'box', trim, 0, .765, -1.28, 3.18, .115, .67);
    for (let index = 0; index < 5; index++) {
      const x = (index - 2) * .54;
      if (npc.role === 'market') {
        mesh(common, 'beam', index % 2 ? '#a4765e' : '#caa871', x, .925, -1.27, .191, .22 + (index % 3) * .064, .186);
        mesh(common, 'gem', accent, x, 1.14, -1.235, .106, .154, .108, [.1, index * .38, .24]);
      } else if (rarity) {
        const enamel = ['#f1b66e', '#cfb3f0', '#f2e09e', '#9bdddd', '#b7d4ef'][index];
        mesh(common, 'beam', iron, x, .862, -1.28, .191, .086, .191);
        mesh(common, 'gem', paint(enamel, .20, .25, 'polished'), x, 1.030, -1.28,
          .106, .185 + (index % 2) * .027, .106, [0, index * .57, .22]);
      } else {
        mesh(common, 'gem', index % 2 ? accent : steel('#9eb1bb', true), x, .963, -1.274,
          .138, .20 + index % 3 * .06, .145, [.31, index * .57, -.23]);
      }
    }
  } else {
    mesh(common, 'box', stone, 0, .46, -1.45, 2.86, .66, .63);
    mesh(common, 'box', ivory, 0, .822, -1.45, 3.02, .105, .74);
    mesh(common, 'box', timber, 0, 1.74, -1.93, 1.33, .53, .102);
    mesh(common, 'box', accent, 0, 1.74, -1.851, 1.13, .34, .08);
    mesh(common, 'gem', ivory, 0, 1.74, -1.78, .093, .123, .043, [0, 0, .24]);
    for (const side of [-1, 1]) {
      mesh(common, 'box', timber, side * 1.42, 1.19, -1.88, .12, 2.17, .13);
      mesh(common, 'gem', accent, side * 1.41, 2.30, -1.88, .11, .18, .11);
    }
    for (let index = -2; index <= 2; index++) {
      const x = index * .49;
      if (npc.role === 'research' || npc.role === 'metals' || npc.role === 'fusion') {
        mesh(common, 'beam', iron, x, .90, -1.436, .157, .11, .157);
        mesh(common, 'gem', index % 2 === 0 ? accent : steel('#aac3c8', true), x, 1.064, -1.43, .115,
          .15 + Math.abs(index) * .049, .112, [.14, index * .6, -.23]);
      } else {
        mesh(common, 'box', index % 2 ? ivory : accent, x, .945, -1.48, .27, .108, .30, [0, index * .14, 0]);
        mesh(common, 'box', timber, x, 1.014, -1.48, .29, .049, .314, [0, index * .14, 0]);
      }
    }
  }
  return common;
}

function station(npc, group, ctx) {
  group.name = npc.label;
  group.rotation.y = npc.heading;
  const { kit, label, batch, animated } = ctx;
  batch(advanceStation(group, kit, npc));
  const villager = placeStaff(group, kit, npc, animated);
  if (npc.role === 'rarity') label(group, npc.label, npc.accent, 3.07, npc.name);
  else label(villager, npc.name, npc.accent, 2.30, npc.label);
  return { target: { ...npc, type: 'research-npc', group: villager }, obstacles: researchStationObstacles(npc) };
}

function districtMarker(ctx, district, zOffset) {
  const group = ctx.at(district.x, district.z + zOffset);
  group.name = district.label;
  const { mesh, paint } = ctx.kit;
  const gild = paint('#f4d2a7', .13, .17, 'polished');
  mesh(group, 'box', timber, 0, .72, 0, .17, 1.45, .17);
  mesh(group, 'box', iron, 0, 1.43, .03, .75, .39, .14);
  mesh(group, 'box', gild, 0, 1.46, .105, .53, .067, .052);
  ctx.label(group, district.label, '#fff0d0', 2.10);
}

export function createResearchDistricts(kit, { groupAt: at, label, batch }) {
  const interactables = [];
  const obstacles = [];
  const animated = [];
  const ctx = { kit, label, batch, animated, at };
  for (const npc of SUNSTEP_RESEARCH_SITES) {
    const { target, obstacles: local } = station(npc, at(npc.x, npc.z), ctx);
    interactables.push(target);
    obstacles.push(...local);
  }
  for (const [index, district] of Object.values(RESEARCH_DISTRICTS).entries()) {
    districtMarker(ctx, district, index === 0 ? 1.3 : -.72);
  }

  const ground = RESEARCH_DISTRICTS.grounds;
  const range = at(ground.x, ground.z);
  range.name = 'Companion practice gallery';
  const { mesh, paint } = kit;
  const chalk = paint('#dbc895', .06);
  for (const [i, px] of [-2.0, -.75, .5].entries()) {
    for (const pz of [-.15, 1.12]) {
      mesh(range, 'disc', stone, px, .05, pz, .51, 1, .42);
      mesh(range, 'ring', chalk, px, .066, pz, .445, .445, .395, [Math.PI / 2, 0, 0]);
      mesh(range, 'box', chalk, px, .079, pz, .47, .022, .065, [0, i * .22, 0]);
    }
  }
  batch(range);

  function occupies(x, z, extra = 0) {
    return Object.values(RESEARCH_DISTRICTS).some(district => Math.hypot(x - district.x, z - district.z) < district.radius + extra)
      || SUNSTEP_RESEARCH_SITES.some(site => Math.hypot(x - site.x, z - site.z) < 2.25 + extra);
  }

  return {
    interactables, obstacles, occupies,
    update(time, graphics, position) {
      if (position && Math.hypot(position.x, position.z) > 48) return;
      for (const animate of animated) animate(time, !graphics.reducedMotion, position);
    }
  };
}

export const OUTPOST_TRAILS = Object.freeze([
  [[0, 17.6], [0, 14.2], [.22, 9], [-.3, 5], [0, .25], [0, -6], [2, -12]],
  [[-6.5, -4.5], [-4.1, .0], [0, .25], [3.9, -.13], [6, -3]],
  [[-11.8, 2.6], [-8.3, 5.4], [-4.3, 5.5], [-.3, 5], [6.4, 5.5], [9.5, 4.6], [12.3, 1.05]]
]);

export function createResearchOutpost(ctx) {
  const { region, at, kit, label, floor, batch, animated } = ctx;
  const { mesh, paint, steel } = kit;
  const data = RESEARCH_NPCS.find(site => site.areaId === RESEARCH_REALM.id);
  const vendor = station(data, at(data.x - region.x, data.z - region.z), ctx);
  const obstacles = [...vendor.obstacles];

  const walk = at(0, 0, 'Celestial survey terraces');
  walk.position.y = 0;
  const steelBlue = steel('#779ead', true);
  const mint = paint('#bdfff1', .36, .29, 'polished');
  const shell = paint('#9cafbc');
  const flint = paint('#4e6075');
  const brass = paint('#c8ae76', .12, .38, 'polished');
  for (const [px, pz] of [[-2, 12], [2, 12], [-2.2, 6.8], [2.2, 6.8], [-6, 4.1], [6, 4.1], [-4.2, -5], [4.2, -5]]) {
    const y = floor(px, pz);
    mesh(walk, 'box', flint, px, y + .135, pz, .48, .27, .48);
    mesh(walk, 'beam', shell, px, y + .82, pz, .11, 1.46, .11);
    mesh(walk, 'beam', brass, px, y + 1.54, pz, .20, .08, .20);
    mesh(walk, 'gem', mint, px, y + 1.72, pz, .129, .179, .122);
  }

  const observatory = at(OUTPOST_OBSERVATORY.x - region.x, OUTPOST_OBSERVATORY.z - region.z, 'Aetherwatch Observatory');
  const turntable = new THREE.Group();
  observatory.add(turntable);
  mesh(observatory, 'beam', flint, 0, .21, 0, 4.42, .42, 3.97, [0, Math.PI / 8, 0]);
  mesh(observatory, 'beam', shell, 0, .49, 0, 3.93, .19, 3.66, [0, Math.PI / 8, 0]);
  mesh(observatory, 'beam', brass, 0, .61, 0, 1.07, .14, 1.07, [0, Math.PI / 8, 0]);
  mesh(observatory, 'beam', flint, 0, 1.06, 0, .52, 1.03, .53);
  mesh(observatory, 'beam', shell, 0, 1.62, 0, .75, .24, .70);
  const lens = mesh(turntable, 'gem', mint, 0, 3.34, 0, .59, 1.12, .59, [.16, .34, -.16]);
  for (let i = 0; i < 3; i++) {
    const size = 2.12 + i * .29;
    mesh(turntable, 'ring', i % 2 ? steelBlue : brass, 0, 3.47, 0, size, size, size, [.34 + i * .71, .52 * i, -.39 * i]);
  }
  for (let index = 0; index < 12; index++) {
    const bearing = index / 12 * TAU;
    const px = Math.cos(bearing) * 3.28;
    const pz = Math.sin(bearing) * 3.09;
    mesh(observatory, 'box', index % 3 ? steelBlue : mint, px, .60, pz, .147, .082, .44, [0, -bearing - Math.PI / 2, 0]);
    if (index % 3 !== 0) continue;
    mesh(observatory, 'gem', brass, px, 1.12, pz, .29, .54, .29, [0, bearing, .18]);
  }
  label(observatory, 'Aetherwatch Observatory', '#cef2f3', 6.23);
  const labelGroup = at(-6.37, -1.26, 'Quartermaster’s Exchange');
  label(labelGroup, 'Quartermaster’s Exchange', '#fae7bf', 2.06);
  animated.push((time, moving) => {
    turntable.rotation.y = moving ? time * .17 : .52;
    lens.position.y = 3.34 + (moving ? Math.sin(time * 1.43) * .14 : 0);
  });
  // The telescope pedestal is solid, with room to circle it on the raised terrace.
  obstacles.push(OUTPOST_OBSERVATORY);

  const rim = at(0, 0, 'Skyglass spires');
  rim.position.y = 0;
  for (let index = 0; index < 29; index++) {
    const angle = index * 2.39996;
    const radius = 14.8 + (index % 5) * 1.06;
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;
    if (Math.abs(x) < 4 && z > 13) continue;
    const y = floor(x, z);
    const h = .5 + index % 5 * .28;
    mesh(rim, 'facet', flint, x, y + h * .27, z, h * .83, h * .68, h * .63, [.17, angle, .16]);
    mesh(rim, 'gem', index % 2 === 0 ? steelBlue : mint,
      x - h * .28, y + h * .71, z + .012, h * .27, h * .87, h * .24, [.10, angle, -.26]);
    for (const offset of [-1, 1]) {
      mesh(rim, 'cone', offset > 0 ? '#838eb0' : '#64948d', x + offset * .51, y + .16, z + .48,
        .093, .34, .099, [0, angle, offset * .35]);
    }
  }
  batch(walk);
  batch(observatory);
  batch(rim);
  return { interactables: [vendor.target], obstacles };
}
