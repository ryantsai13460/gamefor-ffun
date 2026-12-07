import * as THREE from './vendor/three/three.module.min.js';
import { restoreAppearance, wardrobeChoices } from './wardrobe-data.js?v=20261207-3';

const sides = [-1, 1];
const colorOf = (field, id) => wardrobeChoices[field].find(choice => choice.id === id).color;
const paletteColor = (field, id) => new THREE.Color(colorOf(field, id));

const tailoredShapes = {
  lab: [[-.204, .290, .193, .205], [-.137, .281, .185, .188], [.05, .229, .172, .159],
    [.38, .251, .196, .164], [.60, .263, .154, .152], [.68, .123, .100, .107]],
  vest: [[-.10, .230, .168, .154], [.02, .247, .178, .165], [.31, .232, .191, .17],
    [.51, .245, .201, .175], [.61, .214, .172, .140], [.68, .111, .102, .106]],
  parka: [[-.177, .259, .178, .178], [-.11, .283, .195, .183], [.17, .261, .202, .180],
    [.47, .299, .205, .195], [.62, .289, .175, .166], [.692, .144, .134, .132]],
  tech: [[-.081, .224, .160, .147], [.118, .249, .179, .159], [.347, .241, .179, .160],
    [.548, .294, .191, .182], [.634, .236, .142, .143], [.69, .134, .100, .084]],
  celestial: [[-.182, .238, .180, .150], [-.105, .260, .185, .161], [.25, .221, .185, .162],
    [.47, .271, .190, .171], [.58, .291, .168, .181], [.688, .138, .106, .111]],
  tee: [[-.108, .227, .162, .155], [.024, .247, .164, .147], [.26, .216, .175, .148],
    [.52, .267, .176, .162], [.615, .228, .124, .136], [.67, .120, .096, .097]],
  hoodie: [[-.123, .243, .176, .163], [.022, .265, .190, .175], [.30, .251, .190, .170],
    [.51, .288, .182, .170], [.61, .256, .157, .151], [.68, .121, .107, .096]]
};

function closed(shape) {
  const [bottom] = shape;
  return [[bottom[0] - .008, .002, .002, .002], ...shape, [shape.at(-1)[0] + .004, .002, .002, .002]];
}

