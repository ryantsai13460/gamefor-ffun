import * as THREE from './vendor/three/three.module.min.js';
import { strikeMotion } from './companion-strikes.js?v=20261203-5';
import { beam, companionBodyMotion, createRemasterRig, eye, gaitFrame, joint, jointedPaw, leaf, loft, posePaw } from './remaster-rig.js?v=20261207-1';

const sides = [-1, 1];
const { clamp, damp, lerp, smoothstep } = THREE.MathUtils;
const tau = Math.PI * 2;

// Ratios for breast, cranium, bill, wing sweep, tail and wingbeat. All birds
// share the shoulder/wrist solution but use different flight silhouettes.
const birds = {
  bird: { body: [1, 1, 1], head: [.96, .94, 1], bill: [.12, .073, .25, .039], wing: [1, .89, .39], tail: [.67, .16], rate: 7.2, lift: .19 },
  magpie: { body: [.91, .84, 1.12], head: [.91, .85, .96], bill: [.114, .064, .32, .030], wing: [1.07, 1.05, .30], tail: [1.06, .14], rate: 6.8, lift: .20 },
  owl: { body: [1.16, 1.07, .91], head: [1.24, 1.08, .88], bill: [.086, .072, .19, .069], wing: [1.13, 1.17, .47], tail: [.53, .26], rate: 5.9, lift: .16 },
  hummingbird: { body: [.81, .81, .89], head: [.83, .82, .94], bill: [.049, .031, .48, .048], wing: [1.02, .71, .53], tail: [.55, .15], rate: 13.4, lift: .32 },
  'canopy-toucan': { body: [1.02, .98, 1.01], head: [.96, .97, 1.05], bill: [.156, .127, .61, .061], wing: [.97, 1.09, .38], tail: [.60, .25], rate: 7.0, lift: .17 },
  'ice-tern': { body: [.91, .91, 1.08], head: [.81, .82, 1.02], bill: [.068, .047, .35, .015], wing: [1.23, .68, .36], tail: [.85, .37], rate: 6.5, lift: .24 }
};

const birdBody = [
  [.012, .017, -.65, .49], [.23, .20, -.48, .49], [.36, .32, -.19, .49],
  [.39, .33, .10, .53], [.33, .32, .34, .62], [.16, .19, .46, .72], [.012, .022, .55, .78]
];
const birdSkull = [
  [.015, .018, -.36, .03], [.22, .22, -.27, .065], [.32, .29, -.08, .095],
  [.32, .27, .095, .093], [.24, .19, .24, .052], [.092, .093, .32, .016], [.009, .014, .354, .012]
];
const flightQuill = [
  [.002, .002, -1, .16], [.049, .009, -.87, .13], [.088, .013, -.64, .074],
  [.076, .015, -.33, .035], [.042, .014, -.13, .009], [.012, .011, .015, 0]
];
const dragonBody = [
  [.014, .01, -.81, .59], [.25, .20, -.64, .64], [.33, .26, -.35, .66], [.31, .295, .012, .65],
  [.40, .33, .30, .71], [.29, .27, .51, .78], [.14, .16, .65, .86], [.014, .02, .72, .91]
];
const dragonSkull = [
  [.02, .019, -.34, .065], [.24, .27, -.22, .068], [.32, .27, -.01, .065],
  [.27, .20, .15, .036], [.21, .11, .29, .002], [.179, .083, .42, -.018], [.10, .065, .51, -.035],
  [.009, .018, .552, -.045]
];

function speciesSeed(id) {
  return [...id].reduce((hash, char) => (Math.imul(hash, 31) + char.charCodeAt(0)) >>> 0, 0);
}

function outline(points, side = 1) {
  return points.map(([x, y, z]) => [x * side, y, z]);
}

function colors(kit, palette, spec) {
  const { hue, shell, accent } = palette;
  const accentColor = accent.isMaterial ? accent.color.clone() : new THREE.Color(accent);
  const tone = (color, roughness = .6) => {
    const key = 'flight-pigment:' + color.getHexString() + ':' + roughness;
    if (!kit.materials.has(key)) kit.materials.set(key, new THREE.MeshStandardMaterial({ color, roughness, metalness: .02 }));
    return kit.materials.get(key);
  };
  const light = accent.isMaterial ? accent : tone(accentColor);
  const gray = new THREE.Color('#283749');
  const dark = tone(hue.clone().lerp(gray, .57));
  const mantle = tone(hue.clone().lerp(accentColor, .25));
  const belly = tone(hue.clone().lerp(accentColor, .67));
  const warm = new THREE.Color(spec.shape === 'canopy-toucan' ? '#ffc55a' : '#d5986d');
  return { shell, light, dark, mantle, belly, bill: tone(warm.lerp(accentColor, .19), .36) };
}

function scaledLoft(kit, host, name, material, sections, scale, resolution) {
  const shape = loft(kit, host, name, material, sections, resolution);
  shape.scale.set(...scale);
  return shape;
}

function feather(kit, host, material, x, y, z, length, width, pitch, yaw, roll = 0) {
  const piece = scaledLoft(kit, host, 'Swept feather vane', material, flightQuill, [width, 1, length], 8);
  piece.position.set(x, y, z);
  piece.rotation.set(pitch, yaw, roll);
  return piece;
}

