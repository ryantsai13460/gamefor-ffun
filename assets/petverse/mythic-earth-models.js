import * as THREE from './vendor/three/three.module.min.js';

const sides = [-1, 1];
const circle = Math.PI * 2;
const clamp = THREE.MathUtils.clamp;

function pivot(host, name, x, y, z) {
  const group = new THREE.Group();
  group.name = name;
  group.position.set(x, y, z);
  host.add(group);
  return group;
}

function modelPart(kit, host, name, geometry, material) {
  const part = new THREE.Mesh(kit.geometries[name] ||= geometry(), material);
  part.name = name;
  part.castShadow = part.receiveShadow = true;
  host.add(part);
  return part;
}

function tintedMaterial(kit, source) {
  const key = `earth-surface:${source.uuid}`;
  if (!kit.materials.has(key)) {
    const material = source.clone();
    material.vertexColors = true;
    kit.materials.set(key, material);
  }
  return kit.materials.get(key);
}

function ringMesh(columns, rows, vertex, tone) {
  const positions = [];
  const colors = [];
  const uv = [];
  const indices = [];
  for (let row = 0; row < rows; row++) {
    const length = row / (rows - 1);
    for (let col = 0; col <= columns; col++) {
      const radial = col / columns;
      positions.push(...vertex(row, radial * circle));
      const shade = tone(length, radial * circle);
      colors.push(shade[0], shade[1] ?? shade[0], shade[2] ?? shade[0]);
      uv.push(radial, length);
      if (row < rows - 1 && col < columns) {
        const first = row * (columns + 1) + col;
        const stride = columns + 1;
        indices.push(first, first + 1, first + stride, first + 1, first + stride + 1, first + stride);
      }
    }
  }
  const shape = new THREE.BufferGeometry();
  shape.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  shape.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  shape.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  shape.setIndex(indices);
  shape.computeVertexNormals();
  const normal = shape.getAttribute('normal');
  for (let row = 0; row < rows; row++) {
    const first = row * (columns + 1);
    const last = first + columns;
    const seam = new THREE.Vector3().fromBufferAttribute(normal, first).add(new THREE.Vector3().fromBufferAttribute(normal, last)).normalize();
    normal.setXYZ(first, seam.x, seam.y, seam.z);
    normal.setXYZ(last, seam.x, seam.y, seam.z);
  }
  return shape;
}

function bodyLoft(kit, host, name, rings, material, tone) {
  return modelPart(kit, host, name, () => ringMesh(24, rings.length, (row, angle) => {
    const [z, y, width, height] = rings[row];
    return [Math.cos(angle) * width, y + Math.sin(angle) * height, z];
  }, tone), tintedMaterial(kit, material));
}

function curvedPart(kit, host, name, path, radii, material, tone, segments = 12) {
  return modelPart(kit, host, name, () => {
    const curve = new THREE.CatmullRomCurve3(path.map(point => new THREE.Vector3(...point)));
    const frames = curve.computeFrenetFrames(segments, false);
    const centers = curve.getSpacedPoints(segments);
    const location = new THREE.Vector3();
    return ringMesh(10, segments + 1, (row, angle) => {
      const segment = row / segments * (radii.length - 1);
      const low = Math.min(radii.length - 2, Math.floor(segment));
      const radius = THREE.MathUtils.lerp(radii[low], radii[low + 1], segment - low);
      return location.copy(centers[row]).addScaledVector(frames.normals[row], Math.cos(angle) * radius)
        .addScaledVector(frames.binormals[row], Math.sin(angle) * radius).toArray();
    }, tone);
  }, tintedMaterial(kit, material));
}

const coatTone = (length, a) => {
  const fur = .76 + .18 * Math.abs(Math.sin(a)) + .035 * Math.sin(a * 11 + length * 19);
  return [fur * .91, fur * .99, fur];
};
const woodTone = (length, a) => {
  const grain = .66 + .19 * Math.cos(a * 9 + .72 * Math.sin(length * 7)) + .12 * Math.sin(a * 5 - length * 12);
  return [grain, grain * .86, grain * .76];
};
const metalTone = (length, a) => {
  const panel = .70 + .22 * Math.cos(a * 4) + .06 * Math.sin(length * 44 + Math.cos(a * 7));
  return [panel, panel, panel * .99];
};