function shirts(kit, rig, p, tools) {
  const { pivot, ribbon, sculpt } = tools;
  const { mesh } = kit;
  const choices = { jacket: rig.shell };
  const shapeColor = { lab: p.coat, vest: p.coat, parka: p.coat, tech: p.tech, celestial: p.coat, tee: p.coat, hoodie: p.coat };
  for (const [style, rings] of Object.entries(tailoredShapes)) {
    const part = choices[style] = pivot(rig.body, 0, 0, 0);
    sculpt(kit, part, `wardrobe-top-${style}`, closed(rings), shapeColor[style], style === 'tech' ? 14 : 20);
  }
  const { lab, vest, parka, tech, celestial, tee, hoodie } = choices;
  for (const side of sides) {
    ribbon(kit, lab, `wardrobe-lab-lapel-${side}`, p.seam, [
      [side * .096, .653, .114], [side * .152, .555, .134], [side * .120, .540, .170],
      [side * .133, .508, .168], [side * .039, .393, .201]
    ], .0125);
    ribbon(kit, lab, `wardrobe-lab-pocket-${side}`, p.seam, [[side * .175, .138, .128],
      [side * .133, .121, .151], [side * .096, .114, .158]], .0071);
    mesh(vest, 'box', p.seam, side * .123, .276, .170, .138, .108, .027, [0, side * .41, 0]);
    ribbon(kit, vest, `wardrobe-vest-pocket-top-${side}`, p.seam, [[side * .061, .326, .188],
      [side * .127, .332, .176], [side * .181, .329, .144]], .009);
    mesh(vest, 'bead', p.copper, side * .121, .324, .193, .016, .016, .007);
    mesh(tech, 'box', p.lens, side * .136, .491, .182, .157, .126, .046, [.24, side * .32, -side * .27]);
    mesh(tech, 'box', p.light, side * .135, .486, .210, .133, .014, .016, [.24, side * .32, -side * .27]);
    mesh(celestial, 'gem', p.light, side * .174, .405, .168, .023, .041, .024, [0, side * .5, .38]);
    ribbon(kit, hoodie, `wardrobe-hoodie-thread-${side}`, p.trim,
      [[side * .070, .618, .137], [side * .079, .533, .177], [side * .065, .457, .190]], .006);
    mesh(hoodie, 'beam', p.leather, side * .065, .453, .190, .0075, .021, .008, [0, 0, -.15]);
  }
  ribbon(kit, lab, 'wardrobe-lab-front', p.seam, [[.020, -.194, .193], [.018, -.095, .185],
    [.020, .158, .180], [.018, .398, .202]], .0042);
  for (let row = 0; row < 3; row++) mesh(lab, 'bead', p.copper, .020, .101 + row * .126,
    .181 + row * .006, .012, .012, .007);
  const badge = pivot(lab, -.109, .443, .178);
  badge.rotation.set(-.12, -.32, -.12);
  mesh(badge, 'box', p.trim, 0, 0, 0, .082, .049, .020);
  mesh(badge, 'box', p.sneakerTrim, .007, .004, .013, .055, .024, .006);
  mesh(vest, 'box', p.accent, .134, .460, .176, .073, .041, .013, [0, .35, .065]);
  sculpt(kit, parka, 'wardrobe-parka-fleece', closed([[.571, .179, .149, .148], [.628, .209, .166, .174],
    [.684, .169, .144, .144], [.727, .115, .109, .104]]), p.trim);
  for (let row = 0; row < 3; row++) {
    const y = .08 + row * .145;
    ribbon(kit, parka, `wardrobe-parka-stitches-${row}`, p.seam,
      [[-.231, y, .073], [-.151, y, .169], [0, y, .206], [.151, y, .169], [.231, y, .073]], .013);
  }
  mesh(hoodie, 'soft', p.seam, 0, .529, -.153, .171, .156, .106, [.35, 0, 0]);
  mesh(hoodie, 'soft', p.coat, 0, .237, .169, .145, .071, .025, [-.08, 0, 0]);
  ribbon(kit, hoodie, 'wardrobe-hoodie-pocket-top', p.seam, [[-.131, .262, .178],
    [-.073, .304, .195], [.070, .304, .195], [.131, .262, .178]], .0045);
  const neckline = [[-.113, .621, .087], [-.065, .583, .144], [0, .575, .163], [.065, .583, .144], [.113, .621, .087]];
  ribbon(kit, tee, 'wardrobe-tee-neck', p.trim, neckline, .018, 12);
  ribbon(kit, hoodie, 'wardrobe-hoodie-neck', p.trim, neckline, .020, 12);
  ribbon(kit, celestial, 'wardrobe-mantle-band', p.trim, [[-.265, .550, .068], [-.184, .532, .169],
    [-.022, .424, .215], [.181, .499, .166], [.254, .564, .059]], .026, 14);
  mesh(celestial, 'gem', p.accent, 0, .440, .211, .035, .053, .024, [0, 0, .12]);
  mesh(celestial, 'gem', p.light, -.103, .303, .166, .013, .026, .027, [0, -.3, .28]);
  mesh(celestial, 'gem', p.light, .088, .255, .168, .011, .017, .027, [0, .26, .52]);
  return choices;
}