function makeBirdWings(kit, rig, profile, pigmentation, seed, kind) {
  const [span, featherLength, sweep] = profile.wing;
  const { shell, dark, light, mantle } = pigmentation;
  return sides.map(side => {
    const shoulder = joint(rig.body, 'Feathered shoulder', side * .258 * profile.body[0], .70, -.13);
    const wrist = joint(shoulder, 'Folding wrist', side * .46 * span, .015, -.08);
    const shoulderShape = outline([[0, -.025, .20], [.26 * span, .002, .175], [.55 * span, -.035, .012],
      [.48 * span, -.04, -.266], [.20, -.023, -.359], [.012, -.03, -.22]], side);
    leaf(kit, shoulder, 'Upturned alula and forewing', shell, shoulderShape, .097);
    const spanShape = outline([[0, -.02, .128], [.22 * span, -.066, .093], [.57 * span, -.094, -.109],
      [.44 * span, -.118, -.342], [.12 * span, -.08, -.366], [-.048, -.06, -.26]], side);
    leaf(kit, wrist, 'Primary wing mantle', mantle, spanShape, .047);

    for (let i = 0; i < 6; ++i) {
      const inner = i / 5;
      const edging = (seed + i) % 5 === 0 ? light : kind === 'owl' ? bellyShade(pigmentation, i) : dark;
      feather(kit, wrist, edging, side * (.019 + inner * .42) * span, -.042 - inner * .038,
        .04 + inner * .025, featherLength * (.61 + inner * .10), 1.01 - inner * .22,
        -.07 - inner * .14, -side * (sweep + inner * 1.12), side * .11);
    }
    for (let i = 0; i < 5; ++i) {
      const v = i / 4;
      feather(kit, shoulder, i % 3 === 2 ? light : shell, side * (.010 + v * .46) * span, -.01,
        .037 - v * .039, featherLength * (.42 + v * .13), 1.03, -.03, -side * (.26 + v * .15), side * .07);
    }
    for (let i = 0; i < 4; ++i) {
      const v = i / 3;
      feather(kit, wrist, i === 3 ? light : mantle, side * (.036 + v * .33) * span, .023 - v * .008,
        .071 + v * .01, featherLength * (.25 + v * .10), .77, -.04, -side * (.40 + v * .77), side * .08);
    }
    return { shoulder, wrist, side };
  });
}

function bellyShade({ belly, mantle, dark }, part) {
  return part === 0 || part === 4 ? dark : part % 2 ? belly : mantle;
}

function birdFoot(kit, rig, pigmentation, x) {
  const hip = joint(rig.body, 'Bird hip', x, .31, .12);
  const ankle = joint(hip, 'Folded hock', 0, -.14, -.048);
  scaledLoft(kit, hip, 'Tapered feathered thigh', pigmentation.dark,
    [[.002, .002, -.071], [.073, .041, -.036], [.086, .066, .087], [.007, .004, .11]], [1, 1, 1], 9).rotation.x = -Math.PI / 2;
  beam(kit, ankle, 'Scaled lower leg', pigmentation.bill, [0, 0, 0], [0, -.080, .053], .029);
  for (const toe of [-1, 0, 1]) {
    beam(kit, ankle, 'Grasping toe', pigmentation.bill, [0, -.081, .05], [toe * .056, -.088, .145 - Math.abs(toe) * .022], .023);
    beam(kit, ankle, 'Curved talon', pigmentation.belly, [toe * .052, -.088, .132 - Math.abs(toe) * .02],
      [toe * .056, -.116, .166 - Math.abs(toe) * .024], .016);
  }
  return { hip, ankle };
}

