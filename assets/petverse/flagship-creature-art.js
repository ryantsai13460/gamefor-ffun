import * as THREE from './vendor/three/three.module.min.js';
import { petForm } from './pet-forms.js?v=20261207-3';

const sides = [-1, 1];

function capmoss(kit, rig, variant, { part, span }) {
  const { body, ears, heads, tails, palette } = rig;
  const moss = kit.paint(variant === 'titanium' ? '#98b8d7' : '#688f51', .05, .07, 'soft');
  const spores = kit.paint(variant === 'titanium' ? '#e8f5ff' : '#d8e9a5', .38, .09, 'polished');
  const cap = kit.paint(variant === 'titanium' ? '#a4c9e9' : '#ba754f', .04, .11, 'soft');
  for (const { ear, side } of ears) {
    ear.scale.set(1.14, 1.26, 1);
    part(kit, ear, 'Rounded moss-covered ear tip', 'soft', moss, side * .091, .309, -.020,
      .069, .093, .049, [0, 0, -side * .23]);
    for (const [x, y, size] of [[.070, .313, .010], [.093, .349, .012], [.122, .333, .009]]) {
      part(kit, ear, 'Spore dust', 'bead', spores, side * x, y, .025, size, size, .007).userData.bloom = true;
    }
    span(kit, heads[0].head, 'Cream whisker cheek tuft', 'soft', palette.under,
      [side * .151, -.109, .161], [side * .284, -.089, .128], .054, .063);
  }
  tails[0].root.scale.set(1.08, .80, .64);
  part(kit, tails[0].root, 'Cotton tail', 'soft', palette.under, 0, .01, -.102, .128, .104, .136);
  for (const [x, z, size] of [[-.08, -.25, .077], [.08, -.36, .091], [-.031, -.46, .052]]) {
    part(kit, body, 'Velvet moss cape', 'soft', moss, x, .785, z, size * 1.45, .061, size, [0, -.16, .17]);
    part(kit, body, 'Little russet mushroom cap', 'soft', cap, x, .8 + size * 1.03, z,
      size * .63, size * .28, size * .61, [0, .15, x * 2]);
    part(kit, body, 'Ivory mushroom stem', 'soft', palette.under, x, .794 + size * .60, z,
      size * .20, size * .47, size * .20);
  }
}

function wingPaint(kit, name, color) {
  const key = 'lanternfly-wing:' + name;
  if (!kit.materials.has(key)) {
    kit.materials.set(key, new THREE.MeshStandardMaterial({ color, roughness: .58, side: THREE.DoubleSide }));
  }
  return kit.materials.get(key);
}

function inlay(kit, part, wing, x, z, width, depth, collar, center) {
  const { index, attributes: { position } } = wing.geometry;
  const vertices = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const sample = new THREE.Vector3(x, 0, z);
  const local = new THREE.Vector3();
  const normal = new THREE.Vector3();
  for (let i = 0; i < index.count; i += 3) {
    vertices.forEach((vertex, j) => vertex.fromBufferAttribute(position, index.getX(i + j)));
    THREE.Triangle.getNormal(...vertices, normal);
    const [a, b, c] = vertices.map(vertex => new THREE.Vector3(vertex.x, 0, vertex.z));
    if (!THREE.Triangle.getBarycoord(sample, a, b, c, local) || Math.min(local.x, local.y, local.z) < 0) continue;
    const y = local.x * vertices[0].y + local.y * vertices[1].y + local.z * vertices[2].y;
    if (normal.y < 0) normal.negate();
    for (const [name, material, height, radius] of [
      ['Wing medallion border', collar, .003, 1],
      ['Lantern wing medallion glow', center, .012, .71],
      ['Inset wing medallion center', collar, .020, .28]
    ]) {
      const mark = part(kit, wing, name, 'bead', material, x, y + height, z, radius * width, .014, radius * depth);
      mark.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), normal);
      mark.userData.bloom = material === center;
    }
    return;
  }
}

function lanternfly(kit, rig, variant, { part, sail }) {
  const { palette, wings } = rig;
  const russet = wingPaint(kit, 'russet', '#a85546');
  const plum = wingPaint(kit, 'plum', '#6b3256');
  const center = kit.paint(variant === 'titanium' ? '#d2eeff' : '#f6d79c', .42, .14, 'polished');
  const collar = kit.paint(variant === 'titanium' ? '#6588a7' : '#42283e', .04, .16, 'soft');
  for (const { shoulder, wrist, side } of wings) {
    const inner = shoulder.getObjectByName('Cambered inner wing');
    const outer = wrist.getObjectByName('Scalloped outer flight surface');
    if (variant === 'natural') {
      inner.material = plum;
      outer.material = russet;
    }
    const hind = sail(kit, shoulder, 'Rounded hindwing lobe', variant === 'natural' ? russet : palette.shell, [
      [0, .02, -.20], [side * .38, .027, -.24], [side * .54, -.013, -.57],
      [side * .36, -.04, -.80], [side * .13, -.04, -.76], [side * .044, -.01, -.53]
    ], .07);
    sail(kit, wrist, 'Soot-colored scalloped wing margin', variant === 'natural' ? plum : palette.shade, [
      [side * .122, .042, .085], [side * .46, .021, .07], [side * .55, -.015, -.078],
      [side * .43, -.015, -.24], [side * .346, .015, -.16], [side * .418, .029, -.031]
    ], .021);
    inlay(kit, part, hind, side * .260, -.533, .086, .109, collar, center);
    inlay(kit, part, outer, side * .266, -.090, .095, .110, collar, center);
  }
}

