import * as THREE from './vendor/three/three.module.min.js';
import { petForm } from './pet-forms.js?v=20261207-1';

const sides = [-1, 1];
const tau = Math.PI * 2;
const { clamp, lerp, smoothstep } = THREE.MathUtils;

function joint(parent, x = 0, y = 0, z = 0) {
  const pivot = new THREE.Group();
  pivot.position.set(x, y, z);
  parent.add(pivot);
  return pivot;
}

const coatPatterns = {
  'twig-torso': (along, angle) => {
    const back = Math.max(0, Math.sin(angle));
    const guard = Math.cos(along * 29 - 4 * Math.cos(angle * 5)) ** 4;
    return [1 - .06 * back, 1 - .23 * back - .10 * guard, 1 - .31 * back - .09 * guard];
  },
  'twig-brow-and-snout': (along, angle) => {
    const bridge = smoothstep(Math.sin(angle), .48, .92) * smoothstep(along, .20, .72);
    return [1 - .03 * bridge, 1 - .19 * bridge, 1 - .26 * bridge];
  },
  'twig-plume': (along, angle) => {
    const stroke = Math.sin(along * 27 + 4 * Math.cos(angle * 3)) ** 2;
    return [1, .84 + .12 * stroke, .67 + .24 * stroke];
  },
  'moss-cat-torso': (along, angle) => {
    const stripes = smoothstep(Math.sin(along * 36 + .9 * Math.cos(angle * 4)), .44, .92);
    const cool = stripes * smoothstep(Math.sin(angle), -.23, .58);
    return [1 - .30 * cool, 1 - .17 * cool, 1 - .12 * cool];
  },
  'moss-feline-head': (along, angle) => {
    const crown = smoothstep(Math.sin(angle), .46, .95) * (1 - along * .32);
    return [1 - .24 * crown, 1 - .10 * crown, 1 - .19 * crown];
  },
  'sundrop-bear-torso': (along, angle) => {
    const fin = .5 + .5 * Math.sin(along * 32 + angle * 2);
    const back = smoothstep(Math.sin(angle), .03, 1);
    return [1 - .08 * fin, .89 - .25 * back - .07 * fin, .83 - .29 * back];
  }
};

function tinted(kit, material) {
  const key = 'painted-land:' + material.id;
  if (!kit.materials.has(key)) {
    const custom = material.clone();
    custom.vertexColors = true;
    kit.materials.set(key, custom);
  }
  return kit.materials.get(key);
}

// Separate silhouettes for the throat, muzzle and haunches, with UV space for surface relief.
function loft(kit, host, material, name, rings, segments = 16) {
  const coat = coatPatterns[name];
  kit.geometries[name] ||= (() => {
    const positions = [], uv = [], faces = [], colors = [];
    const rows = (rings.length - 1) * 3;
    const spine = new THREE.CatmullRomCurve3(rings.map(([z, y, width]) => new THREE.Vector3(z, y, width)), false, 'catmullrom', .35);
    const shape = new THREE.CatmullRomCurve3(rings.map(([z, , , height, taper = 1]) => new THREE.Vector3(z, height, taper)), false, 'catmullrom', .35);
    for (let row = 0; row <= rows; row++) {
      const along = row / rows;
      const { x: z, y, z: width } = spine.getPoint(along);
      const { y: height, z: taper } = shape.getPoint(along);
      for (let col = 0; col <= segments; col++) {
        const angle = col * tau / segments;
        const sine = Math.sin(angle), cosine = Math.cos(angle);
        positions.push(Math.sign(cosine) * Math.abs(cosine) ** taper * Math.max(.001, width),
          y + Math.sign(sine) * Math.abs(sine) ** taper * Math.max(.001, height), z);
        uv.push(col / segments, along);
        if (coat) colors.push(...coat(along, angle));
        if (!row || !col) continue;
        const index = row * (segments + 1) + col;
        const prior = index - segments - 1;
        faces.push(prior - 1, prior, index - 1, prior, index, index - 1);
      }
    }
    const geometry = indexed(positions, uv, faces);
    if (coat) geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    const normals = geometry.attributes.normal;
    const start = new THREE.Vector3(), end = new THREE.Vector3();
    for (let row = 0; row <= rows; row++) {
      const index = row * (segments + 1);
      start.fromBufferAttribute(normals, index).add(end.fromBufferAttribute(normals, index + segments)).normalize();
      normals.setXYZ(index, ...start);
      normals.setXYZ(index + segments, ...start);
    }
    return geometry;
  })();
  const mesh = kit.mesh(host, name, coat ? tinted(kit, material) : material, 0, 0, 0, 1, 1, 1);
  mesh.name = name;
  mesh.castShadow = true;
  return mesh;
}