function makeBird(kit, anatomy, palette, spec) {
  const profile = birds[spec.shape];
  const seed = speciesSeed(spec.id);
  const pigments = colors(kit, palette, spec);
  const { shell, light, dark, mantle, belly, bill } = pigments;
  const rig = createRemasterRig(anatomy, spec, { stride: .41 });
  rig.kind = 'bird';
  rig.type = 'bird';
  rig.broadWings = spec.shape === 'owl' || spec.shape === 'ice-tern';
  rig.flight = true;
  rig.profile = profile;
  const body = rig.body;
  const size = .93 + (seed % 7) * .022;
  const [bx, by, bz] = profile.body;
  const bodyShape = [bx * size, by, bz * (1 + ((seed >>> 8) % 7 - 3) * .02)];
  rig.chest = scaledLoft(kit, body, 'Sculpted breast and fusiform back', shell, birdBody, bodyShape, 16);
  scaledLoft(kit, body, 'Folded throat bib', belly, [
    [.03, .04, .19, .492], [.22, .19, .26, .49], [.275, .25, .375, .52],
    [.176, .21, .478, .59], [.095, .13, .55, .67], [.01, .023, .575, .74]
  ], bodyShape, 13);
  const head = joint(body, 'Turning skull', 0, spec.shape === 'owl' ? .776 : .81, .25 * bz);
  rig.head = head;
  scaledLoft(kit, head, 'Distinct cheekbones and crown', shell, birdSkull, profile.head, 15);
  const billJ = joint(head, 'Beak root', 0, .021, .272 * profile.head[2]);
  const [bw, bh, bl, sag] = profile.bill;
  loft(kit, billJ, 'Arched upper beak', bill, [
    [.01, .005, -.08, .012], [bw, bh, .062, bh * .51],
    [bw * .87, bh * .85, bl * .52, bh * .45], [bw * .41, bh * .50, bl * .86, -sag * .52],
    [.004, .006, bl, -sag]
  ], 12);
  const jaw = joint(billJ, 'Opening lower beak', 0, -.022, -.017);
  rig.jaw = jaw;
  loft(kit, jaw, 'Separate lower beak', dark, [[.01, .01, -.013], [bw * .85, bh * .46, .077, -.01],
    [bw * .72, bh * .35, bl * .59, -sag * .41], [.006, .005, bl * .96, -sag * .80]], 10);

  for (const side of sides) {
    if (spec.shape === 'owl') {
      const mask = joint(head, 'Rounded facial disk', side * .143, .077, .228);
      mask.rotation.y = side * .19;
      loft(kit, mask, 'Swooped concentric facial ruff', dark, [
        [.02, .03, -.072], [.196, .22, -.027], [.201, .218, .023], [.155, .185, .064], [.012, .017, .078]
      ]);
      loft(kit, mask, 'Downy inner facial disk', belly, [
        [.01, .02, -.022], [.168, .183, .029], [.162, .165, .069], [.09, .12, .086], [.01, .01, .098]
      ]);
      eye(kit, rig, mask, { x: side * .014, y: .026, z: .099, radius: .078, yaw: side * .21, iris: palette.accent.color || palette.accent });
    } else {
      eye(kit, rig, head, { x: side * .191 * profile.head[0], y: .104 * profile.head[1],
        z: .243 * profile.head[2], radius: .073 - (spec.shape === 'hummingbird' ? .011 : 0),
        yaw: side * .53, iris: palette.accent.color || palette.accent });
    }
    for (let i = 0; i < 3; i++) {
      feather(kit, head, i === 1 ? dark : mantle, side * (.206 + i * .030) * profile.head[0],
        -.057 - i * .026, .162 - i * .052, .239 + i * .029, .76, -.29, -side * .23, side * .26);
    }
    if (spec.shape === 'owl' || spec.shape === 'bird') {
      const crown = joint(head, 'Crown feathers', side * .178 * profile.head[0], .315 * profile.head[1], -.135);
      for (let i = 0; i < 2; i++) {
        feather(kit, crown, i % 2 ? mantle : shell, side * i * .046, -.011 * i, -i * .026,
          .25 - i * .039 + (seed % 4) * .014, 1, 1.16, -.26 * side, -.24 * side);
      }
    }
  }
  rig.flightWings = makeBirdWings(kit, rig, profile, pigments, seed, spec.shape);
  rig.tail = joint(body, 'Spreading tail fan', 0, .505, -.481 * bz);
  const [tailLength, fork] = profile.tail;
  for (let i = -2; i <= 2; i++) {
    const fan = Math.abs(i - (seed % 3 - 1) * .16);
    feather(kit, rig.tail, i === 0 ? light : i % 2 ? dark : mantle, i * .041, 0, .02 - .011 * fan,
      tailLength * (1 - fan * .09) + (spec.shape === 'ice-tern' ? fan * .19 : .04),
      .95 + .12 * (2 - fan), .06 - fan * .024, -i * fork, i * .095);
  }
  rig.feet = sides.map(side => birdFoot(kit, rig, pigments, side * bx * .132));
  rig.y = .61;
  rig.z = -.10;
  return rig;
}

function mothMembrane(kit, pigments, seed, variant) {
  const { shell, light, dark } = pigments;
  const key = 'moth-membrane:' + shell.id + ':' + seed;
  if (!kit.materials.has(key)) {
    const base = shell.color;
    const trim = light.color;
    const shadow = dark.color;
    const tone = new THREE.Color();
    const size = 64;
    const pixels = new Uint8Array(size * size * 4);
    const pattern = seed % 4;
    for (let row = 0; row < size; row++) {
      const y = row / (size - 1) - .50;
      for (let col = 0; col < size; col++) {
        const x = col / (size - 1) - .50;
        const dist = Math.hypot(x, y);
        const eyelet = Math.hypot((x - .24 + pattern * .025) / (1.10 + pattern * .14), (y + .11) / .94);
        const stripe = Math.sin(x * 29 + Math.sin(y * 16) * 1.8 + pattern * .8) ** 2;
        const outerEdge = clamp((dist - .36) * 14, 0, 1);
        const ring = Math.exp(-(((eyelet - (.059 + pattern * .012)) * 24) ** 2));
        const core = 1 - clamp((eyelet - .017) * 32, 0, 1);
        const ridge = .05 * Math.sin(Math.atan2(y, x) * (6 + pattern) + dist * 58) ** 2;
        tone.copy(base).lerp(trim, .19 + ridge + stripe * (.12 + pattern * .048))
          .lerp(shadow, outerEdge * .54 + core * .65).lerp(trim, ring * .72);
        const offset = (row * size + col) * 4;
        pixels[offset] = Math.round(tone.r * 255);
        pixels[offset + 1] = Math.round(tone.g * 255);
        pixels[offset + 2] = Math.round(tone.b * 255);
        pixels[offset + 3] = 255;
      }
    }
    const map = new THREE.DataTexture(pixels, size, size);
    map.minFilter = THREE.LinearFilter;
    map.magFilter = THREE.LinearFilter;
    map.needsUpdate = true;
    kit.textures.set(key, map);
    const panel = shell.clone();
    panel.color.set('#ffffff');
    panel.map = map;
    panel.side = THREE.DoubleSide;
    panel.roughness = Math.max(.35, panel.roughness);
    if (variant === 'normal' || variant === 'shiny' || variant === 'giant') panel.metalness = .04;
    panel.name = 'Moth veins, scales and eyespots';
    kit.materials.set(key, panel);
  }
  return kit.materials.get(key);
}

