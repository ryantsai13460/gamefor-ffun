const sides = [-1, 1];

// Mesh primitives use their local Y axis for length. Align each segment
// between the anatomical landmarks so the joint stays continuous.
function segment(part, shape, material, start, end, width, depth = width) {
  const [x, y, z] = end.map((value, index) => value - start[index]);
  const length = Math.hypot(x, y, z);
  const radius = shape === 'round' ? length / 2 + width * .32 : length;
  return part(shape, material,
    (start[0] + end[0]) / 2, (start[1] + end[1]) / 2, (start[2] + end[2]) / 2,
    width, radius, depth, [Math.atan2(z, y), 0, -Math.atan2(x, Math.hypot(y, z))]);
}

function sandCat({ part, mass, eyes, tail, appendage, shell, accent, shade, face }) {
  mass('round', shell, 0, .49, -.18, .34, .29, .54);
  mass('round', shell, 0, .745, .275, .40, .31, .35);
  part('round', accent, 0, .48, .36, .26, .22, .23);
  eyes(.17, .814, .541, .062);
  part('round', face, 0, .684, .661, .059, .041, .035);
  for (const side of sides) {
    part('round', accent, side * .105, .638, .584, .124, .078, .111);
    part('round', shell, side * .317, .987, .213, .13, .224, .086, [0, side * -.24, -.48 * side]);
    part('round', accent, side * .341, 1.009, .272, .081, .163, .032, [0, side * -.24, -.48 * side]);
    part('round', shade, side * .393, 1.115, .216, .064, .082, .069, [0, side * -.24, -.48 * side]);
    part('round', shade, side * .275, .75, .505, .066, .024, .014, [0, side * .60, side * -.42]);
    part('round', shade, side * .285, .705, .495, .06, .020, .013, [0, side * .65, side * -.43]);
    for (const z of [.218, -.44]) {
      const leg = appendage(side * .24, .34, z, { axis: 'x', amplitude: .16, speed: 6, phase: side * z * 6 });
      leg('round', shell, 0, -.09, -.014, .108, .198, .118);
      leg('round', accent, 0, -.235, .022, .116, .083, .15);
    }
  }
  const lash = tail(0, .5, -.61);
  lash('round', shell, .027, .075, -.171, .096, .094, .234, [.42, -.225, 0]);
  lash('round', shade, .10, .194, -.342, .073, .071, .134, [.65, -.34, 0]);
  lash('round', accent, .139, .253, -.396, .061, .061, .076, [.79, -.37, 0]);
  return { y: .51, z: -.165, scale: .71, stride: .58, motion: 'walk' };
}

function duneSkink({ part, mass, eyes, tail, appendage, shell, accent, shade, shine, face }) {
  mass('round', shell, 0, .341, -.191, .28, .218, .455);
  mass('round', shell, 0, .49, .258, .291, .213, .305);
  part('round', accent, 0, .397, .459, .232, .091, .22);
  part('round', face, 0, .435, .659, .058, .017, .023);
  eyes(.165, .56, .495, .074);
  for (const side of sides) {
    const hood = appendage(side * .205, .505, .119, { axis: 'z', amplitude: .11, speed: 3.3, phase: side * 2.9 });
    for (let index = 0; index < 4; index++) {
      const x = side * (.121 + index * .03);
      hood('gem', index % 2 ? accent : shine, x, .041 + index * .028, -.061 - index * .077,
        .164, .062, .089, [.06, side * -.52, side * .54]);
    }
    for (const z of [.163, -.45]) {
      const foot = appendage(side * .191, .278, z, { axis: 'y', amplitude: .26, speed: 8, phase: side * z * 4 });
      segment(foot, 'round', shell, [0, 0, 0], [side * .231, -.154, .04], .081);
      for (const inset of [-.072, 0, .072]) foot('round', shade, side * (.256 + inset), -.16, .1,
        .035, .044, .09, [0, side * inset * 4, 0]);
    }
    for (const z of [.13, -.048, -.22, -.39]) {
      part('bead', shine, side * (.18 + .014 * Math.cos(z * 12)), .488, z, .038, .034, .041);
    }
  }
  const path = tail(0, .34, -.56);
  const bends = [[0, 0, 0], [.016, -.018, -.24], [.114, .015, -.47], [.31, .064, -.59], [.47, .105, -.548]];
  for (let index = 0; index < bends.length - 1; index++)
    segment(path, 'round', index === 3 ? shade : shell, bends[index], bends[index + 1], .114 - index * .024);
  return { y: .34, z: -.193, scale: .6, stride: .34, motion: 'scuttle' };
}

