import * as THREE from './vendor/three/three.module.min.js';

const sides = [-1, 1];
const tau = Math.PI * 2;
const { clamp, damp, lerp, smoothstep } = THREE.MathUtils;

function pivot(parent, name, x = 0, y = 0, z = 0) {
  const part = new THREE.Group();
  part.name = name;
  part.position.set(x, y, z);
  parent.add(part);
  return part;
}

function pigment(kit, material) {
  const key = 'starter-air-color:' + material.id;
  if (!kit.materials.has(key)) {
    const tinted = material.clone();
    tinted.vertexColors = true;
    kit.materials.set(key, tinted);
  }
  return kit.materials.get(key);
}

function interpolate(values, position) {
  const index = Math.min(Math.floor(position), values.length - 2);
  const fraction = position - index;
  const start = values[index];
  const end = values[index + 1];
  const initial = (end - values[Math.max(0, index - 1)]) * .5;
  const final = (values[Math.min(index + 2, values.length - 1)] - start) * .5;
  const inverse = 1 - fraction;
  return lerp(start, end, fraction * fraction * (3 - 2 * fraction)) +
    fraction * inverse * (inverse * initial - fraction * final);
}

// Authored cross-sections define asymmetric bodies and face silhouettes.
function loft(sections, finish = () => 1, columns = 16) {
  const fields = sections[0].map((_, axis) => sections.map(section => section[axis]));
  const rows = (sections.length - 1) * 3;
  const rowWidth = columns + 1;
  const points = [], normals = [], coordinates = [], colors = [], faces = [];
  for (let row = 0; row <= rows; row++) {
    const distance = row / rows;
    const [z, y, width, height, offset] = fields.map(values => interpolate(values, distance * (sections.length - 1)));
    for (let column = 0; column <= columns; column++) {
      const turn = column / columns;
      const angle = turn * tau;
      const cos = Math.cos(angle), sin = Math.sin(angle);
      points.push((offset || 0) + cos * Math.max(.001, width), y + sin * Math.max(.001, height), z);
      normals.push(cos, sin, 0);
      coordinates.push(turn, distance);
      const tone = finish(distance, turn);
      colors.push(...(Array.isArray(tone) ? tone : [tone, tone, tone]));
      if (row === rows || column === columns) continue;
      const at = row * rowWidth + column;
      faces.push(at, at + 1, at + rowWidth, at + 1, at + rowWidth + 1, at + rowWidth);
    }
  }
  const shape = new THREE.BufferGeometry();
  shape.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  shape.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  shape.setAttribute('uv', new THREE.Float32BufferAttribute(coordinates, 2));
  shape.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  shape.setIndex(faces);
  shape.computeVertexNormals();
  const direction = shape.attributes.normal;
  const left = new THREE.Vector3(), right = new THREE.Vector3();
  for (let row = 0; row <= rows; row++) {
    const at = row * rowWidth;
    left.fromBufferAttribute(direction, at);
    right.fromBufferAttribute(direction, at + columns);
    left.add(right).normalize();
    direction.setXYZ(at, left.x, left.y, left.z);
    direction.setXYZ(at + columns, left.x, left.y, left.z);
  }
  return shape;
}

function sculpt(kit, parent, name, sections, material, finish, resolution) {
  const key = 'starter-air-' + name;
  kit.geometries[key] ||= loft(sections, finish, resolution);
  const part = new THREE.Mesh(kit.geometries[key], finish ? pigment(kit, material) : material);
  part.name = name;
  part.castShadow = part.receiveShadow = true;
  parent.add(part);
  return part;
}

function detail(kit, parent, type, material, x, y, z, w, h, d, rotation) {
  kit.geometries['air-detail'] ||= new THREE.SphereGeometry(1, 8, 6);
  return kit.mesh(parent, type === 'soft' ? 'air-detail' : type, material, x, y, z, w, h, d, rotation);
}

function markings(time, turn) {
  return .84 + .10 * Math.sin(turn * tau) + .055 * Math.cos(time * 8 * tau + turn * 20);
}

function feather(kit, parent, color, x, y, z, size, tilt, bend = .18, barred = false) {
  const edge = .011 + bend * .024;
  const profile = (bend > .2 ? 'rounded-plume-' : 'flight-feather-') + bend + (barred ? '-barred' : '');
  const part = sculpt(kit, parent, profile,
    [[-.99, bend, .003, .004, edge], [-.84, bend * .71, .072, .018, -.022],
      [-.59, bend * .32, .102, .025, -.025], [-.33, .045, .090, .027, -.013], [-.15, .014, .05, .023, 0],
      [.012, 0, .009, .008, .008]], color,
    (t, angle) => {
      const shaft = Math.cos(angle * tau) ** 8;
      const ridge = .72 + .13 * shaft + .15 * Math.sin(t * 2.35);
      const bars = barred ? .70 + .30 * smoothstep(Math.cos(t * 26 + Math.sin(angle * tau) * 1.5), -.55, .33) : 1;
      return [ridge * bars, ridge * bars ** 1.26, ridge * bars ** 1.39];
    }, 10);
  part.position.set(x, y, z);
  part.scale.setScalar(size);
  part.rotation.set(...tilt);
  return part;
}

