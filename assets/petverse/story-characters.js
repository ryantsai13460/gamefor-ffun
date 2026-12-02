import * as THREE from './vendor/three/three.module.min.js';

const sides = [-1, 1];

const palettes = {
  'professor-pebble': { name: 'Professor Pebble', skin: '#b87951', shade: '#985d4e', flush: '#c68167',
    hair: '#e3d6b0', hairShade: '#aa9b88', iris: '#5d7f62', coat: '#474b82', coatDark: '#353958',
    trim: '#dcc198', shirt: '#c0ae9a', boots: '#594353', glow: '#e8c37f' },
  mira: { name: 'Mira', skin: '#ae6b55', shade: '#86483c', flush: '#b56b61',
    hair: '#413044', hairShade: '#2e2333', iris: '#44817d', coat: '#497f77', coatDark: '#37635f',
    trim: '#dda666', shirt: '#bf7250', boots: '#5d4751', glow: '#f1ad68' },
  'gearsmith-atlas': { name: 'Gearsmith Atlas', skin: '#88583f', shade: '#663c34', flush: '#a06450',
    hair: '#302a38', hairShade: '#252632', iris: '#87713e', coat: '#814b48', coatDark: '#633b45',
    trim: '#e3a669', shirt: '#5b544f', boots: '#443644', glow: '#ec9d54' },
  luna: { name: 'Luna', skin: '#d7a682', shade: '#a07368', flush: '#d69787',
    hair: '#ddd3dc', hairShade: '#9d8ba6', iris: '#6466ab', coat: '#6b4d79', coatDark: '#493b63',
    trim: '#e4bf83', shirt: '#b2a5d0', boots: '#49394f', glow: '#edc58b' },
  'captain-fern': { name: 'Captain Fern', skin: '#c48d64', shade: '#9e674c', flush: '#d78c70',
    hair: '#7b5046', hairShade: '#543744', iris: '#667745', coat: '#5f7653', coatDark: '#4b5d46',
    trim: '#c4cd9b', shirt: '#b5ac78', boots: '#564946', glow: '#cee293' },
  'crystal-keeper': { name: 'The Crystal Keeper', skin: '#8b9d9c', shade: '#687e87', flush: '#8c9eab',
    hair: '#c2d5c9', hairShade: '#80979e', iris: '#60bba1', coat: '#506c78', coatDark: '#3f505e',
    trim: '#bae1b7', shirt: '#638a82', boots: '#425260', glow: '#a5eac5' }
};

function group(parent, x = 0, y = 0, z = 0) {
  const part = new THREE.Group();
  part.position.set(x, y, z);
  parent.add(part);
  return part;
}

function soft(kit, color) {
  return kit.paint(color, 0, 0, 'soft');
}

function tube(host, material, points, width, segments = 14) {
  const path = new THREE.CatmullRomCurve3(points.map(point => new THREE.Vector3(...point)));
  const item = new THREE.Mesh(new THREE.TubeGeometry(path, segments, width, 6), material);
  item.receiveShadow = true;
  host.add(item);
  return item;
}

function profile(host, material, stations, depth, z = 0) {
  const geometry = new THREE.LatheGeometry(stations.map(([y, radius]) => new THREE.Vector2(radius, y)), 32);
  const item = new THREE.Mesh(geometry, material);
  item.scale.z = depth;
  item.position.z = z;
  item.castShadow = item.receiveShadow = true;
  host.add(item);
  return item;
}

function trimBand(host, material, radius, depth, y, thickness = .016) {
  const geometry = new THREE.TorusGeometry(radius, thickness, 6, 32);
  geometry.rotateX(Math.PI / 2);
  const item = new THREE.Mesh(geometry, material);
  item.scale.z = depth;
  item.position.y = y;
  host.add(item);
  return item;
}