function stoneShard(kit, host, name, tone, { x, y, z, width, height, twist, lean }) {
  const shard = modelPart(kit, host, 'glacier-prism', () => {
    const geometry = ringMesh(5, 5, (row, a) => {
      const [axis, radius, offset] = [[-1, .03, 0], [-.62, .74, -.06], [.14, 1, .06], [.62, .81, .30], [1, .008, .32]][row];
      return [offset + Math.cos(a + row * .17) * radius, axis, Math.sin(a + row * .17) * radius];
    }, (t, a) => [.63 + t * .18, .78 + t * .12, .85 + .13 * Math.cos(a + t * 4)]);
    geometry.setIndex(Array.from(geometry.index.array).reverse());
    geometry.computeVertexNormals();
    return geometry;
  }, tintedMaterial(kit, tone));
  shard.name = name;
  shard.position.set(x, y, z);
  shard.scale.set(width, height, width);
  shard.rotation.set(-.20, twist, lean);
  return shard;
}

function leaf(kit, host, shade, x, y, z, width, height, pitch, lean) {
  const vane = modelPart(kit, host, 'daybreak-leaf', () => {
    const shape = new THREE.BufferGeometry();
    shape.setAttribute('position', new THREE.Float32BufferAttribute([
      0, 0, 0, -.62, .28, -.03, -.83, .63, .02, -.56, .89, .11, 0, 1, .32,
      .51, .79, .13, .70, .52, .02, .46, .23, -.04,
      0, .22, .10, 0, .62, .19, 0, .86, .27, 0, .49, -.068
    ], 3));
    shape.setAttribute('color', new THREE.Float32BufferAttribute([
      .47, .56, .37, .58, .81, .42, .72, .93, .54, .84, .98, .60, .88, 1, .65,
      .70, .89, .43, .54, .77, .34, .47, .69, .31,
      .89, .94, .56, .97, 1, .62, .89, .98, .60, .47, .65, .36
    ], 3));
    shape.setIndex([0, 8, 1, 1, 8, 9, 1, 9, 2, 2, 9, 3, 3, 9, 10, 3, 10, 4, 4, 10, 5,
      5, 10, 9, 5, 9, 6, 6, 9, 7, 7, 9, 8, 7, 8, 0,
      0, 1, 11, 1, 2, 11, 2, 3, 11, 3, 4, 11, 4, 5, 11, 5, 6, 11, 6, 7, 11, 7, 0, 11]);
    shape.computeVertexNormals();
    return shape;
  }, tintedMaterial(kit, shade));
  vane.position.set(x, y, z);
  vane.scale.set(width, height, width);
  vane.rotation.set(pitch, .36, lean);
  return vane;
}

function foot(kit, limb, material, x, y, z, width, height, length) {
  const shape = kit.mesh(limb, 'soft', material, x, y, z, width, height, length);
  shape.castShadow = true;
  return shape;
}

function dogLegs(kit, body, shell, contrast, ice) {
  return sides.flatMap(side => [false, true].map(front => {
    const hip = pivot(body, front ? 'shoulder' : 'haunch', side * (front ? .28 : .30), front ? .62 : .60, front ? .37 : -.53);
    const low = pivot(hip, 'hock', 0, -.32, front ? -.055 : -.08);
    foot(kit, hip, shell, 0, -.09, 0, .143, .24, front ? .139 : .193);
    foot(kit, low, shell, 0, -.095, .02, .069, .155, .088);
    foot(kit, low, contrast, 0, -.21, .071, .115, .077, .15);
    for (let toe = -1; toe <= 1; toe++) foot(kit, low, contrast, toe * .053, -.233, .165, .035, .046, .064);
    if (front) stoneShard(kit, hip, 'frost-heel-spur', ice,
      { x: side * .135, y: .04, z: -.05, width: .070, height: .168, twist: side * .7, lean: -side * .42 });
    return { hip, low, side, front };
  }));
}