function hairstyle(kit, rig, p, tools) {
  const { pivot, ribbon, sculpt } = tools;
  const { mesh } = kit;
  const create = () => pivot(rig.head, 0, 0, 0);
  const hair = { swept: rig.swept, crop: create(), curls: create(), bob: create(), braids: create(), bun: create() };
  const cropped = [[.305, .120, .083, .136, -.066], [.344, .188, .150, .180, -.027], [.401, .191, .157, .172, -.022],
    [.460, .157, .127, .154, -.032], [.507, .089, .071, .107, -.044], [.527, .002, .002, .002, -.047]];
  for (const key of ['crop', 'braids', 'bun', 'curls']) sculpt(kit, hair[key], 'wardrobe-hair-crop', cropped, p.hair, 20);
  sculpt(kit, hair.bob, 'wardrobe-hair-bob', [[.097, .153, .090, .104, -.103], [.137, .214, .100, .137, -.114],
    [.290, .217, .121, .155, -.098], [.385, .209, .162, .172, -.036], [.468, .176, .145, .142, -.030],
    [.520, .087, .071, .097, -.049], [.538, .002, .002, .002, -.045]], p.hair, 22);
  for (const side of sides) {
    ribbon(kit, hair.bob, `wardrobe-bob-strand-${side}`, p.hairLight,
      [[side * .071, .473, .080], [side * .174, .416, .119], [side * .194, .283, .082], [side * .171, .150, .035]], .028, 13, .13);
    ribbon(kit, hair.bun, `wardrobe-bun-bang-${side}`, p.hairLight,
      [[side * .149, .429, .097], [side * .052, .476, .132], [side * .023, .424, .148], [side * .157, .334, .106]], .023, 14, .12);
    for (let bead = 0; bead < 6; bead++) {
      mesh(hair.braids, 'soft', bead % 2 ? p.hairLight : p.hair, side * (.168 + bead * .008),
        .353 - bead * .055, -.042 - bead * .008, .045 - bead * .0026, .047, .048, [0, 0, side * -.29]);
    }
    mesh(hair.braids, 'beam', p.trim, side * .212, .055, -.081, .029, .018, .029, [0, 0, side * -.16]);
  }
  mesh(hair.bun, 'soft', p.hair, 0, .538, -.145, .106, .080, .089, [.20, 0, 0]);
  ribbon(kit, hair.bun, 'wardrobe-bun-twist', p.hairLight, [[-.074, .518, -.180], [-.046, .570, -.213],
    [.021, .589, -.220], [.063, .537, -.215], [.009, .508, -.218]], .009, 11);
  for (let curl = 0; curl < 12; curl++) {
    const angle = curl / 12 * Math.PI * 2;
    const height = .409 + Math.cos(angle * 3) * .023;
    const width = .051 + .013 * Math.cos(angle * 2 + 1) ** 2;
    mesh(hair.curls, 'soft', curl % 4 ? p.hair : p.hairLight, Math.sin(angle) * .152, height, Math.cos(angle) * .133 - .037,
      width, .061, .066, [.12, angle, .32]);
  }
  for (let topCurl = 0; topCurl < 4; topCurl++) {
    mesh(hair.curls, 'soft', p.hair, (topCurl - 1.5) * .061, .491 + (topCurl % 2) * .012,
      -.031 + (topCurl % 2) * .032, .059, .055, .072, [.04, topCurl * .17, .20]);
  }
  return hair;
}

