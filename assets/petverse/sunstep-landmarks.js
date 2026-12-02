import * as THREE from './vendor/three/three.module.min.js';

const TAU = Math.PI * 2;
const halves = [-1, 1];

function ridgeGeometry(peak, xSize, zSize, rotation, tint) {
  const sides = 12;
  const layers = [[1, -4], [.93, .05], [.68, .30], [.49, .56], [.26, .79], [.09, .94], [0, 1]];
  const color = new THREE.Color(tint);
  const cliffShade = new THREE.Color('#506775');
  const snow = new THREE.Color('#c5cfc6');
  const vertices = [];
  const colors = [];
  const indices = [];
  for (const [level, [width, height]] of layers.entries()) {
    for (let side = 0; side < sides; side++) {
      const angle = side / sides * TAU + rotation;
      const edge = 1 + Math.cos(side * 2.4 + level * .71) * .18;
      const elevation = level ? Math.max(-4, height * peak + (level === 6 ? 0 : Math.sin(side * 5.2 + level) * 1.9)) : height;
      vertices.push(Math.cos(angle) * width * xSize * edge + level * .38,
        elevation, Math.sin(angle) * width * zSize * edge - level * .25);
      const lit = color.clone().lerp(cliffShade, .11 + .19 * Math.sin(angle + .45) + (level % 2) * .10);
      if (level > 3) lit.lerp(snow, (level - 3) * .18);
      colors.push(lit.r, lit.g, lit.b);
      if (level === 0) continue;
      const index = level * sides + side;
      const next = level * sides + (side + 1) % sides;
      indices.push(index, next - sides, index - sides, index, next, next - sides);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

export function sculptSunstepHorizon(world, kit, batch) {
  const range = new THREE.Group();
  range.name = 'Sunstep mountain horizon';
  world.add(range);
  const rangeMaterial = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 1 });
  const ridgeLines = [
    [-32, -63, 18, 17, 11, '#719695'], [-19, -76, 22, 22, 14, '#678697'],
    [-3, -75, 17, 17, 12, '#7698a2'], [20, -75, 24, 19, 13, '#5e8395'],
    [42, -61, 20, 18, 12, '#7c99a0'], [56, -49, 17, 20, 13, '#718d8c'],
    [-47, -48, 17, 15, 14, '#78928c'], [-62, -6, 19, 13, 22, '#688e8d'],
    [67, 16, 20, 13, 21, '#709598'], [51, 50, 22, 19, 12, '#809598'],
    [-35, 60, 19, 21, 10, '#739694'], [-12, 71, 26, 21, 12, '#628899']
  ];
  for (const [index, [x, z, peak, width, depth, tint]] of ridgeLines.entries()) {
    const mountain = new THREE.Mesh(ridgeGeometry(peak, width, depth, index * .37, tint), rangeMaterial);
    mountain.position.set(x, -9.5 - (index % 3) * 1.7, z);
    range.add(mountain);
  }

  const cloudPaint = new THREE.MeshBasicMaterial({ color: '#e5eee8', fog: true });
  for (const [x, y, z, size] of [[-43, 19, -50, 1], [11, 23, -56, .84], [43, 17, -48, .90],
    [59, 24, 11, 1.09], [-63, 22, 22, .8], [-17, 19, 66, 1.1]]) {
    const cloud = new THREE.Group();
    cloud.position.set(x, y, z);
    for (const [index, [offsetX, offsetY, width, height]] of [[-4.9, .4, 3.7, 1.05], [-2.4, 1.2, 4, 1.63],
      [0, 2.1, 4.2, 2.21], [3.2, 1.1, 3.8, 1.75], [5.2, .35, 3.3, 1.18]].entries()) {
      kit.mesh(cloud, 'soft', cloudPaint, offsetX * size, offsetY * size, (index % 3) * .40,
        width * size, height * size, 2.55 * size);
    }
    batch(cloud);
    range.add(cloud);
  }
  return range;
}

export function plantSunstepBorders(decoration, permitted, random) {
  const beds = [
    [-5.9, 12.7, 2.03, 'hill'], [5.5, 5.2, 2.46, 'riverside'], [-4.4, 2.05, 1.45, 'garden'],
    [6.3, -.9, 1.33, 'garden'], [-7.3, -4.2, 1.6, 'garden'], [-11.5, -.15, 2, 'garden'],
    [10.3, 8.13, 1.58, 'riverside'], [14.0, 3.6, 2.10, 'riverside'],
    [-7.76, 21.8, 2.22, 'hill'], [5.12, 22.9, 1.41, 'hill'],
    [12.7, -20.8, 2.09, 'riverside'], [8.6, -13.7, 1.9, 'hill'],
    [-14.2, -12.2, 1.75, 'hill'], [-10.8, -14.9, 2.45, 'hill']
  ];
  for (const [cx, cz, spread, habitat] of beds) {
    const petals = habitat === 'garden' ? ['#f2b087', '#e4879b'] : habitat === 'riverside' ?
      ['#ffdf8a', '#c9c4f0'] : ['#e8ca99', '#f5e0ad'];
    if (permitted(cx, cz)) {
      decoration('facet', '#8e9783', cx, .33, cz, spread * .45, .48, spread * .27, random() * TAU);
      for (const side of halves) {
        decoration('canopy', habitat === 'riverside' ? '#78b097' : '#8cab6e', cx + side * .58, .41, cz - side * .25,
          spread * .38, .32, spread * .32, random() * TAU);
      }
    }
    for (let index = 0; index < 19; index++) {
      const angle = random() * TAU;
      const distance = Math.sqrt(random()) * spread;
      const x = cx + Math.cos(angle) * distance;
      const z = cz + Math.sin(angle) * distance * .82;
      if (!permitted(x, z)) continue;
      const height = .45 + random() * .55;
      decoration('grass', index % 2 ? '#7ba669' : '#9bb16e', x, .014, z, height, height, height, angle);
      if (index % 3 !== 0) continue;
      const stalk = .24 + random() * .22;
      decoration('beam', '#6d966d', x, stalk * .5, z, .019, stalk, .019, angle);
      decoration('round', petals[index % 2], x, stalk, z, .105, .053, .093, angle);
      decoration('round', '#f4c371', x, stalk + .047, z, .041, .025, .039, angle);
    }
  }
}