function makeMoth(kit, anatomy, palette, spec) {
  const { shell, light, dark, mantle, belly } = colors(kit, palette, spec);
  const rig = createRemasterRig(anatomy, spec, { stride: .32 });
  const seed = speciesSeed(spec.id);
  const irisMoth = spec.shape === 'iris-moth';
  const lace = .83 + ((seed >>> 6) % 6) * .066;
  const trailing = irisMoth ? 1.36 : .86 + (seed % 6) * .061;
  const membrane = mothMembrane(kit, { shell, light, dark }, seed, palette.variant);
  rig.kind = 'moth';
  rig.type = 'moth';
  rig.broadWings = true;
  rig.flight = true;
  rig.profile = { lift: .31, rate: irisMoth ? 8.7 : 8.2 };
  rig.chest = loft(kit, rig.body, 'Segmented abdomen, thorax and shoulder mantle', shell, [
    [.009, .012, -.75, .60], [.116, .096, -.63, .62], [.196, .157, -.41, .626],
    [.21, .19, -.15, .65], [.234, .23, .076, .69], [.22, .192, .21, .72], [.013, .028, .345, .75]
  ], 14);
  for (let i = 0; i < 4; i++) {
    const z = -.63 + i * .114;
    const size = .11 + i * .024;
    loft(kit, rig.body, 'Abdominal band', i % 2 ? belly : dark, [[.06, .055, z - .025, .621],
      [size + .027, size, z, .626], [.085, .065, z + .028, .632]], 9);
  }
  const face = joint(rig.body, 'Moth head tilt', 0, .787, .244);
  rig.head = face;
  loft(kit, face, 'Downy split face', mantle,
    [[.01, .03, -.157], [.208, .193, -.102, .032], [.22, .176, .024, .034], [.141, .131, .171, .014], [.01, .01, .223]], 14);
  loft(kit, face, 'Coiled mouthparts', dark,
    [[.008, .019, .145, -.08], [.102, .067, .176, -.083], [.075, .056, .246, -.115],
      [.027, .027, .29, -.124], [.004, .006, .31, -.104]], 10);
  rig.antennae = [];
  rig.flightWings = [];
  for (const side of sides) {
    eye(kit, rig, face, { x: side * .137, y: .064, z: .133, radius: .082, yaw: side * .52,
      iris: palette.accent.color || palette.accent });
    const stem = joint(face, 'Feathery antenna root', side * .086, .169, .056);
    const lance = beam(kit, stem, 'Tapered curved antenna', dark, [0, 0, 0], [side * .109, .36, -.091], .027);
    lance.rotation.z += side * .14;
    for (let i = 0; i < 4; i++) {
      const y = .16 + i * .052;
      beam(kit, stem, 'Antenna comb', light, [side * (.052 + i * .014), y, -.028 - i * .012],
        [side * (.135 + i * .010), y + .048, -.04 - i * .015], .013 - i * .0018);
    }
    rig.antennae.push({ stem, side });
    for (let i = 0; i < 3; i++) {
      feather(kit, rig.body, i === 1 ? light : belly, side * (.084 + i * .041), .845 - i * .026, .15 - i * .022,
        .35 + .05 * i, 1.48 - .13 * i, -.14 - i * .1, -side * (.29 + i * .48), side * .20);
      beam(kit, rig.body, 'Folding moth foot', dark, [side * .134, .59, .12 - i * .15],
        [side * (.214 + i * .022), .434, .137 - i * .19], .029 - i * .003);
    }
    const shoulder = joint(rig.body, 'Forewing hinge', side * .133, .71, .02);
    const wrist = joint(shoulder, 'Hindwing hinge', side * .16, -.083, -.19);
    const main = [[0, 0, .075], [.21, .04, .36], [.52, .108, .54], [.83, .13, .56], [1.07, .041, .42],
      [1.02, -.04, .174], [.90, -.065, .123], [.86, -.077, -.031], [.69, -.079, -.174], [.49, -.052, -.22], [.14, -.035, -.14]];
    const second = [[-.066, 0, .014], [.19, -.029, .11], [.47, -.03, .125], [.67, -.033, -.058], [.73, -.069, -.264],
      [.57, -.084, -.349], [.47, -.085, -.475], [.30, -.067, -.428], [.22, -.036, -.345], [0, -.012, -.13]];
    const wing = (parent, name, points, size, length, arch) => {
      const scaled = points.map(([x, y, z]) => [side * x * size, y, z * length]);
      const pane = leaf(kit, parent, name, membrane, scaled, arch);
      pane.castShadow = false;
      return scaled;
    };
    const primary = wing(shoulder, 'Veined forewing with scalloped edge', main, lace, 1, .054);
    const rear = wing(wrist, 'Teardrop hindwing', second, .84 + lace * .10, trailing, .035);
    for (const [host, border, startsAt] of [[shoulder, primary, [.043, .052, .064]], [wrist, rear, [.01, .028, -.04]]]) {
      for (const selector of [2, 4, 7]) {
        const [x, y, z] = border[selector];
        beam(kit, host, 'Wing rib', selector === 4 ? belly : dark, [side * startsAt[0], startsAt[1], startsAt[2]],
          [x * .90, y * .83 + .062, z * .89], selector === 4 ? .025 : .016);
      }
    }
    rig.flightWings.push({ shoulder, wrist, side });
  }
  rig.y = .68;
  return rig;
}

