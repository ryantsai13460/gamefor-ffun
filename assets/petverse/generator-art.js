import * as THREE from './vendor/three/three.module.min.js';
import { GENERATOR_SITE } from './generator.js?v=20261202-7';

const tau = Math.PI * 2;
const center = { x: GENERATOR_SITE.x + .78, z: GENERATOR_SITE.z - 2.15 };
const wheelCenter = { x: -.90, y: 1.39, z: 1.23 };
const outputCenter = { x: .71, y: 1.74 };
const gripOrbit = .32;
const gripDepth = .59;
const braceGrip = { x: -.42, y: 1.20, z: 1.68 };
const colors = {
  gravel: '#8d9c87', concrete: '#b5ae92', grout: '#7a8980', coal: '#364b4c', iron: '#526d68',
  dark: '#253c3e', green: '#487a6f', leather: '#4e443b', brass: '#d8a368', polished: '#f1c585',
  copper: '#b27250', ceramic: '#d6ceb5', energy: '#71e5b5', advanced: '#bed0ff', ember: '#ffc991'
};

function groupAt(parent, x, y, z) {
  const group = new THREE.Group();
  group.position.set(x, y, z);
  parent.add(group);
  return group;
}

function gearRim(teeth, outer, root, inner, depth) {
  const profile = new THREE.Shape();
  const pitch = tau / teeth;
  for (let tooth = 0; tooth < teeth; tooth++) {
    for (const [offset, radius] of [[-.5, root], [-.29, root], [-.18, outer], [.18, outer], [.29, root]]) {
      const angle = (tooth + offset) * pitch;
      const x = Math.cos(angle) * radius;
      const y = Math.sin(angle) * radius;
      if (tooth === 0 && offset === -.5) profile.moveTo(x, y);
      else profile.lineTo(x, y);
    }
  }
  profile.closePath();
  const hole = new THREE.Path();
  hole.absarc(0, 0, inner, 0, tau, true);
  profile.holes.push(hole);
  const geometry = new THREE.ExtrudeGeometry(profile, {
    depth, bevelEnabled: true, bevelSegments: 1, steps: 1, bevelSize: .023, bevelThickness: .022, curveSegments: 12
  });
  return geometry.translate(0, 0, -depth / 2);
}

function workshopSign() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const pen = canvas.getContext('2d');
  pen.fillStyle = '#263f41';
  pen.fillRect(0, 0, 512, 128);
  pen.strokeStyle = '#e1b777';
  pen.lineWidth = 4;
  pen.strokeRect(12, 11, 488, 106);
  pen.fillStyle = '#f1d4a4';
  pen.font = '700 42px Georgia, serif';
  pen.textAlign = 'center';
  pen.fillText('Crank Workshop', 256, 60);
  pen.fillStyle = '#b4d4c3';
  pen.font = '650 19px system-ui';
  pen.fillText('PETVERSE ENERGY WORKS', 256, 94);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshBasicMaterial({ map });
}

function makeGear(parent, kit, { x, y, z, radius, teeth, metal, hub, spokes = 4 }) {
  const { mesh } = kit;
  const axleRotation = [Math.PI / 2, 0, 0];
  const gear = groupAt(parent, x, y, z);
  const rim = new THREE.Mesh(gearRim(teeth, radius, radius - .096, radius * .67, .15), metal);
  rim.castShadow = true;
  rim.receiveShadow = true;
  gear.add(rim);
  for (let index = 0; index < spokes; index++) {
    const angle = index * tau / spokes;
    mesh(gear, 'box', metal, Math.cos(angle) * radius * .46, Math.sin(angle) * radius * .46, 0,
      radius * .56, .106, .144, [0, 0, angle]);
  }
  mesh(gear, 'beam', hub, 0, 0, .056, radius * .27, .23, radius * .27, axleRotation);
  mesh(gear, 'beam', metal, 0, 0, .19, radius * .16, .13, radius * .16, axleRotation);
  return gear;
}