function eyeContact(kit, head, palette, spread, height, front, size) {
  palette.eyes(head, kit, palette.hue, spread, height, front, size, 1.23);
}

function paletteDetails(kit, palette, light, dark, glow) {
  const choose = (ordinary, steelColor) => palette.variant === 'titanium' ? kit.steel(steelColor, true)
    : kit.paint(ordinary, 0, .045, 'soft');
  return { light: choose(light, '#dce7ec'), dark: choose(dark, '#405866'), glow: kit.paint(glow, .38, .13, 'polished') };
}

function bird(kit, anatomy, palette) {
  const { shell, hue } = palette;
  const { light, dark, glow } = paletteDetails(kit, palette, '#fff0b5', '#694757', '#ffe991');
  const accent = palette.accent.isMaterial ? palette.accent : kit.paint(palette.accent, .025, 0, 'soft');
  const neck = kit.paint(hue.clone().lerp(new THREE.Color('#fff19b'), .31), .04, .08, 'soft');
  const metal = ['titanium', 'giant-titanium'].includes(palette.variant);
  const beakColor = metal ? kit.steel('#8db4be', true) : kit.paint('#c76e45', 0, .12, 'polished');
  const body = pivot(anatomy, 'budfinch-body');
  sculpt(kit, body, 'budfinch-chest-and-hips', [[-.74, .47, .015, .020], [-.60, .45, .202, .173],
    [-.35, .46, .37, .32], [-.09, .50, .416, .37], [.21, .57, .37, .39],
    [.39, .67, .284, .321], [.47, .68, .12, .20], [.55, .68, .009, .02]], shell, markings);
  sculpt(kit, body, 'budfinch-layered-bib', [[.04, .48, .014, .04], [.23, .48, .30, .327],
    [.37, .52, .282, .30], [.49, .57, .20, .26], [.57, .60, .09, .12], [.59, .606, .01, .019]],
  light, (t, u) => .85 + .15 * Math.sin(t * 10 - u * tau) ** 2);
  const head = pivot(body, 'budfinch-neck', 0, .85, .25);
  sculpt(kit, head, 'budfinch-head', [[-.40, .113, .014, .025], [-.30, .105, .285, .287],
    [-.09, .112, .374, .328], [.14, .114, .322, .291], [.26, .107, .246, .228], [.34, .08, .07, .11],
    [.355, .079, .006, .013]], neck, markings);
  eyeContact(kit, head, palette, .185, .129, .269, .084);
  const beak = pivot(head, 'budfinch-bill', 0, .011, .25);
  sculpt(kit, beak, 'budfinch-upper-bill', [[-.03, .035, .03, .015], [.035, .058, .134, .077],
    [.106, .047, .109, .056], [.19, .014, .058, .033], [.24, -.015, .004, .006]], beakColor);
  const jaw = pivot(beak, 'budfinch-lower-bill');
  sculpt(kit, jaw, 'budfinch-lower-bill-surface', [[0, -.014, .012, .010], [.045, -.018, .108, .037],
    [.13, -.028, .069, .023], [.208, -.02, .006, .004]], dark);
  const crest = pivot(head, 'budfinch-crest', 0, .352, -.015);
  for (let index = 0; index < 3; index++) {
    feather(kit, crest, index === 2 ? accent : glow, -.104 + index * .104, .012 + index * .02, -.06,
      .40 + index * .052, [1.02 + .10 * index, 0, .18 * (index - 1)], .26);
  }
  for (const side of sides) {
    detail(kit, head, 'soft', hue.clone().lerp(new THREE.Color('#e67952'), .30), side * .249, .019, .25, .075, .044, .043,
      [0, side * .45, side * .18]);
    for (let index = 0; index < 3; index++) {
      feather(kit, head, index === 0 ? light : neck, side * (.237 + .026 * index), -.031 - index * .045, .129 - index * .039,
        .24 + index * .067, [-.24, -.53 * side, 0]);
    }
    for (let index = 0; index < 2; index++) {
      feather(kit, body, index ? light : glow, side * (.12 + .083 * index), .690 + index * .087, .438 - index * .026,
        .30, [.55, .80 * side, .18 * side], .24);
    }
  }
  const wings = sides.map(side => {
    const shoulder = pivot(body, 'budfinch-wing-shoulder', side * .348, .628, -.25);
    const tip = pivot(shoulder, 'budfinch-wing-wrist', side * .41, .015, -.102);
    for (let index = 0; index < 5; index++) {
      feather(kit, shoulder, index < 2 ? neck : light, side * (.004 + index * .081), .013 - index * .004, .059 - index * .031,
        .47 + index * .038, [.025 + .029 * index, -side * (.30 + index * .10), side * .06]);
    }
    for (let index = 0; index < 6; index++) {
      feather(kit, tip, index < 2 ? dark : accent, side * (index * .080 - .043), .008 - index * .002, -.004 + index * .025,
        .64 - index * .030, [.02 + .03 * index, -side * (.28 + index * .210), 0], .18, true);
    }
    for (let index = 0; index < 3; index++) {
      feather(kit, tip, index === 1 ? glow : light, side * (.033 + index * .078), .045, .01 + index * .023,
        .29 + index * .018, [.089, -side * (.42 + index * .22), 0]);
    }
    return { shoulder, tip, side };
  });
  const tail = pivot(body, 'budfinch-tail-fan', 0, .425, -.58);
  for (let index = -2; index <= 2; index++) {
    feather(kit, tail, index === 0 ? dark : accent, index * .042, 0, 0,
      .65 - Math.abs(index) * .082, [.17, index * .27, .12 * index], .25, true);
  }
  const joints = sides.map(side => {
    const upper = pivot(body, 'budfinch-knee', side * .194, .27, .019);
    const lower = pivot(upper, 'budfinch-ankle', 0, -.117, -.048);
    detail(kit, upper, 'soft', neck, 0, -.06, 0, .10, .12, .085);
    detail(kit, lower, 'soft', beakColor, 0, -.061, .006, .035, .081, .037);
    for (let toe = -1; toe <= 1; toe++) {
      detail(kit, lower, 'soft', beakColor, toe * .042, -.12, .061 - Math.abs(toe) * .01, .035, .023, .077,
        [0, .31 * toe, 0]);
    }
    return { upper, lower, side };
  });
  const flares = [0, 1, 2].map(index => {
    const part = detail(kit, head, 'gem', index === 1 ? accent : glow, 0, .012, .36, .036, .071, .038);
    part.visible = false;
    part.userData.bloom = true;
    return part;
  });
  return { type: 'budfinch', handlesRootMotion: true, body, head, jaw, crest, wings, tail, joints, flares,
    y: .55, z: -.21, scale: .78, stride: 0 };
}