function dragonHorn(kit, head, trim, side, breadth, bend, scale, spread) {
  const horn = joint(head, 'Swept horn root', side * .201 * breadth, .229, -.117);
  horn.rotation.set(.35, side * .54 * spread, side * -.38 * spread);
  return scaledLoft(kit, horn, 'Curved brow horn', trim, [
    [.001, .003, -.45, .25 + bend], [.037, .035, -.373, .21], [.052, .053, -.26, .158],
    [.073, .068, -.15, .096], [.091, .084, -.041, .037], [.034, .031, .083, .007]
  ], [scale, scale, scale], 10);
}

function dragonLeg(kit, body, shell, dark, under, side, front, spread, height, z) {
  const hip = joint(body, front ? 'Foreleg shoulder' : 'Rear thigh', side * spread, height, z);
  const knee = joint(hip, front ? 'Foreleg elbow' : 'Rear hock', 0, front ? -.26 : -.28, front ? -.071 : .091);
  const paw = joint(knee, 'Foot flex', 0, front ? -.230 : -.238, front ? .047 : -.047);
  beam(kit, hip, 'Haunch and muscle', shell, [0, .076, 0], [0, knee.position.y - .053, knee.position.z], front ? .121 : .148, .138);
  beam(kit, knee, 'Tapered shin', dark, [0, .046, 0], [0, paw.position.y - .024, paw.position.z], .083);
  loft(kit, paw, 'Splayed padded foot', shell, [
    [.009, .011, -.104], [.083, .067, -.058], [.105, .062, .029, -.009], [.087, .042, .124, -.019],
    [.018, .014, .167, -.024]
  ], 10);
  for (let toe = -1; toe <= 1; toe++) {
    beam(kit, paw, 'Individual talon', under, [toe * .057, -.01, .116], [toe * .061, -.044, .204 - Math.abs(toe) * .02],
      toe === 0 ? .035 : .027);
  }
  const end = front ? 1 : -1;
  return { ...jointedPaw(hip, knee, paw, { side, end, stride: .55 }), paw, front };
}

const dragonLineages = {
  sunstep: { body: .94, bulk: .94, area: .95, sweep: 1, horns: .91, spread: 1, crest: .93, tail: 'spade' },
  fernwild: { body: .96, bulk: .92, area: .92, sweep: .86, horns: .91, spread: 1.22, crest: 1.30, tail: 'leaf' },
  emberdeep: { body: .98, bulk: 1.05, area: .91, sweep: 1.11, horns: 1.22, spread: 1.16, crest: 1.11, tail: 'spade' },
  glasswater: { body: 1.12, bulk: .85, area: 1.13, sweep: 1.02, horns: .74, spread: .72, crest: .79, tail: 'fan' },
  frostpine: { body: 1.05, bulk: 1.13, area: 1.14, sweep: 1, horns: 1.22, spread: .92, crest: .90, tail: 'spade' },
  cinderbloom: { body: 1.02, bulk: 1.18, area: 1.08, sweep: 1.18, horns: 1.12, spread: 1.24, crest: 1.13, tail: 'spade' },
  petal: { body: .94, bulk: .86, area: .94, sweep: .91, horns: .68, spread: .91, crest: 1.07, tail: 'leaf' }
};

const tailEnds = {
  spade: [[0, -.035, -.191], [.132, -.002, -.346], [.058, .076, -.451],
    [0, .091, -.521], [-.058, .076, -.451], [-.132, -.002, -.346]],
  leaf: [[0, -.035, -.191], [.113, .021, -.28], [.161, .06, -.36], [.093, .08, -.43],
    [0, .11, -.54], [-.09, .06, -.45], [-.17, .025, -.346], [-.106, -.002, -.26]],
  fan: [[0, -.023, -.179], [.132, .005, -.261], [.249, .026, -.341], [.258, .033, -.446],
    [.158, .064, -.415], [0, .068, -.38], [-.143, .084, -.42], [-.252, .045, -.438],
    [-.216, .024, -.35], [-.09, -.011, -.252]]
};

