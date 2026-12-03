import * as THREE from './vendor/three/three.module.min.js';

const sides = [-1, 1];
const loop = Math.PI * 2;
const positive = value => Math.max(0, value);
const { smoothstep } = THREE.MathUtils;

function joint(parent, x, y, z) {
  const node = new THREE.Group();
  node.position.set(x, y, z);
  parent.add(node);
  return node;
}

function profile(kit, key, crossSections) {
  if (kit.geometries[key]) return key;
  const columns = 16;
  const points = [], uv = [], faces = [];
  crossSections.forEach(([back, up, width, height], row) => {
    for (let index = 0; index <= columns; index++) {
      const angle = index * loop / columns;
      points.push(width * Math.cos(angle), up + height * Math.sin(angle), back);
      uv.push(index / columns, row / (crossSections.length - 1));
      if (!index || !row) continue;
      const a = row * (columns + 1) + index;
      const b = a - columns - 1;
      faces.push(b - 1, b, a, b - 1, a, a - 1);
    }
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(faces);
  geometry.computeVertexNormals();
  kit.geometries[key] = geometry;
  return key;
}

function frog(kit, container, p) {
  const body = joint(container, 0, 0, 0);
  const head = joint(body, 0, .68, .21);
  const pigment = kit.paint(p.hue.clone().multiplyScalar(.69), 0, .05, 'soft');
  const pearl = kit.paint(p.hue.clone().lerp(new THREE.Color('#ffe9be'), .73), 0, 0, 'soft');
  const chest = kit.paint(p.hue.clone().lerp(new THREE.Color('#ef9d64'), .57), 0, 0, 'soft');
  const gleam = kit.paint(p.hue.clone().lerp(new THREE.Color('#f1c6e7'), .63), .035, .06, 'polished');
  const eyelid = kit.paint(p.hue.clone().lerp(new THREE.Color('#d1a6de'), .48), 0, .04, 'soft');
  const torso = profile(kit, 'plumhop-torso', [[-.61,.46,.013,.009],[-.52,.44,.30,.25],[-.32,.49,.47,.34],
    [-.09,.55,.49,.38],[.13,.54,.38,.32],[.30,.57,.24,.22],[.43,.62,.011,.009]]);
  kit.mesh(body, torso, p.shell, 0, 0, 0, 1, 1, 1).castShadow = true;
  const face = profile(kit, 'plumhop-face', [[-.37,.03,.015,.011],[-.28,.14,.32,.23],[-.06,.09,.47,.28],
    [.19,.01,.47,.24],[.33,-.03,.36,.15],[.46,-.07,.17,.09],[.48,-.07,.015,.011]]);
  kit.mesh(head, face, p.shell, 0, 0, 0, 1, 1, 1).castShadow = true;
  kit.mesh(head, 'soft', pearl, 0, -.15, .32, .307, .102, .137, [.13, 0, 0]);
  const throat = kit.mesh(head, 'soft', chest, 0, -.207, .126, .255, .104, .237, [-.22, 0, 0]);
  for (const side of sides) {
    kit.mesh(head, 'soft', p.shell, side * .29, .21, .12, .177, .175, .148);
    const brow = profile(kit, 'plumhop-scored-brow', [[-.13, 0, .008, .009], [-.081, .013, .078, .032],
      [.023, .012, .093, .023], [.08, -.003, .021, .009], [.099, -.008, .004, .004]]);
    kit.mesh(head, brow, eyelid, side * .301, .337, .177, 1.13, 1.1, 1.12, [-.15, side * .26, side * -.24]);
    kit.mesh(head, 'bead', pigment, side * .093, -.013, .437, .022, .014, .019);
    kit.mesh(head, 'soft', chest, side * .324, -.067, .324, .09, .03, .027, [0, side * .38, 0]);
    for (let i = 0; i < 4; i++) {
      const x = side * (.33 + .027 * (i % 2));
      const z = -.40 + i * .13;
      kit.mesh(body, 'bead', chest, x, .75 - i * .017, z, .043 - i * .004, .022, .055, [.17, .2, .2 * side]);
      kit.mesh(body, 'bead', gleam, x - side * .057, .81 - i * .013, z - .039,
        .030 - i * .003, .011, .037 - i * .005, [.09, .16 * side, .1]);
    }
  }
  p.eyes(head, kit, p.hue, .292, .233, .251, .086, 1.13);
  const legs = sides.flatMap(side => [true, false].map(hind => {
    const hip = joint(body, side * (hind ? .405 : .32), hind ? .34 : .37, hind ? -.37 : .285);
    kit.mesh(hip, 'soft', p.shell, 0, -.079, hind ? .049 : -.023, hind ? .198 : .084,
      hind ? .151 : .119, hind ? .249 : .10, [hind ? -.22 : .12, 0, side * .12]);
    const ankle = joint(hip, side * .021, -.18, hind ? -.10 : .027);
    kit.mesh(ankle, 'soft', pigment, 0, -.085, .059, hind ? .12 : .070, .10, hind ? .162 : .11, [-.45, 0, side * .18]);
    for (let finger = -1; finger <= 1; finger++) {
      kit.mesh(ankle, 'soft', p.shell, finger * .057, -.137, .158, .035, .027, .105 - Math.abs(finger) * .015,
        [0, finger * .32, 0]);
      kit.mesh(ankle, 'bead', chest, finger * .077, -.143, .238 - Math.abs(finger) * .019, .040, .028, .038);
    }
    return { hip, ankle, side, hind };
  }));
  return { type: 'plumhop', body, head, throat, legs, handlesRootMotion: true, y: .56, z: -.20, scale: .69, stride: .2 };
}

function foil(kit, name, side, width, length, outline) {
  const key = `${name}-${side}`;
  if (kit.geometries[key]) return key;
  const vertices = [], colors = [], uv = [], faces = [];
  const rows = 18, columns = 14, stride = columns + 1;
  const primary = name.includes('front');
  for (let row = 0; row <= rows; row++) {
    const along = row / rows;
    const span = outline(along) * width;
    for (let column = 0; column <= columns; column++) {
      const across = column / columns;
      const arc = Math.sin(across * Math.PI);
      vertices.push(side * length * along, .148 * arc * Math.sin(along * Math.PI) + .12 * along,
        .33 * length * along - across * span);
      uv.push(along, across);
      const edge = Math.min(across, 1 - across);
      const vein = .12 * Math.cos((along * 3.7 + across * 1.8) * Math.PI) ** 12 * arc;
      const border = smoothstep(edge, .05, .17);
      const distance = Math.hypot((along - (primary ? .66 : .56)) * 4, (across - .44) * 3.2);
      const halo = (1 - smoothstep(Math.abs(distance - .58), .03, .19)) * border;
      const iris = (1 - smoothstep(distance, .22, .43)) * border;
      const shade = .50 + .39 * border + vein - .33 * iris;
      colors.push(shade + .27 * halo, shade * (.90 + across * .16) + .09 * halo, shade + .18 * halo);
      if (!row || !column) continue;
      const i = row * stride + column;
      faces.push(i - stride - 1, i - stride, i, i - stride - 1, i, i - 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(faces);
  geometry.computeVertexNormals();
  kit.geometries[key] = geometry;
  return key;
}

function moth(kit, container, p) {
  const body = joint(container, 0, .21, 0);
  const head = joint(body, 0, .70, .27);
  const tail = joint(body, 0, .51, -.20);
  const shade = kit.paint(p.hue.clone().multiplyScalar(.54), 0, .08, 'soft');
  const down = kit.paint(p.hue.clone().lerp(new THREE.Color('#fce8bb'), .58), 0, 0, 'soft');
  const mark = p.accent;
  const abdomen = profile(kit, 'kiteroot-abdomen', [[-.48,.0,.015,.01],[-.38,.011,.134,.095],[-.19,.0,.181,.138],
    [.07,.015,.183,.165],[.28,.035,.133,.133],[.37,.039,.015,.01]]);
  kit.mesh(tail, abdomen, p.shell, 0, 0, 0, 1, 1, 1).castShadow = true;
  const thorax = profile(kit, 'kiteroot-thorax', [[-.37,.51,.015,.01],[-.24,.59,.22,.23],[-.03,.61,.26,.257],
    [.18,.65,.23,.215],[.37,.68,.015,.02]]);
  kit.mesh(body, thorax, p.shell, 0, 0, 0, 1, 1, 1).castShadow = true;
  const mask = profile(kit, 'kiteroot-mask', [[-.19,.0,.015,.01],[-.12,.04,.183,.165],[.04,.055,.246,.197],
    [.18,.01,.194,.152],[.26,-.026,.119,.083],[.30,-.030,.015,.01]]);
  kit.mesh(head, mask, p.shell, 0, 0, 0, 1, 1, 1);
  kit.mesh(head, 'soft', down, 0, -.039, .222, .146, .082, .052);
  p.eyes(head, kit, p.hue, .143, .065, .210, .065, 1.24);
  for (let index = 0; index < 9; index++) {
    const a = index * loop / 9;
    kit.mesh(body, 'soft', down, Math.sin(a) * .199, .61 + Math.cos(a) * .19, .264,
      .065, .123, .102, [.24, .12, -a]);
  }
  const tintKey = 'kiteroot-wing:' + p.shell.id;
  if (!kit.materials.has(tintKey)) {
    const wing = p.shell.clone();
    wing.side = THREE.DoubleSide;
    wing.vertexColors = true;
    wing.roughness = .51;
    kit.materials.set(tintKey, wing);
  }
  const membrane = kit.materials.get(tintKey);
  const wings = sides.flatMap(side => [true, false].map(primary => {
    const shoulder = joint(body, .165 * side, .64 - (primary ? .02 : .064), primary ? .128 : -.14);
    const hinge = joint(shoulder, (primary ? .48 : .39) * side, 0, primary ? -.095 : -.115);
    const length = primary ? .61 : .43;
    const width = primary ? .59 : .50;
    const outline = t => Math.max(.012, Math.sin(Math.PI * t ** .72)) ** .76;
    for (const [host, suffix, ratio] of [[shoulder, 'root', .86], [hinge, 'tip', 1]]) {
      const shape = foil(kit, 'kiteroot-' + (primary ? 'front-' : 'hind-') + suffix, side, width * ratio, length * ratio, outline);
      kit.mesh(host, shape, membrane, 0, 0, 0, 1, 1, 1).castShadow = true;
      kit.mesh(host, 'soft', mark, .24 * ratio * side, .123, -.20, .123 * ratio, .023, .076, [0, -.39 * side, 0]);
      kit.mesh(host, 'soft', shade, .25 * ratio * side, .138, -.18, .047 * ratio, .019, .038, [0, -.39 * side, 0]);
    }
    return { side, primary, shoulder, hinge };
  }));
  const feelers = sides.map(side => {
    const root = joint(head, side * .104, .198, .047);
    const curve = new THREE.CatmullRomCurve3([[0,0,0],[side*.114,.14,-.026],[side*.191,.248,.011],
      [side*.244,.287,.14]].map(it => new THREE.Vector3(...it)));
    const key = 'kiteroot-feeler-' + side;
    kit.geometries[key] ||= new THREE.TubeGeometry(curve, 11, .017, 6, false);
    kit.mesh(root, key, shade, 0, 0, 0, 1, 1, 1);
    kit.mesh(root, 'bead', mark, side * .245, .29, .143, .052, .047, .063, [.64, 0, -.40 * side]);
    return root;
  });
  const tarsi = sides.flatMap(side => [0, 1, 2].map(index => {
    const base = joint(body, side * .16, .515 - index * .025, .17 - index * .23);
    kit.mesh(base, 'beam', shade, side * .082, -.095, .007, .030, .25, .033, [.29, 0, side * .58]);
    const ankle = joint(base, side * .139, -.187, .038);
    kit.mesh(ankle, 'beam', shade, side * .010, -.073, .031, .024, .18, .024, [-.37, 0, -.21 * side]);
    kit.mesh(ankle, 'bead', down, side * .024, -.146, .066, .035, .035, .059);
    return { base, ankle, side, index };
  }));
  return { type: 'kiteroot', body, head, wings, feelers, tarsi, tail, handlesRootMotion: true,
    y: .62, z: -.17, scale: .59, stride: .17, airflow: 0 };
}

export const gardenStarterModels = Object.freeze({ plumhop: frog, kiteroot: moth });

export function animateGardenStarter(rig, time, phase, cues) {
  const { reducedMotion, activity = 0, pace = activity * 5, turn = 0, travel, scale = 1, working,
    strikeAge, celebration, greeting, dt = 1 / 30 } = cues;
  const step = reducedMotion ? 0 : THREE.MathUtils.smoothstep(pace, .15, 3.2);
  const impact = !reducedMotion && strikeAge >= 0 && strikeAge < .36 ? Math.sin(Math.PI * strikeAge / .36) : 0;
  const cheer = reducedMotion ? 0 : celebration * .70 + greeting * .51;
  const idle = reducedMotion ? 0 : Math.sin(time * 1.9 + phase);
  const run = reducedMotion ? 0 : THREE.MathUtils.smoothstep(pace, 3.2, 6.4);
  const progress = travel === undefined ? time * 5.3 + phase : travel / (.81 * Math.max(1, scale)) * loop;
  if (rig.type === 'plumhop') {
    const leap = step * positive(Math.sin(progress)) ** 1.6;
    rig.motionState = impact ? 'attacking' : step > .12 ? run > .5 ? 'running' : 'walking' : cheer ? 'greeting' : 'resting';
    rig.body.position.y = leap * (.10 + .15 * run) + impact * .13 + cheer * .095;
    rig.body.rotation.x = leap * -.18 + impact * .31;
    rig.body.rotation.z = step * turn * .018;
    rig.head.rotation.x = .056 * idle - impact * .32 + cheer * .16;
    rig.head.rotation.y = (working ? .04 : .13) * idle;
    rig.throat.scale.y = .104 * (1 + .18 * idle - impact * .15);
    for (const { hip, ankle, side, hind } of rig.legs) {
      const phase = progress + (hind ? Math.PI / 2 : -Math.PI / 2) + side * .13 * (1 - run);
      const stroke = Math.sin(phase) * step;
      hip.rotation.x = stroke * (hind ? .55 : .46) + impact * (hind ? -.42 : .18);
      hip.rotation.z = (hind ? .12 : .06) * side * (stroke + cheer);
      ankle.rotation.x = positive(stroke) * -.92 + impact * .36;
    }
    return;
  }
  const wantsFlight = step > .12 || impact > 0 || cheer > 0;
  rig.airflow = reducedMotion ? 0 : THREE.MathUtils.damp(rig.airflow, Number(wantsFlight), wantsFlight ? 9 : 6, Math.min(.12, dt));
  const flying = rig.airflow;
  const flutter = reducedMotion ? 0 : Math.sin(time * (11 + 2.4 * run) + phase);
  rig.motionState = impact ? 'attacking' : wantsFlight ? 'flying' : flying > .12 ? 'landing' : 'hovering';
  rig.body.position.y = .21 + .31 * flying + idle * (.034 + .041 * flying) - .081 * impact + .11 * cheer;
  rig.body.rotation.x = flying * (.14 + .16 * run) + impact * .19;
  rig.body.rotation.z = -turn * flying * .037 + cheer * .14 * idle;
  rig.head.rotation.y = idle * .13 - turn * .04 * flying;
  rig.head.rotation.x = -.09 * idle + .20 * impact;
  rig.tail.rotation.x = .10 * idle - .22 * flying;
  rig.tail.rotation.y = .13 * idle - .05 * turn * flying;
  for (const { side, primary, shoulder, hinge } of rig.wings) {
    const stroke = primary ? flutter : .74 * flutter + .18 * idle;
    shoulder.rotation.z = side * (.20 + stroke * (.17 + .40 * flying) - .22 * impact);
    shoulder.rotation.x = -(.16 + .26 * flying) * stroke;
    shoulder.rotation.y = .11 * side * (primary ? 1 : -1) + .12 * flying * side * idle;
    hinge.rotation.z = side * (-.16 + stroke * (.12 + .26 * flying));
    hinge.rotation.y = -.13 * side * stroke * flying;
  }
  for (const [index, feeler] of rig.feelers.entries()) {
    feeler.rotation.x = .13 * idle + .32 * flying - .23 * impact;
    feeler.rotation.z = .16 * idle * sides[index];
  }
  for (const { base, ankle, side, index } of rig.tarsi) {
    base.rotation.x = .67 * flying + .15 * impact + idle * .07 * (index % 2 ? side : -side);
    ankle.rotation.x = -.49 * flying + .13 * impact;
  }
}
