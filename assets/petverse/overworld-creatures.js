const sides = [-1, 1];

function blossomBee({ part, mass, eyes, wings, appendage, shell, accent, shade, shine, face }) {
  mass('round', shell, 0, .64, -.20, .43, .36, .58);
  mass('round', shade, 0, .74, .35, .32, .27, .31);
  part('round', accent, 0, .661, .52, .25, .16, .18);
  part('round', face, 0, .662, .685, .052, .026, .022);
  eyes(.143, .815, .598, .063);
  for (const z of [-.44, -.18, .08]) {
    const scale = z < -.2 ? .82 : 1;
    part('ring', shade, 0, .65, z, .425 * scale, .35 * scale, .88);
  }
  wings(.25, .83, -.12, (wing, side) => {
    wing('round', '#e5e8ed', side * .31, .079, -.04, .365, .033, .219, [.17, .22 * side, .16 * side]);
    wing('round', '#f7eacb', side * .21, .041, -.218, .275, .027, .159, [.11, -.16 * side, .17 * side]);
    wing('beam', '#abbac8', side * .33, .098, -.06, .011, .48, .012, [0, .23 * side, Math.PI / 2]);
  });
  for (const side of sides) {
    const antenna = appendage(.125 * side, .95, .43, { axis: 'z', amplitude: .13, speed: 3.5, phase: side });
    antenna('beam', shade, .064 * side, .127, 0, .025, .31, .022, [.12, 0, -.43 * side]);
    antenna('round', shine, .13 * side, .26, .02, .059, .055, .046);
    for (const z of [.22, -.12, -.41]) {
      part('round', shade, .305 * side, .31, z, .087, .089, .107);
      if (z < 0) part('round', accent, .336 * side, .277, z + .03, .058, .063, .063);
    }
  }
  return { y: .63, z: -.13, scale: .67, stride: .35, motion: 'fly' };
}

function roseHedgehog({ part, mass, eyes, appendage, shell, accent, shade, shine, face }) {
  mass('round', shade, 0, .62, -.10, .48, .35, .60);
  mass('round', shell, 0, .67, .36, .36, .268, .33);
  part('round', accent, 0, .544, .59, .221, .13, .27);
  part('round', face, 0, .596, .829, .075, .046, .048);
  eyes(.157, .738, .591, .058);
  for (const side of sides) {
    part('round', accent, .272 * side, .858, .353, .097, .112, .069, [0, 0, -.39 * side]);
    for (const z of [.33, -.41]) {
      const foot = appendage(.26 * side, .29, z, { axis: 'x', amplitude: .13, speed: 7.2, phase: z * 4 + side });
      foot('round', shell, 0, -.105, .023, .105, .15, .14);
    }
  }
  for (let row = 0; row < 4; row++) {
    const z = .13 - .212 * row;
    for (let index = -2; index <= 2; index++) {
      if (row === 3 && Math.abs(index) === 2) continue;
      const x = .174 * index;
      const y = .93 - .060 * Math.abs(index) - .045 * row;
      const size = .128 + .009 * (2 - Math.abs(index));
      part('cone', (index + row) % 2 === 0 ? shell : shade, x, y, z, size, .32, size, [-.52 - row * .13, 0, -.21 * index]);
      part('gem', accent, x + index * .029, y + .117, z - .095, size * .54, .11, size * .53, [-.48, .1, -.21 * index]);
    }
  }
  for (const side of sides) {
    part('gem', shine, .427 * side, .69, -.24, .079, .116, .077, [-.28, .2 * side, -.63 * side]);
  }
  return { y: .61, z: -.08, scale: .69, stride: .70, motion: 'scuttle' };
}