function headwear(kit, rig, p, tools) {
  const { pivot, ribbon, sculpt } = tools;
  const { mesh } = kit;
  const glasses = pivot(rig.head, 0, .245, .224);
  const helmet = pivot(rig.head, 0, 0, 0);
  const visor = pivot(rig.head, 0, .266, .215);
  const beanie = pivot(rig.head, 0, 0, 0);
  const satchel = pivot(rig.body, 0, 0, 0);
  const star = pivot(rig.body, -.136, .530, .197);
  const scanner = pivot(rig.body, .221, .158, .133);
  for (const side of sides) {
    mesh(glasses, 'ring', p.copper, side * .092, 0, -.007, .065, .051, .053, [0, side * .24, 0]);
    mesh(glasses, 'box', p.copper, side * .158, .001, -.047, .017, .010, .089, [0, side * .36, 0]);
  }
  mesh(glasses, 'box', p.copper, 0, .007, 0, .065, .014, .013);
  sculpt(kit, helmet, 'wardrobe-helmet-crown', closed([[.340, .210, .179, .185, -.030], [.394, .234, .209, .209, -.018],
    [.478, .191, .157, .160, -.032], [.541, .110, .101, .108, -.035], [.558, .003, .003, .003, -.043]]), p.tech);
  sculpt(kit, helmet, 'wardrobe-helmet-brim', closed([[.334, .217, .194, .202, -.020], [.347, .239, .229, .217, -.011],
    [.377, .235, .232, .215, -.007], [.387, .212, .185, .205, -.022]]), p.darkLeather);
  mesh(helmet, 'soft', p.leather, 0, .403, .190, .084, .069, .048, [-.19, 0, 0]);
  mesh(helmet, 'soft', p.light, 0, .403, .228, .064, .054, .025, [-.19, 0, 0]);
  mesh(visor, 'soft', p.lens, 0, .012, -.007, .175, .065, .039, [-.08, 0, 0]);
  mesh(visor, 'box', p.light, 0, .035, .029, .124, .012, .017, [-.07, 0, 0]);
  for (const side of sides) mesh(visor, 'gem', p.accent, side * .164, .007, -.033, .046, .047, .035);
  sculpt(kit, beanie, 'wardrobe-beanie', closed([[.350, .189, .156, .174, -.032], [.384, .211, .176, .192, -.025],
    [.465, .194, .169, .174, -.033], [.533, .137, .133, .144, -.047], [.561, .062, .061, .064, -.067]]), p.scarf, 22);
  sculpt(kit, beanie, 'wardrobe-beanie-cuff', closed([[.338, .191, .152, .177, -.035], [.353, .204, .171, .183, -.034],
    [.384, .210, .182, .188, -.025], [.394, .199, .165, .186, -.025]]), p.seam, 22);
  mesh(beanie, 'soft', p.trim, 0, .581, -.068, .057, .057, .052);
  ribbon(kit, satchel, 'wardrobe-satchel-strap', p.leather, [[-.200, .590, -.097], [-.164, .577, .149],
    [-.079, .438, .206], [.091, .281, .202], [.253, .139, .016]], .025, 15);
  mesh(satchel, 'soft', p.fabric, .260, .047, -.032, .104, .138, .146, [-.16, -.11, .23]);
  mesh(satchel, 'box', p.leather, .302, .086, .035, .085, .117, .159, [-.14, -.12, .19]);
  mesh(satchel, 'gem', p.accent, .347, .064, .060, .032, .032, .025);
  mesh(star, 'gem', p.copper, 0, 0, 0, .052, .074, .028, [0, -.28, 0]);
  mesh(star, 'gem', p.light, 0, .007, .024, .036, .056, .023, [0, -.28, .63]);
  mesh(scanner, 'box', p.darkLeather, 0, 0, 0, .090, .145, .046, [-.16, -.22, -.18]);
  mesh(scanner, 'box', p.trim, 0, .032, .025, .068, .043, .013, [-.16, -.22, -.18]);
  mesh(scanner, 'gem', p.light, .003, .101, -.008, .025, .066, .028, [-.12, .02, -.18]);
  return { glasses, helmet, visor, beanie, satchel, star, scanner };
}

function expression(kit, rig, p, { pivot, ribbon }) {
  const { mesh } = kit;
  const grin = pivot(rig.head, 0, 0, 0);
  const calm = pivot(rig.head, 0, 0, 0);
  const curious = pivot(rig.head, 0, 0, 0);
  ribbon(kit, grin, 'wardrobe-mouth-grin', p.line,
    [[-.061, .166, .211], [-.033, .150, .218], [0, .145, .224], [.033, .150, .218], [.061, .167, .210]], .0078);
  mesh(grin, 'soft', kit.paint('#e8e0d7', 0, 0, 'soft'), .001, .150, .228, .023, .0045, .0015);
  ribbon(kit, calm, 'wardrobe-mouth-calm', p.line,
    [[-.044, .150, .211], [-.018, .152, .221], [.018, .152, .221], [.043, .151, .212]], .0035);
  ribbon(kit, curious, 'wardrobe-mouth-curious', p.line,
    [[-.042, .151, .213], [0, .150, .223], [.034, .154, .218], [.051, .165, .213]], .0048);
  return { smile: rig.smile, grin, calm, curious };
}