function fin(kit, parent, name, color, length, breadth, bend, angle = 0) {
  const part = sculpt(kit, parent, name, [[-1, bend, .002, .003], [-.86, bend * .69, breadth * .46, .025],
    [-.60, bend * .43, breadth, .032], [-.36, bend * .24, breadth * .85, .034],
    [-.17, .028, breadth * .48, .034], [0, 0, breadth * .20, .025]],
  color, (t, u) => {
    const ray = Math.cos(Math.PI * (t * 5 + Math.sin(u * tau) * .7)) ** 6;
    const rim = smoothstep(Math.abs(Math.cos(u * tau)), .75, .95);
    return [.77 + .20 * ray + .03 * t, .72 + .17 * ray + .09 * rim, .75 + .15 * ray + .08 * rim];
  }, 10);
  part.scale.setScalar(length);
  part.rotation.z = angle;
  return part;
}

function swimmers(kit, parent, at, palette, finMain, finEdge, name) {
  const { shell } = palette;
  const arms = [];
  for (const side of sides) {
    const shoulder = pivot(parent, name + '-shoulder', side * at[0], at[1], at[2]);
    const wrist = pivot(shoulder, name + '-wrist', side * .162, -.04, -.047);
    detail(kit, shoulder, 'soft', shell, side * .08, -.027, -.02, .14, .081, .093);
    const flap = fin(kit, wrist, 'puddlepop-paddle', finMain, .42, .27, .26);
    flap.rotation.y = side * -1.09;
    for (let claw = -1; claw <= 1; claw++) {
      detail(kit, wrist, 'soft', finEdge, side * (.16 + .029 * claw), -.007, -.074 + claw * .045, .052, .021, .034,
        [0, -.54 * side, 0]);
    }
    arms.push({ shoulder, wrist, side });
  }
  return arms;
}