function sunScarab({ part, mass, eyes, wings, appendage, shell, accent, shade, shine }) {
  mass('round', shell, 0, .578, -.103, .405, .355, .51);
  mass('round', shade, 0, .544, .323, .286, .245, .238);
  part('round', shade, 0, .85, -.119, .032, .047, .379);
  part('gem', shine, 0, .791, .343, .123, .131, .139, [.42, .22, 0]);
  eyes(.162, .64, .51, .062);
  wings(.112, .648, -.05, (wing, side) => {
    wing('round', accent, side * .102, .125, -.149, .241, .217, .394, [.095, side * .29, -side * .21]);
    wing('round', shine, side * .219, .208, -.12, .027, .035, .236, [.02, side * .38, -side * .3]);
    wing('gem', shell, side * .203, .252, -.071, .067, .042, .103, [.05, side * .48, -side * .26]);
  });
  for (const side of sides) {
    segment(part, 'round', shade, [side * .119, .699, .387], [side * .199, .884, .464], .035);
    part('gem', shine, side * .205, .906, .471, .056, .07, .057, [0, .14, -side * .38]);
    for (let index = 0; index < 3; index++) {
      const z = .166 - index * .255;
      const leg = appendage(side * .253, .446, z, { axis: 'y', amplitude: .17, speed: 8, phase: index * 1.7 + side });
      const knee = [side * .183, -.078, .054];
      segment(leg, 'round', shade, [0, 0, 0], knee, .068);
      segment(leg, 'round', shell, knee, [side * .263, -.292, .09], .049);
      leg('round', shade, side * .274, -.333, .115, .064, .068, .089);
    }
  }
  return { y: .56, z: -.10, scale: .75, stride: .32, motion: 'scuttle' };
}

function mesaGriffin({ part, mass, eyes, wings, tail, shell, accent, shade, shine, face }) {
  mass('round', shell, 0, .64, -.244, .367, .329, .573);
  mass('round', accent, 0, .895, .326, .301, .415, .298, [-.12, 0, 0]);
  mass('round', accent, 0, 1.217, .421, .327, .269, .285);
  eyes(.174, 1.249, .616, .067);
  part('round', shade, 0, 1.11, .688, .134, .083, .155);
  part('cone', shine, 0, 1.09, .817, .086, .23, .091, [2.32, 0, 0]);
  part('round', face, 0, 1.116, .785, .081, .018, .035);
  for (const side of sides) {
    for (let index = 0; index < 3; index++)
      part('gem', index === 2 ? shine : accent, side * (.153 + index * .09), 1.34 - index * .038,
        .305 - index * .07, .068, .236 - index * .025, .072, [-.84, 0, side * -.64]);
    for (const z of [.26, -.57]) {
      part('round', shell, side * .225, .298, z, .12, .205, .14, [z * .32, 0, side * .12]);
      part('round', shade, side * .229, .17, z + .084, .137, .08, .162);
      for (const toe of [-.063, .063]) part('cone', shine, side * .229 + toe, .15, z + .216,
        .037, .094, .036, [1.72, 0, 0]);
    }
  }
  wings(.259, .806, -.068, (wing, side) => {
    wing('round', shell, side * .204, .067, -.08, .37, .112, .291, [0, -.16 * side, -.13 * side]);
    for (let index = 0; index < 5; index++) {
      const x = side * (.283 + index * .106);
      wing('gem', index > 2 ? shade : accent, x, -.021 + index * .014, -.187 - index * .041, .109,
        .068, .313 + index * .038, [0, -side * (.36 + index * .08), -.12 * side]);
    }
    wing('round', shine, side * .365, .121, -.033, .303, .038, .084, [0, side * -.32, 0]);
  });
  const plume = tail(0, .584, -.708);
  segment(plume, 'round', shade, [0, 0, 0], [.03, .115, -.42], .073);
  plume('gem', accent, .05, .165, -.469, .111, .109, .194, [.46, 0, .1]);
  return { y: .65, z: -.22, scale: .74, stride: .43, motion: 'fly' };
}