function indexed(positions, uv, faces) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(faces);
  geometry.computeVertexNormals();
  return geometry;
}

function blade(kit, host, name, material, rings) {
  kit.geometries[name] ||= (() => {
    const positions = [], uv = [], faces = [];
    const segments = 12;
    for (const [row, [y, x, z, width, weight]] of rings.entries()) {
      for (let col = 0; col <= segments; col++) {
        const angle = col * tau / segments;
        positions.push(x + Math.cos(angle) * width, y, z + Math.sin(angle) * weight);
        uv.push(col / segments, row / (rings.length - 1));
        if (!row || !col) continue;
        const index = row * (segments + 1) + col;
        const prior = index - segments - 1;
        faces.push(prior - 1, index - 1, prior, prior, index - 1, index);
      }
    }
    return indexed(positions, uv, faces);
  })();
  const mesh = kit.mesh(host, name, material, 0, 0, 0, 1, 1, 1);
  mesh.name = name;
  mesh.castShadow = true;
  return mesh;
}

function sidePart(kit, host, color, x, y, z, w, h, d, rotation, shape = 'soft') {
  return kit.mesh(host, shape, color, x, y, z, w, h, d, rotation);
}

function shades(kit, { hue, accent, variant }, foxy = false) {
  const steel = ['metallic', 'titanium', 'giant-titanium', 'chrome', 'shiny-chrome', 'gold'].includes(variant);
  const cream = accent?.isMaterial ? accent : kit.paint(foxy ? '#fff0d9' : accent, 0, .02, 'soft');
  const dark = hue.clone().multiplyScalar(foxy ? .40 : .53);
  return {
    cream, dark: steel ? kit.steel(dark, true) : kit.paint(dark, 0, .04, 'soft'),
    nose: kit.paint('#34293d', 0, .12, 'polished'), toes: kit.paint('#414050', 0, .14, 'soft'),
    rosy: kit.paint(foxy ? '#db8c82' : '#bf9c86', 0, .03, 'soft')
  };
}

const giantPawWidth = { fox: 1.13, cat: 1.10, bear: 1.18 };

function limb(kit, body, { side, front, x, y, z, width, upper, lower, feet, shell, toes, giant }) {
  y += .018;
  const hip = joint(body, x * side, y, z);
  const shin = joint(hip, 0, -upper, 0);
  const foot = joint(shin, 0, -lower, 0);
  const sculpt = front ? .90 : 1.14;
  sidePart(kit, hip, shell, side * .023, -upper * .32, -.035 * sculpt, width * sculpt, upper * .73, width * 1.13,
    [front ? .02 : -.32, 0, .05 * side]).castShadow = true;
  sidePart(kit, shin, feet, 0, -lower * .37, .013, width * .67, lower * .68, width * .72,
    [-.09, 0, 0]);
  const pawWidth = width * (giantPawWidth[giant] || 1);
  if (giant) {
    const pad = loft(kit, foot, feet, 'starter-giant-paw', [[-.88, -.007, .016, .004], [-.73, -.006, .54, .035],
      [-.17, -.004, .81, .057], [.39, -.007, .94, .053], [.96, -.015, .86, .041],
      [1.14, -.026, .56, .027], [1.28, -.032, .014, .004]]);
    pad.scale.set(pawWidth, 1, pawWidth);
    const heel = sidePart(kit, foot, toes, 0, -.047, -.016, pawWidth * .43, .009, pawWidth * .43,
      undefined, 'bead');
    heel.name = 'Giant paw heel pad';
  } else {
    sidePart(kit, foot, feet, 0, -.008, .043, width * .91, .056, width * 1.10).castShadow = true;
  }
  for (const n of [-1, 0, 1]) {
    const toeX = n * pawWidth * .48;
    const toeZ = .090 + .010 * (1 - Math.abs(n));
    sidePart(kit, foot, feet, toeX, -.019, toeZ, pawWidth * .29, .035, pawWidth * .47, [0, -.09 * n, 0], 'bead');
    sidePart(kit, foot, toes, toeX, -.013, toeZ + pawWidth * .42,
      pawWidth * .103, .012, giant === 'bear' ? .028 : .021, [-.32, -.09 * n, 0], 'bead');
    if (giant) {
      sidePart(kit, foot, toes, toeX, -.044, toeZ, pawWidth * .19, .011, pawWidth * .22,
        [0, -.09 * n, 0], 'bead').name = 'Giant paw toe pad';
    }
  }
  return { joint: hip, shin, foot, x: x * side, y, z, upper, lower, side, front, axis: 'x',
    phase: (front === (side > 0) ? 0 : Math.PI) };
}

const foxTorso = [[-.67, .57, .013, .017], [-.57, .56, .211, .220], [-.41, .56, .292, .270],
  [-.24, .58, .271, .236], [-.04, .62, .247, .233], [.18, .67, .285, .277], [.37, .68, .235, .270], [.49, .71, .020, .022]];