function aquatic(kit, anatomy, palette) {
  const { shell, hue } = palette;
  const { light, dark, glow } = paletteDetails(kit, palette, '#c1f5e9', '#43657c', '#9ff9eb');
  const crest = kit.paint(hue.clone().lerp(new THREE.Color('#8b6dcc'), .48), .07, .08, 'soft');
  const blush = ['titanium', 'giant-titanium'].includes(palette.variant) ? kit.steel('#88ced6', true) :
    kit.paint(hue.clone().lerp(new THREE.Color('#fa85ab'), .62), .055, .12, 'soft');
  const body = pivot(anatomy, 'puddlepop-body');
  sculpt(kit, body, 'puddlepop-aquatic-body', [[-.77, .52, .011, .017], [-.63, .53, .205, .175],
    [-.39, .56, .324, .267], [-.13, .61, .393, .32], [.14, .658, .408, .336],
    [.38, .67, .313, .256], [.53, .66, .09, .10], [.55, .65, .009, .01]], shell,
  (position, turn) => {
    const spots = Math.cos(position * 15 * tau + Math.cos(turn * tau * 7)) ** 6;
    const dorsum = smoothstep(Math.sin(turn * tau), -.2, .82);
    return [.80 + .13 * spots, .90 + .09 * spots - .19 * dorsum, .98 - .10 * dorsum];
  });
  const head = pivot(body, 'puddlepop-neck', 0, .668, .37);
  sculpt(kit, head, 'puddlepop-rounded-snout', [[-.36, .07, .015, .011], [-.23, .10, .326, .251],
    [-.041, .129, .471, .291], [.13, .124, .476, .276], [.30, .101, .386, .208], [.43, .081, .273, .144],
    [.483, .077, .153, .091], [.499, .077, .012, .013]], shell, markings);
  sculpt(kit, head, 'puddlepop-velvet-mouth', [[.25, -.023, .013, .017], [.33, -.024, .294, .098],
    [.426, -.014, .25, .077], [.482, -.005, .143, .052], [.508, -.001, .012, .014]], light);
  eyeContact(kit, head, palette, .245, .184, .396, .091);
  const fins = [];
  for (const side of sides) {
    detail(kit, head, 'soft', blush, side * .318, .034, .406, .073, .043, .037, [0, side * .59, 0]);
    detail(kit, head, 'soft', dark, side * .061, .056, .504, .063, .010, .017, [0, side * -.12, side * .25]);
    for (let index = 0; index < 3; index++) {
      const hinge = pivot(head, 'puddlepop-gill', side * .359, .192 - index * .126, -.096 - index * .013);
      const root = fin(kit, hinge, 'puddlepop-gill-web', index === 1 ? crest : blush, .59 - index * .064, .227, .24);
      root.rotation.set(-.27 + index * .19, -side * (1.28 + index * .10), side * .03);
      const trim = fin(kit, hinge, 'puddlepop-gill-accent', glow, .37 - index * .043, .094, .13);
      trim.position.set(side * .037, .027, .017);
      trim.rotation.set(root.rotation.x - .06, root.rotation.y + side * .07, root.rotation.z);
      const frill = fin(kit, hinge, 'puddlepop-branched-gill-pinna', index === 1 ? blush : crest, .32 - index * .048, .221, .13);
      frill.position.set(side * .10, .020, -.058);
      frill.rotation.set(root.rotation.x + .18, root.rotation.y + side * .45, side * .12);
      fins.push({ hinge, side, index });
    }
    for (let spot = 0; spot < 5; spot++) {
      const step = spot * .162;
      const height = .78 + Math.sin(spot * 1.14) * .088;
      detail(kit, body, 'soft', spot % 2 ? crest : light, side * (.311 + .040 * Math.sin(spot * .67)),
        height, .11 - step, .035 + .01 * (spot % 2), .023, .051, [0, side * .48, .28]);
    }
  }
  const finsFront = swimmers(kit, body, [.315, .473, .20], palette, blush, light, 'puddlepop-front');
  const finsBack = swimmers(kit, body, [.255, .461, -.461], palette, crest, light, 'puddlepop-back');
  const limbs = [...finsFront, ...finsBack];
  const caudal = [];
  let parent = body;
  for (let index = 0; index < 3; index++) {
    const joint = pivot(parent, 'puddlepop-tail-segment', 0, index ? .035 : .534, index ? -.251 : -.64);
    const proportion = 1 - index * .23;
    const piece = sculpt(kit, joint, 'puddlepop-tail-crossover', [[-.36, .053, .042, .052], [-.27, .048, .082, .121],
      [-.13, .028, .133, .149], [.039, 0, .169, .172], [.085, -.008, .046, .044]], shell, markings, 12);
    piece.scale.set(proportion, proportion, 1);
    parent = joint;
    caudal.push(joint);
  }
  const sail = pivot(parent, 'puddlepop-tail-paddle', 0, .019, -.21);
  const outer = fin(kit, sail, 'puddlepop-caudal-fan', blush, .67, .39, .17);
  outer.rotation.z = Math.PI / 2;
  const inner = fin(kit, sail, 'puddlepop-caudal-mark', light, .57, .207, .11);
  inner.rotation.z = Math.PI / 2;
  inner.position.x = .017;
  for (const side of sides) {
    const tip = fin(kit, sail, 'puddlepop-tail-ray', crest, .46, .162, .14);
    tip.position.set(.015 * side, side * .09, -.029);
    tip.rotation.set(.23 * side, 0, Math.PI / 2);
  }
  const bubbles = [0, 1, 2].map(index => {
    const bubble = detail(kit, head, 'soft', index === 1 ? light : glow, 0, -.026, .51, .056, .056, .056);
    bubble.visible = false;
    bubble.userData.bloom = true;
    return bubble;
  });
  return { type: 'puddlepop', handlesRootMotion: true, body, head, fins, limbs, caudal, sail, bubbles,
    y: .64, z: -.18, scale: .8, stride: 0 };
}