function coat(host, kit, colors, id) {
  const robes = id === 'luna' || id === 'crystal-keeper';
  const long = robes || id === 'professor-pebble' || id === 'captain-fern';
  const hem = robes ? .49 : long ? .65 : .82;
  const material = soft(kit, colors.coat);
  const trim = soft(kit, colors.trim);
  profile(host, material, [[hem, .35], [hem + .055, .395], [.98, .33], [1.21, .31],
    [1.42, .40], [1.54, .37], [1.61, .27], [1.65, .161]], .68);
  trimBand(host, soft(kit, colors.coatDark), .368, .66, hem + .026, .021);
  trimBand(host, trim, .342, .70, hem + .064, .012);
  kit.mesh(host, 'soft', soft(kit, colors.shirt), 0, 1.391, .224, .194, .205, .059);
  for (const side of sides) {
    tube(host, trim, [[side * .145, 1.584, .168], [side * .182, 1.458, .262],
      [side * .120, 1.318, .258], [side * .083, 1.193, .217], [side * .104, hem + .046, .251]], .019);
    kit.mesh(host, 'soft', material, side * .20, 1.52, .200, .092, .163, .047, [0, 0, side * .35]);
    const pocket = kit.mesh(host, 'soft', soft(kit, colors.coatDark), side * .237, 1.025, .178, .094, .106, .061, [.05, side * .28, side * .21]);
    pocket.castShadow = true;
    tube(host, trim, [[side * .148, 1.084, .22], [side * .213, 1.104, .231], [side * .271, 1.102, .201]], .009, 8);
  }
  trimBand(host, soft(kit, colors.boots), .331, .71, 1.081, .035);
  kit.mesh(host, 'box', kit.steel(colors.trim), 0, 1.08, .247, .141, .092, .05);
  kit.mesh(host, 'box', soft(kit, colors.coatDark), 0, 1.08, .275, .082, .057, .015);
}

function legs(host, kit, colors) {
  for (const side of sides) {
    const leg = group(host, side * .159, 0, 0);
    leg.rotation.y = side * .12;
    profile(leg, soft(kit, colors.coatDark), [[.24, .111], [.45, .126], [.69, .13], [.88, .141]], .90);
    profile(leg, soft(kit, colors.boots), [[.064, .127], [.09, .139], [.27, .118], [.38, .123], [.414, .115]], .90);
    kit.mesh(leg, 'soft', soft(kit, colors.boots), 0, .122, .097, .151, .102, .224).castShadow = true;
    kit.mesh(leg, 'soft', soft(kit, colors.hairShade), 0, .061, .097, .156, .053, .228);
    trimBand(leg, soft(kit, colors.trim), .119, .90, .377, .010);
    for (let index = 0; index < 2; index++) {
      tube(leg, soft(kit, colors.trim), [[-.064, .244 - index * .038, .112],
        [0, .235 - index * .035, .132], [.064, .244 - index * .038, .112]], .008, 8);
    }
  }
}

function arms(host, kit, colors) {
  return sides.map(side => {
    const arm = group(host, side * .347, 1.474, .011);
    arm.rotation.z = side * .13;
    const upper = kit.mesh(arm, 'soft', soft(kit, colors.coat), side * .035, -.141, 0, .113, .220, .120);
    upper.castShadow = true;
    const forearm = group(arm, side * .043, -.295, .007);
    forearm.rotation.x = -(.32 + (side > 0 ? .42 : 0));
    kit.mesh(forearm, 'soft', soft(kit, colors.coatDark), 0, -.104, 0, .096, .166, .097).castShadow = true;
    const cuff = kit.mesh(forearm, 'beam', soft(kit, colors.trim), 0, -.211, .009, .088, .06, .086, [0, .2, 0]);
    cuff.castShadow = true;
    const hand = group(forearm, 0, -.275, .014);
    kit.mesh(hand, 'soft', soft(kit, colors.skin), 0, 0, 0, .082, .11, .071);
    kit.mesh(hand, 'soft', soft(kit, colors.skin), -side * .052, .022, .036, .032, .048, .039, [0, 0, side * .40]);
    return { side, arm, forearm, hand, bend: forearm.rotation.x };
  });
}