function emberPup(kit, anatomy, palette) {
  const { hue, shell, eyes, variant } = palette;
  const { cream, dark, nose, toes, rosy } = shades(kit, palette, true);
  const form = petForm(variant);
  const giant = form.size === 'giant';
  const amber = kit.paint(form.shiny ? '#ffead5' : '#f7b659', 0, .03, 'soft');
  const armored = variant === 'titanium' || variant === 'giant-titanium';
  const tipColor = armored ? kit.steel('#8bcfdf', true) : kit.paint(form.shiny ? '#ad82dd' : '#74adca', 0, .09, 'soft');
  const body = joint(anatomy);
  const head = joint(body, 0, .807, .279);
  const tail = joint(body, 0, .551, -.584);
  const tip = joint(tail, 0, .19, -.57);
  loft(kit, body, shell, 'twig-torso', foxTorso);
  loft(kit, body, cream, 'twig-throat', [[.12, .644, .005, .008], [.25, .614, .168, .225],
    [.34, .587, .211, .275], [.42, .590, .155, .224], [.53, .626, .053, .067], [.565, .638, .003, .004]]);
  loft(kit, head, shell, 'twig-brow-and-snout', [[-.31, .11, .005, .01], [-.24, .123, .206, .205],
    [-.11, .112, .341, .304], [.06, .105, .365, .283], [.22, .077, .30, .221], [.37, .009, .216, .130],
    [.55, -.031, .124, .074], [.628, -.022, .01, .012]]);
  loft(kit, head, cream, 'twig-cream-muzzle', [[.16, -.129, .008, .011], [.22, -.119, .228, .087],
    [.34, -.102, .209, .091], [.50, -.084, .157, .061], [.60, -.061, .088, .035], [.635, -.049, .004, .006]]);
  sidePart(kit, head, nose, 0, -.028, .613, .090, .049, .049, [-.13, 0, 0]);
  sidePart(kit, head, rosy, 0, -.132, .547, .079, .021, .049);
  eyes(head, kit, hue, .216, .121, .328, .091, 1.14);
  const ears = [], joints = [];
  for (const side of sides) {
    sidePart(kit, head, amber, side * .240, .248, .245, .098, .033, .071, [-.24, side * .28, -.30 * side]);
    sidePart(kit, head, rosy, side * .231, -.073, .313, .079, .022, .050, [.12, side * .38, -.15 * side]);
    for (let spot = 0; spot < 3; spot++) sidePart(kit, head, dark, side * (.087 + spot * .042), -.061 - spot * .010,
      .584 - spot * .033, .0084, .009, .009, undefined, 'bead');
    for (let feather = 0; feather < 4; feather++) {
      const ruff = joint(head, side * (.209 + .030 * feather), -.050 - feather * .034, .010 + .078 * feather);
      ruff.rotation.set(-.31, -.18 * side, -(.98 - feather * .065) * side);
      blade(kit, ruff, 'twig-fur-ruff', feather ? cream : shell,
        [[-.035, 0, 0, .06, .037], [.038, .012, .001, .077, .062], [.123, -.022, -.025, .048, .04], [.208, -.034, -.052, .003, .003]]);
    }
    if (giant) {
      for (let lock = 0; lock < 2; lock++) {
        const ruff = joint(body, side * (.196 + lock * .039), .685 - lock * .075, .317 - lock * .032);
        ruff.rotation.set(-.68, -.28 * side, -(.66 + lock * .22) * side);
        blade(kit, ruff, 'giant-twigpup-chest-lock', lock ? cream : shell,
          [[-.051, .01, 0, .052, .044], [.020, .012, -.003, .103, .052],
            [.117, -.025, -.024, .077, .031], [.252, -.068, -.058, .003, .004]]);
      }
    }
    const shoulder = joint(body, side * .21, .79, .193);
    shoulder.rotation.set(-1.16, .17 * side, -.67 * side);
    blade(kit, shoulder, 'twig-swept-shoulder', amber, [[-.042, .017, 0, .045, .027],
      [.04, .006, .020, .092, .042], [.143, -.011, .035, .064, .027], [.247, -.044, .049, .002, .003]]);
    const ear = joint(head, side * .242, .276, -.081);
    ears.push(ear);
    const pinna = joint(ear);
    pinna.rotation.set(-.11, side * -.08, side * -.38);
    blade(kit, pinna, 'twig-fox-ear', dark, [[-.043, 0, 0, .07, .064], [.074, 0, .010, .157, .081],
      [.233, -.012, .004, .123, .064], [.384, -.025, -.032, .070, .036], [.531, -.051, -.074, .004, .006]]);
    blade(kit, pinna, 'twig-fox-ear-inner', rosy, [[.025, 0, .068, .017, .013], [.106, -.001, .076, .105, .018],
      [.246, -.012, .056, .081, .013], [.396, -.031, .014, .025, .009], [.443, -.038, -.001, .003, .002]]);
    for (const front of [true, false]) joints.push(limb(kit, body, { side, front, x: front ? .222 : .242,
      y: front ? .521 : .473, z: front ? .274 : -.42, width: front ? .111 : .118, upper: front ? .248 : .215,
      lower: front ? .227 : .214, shell, feet: dark, toes, giant: giant ? 'fox' : undefined }));
  }
  loft(kit, tail, shell, 'twig-plume', [[-.67, .204, .113, .093], [-.56, .185, .173, .157], [-.43, .135, .205, .172],
    [-.29, .080, .155, .127], [-.16, .046, .103, .094], [-.02, .004, .083, .079], [.065, -.002, .053, .052]]);
  loft(kit, tip, tipColor, 'twig-plume-tip', [[-.402, .091, .003, .004], [-.334, .077, .076, .051], [-.222, .037, .137, .095],
    [-.111, .009, .151, .132], [-.022, -.005, .158, .139], [.077, -.014, .126, .117]]);
  const paleEdge = loft(kit, tip, cream, 'twig-plume-edge', [[-.118, -.076, .078, .032], [-.074, -.077, .139, .053],
    [-.031, -.075, .154, .062], [.038, -.092, .122, .053], [.087, -.122, .072, .018]]);
  paleEdge.rotation.z = -.24;
  for (const side of sides) {
    const tailLock = joint(tip, .099 * side, .031, -.117);
    tailLock.rotation.set(-1.34, -.35 * side, -.36 * side);
    blade(kit, tailLock, 'twig-forked-tail-lock', tipColor, [[-.041, .01, 0, .044, .038],
      [.057, 0, .017, .062, .048], [.15, -.03, .047, .04, .032], [.228, -.063, .067, .003, .004]]);
  }
  return { type: 'emberpup', body, head, tail, tailTip: tip, ears, joints, y: .58, z: -.14, scale: .72, stride: 0, groundedGait: true };
}

