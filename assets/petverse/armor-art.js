import * as THREE from './vendor/three/three.module.min.js';
import { beam, joint, leaf } from './remaster-rig.js?v=20261203-2';

const tau = Math.PI * 2;
const sides = [-1, 1];
const paletteByCollection = {
  forest: ['#54774c', '#394939', '#b8e68c', 'leaf'],
  chrome: ['#edf5ff', '#374b65', '#ccecff', 'chevron'],
  gold: ['#eab860', '#80604e', '#faded1', 'flourish'],
  diamond: ['#7aaaca', '#395170', '#caffff', 'facets'],
  obsidian: ['#393049', '#21192d', '#d297ff', 'shards'],
  titanium: ['#a4c7d1', '#34485f', '#6df9e2', 'mechanical'],
  galaxy: ['#4d437d', '#212445', '#eac6ff', 'stars'],
  chromatic: ['#abc3e7', '#514080', '#ffe0fc', 'ribbons'],
  celestial: ['#f3eac8', '#9c774a', '#fff0ab', 'feathers'],
  infinity: ['#62599f', '#2a275a', '#b5f6ff', 'orbit']
};
const seasonTones = ['#8bcee9', '#e6adbf', '#b4da81', '#e9b9da', '#d8d17f', '#f5bf6a',
  '#98e5dc', '#ffc878', '#f0ad78', '#c87aaa', '#e7c57c', '#ef9b9f'];

function materials(kit, item) {
  const collection = item.finish || item.collection;
  const [base, dark, accent, motif] = paletteByCollection[collection] || paletteByCollection.celestial;
  const light = seasonTones[item.seasonMonth - 1] || accent;
  const cast = kit.paint(dark, .025, .14, 'soft');
  const edge = kit.steel(light, true, collection === 'chrome');
  const luminous = kit.paint(light, .38, .08, 'polished');
  let body = collection === 'forest' ? kit.paint(base, 0, .12, 'soft') : kit.steel(base, true, collection === 'chrome');
  if (['diamond', 'chromatic', 'obsidian'].includes(collection)) {
    const name = 'armor-faceted:' + collection;
    if (!kit.materials.has(name)) kit.materials.set(name, new THREE.MeshPhysicalMaterial({
      color: base, envMap: body.envMap, envMapIntensity: 1.35,
      metalness: collection === 'obsidian' ? .37 : .26, roughness: .21, clearcoat: .62,
      iridescence: collection === 'chromatic' ? .88 : .18, iridescenceIOR: 1.48,
      iridescenceThicknessRange: [160, 410],
      transparent: collection === 'diamond', opacity: collection === 'diamond' ? .86 : 1, forceSinglePass: true
    }));
    body = kit.materials.get(name);
  }
  return { body, edge, cast, luminous, motif };
}

const attachmentJoint = (...choices) => choices.find(node => node?.isGroup || node?.isBone);
const torsoPattern = /torso|trunk|pelvis|ribcage|ribs and|chest|carapace|thorax|breast|domed|haunch|barrel|body|abdomen/i;
const skinPattern = /skull|head|forehead|cranium|facial disc|cheek|brow|mask|face|muzzle|jaw|bill|beak/i;
const excludeHead = /\beyes?\b|eyelid|lash|tooth|fang|nostril|tuft|brow fur|glint|sail|spike|horn|antler|crest|ruff|ear |feeler|antenna|gill |spark|effect|wing|breath/i;
const excludeTorso = /tail|leg|thigh|limb|foot|claw|toe|shin|hip|gill|wing|ankle|pincer|eye|glint|antler|head|skull|tine|paw|ear|crest|spark|effect|crank|breath|jaw|root fur/i;
const hornPattern = /horn|antler|tine/i;

function localBounds(anchor, includes, excludes, skipChildren = []) {
  const bounds = new THREE.Box3();
  const point = new THREE.Box3();
  const matrix = new THREE.Matrix4();
  anchor.updateWorldMatrix(true, true);
  const inverse = anchor.matrixWorld.clone().invert();
  function visit(node) {
    if (node !== anchor && (skipChildren.includes(node) || node.userData.petGear || !node.visible || excludes?.test(node.name))) return;
    if (node.isMesh && (!includes || includes.test(node.name))) {
      node.geometry.computeBoundingBox();
      point.copy(node.geometry.boundingBox).applyMatrix4(matrix.multiplyMatrices(inverse, node.matrixWorld));
      bounds.union(point);
    }
    for (const child of node.children) visit(child);
  }
  visit(anchor);
  return bounds;
}