function face(head, kit, colors, id) {
  const skin = soft(kit, colors.skin);
  const line = soft(kit, colors.shade);
  const hair = soft(kit, colors.hair);
  const shade = soft(kit, colors.hairShade);
  const broad = id === 'gearsmith-atlas' || id === 'captain-fern';
  const framing = broad ? 1.08 : 1;
  const base = kit.mesh(head, 'soft', skin, 0, -.009, .012, .290 * framing, .339, .267);
  base.castShadow = true;
  kit.mesh(head, 'soft', skin, 0, -.123, .102, .247 * framing, .200, .182);
  kit.mesh(head, 'soft', skin, 0, -.045, .257, .047, .083, .050, [-.17, 0, 0]);
  kit.mesh(head, 'bead', soft(kit, colors.flush), 0, -.078, .290, .050, .031, .044);
  const eyes = [];
  for (const side of sides) {
    kit.mesh(head, 'soft', skin, side * .281 * framing, -.034, -.005, .063, .107, .065, [0, side * -.21, side * -.13]);
    kit.mesh(head, 'bead', soft(kit, colors.flush), side * .311 * framing, -.035, .040, .027, .070, .031);
    kit.mesh(head, 'bead', soft(kit, colors.flush), side * .172 * framing, -.105, .224, .057, .030, .019, [0, side * .44, side * -.02]);
    const eye = group(head, side * .107 * framing, .034, .249);
    eye.rotation.y = side * .20;
    eyes.push(eye);
    kit.mesh(eye, 'bead', line, 0, .001, .002, .060, .045, .019);
    kit.mesh(eye, 'bead', soft(kit, '#fbefdf'), 0, -.005, .012, .052, .035, .025);
    kit.mesh(eye, 'bead', kit.paint(colors.iris, .03, .02, 'polished'), -.006, -.004, .032, .029, .032, .012);
    kit.mesh(eye, 'bead', kit.paint('#272d3a', 0, 0, 'polished'), -.006, -.004, .042, .015, .024, .008);
    kit.mesh(eye, 'bead', kit.paint('#fffae7', .19, 0, 'soft'), -.014, .007, .047, .009, .009, .004);
    tube(head, id === 'professor-pebble' ? shade : hair, [[side * .048, .104, .268],
      [side * .104, .127 + side * .008, .279], [side * .160, .113, .254]], .011, 8);
  }
  tube(head, line, [[-.069, -.123, .260], [-.031, -.140, .280],
    [.023, -.141, .280], [.066, -.121, .263]], .008, 11);
  kit.mesh(head, 'bead', soft(kit, colors.skin), 0, -.163, .270, .033, .009, .012);
  return eyes;
}

function shapeHair(head, kit, colors, id) {
  const main = soft(kit, colors.hair);
  const dark = soft(kit, colors.hairShade);
  kit.mesh(head, 'soft', main, 0, .128, -.076, .291, .245, .246).castShadow = true;
  if (id === 'gearsmith-atlas') {
    for (let index = 0; index < 10; index++) {
      const angle = index * Math.PI / 5;
      kit.mesh(head, 'bead', index % 3 ? main : dark, .235 * Math.sin(angle), .194 + (index % 3) * .024,
        -.025 + .17 * Math.cos(angle), .088, .090, .089);
    }
    return;
  }
  if (id === 'professor-pebble') {
    for (const side of sides) {
      kit.mesh(head, 'soft', main, side * .250, .054, -.073, .081, .192, .123, [0, 0, side * .18]);
      tube(head, main, [[side * .026, -.084, .294], [side * .069, -.099, .294], [side * .104, -.118, .270]], .025, 10);
    }
    kit.mesh(head, 'soft', main, 0, -.228, .151, .175, .144, .116).castShadow = true;
    for (let index = 0; index < 5; index++) {
      const x = (index - 2) * .052;
      tube(head, dark, [[x, -.188, .252], [x * .84, -.241, .266], [x * .72, -.303 + Math.abs(x) * .35, .235]], .0055, 9);
    }
    return;
  }
  const long = id === 'mira' || id === 'luna';
  for (let index = 0; index < 5; index++) {
    const u = index / 4;
    tube(head, index % 3 ? main : dark, [[-.183 + u * .16, .274 + u * .032, .068],
      [-.108 + u * .133, .267 + u * .018, .204],
      [.040 + u * .045, .213 + u * .026, .271],
      [.154 + u * .021, .142 + u * .030, .237]], .044 - u * .006, 14);
  }
  for (const side of sides) {
    tube(head, main, [[side * .221, .273, -.071], [side * .274, .167, .026],
      [side * .279, .063, .045], [side * .254, long ? -.196 : -.052, .010]], long ? .071 : .049);
  }
  if (id === 'mira') {
    const braid = group(head, -.155, -.036, -.207);
    for (let index = 0; index < 5; index++) {
      kit.mesh(braid, 'soft', index % 3 ? main : dark, -.04 * Math.sin(index),
        -.072 * index, -.040 * index, .105 - .010 * index, .088, .082 - .007 * index, [0, .12, -.27]);
    }
    kit.mesh(braid, 'beam', soft(kit, colors.trim), -.001, -.356, -.176, .048, .030, .046, [-.45, 0, -.25]);
    kit.mesh(braid, 'soft', main, -.027, -.399, -.210, .057, .104, .054, [.24, 0, -.25]);
    return braid;
  }
}