function cloudHare(kit, anatomy, palette) {
  const { shell, hue } = palette;
  const { light, dark } = paletteDetails(kit, palette, '#f6f4ff', '#526184', '#cbd5ff');
  const cloudKey = 'thimblehare-cloud-coat:' + shell.id;
  if (palette.variant === 'normal' && !kit.materials.has(cloudKey)) {
    const cloudCoat = shell.clone();
    cloudCoat.color.copy(hue).lerp(new THREE.Color('#e5eaff'), .66);
    kit.materials.set(cloudKey, cloudCoat);
  }
  const cloud = palette.variant === 'normal' ? kit.materials.get(cloudKey) : shell;
  const earTint = kit.paint(hue.clone().lerp(new THREE.Color('#e3c9fa'), .57), 0, .035, 'soft');
  const lavender = kit.paint(hue.clone().lerp(new THREE.Color('#e1ebff'), .38), .03, .045, 'soft');
  const body = pivot(anatomy, 'thimblehare-body');
  sculpt(kit, body, 'thimblehare-full-ruff', [[-.70, .64, .007, .01], [-.63, .615, .29, .28],
    [-.38, .59, .465, .395], [-.10, .58, .462, .36], [.19, .685, .398, .356], [.414, .79, .24, .232],
    [.52, .81, .008, .018]], cloud, (t, u) => {
    const lift = Math.sin(u * tau);
    const guardHair = Math.sin(t * 6 * tau - u * 13) ** 4;
    const saddle = smoothstep(lift, .26, .93) * Math.sin(t * Math.PI) ** .75;
    const white = .87 + .08 * lift + .05 * guardHair;
    return [white - saddle * .17, white - saddle * .13, white + saddle * .07];
  });
  const chest = sculpt(kit, body, 'thimblehare-chest', [[-.14, .58, .029, .055], [.04, .59, .24, .267],
    [.26, .623, .269, .313], [.43, .704, .237, .29], [.49, .75, .06, .13], [.53, .753, .006, .02]], light);
  chest.position.y = .023;
  const head = pivot(body, 'thimblehare-neck', 0, .858, .245);
  sculpt(kit, head, 'thimblehare-head', [[-.32, .163, .008, .014], [-.225, .14, .277, .258], [-.025, .128, .345, .311],
    [.161, .085, .318, .267], [.29, .023, .266, .165], [.38, .016, .131, .091], [.407, .020, .007, .011]],
  cloud, markings);
  for (const side of sides) {
    detail(kit, head, 'soft', light, side * .09, -.068, .318, .134, .097, .114, [.08, 0, side * .15]);
    detail(kit, head, 'soft', earTint, side * .215, -.004, .309, .068, .030, .042, [0, side * .55, -.29 * side]);
    for (let tuft = 0; tuft < 2; tuft++) {
      feather(kit, head, tuft ? lavender : light, side * (.243 + .023 * tuft), -.041 - tuft * .043, .153 - tuft * .042,
        .30 + tuft * .062, [-.50, -.67 * side, -.14 * side], .24);
    }
    for (let layer = 0; layer < 3; layer++) {
      feather(kit, body, layer ? light : lavender, side * (.231 + layer * .045), .867 - layer * .10, .291 - layer * .071,
        .38 + layer * .056, [.92 + layer * .17, -.64 * side, -.29 * side], .29);
    }
  }
  detail(kit, head, 'soft', dark, 0, .005, .418, .064, .034, .029, [.09, 0, 0]);
  detail(kit, head, 'soft', light, 0, -.099, .395, .023, .028, .022);
  eyeContact(kit, head, palette, .194, .115, .298, .086);
  const ears = sides.map(side => {
    const base = pivot(head, 'thimblehare-ear-shoulder', side * .201, .317, -.124);
    const tip = pivot(base, 'thimblehare-ear-tip', 0, .348, .004);
    const stalk = sculpt(kit, base, 'thimblehare-ear-base', [[-.43, 0, .066, .058], [-.33, 0, .121, .069],
      [-.14, .019, .117, .080], [-.001, .021, .088, .079], [.031, .023, .047, .053]], cloud, markings, 14);
    stalk.rotation.x = Math.PI / 2;
    const blade = sculpt(kit, tip, 'thimblehare-ear-fold', [[-.43, .056, .006, .006], [-.37, .034, .066, .039],
      [-.24, .011, .113, .064], [-.075, .005, .121, .070], [.046, -.013, .104, .064],
      [.082, -.008, .057, .038]], cloud, markings, 14);
    blade.rotation.x = Math.PI / 2;
    const lining = sculpt(kit, tip, 'thimblehare-ear-lining', [[-.39, -.012, .006, .005],
      [-.26, -.028, .068, .017], [-.077, -.05, .073, .022], [.043, -.059, .050, .018], [.061, -.062, .004, .004]],
    earTint, (t, turn) => {
      const tip = 1 - smoothstep(t, .52, .97) * .29;
      const fold = .81 + .18 * Math.sin(turn * tau) ** 2;
      return [fold * tip, fold * tip ** 1.35, fold * tip ** .42];
    });
    lining.rotation.x = Math.PI / 2;
    lining.position.z = .091;
    return { base, tip, side };
  });
  const tail = pivot(body, 'thimblehare-tail-base', 0, .574, -.629);
  sculpt(kit, tail, 'thimblehare-cloud-tail', [[-.307, .21, .004, .01], [-.245, .149, .134, .121],
    [-.14, .105, .207, .177], [-.03, .049, .183, .15], [.048, .018, .089, .096], [.08, .01, .006, .006]],
  light, (t, u) => .89 + .10 * Math.sin(t * 5 * tau + u * 5) ** 2);
  for (const side of sides) feather(kit, tail, lavender, side * .103, .113, -.12, .24, [.85, -.42 * side, side * .18], .26);
  const joints = [];
  for (const side of sides) for (const front of [true, false]) {
    const upper = pivot(body, front ? 'thimblehare-shoulder' : 'thimblehare-haunch', side * (front ? .264 : .324),
      front ? .421 : .439, front ? .292 : -.411);
    const knee = pivot(upper, 'thimblehare-knee', side * .027, -.205, front ? -.023 : -.058);
    const ankle = pivot(knee, 'thimblehare-ankle', 0, -.171, front ? .047 : .090);
    const thigh = sculpt(kit, upper, front ? 'thimblehare-front-leg' : 'thimblehare-hind-leg',
      [[-.28, .036, .046, .043], [-.20, .010, .091, .102], [-.05, -.017, .134, .149],
        [.069, -.004, .116, .118], [.10, 0, .035, .033]], cloud, markings, 12);
    thigh.rotation.x = -Math.PI / 2;
    if (!front) thigh.scale.set(1.52, 1.24, 1);
    detail(kit, knee, 'soft', cloud, 0, -.079, .029, .087, .13, .08, [-.25, 0, 0]);
    const foot = sculpt(kit, ankle, front ? 'thimblehare-front-paw' : 'thimblehare-hind-paw',
      [[-.081, .004, .005, .009], [-.042, .004, .092, .045], [.035, .004, .111, .051],
        [.147, -.008, .101, .043], [.194, -.013, .014, .012]], light, markings, 12);
    if (!front) foot.scale.set(1.05, 1, 1.33);
    for (let toe = -1; toe <= 1; toe++) {
      detail(kit, ankle, 'soft', light, toe * .059, -.006, (front ? .121 : .167) - Math.abs(toe) * .011,
        .038, .033, .057);
    }
    joints.push({ upper, knee, ankle, side, front });
  }
  return { type: 'thimblehare', handlesRootMotion: true, groundedGait: true, body, head, ears, tail, joints,
    y: .626, z: -.24, scale: .90, stride: 0 };
}