function bellFawn({ part, mass, eyes, tail, appendage, shell, accent, shade, shine, face }) {
  mass('round', shell, 0, .73, -.13, .31, .28, .49);
  mass('round', shell, 0, 1.03, .22, .28, .31, .29, [-.22, 0, 0]);
  part('round', '#f3e3c0', 0, .76, .246, .19, .24, .13);
  part('round', accent, 0, .93, .472, .17, .14, .17);
  part('round', face, 0, .965, .619, .055, .033, .045);
  eyes(.122, 1.074, .463, .059);
  for (const side of sides) {
    part('round', shell, .262 * side, 1.26, .202, .193, .081, .111, [0, -.13 * side, .43 * side]);
    part('round', '#e8a38c', .273 * side, 1.273, .281, .141, .055, .032, [0, -.08 * side, .43 * side]);
    for (const z of [.21, -.452]) {
      const leg = appendage(.18 * side, .60, z, { axis: 'x', amplitude: .2, speed: 7, phase: side * 1.55 + z * 4.5 });
      leg('round', shell, 0, -.17, 0, .078, .24, .086, z < 0 ? [0, 0, .12 * side] : undefined);
      leg('round', shade, 0, -.399, .029, .084, .091, .12);
    }
    for (const [i, z] of [-.38, -.22, -.055].entries()) {
      part('round', accent, .25 * side, .866 - (i % 2) * .07, z, .044, .041, .049);
    }
    const bud = appendage(.128 * side, 1.285, .12, { axis: 'z', amplitude: .10, speed: 3, phase: side });
    bud('beam', '#8aa06c', .005 * side, .14, .03, .023, .275, .022, [.19, 0, -.30 * side]);
    bud('gem', shine, .045 * side, .285, .075, .083, .094, .073, [0, .17, -.18 * side]);
  }
  tail(0, .72, -.55)('round', accent, 0, .109, -.079, .095, .151, .10, [-.47, 0, 0]);
  return { y: .68, z: -.15, scale: .64, stride: 1.05, motion: 'hop' };
}

function irisMoth({ part, mass, eyes, wings, appendage, shell, accent, shade, shine, face }) {
  mass('round', shell, 0, .75, -.072, .24, .317, .40);
  mass('round', shade, 0, .927, .235, .286, .244, .238);
  part('round', '#f6b1b8', 0, .842, .392, .183, .112, .091);
  part('round', face, 0, .852, .472, .046, .021, .016);
  eyes(.134, .991, .425, .071);
  wings(.16, .783, .02, (wing, side) => {
    wing('round', shell, .431 * side, .14, -.07, .515, .326, .064, [-.08, 0, .47 * side]);
    wing('round', '#8885cf', .365 * side, -.13, -.17, .399, .235, .067, [.18, 0, -.19 * side]);
    wing('round', accent, .522 * side, .193, -.001, .23, .131, .04, [.1, 0, .49 * side]);
    wing('round', shade, .522 * side, .192, .036, .116, .079, .022, [0, 0, .49 * side]);
    wing('round', shine, .511 * side, .211, .055, .054, .043, .017);
    wing('gem', '#e899c2', .351 * side, -.148, -.10, .124, .071, .03, [.34, 0, -.57 * side]);
    wing('gem', '#e7baf5', .668 * side, -.079, -.115, .094, .054, .028, [.29, 0, .24 * side]);
  });
  for (const side of sides) {
    const feeler = appendage(.106 * side, 1.061, .235, { axis: 'z', amplitude: .19, speed: 3.6, phase: side });
    feeler('beam', shade, .124 * side, .125, .055, .022, .33, .022, [.22, 0, -.68 * side]);
    feeler('round', accent, .244 * side, .249, .083, .105, .042, .057, [.36, 0, .83 * side]);
    for (const z of [.13, -.10]) part('round', shell, .161 * side, .466, z, .08, .116, .097, [0, 0, -.29 * side]);
  }
  return { y: .73, z: -.08, scale: .54, stride: .31, motion: 'fly' };
}