function spectacles(head, kit, color, size) {
  const metal = kit.steel(color, true);
  for (const side of sides) {
    const frame = new THREE.Mesh(new THREE.TorusGeometry(size, .0105, 7, 28), metal);
    frame.scale.y = .83;
    frame.position.set(side * .110, .036, .315);
    frame.rotation.y = side * .16;
    head.add(frame);
    tube(head, metal, [[side * (.11 + size), .047, .305], [side * .254, .064, .234],
      [side * .280, .057, .029]], .008);
  }
  tube(head, metal, [[-.028, .040, .326], [0, .055, .337], [.028, .040, .326]], .011);
}

function book(hand, kit, colors, open) {
  const { mesh, steel } = kit;
  const stand = group(hand, 0, -.01, .029);
  stand.rotation.set(-.27, -.15, open ? .16 : -.23);
  const cover = soft(kit, colors.coatDark);
  const pages = soft(kit, '#ecddbb');
  mesh(stand, 'box', cover, 0, 0, .047, .237, .286, .097);
  mesh(stand, 'box', pages, .014, -.008, .074, .201, .239, .056);
  mesh(stand, 'box', cover, -.114, 0, .082, .025, .287, .056);
  mesh(stand, 'box', steel(colors.trim), .042, .08, .105, .11, .025, .014);
  if (open) {
    const coverLeaf = group(stand, -.106, 0, .052);
    coverLeaf.rotation.y = .41;
    mesh(coverLeaf, 'box', cover, -.10, 0, 0, .20, .285, .024);
    mesh(coverLeaf, 'box', pages, -.103, 0, .018, .173, .248, .016);
    for (const y of [-.06, -.02, .018, .056]) {
      mesh(coverLeaf, 'box', soft(kit, '#ad9e91'), -.106, y, .028, .106, .012, .002);
      mesh(stand, 'box', soft(kit, '#afa086'), .029, y, .107, .084, .012, .008);
    }
  }
}