function spindriftFox(kit, anatomy, palette) {
  const { shell, hue } = palette;
  const body = pivot(anatomy, 'glacier-canid-body', 0, 0, 0);
  const head = pivot(body, 'glacier-muzzle-joint', 0, .85, .43);
  const tail = pivot(body, 'glacier-brush-tail', 0, .55, -.74);
  const fur = kit.paint(hue.clone().lerp(new THREE.Color('#28374c'), .53), 0, .045, 'soft');
  const chin = kit.paint(hue.clone().lerp(new THREE.Color('#e4f6ff'), .66), 0, .025, 'soft');
  const deepIce = kit.paint(hue.clone().lerp(new THREE.Color('#41598a'), .47), .035, .22, 'polished');
  const frost = kit.paint(hue.clone().lerp(new THREE.Color('#91ecfa'), .58), .13, .18, 'polished');
  const face = kit.paint('#203047', 0, .12, 'polished');
  bodyLoft(kit, body, 'spindrift-swept-fur', [
    [-.86, .58, .01, .025], [-.72, .63, .21, .255], [-.59, .644, .32, .31],
    [-.32, .61, .32, .285], [-.02, .64, .283, .29], [.25, .71, .36, .351],
    [.49, .72, .269, .337], [.62, .765, .125, .20], [.69, .776, .012, .013]
  ], shell, coatTone);
  bodyLoft(kit, head, 'spindrift-canid-skull', [
    [-.28, .13, .008, .01], [-.20, .13, .25, .223], [-.05, .145, .30, .253],
    [.13, .10, .288, .221], [.26, .054, .217, .174], [.43, -.03, .137, .101],
    [.59, -.058, .109, .078], [.628, -.049, .014, .02]
  ], shell, coatTone);
  foot(kit, head, chin, 0, -.102, .39, .185, .098, .249);
  foot(kit, head, face, 0, -.040, .618, .095, .062, .057);
  palette.eyes(head, kit, new THREE.Color('#80deed'), .173, .136, .343, .061, .96);
  const ears = sides.map(side => {
    const ear = pivot(head, 'glacier-ear', side * .216, .272, -.014);
    curvedPart(kit, ear, 'spindrift-triangular-ear', [[0, 0, -.015], [.031, .139, -.02], [.05, .27, -.096], [.065, .398, -.145]],
      [.127, .095, .053, .008], shell, coatTone).scale.x = side;
    const earLining = curvedPart(kit, ear, 'ice-fox-ear-lining',
      [[.006, .012, .049], [.027, .124, .070], [.05, .235, .042], [.061, .331, -.045]],
      [.028, .070, .045, .002], fur, coatTone);
    earLining.scale.set(side, 1, .91);
    earLining.name = 'ear-lining';
    foot(kit, head, chin, side * .21, .006, .163, .145, .127, .203).rotation.y = side * .33;
    foot(kit, head, deepIce, side * .187, .216, .313, .097, .035, .067).rotation.z = side * .32;
    stoneShard(kit, head, 'brow-snow-crystal', frost,
      { x: side * .137, y: .345, z: .086, width: .067, height: .146, twist: .8, lean: -side * .40 });
    for (let index = 0; index < 3; index++) {
      const tuft = curvedPart(kit, head, 'spindrift-cheek-fur-' + index, [
        [.214, -.04 - .035 * index, .216 - .08 * index],
        [.273, .002 - .035 * index, .098 - .086 * index],
        [.33, -.024 - .040 * index, -.017 - .09 * index],
        [.356, -.096 - .044 * index, -.093 - .065 * index]
      ], [.056, .084, .053, .003], index === 1 ? shell : chin, coatTone);
      tuft.scale.x = side;
    }
    return ear;
  });
  for (const side of sides) for (const [index, [y, z, width, height]] of [
    [.935, .327, .142, .30], [.965, .082, .11, .246], [.931, -.26, .10, .219], [.860, -.51, .070, .139]
  ].entries()) {
    stoneShard(kit, body, `glacier-back-plate-${index}`, index % 3 ? deepIce : frost,
      { x: side * (.263 - index * .021), y, z, width, height, twist: side * (1 + index * .57), lean: -side * (.57 + index * .05) });
  }
  curvedPart(kit, tail, 'spindrift-full-brush', [[0, 0, 0], [-.13, -.04, -.31], [-.30, .01, -.63], [-.43, .17, -.91], [-.49, .43, -1.04]],
    [.099, .166, .208, .147, .008], shell, (t, a) => {
      const base = coatTone(t, a)[0];
      return [base * (.80 + t * .2), base * (.87 + t * .2), base * (.95 + t * .22)];
    });
  stoneShard(kit, tail, 'glacier-tail-shard', frost,
    { x: -.37, y: .204, z: -.78, width: .13, height: .243, twist: .31, lean: .80 });
  const legs = dogLegs(kit, body, shell, chin, frost);
  return { body, head, tail, ears, legs, gait: 'glacier', y: .75, z: -.10, scale: .87, stride: .19 };
}