function dragonWings(kit, rig, pigments, area, sweep, petal) {
  const { shell, light, dark, mantle } = pigments;
  const key = 'dragon-wing:' + mantle.id;
  if (!kit.materials.has(key)) {
    const material = mantle.clone();
    material.side = THREE.DoubleSide;
    kit.materials.set(key, material);
  }
  const membrane = kit.materials.get(key);
  return sides.map(side => {
    const shoulder = joint(rig.body, 'Flight shoulder', side * .30 * area, .852, .085);
    const wrist = joint(shoulder, 'Folding dragon wrist', side * .487 * area, .223, .08);
    beam(kit, shoulder, 'Swept upper wing arm', shell, [0, -.02, -.017], [wrist.position.x, .206, .093], .104, .075);
    leaf(kit, shoulder, 'Trailing inner membrane', membrane, outline([
      [-.079, .010, .166], [.39 * area, .237, .115], [.51 * area, .238, .039], [.43 * area, .119, -.507],
      [.24 * area, .016, -.415], [.035, -.069, -.67], [-.087, -.046, -.44]
    ], side), .058);
    const fingers = petal ? [[.270, .28, -.08], [.41, .218, -.29], [.346, .09, -.61], [.073, .019, -.72]]
      : [[.665, .235, -.08], [.580, .156, -.391], [.344, .058, -.697], [.062, -.074, -.858]];
    const tips = fingers.map(([x, y, z]) => [x * area * side, y, z * sweep]);
    const membraneOutline = [[-.043, -.058, .033], tips[0]];
    for (let digit = 1; digit < tips.length; digit++) {
      const prev = tips[digit - 1];
      const next = tips[digit];
      membraneOutline.push([.72 * (prev[0] + next[0]) * .5, (prev[1] + next[1]) * .35, (prev[2] + next[2]) * .36], next);
    }
    membraneOutline.push([-.108 * side, -.092, -.70], [-.10 * side, -.10, -.287]);
    leaf(kit, wrist, petal ? 'Scalloped petal wing' : 'Scalloped batwing membrane', membrane, membraneOutline, .084);
    tips.forEach(([x, y, z], finger) => {
      const start = [side * .027, .017 + .009 * finger, .00 - .033 * finger];
      beam(kit, wrist, 'Tapered wing digit', finger === 0 ? shell : dark, start,
        [x, y + .025, z], finger === 0 ? .057 : .042 - finger * .006);
      beam(kit, wrist, 'Wing index accent', light, [x * .73, y * .76 + .026, z * .77], [x, y + .034, z], .020 - finger * .003);
    });
    return { shoulder, wrist, side };
  });
}