function accessories(parts, kit, colors, id) {
  const { torso, head, forearms } = parts;
  const { mesh, paint, steel } = kit;
  const [left, right] = forearms;
  const trim = steel(colors.trim, true);
  const dark = soft(kit, colors.coatDark);
  const shirt = soft(kit, colors.shirt);
  const glow = paint(colors.glow, id === 'crystal-keeper' ? .72 : .30, .15, 'polished');

  if (id === 'professor-pebble') {
    spectacles(head, kit, '#b69461', .076);
    const crystal = mesh(right.hand, 'gem', glow, -.010, .102, .084, .105, .136, .103, [.17, .19, -.28]);
    crystal.castShadow = true;
    mesh(right.hand, 'beam', steel('#aaa586'), 0, .037, .068, .082, .036, .082);
    book(left.hand, kit, colors, false);
    const pockets = group(torso, .198, 1.345, .247);
    mesh(pockets, 'beam', soft(kit, '#b99978'), .011, .044, 0, .047, .131, .038, [0, 0, .34]);
    mesh(pockets, 'gem', glow, -.038, .105, .011, .028, .053, .029);
    tube(torso, trim, [[-.199, 1.53, .196], [-.054, 1.31, .286], [.24, 1.02, .184]], .013);
    return crystal;
  }
  if (id === 'mira') {
    trimBand(torso, shirt, .209, .75, 1.628, .054);
    const scarf = mesh(torso, 'soft', shirt, -.065, 1.477, .205, .116, .216, .083, [-.35, .08, -.21]);
    mesh(torso, 'soft', soft(kit, '#e0955f'), -.095, 1.391, .255, .084, .034, .026, [-.35, .08, -.21]);
    tube(torso, soft(kit, '#ad794f'), [[.292, 1.551, .132], [.194, 1.435, .276],
      [-.031, 1.235, .313], [-.302, 1.018, .125]], .026);
    const bag = group(torso, -.296, .971, .105);
    bag.rotation.set(.09, -.17, -.18);
    mesh(bag, 'soft', soft(kit, '#a67453'), 0, 0, 0, .156, .122, .111);
    mesh(bag, 'soft', soft(kit, '#c7a478'), 0, .084, .032, .134, .066, .083);
    mesh(bag, 'gem', trim, 0, .047, .123, .042, .037, .015);
    const compass = group(right.hand, 0, -.016, .069);
    compass.rotation.set(.35, -.16, -.18);
    mesh(compass, 'beam', steel('#b79361'), 0, 0, 0, .087, .028, .087, [Math.PI / 2, 0, 0]);
    mesh(compass, 'disc', paint('#526862', .05, .1, 'soft'), 0, 0, .019, .069, 1, .069, [Math.PI / 2, 0, 0]);
    mesh(compass, 'gem', trim, 0, 0, .025, .014, .068, .006, [0, 0, -.45]);
    return scarf;
  }
  if (id === 'gearsmith-atlas') {
    trimBand(head, dark, .283, .96, .151, .023);
    for (const side of sides) {
      const goggles = group(head, side * .111, .166 + side * .011, .251);
      goggles.rotation.y = side * .15;
      mesh(goggles, 'beam', steel('#bb895b', true), 0, 0, .006, .101, .056, .113, [Math.PI / 2, 0, 0]);
      mesh(goggles, 'beam', paint('#5c9296', .12, .56, 'polished'), 0, 0, .039, .075, .019, .084, [Math.PI / 2, 0, 0]);
      mesh(goggles, 'soft', paint('#bdd3d1', .22, .07, 'polished'), -.024, .024, .052, .036, .010, .009, [0, 0, -.42]);
    }
    tube(torso, dark, [[-.231, 1.555, .17], [-.222, 1.38, .265], [-.229, .925, .214]], .030);
    tube(torso, dark, [[.244, 1.540, .180], [.195, 1.35, .275], [.201, .922, .205]], .035);
    mesh(torso, 'soft', soft(kit, '#7c5c4d'), -.020, 1.188, .256, .206, .24, .074, [-.21, -.05, .05]);
    mesh(torso, 'soft', soft(kit, '#a27657'), -.028, 1.020, .283, .181, .085, .065, [-.21, -.05, .06]);
    const wheel = group(right.hand, 0, .043, .078);
    const metal = steel('#be8465', true);
    for (let tooth = 0; tooth < 10; tooth++) {
      const angle = tooth * Math.PI / 5;
      mesh(wheel, 'box', metal, Math.cos(angle) * .109, Math.sin(angle) * .109, 0,
        .047, .041, .035, [0, 0, angle]);
    }
    mesh(wheel, 'beam', metal, 0, 0, 0, .105, .040, .105, [Math.PI / 2, 0, 0]);
    mesh(wheel, 'gem', glow, 0, 0, .028, .049, .049, .018);
    return wheel;
  }
  if (id === 'luna') {
    const cape = profile(torso, dark, [[.5, .34], [.677, .424], [.95, .363], [1.23, .345],
      [1.55, .420], [1.66, .266]], .48, -.122);
    cape.rotation.x = -.102;
    trimBand(torso, shirt, .199, .74, 1.62, .028);
    const diadem = new THREE.Mesh(new THREE.TorusGeometry(.065, .011, 8, 18, Math.PI * 1.48), trim);
    diadem.position.set(0, .184, .261);
    diadem.rotation.z = -.35;
    head.add(diadem);
    mesh(head, 'gem', glow, .010, .191, .275, .027, .059, .026, [.20, 0, 0]);
    for (const side of sides) {
      mesh(head, 'gem', trim, side * .310, -.107, .034, .029, .051, .018, [0, .2, .15]);
      mesh(torso, 'gem', glow, side * .245, 1.464, .235, .045, .062, .025);
    }
    book(right.hand, kit, colors, true);
    return cape;
  }
  if (id === 'captain-fern') {
    const hat = group(head, .016, .200, -.02);
    hat.rotation.set(-.19, -.07, -.14);
    profile(hat, dark, [[.01, 0], [.00, .377], [.037, .421], [.072, .397], [.083, .297],
      [.146, .279], [.239, .222], [.265, .023], [.265, 0]], .85);
    trimBand(hat, trim, .283, .85, .111, .012);
    for (let leaf = 0; leaf < 3; leaf++) {
      mesh(hat, 'gem', soft(kit, ['#a6c377', '#d6d78c', '#77a371'][leaf]), .305 + leaf * .009,
        .158 + leaf * .062, -.024 + leaf * .017, .037, .116, .035, [-.16, .44, -.45 + leaf * .17]);
    }
    const fern = group(right.hand, 0, .05, .076);
    tube(fern, soft(kit, '#749065'), [[0, 0, 0], [-.035, .155, .008], [-.075, .326, .011]], .012);
    for (let pair = 0; pair < 5; pair++) {
      for (const side of sides) {
        mesh(fern, 'soft', soft(kit, pair % 2 ? '#acc189' : '#8ca976'),
          side * (.038 - .005 * pair) - pair * .016, .132 + pair * .034, .015, .067 - .007 * pair,
          .022, .038 - .003 * pair, [.008, side * -.04, side * .39]);
      }
    }
    return fern;
  }

  trimBand(torso, shirt, .198, .78, 1.617, .037);
  const hood = group(head, 0, 0, -.10);
  for (const side of sides) {
    kit.mesh(hood, 'soft', dark, side * .197, .070, -.053, .139, .322, .183, [-.17, 0, side * -.21]);
    tube(hood, trim, [[side * .105, .317, .070], [side * .226, .264, .152],
      [side * .275, .092, .184], [side * .266, -.110, .155], [side * .181, -.228, .174]], .014);
    mesh(torso, 'gem', glow, side * .288, 1.52, .102, .077, .139, .065, [0, side * .28, side * -.26]);
  }
  mesh(hood, 'soft', dark, 0, .260, -.107, .231, .137, .245, [-.10, 0, .14]);
  mesh(head, 'gem', glow, 0, .168, .253, .041, .087, .031, [.06, .03, -.13]);
  const focus = group(right.hand, 0, .06, .076);
  for (let index = 0; index < 3; index++) {
    mesh(focus, 'gem', glow, (index - 1) * .070, .079 + .09 * (index % 2), 0,
      .047, .110 - Math.abs(1 - index) * .029, .051, [0, index, (index - 1) * -.33]);
  }
  const cradle = new THREE.Mesh(new THREE.TorusGeometry(.111, .015, 6, 24), trim);
  cradle.rotation.x = Math.PI / 2.3;
  focus.add(cradle);
  return focus;
}