function mossWhisker(kit, anatomy, palette) {
  const { shell, hue, eyes, variant } = palette;
  const { dark, cream, nose, toes } = shades(kit, palette);
  const leaf = ['titanium', 'giant-titanium'].includes(variant) ? kit.steel('#80bab2', true) : kit.paint('#42875c', 0, .04, 'soft');
  const form = petForm(variant);
  const giant = form.size === 'giant';
  const lime = form.shiny ? kit.paint('#f3dd73', 0, .04, 'soft') : kit.paint('#9fc86e', 0, .04, 'soft');
  const pink = kit.paint('#f2a6bd', 0, .03, 'soft');
  const amber = kit.paint('#e8b170', 0, .08, 'polished');
  const whisker = kit.paint('#fff1cb', 0, .08, 'soft');
  const body = joint(anatomy);
  const head = joint(body, 0, .765, .283);
  const tail = joint(body, 0, .492, -.456);
  const tip = joint(tail, .06, .28, -.449);
  const blossom = joint(body, -.152, .823, -.232);
  const ears = [], joints = [];
  loft(kit, body, shell, 'moss-cat-torso', [[-.65, .489, .008, .014], [-.54, .481, .214, .229],
    [-.39, .490, .313, .288], [-.17, .517, .310, .310], [.08, .548, .308, .316], [.29, .562, .247, .253], [.435, .606, .014, .022]]);
  loft(kit, head, shell, 'moss-feline-head', [[-.287, .088, .008, .013], [-.211, .089, .252, .234],
    [-.034, .080, .361, .286], [.115, .064, .373, .274], [.252, .028, .280, .202], [.338, -.018, .148, .128], [.386, -.039, .015, .015]]);
  loft(kit, head, cream, 'moss-cheeks-and-chin', [[.141, -.125, .034, .023], [.236, -.108, .238, .077],
    [.312, -.079, .214, .093], [.392, -.071, .121, .064], [.440, -.071, .019, .016]]);
  sidePart(kit, head, nose, 0, -.017, .420, .068, .04, .041, [.09, 0, 0]);
  sidePart(kit, head, dark, 0, -.139, .406, .052, .012, .025);
  eyes(head, kit, hue, .194, .097, .303, .090, 1.10);
  for (const side of sides) {
    const ear = joint(head, side * .244, .224, -.098);
    ears.push(ear);
    const foliage = joint(ear);
    foliage.rotation.set(-.10, .16 * side, -.51 * side);
    blade(kit, foliage, 'moss-leaf-ear', leaf, [[-.035, 0, 0, .073, .041], [.074, 0, .004, .134, .056],
      [.182, -.006, .014, .158, .043], [.289, -.021, .031, .117, .036], [.396, -.048, .061, .048, .021], [.456, -.073, .074, .003, .004]]);
    blade(kit, foliage, 'moss-leaf-vein', lime, [[.018, 0, .031, .026, .026], [.119, 0, .052, .034, .017],
      [.235, -.010, .066, .026, .011], [.352, -.032, .080, .015, .008], [.434, -.067, .080, .002, .002]]);
    for (let stripe = 0; stripe < 3; stripe++) {
      sidePart(kit, head, leaf, side * (.07 + .058 * stripe), .283 - stripe * .017, .19 - stripe * .018,
        .024, .019, .110 - stripe * .012, [Math.PI / 6, -.15 * side, 0]);
      sidePart(kit, head, whisker, side * .269, -.080 - stripe * .024, .319 + stripe * .005,
        .141 - stripe * .016, .006, .008, [.1, side * .19, side * (.14 - stripe * .17)], 'bead');
    }
    if (giant) {
      const cheek = joint(head, side * .214, -.045, .272);
      cheek.rotation.set(-.12, .41 * side, -1.17 * side);
      blade(kit, cheek, 'giant-mosswhisker-cheek-ruff', cream, [[-.062, .008, 0, .028, .038],
        [.031, .018, .008, .074, .043], [.111, -.010, -.015, .066, .026], [.196, -.034, -.032, .003, .003]]);
    }
    for (const front of [true, false]) joints.push(limb(kit, body, { side, front, x: front ? .209 : .239,
      y: front ? .458 : .444, z: front ? .259 : -.357, width: .101, upper: front ? .203 : .198, lower: front ? .210 : .201,
      shell, feet: cream, toes, giant: giant ? 'cat' : undefined }));
    for (let sprig = 0; sprig < 3; sprig++) {
      const stem = joint(body, side * (.08 + sprig * .089), .807 - sprig * .024, -.035 - sprig * .127);
      stem.rotation.set(-.82 + sprig * .45, 0, -(.49 + sprig * .23) * side);
      blade(kit, stem, 'moss-layered-foliage', sprig === 1 ? lime : leaf, [[-.024, 0, 0, .012, .018], [.050, .00, 0, .069, .027],
        [.148, .015, -.021, .083, .031], [.222, .027, -.029, .051, .018], [.295, .04, -.052, .001, .003]]);
      blade(kit, stem, 'moss-leaf-rib', sprig === 1 ? cream : lime, [[.014, 0, .020, .012, .003],
        [.074, .006, .028, .014, .012], [.148, .017, .011, .015, .010], [.232, .029, -.014, .008, .005],
        [.271, .036, -.036, .001, .002]]);
    }
  }
  loft(kit, tail, dark, 'moss-feline-tail', [[-.494, .294, .060, .054], [-.419, .252, .075, .078], [-.305, .164, .066, .065],
    [-.169, .080, .062, .060], [0, .012, .053, .052], [.086, -.016, .039, .042]]);
  for (const side of sides) {
    const tailLeaf = joint(tip, .030 * side, .02, -.025);
    tailLeaf.rotation.set(-.47, -.24 * side, -.72 * side);
    blade(kit, tailLeaf, 'moss-tail-bud', lime, [[-.023, .0, .0, .041, .034], [.045, .0, .0, .079, .050],
      [.137, .006, .005, .102, .061], [.214, -.003, .023, .059, .033], [.252, -.019, .041, .003, .004]]);
  }
  for (let i = 0; i < 6; i++) {
    const petal = joint(blossom, 0, .08, 0);
    petal.rotation.set(1.08 + .12 * (i % 2), i * tau / 6, 0);
    blade(kit, petal, 'moss-blossom-petal', pink, [[-.032, 0, 0, .013, .011],
      [.051, .003, .01, .063, .024], [.096, .014, .023, .050, .016], [.137, .016, .043, .003, .005]]);
  }
  sidePart(kit, blossom, amber, 0, .115, 0, .039, .025, .043, undefined, 'bead');
  return { type: 'mossling', body, head, tail, tailTip: tip, ears, blossom, joints, y: .58, z: -.15, scale: .71, stride: 0, groundedGait: true };
}