// A continuous skinned tail has no solid mesh parented directly to its joints.
// Measure the portion of the main surface that each joint controls instead.
function boneBounds(bone) {
  let surface = bone.parent;
  while (surface?.isBone) surface = surface.parent;
  const bounds = new THREE.Box3();
  if (!surface?.isSkinnedMesh) return bounds;
  surface.updateWorldMatrix(true, true);
  const toBone = bone.matrixWorld.clone().invert().multiply(surface.matrixWorld);
  const { position, skinIndex, skinWeight } = surface.geometry.attributes;
  const index = surface.skeleton.bones.indexOf(bone);
  const vertex = new THREE.Vector3();
  for (let at = 0; at < position.count; at++) {
    for (let component = 0; component < 4; component++) {
      if (skinIndex.getComponent(at, component) !== index || skinWeight.getComponent(at, component) < .45) continue;
      bounds.expandByPoint(surface.getVertexPosition(at, vertex).applyMatrix4(toBone));
      break;
    }
  }
  return bounds;
}

function measure(pet) {
  const rig = pet.userData.featuredRig;
  if (!rig?.body) return {};
  const faces = rig.heads?.map(row => attachmentJoint(row.joint, row.head, row.crown)).filter(Boolean) || [];
  const head = attachmentJoint(rig.head, rig.heads?.find(row => row.side === 0)?.crown, faces[0],
    rig.face, rig.body.children.find(node => /butterfly head/i.test(node.name)));
  const legRows = [rig.feet, rig.paws, rig.legs, rig.joints, rig.limbs].find(rows => rows?.length) || [];
  const legs = legRows.map(row => ({
    hip: attachmentJoint(row.hip, row.upper, row.joint),
    shin: attachmentJoint(row.shin, row.knee, row.elbow, row.lower), foot: attachmentJoint(row.foot, row.paw, row.ankle)
  })).filter(row => row.hip);
  const heads = [head, ...faces, ...(rig.heads || []).map(row => row.base)].filter(Boolean);
  const wings = (rig.flightWings || rig.wings || [])
    .map(row => ({ node: attachmentJoint(row.shoulder, row.base, row.wing, row), tip: attachmentJoint(row.wrist, row.tip), side: row.side }))
    .filter(row => row.node && Math.abs(row.side) === 1).slice(0, 2);
  const sweptTail = rig.waterMotion?.filter(({ node }) => node.isBone && /tail/i.test(node.name)).map(({ node }) => node) || [];
  const tail = attachmentJoint(rig.tail, rig.tails?.[0]?.root, rig.tailJoints?.[0]?.node,
    rig.sweeps?.find(row => /tail/i.test(row.joint.name))?.joint);
  const articulatedTail = rig.caudal || (Array.isArray(rig.tail) ? rig.tail : null) ||
    (sweptTail.length ? sweptTail.slice(-3) : rig.spine?.slice(-4, -1)) || [];
  const segments = (tail ? [tail, rig.tailTip, rig.tails?.[0]?.lower, ...(rig.tailJoints || []).slice(1).map(row => row.node)] : articulatedTail)
    .filter(Boolean).slice(0, 3);
  const skip = [...heads, ...legs.map(row => row.hip), ...wings.map(row => row.node), ...segments];
  function site(node, includes, excludes, blockers) {
    if (!node) return null;
    let bounds = node.isBone ? boneBounds(node) : localBounds(node, includes, excludes, blockers);
    if (bounds.isEmpty() && includes) bounds = localBounds(node, null, excludes, blockers);
    if (bounds.isEmpty()) return null;
    return { node, mid: bounds.getCenter(new THREE.Vector3()), size: bounds.getSize(new THREE.Vector3()) };
  }
  const face = site(head, skinPattern, excludeHead);
  if (face) face.horns = head.children.filter(node => node.isGroup && (hornPattern.test(node.name) ||
    node.children.some(child => child.isMesh && hornPattern.test(child.name))))
    .slice(0, 2).map(node => site(node, hornPattern, null)).filter(Boolean);
  return {
    body: site(rig.body, torsoPattern, excludeTorso, skip) || site(sweptTail[0]?.parent, null, null),
    head: face,
    halo: site(head, null, /bloom|spark|breath|teeth|effect/i),
    tail: segments.map(node => site(node, null, /effect|spark/, segments)).filter(Boolean),
    legs: legs.map(({ hip, shin, foot }) => site(shin, null, /paw|foot|claw|toe/i, [foot]) ||
      site(hip, null, /paw|foot|claw|toe/i, [shin, foot])).filter(Boolean),
    wings: wings.map(({ node, tip, side }) => ({ ...site(node, null, /effect/, tip ? [tip] : []), side })).filter(row => row.node)
  };
}