function petalDrake({ part, mass, eyes, tail, wings, shell, accent, shade, shine, face }) {
  mass('round', shell, 0, .654, -.156, .37, .358, .54);
  mass('round', shell, 0, .919, .292, .33, .317, .31);
  part('round', '#e3bab2', 0, .739, .412, .24, .24, .205);
  part('round', '#e3bab2', 0, .823, .569, .227, .13, .18);
  part('round', face, 0, .855, .738, .066, .028, .026);
  eyes(.167, 1.001, .506, .064);
  for (const side of sides) {
    part('cone', accent, .179 * side, 1.245, .215, .112, .342, .102, [-.59, .18 * side, -.34 * side]);
    part('gem', shine, .253 * side, 1.092, .436, .078, .129, .078, [-.24, .2 * side, -.37 * side]);
    for (const [i, z] of [.275, .101, -.083].entries()) {
      part('round', i === 1 ? '#e56e99' : accent, .325 * side, .793 + i * .07, z, .154, .214, .068, [-.46 - .12 * i, .32 * side, -.66 * side]);
    }
    for (const z of [.265, -.44]) {
      part('round', shell, .242 * side, .304, z, .127, .216, .156, [.12, 0, -.12 * side]);
      part('round', shade, .263 * side, .153, z + .034, .114, .087, .124);
    }
  }
  wings(.273, .77, -.24, (wing, side) => {
    for (let index = 0; index < 3; index++) {
      const x = side * (.14 + index * .13);
      wing('gem', index === 2 ? shade : shell, x, .09 + index * .08, -.10 - index * .593 / 3,
        .27, .197, .106, [-.35 - .14 * index, .43 * side, -.34 * side]);
      wing('gem', accent, x + .034 * side, .14 + index * .08, -.063 - index * .188,
        .18, .113, .054, [-.34 - .13 * index, .44 * side, -.36 * side]);
    }
  });
  const plume = tail(0, .59, -.58);
  plume('round', shell, .106, .075, -.23, .111, .125, .32, [.23, -.35, 0]);
  plume('round', shade, .239, .158, -.445, .072, .086, .20, [.28, -.81, 0]);
  plume('gem', '#7baf8c', .37, .27, -.541, .075, .21, .05, [-.98, .37, -.55]);
  plume('gem', '#b6d38a', .43, .315, -.477, .055, .171, .037, [-.49, -.48, -.9]);
  return { y: .65, z: -.13, scale: .68, stride: .78, motion: 'walk' };
}

function canopyTreefrog({ part, mass, eyes, appendage, shell, accent, shade, shine, face }) {
  mass('round', shell, 0, .495, -.050, .43, .32, .50);
  mass('round', shell, 0, .645, .286, .457, .224, .317);
  part('round', '#d9e5ab', 0, .38, .239, .32, .17, .28);
  part('round', shade, 0, .557, .567, .246, .03, .065, [.10, 0, 0]);
  eyes(.207, .824, .456, .095);
  for (const side of sides) {
    part('round', shell, .218 * side, .785, .302, .172, .185, .172);
    part('round', face, .107 * side, .623, .586, .023, .015, .017);
    part('round', accent, .295 * side, .615, .51, .086, .050, .072);
    for (const z of [.06, -.44]) {
      const rear = z < 0;
      const leg = appendage(.285 * side, .351, z, { axis: 'x', amplitude: rear ? .23 : .12, speed: 6.1, phase: side });
      leg('round', rear ? shade : shell, .126 * side, rear ? .047 : -.092, -.028,
        rear ? .205 : .15, rear ? .157 : .095, rear ? .209 : .123, [.16, -.4 * side, -.27 * side]);
      leg('round', shell, .206 * side, -.163, .045, .177, .064, .135, [.12, .27 * side, 0]);
      for (let i = 0; i < 3; i++) {
        leg('round', accent, side * (.189 + i * .056), -.18, .174 - Math.abs(i - 1) * .038, .049, .037, .066);
      }
    }
    for (const [i, z] of [-.35, -.18, -.04].entries()) part('round', i % 2 ? shine : shade,
      .298 * side, .65, z, .042, .029, .043);
  }
  return { y: .47, z: -.09, scale: .69, stride: 1.20, motion: 'hop' };
}