function daybreak(kit, anatomy, palette) {
  const { shell, hue } = palette;
  const body = pivot(anatomy, 'daybreak-hart-body', 0, 0, 0);
  const head = pivot(body, 'daybreak-hart-neck-joint', 0, 1.03, .49);
  const tail = pivot(body, 'daybreak-frond-tail', 0, .84, -.55);
  const bark = kit.paint(hue.clone().lerp(new THREE.Color('#704631'), .65), 0, .01, 'soft');
  const barkLight = kit.paint(hue.clone().lerp(new THREE.Color('#e5b276'), .62), 0, 0, 'soft');
  const moss = kit.paint('#6a8647', .025, .03, 'soft');
  const leafGold = kit.paint('#c1ad56', .04, .06, 'soft');
  const flower = kit.paint('#fcc685', .08, .05, 'soft');
  const pale = kit.paint('#ffe6bc', .024, .02, 'soft');
  const nose = kit.paint('#754a42', 0, .09, 'soft');
  bodyLoft(kit, body, 'daybreak-torso-grain', [
    [-.63, .76, .008, .013], [-.51, .77, .222, .28], [-.31, .774, .306, .32],
    [-.09, .764, .261, .265], [.11, .82, .229, .28], [.34, .937, .24, .31],
    [.51, .99, .162, .25], [.62, 1.06, .006, .018]
  ], shell, (t, a) => {
    const wave = .73 + .10 * Math.cos(a * 11 + t * 8) + .16 * Math.abs(Math.sin(a));
    return [wave, wave * .94, wave * .82];
  });
  curvedPart(kit, body, 'daybreak-curved-neck', [[0, .75, .31], [0, .97, .42], [0, 1.17, .465], [0, 1.35, .575]],
    [.187, .179, .157, .11], bark, woodTone);
  bodyLoft(kit, head, 'daybreak-hart-face', [
    [-.18, .29, .009, .013], [-.10, .32, .151, .195], [.06, .285, .185, .183],
    [.22, .238, .154, .142], [.39, .175, .102, .075], [.469, .167, .081, .053], [.503, .168, .012, .017]
  ], shell, coatTone);
  foot(kit, head, pale, 0, .148, .35, .122, .07, .179);
  foot(kit, head, nose, 0, .179, .475, .086, .044, .046);
  palette.eyes(head, kit, new THREE.Color('#c0aa65'), .102, .297, .289, .051, 1.05);
  const ears = sides.map(side => {
    const ear = pivot(head, 'daybreak-swept-ear', side * .14, .405, -.061);
    const branch = pivot(head, 'daybreak-crown-branch', side * .115, .43, -.04);
    branch.scale.x = side;
    leaf(kit, ear, barkLight, 0, 0, 0, .105, .27, -.1, -side * 1.08);
    leaf(kit, ear, pale, side * .022, .036, .014, .065, .18, .02, -side * 1.06);
    curvedPart(kit, branch, 'daybreak-crown-main-tine', [[0, 0, 0], [.113, .169, -.075], [.188, .313, -.20], [.181, .51, -.38], [.10, .72, -.43]],
      [.076, .059, .043, .025, .002], barkLight, woodTone, 17);
    curvedPart(kit, branch, 'daybreak-crown-upper-tine', [[.171, .337, -.205], [.290, .389, -.28], [.356, .51, -.372], [.405, .624, -.35]],
      [.042, .030, .017, .002], barkLight, woodTone);
    curvedPart(kit, branch, 'daybreak-crown-brow-tine', [[.108, .145, -.07], [.150, .25, .047], [.233, .378, .134]],
      [.048, .028, .002], bark, woodTone);
    for (const [idx, [x, y, z, lean]] of [[.12, .34, -.1, .42], [.29, .42, -.30, -.78], [.16, .53, -.41, .68], [.34, .52, -.32, -.91], [.19, .29, .09, -1.2]].entries()) {
      leaf(kit, branch, idx % 2 ? leafGold : moss, x, y, z, .088, .195, idx % 2 ? -.73 : .38, lean);
    }
    for (const [x, y, z] of [[.21, .394, -.219], [.355, .541, -.328], [.205, .313, .09]]) {
      foot(kit, branch, flower, x, y, z, .051, .066, .044);
      foot(kit, branch, pale, x + .024, y + .022, z + .026, .031, .041, .03);
    }
    return ear;
  });
  for (let index = 0; index < 7; index++) {
    const side = sides[index % 2];
    leaf(kit, body, index % 3 ? moss : leafGold, side * (.09 + index % 3 * .057), .92 - index * .012, .27 - index * .108,
      .124, .295 - index * .014, -.75, -side * 1.2);
  }
  for (const side of sides) {
    const stem = curvedPart(kit, body, 'daybreak-folding-shoulder-frond', [
      [.14, .935, .34], [.222, .932, .183], [.268, .869, -.018], [.279, .830, -.20]
    ], [.030, .039, .030, .008], barkLight, woodTone);
    stem.scale.x = side;
    for (let index = 0; index < 3; index++) {
      leaf(kit, body, index ? flower : pale, side * (.195 + index * .041), .955 - index * .039, .224 - index * .127,
        .065, .155 - index * .011, -.98, side * -.94);
    }
  }
  leaf(kit, tail, moss, 0, 0, 0, .153, .33, -1.06, .27);
  leaf(kit, tail, leafGold, .070, .044, -.087, .085, .24, -1.15, -.57);
  const legs = sides.flatMap(side => [false, true].map(front => {
    const hip = pivot(body, front ? 'hart-foreleg' : 'hart-hindleg', side * (front ? .169 : .238), front ? .85 : .77, front ? .32 : -.43);
    const low = pivot(hip, 'hart-ankle', 0, -.429, front ? .009 : -.109);
    curvedPart(kit, hip, front ? 'daybreak-thin-foreleg' : 'daybreak-bent-haunch',
      [[0, .066, 0], [0, -.12, front ? .034 : .050], [0, -.31, front ? .04 : -.015], [0, -.448, front ? .008 : -.109]],
      [front ? .105 : .126, .086, .057, .047], barkLight, woodTone);
    foot(kit, low, bark, 0, -.205, .027, .044, .224, .051).rotation.x = front ? .03 : -.20;
    for (const split of sides) foot(kit, low, nose, split * .027, front ? -.372 : -.295, .078, .032, .053, .078);
    return { hip, low, side, front };
  }));
  return { body, head, tail, ears, legs, gait: 'hart', y: .92, z: -.10, scale: .80, stride: .14 };
}