function newMount(site, name, mounts, position) {
  const node = joint(site.node, name, ...position);
  node.userData.petGear = true;
  mounts.push(node);
  return node;
}

// A curved band or shell follows the local joint's coordinates. All dimensions
// below are normalized to the measured mesh and scaled when attached.
function arch(kit, parent, name, material, mode) {
  const key = 'armory-arch:' + mode;
  if (!kit.geometries[key]) {
    const rings = mode === 'band' ? [[.02, .87], [.14, 1], [.84, 1], [1, .87]] :
      [[0, .56], [.11, .9], [.34, 1], [.64, .96], [.84, .78], [1, .26]];
    const verts = [], uv = [], indices = [];
    const slices = 18;
    const reach = mode === 'band' ? Math.PI : mode === 'visor' ? 2.18 : 1.75;
    for (const [row, [v, radius]] of rings.entries()) {
      for (let column = 0; column <= slices; column++) {
        const u = column / slices;
        const angle = (2 * u - 1) * reach;
        const dip = mode === 'band' ? .06 : .36;
        verts.push(Math.sin(angle) * radius, v - dip * Math.sin(angle) ** 2, Math.cos(angle) * radius);
        uv.push(u, v);
        if (!row || !column) continue;
        const index = row * (slices + 1) + column;
        indices.push(index - slices - 2, index - slices - 1, index - 1, index - 1, index - slices - 1, index);
      }
    }
    const mesh = new THREE.BufferGeometry();
    mesh.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    mesh.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    mesh.setIndex(indices);
    mesh.computeVertexNormals();
    kit.geometries[key] = mesh;
  }
  const part = new THREE.Mesh(kit.geometries[key], material);
  part.name = name;
  part.castShadow = true;
  part.receiveShadow = true;
  parent.add(part);
  return part;
}

function jewel(kit, host, name, skin, x, y, z, width = .1, height = width * 1.26) {
  const gem = kit.mesh(host, 'gem', skin, x, y, z, width, height, width * .62);
  gem.name = name;
  return gem;
}

function ornament(kit, mount, art, width, height, front) {
  const { motif, edge, luminous, body } = art;
  if (motif === 'leaf' || motif === 'feathers') {
    for (const side of sides) leaf(kit, mount, motif === 'leaf' ? 'Forest leaf inlay' : 'Celestial plume', edge, [
      [side * .10 * width, .03 * height, front], [side * .38 * width, .78 * height, front * .63],
      [side * .84 * width, 1.2 * height, front * .18], [side * .63 * width, .13 * height, front * .76]
    ], .075 * width);
    return;
  }
  if (motif === 'stars' || motif === 'shards' || motif === 'facets') {
    for (const side of sides) {
      const stone = jewel(kit, mount, 'Pinned ' + motif + ' inlay', motif === 'shards' ? body : edge,
        side * width * .41, .48 * height, front, .19 * width, height * .46);
      stone.rotation.z = -side * .28;
    }
    return;
  }
  if (motif === 'flourish' || motif === 'ribbons' || motif === 'orbit') {
    for (const side of sides) leaf(kit, mount, 'Swept filigree', edge, [
      [0, .23 * height, front], [side * .43 * width, .29 * height, front * .95],
      [side * .71 * width, .84 * height, front * .56], [side * .32 * width, .59 * height, front * .75]
    ], width * .06);
    return;
  }
  for (const side of sides) {
    beam(kit, mount, motif === 'mechanical' ? 'Energy channel' : 'Chrome engraved ridge', luminous,
      [side * .22 * width, .29 * height, front], [side * .74 * width, .74 * height, front * .76], .056 * width);
  }
}