function orchidMantis({ part, mass, eyes, wings, appendage, shell, accent, shade, shine, face }) {
  mass('round', shell, 0, .733, -.209, .244, .236, .527, [.38, 0, 0]);
  mass('round', shell, 0, .951, .115, .17, .366, .17, [.40, 0, 0]);
  mass('facet', accent, 0, 1.228, .207, .285, .204, .215);
  part('round', shade, 0, 1.142, .387, .119, .083, .062);
  part('round', face, 0, 1.149, .445, .059, .021, .02);
  eyes(.149, 1.268, .371, .081);
  wings(.14, .823, -.06, (wing, side) => {
    wing('round', shade, .174 * side, .026, -.289, .142, .075, .368, [.16, -.38 * side, 0]);
    wing('round', shell, .255 * side, .045, -.382, .163, .066, .379, [.16, -.49 * side, 0]);
    wing('round', '#e9a5b5', .313 * side, .062, -.471, .128, .044, .257, [.15, -.53 * side, 0]);
  });
  for (const side of sides) {
    const foreleg = appendage(.135 * side, .968, .242, { axis: 'x', amplitude: .17, speed: 6.2, phase: side * .9 });
    foreleg('round', shell, .159 * side, -.089, .135, .215, .092, .118, [0, -.22 * side, -.28 * side]);
    foreleg('round', accent, .306 * side, .011, .231, .133, .246, .083, [-.34, 0, -.44 * side]);
    foreleg('gem', '#f3a5b7', .341 * side, .107, .267, .158, .198, .072, [-.32, .17 * side, -.41 * side]);
    foreleg('gem', accent, .253 * side, .223, .269, .092, .19, .041, [0, .13 * side, .58 * side]);
    for (const z of [-.38, -.075]) {
      const leg = appendage(.198 * side, .577, z, { axis: 'x', amplitude: .14, speed: 7, phase: side * .8 + z * 6 });
      leg('beam', shell, .097 * side, -.135, -.055, .046, .38, .046, [.23, 0, .54 * side]);
      leg('beam', shade, .212 * side, -.349, .010, .033, .262, .041, [-.29, 0, .44 * side]);
      leg('round', accent, .255 * side, -.471, .062, .075, .042, .089);
    }
    part('beam', shade, .163 * side, 1.396, .174, .017, .307, .020, [.4, 0, -.45 * side]);
    part('round', shine, .229 * side, 1.531, .238, .040, .045, .045);
  }
  return { y: .66, z: -.16, scale: .66, stride: .71, motion: 'scuttle' };
}

function vineTapir({ part, mass, eyes, tail, appendage, shell, accent, shade, face }) {
  mass('round', shell, 0, .625, -.171, .451, .376, .62);
  part('round', '#b2be9e', 0, .63, -.369, .459, .380, .244, [.05, 0, 0]);
  mass('round', shell, 0, .80, .35, .322, .293, .321);
  part('round', shade, 0, .649, .56, .225, .174, .213);
  part('round', shade, 0, .566, .711, .144, .176, .127, [-.46, 0, 0]);
  part('round', face, 0, .518, .820, .083, .034, .027);
  eyes(.154, .845, .601, .054);
  for (const side of sides) {
    part('round', shell, .236 * side, 1.061, .277, .098, .153, .08, [-.12, 0, -.30 * side]);
    part('round', accent, .252 * side, 1.092, .34, .059, .096, .033, [-.08, 0, -.29 * side]);
    for (const z of [.194, -.52]) {
      const leg = appendage(.258 * side, .436, z, { axis: 'x', amplitude: .21, speed: 5.8, phase: side * 1.57 + z * 4.6 });
      leg('round', z < 0 ? shade : shell, 0, -.139, 0, .123, .179, .141);
      leg('round', shade, 0, -.288, .06, .139, .084, .132);
    }
    for (const [i, z] of [-.433, -.236, -.04].entries()) {
      part('gem', i === 1 ? '#9ab984' : '#79ad8d', .206 * side, 1.00 - i * .034, z,
        .092, .199, .043, [-.72, .36 * side, -.65 * side]);
      part('round', accent, .381 * side, .742 - .044 * i, z, .071, .052, .09, [0, -.41 * side, .15 * side]);
    }
  }
  tail(0, .58, -.726)('round', shade, 0, .051, -.087, .062, .067, .138, [.28, 0, 0]);
  return { y: .66, z: -.19, scale: .79, stride: .62, motion: 'walk' };
}