function sleeves(kit, arm, p, { pivot, sculpt }) {
  const { mesh } = kit;
  const bareUpper = pivot(arm.first, 0, 0, 0);
  const bareLower = pivot(arm.second, 0, 0, 0);
  const bareHand = pivot(arm.end, 0, 0, 0);
  sculpt(kit, bareUpper, 'wardrobe-bare-upper', closed([[-.347, .047, .043, .043], [-.245, .058, .059, .059],
    [-.146, .073, .073, .074], [-.032, .088, .087, .084], [.030, .067, .069, .064]]), p.skin);
  sculpt(kit, bareUpper, 'wardrobe-tee-sleeve', closed([[-.15, .073, .087, .085], [-.07, .091, .098, .092],
    [.035, .087, .089, .089], [.064, .063, .058, .059]]), p.coat);
  sculpt(kit, bareLower, 'wardrobe-bare-lower', closed([[-.298, .042, .043, .041], [-.200, .047, .056, .048],
    [-.114, .056, .064, .061], [-.030, .055, .061, .058], [.023, .044, .050, .048]]), p.skin);
  mesh(bareHand, 'soft', p.skin, 0, -.036, .008, .045, .061, .038);
  mesh(bareHand, 'bead', p.skin, -arm.side * .031, -.022, .037, .023, .039, .020, [0, 0, -arm.side * .30]);
  return { ...arm, bareUpper, bareLower, bareHand };
}

function lowerWardrobe(kit, leg, p, { pivot, sculpt }) {
  const { mesh } = kit;
  const pocket = pivot(leg.first, leg.side * .089, -.16, .027);
  pocket.rotation.y = leg.side * .78;
  mesh(pocket, 'soft', p.trousers, leg.side * .012, 0, .012, .059, .108, .067, [0, 0, -leg.side * .14]);
  mesh(pocket, 'box', p.trim, leg.side * .023, .056, .050, .084, .025, .071);
  const cuff = pivot(leg.second, 0, 0, 0);
  sculpt(kit, cuff, 'wardrobe-denim-cuff', closed([[-.331, .050, .061, .058], [-.303, .062, .066, .066],
    [-.270, .072, .073, .069], [-.254, .064, .070, .066]]), p.trim);
  const sneaker = pivot(leg.end, 0, 0, 0);
  sculpt(kit, sneaker, 'wardrobe-sneaker-sole', closed([[-.076, .093, .152, .074, .036], [-.061, .103, .165, .081, .031],
    [-.032, .102, .158, .075, .031]]), p.sneakerTrim);
  sculpt(kit, sneaker, 'wardrobe-sneaker-upper', closed([[-.034, .102, .155, .074, .032], [.005, .099, .145, .073, .027],
    [.043, .085, .119, .070, .016], [.077, .060, .055, .061, -.006]]), p.trim);
  for (let lace = 0; lace < 3; lace++) mesh(sneaker, 'box', p.sneakerTrim, 0, .038 + lace * .013,
    .105 - lace * .023, .094 - lace * .008, .011, .013, [-.28, 0, .09]);
  const snow = pivot(leg.second, 0, 0, 0);
  sculpt(kit, snow, 'wardrobe-snow-fleece', closed([[-.212, .087, .099, .092], [-.185, .093, .109, .097],
    [-.151, .094, .092, .097], [-.13, .079, .085, .085]]), p.sneakerTrim);
  return { ...leg, pocket, cuff, sneaker, snow };
}

export function buildWardrobeGeometry(kit, rig, palette, tools) {
  palette.trim = palette.scarf.clone();
  palette.tech = palette.lens.clone();
  palette.light = palette.accent.clone();
  palette.light.emissiveIntensity = .20;
  palette.sneakerTrim = kit.paint('#d9e5e5', 0, .03, 'soft');
  for (const name of ['trim', 'tech', 'light']) kit.materials.set(`explorer-${name}:${palette[name].uuid}`, palette[name]);
  return {
    rig, palette, tops: shirts(kit, rig, palette, tools), hair: hairstyle(kit, rig, palette, tools),
    accessory: headwear(kit, rig, palette, tools), faces: expression(kit, rig, palette, tools),
    arms: rig.arms.map(arm => sleeves(kit, arm, palette, tools)), legs: rig.legs.map(leg => lowerWardrobe(kit, leg, palette, tools))
  };
}