function headArmor(kit, site, art, item, mounts, motion) {
  const { mid, size } = site;
  const w = Math.max(.07, size.x * .45);
  const d = Math.max(.08, size.z * .405);
  const h = Math.max(.025, size.y);
  if (item.style === 'horns' && site.horns.length) {
    for (const horn of site.horns) {
      const anchor = horn.mid.clone().multiplyScalar(.58);
      const radius = THREE.MathUtils.clamp(Math.min(horn.size.x, horn.size.z) * .41, .032, w * .32);
      const mount = newMount(horn, item.name, mounts, anchor);
      const axis = horn.mid.clone().normalize();
      mount.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), axis);
      const ring = kit.mesh(mount, 'ring', art.body, 0, 0, 0, radius, radius, radius * 1.8);
      ring.name = 'Fitted horn ring';
      kit.mesh(mount, 'ring', art.edge, 0, 0, radius * .14, radius * 1.05, radius * 1.05, radius);
      jewel(kit, mount, 'Horn ring jewel', art.luminous, 0, radius * .97, radius * .05, radius * .31);
    }
    return;
  }
  const mode = item.style === 'helmet' ? 'visor' : 'band';
  const mount = newMount(site, item.name, mounts, [mid.x, mid.y + h * .38, mid.z - size.z * .14]);
  const crest = arch(kit, mount, mode === 'visor' ? 'Curved brow guard' : 'Shaped crown band', art.body, mode);
  crest.scale.set(w, h * (mode === 'visor' ? .40 : .115), d);
  const rim = arch(kit, mount, 'Bright cap rim', art.edge, 'band');
  rim.scale.set(w * 1.025, h * .052, d * 1.01);
  rim.position.y = .018 * h;
  if (item.style === 'hat') {
    const cap = arch(kit, mount, 'Curved winter cap', art.cast, 'visor');
    cap.scale.set(w * .89, h * .42, d * .92);
    jewel(kit, mount, 'Hat clasp', art.luminous, 0, h * .27, d * .68, w * .22);
    return;
  }
  if (item.style === 'horns') {
    for (const side of sides) beam(kit, mount, 'Engraved horn tips', art.edge,
      [side * w * .47, h * .08, -d * .07], [side * w * .82, h * .53, -d * .39], w * .13);
  } else if (mode !== 'visor') {
    for (const side of sides) {
      beam(kit, mount, 'Crown peak', art.edge,
        [side * w * .52, h * .08, d * .82], [side * w * .58, h * .33, d * .72], w * .14);
    }
  }
  const stone = jewel(kit, mount, 'Crest centerpiece', art.luminous, 0, h * (mode === 'visor' ? .20 : .31), d * .93, w * .20);
  if (art.motif === 'mechanical') motion.push({ node: stone, pulse: .16, scale: stone.scale.clone() });
  ornament(kit, mount, art, w, h * .36, d);
}