function canopyToucan({ part, mass, eyes, tail, wings, shell, accent, shade, shine, face }) {
  mass('round', shell, 0, .625, -.165, .286, .341, .443, [-.36, 0, 0]);
  mass('round', shade, 0, .922, .273, .264, .263, .269);
  part('round', '#ebedd5', 0, .779, .34, .218, .278, .174, [.17, 0, 0]);
  part('round', accent, 0, .904, .645, .212, .167, .357, [-.09, 0, 0]);
  part('round', '#df7957', 0, .873, .871, .149, .103, .168, [-.16, 0, 0]);
  part('round', face, 0, .854, .929, .103, .021, .111, [-.12, 0, 0]);
  eyes(.151, .989, .463, .064);
  wings(.226, .665, -.129, (wing, side) => {
    wing('round', shell, .233 * side, .058, -.118, .295, .118, .326, [-.04, -.46 * side, -.21 * side]);
    for (let index = 0; index < 3; index++) {
      wing('gem', index % 2 === 0 ? '#5299bf' : '#76b0c2', (.264 + .082 * index) * side, -.061, -.322 + index * .077,
        .16, .085, .259 - index * .036, [-.14, -.61 * side, -.24 * side]);
    }
    wing('gem', shine, .362 * side, .048, -.135, .113, .06, .113, [.16, -.24 * side, -.32 * side]);
  });
  const plume = tail(0, .553, -.512);
  for (const side of sides) {
    plume('gem', shell, .077 * side, -.079, -.189, .099, .083, .375, [.26, -.24 * side, .05 * side]);
    plume('gem', '#5696a0', .135 * side, -.16, -.339, .068, .059, .193, [.22, -.22 * side, .04 * side]);
    part('round', '#d4a77b', .126 * side, .301, .128, .083, .121, .115, [.29, 0, 0]);
    for (let i = 0; i < 3; i++) part('round', accent, .126 * side + (i - 1) * .054, .228, .233,
      .042, .035, .086, [.12, .15 * (i - 1), 0]);
  }
  return { y: .64, z: -.16, scale: .63, stride: .37, motion: 'fly' };
}

function jadeSerpent({ part, mass, eyes, tail, wings, appendage, shell, accent, shade, shine, face }) {
  mass('round', shell, .025, .619, -.086, .255, .412, .28, [.56, -.22, -.20]);
  mass('round', shell, 0, .929, .302, .343, .257, .321);
  part('round', accent, 0, .825, .522, .243, .095, .155);
  part('round', face, 0, .839, .658, .076, .018, .028);
  eyes(.177, .991, .505, .066);
  for (const side of sides) {
    part('round', shade, .111 * side, .897, .594, .024, .025, .024);
    const frill = appendage(.284 * side, 1.011, .207, { axis: 'y', amplitude: .17, speed: 2.8, phase: side * .85 });
    for (let index = 0; index < 3; index++) {
      frill('gem', index % 2 === 0 ? accent : '#84ceab', (.081 + index * .063) * side, .101 + index * .036, -.04 - index * .096,
        .091 + index * .014, .190 + index * .028, .076, [-.43 - index * .15, .34 * side, -.76 * side]);
    }
  }
  wings(.181, .612, -.189, (wing, side) => {
    wing('gem', '#60b6ab', .256 * side, .1, -.14, .315, .19, .07, [-.12, .16 * side, -.38 * side]);
    wing('gem', shine, .381 * side, .154, -.136, .14, .052, .031, [-.12, .18 * side, -.42 * side]);
  });
  const coil = tail(.021, .524, -.29);
  const spine = [
    [.111, -.14, -.18, .199, .206, .293, -.44], [.284, -.185, -.342, .155, .173, .245, -.79],
    [.439, -.114, -.458, .123, .135, .188, -1.27], [.57, .009, -.444, .080, .119, .176, -1.76]
  ];
  for (const [x, y, z, w, h, d, angle] of spine) {
    coil('round', shell, x, y, z, w, h, d, [-.21, angle, .08]);
    coil('round', shade, x, y - h * .62, z + .015, w * .79, h * .39, d * .86, [-.16, angle, .12]);
    coil('gem', accent, x + .035, y + h * .86, z, .067, .108, .053, [-.31, angle, -.34]);
  }
  coil('gem', shine, .617, .142, -.388, .08, .209, .071, [-.33, -.27, -.64]);
  return { y: .64, z: -.05, scale: .68, stride: .37, motion: 'float' };
}

export const gardenCanopyAnatomies = Object.freeze({
  'blossom-bee': blossomBee, 'rose-hedgehog': roseHedgehog, 'bell-fawn': bellFawn, 'iris-moth': irisMoth,
  'petal-drake': petalDrake, 'canopy-treefrog': canopyTreefrog, 'orchid-mantis': orchidMantis, 'vine-tapir': vineTapir,
  'canopy-toucan': canopyToucan, 'jade-serpent': jadeSerpent
});