function chimeswift(kit, rig, variant, { part, span, feather }) {
  const { body, heads, tails, wings, palette } = rig;
  const bell = kit.steel(variant === 'titanium' ? '#dce7f6' : '#d3ad69', true);
  const throat = kit.paint(variant === 'titanium' ? '#bfd2ee' : '#eff0cc', .06, .13, 'soft');
  const train = tails[0].root;
  part(kit, body, 'Tapered silver throat bib', 'soft', throat, 0, .73, .422, .175, .255, .119, [.29, 0, 0]);
  const head = heads[0].head;
  for (const side of sides) {
    span(kit, head, 'Silver cheek streamer', 'soft', throat,
      [side * .183, .017, .164], [side * .236, -.036, -.091], .048, .037);
    const plume = feather(kit, train, rig, 'Long forked swift tail streamer', side * .071, .014, 0, .22, 1.13,
      side * .063, side < 0 ? 0 : 3);
    plume.rotation.y = -side * .245;
  }
  feather(kit, train, rig, 'Short inner swift tail feather', 0, .003, .0, .33, .37, 0, 1);
  for (const { wrist, side } of wings) {
    const streamer = feather(kit, wrist, rig, 'Swept silver wingtip streamer', side * .35, .026, -.075, .24, .76, side * .05, 3);
    streamer.rotation.y = -side * 1.04;
  }
  part(kit, body, 'Silver chime mount', 'soft', palette.shade, 0, .62, .472, .039, .092, .035);
  part(kit, body, 'Bell-shaped flight badge', 'cone', bell, 0, .557, .502, .092, .142, .077);
  part(kit, body, 'Rolled chime rim', 'ring', bell, 0, .489, .502, .086, .083, .075, [Math.PI / 2, 0, 0]);
  part(kit, body, 'Chime clapper', 'bead', palette.light, 0, .469, .502, .025, .030, .025);
}

function cloudring(kit, rig, variant, { part, feather, span }) {
  const { heads, ears, wings, tails, palette } = rig;
  const head = heads[0].head;
  const gold = kit.paint(variant === 'titanium' ? '#b7d8eb' : '#deb47a', .09, .15, 'polished');
  const cream = kit.paint(variant === 'titanium' ? '#e0eff9' : '#f2dabb', .06, .07, 'soft');
  for (const { ear, side } of ears) {
    ear.scale.set(1.21, 1.26, 1.15);
    span(kit, ear, 'Cloudring swept crest quill', 'cone', cream,
      [0, .07, -.05], [side * .092, .31, -.245], .054, .044);
  }
  for (const { shoulder, wrist, side } of wings) {
    for (let index = 0; index < 3; index++) {
      span(kit, head, 'Feathered golden cheek ruff', 'soft', index % 2 ? cream : gold,
        [side * (.168 + index * .012), -.053 - index * .06, .066 - index * .028],
        [side * (.32 - index * .035), -.151 - index * .084, -.19 - index * .044], .075, .062);
      const hinge = feather(kit, wrist, rig, 'Curled griffin outer pinion', side * (.19 + index * .073),
        .018 + index * .012, -.13, .36, .62 - index * .055, side * (.12 + index * .052), index);
      hinge.rotation.y = side * (-.51 - index * .22);
    }
    wrist.scale.x = .86;
    span(kit, shoulder, 'Pale curling wing rim', 'soft', cream,
      [side * .08, .078, .075], [side * .414, .07, .076], .053, .056);
  }
  part(kit, head, 'Golden mane throat ruff', 'soft', gold, 0, -.205, -.041, .185, .124, .206, [.19, 0, 0]);
  const lower = tails[0].lower;
  span(kit, lower, 'Cloudring pale tail pennant', 'soft', cream, [0, .034, -.335], [.022, .12, -.542], .085, .093);
}

const artists = new Map([
  ['capmoss-hare', capmoss], ['evening-lanternfly', lanternfly], ['chimeswift', chimeswift], ['cloudring-griffin', cloudring]
]);

export function sculptFlagshipCreature(kit, rig, variant, tools) {
  artists.get(rig.id)?.(kit, rig, petForm(variant).material, tools);
}