function makeDragon(kit, anatomy, palette, spec) {
  const { shell, light, dark, mantle, belly } = colors(kit, palette, spec);
  const rig = createRemasterRig(anatomy, spec, { stride: .55 });
  const seed = speciesSeed(spec.id);
  const petal = spec.shape === 'petal-drake';
  const lineage = dragonLineages[petal ? 'petal' : spec.habitatId] || dragonLineages.sunstep;
  const length = lineage.body * (.90 + (seed % 7) * .036);
  const breadth = lineage.bulk * (.94 + ((seed >>> 7) % 6) * .031);
  const tailAngle = .15 + ((seed >>> 13) % 5) * .046;
  const bodySize = [breadth, 1, length];
  const body = rig.body;
  rig.kind = 'dragon';
  rig.type = 'dragon';
  rig.profile = { rate: 4.6, lift: 0 };
  rig.chest = scaledLoft(kit, body, 'Sculpted dragon ribs and haunches', shell, dragonBody, bodySize, 16);
  scaledLoft(kit, body, 'Graduated throat and underbelly', belly, [
    [.025, .03, -.40, .49], [.206, .11, -.265, .458], [.255, .172, -.108, .483], [.239, .168, .285, .533],
    [.177, .152, .52, .688], [.097, .086, .68, .801], [.024, .028, .71, .845]
  ], bodySize, 12);
  const skull = joint(body, 'Dragon skull and upper neck', 0, .876, .58 * length);
  rig.head = skull;
  scaledLoft(kit, skull, 'Eyebrow, jaw hinge and broad reptile snout', shell, dragonSkull, [breadth, 1, 1], 16);
  const jaw = joint(skull, 'Flexible lower jaw', 0, -.066, .063);
  rig.jaw = jaw;
  scaledLoft(kit, jaw, 'Tapered mandible and chin', belly,
    [[.009, .013, -.146], [.201, .091, -.040, -.017], [.172, .076, .118, -.049], [.166, .056, .313, -.042],
      [.092, .043, .455, -.033], [.008, .013, .496, -.025]], [breadth, 1, 1], 12);
  rig.tailJoints = [];
  for (const side of sides) {
    const hornBend = .06 + ((seed >>> 12) % 6) * .029;
    dragonHorn(kit, skull, light, side, breadth, hornBend, lineage.horns * (.92 + (seed % 5) * .045), lineage.spread);
    eye(kit, rig, skull, { x: side * .194 * breadth, y: .109, z: .193,
      radius: .069, yaw: side * .58, iris: palette.accent.color || palette.accent });
    const scute = joint(skull, 'Sculpted cheek guard', side * .213 * breadth, -.026, .057);
    loft(kit, scute, 'Angled cheek scales', mantle, [[.009, .013, -.22], [.082, .105, -.13, .02],
      [.092, .08, -.04], [.059, .058, .11, -.021], [.009, .014, .21, -.027]], 10);
    scute.rotation.y = -side * .30;
    loft(kit, skull, 'Set nostril', dark, [[.006, .005, .46, .007], [.024, .016, .494, .012], [.010, .008, .529, .005]],
      8).position.x = side * .103 * breadth;
    beam(kit, skull, 'Visible fang', light, [side * .15 * breadth, -.051, .328],
      [side * .154 * breadth, -.124, .379], .020);
    for (let i = 0; i < 2; i++) {
      const tuft = joint(skull, 'Cheek fin root', side * (.247 - i * .022), -.006 - i * .09, -.135 - i * .043);
      leaf(kit, tuft, 'Swept cheek flange', mantle, outline([[0, .055, .045], [.131, .097, -.134],
        [.205, .061, -.297], [.11, -.036, -.29], [.034, -.044, -.06]], side), .035);
      tuft.rotation.z = .042 * i * side;
    }
  }
  const neckProfile = petal ? [[.50, .025], [.27, .09], [-.02, .15], [-.33, .065]] : [[.42, .085], [.15, .12], [-.16, .12], [-.44, .075]];
  for (const [z, rise] of neckProfile) {
    const lengthwise = z * length;
    leaf(kit, body, 'Swept dorsal crest', petal ? light : mantle, [
      [-.048, .925, lengthwise + .117], [-.025, 1.01, lengthwise + .075],
      [0, 1.05 + rise * lineage.crest, lengthwise - .14], [.056, .945, lengthwise - .112]
    ], .025);
  }
  rig.feet = [];
  for (const side of sides) {
    rig.feet.push(dragonLeg(kit, body, shell, dark, belly, side, true, .267 * breadth, .561, .364 * length));
    rig.feet.push(dragonLeg(kit, body, shell, dark, belly, side, false, .235 * breadth, .618, -.451 * length));
  }
  let parent = body;
  const segments = petal ? 3 : 4;
  for (let i = 0; i < segments; i++) {
    const node = joint(parent, i ? 'Nested tail joint' : 'Dragon tail root', 0, i ? .011 : .619, i ? -.236 * length : -.705 * length);
    const width = .185 - i * .033;
    const tailPart = loft(kit, node, 'Flexible tapered tail', shell, [
      [.025, .028, -.309, .034], [width * .45, width * .48, -.239, .012], [width * .84, width * .78, -.138, -.002],
      [width, width * .94, -.017, .006], [width * .78, width * .77, .102, .002], [.012, .013, .118, .002]
    ], 12);
    tailPart.scale.z = length;
    if (i === segments - 1) leaf(kit, node, 'Habitat-shaped tail vane', light, tailEnds[lineage.tail], .052);
    rig.tailJoints.push({ node, offset: .42 * i, rest: -(i === 0 ? tailAngle : .060) });
    parent = node;
  }
  rig.flightWings = dragonWings(kit, rig, { shell, light, dark, mantle },
    lineage.area * (.93 + ((seed >>> 5) % 6) * .047), lineage.sweep, petal);
  rig.y = .69;
  rig.z = -.03;
  return rig;
}

export const flightRemasterModels = Object.freeze({
  bird: makeBird, owl: makeBird, magpie: makeBird, hummingbird: makeBird, 'canopy-toucan': makeBird, 'ice-tern': makeBird,
  moth: makeMoth, 'iris-moth': makeMoth, dragon: makeDragon, 'petal-drake': makeDragon
});