function forgeheart(kit, anatomy, palette) {
  const { shell, hue, variant } = palette;
  const body = pivot(anatomy, 'forgeheart-main-chassis', 0, 0, 0);
  const head = pivot(body, 'forgeheart-visor-gimbal', 0, .87, .465);
  const tail = pivot(body, 'forgeheart-tail-stabilizer', 0, .56, -.70);
  const titanium = variant === 'titanium' || variant === 'giant-titanium';
  const mirror = variant === 'chrome' || variant === 'shiny-chrome';
  const alloy = kit.steel(hue.clone().lerp(new THREE.Color('#9396ac'), titanium ? .52 : .23), false, mirror);
  const trim = kit.steel(titanium ? '#697e91' : mirror ? '#b8ccdb' : '#a46f56', true, mirror);
  const dark = kit.paint('#252631', .01, .23, 'soft');
  const glow = kit.paint(titanium ? '#85f9e5' : '#ffb35b', .38, .05, 'polished');
  const hot = kit.paint(titanium ? '#dcfff6' : '#ffe09b', .46, .06, 'polished');
  bodyLoft(kit, body, 'forgeheart-scored-cast-metal', [
    [-.85, .65, .002, .026], [-.756, .674, .33, .30], [-.543, .683, .504, .38],
    [-.31, .708, .48, .38], [-.04, .719, .447, .41], [.26, .754, .483, .43],
    [.46, .77, .41, .32], [.65, .77, .232, .209], [.70, .77, .010, .016]
  ], alloy, metalTone);
  bodyLoft(kit, head, 'forgeheart-machined-head', [
    [-.32, .025, .016, .020], [-.215, .075, .293, .252], [-.041, .11, .368, .302],
    [.171, .09, .342, .297], [.324, .035, .264, .227], [.469, .019, .234, .169], [.54, .021, .026, .030]
  ], shell, metalTone);
  const muzzle = foot(kit, head, dark, 0, -.097, .371, .245, .109, .207);
  muzzle.name = 'forgeheart-rounded-muzzle';
  foot(kit, head, trim, 0, -.009, .5, .153, .088, .077);
  palette.eyes(head, kit, new THREE.Color(titanium ? '#79ead5' : '#ffd098'), .158, .113, .415, .065, .94);
  const ears = sides.map(side => {
    const ear = pivot(head, 'forgeheart-acoustic-disk', side * .266, .296, -.016);
    foot(kit, ear, alloy, side * .012, .013, .004, .117, .129, .09);
    foot(kit, ear, trim, side * .02, .017, .061, .086, .088, .044);
    foot(kit, ear, dark, side * .022, .018, .088, .061, .064, .023);
    foot(kit, ear, glow, side * .022, .018, .105, .027, .028, .014);
    foot(kit, head, trim, side * .172, .205, .352, .107, .048, .108).rotation.z = side * -.15;
    return ear;
  });
  const flywheel = pivot(body, 'forgeheart-flywheel', 0, 1.167, -.33);
  kit.mesh(body, 'soft', dark, 0, 1.033, -.345, .259, .135, .29).castShadow = true;
  kit.mesh(flywheel, 'ring', trim, 0, 0, 0, .185, .185, .185, [Math.PI / 2, 0, 0]);
  kit.mesh(flywheel, 'gem', glow, 0, .028, 0, .105, .156, .104).userData.bloom = true;
  for (const side of sides) for (let slot = 0; slot < 4; slot++) {
    const y = .832 + slot * .045;
    const panel = pivot(body, 'forgeheart-lapped-exhaust-panel', side * (.436 - slot * .011), y, -.426 + slot * .090);
    panel.rotation.set(.12, side * .14, side * .31);
    bodyLoft(kit, panel, 'forgeheart-bevelled-vent-shell', [
      [-.128, .018, .003, .014], [-.094, .01, .051, .059], [-.023, 0, .073, .086],
      [.060, -.024, .064, .056], [.108, -.058, .038, .029], [.134, -.059, .004, .004]
    ], trim, metalTone);
    const vent = bodyLoft(kit, panel, 'forgeheart-bent-exhaust-lens', [
      [-.114, .044, .005, .007], [-.071, .039, .018, .026], [0, .01, .020, .027],
      [.073, -.043, .014, .019], [.114, -.066, .005, .007]
    ], glow, metalTone);
    vent.position.x = side * .056;
  }
  for (const side of sides) {
    foot(kit, body, glow, side * .116, .685, .594, .040, .07, .096);
    const conduit = curvedPart(kit, body, 'forgeheart-back-conduit', [[.25, .80, -.542], [.39, .895, -.604], [.43, 1.04, -.39], [.34, 1.12, -.12]],
      [.045, .049, .044, .035], trim, metalTone);
    conduit.scale.x = side;
  }
  kit.mesh(body, 'ring', trim, 0, .646, .658, .121, .121, .121);
  const core = kit.mesh(body, 'gem', glow, 0, .646, .679, .066, .089, .040);
  core.name = 'forgeheart-chest-core';
  core.userData.bloom = true;
  foot(kit, tail, trim, 0, .035, -.076, .121, .092, .141);
  const legs = sides.flatMap(side => [false, true].map(front => {
    const hip = pivot(body, front ? 'forgeheart-driver-shoulder' : 'forgeheart-hind-axle', side * .368, .685, front ? .332 : -.519);
    const low = pivot(hip, 'forgeheart-piston', 0, -.31, -.015);
    foot(kit, hip, alloy, 0, -.055, 0, .217, .29, .213);
    kit.mesh(hip, 'ring', trim, side * .158, -.008, 0, .148, .148, .148, [0, Math.PI / 2, 0]);
    foot(kit, hip, dark, side * .202, -.009, 0, .042, .117, .116);
    foot(kit, hip, glow, side * .237, -.01, 0, .026, .060, .058);
    kit.mesh(low, 'beam', trim, 0, -.098, 0, .110, .273, .110).castShadow = true;
    foot(kit, low, dark, 0, -.29, .104, .156, .088, .168);
    for (const toe of [-1, 0, 1]) foot(kit, low, alloy, toe * .075, -.304, .229, .044, .057, .072);
    return { hip, low, side, front };
  }));
  const drill = pivot(legs.find(leg => leg.front && leg.side === 1).low, 'forgeheart-mining-tool', 0, -.21, .18);
  kit.mesh(drill, 'beam', trim, 0, 0, .082, .078, .22, .078, [Math.PI / 2, 0, 0]);
  kit.mesh(drill, 'cone', glow, 0, 0, .247, .077, .23, .077, [Math.PI / 2, 0, 0]);
  for (const side of sides) foot(kit, drill, hot, side * .031, 0, .283, .013, .016, .081).userData.bloom = true;
  drill.visible = false;
  return { body, head, tail, ears, legs, flywheel, drill, gait: 'forge', y: .67, z: -.06, scale: .92, stride: .16 };
}