function tube(parent, material, points, radius) {
  const curve = new THREE.CatmullRomCurve3(points.map(point => new THREE.Vector3(...point)));
  const pipe = new THREE.Mesh(new THREE.TubeGeometry(curve, 26, radius, 8, false), material);
  pipe.receiveShadow = true;
  parent.add(pipe);
  return curve;
}

function casingGeometry(kit) {
  if (kit.geometries.generatorCasing) return kit.geometries.generatorCasing;
  const profile = new THREE.Shape();
  const width = 1.65, height = .60, corner = .16;
  profile.moveTo(-width + corner, -height);
  profile.lineTo(width - corner, -height);
  profile.quadraticCurveTo(width, -height, width, -height + corner);
  profile.lineTo(width, height - corner);
  profile.quadraticCurveTo(width, height, width - corner, height);
  profile.lineTo(-width + corner, height);
  profile.quadraticCurveTo(-width, height, -width, height - corner);
  profile.lineTo(-width, -height + corner);
  profile.quadraticCurveTo(-width, -height, -width + corner, -height);
  return kit.geometries.generatorCasing = new THREE.ExtrudeGeometry(profile, {
    depth: .20, bevelEnabled: true, bevelSize: .045, bevelThickness: .04, bevelSegments: 2, curveSegments: 3
  }).translate(0, 0, -.10);
}

function machinedMetal(kit, color, bright = false) {
  const key = `generator metal ${color}:${bright}`;
  if (kit.materials.has(key)) return kit.materials.get(key);
  if (!kit.textures.has('generator grain')) {
    const size = 64;
    const pixels = new Uint8Array(size * size * 4);
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const cut = Math.sin((y * 5 + Math.sin(x * tau / size) * .58) * tau / size);
      const tooth = Math.sin((y * 21 + Math.sin(x * tau / size * 7) * .15) * tau / size);
      const height = 127 + Math.round(cut * 11 + tooth * 4);
      const index = (y * size + x) * 4;
      pixels.set([height, height, height, 255], index);
    }
    const texture = new THREE.DataTexture(pixels, size, size);
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.generateMipmaps = true;
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    texture.magFilter = THREE.LinearFilter;
    texture.needsUpdate = true;
    kit.textures.set('generator grain', texture);
  }
  const material = kit.steel(color, bright).clone();
  material.bumpMap = kit.textures.get('generator grain');
  material.bumpScale = .023;
  kit.materials.set(key, material);
  return material;
}

function batchFittings(parent) {
  const sets = new Map();
  for (const part of parent.children) {
    if (!part.isMesh || part.name || part.children.length) continue;
    const key = `${part.geometry.id}:${part.material.id}:${part.castShadow}`;
    if (!sets.has(key)) sets.set(key, []);
    sets.get(key).push(part);
  }
  for (const parts of sets.values()) {
    if (parts.length < 3) continue;
    const [sample] = parts;
    const set = new THREE.InstancedMesh(sample.geometry, sample.material, parts.length);
    set.castShadow = sample.castShadow;
    set.receiveShadow = sample.receiveShadow;
    for (const [index, part] of parts.entries()) {
      part.updateMatrix();
      set.setMatrixAt(index, part.matrix);
    }
    parent.remove(...parts);
    parent.add(set);
  }
}