export function animateRemasterFlight(rig, time, phase = 0, {
  activity = 0, working = false, strikeAge = Infinity, celebration = 0, greeting = 0,
  turn = 0, travel, pace, scale = 1, ground, state, reducedMotion = false, dt
} = {}) {
  const bodyMotion = companionBodyMotion(rig, activity, turn, dt, reducedMotion);
  const move = bodyMotion.activity;
  const cheer = reducedMotion ? 0 : clamp(celebration, 0, 1);
  const greet = reducedMotion ? 0 : clamp(greeting, 0, 1);
  const ease = clamp(dt ?? 1 / 60, 0, .1);
  const heavy = rig.heavy ? .77 : 1;
  const dragon = rig.kind === 'dragon';
  const moth = rig.kind === 'moth';
  const attack = rig.attack;
  const rest = state === 'rest' || state === 'resting';
  const breathing = reducedMotion ? 0 : Math.sin(time * 2.16 + phase);
  const strike = reducedMotion ? 0 : strikeMotion(strikeAge, attack.duration + (rig.heavy ? .10 : 0));
  const turnRate = bodyMotion.turn;
  const lean = turnRate * .075;
  const step = gaitFrame(rig, { time, activity: move, travel, pace, turn: turnRate, dt, state, scale, reducedMotion });
  const motion = Math.max(smoothstep(move, .02, .47), Math.abs(turnRate) * .075);
  const rate = (rig.profile.rate + move * 2.6) * heavy;
  const clock = rig.wingClock = reducedMotion ? phase : ((dt === undefined || rig.wingClock === undefined
    ? time * rate + phase : rig.wingClock + rate * ease) % tau);
  const cycle = reducedMotion ? 0 : Math.sin(clock);
  const speed = pace ?? move * 5;
  let target = rest && !moth ? 0 : 1;
  if (dragon) target = working || rest || reducedMotion ? 0 : Math.max(smoothstep(speed, 3.7, 5.3), cheer * .56, strike * .13);
  const previousFlight = rig.airAmount ?? Number(!dragon);
  const airborne = rig.airAmount = reducedMotion ? target : damp(previousFlight, target, target > previousFlight ? 5.8 : 7.2, ease);
  const glide = moth ? 0 : smoothstep(speed, 2.4, 4.7) * airborne;
  const dive = !dragon && !moth ? strike * airborne : 0;
  const grounded = dragon ? (rest ? -.052 : -.057 * motion) : 0;
  const height = dragon ? .35 + cycle * .027 : (rig.profile.lift * (.66 + .34 * move) + cycle * .048 * (1 - glide * .5));
  rig.body.position.y = lerp(grounded, height, airborne) + strike * (dragon ? .018 : moth ? .18 : .045) - dive * .108 + cheer * .084;
  rig.body.scale.y = 1 + breathing * .009;
  rig.body.rotation.x = lerp(0, .13 * move + .045 * breathing, airborne) +
    (dive ? dive * .30 : -strike * Math.abs(attack.pitch)) - cheer * .088;
  rig.body.rotation.z = lean * (.72 + airborne * .28) + cycle * .019 * airborne + strike * attack.lean * .68;
  rig.head.rotation.y = reducedMotion ? 0 : -lean * .55 + Math.sin(time * 1.46 + phase) * (1 - move) * .105;
  rig.head.rotation.x = reducedMotion ? 0 : dragon ? -.27 * strike + .042 * breathing - .10 * greet - .07 * cheer :
    -rig.body.rotation.x * .66 + .045 * breathing - .14 * greet - .074 * cheer;
  if (rig.jaw) rig.jaw.rotation.x = strike * (dragon ? .40 : .14) + .09 * greet;
  if (rig.tail) {
    rig.tail.rotation.x = reducedMotion ? 0 : .047 * breathing - .17 * strike + .10 * move;
    rig.tail.rotation.z = reducedMotion ? 0 : -.82 * lean + .038 * cycle;
  }
  for (const { shoulder, wrist, side } of rig.flightWings) {
    const drive = (moth ? .60 : dragon ? .37 : .42) * heavy * (1 - glide * .69);
    const beat = cycle * drive * (.17 + airborne * .83);
    const rise = dragon ? lerp(.29, .18, airborne) : moth ? .23 : .089 + (1 - airborne) * .13;
    const folded = dragon ? lerp(.57, .16, airborne) : moth ? .075 : .11 * (1 - move) + (1 - airborne) * .38;
    shoulder.rotation.z = side * (rise + beat + strike * .21 + cheer * .21);
    shoulder.rotation.y = side * (folded - .31 * (dragon ? strike : move) + .22 * dive) + lean * .38;
    wrist.rotation.z = side * (-.14 - beat * .54 - strike * .16);
    wrist.rotation.y = side * (dragon ? .24 : .13 + beat * .25);
    wrist.rotation.x = reducedMotion ? 0 : cycle * .11 + strike * .19;
  }
  const pawPose = { rig, activity: motion, strike: 0, rest, ground, bodyPitch: rig.body.rotation.x, bodyLift: grounded, blend: airborne };
  for (const leg of rig.feet || []) {
    if (!dragon) {
      leg.hip.rotation.x = reducedMotion ? .31 : lerp(.035, .39 + .28 * move + .087 * breathing, airborne) - strike * .63;
      leg.ankle.rotation.x = reducedMotion ? -.25 : lerp(-.01, -.22 - .28 * move, airborne) + strike * .37;
      continue;
    }
    if (reducedMotion) {
      leg.hip.rotation.x = 0;
      leg.knee.rotation.x = 0;
      leg.paw.rotation.x = 0;
    } else {
      posePaw(leg, step, pawPose);
    }
  }
  for (const { node, offset, rest } of rig.tailJoints || []) {
    node.rotation.x = reducedMotion ? rest : rest + .041 * breathing + strike * .11;
    node.rotation.y = reducedMotion ? 0 : Math.sin(time * 3.2 + phase - offset) * (.09 + .13 * move + .12 * greet) + lean * .45;
  }
  for (const { stem, side } of rig.antennae || []) {
    stem.rotation.z = side * (.09 * breathing + .16 * greet - .14 * strike);
    stem.rotation.x = reducedMotion ? 0 : .075 * cycle + .20 * strike;
  }
}