function torsoArmor(kit, site, art, item, mounts, motion) {
  const { mid, size } = site;
  const w = Math.max(.09, size.x * .51);
  const h = Math.max(.11, size.y * .66);
  const d = Math.max(.11, size.z * .40);
  const scarf = item.style === 'scarf';
  const back = item.style === 'backpack';
  const shoulder = item.style === 'shoulder';
  const mount = newMount(site, item.name, mounts,
    [mid.x, mid.y + (shoulder || back ? .21 : scarf ? .28 : -.20) * size.y, mid.z + size.z * (back ? -.24 : .22)]);
  if (back) {
    mount.rotation.x = Math.PI / 2;
    mount.rotation.y = Math.PI;
  }
  const plate = arch(kit, mount, scarf ? 'Fitted neck wrap' : 'Forged outer chest shell', scarf ? art.cast : art.body, scarf ? 'band' : 'plate');
  const thick = scarf ? .27 : shoulder ? .60 : 1;
  plate.scale.set(w, h * thick, d);
  const collar = arch(kit, mount, 'Curved plate trim', art.edge, scarf ? 'band' : 'plate');
  collar.scale.set(w * .91, h * .55 * thick, d * 1.04);
  collar.position.y = h * thick * .19;
  if (scarf) {
    const end = joint(mount, 'Flexible scarf end', w * .66, h * .13, d * .70);
    leaf(kit, end, 'Hemmed scarf end', art.edge, [[0, 0, 0], [w * .27, -.06 * h, d * .17],
      [w * .20, -.94 * h, d * .59], [-w * .09, -.74 * h, d * .32]], w * .05);
    motion.push({ node: end, swing: .18 });
  } else {
    ornament(kit, mount, art, w, h * thick * .78, d * 1.01);
    const core = jewel(kit, mount, item.style === 'core' ? 'Suspended power core' : 'Armory crest', art.luminous,
      0, h * .43 * thick, d * 1.08, w * .19, h * .22);
    if (item.style === 'core' || art.motif === 'mechanical') {
      const casing = kit.mesh(mount, 'ring', art.edge, 0, h * .43 * thick, d * 1.07, w * .29, w * .29, w * .29);
      casing.name = 'Rotating core gimbal';
      for (const turn of [0, tau / 3, 2 * tau / 3]) {
        jewel(kit, casing, 'Energy circuit contact', art.luminous, Math.sin(turn), Math.cos(turn), .03, .12);
      }
      motion.push({ node: casing, spin: .9 }, { node: core, pulse: .24, scale: core.scale.clone() });
    }
  }
}

function wingArmor(kit, site, art, item, mounts, motion) {
  const { mid, size, side } = site;
  const mount = newMount(site, item.name, mounts, mid);
  const w = Math.max(.11, size.x * .5);
  const d = Math.max(.13, size.z * .54);
  const y = size.y * .46 + .026;
  const metal = item.style === 'mechanical-wings';
  const rounded = item.style === 'candy-wings' || art.motif === 'leaf' || art.motif === 'feathers';
  leaf(kit, mount, 'Contoured shoulder guard', art.body, [
    [-side * w * .88, y * .71, d * .26], [-side * w * .27, y, d * .81], [side * w * .78, y * .71, d * .14],
    [side * w * .58, y * .88, -d * (rounded ? .94 : .69)], [-side * w * .61, y * .76, -d * .68]
  ], .028);
  beam(kit, mount, 'Inset shoulder ridge', art.edge, [-side * w * .70, y * .82, d * .63],
    [side * w * .72, y * .96, d * .03], .085 * w);
  for (const index of [1, 2, 3]) {
    const pivot = joint(mount, 'Articulated wing guard', side * w * (index * .37 - .74), y * .90, -d * .73);
    leaf(kit, pivot, metal ? 'Overlapping titanium vane' : 'Layered shoulder feather', index === 2 ? art.edge : art.body, [
      [0, 0, d * .09], [side * w * .28, .021, d * .18], [side * w * .56, .014, -d * (.83 - index * .11)],
      [side * w * .14, -.013, -d * .58]
    ], .026);
    motion.push({ node: pivot, swing: (metal ? .18 : .09) * side, phase: index * .86 });
  }
}

function tailArmor(kit, site, art, item, mounts, motion) {
  const { mid, size } = site;
  const mount = newMount(site, item.name, mounts, mid);
  const w = Math.max(.063, size.x * .49);
  const h = Math.max(.07, size.y * .66);
  const d = Math.max(.042, size.z * .32);
  for (const index of [0, 1]) {
    const hinge = joint(mount, 'Flexible tail armor hinge', 0, h * .49, d * (.61 - index * 1.25));
    const segment = arch(kit, hinge, 'Curved tail plate', index === 1 ? art.edge : art.body, 'visor');
    segment.rotation.x = Math.PI / 2;
    segment.scale.set(w * (1 - .14 * index), d * 1.19, h * .61);
    motion.push({ node: hinge, swing: .12, phase: index * .93 });
    if (item.style === 'mechanical-tail') jewel(kit, hinge, 'Tail link energy pin', art.luminous, 0, h * .10, 0, w * .23);
  }
}