function poseBird(rig, phase, pace, turn, impact, joy, time, reduced) {
  const { body, head, jaw, crest, wings, tail, joints } = rig;
  const wantsAir = pace > (rig.airborne > .45 ? 1.39 : 2.05) || impact > .08 || joy > .10;
  rig.airborne = reduced ? 0 : damp(rig.airborne || 0, Number(wantsAir), wantsAir ? 8.6 : 5.1, time.dt);
  const air = rig.airborne;
  const running = smoothstep(pace, .2, 3.6);
  const idle = reduced ? 0 : Math.sin(time.idle * 2.6 + phase);
  const beat = time.idle * (rig.heavy ? 12 : 16) + phase + pace * .27;
  const glide = smoothstep(pace, 5.1, 8.5) * (.77 + .23 * Math.cos(time.idle * 5)) * (1 - impact);
  const flutter = (.28 + .57 * (1 - glide)) * Math.sin(beat);
  const facing = reduced ? 0 : smoothstep(Math.abs(turn), .35, 2.7);
  body.position.y = air * (.19 + running * .16 + .028 * Math.cos(beat)) + joy * .13;
  body.rotation.x = air * (.135 * running + impact * .20) + (1 - air) * idle * .017;
  body.rotation.z = -turn * facing * air * .09;
  head.rotation.x = -.14 * impact - air * .13 * running + idle * .026;
  head.rotation.y = idle * .118 * (1 - running) + turn * .105;
  head.rotation.z = idle * .096 * (1 - air);
  jaw.rotation.x = impact * .26;
  crest.rotation.x = idle * .068 - air * .16 + impact * .11;
  tail.rotation.x = .19 * air * Math.cos(beat + .8) - impact * .21;
  tail.rotation.y = .12 * idle - .15 * turn;
  for (const { shoulder, tip, side } of wings) {
    shoulder.rotation.y = side * lerp(1.30, .08 + .38 * glide, air);
    shoulder.rotation.z = side * (lerp(-.05, flutter - impact * .32 + .13 * glide, air) - side * facing * turn * .06);
    tip.rotation.y = side * lerp(.42, .12 + .21 * glide, air);
    tip.rotation.z = side * air * (.38 * Math.sin(beat - .49) * (1 - glide) + .19 * glide);
  }
  for (const { upper, lower, side } of joints) {
    const foot = Math.sin(time.travel * 5.9 + (side > 0 ? Math.PI : 0));
    upper.rotation.x = lerp(.46 * foot * running, .87 + .17 * Math.sin(beat * .5 + side * .43), air);
    lower.rotation.x = lerp(-Math.max(0, foot) * running * .44, -1.08, air);
  }
  rig.motionState = reduced ? 'idle' : impact > .06 ? 'attacking' : joy > .07 ? 'celebrating' :
    air > .72 ? (glide > .49 ? 'gliding' : 'flying') : air > .10 ? (wantsAir ? 'taking-off' : 'landing') :
      running > .12 ? 'walking' : 'idle';
}