function windGazelle({ part, mass, eyes, tail, appendage, shell, accent, shade, shine, face }) {
  mass('round', shell, 0, .744, -.206, .295, .253, .53);
  mass('round', shell, 0, .928, .244, .204, .337, .227, [.26, 0, 0]);
  mass('round', shell, 0, 1.162, .406, .24, .212, .296);
  part('round', accent, 0, .642, -.036, .248, .169, .44, [-.15, 0, 0]);
  part('round', accent, 0, 1.064, .596, .142, .085, .145);
  part('round', face, 0, 1.085, .733, .044, .03, .026);
  eyes(.131, 1.196, .625, .054);
  for (const side of sides) {
    part('round', accent, side * .238, 1.295, .357, .164, .054, .087, [0, side * .29, side * .59]);
    part('round', shade, side * .251, .774, -.192, .086, .035, .392, [0, side * .05, 0]);
    const horn = [[.106, 1.332, .336], [.155, 1.544, .296], [.202, 1.758, .153], [.226, 1.862, .027]];
    for (let index = 0; index < horn.length - 1; index++) {
      const points = [horn[index], horn[index + 1]].map(([x, y, z]) => [side * x, y, z]);
      segment(part, index === 2 ? 'cone' : 'round', index === 2 ? shine : shade, ...points, .06 - index * .014);
    }
    for (const z of [.152, -.492]) {
      const leg = appendage(side * .174, .594, z, { axis: 'x', amplitude: .26, speed: 6.8, phase: side * z * 6.2 });
      const knee = [0, -.244, z < 0 ? -.079 : .018];
      segment(leg, 'round', shell, [0, 0, 0], knee, .083);
      segment(leg, 'round', accent, knee, [0, -.457, .021], .062);
      leg('round', shade, 0, -.495, .038, .082, .071, .104);
    }
  }
  tail(0, .762, -.628)('round', accent, 0, .06, -.158, .076, .067, .199, [.38, 0, 0]);
  return { y: .75, z: -.21, scale: .64, stride: .77, motion: 'walk' };
}

function snowMarmot({ part, mass, eyes, tail, appendage, shell, accent, shade, shine, face }) {
  mass('round', shell, 0, .618, -.14, .38, .509, .424, [-.29, 0, 0]);
  mass('round', shell, 0, .99, .173, .33, .306, .346);
  part('round', accent, 0, .57, .233, .284, .389, .209, [-.15, 0, 0]);
  part('round', face, 0, .902, .518, .064, .041, .033);
  eyes(.139, 1.017, .467, .065);
  part('box', '#fff4e2', 0, .823, .508, .082, .055, .035);
  for (const side of sides) {
    part('round', shade, .243 * side, 1.207, .101, .105, .116, .072, [0, 0, -.41 * side]);
    part('round', accent, .244 * side, 1.211, .155, .06, .072, .024, [0, 0, -.41 * side]);
    part('round', accent, .093 * side, .871, .466, .097, .066, .079);
    part('round', shade, .215 * side, .177, .09, .145, .11, .186);
    const paw = appendage(.265 * side, .657, .179, { axis: 'x', amplitude: .16, speed: 5.4, phase: side });
    paw('round', shell, .035 * side, -.117, .08, .095, .171, .114, [-.73, 0, .275 * side]);
    paw('round', shine, .058 * side, -.198, .195, .089, .062, .104);
  }
  tail(0, .311, -.432)('round', shell, 0, .03, -.243, .146, .122, .314, [.22, 0, 0]);
  return { y: .61, z: -.14, scale: .76, stride: .82, motion: 'hop' };
}

