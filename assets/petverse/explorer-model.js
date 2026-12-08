import * as THREE from './vendor/three/three.module.min.js';
import { buildWardrobeGeometry, updateWardrobeGeometry } from './explorer-wardrobe.js?v=20261207-4';

const sides = [-1, 1];
const turn = Math.PI * 2;
const down = new THREE.Vector3(0, -1, 0);
const localUp = new THREE.Vector3(0, 1, 0);
const ahead = new THREE.Vector3(0, 0, 1);
const highArm = .325;
const lowArm = .301;
const thigh = .356;
const shin = .345;
const ankleHeight = .078;
const clamp = THREE.MathUtils.clamp;
const damp = THREE.MathUtils.damp;

// Rings carry their own front/back contours so a boot can have a raised toe and a
// jacket can narrow at the waist and shoulder without stretching a primitive.
function contour(rings, sides = 18, shape) {
  const positions = [], uv = [], indices = [];
  for (const [row, [y, width, front, back, offset = 0]] of rings.entries()) {
    for (let col = 0; col <= sides; col++) {
      const angle = col / sides * turn;
      const cosine = Math.cos(angle);
      const x = Math.sin(angle) * width;
      const depth = offset + cosine * (cosine > 0 ? front : back);
      positions.push(x, y, shape && cosine > 0 ? shape(x, y, depth) : depth);
      uv.push(col / sides, row / (rings.length - 1));
      if (row === rings.length - 1 || col === sides) continue;
      const point = row * (sides + 1) + col;
      indices.push(point, point + 1, point + sides + 1, point + 1, point + sides + 2, point + sides + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const normals = geometry.attributes.normal;
  const normal = new THREE.Vector3();
  for (let row = 0; row < rings.length; row++) {
    const first = row * (sides + 1);
    const last = first + sides;
    normal.set(normals.getX(first) + normals.getX(last), normals.getY(first) + normals.getY(last),
      normals.getZ(first) + normals.getZ(last)).normalize();
    normals.setXYZ(first, normal.x, normal.y, normal.z);
    normals.setXYZ(last, normal.x, normal.y, normal.z);
  }
  return geometry;
}

function sculpt(kit, parent, name, rings, material, columns, shape) {
  const id = `explorer-${name}`;
  kit.geometries[id] ||= contour(rings, columns, shape);
  const part = kit.mesh(parent, id, material, 0, 0, 0, 1, 1, 1);
  part.name = id;
  part.castShadow = true;
  return part;
}

function ribbon(kit, parent, name, material, points, thickness, segments = 10, taper = 1) {
  const id = `explorer-${name}`;
  if (!kit.geometries[id]) {
    const path = new THREE.CatmullRomCurve3(points.map(point => new THREE.Vector3(...point)));
    const tube = new THREE.TubeGeometry(path, segments, thickness, 5);
    if (taper < 1) {
      const { position, uv } = tube.attributes;
      const center = new THREE.Vector3();
      const point = new THREE.Vector3();
      for (let i = 0; i < position.count; i++) {
        const amount = uv.getX(i);
        const body = Math.sin(Math.PI * amount) ** .46;
        path.getPointAt(amount, center);
        point.fromBufferAttribute(position, i).lerp(center, (1 - taper) * (1 - body));
        position.setXYZ(i, point.x, point.y, point.z);
      }
      tube.computeVertexNormals();
    }
    kit.geometries[id] = tube;
  }
  return kit.mesh(parent, id, material, 0, 0, 0, 1, 1, 1);
}

function pivot(parent, x, y, z) {
  const group = new THREE.Group();
  group.position.set(x, y, z);
  parent.add(group);
  return group;
}

function threadNormal(kit) {
  const key = 'explorer-fabric-normal';
  if (kit.textures.has(key)) return kit.textures.get(key);
  const size = 32;
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const index = (y * size + x) * 4;
    const diagonal = Math.sin((x + y) * Math.PI / 4) * 11;
    data.set([128 + Math.round(Math.sin(x * Math.PI / 2) * 20 + diagonal),
      128 + Math.round(Math.sin(y * Math.PI / 2) * 16 + diagonal), 251, 255], index);
  }
  const texture = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.repeat.set(2, 2);
  texture.needsUpdate = true;
  kit.textures.set(key, texture);
  return texture;
}

function cloth(kit, color) {
  const key = `explorer-cloth:${color}`;
  if (!kit.materials.has(key)) kit.materials.set(key, new THREE.MeshStandardMaterial({
    color, roughness: .91, normalMap: threadNormal(kit), normalScale: new THREE.Vector2(.23, .23)
  }));
  return kit.materials.get(key);
}

function softSurface(kit, color, roughness) {
  const key = `explorer-finish:${color}:${roughness}`;
  if (!kit.materials.has(key)) kit.materials.set(key, new THREE.MeshStandardMaterial({ color, roughness }));
  return kit.materials.get(key);
}

function pelvisAndPack(kit, body, palette) {
  const { mesh } = kit;
  const { coat, seam, leather, darkLeather, copper, fabric, scarf, accent } = palette;
  const shell = pivot(body, 0, 0, 0);
  sculpt(kit, shell, 'field-coat', [
    [-.12, .002, .002, .002], [-.095, .242, .165, .146], [.02, .245, .162, .148],
    [.15, .222, .150, .152], [.27, .231, .177, .145], [.41, .277, .193, .169],
    [.54, .296, .179, .165], [.618, .253, .142, .138], [.664, .132, .101, .105], [.68, .002, .002, .002]
  ], coat);
  const belt = pivot(body, 0, 0, 0);
  sculpt(kit, belt, 'field-belt', [
    [.077, .222, .159, .153], [.090, .243, .165, .166], [.145, .243, .166, .168], [.153, .224, .159, .154]
  ], darkLeather);
  mesh(belt, 'box', copper, 0, .12, .171, .093, .056, .019, [0, 0, .04]);
  mesh(belt, 'box', darkLeather, 0, .12, .182, .058, .028, .014, [0, 0, .04]);
  ribbon(kit, shell, 'coat-zip', seam, [[-.016, .157, .170], [-.016, .31, .189],
    [-.016, .448, .202], [-.016, .610, .162]], .0055);
  mesh(shell, 'box', copper, -.015, .505, .188, .013, .037, .009, [0, 0, -.08]);
  const straps = pivot(body, 0, 0, 0);
  for (const side of sides) {
    ribbon(kit, shell, `coat-pocket-welt-${side}`, seam, [[side * .169, .246, .135],
      [side * .151, .275, .160], [side * .129, .297, .170], [side * .101, .308, .179]], .008);
    ribbon(kit, shell, `coat-front-dart-${side}`, seam, [[side * .185, .169, .093],
      [side * .187, .258, .114], [side * .199, .370, .132], [side * .221, .497, .128]], .0032);
    const strap = ribbon(kit, straps, `shoulder-strap-${side}`, leather,
      [[side * .164, .286, .166], [side * .217, .566, .151], [side * .194, .604, -.07], [side * .171, .362, -.236]], .032);
    strap.castShadow = true;
    mesh(straps, 'box', copper, side * .196, .48, .198, .067, .055, .024, [0, side * .19, -side * .10]);
    mesh(straps, 'box', darkLeather, side * .197, .486, .213, .039, .021, .013);
  }
  const pack = pivot(body, 0, .092, -.193);
  sculpt(kit, pack, 'rucksack', [
    [.035, .003, .003, .003], [.057, .142, .056, .092], [.11, .211, .112, .134],
    [.37, .214, .129, .220], [.475, .188, .110, .191], [.521, .121, .066, .119], [.54, .002, .002, .002]
  ], fabric);
  sculpt(kit, pack, 'rucksack-pocket', [
    [.071, .002, .002, .002, -.134], [.091, .117, .045, .05, -.15], [.126, .152, .06, .05, -.181],
    [.248, .150, .078, .08, -.191], [.292, .122, .055, .056, -.174], [.306, .001, .001, .001, -.17]
  ], darkLeather);
  ribbon(kit, pack, 'rucksack-pocket-seam', copper,
    [[-.132, .24, -.218], [-.065, .267, -.262], [0, .271, -.275], [.065, .267, -.262], [.132, .24, -.218]], .0055, 12);
  const patch = pivot(pack, -.044, .191, -.270);
  patch.rotation.set(.04, -.17, -.05);
  mesh(patch, 'box', leather, 0, 0, 0, .115, .067, .014);
  ribbon(kit, patch, 'pack-mountain-stitch', copper, [[-.042, -.017, -.007], [-.022, .019, -.008],
    [-.011, -.002, -.009], [.010, .016, -.009], [.042, -.018, -.007]], .0036, 9);
  mesh(pack, 'beam', scarf, 0, .527, -.135, .079, .491, .086, [0, 0, Math.PI / 2]);
  for (const side of sides) mesh(pack, 'beam', darkLeather, side * .167, .527, -.135,
    .082, .037, .089, [0, 0, Math.PI / 2]);
  const tag = pivot(pack, .224, .385, -.19);
  mesh(tag, 'gem', accent, 0, -.082, 0, .046, .076, .036, [.1, -.42, .12]);
  mesh(tag, 'ring', copper, 0, 0, 0, .041, .041, .041);
  const scarfCollar = pivot(body, 0, 0, 0);
  sculpt(kit, scarfCollar, 'scarf-collar', [
    [.602, .145, .115, .143], [.633, .176, .119, .153], [.683, .162, .111, .144], [.722, .125, .096, .110]
  ], scarf);
  const scarfTail = pivot(body, -.105, .645, -.14);
  mesh(scarfTail, 'box', scarf, -.047, -.072, -.075, .127, .223, .037, [.24, .57, -.28]);
  mesh(scarfTail, 'box', accent, -.064, -.162, -.104, .116, .023, .032, [.24, .57, -.28]);
  return { shell, belt, straps, scarfCollar, pack, scarfTail, tag };
}

function faceProfile(x, y, z) {
  const cheek = .012 * Math.exp(-(((Math.abs(x) - .112) / .052) ** 2 + ((y - .222) / .048) ** 2));
  const bridge = .022 * Math.exp(-((x / .030) ** 2 + ((y - .237) / .051) ** 2));
  const tip = .030 * Math.exp(-((x / .038) ** 2 + ((y - .204) / .021) ** 2));
  return z + cheek + bridge + tip;
}

function eyeLens(kit) {
  const key = 'explorer-almond-eye';
  if (kit.geometries[key]) return key;
  const positions = [], indices = [];
  const segments = 20;
  for (let row = 0; row <= 3; row++) {
    const radius = Math.max(.002, row / 3);
    for (let n = 0; n <= segments; n++) {
      const angle = n / segments * turn;
      const base = Math.cos(angle);
      const lid = Math.sin(angle);
      positions.push(radius * base * .043, radius * lid * (.018 + Math.max(0, lid) * .005) * (1 - Math.abs(base) * .22),
        .010 * (1 - radius ** 2));
      if (row === 3 || n === segments) continue;
      const i = row * (segments + 1) + n;
      indices.push(i, i + segments + 1, i + 1, i + 1, i + segments + 1, i + segments + 2);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  kit.geometries[key] = geo;
  return key;
}

function makeHead(kit, body, palette, remote) {
  const { mesh } = kit;
  const { skin, shadowSkin, hair, hairLight, copper, leather, darkLeather, lens } = palette;
  const head = pivot(body, 0, .682, .021);
  head.name = 'explorer-head';
  head.scale.set(.88, .91, .92);
  sculpt(kit, head, 'neck', [[-.025, .086, .071, .075], [.029, .081, .069, .075],
    [.091, .077, .071, .080], [.127, .072, .064, .072]], skin);
  sculpt(kit, head, 'face', [
    [.063, .002, .003, .002, .055], [.091, .087, .092, .071, .054], [.136, .153, .185, .130, .026],
    [.157, .167, .207, .144, .012], [.177, .177, .216, .151, .006],
    [.196, .185, .218, .159], [.213, .191, .217, .171], [.230, .195, .209, .179],
    [.251, .197, .201, .185], [.279, .196, .192, .188], [.311, .194, .184, .185],
    [.397, .177, .156, .165, -.016],
    [.464, .116, .109, .126, -.035], [.491, .002, .002, .002, -.038]
  ], skin, 40, faceProfile);
  for (const side of sides) mesh(head, 'bead', shadowSkin, side * .026, .188, .236,
    .0075, .0037, .0026, [-.48, side * .48, side * -.20]);
  const smile = pivot(head, 0, 0, 0);
  ribbon(kit, smile, 'smile', palette.line, [[-.050, .159, .209], [-.025, .151, .221],
    [.018, .151, .222], [.052, .164, .211]], .0043, 9);
  const swept = pivot(head, 0, 0, 0);
  sculpt(kit, swept, 'hair-cap', [
    [.231, .111, .051, .128, -.109], [.298, .198, .134, .177, -.047], [.386, .202, .175, .207, -.031],
    [.463, .169, .149, .155, -.034], [.507, .100, .078, .100, -.047], [.524, .002, .002, .002, -.055]
  ], hair, 24);
  const locks = [
    [[-.144, .320, .108], [-.141, .412, .150], [-.047, .446, .159], [.115, .421, .114]],
    [[-.131, .360, .151], [-.075, .443, .187], [.050, .468, .158], [.166, .408, .076]],
    [[-.080, .433, .158], [.021, .494, .137], [.151, .465, .080], [.194, .382, .055]],
    [[-.194, .310, -.08], [-.091, .475, -.066], [.087, .485, -.079], [.177, .340, -.075]]
  ];
  locks.forEach((lock, index) => ribbon(kit, swept, `hair-lock-${index}`, index % 2 ? hairLight : hair,
    lock, index === 1 ? .039 : .033, 15, .12));
  const brow = kit.paint('#503448', 0, 0, 'soft');
  const sclera = kit.paint('#e8e0d7', 0, 0, 'soft');
  const iris = palette.iris ?? kit.paint(remote ? '#926340' : '#33727b', 0, .015, 'soft');
  const pupil = kit.paint('#272931', 0, 0, 'soft');
  const glint = kit.paint('#f5eee3', .025, 0, 'soft');
  const lensMesh = eyeLens(kit);
  const eyebrows = [];
  const eyes = sides.map(side => {
    mesh(head, 'soft', skin, side * .182, .219, -.004, .045, .067, .043, [0, 0, -side * .15]);
    mesh(head, 'bead', shadowSkin, side * .208, .223, .021, .014, .040, .010, [0, 0, -side * .17]);
    mesh(head, 'bead', skin, side * .202, .205, .025, .012, .021, .009, [0, 0, side * .19]);
    mesh(head, 'bead', copper, side * .207, .170, .028, .010, .011, .008);
    mesh(swept, 'soft', hair, side * .169, .326, .084, .040, .078, .044, [-.15, 0, side * .16]);
    const eyebrow = pivot(head, side * .093, .291, .181);
    eyebrow.rotation.set(0, side * .40, -side * .08);
    ribbon(kit, eyebrow, `brow-${side}`, palette.brow ?? brow, [[-side * .041, -.004, 0],
      [-side * .015, .004, .007], [side * .013, .004, .005], [side * .039, -.005, -.004]], .0068, 10);
    eyebrows.push(eyebrow);
    const eye = pivot(head, side * .089, .248, .185);
    eye.rotation.set(-.02, side * .40, side * .041);
    mesh(eye, lensMesh, shadowSkin, 0, -.001, -.001, 1.18, 1.20, 1);
    mesh(eye, lensMesh, palette.brow ?? brow, 0, 0, .003, 1.045, 1.02, 1);
    mesh(eye, lensMesh, sclera, 0, -.001, .005, .88, .81, 1);
    mesh(eye, 'bead', iris, 0, .001, .015, .016, .015, .0055);
    mesh(eye, 'bead', pupil, 0, .001, .020, .0075, .009, .0035);
    mesh(eye, 'bead', glint, -.004, .008, .022, .0032, .0036, .0018);
    return eye;
  });
  const gogglesKit = pivot(head, 0, 0, 0);
  ribbon(kit, gogglesKit, 'goggles-strap', darkLeather, [[-.187, .360, .050], [-.179, .410, -.092],
    [0, .427, -.204], [.179, .410, -.092], [.187, .360, .050]], .021, 15);
  const goggles = pivot(gogglesKit, 0, .422, .161);
  goggles.rotation.x = -.39;
  for (const side of sides) {
    mesh(goggles, 'ring', copper, side * .081, .002, 0, .067, .053, .064);
    mesh(goggles, 'soft', lens, side * .081, .002, .005, .063, .049, .023);
  }
  mesh(goggles, 'box', leather, 0, .002, -.008, .035, .023, .034);
  return { head, eyes, eyebrows, smile, swept, gogglesKit };
}

function limb(parent, x, y, z, upperLength, lowerLength) {
  const first = pivot(parent, x, y, z);
  const second = pivot(first, 0, -upperLength, 0);
  const end = pivot(second, 0, -lowerLength, 0);
  return { first, second, end, upperLength, lowerLength, axis: new THREE.Vector3(), bend: new THREE.Vector3(),
    joint: new THREE.Vector3(), lower: new THREE.Vector3(), inverse: new THREE.Quaternion() };
}

function settleLimb(leg, target, preferredBend) {
  const { first, second, end, upperLength, lowerLength, axis, bend, joint, lower, inverse } = leg;
  axis.copy(target).sub(first.position);
  const distance = clamp(axis.length(), .05, upperLength + lowerLength - .002);
  axis.normalize();
  bend.copy(preferredBend).addScaledVector(axis, -preferredBend.dot(axis)).normalize();
  const center = (upperLength ** 2 + distance ** 2 - lowerLength ** 2) / (2 * distance);
  const height = Math.sqrt(Math.max(0, upperLength ** 2 - center ** 2));
  joint.copy(axis).multiplyScalar(center).addScaledVector(bend, height);
  first.quaternion.setFromUnitVectors(down, bend.copy(joint).normalize());
  lower.copy(axis).multiplyScalar(distance).sub(joint).applyQuaternion(inverse.copy(first.quaternion).invert()).normalize();
  second.quaternion.setFromUnitVectors(down, lower);
  end.quaternion.copy(first.quaternion).multiply(second.quaternion).invert();
}

function makeArms(kit, traveler, body, palette) {
  const { mesh } = kit;
  const { coat, seam, copper, leather, darkLeather, accent } = palette;
  return sides.map(side => {
    const arm = limb(body, side * .289, .55, .016, highArm, lowArm);
    arm.first.name = 'explorer-shoulder';
    arm.second.name = 'explorer-elbow';
    const upper = pivot(arm.first, 0, 0, 0);
    const fore = pivot(arm.second, 0, 0, 0);
    const glove = pivot(arm.end, 0, 0, 0);
    sculpt(kit, upper, 'upper-sleeve', [
      [-.346, .034, .045, .044], [-.312, .062, .064, .064], [-.181, .077, .087, .079],
      [-.076, .087, .090, .089], [.013, .088, .080, .083], [.056, .002, .002, .002]
    ], coat);
    ribbon(kit, upper, `sleeve-cap-seam-${side}`, seam, [[side * .008, -.068, .090],
      [side * .051, -.052, .077], [side * .087, -.061, .030],
      [side * .081, -.095, -.048], [side * .043, -.129, -.073]], .0039);
    mesh(upper, 'box', seam, side * .073, -.172, .039, .018, .056, .039, [0, side * .52, side * .14]);
    mesh(upper, 'box', accent, side * .081, -.163, .044, .013, .042, .012, [0, side * .52, side * .14]);
    sculpt(kit, fore, 'forearm', [
      [-.287, .046, .048, .043], [-.265, .058, .063, .052], [-.145, .065, .065, .063],
      [-.042, .070, .065, .068], [.030, .045, .048, .046]
    ], coat);
    sculpt(kit, fore, 'sleeve-cuff', [[-.282, .048, .051, .047], [-.269, .052, .056, .051],
      [-.230, .058, .064, .060], [-.218, .054, .060, .057]], seam);
    mesh(fore, 'bead', copper, side * .035, -.250, .050, .010, .011, .006);
    sculpt(kit, glove, 'glove', [
      [-.084, .002, .002, .002, .012], [-.073, .036, .033, .028, .013], [-.036, .048, .045, .038, .008],
      [.017, .042, .032, .035], [.031, .018, .017, .016]
    ], darkLeather);
    mesh(glove, 'bead', leather, -side * .034, -.039, .027, .021, .037, .019, [.16, 0, -side * .31]);
    for (let finger = -1; finger <= 1; finger++) mesh(glove, 'box', leather, finger * .017, -.047,
      .047 - Math.abs(finger) * .004, .0039, .024, .0025, [0, finger * .14, finger * -.08]);
    const sleeve = pivot(traveler, side * .39, .99, .035);
    sleeve.scale.set(.1, .34, .1);
    const hand = pivot(traveler, side * .380, .762, .073);
    return { ...arm, side, sleeve, hand, upper, fore, glove, destination: new THREE.Vector3(), softGrip: new THREE.Vector3(),
      elbowBend: new THREE.Vector3(side * .94, -.23, -.25) };
  });
}

function makeLegs(kit, traveler, palette) {
  const { mesh } = kit;
  const { trousers, copper, leather, darkLeather } = palette;
  return sides.map(side => {
    const leg = limb(traveler, side * .145, .757, 0, thigh, shin);
    leg.first.name = 'explorer-hip';
    leg.second.name = 'explorer-knee';
    const thighCloth = pivot(leg.first, 0, 0, 0);
    const shinCloth = pivot(leg.second, 0, 0, 0);
    const bootShaft = pivot(leg.second, 0, 0, 0);
    const bootToe = pivot(leg.end, 0, 0, 0);
    sculpt(kit, thighCloth, 'trouser-thigh', [
      [-.376, .036, .043, .047], [-.322, .080, .084, .080], [-.251, .095, .110, .090],
      [-.118, .113, .115, .115, -.012], [.025, .123, .119, .132, -.012], [.059, .034, .038, .041]
    ], trousers);
    ribbon(kit, thighCloth, `trouser-seam-${side}`, trousers, [[side * .113, -.007, .057],
      [side * .113, -.131, .041], [side * .091, -.244, .034], [side * .072, -.320, .028]], .0052);
    sculpt(kit, shinCloth, 'trouser-shin', [
      [-.341, .044, .050, .047], [-.254, .064, .067, .061], [-.157, .081, .069, .081],
      [-.055, .075, .074, .075], [.037, .064, .075, .071]
    ], trousers);
    ribbon(kit, shinCloth, `trouser-knee-fold-${side}`, trousers, [[-.049, -.045, .054], [-.019, -.065, .071],
      [.025, -.064, .076], [.054, -.045, .055]], .0049, 8);
    sculpt(kit, bootShaft, 'boot-shaft', [
      [-.34, .058, .063, .061], [-.29, .062, .071, .064], [-.20, .070, .076, .070], [-.178, .077, .083, .076]
    ], leather);
    const sole = sculpt(kit, bootToe, 'boot-sole', [
      [-.073, .098, .168, .076, .038], [-.060, .107, .187, .080, .037], [-.036, .102, .181, .073, .042]
    ], darkLeather);
    sole.name = 'explorer-boot-sole';
    sculpt(kit, bootToe, 'boot-toe', [
      [-.037, .102, .178, .073, .037], [.008, .101, .180, .072, .036], [.035, .093, .151, .071, .030],
      [.072, .073, .075, .067, .016], [.112, .047, .045, .045, .008], [.116, .002, .002, .002]
    ], leather);
    for (let eyelet = 0; eyelet < 4; eyelet++) {
      const y = .027 + eyelet * .013;
      const z = .150 - eyelet * .024;
      mesh(bootToe, 'box', copper, 0, y, z, .066 - eyelet * .005, .0048, .007, [-.15, eyelet % 2 ? .25 : -.25, .05]);
    }
    ribbon(kit, bootToe, 'boot-toecap-seam', darkLeather, [[-.074, .014, .155], [-.047, .019, .190],
      [0, .017, .206], [.048, .018, .190], [.074, .017, .155]], .0048);
    return { ...leg, side, thighCloth, shinCloth, bootShaft, bootToe, destination: new THREE.Vector3(), projected: new THREE.Vector3(),
      foothold: new THREE.Vector3(), planted: false, contactHeading: 0 };
  });
}

// Bake stationary trim together per bone and finish. The skeleton can then
// move its socket, seams, and clothing as one without a draw for each detail.
function batchExplorer(traveler, kit, remote, mutable = false) {
  const vertices = new THREE.Vector3();
  const normals = new THREE.Vector3();
  const normalMatrix = new THREE.Matrix3();
  const joints = [];
  traveler.traverse(part => { if (part.isGroup) joints.push(part); });
  for (const [index, joint] of joints.entries()) {
    const surfaces = new Map();
    for (const part of joint.children) if (part.isMesh) {
      const material = part.material;
      const emission = material.emissiveIntensity ? material.emissive.getHex() : 0;
      const finish = [material.roughness, material.metalness, material.flatShading, material.envMap?.uuid,
        material.normalMap?.uuid, emission, emission ? material.emissiveIntensity : 0, part.castShadow].join(':');
      const key = mutable ? `${material.uuid}:${part.castShadow}` : finish;
      if (!surfaces.has(key)) surfaces.set(key, []);
      surfaces.get(key).push(part);
    }
    for (const [section, parts] of [...surfaces.values()].entries()) {
      if (parts.length < 2) continue;
      const first = parts[0];
      const source = first.material;
      const id = `explorer-baked:${mutable ? 'wardrobe' : Number(remote)}:${index}:${section}`;
      if (!kit.geometries[id]) {
        const positions = [], vertexNormals = [], colors = [], textureCoordinates = [], indices = [];
        for (const part of parts) {
          part.updateMatrix();
          normalMatrix.getNormalMatrix(part.matrix);
          const { position, normal, uv } = part.geometry.attributes;
          const { r, g, b } = part.material.color;
          const start = positions.length / 3;
          for (let vertex = 0; vertex < position.count; vertex++) {
            vertices.fromBufferAttribute(position, vertex).applyMatrix4(part.matrix);
            normals.fromBufferAttribute(normal, vertex).applyNormalMatrix(normalMatrix);
            positions.push(vertices.x, vertices.y, vertices.z);
            vertexNormals.push(normals.x, normals.y, normals.z);
            colors.push(r, g, b);
            textureCoordinates.push(uv?.getX(vertex) || 0, uv?.getY(vertex) || 0);
          }
          const faces = part.geometry.index;
          for (let vertex = 0; vertex < (faces?.count || position.count); vertex++) {
            indices.push(start + (faces ? faces.getX(vertex) : vertex));
          }
        }
        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
        geometry.setAttribute('normal', new THREE.Float32BufferAttribute(vertexNormals, 3));
        if (!mutable) geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
        geometry.setAttribute('uv', new THREE.Float32BufferAttribute(textureCoordinates, 2));
        geometry.setIndex(indices);
        kit.geometries[id] = geometry;
        if (!mutable) {
          const material = source.clone();
          material.color.set('#ffffff');
          material.vertexColors = true;
          kit.materials.set(id, material);
        }
      }
      joint.remove(...parts);
      const batch = new THREE.Mesh(kit.geometries[id], mutable ? source : kit.materials.get(id));
      batch.castShadow = first.castShadow;
      batch.receiveShadow = true;
      joint.add(batch);
    }
  }
}

export function createExplorer(kit, remote = false, appearance) {
  const { paint, steel } = kit;
  let palette = {
    coat: cloth(kit, remote ? '#705875' : '#407777'), seam: cloth(kit, remote ? '#aa8197' : '#6e9c91'),
    trousers: cloth(kit, '#354858'), scarf: cloth(kit, remote ? '#82b0a2' : '#b9674d'),
    fabric: cloth(kit, remote ? '#a88053' : '#baa477'),
    leather: paint('#805543', 0, .04, 'soft'), darkLeather: paint('#513e36', 0, .06, 'soft'),
    copper: steel('#dab27b', true), accent: paint(remote ? '#f4c979' : '#e3b77a', .035, .05, 'soft'),
    skin: softSurface(kit, '#cd9876', .78), shadowSkin: softSurface(kit, '#ad705e', .78),
    hair: softSurface(kit, '#4e3437', .83), hairLight: softSurface(kit, '#694638', .83),
    line: paint('#814a46', 0, 0, 'soft'), lens: steel(remote ? '#4c6277' : '#42655f', true)
  };
  if (!remote && appearance !== undefined) {
    palette.iris = paint('#33727b', 0, .015, 'soft');
    palette.brow = paint('#503448', 0, 0, 'soft');
    palette = Object.fromEntries(Object.entries(palette).map(([name, material]) => {
      const copy = material.clone();
      kit.materials.set(`explorer-wardrobe:${name}:${copy.uuid}`, copy);
      return [name, copy];
    }));
  }
  const traveler = new THREE.Group();
  traveler.name = 'Crystal Wayfinder';
  const body = pivot(traveler, 0, .782, 0);
  const kitBag = pelvisAndPack(kit, body, palette);
  const face = makeHead(kit, body, palette, remote);
  const arms = makeArms(kit, traveler, body, palette);
  const legs = makeLegs(kit, traveler, palette);
  traveler.userData.arms = arms;
  traveler.userData.legs = legs.map(leg => leg.first);
  traveler.userData.explorerRig = {
    body, ...kitBag, ...face, arms, legs, phase: 0, activity: 0, run: 0, grip: 0, clockOffset: remote ? 1.9 : 0,
    travelSide: 0, travelForward: 1, turn: 0, bootTilt: new THREE.Quaternion(), worldToRig: new THREE.Matrix4()
  };
  if (!remote && appearance !== undefined) {
    traveler.userData.wardrobe = buildWardrobeGeometry(kit, traveler.userData.explorerRig, palette, { sculpt, ribbon, pivot });
    setExplorerAppearance(traveler, appearance);
  }
  batchExplorer(traveler, kit, remote, Boolean(traveler.userData.wardrobe));
  animateExplorer(traveler, { reducedMotion: true });
  return traveler;
}

export function setExplorerAppearance(traveler, appearance) {
  if (traveler.userData.wardrobe) updateWardrobeGeometry(traveler.userData.wardrobe, appearance);
}

function trackBoot(leg, traveler, rig, groundAt, planted, lift) {
  const { destination, foothold, projected } = leg;
  projected.copy(destination).applyMatrix4(traveler.matrixWorld);
  // A boot can rotate over a fixed contact while the body moves past it. Step up only within reachable ground.
  if (planted && (!leg.planted || foothold.distanceToSquared(projected) > .40 ** 2)) {
    foothold.set(projected.x, traveler.position.y + ankleHeight, projected.z);
    leg.contactHeading = traveler.rotation.y;
  }
  if (!planted) foothold.copy(projected);
  const floor = clamp(groundAt(foothold.x, foothold.z) - traveler.position.y, -.14, .16) + traveler.position.y;
  if (planted) {
    foothold.y = floor + ankleHeight;
    destination.copy(foothold).applyMatrix4(rig.worldToRig);
  } else {
    const rise = floor - traveler.position.y;
    destination.y = Math.max(destination.y + rise * (1 - lift), rise + ankleHeight);
  }
  leg.planted = planted;
}

export function animateExplorer(traveler, { dt = 0, time = 0, distance = 0, pace = 0, side = 0, forward = 1, turn: yawSpeed = 0,
  sprinting = false, grounded = true, groundAt, airTime = .16, verticalSpeed = 0, landing = 0, crank = false, reducedMotion = false } = {}) {
  const rig = traveler.userData.explorerRig;
  const { body, head, eyes, arms, legs, pack, scarfTail, tag, clockOffset, bootTilt } = rig;
  const animate = !reducedMotion;
  const tempo = clamp(pace, 0, 1);
  rig.activity = animate ? damp(rig.activity, crank || !grounded ? 0 : tempo, 15, dt) : 0;
  rig.run = animate ? damp(rig.run, sprinting ? clamp((pace - .68) * 2.5, 0, 1) : 0, 11, dt) : 0;
  rig.turn = animate && grounded && !crank ? damp(rig.turn, clamp(yawSpeed, -3.0, 3.0), 12, dt) : 0;
  rig.grip = damp(rig.grip, Number(crank), 12, dt);
  if (animate && distance > .00008 && grounded && !crank) {
    rig.travelSide = damp(rig.travelSide, side, 14, dt);
    rig.travelForward = damp(rig.travelForward, forward, 14, dt);
  }
  const { activity, run, travelSide, travelForward } = rig;
  const sideways = Math.abs(travelSide);
  const backwards = Math.max(0, -travelForward);
  const pivoting = clamp((Math.abs(rig.turn) - .5) * .36, 0, 1) * (1 - activity);
  const stance = .58 - run * .085 + sideways * .07 + backwards * .035;
  const stride = (1.15 + run * .25) * (1 - sideways * .19 - backwards * .12);
  if (animate && grounded && !crank) rig.phase = (rig.phase + distance / stride + pivoting * 1.9 * dt) % 1;
  const { phase } = rig;
  const clock = time + clockOffset;
  const ankleSwing = stride * stance * .5 * activity;
  const takeoff = animate && !grounded ? 1 - clamp(airTime / .13, 0, 1) : 0;
  const launch = animate && !grounded ? clamp(verticalSpeed / 10 + .42, .12, .94) : 0;
  const falling = animate && !grounded ? clamp(-verticalSpeed / 6.2, 0, 1) : 0;
  const dip = animate ? Math.sin(clamp(landing / .20, 0, 1) * Math.PI) : 0;
  const twist = Math.cos(phase * turn) * activity;
  const breath = animate ? Math.sin(clock * 2.35) * .006 : 0;
  const standingSway = Math.sin(clock * .91) * .021 * (1 - activity) * Number(animate);
  const bodyDrop = -dip * .093 - Math.abs(twist) * .015 - launch * .039 - activity * (.064 + run * .024);
  body.position.y = .782 + bodyDrop + breath;
  body.position.x = standingSway + twist * .024;
  body.rotation.set(dip * .18 + activity * (run * .17 - backwards * .082) + rig.grip * .095 - launch * .14 + falling * .065,
    -twist * (.12 - sideways * .05) + rig.turn * .035, twist * .055 - travelSide * activity * .10 - rig.turn * .035);
  head.rotation.set(-body.rotation.x * .58 + breath * 2,
    (animate ? Math.sin(clock * .78) * .13 * (1 - activity) : 0) - body.rotation.y * .58 + rig.turn * .078,
    -body.rotation.z * .74);
  pack.rotation.x = activity * run * (.043 + .045 * Math.cos(phase * turn * 2));
  pack.rotation.z = twist * .033 - rig.turn * .013;
  scarfTail.rotation.x = breath * 11 - activity * (.42 + .2 * run);
  scarfTail.rotation.z = twist * .20;
  tag.rotation.x = twist * .19 + body.rotation.x;
  const blinkTime = clock % 4.73;
  const blink = animate && blinkTime < .16 ? .13 + .87 * Math.abs(blinkTime - .08) / .08 : 1;
  for (const eye of eyes) eye.scale.y = blink * (eye.userData.expressionHeight ?? 1);
  if (rig.grip > .001 || groundAt) traveler.updateWorldMatrix(true, false);
  if (groundAt) rig.worldToRig.copy(traveler.matrixWorld).invert();

  for (const [index, leg] of legs.entries()) {
    const cycle = (phase + index * .5) % 1;
    const step = clamp((cycle - stance) / (1 - stance), 0, 1);
    const lift = Math.sin(Math.PI * step);
    const knee = Math.sin(step * step * Math.PI);
    const footTrack = cycle < stance ? 1 - 2 * cycle / stance : -Math.cos(Math.PI * step);
    const stanceWidth = (sideways * .069 + .038 * falling) * activity;
    const turnStep = rig.turn * .038 * leg.side * (1 - activity) * footTrack;
    const inContact = animate && activity + pivoting > .22 && cycle < stance && grounded && !crank && !dip;
    leg.first.position.y = .757 + bodyDrop;
    leg.destination.set(leg.first.position.x + leg.side * stanceWidth + footTrack * travelSide * ankleSwing,
      ankleHeight + lift * (activity * (.133 + run * .065 - backwards * .028) + pivoting * .09) + launch * (index ? .09 : .24)
        + takeoff * (index ? .05 : -.025) - falling * (index ? .016 : -.025),
      footTrack * travelForward * ankleSwing + launch * (index ? -.092 : .16) + turnStep - falling * .11);
    if (grounded && groundAt && animate) trackBoot(leg, traveler, rig, groundAt, inContact, lift);
    else leg.planted = false;
    settleLimb(leg, leg.destination, ahead);
    const contactTurn = leg.contactHeading - traveler.rotation.y;
    const yaw = leg.planted ? clamp(Math.atan2(Math.sin(contactTurn), Math.cos(contactTurn)), -.28, .28) : travelSide * activity * .20;
    leg.end.quaternion.multiply(bootTilt.setFromAxisAngle(localUp, yaw));
    leg.end.rotateX((knee * -.14 + lift * .25) * activity + launch * .34 - falling * .19);
  }

  for (const arm of arms) {
    const counter = twist * arm.side;
    arm.destination.set(arm.side * (.369 + launch * .05 + falling * .10 + sideways * activity * .048) - counter * travelSide * .063,
      -.024 + (1 - Math.abs(counter)) * run * activity * .085 + falling * .075,
      .044 + counter * travelForward * (.148 + run * .085) + launch * .18 + falling * .077);
    if (rig.grip > .001) {
      arm.softGrip.copy(arm.hand.position);
      // The workshop supplies an actor-local target; the shoulder is part of the upper body.
      arm.softGrip.applyMatrix4(traveler.matrixWorld);
      body.worldToLocal(arm.softGrip);
      arm.destination.lerp(arm.softGrip, rig.grip);
    }
    settleLimb(arm, arm.destination, arm.elbowBend);
    arm.end.quaternion.identity();
    arm.end.rotation.x = counter * .16 - rig.grip * .47;
  }
}