export const earthModels = Object.freeze({
  'snowdrift-fox': spindriftFox,
  daybreak,
  forgeheart
});

export function animateEarthCreature(rig, time, phase, { activity = 0, working = false, strikeAge = Infinity,
  celebration = 0, attackEffects = true, reducedMotion = false, pace, travel, turn = 0, scale = 1, greeting = 0 } = {}) {
  const movement = reducedMotion ? 0 : clamp(activity, 0, 1);
  const ambient = reducedMotion ? 0 : Math.sin(time * 2.2 + phase);
  const forge = rig.gait === 'forge';
  const hart = rig.gait === 'hart';
  const gait = travel === undefined ? time * (forge ? 8.2 : hart ? 11.4 : 10.4) + phase
    : travel * (forge ? 5.4 : hart ? 7.05 : 8.25) / scale;
  const running = THREE.MathUtils.smoothstep(pace ?? activity * 5, 3.4, 6.2);
  const impactWindow = forge ? .43 : .32;
  const hitting = !reducedMotion && strikeAge >= 0 && strikeAge < impactWindow;
  const hit = hitting ? Math.sin(strikeAge / impactWindow * Math.PI) : 0;
  const bounce = reducedMotion ? 0 : celebration * .064;

  rig.body.position.y = Math.abs(Math.sin(gait)) * movement * (forge ? .018 : .050) + hit * (hart ? .13 : .045) + bounce;
  rig.body.scale.y = 1 + ambient * (forge ? .007 : .013);
  rig.body.rotation.z = (ambient * .025 - turn * .013) * movement - hit * (forge ? .078 : .035);
  rig.head.rotation.y = ambient * (working ? .038 : .12);
  rig.head.rotation.x = ambient * .030 + hit * (forge ? .23 : -.14) - (reducedMotion ? 0 : greeting * .29);
  rig.tail.rotation.y = ambient * .165 + hit * -.12;
  rig.tail.rotation.x = ambient * .06;
  for (const [index, ear] of rig.ears.entries()) {
    ear.rotation.z = sides[index] * (ambient * .074 + hit * .15);
    ear.rotation.x = ambient * .05 - hit * .12;
  }
  for (const { hip, low, side, front } of rig.legs) {
    const cycle = gait + (side === 1 ? Math.PI : 0) + (front ? Math.PI : 0);
    const drive = Math.sin(cycle);
    const swing = front && side === 1 ? -hit * (forge ? .80 : hart ? .42 : .62) : 0;
    hip.rotation.x = drive * movement * ((forge ? .25 : .35) + running * .18) + swing;
    low.rotation.x = Math.max(0, -drive) * movement * ((forge ? .13 : .27) + running * .15) - swing * .39;
  }
  if (rig.flywheel) rig.flywheel.rotation.y = reducedMotion ? 0 : time * 1.6 + hit * 2.4;
  if (rig.drill) {
    rig.drill.visible = attackEffects && hitting;
    rig.drill.rotation.z = hitting ? strikeAge * 48 : 0;
    rig.drill.scale.set(1, 1, 1 + hit * .77);
  }
}