function iceTern({ part, mass, eyes, wings, appendage, shell, accent, shade, shine }) {
  mass('round', shell, 0, .72, -.203, .255, .277, .501, [-.12, 0, 0]);
  mass('round', accent, 0, .986, .226, .255, .241, .253);
  part('round', shade, 0, 1.125, .222, .224, .132, .208, [0, 0, 0]);
  eyes(.134, 1.023, .407, .054);
  part('cone', shade, 0, .931, .555, .068, .264, .071, [1.54, 0, 0]);
  part('cone', shine, 0, .93, .636, .034, .125, .034, [1.54, 0, 0]);
  wings(.194, .753, -.08, (wing, side) => {
    wing('round', shell, side * .259, .018, -.069, .36, .055, .172, [0, .29 * side, .072 * side]);
    for (let index = 0; index < 4; index++)
      wing('gem', index > 1 ? shade : accent, side * (.36 + index * .113), .008, -.123 - index * .08,
        .188, .044, .091, [0, side * (.51 + index * .16), side * -.027]);
    wing('gem', shine, side * .379, .052, -.026, .264, .034, .034, [0, side * .44, 0]);
  });
  for (const side of sides) {
    const fork = appendage(0, .67, -.591, { axis: 'y', amplitude: .14, speed: 3.4, phase: side * Math.PI / 2 });
    fork('gem', shell, side * .142, .036, -.209, .098, .043, .363, [.04, -.45 * side, 0]);
    fork('gem', accent, side * .231, .044, -.384, .056, .027, .166, [.04, -.46 * side, 0]);
    part('round', shade, side * .103, .394, .003, .047, .13, .059, [.25, 0, .32 * side]);
    part('round', shine, side * .122, .295, .045, .058, .028, .105);
  }
  return { y: .72, z: -.20, scale: .57, stride: .38, motion: 'fly' };
}

function glacierMuskox({ part, mass, eyes, appendage, shell, accent, shade, shine, face }) {
  mass('round', shell, 0, .758, -.201, .495, .428, .633);
  mass('round', shell, 0, .951, .294, .465, .443, .405);
  part('round', shade, 0, .777, .595, .271, .185, .177);
  part('round', accent, 0, .764, .722, .208, .115, .082);
  part('round', face, 0, .814, .778, .094, .028, .038);
  eyes(.161, .993, .609, .064);
  part('round', shade, 0, .602, .323, .218, .278, .233);
  for (const side of sides) {
    const curve = [[.091, 1.246, .468], [.282, 1.25, .472], [.437, 1.107, .476], [.501, .949, .503], [.572, 1.047, .56], [.624, 1.172, .583]];
    for (let index = 0; index < curve.length - 1; index++) {
      const points = [curve[index], curve[index + 1]].map(([x, y, z]) => [side * x, y, z]);
      segment(part, index === 4 ? 'cone' : 'round', index < 2 ? shade : accent, ...points, .117 - index * .018);
    }
    part('round', shade, side * .412, 1.097, .297, .118, .074, .108, [0, 0, side * -.31]);
    for (let index = 0; index < 4; index++) {
      part('gem', index % 2 ? shell : shade, side * (.389 + Math.sin(index) * .035), .508 - index * .019, .19 - index * .235,
        .13, .264 - index * .017, .188, [0, 0, side * .25]);
    }
    for (const z of [.23, -.53]) {
      const foot = appendage(side * .327, .42, z, { axis: 'x', amplitude: .10, speed: 4.6, phase: side * z * 7 });
      foot('round', shell, 0, -.124, 0, .128, .184, .142);
      foot('round', shade, 0, -.269, .025, .136, .129, .146);
      foot('gem', shine, side * .045, -.317, .116, .049, .033, .054);
    }
  }
  return { y: .78, z: -.19, scale: .91, stride: .43, motion: 'walk' };
}