function createOutputPumps(engine, kit, { axleMetal, metal, rimMetal, copperMetal, frameColor, dark, glow }) {
  const { mesh } = kit;
  const across = [Math.PI / 2, 0, 0];
  const { x, y } = outputCenter;
  const drive = groupAt(engine, x, y, 1.26);
  drive.name = 'Compressor camshaft';
  mesh(drive, 'beam', axleMetal, 0, 0, .035, .077, .75, .077, across);
  mesh(drive, 'box', metal, .061, 0, .213, .035, .052, .28);
  const camRadius = .117;
  const rodLength = .58;
  const up = new THREE.Vector3(0, 1, 0);
  const direction = new THREE.Vector3();
  const pumps = [-1, 1].map((side, index) => {
    const depth = index ? .177 : -.002;
    const cam = groupAt(drive, 0, 0, depth);
    mesh(cam, 'beam', copperMetal, 0, 0, 0, .149, .075, .149, across);
    mesh(cam, 'beam', rimMetal, camRadius, 0, .036, .048, .075, .048, across).name =
      index ? 'Copper cam pin' : 'Brass cam pin';
    const headX = x + side * .245;
    const pumpZ = drive.position.z + depth + .067;
    const cage = groupAt(engine, headX, y, pumpZ);
    cage.name = `${index ? 'Copper' : 'Brass'} pump housing`;
    mesh(cage, 'box', frameColor, 0, .936, -.07, .340, .445, .334).castShadow = true;
    mesh(cage, 'beam', metal, 0, .775, 0, .137, .20, .137);
    mesh(cage, 'beam', axleMetal, 0, .684, 0, .143, .062, .143);
    mesh(cage, 'beam', dark, 0, .720, 0, .094, .039, .094);
    mesh(cage, 'beam', rimMetal, 0, 1.117, -.027, .176, .07, .144);
    for (const finY of [.866, .970, 1.07]) mesh(cage, 'box', axleMetal, 0, finY, -.065, .397, .035, .366);
    for (const sideX of [-1, 1]) mesh(cage, 'beam', rimMetal, sideX * .113, .94, .129, .041, .052, .041, across);
    const sight = mesh(cage, 'box', glow, 0, .93, .132, .064, .251, .027);
    sight.name = 'Compressor sight glass';
    batchFittings(cage);
    const endpoint = groupAt(engine, headX, y, pumpZ);
    endpoint.name = index ? 'Copper piston' : 'Brass piston';
    // The piston slides through the pressure seal. Its rod has fixed length and hinges on each end.
    mesh(endpoint, 'beam', axleMetal, 0, .185, 0, .057, .405, .057);
    mesh(endpoint, 'beam', metal, 0, .160, 0, .095, .075, .095);
    mesh(endpoint, 'beam', dark, 0, .180, 0, .097, .022, .097);
    mesh(endpoint, 'beam', rimMetal, 0, 0, 0, .061, .07, .061, across);
    const rod = mesh(engine, 'box', index ? copperMetal : metal, 0, 0, pumpZ, .058, rodLength, .054);
    rod.name = index ? 'Copper connecting rod' : 'Brass connecting rod';
    mesh(rod, 'box', axleMetal, 0, 0, .57, .43, .81, .06);
    return { index, cam, endpoint, rod, pumpZ, headX };
  });

  function turn(angle) {
    drive.rotation.z = angle;
    for (const { index, cam, headX, endpoint, pumpZ, rod } of pumps) {
      const phase = index * Math.PI;
      cam.rotation.z = phase;
      const pinX = x + Math.cos(angle + phase) * camRadius;
      const pinY = y + Math.sin(angle + phase) * camRadius;
      const spread = headX - pinX;
      const lift = Math.sqrt(rodLength ** 2 - spread ** 2);
      endpoint.position.y = pinY + lift;
      rod.position.set((headX + pinX) / 2, pinY + lift / 2, pumpZ);
      rod.quaternion.setFromUnitVectors(up, direction.set(spread, lift, 0).normalize());
    }
  }

  return turn;
}