/** A rig is shared by the 3D world and the portraits rendered from it. */
export function createStoryCharacter(kit, characterId) {
  if (!Object.hasOwn(palettes, characterId)) return null;
  const colors = palettes[characterId];
  const root = new THREE.Group();
  root.name = colors.name;
  const torso = group(root);
  // The boots are anchored while the clothed upper body breathes.
  legs(root, kit, colors);
  coat(torso, kit, colors, characterId);
  kit.mesh(torso, 'soft', soft(kit, colors.skin), 0, 1.645, .005, .139, .137, .128);
  const forearms = arms(torso, kit, colors);
  const head = group(torso, 0, 1.957, .037);
  const eyes = face(head, kit, colors, characterId);
  const braid = shapeHair(head, kit, colors, characterId);
  const prop = accessories({ torso, head, forearms }, kit, colors, characterId);
  const phase = [...characterId].reduce((total, letter) => total + letter.charCodeAt(0), 0) * .0319;
  root.userData.storyCharacter = {
    characterId, torso, forearms, head, eyes, braid, prop, phase,
    propY: prop.position.y, propYaw: prop.rotation.y, propRoll: prop.rotation.z
  };
  return root;
}

export function animateStoryCharacter(character, time, reducedMotion = false, attention = 0) {
  const { characterId, torso, forearms, head, eyes, braid, prop, phase, propY, propYaw, propRoll } = character.userData.storyCharacter;
  const clock = reducedMotion ? 0 : time + phase;
  const breathe = reducedMotion ? 0 : Math.sin(clock * 1.55);
  torso.position.y = breathe * .017;
  const blink = clock % 4.73;
  for (const eye of eyes) eye.scale.y = !reducedMotion && blink < .18 ? .10 + .90 * Math.abs(blink - .09) / .09 : 1;
  head.rotation.set(reducedMotion ? 0 : Math.sin(clock * 1.25) * .025,
    attention * .25, reducedMotion ? 0 : Math.sin(clock * .70) * .040);
  for (const { side, arm, forearm, bend } of forearms) {
    arm.rotation.x = breathe * (.029 + .006 * side);
    forearm.rotation.x = bend + (reducedMotion ? 0 : Math.sin(clock * 1.1 + side * .7) * .055);
  }
  if (braid) braid.rotation.z = reducedMotion ? 0 : Math.sin(clock * 1.48) * .068;
  prop.rotation.z = propRoll + (reducedMotion ? 0 : Math.sin(clock * 1.2) * .035);
  if (characterId === 'gearsmith-atlas') prop.rotation.z = propRoll + clock * .66;
  if (characterId === 'professor-pebble' || characterId === 'crystal-keeper') {
    prop.rotation.y = propYaw + clock * .44;
    prop.position.y = propY + breathe * .032;
  }
}