function sundrop(kit, anatomy, palette) {
  const { shell, hue, variant, eyes } = palette;
  const { dark, cream, toes, nose } = shades(kit, palette);
  const armored = variant === 'titanium' || variant === 'giant-titanium';
  const giant = petForm(variant).size === 'giant';
  const glacial = armored || variant === 'diamond';
  const stone = armored ? kit.steel('#647495', true) : kit.paint('#706377', 0, .12, 'soft');
  const warm = kit.paint(glacial ? '#a4f6e0' : '#efb875', .08, .1, 'polished');
  const end = kit.paint(glacial ? '#d7fcfa' : '#ffddb0', .12, .16, 'polished');
  const body = joint(anatomy);
  const head = joint(body, 0, .711, .345);
  const tail = joint(body, 0, .442, -.671);
  const ears = [], joints = [];
  loft(kit, body, shell, 'sundrop-bear-torso', [[-.795, .533, .005, .011], [-.677, .552, .284, .257],
    [-.502, .573, .403, .343], [-.244, .594, .445, .391], [.017, .621, .423, .400], [.277, .663, .347, .362], [.470, .687, .10, .151], [.521, .695, .005, .01]]);
  loft(kit, head, shell, 'sundrop-rounded-bear-head', [[-.337, .084, .006, .011], [-.255, .076, .242, .242],
    [-.087, .085, .365, .317], [.105, .065, .374, .298, .85], [.253, .009, .308, .226, .82], [.419, -.032, .239, .148, .8], [.499, -.049, .008, .013]]);
  loft(kit, head, dark, 'sundrop-shaped-snout', [[.194, -.100, .006, .010], [.285, -.093, .256, .141, .75],
    [.393, -.083, .229, .121, .68], [.502, -.070, .159, .079, .67], [.543, -.045, .035, .032]]);
  sidePart(kit, head, nose, 0, -.038, .533, .112, .055, .065, [.12, 0, 0]);
  eyes(head, kit, hue, .199, .134, .304, .077, 1.12);
  for (const side of sides) {
    const ear = joint(head, side * .301, .269, -.133);
    ears.push(ear);
    sidePart(kit, ear, dark, .01 * side, .049, -.018, .121, .140, .081, [.125, .39 * side, -.34 * side]);
    sidePart(kit, ear, cream, .02 * side, .051, .039, .078, .088, .044, [.12, .33 * side, -.34 * side]);
    const brow = joint(head, side * .225, .30, .102);
    brow.rotation.set(.16, .12 * side, -.38 * side);
    blade(kit, brow, 'sundrop-level-horn', stone, [[-.058, 0, 0, .057, .055], [0, 0, 0, .116, .102],
      [.127, .010, -.016, .094, .088], [.254, .004, .032, .065, .059], [.339, -.010, .106, .027, .028], [.376, -.022, .138, .004, .004]]);
    sidePart(kit, brow, warm, .006, .132, .073, .069, .033, .025, [-.20, .22, -.44 * side], 'facet');
    sidePart(kit, brow, end, -.010, .318, .106, .029, .091, .026, [1.02, 0, -.19 * side], 'gem');
    if (giant) {
      const shield = joint(head, side * .303, .102, .098);
      shield.rotation.set(.42, .53 * side, -1.29 * side);
      blade(kit, shield, 'giant-sundrop-temple-scute', stone, [[-.051, 0, 0, .047, .041],
        [.012, .002, .008, .087, .053], [.114, -.027, .024, .079, .037],
        [.210, -.054, .035, .038, .021], [.258, -.066, .054, .003, .004]]);
      blade(kit, shield, 'giant-sundrop-scute-seam', warm, [[.018, .002, .055, .014, .007],
        [.066, -.012, .063, .020, .011], [.147, -.035, .059, .018, .009], [.229, -.066, .057, .004, .003]]);
    }
    for (const front of [true, false]) {
      const leg = limb(kit, body, { side, front, x: front ? .285 : .320, y: front ? .496 : .471,
        z: front ? .283 : -.46, width: front ? .157 : .173, upper: front ? .225 : .207,
        lower: front ? .225 : .217, shell, feet: dark, toes, giant: giant ? 'bear' : undefined });
      sidePart(kit, leg.joint, stone, .103 * side, -.072, .05, .097, .157, .103, [.08, .23 * side, .29 * side], 'facet');
      sidePart(kit, leg.joint, warm, .161 * side, -.045, .07, .039, .091, .036, [0, -.22 * side, .56 * side], 'gem');
      joints.push(leg);
    }
    for (let row = 0; row < 3; row++) {
      const z = -.56 + row * .251;
      const plate = joint(body, side * .292, .808 + row * .036, z);
      plate.rotation.set(.04 + row * .06, .14 - .20 * side, .31 * side);
      loft(kit, plate, stone, 'sundrop-layered-back-plate', [[-.22, .022, .008, .010], [-.166, .008, .133, .093, .72],
        [-.032, .013, .225, .157, .69], [.115, -.008, .207, .084, .70], [.207, -.047, .057, .031],
        [.221, -.042, .004, .005]]);
      loft(kit, plate, warm, 'sundrop-exposed-vein', [[-.130, .075, .006, .006], [-.087, .118, .062, .011],
        [.001, .160, .094, .017], [.086, .121, .071, .016], [.137, .087, .008, .009]]);
      sidePart(kit, body, stone, .416 * side, .641 + row * .032, z + .071, .108, .131, .154, [0, .24, -.31 * side], 'facet');
      sidePart(kit, body, warm, .385 * side, .837 + row * .032, z + .03, .103, .035, .046,
        [.14, -.12, .43 * side], 'gem');
      sidePart(kit, body, end, .272 * side, .9 + row * .032, z, .070, .131, .070,
        [-.33 + row * .151, Math.PI / 5, -.27 * side], 'gem');
    }
  }
  sidePart(kit, tail, shell, 0, .046, -.063, .119, .088, .137, [-.24, 0, 0]);
  sidePart(kit, tail, end, 0, .079, -.143, .049, .067, .045, [-.9, .21, .01], 'gem');
  return { type: 'pebblehorn', body, head, tail, ears, joints, y: .65, z: -.19, scale: .82, stride: 0, groundedGait: true };
}