/** Install the physical generator, its controls, and an arm pose matching the turning grip. */
export function createGeneratorWorkshop(parent, kit) {
  const { mesh, paint } = kit;
  const site = groupAt(parent, center.x, 0, center.z);
  site.name = 'Crank Workshop';
  const { gravel, concrete, grout, coal, iron, dark, green, leather, brass, polished, copper, ceramic, energy, advanced, ember } = colors;
  const metal = machinedMetal(kit, brass);
  const rimMetal = machinedMetal(kit, polished, true);
  const axleMetal = machinedMetal(kit, '#8ca9aa');
  const copperMetal = machinedMetal(kit, copper);
  const steelGreen = paint(green, 0, .18);
  const glow = new THREE.MeshStandardMaterial({ color: energy, emissive: energy, emissiveIntensity: .19, roughness: .22, metalness: .15 });
  const flowColor = new THREE.MeshBasicMaterial({ color: energy });
  const frameColor = paint(iron, 0, .15);
  const creamLamp = paint('#ffe5a0', .32);
  const axleRotation = [Math.PI / 2, 0, 0];

  mesh(site, 'beam', gravel, 0, .039, 0, 3.93, .08, 3.13, [0, Math.PI / 8, 0]);
  mesh(site, 'beam', grout, 0, .077, 0, 3.52, .14, 2.79, [0, Math.PI / 8, 0]);
  mesh(site, 'beam', concrete, 0, .15, 0, 3.41, .065, 2.69, [0, Math.PI / 8, 0]);
  for (let row = 0; row < 4; row++) {
    const columns = [5, 5, 4, 3][row];
    const offset = [0, .25, -.15, -.50][row];
    for (let column = 0; column < columns; column++) {
      const x = (column - (columns - 1) / 2) * .9 + offset;
      mesh(site, 'box', column % 2 ? '#a89f8c' : '#b9af97', x, .185, row * .46 + .94, .88, .025, .435);
    }
  }
  mesh(site, 'box', gravel, -.78, .031, 2.94, 2.88, .065, 1.32);
  mesh(site, 'box', polished, -.78, .201, 2.48, 1.35, .019, .063);
  for (const side of [-1, 1]) {
    const x = side * 2.93;
    mesh(site, 'beam', grout, x, .21, -1.91, .39, .33, .39);
    mesh(site, 'box', frameColor, x, 2.15, -1.91, .33, 3.85, .33).castShadow = true;
    mesh(site, 'box', copper, x, 3.35, -1.91, .41, .22, .40);
    mesh(site, 'box', steelGreen, x, 3.79, -1.08, .18, .20, 2.05).castShadow = true;
    mesh(site, 'box', iron, x, 3.36, -1.28, .19, 1.36, .19, [.81, 0, 0]);
    mesh(site, 'box', coal, x, 3.42, -.19, .49, .15, .49);
    mesh(site, 'beam', creamLamp, x, 3.21, -.19, .17, .32, .17);
    mesh(site, 'beam', coal, x, 3.025, -.19, .21, .079, .21);
  }
  mesh(site, 'box', frameColor, 0, 3.88, -1.91, 6.32, .26, .33).castShadow = true;
  mesh(site, 'box', steelGreen, 0, 4.24, -1.42, 6.47, .18, 1.35, [-.23, 0, 0]).castShadow = true;
  mesh(site, 'box', green, 0, 4.24, -.52, 6.47, .18, 1.11, [.30, 0, 0]).castShadow = true;
  mesh(site, 'box', coal, 0, 4.46, -.96, 6.5, .13, .18);
  // Open sides keep the moving gears and player visible from the path.
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(3.83, .96), workshopSign());
  sign.position.set(0, 4.38, .28);
  site.add(sign);
  mesh(site, 'box', leather, 0, 4.38, .211, 3.96, 1.035, .12).castShadow = true;
  for (const side of [-1, 1]) mesh(site, 'beam', steelGreen, side * 1.34, 4.15, -.28, .042, .60, .042, [1.18, 0, 0]);

  const engine = groupAt(site, 0, 0, 0);
  engine.name = 'Crank Generator';
  const plinth = new THREE.Mesh(casingGeometry(kit), steelGreen);
  plinth.position.set(-.09, .40, -.18);
  plinth.scale.set(1.04, .34, 6.45);
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  engine.add(plinth);
  mesh(engine, 'box', green, -.17, 1.13, -.24, 3.08, 1.40, 1.79).castShadow = true;
  mesh(engine, 'box', dark, -.20, 1.16, .72, 2.85, 1.19, .32);
  const cap = new THREE.Mesh(casingGeometry(kit), frameColor);
  cap.position.set(-.20, 1.87, -.25);
  cap.scale.set(1.02, .16, 6.78);
  cap.castShadow = true;
  cap.receiveShadow = true;
  engine.add(cap);
  for (const x of [-1.48, 1.16]) {
    mesh(engine, 'box', metal, x, 1.12, .735, .105, 1.2, .125);
    for (const y of [.64, 1.62]) mesh(engine, 'beam', axleMetal, x, y, .82, .08, .08, .08, axleRotation);
  }
  mesh(engine, 'box', copperMetal, -.20, .67, .93, 2.70, .13, .11);
  for (const side of [-1, 1]) {
    const rail = groupAt(engine, side * 1.55 - .18, .6, -.22);
    mesh(rail, 'box', axleMetal, 0, -.01, 0, .125, .13, 2.2);
    for (const z of [-.85, -.31, .23, .78]) {
      mesh(rail, 'beam', dark, 0, .068, z, .070, .041, .070);
      mesh(rail, 'box', rimMetal, 0, .094, z, .063, .018, .025, [0, Math.PI / 4, 0]);
    }
    batchFittings(rail);
  }
  for (let index = 0; index < 7; index++) {
    mesh(engine, 'box', iron, -1.15 + index * .29, .38, .94, .18, .09, .09, [0, 0, -.35]);
  }

  const large = makeGear(engine, kit, { ...wheelCenter, z: 1.007, radius: .638, teeth: 16, metal, hub: axleMetal, spokes: 5 });
  const small = makeGear(engine, kit, { x: .08, y: 1.52, z: 1.007, radius: .389, teeth: 10, metal: axleMetal, hub: rimMetal });
  const distribution = makeGear(engine, kit, { ...outputCenter, z: 1.007, radius: .313, teeth: 8, metal: copperMetal, hub: axleMetal, spokes: 3 });
  large.name = 'Primary gear';
  small.name = 'Counter gear';
  distribution.name = 'Energy gear';
  const inputShaft = groupAt(engine, wheelCenter.x, wheelCenter.y, .995);
  inputShaft.name = 'Crank drive shaft';
  mesh(inputShaft, 'beam', axleMetal, 0, 0, -.075, .121, 1.03, .121, axleRotation);
  mesh(inputShaft, 'box', rimMetal, .092, 0, .20, .044, .076, .35);
  const bearings = groupAt(engine, wheelCenter.x, wheelCenter.y, .831);
  mesh(bearings, 'ring', rimMetal, 0, 0, -.06, .211, .211, .75);
  mesh(bearings, 'beam', copperMetal, 0, 0, -.06, .208, .18, .208, axleRotation);
  const turnPumps = createOutputPumps(engine, kit, { axleMetal, metal, rimMetal, copperMetal, frameColor, dark, glow });
  const handWheel = groupAt(engine, wheelCenter.x, wheelCenter.y, wheelCenter.z);
  handWheel.name = 'Mechanical crank';
  mesh(handWheel, 'beam', axleMetal, 0, 0, .095, .19, .32, .19, axleRotation);
  mesh(handWheel, 'ring', rimMetal, 0, 0, .13, .446, .446, .85).castShadow = true;
  for (let index = 0; index < 3; index++) {
    const angle = index * tau / 3;
    mesh(handWheel, 'box', rimMetal, Math.cos(angle) * .206, Math.sin(angle) * .206, .13, .428, .065, .068, [0, 0, angle]);
  }
  mesh(handWheel, 'beam', copperMetal, gripOrbit, 0, .28, .073, .30, .073, axleRotation);
  const grip = mesh(handWheel, 'beam', leather, gripOrbit, 0, gripDepth - .075, .096, .214, .096, axleRotation);
  grip.name = 'Crank grip';
  mesh(handWheel, 'beam', rimMetal, gripOrbit, 0, gripDepth + .025, .115, .055, .115, axleRotation);
  mesh(engine, 'beam', axleMetal, braceGrip.x, braceGrip.y, 1.27, .064, .74, .064, axleRotation);
  const brace = mesh(engine, 'beam', leather, braceGrip.x, braceGrip.y, braceGrip.z, .087, .23, .087, axleRotation);
  brace.name = 'Crank brace grip';
  mesh(engine, 'beam', copperMetal, braceGrip.x, braceGrip.y, braceGrip.z + .12, .104, .058, .104, axleRotation);

  const energyColumn = groupAt(site, -.13, 2.05, -.50);
  mesh(energyColumn, 'beam', copperMetal, 0, .076, 0, .86, .25, .86);
  mesh(energyColumn, 'beam', dark, 0, .218, 0, .75, .14, .75);
  mesh(energyColumn, 'beam', axleMetal, 0, 1.07, 0, .76, .18, .76);
  mesh(energyColumn, 'beam', copperMetal, 0, 1.22, 0, .53, .16, .53);
  mesh(energyColumn, 'gem', glow, 0, 1.49, 0, .22, .47, .22, [.09, .3, -.09]);
  const core = groupAt(energyColumn, 0, .65, 0);
  mesh(core, 'gem', glow, 0, .04, 0, .35, .57, .35, [.15, -.14, -.20]);
  mesh(core, 'gem', glow, -.28, -.071, .20, .14, .33, .14, [0, -.3, .38]);
  mesh(core, 'gem', glow, .26, -.09, -.11, .16, .33, .17, [.18, .8, -.45]);
  for (let index = 0; index < 6; index++) {
    const angle = index / 6 * tau;
    mesh(energyColumn, 'beam', rimMetal, Math.cos(angle) * .65, .66, Math.sin(angle) * .65, .055, .93, .055);
  }
  batchFittings(energyColumn);

  const canisters = groupAt(site, 2.20, 0, .10);
  mesh(canisters, 'beam', gravel, 0, .223, 0, .74, .23, .67);
  mesh(canisters, 'beam', iron, 0, .80, 0, .49, 1.25, .48);
  mesh(canisters, 'beam', copperMetal, 0, 1.44, 0, .54, .16, .54);
  mesh(canisters, 'beam', ceramic, 0, 1.73, 0, .36, .49, .36);
  mesh(canisters, 'ring', glow, 0, 1.72, 0, .382, .382, .42, axleRotation);
  mesh(canisters, 'beam', rimMetal, 0, 1.97, 0, .40, .11, .40);
  const conduitPaths = [
    [[.52, 2.36, -.61], [.97, 2.41, -.62], [1.57, 2.65, -.59], [2.15, 2.61, -.33], [2.20, 2.24, .06], [2.20, 2.02, .10]],
    [[-.8, 2.32, -.62], [-1.40, 2.34, -.61], [-1.90, 2.20, -.51], [-2.04, 1.44, -.42], [-1.56, 1.22, -.29]],
    [[.465, 2.90, 1.32], [.46, 3.02, 1.19], [.28, 2.96, .84], [.18, 2.82, .36], [.27, 2.72, -.18]],
    [[.955, 2.90, 1.51], [.98, 3.02, 1.27], [1.09, 2.94, .97], [1.15, 2.72, .47], [1.39, 2.59, -.29]]
  ];
  const circulation = conduitPaths.map((points, index) => {
    const small = index > 1;
    tube(site, copperMetal, points, small ? .048 : .087);
    const strip = points.map(([x, y, z]) => [x, y + .038, z + .058]);
    const curve = tube(site, glow, strip, small ? .019 : .033);
    const pulses = Array.from({ length: small ? 2 : 3 }, (_, segment) => {
      const scale = (small ? .054 : .083) * (1 - .17 * segment);
      const pulse = mesh(site, 'bead', flowColor, 0, 0, 0, scale, scale, scale);
      pulse.name = 'Charge flowing through conduit';
      return pulse;
    });
    return { curve, pulses };
  });
  const regulator = groupAt(site, 1.66, 1.40, 1.09);
  mesh(regulator, 'box', coal, 0, 0, 0, .51, .93, .21, [-.15, 0, 0]);
  const gauge = Array.from({ length: 8 }, (_, index) => mesh(regulator, 'box', iron, 0, -.33 + index * .091, .122, .31, .064, .07));
  const dial = groupAt(regulator, 0, .66, .08);
  mesh(dial, 'beam', dark, 0, 0, 0, .231, .145, .231, axleRotation);
  mesh(dial, 'beam', ceramic, 0, 0, .080, .190, .031, .190, axleRotation);
  mesh(dial, 'ring', rimMetal, 0, 0, .094, .212, .212, .34);
  for (let cell = 0; cell <= 6; cell++) {
    const mark = -2.2 + 4.4 / 6 * cell;
    mesh(dial, 'box', cell >= 5 ? copper : coal, -Math.sin(mark) * .150, Math.cos(mark) * .150, .106,
      .010, .026, .008, [0, 0, mark]);
  }
  const needle = groupAt(dial, 0, 0, .118);
  needle.name = 'Charge pressure indicator';
  mesh(needle, 'box', copperMetal, 0, .049, 0, .024, .173, .013);
  mesh(dial, 'beam', axleMetal, 0, 0, .126, .032, .040, .032, axleRotation);
  batchFittings(dial);
  mesh(site, 'beam', dark, -2.07, .23, -.26, .52, .22, .52);
  const backupCore = groupAt(site, -2.07, 0, -.26);
  mesh(backupCore, 'beam', axleMetal, 0, .70, 0, .37, .72, .37);
  mesh(backupCore, 'beam', copperMetal, 0, 1.07, 0, .43, .15, .43);
  mesh(backupCore, 'gem', glow, 0, 1.40, 0, .22, .65, .23, [.06, .02, .09]);
  const emberHousing = groupAt(backupCore, 0, 1.57, 0);
  mesh(emberHousing, 'ring', rimMetal, 0, .10, 0, .40, .40, .56, [.65, .72, -.25]);
  mesh(emberHousing, 'ring', glow, 0, .10, 0, .45, .45, .55, [1.59, -.34, .63]);
  mesh(emberHousing, 'gem', glow, 0, .72, 0, .096, .19, .096);
  batchFittings(engine);
  batchFittings(site);
  const up = new THREE.Vector3(0, 1, 0);
  const axis = new THREE.Vector3();
  const shoulder = new THREE.Vector3();
  const wrist = new THREE.Vector3();
  const gripPoint = new THREE.Vector3();
  const sleeveRotation = new THREE.Quaternion();
  const armRest = new WeakMap();
  let pose = 0;
  let angle = .42;
  let turning = 0;
  let lit = 0;
  let indicatedCharge = 0;
  let lastTier = null;
  let filledCells = -1;

  function adjustPose(traveler, dt, active) {
    if (!traveler?.userData.arms) return;
    pose = THREE.MathUtils.damp(pose, Number(active), 12, dt);
    if (pose < .002) pose = 0;
    for (const { side, sleeve, hand } of traveler.userData.arms) {
      let rest = armRest.get(sleeve);
      if (!rest) {
        rest = { p: sleeve.position.clone(), q: sleeve.quaternion.clone(), s: sleeve.scale.clone(), hand: hand.position.clone() };
        armRest.set(sleeve, rest);
      }
      if (!pose && !active) {
        sleeve.position.copy(rest.p);
        sleeve.quaternion.copy(rest.q);
        sleeve.scale.copy(rest.s);
        hand.position.copy(rest.hand);
        continue;
      }
      shoulder.set(side * .34, 1.26, .045);
      (side === 1 ? grip : brace).getWorldPosition(gripPoint);
      wrist.copy(traveler.worldToLocal(gripPoint));
      axis.copy(wrist).sub(shoulder).clampLength(.08, .90);
      sleeveRotation.setFromUnitVectors(up, wrist.copy(axis).normalize());
      sleeve.quaternion.copy(rest.q).slerp(sleeveRotation, pose);
      sleeve.position.copy(rest.p).lerp(wrist.copy(shoulder).addScaledVector(axis, .43), pose);
      sleeve.scale.copy(rest.s);
      sleeve.scale.y = THREE.MathUtils.lerp(rest.s.y, axis.length() * .52, pose);
      hand.position.copy(rest.hand).lerp(wrist.copy(shoulder).add(axis), pose);
    }
  }

  function update(dt, { active = false, ratio = 0, tier = 1, rate = 8, animate = true, reducedMotion = false } = {}, traveler) {
    const speed = Number.isFinite(rate) ? Math.sqrt(Math.max(rate, 0) / 8) : 1;
    const motion = animate && !reducedMotion;
    const running = active && motion;
    turning = THREE.MathUtils.damp(turning, running ? THREE.MathUtils.clamp(speed, .85, 3.4) * 3 : 0, 7, dt);
    if (!motion || !running && turning < .008) turning = 0;
    angle = (angle + turning * dt) % (tau * 5);
    large.rotation.z = angle;
    small.rotation.z = -angle * 16 / 10 + .18;
    distribution.rotation.z = angle * 16 / 8 + .27;
    inputShaft.rotation.z = angle;
    handWheel.rotation.z = angle;
    turnPumps(distribution.rotation.z);
    core.rotation.y = (core.rotation.y + turning * dt * .61) % tau;
    emberHousing.rotation.y = core.rotation.y;
    if (tier !== lastTier) {
      lastTier = tier;
      glow.color.set(tier >= 3 ? ember : tier >= 2 ? advanced : energy);
      glow.emissive.copy(glow.color);
      flowColor.color.copy(glow.color);
      backupCore.visible = tier >= 2;
      emberHousing.visible = tier >= 3;
    }
    lit = THREE.MathUtils.damp(lit, Number(active), 5, dt);
    glow.emissiveIntensity = .21 + lit * .48;
    for (let index = 0; index < circulation.length; index++) {
      const { curve, pulses } = circulation[index];
      for (const [segment, pulse] of pulses.entries()) {
        pulse.visible = running;
        if (running) curve.getPointAt((angle / tau * 6 + index * .41 + segment / pulses.length) % 1, pulse.position);
      }
    }
    const charge = THREE.MathUtils.clamp(ratio, 0, 1);
    indicatedCharge = motion ? THREE.MathUtils.damp(indicatedCharge, charge, 7.5, dt) : charge;
    needle.rotation.z = 2.2 - 4.4 * indicatedCharge;
    const cells = Math.round(charge * gauge.length);
    if (cells !== filledCells) {
      filledCells = cells;
      gauge.forEach((cell, index) => { cell.material = index < cells ? glow : frameColor; });
    }
    const nearHandle = traveler && Math.hypot(traveler.position.x - GENERATOR_SITE.x, traveler.position.z - GENERATOR_SITE.z) < .72;
    adjustPose(traveler, dt, active && nearHandle);
  }

  update(0);
  return {
    target: { ...GENERATOR_SITE, type: 'generator', group: site },
    floorHeight(x, z) {
      const pavedRadius = Math.hypot((x - center.x) / 3.43, (z - center.z) / 2.69);
      return .198 * THREE.MathUtils.clamp((1.025 - pavedRadius) / .105, 0, 1);
    },
    obstacles: [{ x: center.x - .08, z: center.z - .43, radius: 1.46 },
      { x: center.x - 2.93, z: center.z - 1.91, radius: .28 },
      { x: center.x + 2.93, z: center.z - 1.91, radius: .28 },
      { x: center.x + 2.2, z: center.z + .10, radius: .70 },
      { x: center.x - 2.07, z: center.z - .26, radius: .52 }],
    update
  };
}