function rimeWyrm({ part, mass, eyes, tail, appendage, shell, accent, shade, shine, face }) {
  mass('round', shell, 0, .652, -.208, .302, .342, .502, [-.37, 0, 0]);
  mass('round', shell, 0, 1.047, .244, .321, .262, .323);
  part('round', accent, 0, .755, .198, .195, .29, .176, [-.28, 0, 0]);
  part('round', accent, 0, .936, .507, .205, .099, .161);
  part('round', face, 0, .984, .66, .074, .019, .022);
  eyes(.154, 1.094, .495, .064);
  for (const side of sides) {
    part('gem', shine, side * .209, 1.321, .115, .067, .207, .08, [-.73, 0, -.43 * side]);
    part('round', shade, side * .28, 1.013, .243, .113, .08, .119, [0, .54 * side, .31 * side]);
    const fin = appendage(side * .217, .745, -.089, { axis: 'z', amplitude: .23, speed: 4.1, phase: side * 2.8 });
    for (let index = 0; index < 4; index++) {
      fin('gem', index === 2 ? shade : shine, side * (.139 + index * .067), .041 - index * .078,
        -.077 - index * .109, .15, .076, .201, [0, side * -.61, side * -.43]);
    }
  }
  for (let index = 0; index < 3; index++) part('gem', shine, 0, .906 - index * .07, -.254 - index * .139,
    .085, .153 + index * .017, .112, [-.43, .24, 0]);
  const coil = tail(0, .47, -.52);
  const bends = [[0, 0, 0], [.135, -.04, -.254], [.363, .006, -.441], [.609, .119, -.443], [.736, .272, -.302]];
  for (let index = 0; index < bends.length - 1; index++)
    segment(coil, 'round', index % 2 ? shell : shade, bends[index], bends[index + 1], .166 - .028 * index);
  coil('gem', shine, .741, .328, -.262, .099, .202, .123, [-.61, 0, -.12]);
  return { y: .66, z: -.20, scale: .67, stride: .32, motion: 'float' };
}

function avalancheRam({ part, mass, eyes, appendage, shell, accent, shade, shine, face }) {
  mass('round', shell, 0, .756, -.229, .385, .37, .559);
  mass('round', shade, 0, 1.022, .34, .328, .295, .328, [.21, 0, 0]);
  part('round', accent, 0, .901, .569, .229, .133, .136);
  part('round', face, 0, .925, .681, .064, .037, .023);
  eyes(.15, 1.072, .585, .057);
  part('gem', shine, 0, 1.254, .409, .103, .148, .091, [.16, .24, 0]);
  for (const side of sides) {
    const horn = [[.153, 1.233, .334], [.34, 1.404, .284], [.518, 1.385, .218], [.595, 1.246, .163],
      [.592, 1.07, .206], [.504, .993, .306], [.429, 1.066, .406]];
    for (let index = 0; index < horn.length - 1; index++) {
      const points = [horn[index], horn[index + 1]].map(([x, y, z]) => [side * x, y, z]);
      segment(part, index === 5 ? 'cone' : 'round', index < 3 ? shade : accent, ...points, .132 - .014 * index);
    }
    for (const z of [.139, -.531]) {
      const leg = appendage(side * .256, .54, z, { axis: 'x', amplitude: .13, speed: 5.8, phase: side * z * 6 });
      leg('round', shell, 0, -.101, 0, .138, .244, .153);
      leg('round', shade, 0, -.327, .05, .107, .131, .126);
      leg('box', accent, 0, -.434, .066, .187, .15, .22, [.1, 0, 0]);
    }
    for (let index = 0; index < 3; index++) {
      part('round', accent, side * .35, .713 + .074 * Math.sin(index), .108 - index * .266,
        .118, .226, .205, [-.35, 0, -.32 * side]);
    }
  }
  part('round', accent, 0, .828, -.746, .141, .139, .182, [-.3, 0, 0]);
  return { y: .76, z: -.226, scale: .78, stride: .6, motion: 'walk' };
}

export const frontierAnatomies = Object.freeze({
  'sand-cat': sandCat,
  'dune-skink': duneSkink,
  'sun-scarab': sunScarab,
  'mesa-griffin': mesaGriffin,
  'wind-gazelle': windGazelle,
  'snow-marmot': snowMarmot,
  'ice-tern': iceTern,
  'glacier-muskox': glacierMuskox,
  'rime-wyrm': rimeWyrm,
  'avalanche-ram': avalancheRam
});