function nameplate(post, text, trim) {
  const canvas = document.createElement('canvas');
  canvas.width = 384;
  canvas.height = 176;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const speak = globalThis.matchMedia?.('(pointer: coarse)').matches ? 'Tap to speak' : 'E to speak';
  for (const close of [false, true]) {
    const y = close ? 88 : 0;
    ctx.fillStyle = '#172631';
    ctx.strokeStyle = trim;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(8, y + (close ? 5 : 12), 368, close ? 78 : 64, close ? 21 : 32);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fff0d6';
    ctx.font = 'bold 29px system-ui, sans-serif';
    ctx.fillText(text, 192, y + (close ? 31 : 44), 329);
    if (close) {
      ctx.fillStyle = trim;
      ctx.font = '600 21px system-ui, sans-serif';
      ctx.fillText(speak, 192, y + 62, 315);
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.repeat.y = .5;
  texture.offset.y = .5;
  texture.minFilter = THREE.LinearFilter;
  texture.generateMipmaps = false;
  const item = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, depthWrite: false, transparent: true }));
  item.scale.set(2.30, .527, 1);
  item.position.y = 2.84;
  item.name = 'Story character name';
  item.visible = false;
  post.add(item);
  return item;
}

const turnAngle = (from, to) => Math.atan2(Math.sin(to - from), Math.cos(to - from));

export function createStoryCharacters(scene, kit, posts, { groundHeight }) {
  const characters = new Map();
  const circle = new THREE.RingGeometry(.54, .568, 42).rotateX(-Math.PI / 2);
  for (const post of posts) {
    const characterId = post.characterId ?? post.id;
    const figure = createStoryCharacter(kit, characterId);
    if (!figure) continue;
    const colors = palettes[characterId];
    const stand = group(scene, post.x, groundHeight(post.x, post.z), post.z);
    stand.add(figure);
    stand.name = post.name || figure.name;
    const heading = Number.isFinite(post.heading) ? post.heading : 0;
    figure.rotation.y = heading;
    const marker = new THREE.Mesh(circle, new THREE.MeshBasicMaterial({
      color: colors.trim, opacity: .6, transparent: true, depthWrite: false
    }));
    marker.position.y = .052;
    marker.name = 'Story interaction marker';
    marker.visible = false;
    stand.add(marker);
    const label = typeof document === 'undefined' ? null : nameplate(stand, stand.name, colors.trim);
    characters.set(post.id, { figure, stand, heading, marker, label, radius: post.radius ?? 3 });
  }
  if (!characters.size) circle.dispose();

  function update(time, traveler, reducedMotion = false) {
    for (const { figure, stand, heading, marker, label, radius } of characters.values()) {
      const dx = traveler.x - stand.position.x;
      const dz = traveler.z - stand.position.z;
      const distance = Math.hypot(dx, dz);
      stand.visible = distance < 39;
      if (!stand.visible) continue;
      const attention = !reducedMotion && distance < 7.4 ? turnAngle(heading, Math.atan2(dx, dz)) : 0;
      const facing = heading + THREE.MathUtils.clamp(attention, -.75, .75);
      const delta = turnAngle(figure.rotation.y, facing);
      figure.rotation.y = reducedMotion ? facing : figure.rotation.y + delta * .10;
      animateStoryCharacter(figure, time, reducedMotion, THREE.MathUtils.clamp(attention, -.42, .42));
      if (label) {
        label.visible = distance < 5.65;
        label.material.opacity = THREE.MathUtils.clamp((5.65 - distance) / 1.65, 0, 1);
        label.material.map.offset.y = distance <= radius ? 0 : .5;
      }
      marker.visible = distance < 3.85;
    }
  }
  return { characters, update };
}