function selectGroup(groups, active) {
  for (const [id, part] of Object.entries(groups)) part.visible = id === active;
}

const silhouettes = { smile: [1, 1, .00], grin: [1.1, .90, .012], calm: [1.06, .77, -.004], curious: [.92, 1.15, .02] };
const trouserColors = { trail: '#354858', cargo: '#67644e', denim: '#425a7a', thermal: '#323948' };

export function updateWardrobeGeometry(model, appearance) {
  const look = restoreAppearance(appearance);
  const { accessory, arms, faces, hair, legs, palette: p, rig, tops } = model;
  const primary = paletteColor('primary', look.primary);
  const secondary = paletteColor('secondary', look.secondary);
  p.coat.color.copy(primary);
  p.seam.color.copy(primary).lerp(secondary, .28).lerp(new THREE.Color('#f6e7d3'), .24);
  p.scarf.color.copy(secondary);
  p.trim.color.copy(secondary);
  p.tech.color.copy(primary).lerp(secondary, .13);
  p.lens.color.copy(primary).lerp(new THREE.Color('#27294c'), .36);
  p.accent.color.copy(secondary).lerp(new THREE.Color('#eed6a8'), .48);
  p.light.color.copy(p.accent.color);
  p.light.emissive.copy(secondary);
  p.trousers.color.set(trouserColors[look.trousers]).lerp(secondary, .10);
  p.skin.color.set(colorOf('skin', look.skin));
  p.shadowSkin.color.copy(p.skin.color).multiplyScalar(.64);
  p.line.color.copy(p.skin.color).lerp(new THREE.Color('#472033'), .72);
  p.hair.color.set(colorOf('hairColor', look.hairColor));
  p.hairLight.color.copy(p.hair.color).lerp(new THREE.Color('#f4cfb1'), .095);
  p.brow.color.copy(p.hair.color).lerp(new THREE.Color('#2c2134'), .27);
  p.iris.color.set(colorOf('eyes', look.eyes));

  selectGroup(tops, look.top);
  selectGroup(hair, look.hair);
  selectGroup(faces, look.face);
  selectGroup(accessory, look.accessory);
  rig.gogglesKit.visible = rig.pack.visible = rig.straps.visible = look.accessory === 'trail-kit';
  rig.scarfCollar.visible = rig.scarfTail.visible = look.accessory === 'scarf' || look.accessory === 'trail-kit';
  rig.belt.visible = look.top === 'jacket' || look.top === 'vest' || look.top === 'tech';
  const [shapeWidth, shapeHeight, browHeight] = silhouettes[look.face];
  rig.eyes.forEach((eye, index) => {
    eye.scale.x = shapeWidth;
    eye.scale.y = eye.userData.expressionHeight = shapeHeight;
    rig.eyebrows[index].position.y = .291 + browHeight * (look.face === 'curious' && index === 0 ? -.55 : 1);
  });

  const tee = look.top === 'tee';
  for (const arm of arms) {
    arm.upper.visible = arm.fore.visible = arm.glove.visible = !tee;
    arm.bareUpper.visible = arm.bareLower.visible = arm.bareHand.visible = tee;
    arm.upper.scale.x = look.top === 'parka' ? 1.13 : 1;
    arm.fore.scale.x = arm.upper.scale.x;
  }
  for (const leg of legs) {
    leg.pocket.visible = look.trousers === 'cargo';
    leg.thighCloth.scale.x = look.trousers === 'thermal' ? .87 : look.trousers === 'cargo' ? 1.06 : 1;
    leg.shinCloth.scale.x = look.trousers === 'thermal' ? .90 : 1;
    leg.sneaker.visible = look.shoes === 'sneakers';
    leg.cuff.visible = leg.sneaker.visible && look.trousers === 'denim';
    leg.snow.visible = look.shoes === 'snow';
    leg.bootToe.visible = leg.bootShaft.visible = !leg.sneaker.visible;
    leg.bootToe.scale.x = leg.snow.visible ? 1.12 : 1;
    leg.bootShaft.scale.x = leg.bootToe.scale.x;
  }
}