export const landStarterModels = Object.freeze({ twigpup: emberPup, mosswhisker: mossWhisker, sundrop });

function footPose(leg, position, tipPitch) {
  const x = position.x - leg.x;
  const y = position.y - leg.y;
  const z = position.z - leg.z;
  const down = Math.hypot(x, y);
  const length = clamp(Math.hypot(down, z), Math.abs(leg.upper - leg.lower) + .001, leg.upper + leg.lower - .002);
  const fold = Math.acos(clamp((length * length - leg.upper ** 2 - leg.lower ** 2) / (2 * leg.upper * leg.lower), -1, 1)) *
    (leg.front ? 1 : -1);
  const hip = Math.atan2(-z, down) - Math.atan2(leg.lower * Math.sin(fold), leg.upper + leg.lower * Math.cos(fold));
  const roll = Math.atan2(x, Math.max(.12, -y));
  leg.joint.rotation.set(hip, 0, roll, 'ZYX');
  leg.shin.rotation.x = fold;
  leg.foot.rotation.set(tipPitch - hip - fold, 0, -roll);
}

const foot = new THREE.Vector3();
const inverse = new THREE.Quaternion();
const contactHeight = .064;

export function animateLandStarter(rig, time, phase, {
  activity = 0, dt, pace, travel, turn = 0, state, scale = 1, working = false, strikeAge = Infinity,
  ground, greeting = 0, celebration = 0, reducedMotion = false
} = {}) {
  const delta = clamp(dt ?? (rig.lastTime === undefined ? .08 : time - rig.lastTime), 1 / 240, .1);
  rig.lastTime = time;
  if (reducedMotion) {
    rig.poseSpeed = 0;
    rig.lastTravel = travel;
    rig.lastBusy = time;
    rig.body.position.set(0, 0, 0);
    for (const pivot of [rig.body, rig.head, rig.tail, rig.tailTip, rig.blossom, ...rig.ears]) pivot?.rotation.set(0, 0, 0);
    for (const { joint, shin, foot } of rig.joints) {
      joint.rotation.set(0, 0, 0);
      shin.rotation.set(0, 0, 0);
      foot.rotation.set(0, 0, 0);
    }
    return;
  }
  const isCat = rig.type === 'mossling';
  const isFox = rig.type === 'emberpup';
  const targetSpeed = Math.max(0, pace ?? activity * 5.3);
  const smoothing = 1 - Math.exp(-delta * 15);
  rig.poseSpeed = lerp(rig.poseSpeed ?? targetSpeed, targetSpeed, smoothing);
  const gaitSpeed = rig.poseSpeed;
  const motion = smoothstep(gaitSpeed, .10, 1.4);
  const run = smoothstep(gaitSpeed, 2.6 * Math.sqrt(scale), 5.6 * Math.sqrt(scale));
  const cycleLength = lerp(isCat ? .62 : .64, isCat ? .98 : .91, run);
  const stanceRatio = lerp(.65, .49, run);
  const advance = Number.isFinite(travel) ? Math.max(0, travel - (rig.lastTravel ?? travel)) : targetSpeed * delta;
  rig.lastTravel = travel;
  rig.gait = (rig.gait ?? phase / tau) + Math.min(advance, .65) / (cycleLength * scale);
  const idle = 1 - motion;
  const breath = Math.sin(time * 2.1 + phase);
  const fidget = Math.sin(time * (isFox ? 2.1 : isCat ? 1.37 : 1.11) + phase);
  const g = rig.gait * tau;
  const turnLean = clamp(turn * .046, -.15, .15);
  const hello = clamp(greeting, 0, 1) * idle;
  if (gaitSpeed > .32 || working || Number.isFinite(strikeAge) && strikeAge < .4) rig.lastBusy = time;
  rig.lastBusy ??= time;
  const idleAge = time - rig.lastBusy;
  const stretchWindow = Math.max(0, Math.sin(Math.PI * clamp(((idleAge + phase) % 11 - 6.6) / 2.2, 0, 1)));
  const rest = idle * (working ? 0 : state === 'resting' || state === 'rest' ? .85 : stretchWindow) *
    smoothstep(idleAge, 2.5, 4.5);
  const hit = strikeAge < 0 || strikeAge >= .38 ? 0 :
    smoothstep(strikeAge, 0, .055) * (1 - smoothstep(strikeAge, .115, .38));
  const crouch = -.095 * motion - (isFox ? .08 : .04) * rest;
  const weightShift = (breath * .007 * idle + Math.sin(g * 2) * (isCat ? .018 : .009) * motion);
  rig.body.position.set(-turnLean * motion * .20, crouch + weightShift + hit * (isFox ? .095 : -.047) +
    celebration * (isCat ? .046 : .025), hit * (isFox ? .13 : isCat ? .053 : .103));
  rig.body.rotation.set((isFox ? .055 : .030) * run * motion + Math.sin(g + .52) * .033 * motion +
    (isFox ? .15 : isCat ? .26 : .11) * rest + (isFox ? -.10 : .19) * hit + (isCat ? .13 : -.06) * hello,
    -.20 * turnLean, turnLean * motion);
  rig.head.rotation.set(-rig.body.rotation.x * .61 + .043 * breath * idle - hit * (isFox ? .19 : .36) - .16 * hello,
    fidget * (working ? .033 : .13) * idle - turnLean * 2.3 + (isCat ? .20 * hit : 0) + (isCat ? .14 : -.09) * hello,
    .041 * fidget * idle + (isCat ? -.16 : .12) * hello);
  rig.ears.forEach((ear, index) => {
    const side = sides[index];
    const flick = Math.max(0, Math.sin(time * 2.22 + side * 1.81 + phase)) ** 7 * idle;
    ear.rotation.set(flick * -.14 - hit * .27 + .10 * Math.cos(g + side) * motion,
      .13 * flick * side + turnLean * .42, -.18 * flick * side + hit * .10 * side);
  });
  rig.tail.rotation.set(-.06 * fidget + .14 * Math.sin(g) * motion - .21 * hit + .15 * celebration + .19 * hello,
    (isFox ? .23 : .15) * fidget * idle + .22 * Math.sin(g * .51) * motion - turnLean * 1.4 + Math.sin(time * 14) * hello * .34,
    .08 * breath);
  if (rig.tailTip) rig.tailTip.rotation.set(-.12 * breath + .1 * run, .28 * fidget * idle + .22 * Math.sin(g * .56) * motion, -.08 * fidget);
  if (rig.blossom) rig.blossom.rotation.set(.11 * breath + .14 * motion * Math.sin(g), .05 * fidget, -.10 * fidget);

  // Keep the local sole flat. During support it moves backward the same distance as the animal moves forward.
  inverse.copy(rig.body.quaternion).invert();
  for (const leg of rig.joints) {
    const walkingOffset = leg.phase / tau + (leg.front ? 0 : .075);
    const cycle = (rig.gait + walkingOffset + (isCat ? -.09 * run * leg.side : 0) + 1) % 1;
    const reach = stanceRatio * cycleLength;
    const swing = cycle >= stanceRatio ? (cycle - stanceRatio) / (1 - stanceRatio) : 0;
    const soleTravel = cycle < stanceRatio ? reach * .5 - cycle * cycleLength :
      -reach * .5 + reach * smoothstep(swing, 0, 1);
    const lift = Math.sin(swing * Math.PI) ** 1.44 * lerp(.10, isCat ? .21 : .17, run);
    const fromTurn = turnLean * .47 * leg.side * motion;
    const swipe = isCat && leg.front && leg.side > 0;
    const attackZ = isFox ? (leg.front ? .129 : -.087) : swipe ? .16 : (leg.front ? .052 : -.072);
    const attackY = isFox && leg.front ? .105 : swipe ? .206 : 0;
    const pawGreeting = swipe ? hello * .15 : 0;
    const x = leg.x + turnLean * .12 * motion;
    const z = leg.z + (soleTravel * motion + fromTurn) * (rig.heavy ? .83 : 1) +
      attackZ * hit + rest * (leg.front ? .12 : -.055) + pawGreeting * .5;
    const surface = ground ? clamp(ground(x, z), -.12, .18) : 0;
    foot.set(x, surface + contactHeight + lift * motion + attackY * hit + pawGreeting, z);
    foot.sub(rig.body.position).applyQuaternion(inverse);
    const footFlick = Math.sin(swing * tau) * motion * .26 - (attackY ? hit * .21 : 0);
    footPose(leg, foot, footFlick - rig.body.rotation.x);
  }
}