function poseAquatic(rig, phase, pace, turn, impact, joy, time, reduced) {
  const drift = reduced ? 0 : smoothstep(pace, .09, 5.2);
  const motion = reduced ? 0 : Math.cos(time.idle * 3.7 + phase);
  const stroke = time.idle * 2.8 + time.travel * 3.6 + phase;
  const { body, head, caudal, fins, limbs, sail } = rig;
  body.position.y = .168 + .036 * motion + .115 * drift + .081 * joy;
  body.rotation.x = .047 * motion - drift * .074 + impact * .22;
  body.rotation.z = -.10 * turn + .058 * drift * motion;
  head.rotation.x = drift * .070 + .039 * motion - impact * .16;
  head.rotation.y = .071 * motion + .104 * turn;
  for (const [index, joint] of caudal.entries()) {
    joint.rotation.y = reduced ? 0 : (.15 + drift * .27 + impact * .22) * Math.sin(stroke - index * .62);
    joint.rotation.x = .045 * motion - impact * .10;
  }
  sail.rotation.z = reduced ? 0 : .21 * Math.sin(stroke - 1.7) * (.25 + drift);
  for (const { hinge, side, index } of fins) {
    hinge.rotation.x = reduced ? 0 : .16 * Math.sin(stroke + index * .59) * (.57 + drift * .4) + impact * .16;
    hinge.rotation.y = side * (.15 * motion - impact * .38);
  }
  for (const { shoulder, wrist, side } of limbs) {
    const push = reduced ? 0 : Math.sin(stroke + (shoulder.position.z < 0 ? .93 : 0) + side * .43);
    shoulder.rotation.y = side * (.25 * push * (.47 + .76 * drift) + impact * .22);
    wrist.rotation.z = side * (.24 * push * (.47 + .87 * drift) + impact * .51);
  }
  rig.motionState = impact > .06 ? 'attacking' : joy > .08 ? 'celebrating' : drift > .18 ? 'swimming' : 'hovering';
}

function contactHare(leg, height, reach, amount) {
  const { upper, knee, ankle, front } = leg;
  const dy = height - upper.position.y;
  const a = Math.hypot(knee.position.y, knee.position.z);
  const b = Math.hypot(ankle.position.y, ankle.position.z);
  const first = Math.atan2(-knee.position.z, -knee.position.y);
  const second = Math.atan2(-ankle.position.z, -ankle.position.y);
  const direction = Math.atan2(-reach, -dy);
  const length = clamp(Math.hypot(dy, reach), .02, a + b - .002);
  const bend = (front ? -1 : 1) * Math.acos(clamp((length ** 2 - a ** 2 - b ** 2) / (2 * a * b), -1, 1));
  const root = direction - Math.atan2(b * Math.sin(bend), a + b * Math.cos(bend)) - first;
  upper.rotation.x = lerp(upper.rotation.x, root, amount);
  knee.rotation.x = lerp(knee.rotation.x, bend + first - second, amount);
  ankle.rotation.x = -upper.rotation.x - knee.rotation.x;
}