function haloArmor(kit, site, art, item, mounts, motion) {
  const { mid, size } = site;
  const trail = item.style === 'trail';
  const mount = newMount(site, item.name, mounts,
    [mid.x, mid.y + size.y * (trail ? .18 : .64), mid.z - size.z * (trail ? .68 : .15)]);
  if (trail) {
    for (const index of [0, 1, 2, 3]) {
      const x = Math.sin(index * 1.03) * size.x * .35;
      const z = -index * size.z * .194;
      const crystal = jewel(kit, mount, 'Orbit trail crystal', index % 2 ? art.luminous : art.edge,
        x, size.y * .11 * index, z, size.x * (.16 - index * .026));
      crystal.rotation.y = index * 1.02;
      motion.push({ node: crystal, swing: .15, phase: index * 1.4 });
    }
    return;
  }
  const radius = Math.max(.098, size.x * .39);
  const band = kit.mesh(mount, 'ring', art.edge, 0, 0, 0, radius, radius, radius, [Math.PI * .5, 0, 0]);
  band.name = 'Suspended halo band';
  for (let index = 0; index < 5; index++) {
    const angle = index / 5 * tau;
    const gem = jewel(kit, band, 'Halo crystal stud', art.luminous, Math.cos(angle), Math.sin(angle), 0, .13, .21);
    gem.rotation.z = angle;
  }
  motion.push({ node: mount, orbit: .51 });
}

function legArmor(kit, site, art, item, mounts) {
  const { mid, size } = site;
  const w = Math.max(.04, size.x * .56);
  const h = Math.max(.055, size.y * .80);
  const d = Math.max(.038, size.z * .54);
  const mount = newMount(site, item.name, mounts, [mid.x, mid.y - h * .56, mid.z + d * .09]);
  arch(kit, mount, 'Curved shin shell', art.body, 'plate').scale.set(w, h, d);
  const edging = arch(kit, mount, 'Shin shell trim', art.edge, 'band');
  edging.scale.set(w * .87, h * .12, d * 1.24);
  edging.position.y = h * .34;
  jewel(kit, mount, 'Shin shell clasp', art.luminous, 0, h * .49, d * 1.05, w * .25);
}

const layers = new WeakMap();
const drawBySlot = { head: headArmor, chest: torsoArmor, tail: tailArmor, wings: wingArmor, halo: haloArmor, legs: legArmor };

export function drawPetGear(pet, kit, items = []) {
  let layer = layers.get(pet);
  if (!layer && !items.length) return;
  const cosmetics = items.filter(item => item?.kind === 'cosmetic' && Object.hasOwn(drawBySlot, item.slot));
  if (!layer && !cosmetics.length) return;
  const key = cosmetics.map(item => item.id).sort().join(':');
  if (layer?.key === key) return;
  if (!layer) {
    layer = { sites: measure(pet), mounts: [], motion: [], key };
    layers.set(pet, layer);
  }
  for (const mount of layer.mounts) mount.removeFromParent();
  layer.mounts.length = 0;
  layer.motion.length = 0;
  layer.key = key;
  const slots = new Set();
  for (const item of cosmetics) {
    if (slots.has(item.slot)) continue;
    slots.add(item.slot);
    const slot = item.slot === 'chest' || item.style === 'trail' ? 'body' : item.slot;
    const site = layer.sites[slot];
    if (!site) continue;
    for (const anchor of Array.isArray(site) ? site : [site]) {
      drawBySlot[item.slot](kit, anchor, materials(kit, item), item, layer.mounts, layer.motion);
    }
  }
}

export function animatePetGear(pet, time, { activity = 0, strikeAge = Infinity, reducedMotion = false } = {}) {
  const layer = layers.get(pet);
  if (!layer?.motion.length) return;
  const hit = !reducedMotion && strikeAge >= 0 && strikeAge < .42 ? Math.sin(strikeAge / .42 * Math.PI) : 0;
  for (const { node, pulse, scale, spin, swing, orbit, phase = 0 } of layer.motion) {
    if (spin) node.rotation.z = reducedMotion ? 0 : time * spin + hit * .8;
    if (orbit) node.rotation.y = reducedMotion ? 0 : time * orbit;
    if (swing) node.rotation.x = reducedMotion ? 0 : Math.sin(time * (2.2 + activity * 2.4) + phase) * swing - hit * swing;
    if (pulse) node.scale.copy(scale).multiplyScalar(1 + (reducedMotion ? 0 : (Math.sin(time * 3.6) + hit * 2) * pulse));
  }
}