function poseHare(rig, phase, pace, turn, impact, joy, time, reduced) {
  const { body, head, ears, tail, joints } = rig;
  const walk = reduced ? 0 : smoothstep(pace, .09, 2.4);
  const run = reduced ? 0 : smoothstep(pace, 2.15, 5.5);
  const stride = rig.heavy ? .81 : .66;
  const cycle = time.travel / stride * tau + phase;
  const idle = reduced ? 0 : Math.sin(time.idle * 2.8 + phase);
  const settle = (1 - walk) * smoothstep(Math.cos(time.idle * .46 + phase), .48, .94);
  const leap = Math.max(0, Math.sin(cycle)) * run;
  body.position.y = -.077 * settle - walk * .075 + leap * .095 + impact * .16 + joy * .12;
  body.rotation.x = -.07 * settle + .06 * Math.cos(cycle) * run + impact * .175;
  body.rotation.z = -turn * .047 + .018 * idle * (1 - walk);
  head.rotation.y = idle * .11 * (1 - walk) + turn * .085;
  head.rotation.x = .07 * settle - impact * .235 - leap * .08;
  head.rotation.z = idle * (.04 + settle * .13);
  tail.rotation.x = .18 * settle + .084 * idle + leap * .29;
  tail.rotation.y = .18 * idle * (1 - run);
  for (const { base, tip, side } of ears) {
    const bounce = run * Math.sin(cycle - .78 + side * .06);
    const curious = idle * .14 * (1 - walk);
    base.rotation.x = -.10 + curious + settle * -.13 - run * .34 + bounce * .27 + impact * -.16;
    base.rotation.z = side * (-.17 - settle * .22 + .085 * idle + turn * .03);
    tip.rotation.x = .12 + bounce * .47 + impact * -.28 + side * .10 * curious;
    tip.rotation.z = side * (-.08 + curious * .73 - turn * .035);
  }
  for (const leg of joints) {
    const { upper, knee, ankle, side, front } = leg;
    const quadruped = cycle + (front === (side > 0) ? 0 : Math.PI);
    const gallop = cycle + (front ? -.40 : 1.50) + side * .23;
    const step = lerp(Math.sin(quadruped), Math.sin(gallop), run);
    const swing = Math.max(0, step) * walk;
    upper.rotation.x = step * walk * (.33 + run * .31) + (front ? .10 : -.67) * settle -
      (front ? .41 : .20) * impact;
    knee.rotation.x = -(front ? .58 : 1.13) * swing - (front ? .07 : -.53) * settle + impact * .13;
    ankle.rotation.x = -upper.rotation.x - knee.rotation.x + (.21 + run * .16) * swing;
    const turn = (lerp(quadruped, gallop, run) / tau % 1 + 1) % 1;
    const stance = lerp(.6, .47, run);
    const swingTime = clamp((turn - stance) / (1 - stance), 0, 1);
    const swingPosition = smoothstep(swingTime, 0, 1);
    const reach = turn <= stance ? (stance * .5 - turn) * stride : (swingPosition - .5) * stance * stride;
    const lift = Math.sin(swingTime * Math.PI) * (.065 + .15 * run);
    contactHare(leg, .052 - body.position.y + lift, reach + (front ? .033 : .076), walk * (1 - impact));
  }
  rig.motionState = impact > .06 ? 'attacking' : joy > .08 ? 'celebrating' : run > .38 ? 'running' :
    walk > .12 ? 'walking' : settle > .40 ? 'resting' : 'idle';
}

export const airStarterModels = Object.freeze({ budfinch: bird, puddlepop: aquatic, thimblehare: cloudHare });

export function animateAirStarter(rig, time, phase, { activity = 0, pace = activity * 6, travel,
  turn = 0, dt = 1 / 60, strikeAge = Infinity, celebration = 0, attackEffects = true, state, reducedMotion = false } = {}) {
  const speed = reducedMotion ? 0 : clamp(pace, 0, 12);
  const turnRate = reducedMotion ? 0 : clamp(turn, -3, 3);
  const impact = reducedMotion || strikeAge < 0 || strikeAge > .34 ? 0 : Math.sin(strikeAge / .34 * Math.PI);
  const greeting = state === 'greeting' ? .40 + Math.sin(time * 5) * .37 : 0;
  const joy = reducedMotion ? 0 : Math.max(celebration, greeting);
  const steps = { idle: reducedMotion ? 0 : time, travel: travel ?? time * speed, dt: clamp(dt, .003, .10) };
  if (rig.type === 'budfinch') poseBird(rig, phase, speed, turnRate, impact, joy, steps, reducedMotion);
  else if (rig.type === 'puddlepop') poseAquatic(rig, phase, speed, turnRate, impact, joy, steps, reducedMotion);
  else poseHare(rig, phase, speed, turnRate, impact, joy, steps, reducedMotion);
  if (greeting && !reducedMotion) rig.motionState = 'greeting';

  for (const [index, flare] of (rig.flares || rig.bubbles || []).entries()) {
    const progress = (strikeAge - index * .022) / .30;
    flare.visible = attackEffects && impact > .04 && progress > .04 && progress < .99;
    if (!flare.visible) continue;
    const spread = (index - 1) * (progress * .27 + .036);
    flare.position.set(spread, .033 + progress * .17 + (index % 2) * .08, .47 + progress * .81);
    const size = .028 + Math.sin(progress * Math.PI) * .04;
    flare.scale.set(size, size * (rig.flares ? .82 : 1), size * (rig.flares ? 1.75 : 1));
    flare.rotation.z = time * .89 + index;
  }
}
