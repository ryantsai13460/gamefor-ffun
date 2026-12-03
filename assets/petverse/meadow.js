import * as THREE from './vendor/three/three.module.min.js';
import { createLeaderboardPavilion, createRebirthCave } from './cave.js?v=20261123-4';
import { EXPEDITION_BIOMES, EXPEDITION_STATION_RADIUS, OVERWORLD_BIOMES, REGION_SURVEYS,
  TRAVEL_BIOMES } from './biomes.js?v=20261203-5';
import { createExpeditionTerrain } from './expedition-art.js?v=20261203-5';
import { CRYSTAL_SITES, FARM_AREAS } from './farming.js?v=20261203-5';
import { GENERATOR_SITE } from './generator.js?v=20261202-7';
import { REBIRTH_ALTAR } from './model.js?v=20261203-6';
import { createOverworldTerrain, overworldHeight } from './overworld-art.js?v=20261202-3';
import { createSpecialRealms, specialRealmHeight } from './special-realm-art.js?v=20261203-5';
import { createWinterScenery } from './winter-art.js?v=20261202-7';
import { STORY_POSTS } from './story.js?v=20261203-5';
import { buildMeadowTuft, buildMeadowWater, buildSunstepSurface, createSunstepHeight, sunstepCreekDistance } from './sunstep-art.js?v=20261202-2';
import { createSunstepMaterials } from './sunstep-materials.js?v=20261202-2';
import { plantSunstepBorders, sculptSunstepHorizon } from './sunstep-landmarks.js?v=20261202-2';
import { createBlacksmith } from './blacksmith-art.js?v=20261203-2';
import { BLACKSMITH_BUILDING } from './realm16.js?v=20261203-2';
import { createResearchDistricts } from './research-site-art.js?v=20261203-5';
import { RARITY_SHOP_SITE, RESEARCH_DISTRICTS, SUNSTEP_RESEARCH_SITES } from './research-sites.js?v=20261203-5';

const TAU = Math.PI * 2;

function leafCluster() {
  const geometry = new THREE.IcosahedronGeometry(1, 2);
  const position = geometry.attributes.position;
  for (let index = 0; index < position.count; index++) {
    const x = position.getX(index);
    const y = position.getY(index);
    const z = position.getZ(index);
    const radius = 1 + .13 * Math.sin(x * 7 + z * 3) * Math.cos(z * 11 - y * 4) +
      .07 * Math.sin(y * 10 + z * 8);
    position.setXYZ(index, x * radius, y * radius, z * radius);
  }
  geometry.computeVertexNormals();
  return geometry;
}

function seededRandom(seed) {
  return function next() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 0x100000000;
  };
}

export function skyBackdrop(scene) {
  const geometry = new THREE.SphereGeometry(160, 20, 12);
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      horizon: { value: new THREE.Color('#dceecb') },
      zenith: { value: new THREE.Color('#78adcf') }
    },
    vertexShader: `varying vec3 worldDirection;
      void main() {
        worldDirection = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `varying vec3 worldDirection;
      uniform vec3 horizon;
      uniform vec3 zenith;
      void main() {
        float elevation = normalize(worldDirection).y;
        gl_FragColor = vec4(mix(horizon, zenith, smoothstep(-0.24, 0.56, elevation)), 1.0);
        #include <colorspace_fragment>
      }`
  });
  const sky = new THREE.Mesh(geometry, material);
  sky.name = 'petverse-sky';
  sky.renderOrder = -20;
  sky.frustumCulled = false;
  scene.add(sky);
  return { ...material.uniforms, follow: position => sky.position.copy(position) };
}

export function createMeadow(scene, kit, nodes, eggs) {
  const { mesh, paint, geometries } = kit;
  const world = new THREE.Group();
  scene.add(world);
  const sky = skyBackdrop(scene);
  const random = seededRandom(438217);
  const interactables = [];
  const obstacles = [];
  const nodeViews = new Map();
  const decorations = new Map();
  const meadowMaterial = createSunstepMaterials();
  const storyPosts = STORY_POSTS.filter(post => !post.areaId);
  const meadowGeometries = {
    grass: buildMeadowTuft(), canopy: leafCluster(), bark: new THREE.CylinderGeometry(.62, 1, 1, 10),
    root: new THREE.CylinderGeometry(.42, .90, 1, 7)
  };
  const hub = { x: 5.3, z: -7.4 };
  const sunstepHeight = createSunstepHeight([
    { x: 0, z: 11, radius: 3.0 },
    { x: 0, z: -3.68, radius: 4.85 },
    { x: -12.2, z: -5.7, radius: 3.4 },
    { x: -14, z: 21.15, radius: 4.75 },
    { x: -22, z: -18, radius: 7.7 },
    { x: 8.8, z: 12.99, radius: 2.7 },
    { ...BLACKSMITH_BUILDING, radius: 5.35 },
    ...Object.values(RESEARCH_DISTRICTS),
    ...SUNSTEP_RESEARCH_SITES.map(site => ({ ...site, radius: 2.3 })),
    { x: 17.75, z: -25.1, radius: 3.3 },
    ...storyPosts.map(point => ({ ...point, radius: 1 })),
    { ...hub, radius: 3.8 },
    ...nodes.map(({ x, z }) => ({ x, z, radius: 1.2 })),
    ...CRYSTAL_SITES.map(({ x, z }) => ({ x, z, radius: 1.5 }))
  ]);
  const terrainHeight = (x, z) => Math.max(sunstepHeight(x, z), overworldHeight(x, z, OVERWORLD_BIOMES), specialRealmHeight(x, z));

  function groupAt(x, y, z, parent = world) {
    const group = new THREE.Group();
    group.position.set(x, y + (parent === world ? terrainHeight(x, z) : 0), z);
    parent.add(group);
    return group;
  }

  function ground(geometry, color, x, y, z) {
    const surface = new THREE.Mesh(geometry, color?.isMaterial ? color : paint(color));
    surface.position.set(x, y, z);
    surface.receiveShadow = true;
    world.add(surface);
    return surface;
  }

  function label(parent, title, color, height, subtitle = '') {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 104;
    const pen = canvas.getContext('2d');
    pen.beginPath();
    pen.roundRect(12, 8, 488, 85, 40);
    pen.fillStyle = '#203a41';
    pen.fill();
    pen.lineWidth = 5;
    pen.strokeStyle = color;
    pen.stroke();
    pen.font = `bold ${subtitle ? 31 : 40}px system-ui`;
    pen.textAlign = 'center';
    pen.textBaseline = 'middle';
    pen.fillStyle = '#fff8e6';
    pen.fillText(title, 256, subtitle ? 39 : 50, 434);
    if (subtitle) {
      pen.font = '600 23px system-ui';
      pen.fillStyle = color;
      pen.fillText(subtitle, 256, 69, 434);
    }
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false }));
    sprite.position.y = height;
    sprite.scale.set(Math.min(5.6, 2.05 + title.length * .153), .80, 1);
    parent.add(sprite);
    return sprite;
  }

  function path(points, width, color, height = .035) {
    const curve = new THREE.CatmullRomCurve3(points.map(([x, z]) => new THREE.Vector3(x, height, z)));
    const vertices = [];
    const colors = [];
    const uvs = [];
    const indices = [];
    const middle = new THREE.Color(color);
    const pale = new THREE.Color('#b79e76');
    const verge = new THREE.Color('#8bb575');
    const tone = new THREE.Color();
    const rows = Math.max(12, Math.ceil(curve.getLength() / .33));
    const columns = Math.ceil(width / .34);
    for (let row = 0; row <= rows; row++) {
      const distance = row / rows;
      const p = curve.getPointAt(distance);
      const tangent = curve.getTangentAt(distance);
      const edge = width * (.49 + .055 * Math.sin(distance * 17.5));
      for (let column = 0; column <= columns; column++) {
        const side = column / columns * 2 - 1;
        const x = p.x + tangent.z * edge * side;
        const z = p.z - tangent.x * edge * side;
        const elevation = terrainHeight(x, z);
        const rise = Math.min(.092, .034 + elevation * .22);
        const creekEdge = THREE.MathUtils.smoothstep(sunstepCreekDistance(x, z), 1.9, 2.65);
        vertices.push(x, THREE.MathUtils.lerp(.039, p.y + elevation + rise, creekEdge), z);
        uvs.push(x / 3.1, z / 3.1);
        const border = Math.abs(side + Math.sin(x * 5.5 - z * .7) * .045);
        tone.copy(middle).lerp(pale, .12 + .16 * Math.cos(z * .59 + x * .69));
        if (Math.hypot(x, z) < 33) {
          tone.lerp(verge, THREE.MathUtils.smoothstep(border, .69, 1.02) * .84);
        }
        colors.push(tone.r, tone.g, tone.b);
        if (row && column) {
          const at = row * (columns + 1) + column;
          const back = at - columns - 1;
          indices.push(at - 1, back, at, at - 1, back - 1, back);
        }
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    // Winding may vary on the two ends of a trail, so both sides remain visible.
    ground(geometry, meadowMaterial('trail'), 0, 0, 0);
  }

  function decoration(shape, color, x, y, z, sx, sy, sz, yaw = 0, tilt = 0) {
    const key = `${shape}:${color}`;
    if (!decorations.has(key)) decorations.set(key, { shape, color, pieces: [] });
    decorations.get(key).pieces.push({ x, y: y + terrainHeight(x, z), z, sx, sy, sz, yaw, tilt });
  }

  function batchPlantedMeshes(parent) {
    const groups = new Map();
    for (const child of parent.children) {
      if (!child.isMesh || child.isInstancedMesh) continue;
      const key = `${child.geometry.id}:${child.material.id}:${child.castShadow}`;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(child);
    }
    for (const pieces of groups.values()) {
      if (pieces.length < 2) continue;
      const batch = new THREE.InstancedMesh(pieces[0].geometry, pieces[0].material, pieces.length);
      batch.receiveShadow = true;
      batch.castShadow = pieces[0].castShadow;
      pieces.forEach((piece, index) => {
        piece.updateMatrix();
        batch.setMatrixAt(index, piece.matrix);
        parent.remove(piece);
      });
      parent.add(batch);
    }
  }

  const island = ground(new THREE.CylinderGeometry(39, 38, .62, 96, 1, true), meadowMaterial('stone', '#7f956f'), 0, -.31, 0);
  island.rotation.y = .09;
  ground(new THREE.CylinderGeometry(38.5, 34, 3.2, 24), meadowMaterial('stone', '#87967c'), 0, -2.15, 0);
  ground(new THREE.CylinderGeometry(34, 29, 5.5, 20), meadowMaterial('stone', '#6f8f8d'), 0, -6.48, 0);
  ground(new THREE.CylinderGeometry(29, 23, 4.7, 16), meadowMaterial('stone', '#829896'), 0, -11.5, 0);
  const colorPatches = [
    [-15, -8, 10, '#91b980'], [15, -14, 11, '#98bd80'], [13, 17, 11, '#a4c485'],
    [-13, 15, 11, '#81b385'], [-10, -21, 8, '#8eb781']
  ].map(([x, z, radius, color]) => {
    const yaw = random() * TAU;
    return { x, z, radius, tint: new THREE.Color(color), cos: Math.cos(yaw), sin: Math.sin(yaw) };
  });
  world.add(buildSunstepSurface(terrainHeight, colorPatches, meadowMaterial('grass')));

  path([[.4, 24], [-1.8, 18], [0, 11], [1.5, 4], [0, -3.9], [1, -11], [-2.6, -18]], 3.1, '#d2ba90');
  path([[-25, 7], [-16, 4], [-11, 7], [-5, 5], [1.5, 4], [7.2, 8], [13.1, 11.4], [23.7, 9]], 2.65, '#d3ba90', .038);
  path([[-22, -13.3], [-19.4, -12.8], [-13, -13], [-8, -10], [0, -9], [6, -11], [13, -17], [21, -17]], 2.35, '#ccba91', .04);
  path([[1.0, 11.24], [3.75, 12.3], [6.14, 13.62], [8.8, 14.6]], 1.94, '#d9bf9c', .042);
  path([[-1.8, 18], [-6.45, 21.8], [-10.5, 24.2], [GENERATOR_SITE.x, GENERATOR_SITE.z]], 1.9, '#d0ba92', .042);
  path([[-1.05, 14.65], [-4.7, 16.5], [-7.81, 17.2], [-10, 16.84], [-10, 15.48]], 1.5, '#d0ba92', .047);
  path([[-25.75, 7.2], [-24.7, 5.35], [-21.6, 7.48], [-19.3, 8.65], [-17.0, 6.8]], 1.43, '#d0b89a', .049);
  path([[-23.62, 12.05], [-21.6, 9.5], [-21.6, 7.48]], 1.38, '#d0b89a', .05);
  path([[8.7, 9.02], [8.23, 4.53], [9.49, -.19], [9.86, -2.84]], 1.61, '#d5c19d', .05);
  path([[9.49, -.19], [11.25, 1.29], [12.08, 3.87]], 1.37, '#d5c19d', .051);
  path([[-16, 4], [-15.32, 2.24], [-14, 1.25]], 1.38, '#cdb996', .05);
  path([[8.81, 14.62], [10.17, 16.63], [10.48, 18.21], [10.29, 21.42]], 1.41, '#d5bc96', .051);
  path([[-9.8, 6.45], [-8.01, 5.34], [RARITY_SHOP_SITE.x, RARITY_SHOP_SITE.z + 1.21]], 1.24, '#d5bc96', .052);

  const portal = groupAt(hub.x, 0, hub.z);
  portal.name = 'Atlas Plaza';
  const copper = kit.steel('#cbb285', true);
  const blue = paint('#9ddbd9', .34, .34);
  const portalLight = new THREE.MeshBasicMaterial({ color: '#a8d8ce', transparent: true, opacity: .26, side: THREE.DoubleSide, depthWrite: false });
  mesh(portal, 'beam', '#7a8880', 0, .10, 0, 5.38, .20, 4.10);
  mesh(portal, 'beam', '#acc3b1', 0, .25, 0, 4.82, .13, 3.64);
  mesh(portal, 'beam', '#788f8c', 0, .34, .16, 3.59, .07, 2.70);
  for (const side of [-1, 1]) {
    mesh(portal, 'beam', '#6d8584', side * 1.86, .52, 0, .81, .47, .82);
    mesh(portal, 'box', '#719992', side * 1.85, 1.16, 0, .52, 1.38, .48);
    mesh(portal, 'box', copper, side * 1.86, 1.86, 0, .62, .10, .61);
    mesh(portal, 'gem', blue, side * 1.85, 2.13, 0, .17, .37, .18);
    obstacles.push({ x: hub.x + side * 1.86, z: hub.z, radius: .38, height: 2.45 });
  }
  const rim = new THREE.Mesh(new THREE.TorusGeometry(1.38, .133, 12, 44), copper);
  rim.position.y = 1.87;
  portal.add(rim);
  const aperture = new THREE.Mesh(new THREE.CircleGeometry(1.24, 44), portalLight);
  aperture.userData.bloom = '#6bcec8';
  aperture.position.y = 1.87;
  portal.add(aperture);
  for (let index = 0; index < 8; index++) {
    const angle = index * TAU / 8;
    mesh(portal, 'gem', blue, Math.sin(angle) * 1.37, 1.87 + Math.cos(angle) * 1.37, .11, .12, .17, .10, [0, 0, -angle]);
  }
  label(portal, 'Dimension Atlas', '#b8e8da', 3.85);
  interactables.push({ ...hub, id: 'dimension-atlas', type: 'travel', label: 'Open Dimension Atlas', radius: 3, group: portal });

  const fieldViews = new Map();
  const fieldSigns = [
    { x: -1.93, z: 13.28, light: '#ffe2a7', soil: '#939c70', fabric: '#c0865e' },
    { x: 13.14, z: -6.0, light: '#b8e6b5', soil: '#71957d', fabric: '#568a77' },
    { x: -.04, z: -15.5, light: '#ead2f7', soil: '#818d79', fabric: '#84749c' }
  ];
  FARM_AREAS.forEach((area, index) => {
    const marker = fieldSigns[index];
    if (!marker) return;
    const sign = groupAt(marker.x, 0, marker.z);
    for (const side of [-1, 1]) {
      mesh(sign, 'beam', '#87958a', side * .55, .09, 0, .23, .18, .23);
      mesh(sign, 'box', '#776854', side * .55, .70, 0, .11, 1.29, .11);
      mesh(sign, 'gem', paint(marker.light, .13), side * .55, 1.45, 0, .09, .13, .09);
    }
    mesh(sign, 'box', '#536760', 0, 1.09, 0, 1.24, .46, .14);
    mesh(sign, 'box', marker.fabric, 0, 1.08, .077, 1.12, .34, .02);
    mesh(sign, 'gem', marker.light, 0, 1.07, .116, .16, .13, .038);
    for (const site of CRYSTAL_SITES.filter(item => item.areaId === area.id)) {
      const base = ground(new THREE.CircleGeometry(1.12 + .14 * index, 8), marker.soil, site.x, .060, site.z);
      base.rotation.x = -Math.PI / 2;
      base.rotation.z = site.x * .12;
      base.scale.y = .79;
    }
    const open = label(sign, area.label, marker.light, 2.22);
    const requirement = area.rebirths ? `Level ${area.level} · Rebirth ${area.rebirths}` : `Level ${area.level} to mine`;
    const locked = area.level > 1 ? label(sign, area.label, '#f4cead', 2.22, requirement) : null;
    fieldViews.set(area.id, { open, locked });
    if (locked) open.visible = false;
  });
  const expedition = createExpeditionTerrain(kit, { groupAt, ground, label, path, batch: batchPlantedMeshes, sites: CRYSTAL_SITES, eggs });
  const overworld = createOverworldTerrain(kit, { groupAt, ground, label, batch: batchPlantedMeshes, sites: CRYSTAL_SITES, eggs,
    biomes: OVERWORLD_BIOMES, stationRadius: EXPEDITION_STATION_RADIUS });
  const realms = createSpecialRealms(kit, { groupAt, label, batch: batchPlantedMeshes, sites: CRYSTAL_SITES, eggs,
    winterScenery: createWinterScenery });
  for (const [id, view] of [...expedition.fieldViews, ...overworld.fieldViews, ...realms.fieldViews]) fieldViews.set(id, view);

  const creek = buildMeadowWater(world, kit, meadowMaterial);
  obstacles.push(...creek.obstacles);
  const bridge = groupAt(16.8, .08, 10.5);
  bridge.rotation.y = -.18;
  for (let i = 0; i < 16; i++) {
    const x = (i - 7.5) * .44;
    mesh(bridge, 'box', meadowMaterial('wood', i % 2 ? '#b47f55' : '#ba9167'),
      x, .10 + .13 * Math.cos(x / 2.1), 0, .40, .19, 3.15);
  }
  for (const side of [-1, 1]) {
    mesh(bridge, 'box', meadowMaterial('wood', '#8d655b'), 0, .47, side * 1.54, 7.2, .11, .14);
    for (const x of [-3.4, -1.7, 1.7, 3.4]) {
      mesh(bridge, 'box', meadowMaterial('wood', '#88645b'), x, .32, side * 1.54, .22, .91, .25);
      mesh(bridge, 'box', meadowMaterial('stone', '#a5a388'), x, .78, side * 1.54, .27, .10, .30);
    }
  }
  batchPlantedMeshes(bridge);

  const roost = groupAt(0, 0, -5.3);
  mesh(roost, 'beam', meadowMaterial('stone', '#b1967b'), 0, .095, 0, 5.2, .19, 3.65);
  mesh(roost, 'beam', meadowMaterial('stone', '#e0cbb8'), 0, .18, 0, 4.55, .11, 3.28);
  mesh(roost, 'box', meadowMaterial('stone', '#eed8bb'), 0, .23, 3.1, 5.4, .24, 1.01);
  for (let index = 0; index < 16; index++) {
    const angle = index * TAU / 16;
    const stone = ['#d7bda0', '#c7aa92', '#e4cdb4'][index % 3];
    mesh(roost, 'box', meadowMaterial('stone', stone), Math.cos(angle) * 4.04, .18, Math.sin(angle) * 2.64,
      .73, .10, .45, [0, Math.PI / 2 - angle, 0]);
  }
  for (const side of [-1, 1]) {
    const x = side * 2.68;
    mesh(roost, 'beam', meadowMaterial('stone', '#d7b99d'), x, 1.92, -.98, .37, 3.59, .37).castShadow = true;
    mesh(roost, 'box', meadowMaterial('stone', '#a47765'), x, .43, -.98, .94, .29, .93);
    mesh(roost, 'round', meadowMaterial('stone', '#db986f'), x, 3.79, -.98, .42, .36, .42);
    mesh(roost, 'gem', paint('#ffc987', .19), x, 3.2, -.40, .25, .34, .23).userData.bloom = true;
    for (const y of [.70, 1.67, 2.56, 3.37]) {
      mesh(roost, 'beam', meadowMaterial('stone', '#bc8d78'), x, y, -.98, .43, .09, .43);
    }
  }
  const archGeometry = new THREE.TorusGeometry(2.7, .36, 8, 28, Math.PI);
  const arch = new THREE.Mesh(archGeometry, meadowMaterial('stone', '#e2a187'));
  arch.position.set(0, 3.55, -.98);
  arch.castShadow = true;
  roost.add(arch);
  const archTrim = new THREE.Mesh(new THREE.TorusGeometry(2.71, .10, 6, 28, Math.PI), paint('#fff0d1'));
  archTrim.position.set(0, 3.59, -.66);
  roost.add(archTrim);
  mesh(roost, 'gem', paint('#ffd38d', .28), 0, 6.21, -.48, .38, .49, .32, [0, .38, .15]).userData.bloom = true;
  mesh(roost, 'box', '#708f78', 0, 4.17, -1.02, 1.26, .41, .24);
  mesh(roost, 'gem', '#fcdb8e', 0, 4.17, -.86, .16, .16, .08);
  batchPlantedMeshes(roost);

  const embergeode = eggs.find(egg => egg.id === 'embergeode');
  const expeditionEggs = new Set(TRAVEL_BIOMES.map(biome => biome.eggId));
  eggs.filter(egg => !egg.bestiary && egg !== embergeode && !expeditionEggs.has(egg.id)).forEach((egg, index) => {
    const x = index % 2 === 0 ? -3.08 : 3.08;
    const z = -2.75 - Math.floor(index / 2) * 4.2;
    const plinth = groupAt(x, 0, z);
    const color = index % 2 === 0 ? '#dfab70' : '#a6bdd5';
    mesh(plinth, 'beam', '#9f9f87', 0, .22, 0, 1.15, .44, 1.15);
    mesh(plinth, 'beam', '#f0dfc0', 0, .51, 0, 1.03, .15, 1.03);
    mesh(plinth, 'beam', '#b6af91', 0, .65, 0, .57, .18, .57);
    const shell = mesh(plinth, 'round', color, 0, 1.26, 0, .47, .62, .47, [0, 0, index % 2 === 0 ? -.18 : .18]);
    shell.castShadow = true;
    for (let i = 0; i < 6; i++) {
      const angle = i * TAU / 6;
      mesh(plinth, 'round', index % 2 ? '#e6e8f2' : '#ffebbd', Math.sin(angle) * .40, 1.24 + Math.sin(angle * 2) * .14, Math.cos(angle) * .4, .13, .095, .13);
    }
    label(plinth, egg.name || egg.label, index % 2 ? '#c7c6e5' : '#ffd18e', 2.58);
    interactables.push({ type: 'egg', id: egg.id, label: egg.name || egg.label, x, z, group: plinth });
    obstacles.push({ x, z, radius: .82 });
  });

  const workshop = groupAt(-12.2, 0, -5.7);
  mesh(workshop, 'box', meadowMaterial('stone', '#aca388'), 0, .22, 0, 5.0, .44, 4.5);
  mesh(workshop, 'box', meadowMaterial('wood', '#e0c59c'), 0, 1.42, -.26, 4.47, 2.4, 3.63).castShadow = true;
  mesh(workshop, 'cone', meadowMaterial('stone', '#54766a'), 0, 3, -.26, 3.64, 2.25, 3.34, [0, Math.PI / 4, 0]).castShadow = true;
  mesh(workshop, 'box', '#49634e', -1.38, 3.43, -.96, .53, 1.37, .59);
  mesh(workshop, 'box', '#749382', -1.38, 4.15, -.96, .72, .24, .75);
  mesh(workshop, 'box', '#796453', 0, 1.12, 1.60, 1.15, 1.76, .18);
  mesh(workshop, 'box', meadowMaterial('wood', '#a17c65'), 0, 1.11, 1.72, .83, 1.52, .14);
  mesh(workshop, 'round', '#ffd586', .29, 1.10, 1.81, .06, .065, .06);
  for (const side of [-1, 1]) {
    mesh(workshop, 'box', meadowMaterial('wood', '#917266'), side * 2.13, 1.45, 1.66, .22, 2.46, .29);
    mesh(workshop, 'box', meadowMaterial('wood', '#a5836c'), side * 1.51, 2.37, 1.62, 1.52, .18, .14, [0, 0, side * .31]);
    mesh(workshop, 'box', '#8c7562', side * 1.45, 1.57, 1.60, .89, .85, .19);
    mesh(workshop, 'box', paint('#edb45e', .29), side * 1.45, 1.57, 1.72, .69, .65, .13);
    mesh(workshop, 'box', '#f6e0ad', side * 1.45, 1.57, 1.80, .076, .69, .07);
  }
  label(workshop, 'Workshop', '#dacc93', 4.95);
  batchPlantedMeshes(workshop);
  obstacles.push({ x: -12.2, z: -6.0, radius: 2.40, height: 4.45 });
  interactables.push({ type: 'upgrade', id: 'upgrades', label: 'Workshop', x: -12.2, z: -3.45, group: workshop });
  const blacksmith = createBlacksmith(kit, { groupAt, label, batch: batchPlantedMeshes });
  interactables.push(blacksmith.target);
  obstacles.push(...blacksmith.obstacles);
  const research = createResearchDistricts(kit, { groupAt: (x, z) => groupAt(x, 0, z), label, batch: batchPlantedMeshes });
  interactables.push(...research.interactables);
  obstacles.push(...research.obstacles);

  const rebirthCave = createRebirthCave(world, kit, { origin: REBIRTH_ALTAR, egg: embergeode, label, batch: batchPlantedMeshes });
  interactables.push(...rebirthCave.targets);
  obstacles.push(...rebirthCave.obstacles);
  const pavilion = createLeaderboardPavilion(world, kit, { label, batch: batchPlantedMeshes });
  interactables.push(pavilion.target);
  obstacles.push(...pavilion.obstacles);
  const caveTrail = groupAt(-16.25, 0, -12.72);
  mesh(caveTrail, 'beam', '#726f5c', 0, .67, 0, .115, 1.34, .115);
  mesh(caveTrail, 'box', '#8b8263', -.08, 1.39, 0, .98, .46, .136);
  mesh(caveTrail, 'cone', '#c3ba8a', -.68, 1.39, .012, .243, .42, .123, [0, 0, Math.PI / 2]);
  mesh(caveTrail, 'gem', paint('#87bfb2', .16), -.16, 1.38, .104, .135, .14, .046);
  label(caveTrail, 'Rebirth Cave', '#c6e7d3', 2.36);

  const originalSites = CRYSTAL_SITES.filter(site => !expedition.fieldViews.has(site.areaId) &&
    !overworld.fieldViews.has(site.areaId) && !realms.fieldViews.has(site.areaId));
  const limits = [...nodes, ...interactables, ...originalSites, ...fieldSigns, ...storyPosts, rebirthCave.waitingArea,
    { x: 0, z: 11 }, { x: 7.4, z: 5.5 }];
  interactables.push(...expedition.interactables, ...overworld.interactables, ...realms.interactables);
  obstacles.push(...expedition.obstacles, ...overworld.obstacles, ...realms.obstacles);
  const markers = new Map(realms.markers);
  for (const survey of REGION_SURVEYS) {
    if (markers.has(survey.id)) continue;
    const marker = groupAt(survey.x, 0, survey.z);
    marker.name = survey.label;
    mesh(marker, 'beam', '#758b86', 0, .18, 0, .74, .36, .74);
    mesh(marker, 'box', '#acb89d', 0, .57, 0, .36, .48, .36);
    const beacon = mesh(marker, 'gem', paint('#bdf1d2', .29, .23), 0, .94, 0, .25, .38, .25);
    const sign = label(marker, 'Survey ' + survey.label, '#bdf1d2', 1.95);
    markers.set(survey.id, { beacon, sign });
    interactables.push({ ...survey, type: 'survey', label: 'Survey ' + survey.label, group: marker });
  }
  const nearGenerator = (x, z) => Math.hypot(x - GENERATOR_SITE.x - .78, z - GENERATOR_SITE.z + 2.15) <= 4.7;
  const nearExpedition = (x, z) => EXPEDITION_BIOMES.some(biome =>
    Math.hypot(x - biome.x, z - biome.z) <= 14.5 || Math.hypot(x - biome.entry.x, z - biome.entry.z) <= 4.8);
  for (const node of nodes) {
    const center = groupAt(node.x, 0, node.z);
    const baseColor = { bloom: '#788f5e', stone: '#87948f', crystal: '#9a9c9a' }[node.kind];
    mesh(center, 'beam', baseColor, 0, .084, 0, 1.15, .168, 1.15);
    const resource = groupAt(0, .09, 0, center);
    if (node.kind === 'bloom') {
      for (let i = 0; i < 5; i++) {
        const angle = i * TAU / 5;
        const x = Math.cos(angle) * .44;
        const z = Math.sin(angle) * .44;
        const h = .37 + random() * .39;
        mesh(resource, 'beam', '#597953', x, h * .5, z, .045, h, .045, [Math.sin(angle) * .12, 0, Math.cos(angle) * .13]);
        for (let p = 0; p < 5; p++) {
          const petal = p * TAU / 5;
          mesh(resource, 'round', i % 2 ? '#eeac80' : '#e6a3a2', x + Math.sin(petal) * .18, h + .11, z + Math.cos(petal) * .18, .18, .099, .17);
        }
        mesh(resource, 'round', paint('#ffdb82', .09), x, h + .12, z, .17, .114, .17);
      }
    } else if (node.kind === 'stone') {
      for (let i = 0; i < 5; i++) {
        const angle = i * TAU / 5;
        const scale = .27 + random() * .31;
        mesh(resource, 'facet', ['#91a8a3', '#a9b5ac', '#6d8285'][i % 3], Math.cos(angle) * .56, scale * .52, Math.sin(angle) * .50, scale * 1.17, scale * .74, scale, [.1, angle, .08]);
      }
    } else {
      for (let i = 0; i < 5; i++) {
        const angle = i * TAU / 5;
        const h = .42 + random() * .52;
        mesh(resource, 'gem', paint(i % 2 ? '#b5d4e4' : '#7fbfaa', .17, .15), Math.cos(angle) * .42, h * .58, Math.sin(angle) * .43,
          h * .32, h, h * .34, [Math.sin(angle) * .41, angle, Math.cos(angle) * .34]);
      }
    }
    const halo = mesh(center, 'ring', paint('#fff0bd', .14), 0, .21, 0, 1.13, 1.13, 1.13, [Math.PI / 2, 0, 0]);
    halo.visible = false;
    batchPlantedMeshes(resource);
    nodeViews.set(node.id, { resource, halo });
    interactables.push({ type: 'gather', id: node.id, label: node.label, x: node.x, z: node.z, group: center });
  }

  function pillar(x, z) {
    const marker = groupAt(x, 0, z);
    mesh(marker, 'beam', '#807d6a', 0, .18, 0, .32, .36, .32);
    mesh(marker, 'beam', '#87725f', 0, .97, 0, .11, 1.6, .11);
    mesh(marker, 'box', '#8b6f5d', 0, 1.8, 0, .47, .13, .47);
    mesh(marker, 'box', paint('#f8d182', .35), 0, 2.03, 0, .29, .37, .29);
    mesh(marker, 'cone', '#b38a6d', 0, 2.30, 0, .42, .27, .42, [0, Math.PI / 4, 0]);
    mesh(marker, 'gem', '#f4be77', 0, 2.48, 0, .08, .11, .08);
  }
  for (const [x, z] of [[-2.2, 13.6], [2.9, 11.8], [-4.4, 2.3], [3.9, .45], [-7.9, 3.9], [8.4, 10.5], [13.1, 12.2]]) pillar(x, z);

  // Meadow cover uses instancing so plant count does not multiply draw calls.
  for (let i = 0; i < 560; i++) {
    const x = (random() - .5) * 74;
    const z = (random() - .5) * 74;
    if (Math.hypot(x, z) > 37.6 || nearGenerator(x, z) || rebirthCave.occupies(x, z) || blacksmith.occupies(x, z, .65) ||
        research.occupies(x, z, .31) ||
        limits.some(point => Math.hypot(point.x - x, point.z - z) < 2.15)) continue;
    if (Math.abs(x - 1) < 2.45 && z > -10 || Math.abs(z - 6) < 2.35 && Math.abs(x) < 16 || Math.abs(x - 18) < 2.8) continue;
    const tint = ['#78a66b', '#9bc486', '#6fa163', '#b3ca79'][i % 4];
    const scale = .10 + random() * .25;
    const yaw = random() * TAU;
    if (nearExpedition(x, z)) continue;
    decoration('grass', tint, x, .016, z, .71 + scale, .45 + scale, .76 + scale, yaw);
    if (i % 7 === 0) decoration('round', ['#edd3a3', '#f1ab96', '#bacdd1'][i % 3], x, .48, z, .155, .09, .155);
  }
  for (let i = 0; i < 58; i++) {
    const angle = random() * TAU;
    const distance = 10.5 + random() * 28;
    const x = Math.cos(angle) * distance;
    const z = Math.sin(angle) * distance;
    if (Math.abs(x) < 4.5 || Math.abs(z - 5.5) < 3.8 && Math.abs(x) < 26 || Math.abs(x - 17) < 3 ||
      nearGenerator(x, z) || rebirthCave.occupies(x, z, .7) || blacksmith.occupies(x, z, 1.4) || research.occupies(x, z, 1.48) ||
      (x > -23 && x < -13 && Math.abs(z + 12.7) < 1.65) ||
      limits.some(point => Math.hypot(point.x - x, point.z - z) < 3.25)) continue;
    const size = .68 + random() * .86;
    if (nearExpedition(x, z)) continue;
    const colors = [
      ['#4c8d74', '#679e80', '#8dc092'], ['#588b70', '#72a47a', '#abc08a'],
      ['#73976b', '#90ab73', '#b3bf82'], ['#5a9686', '#74ac93', '#9fc2a2']
    ][i % 4];
    const wood = i % 3 === 2 ? '#787063' : '#776757';
    decoration('bark', wood, x, size * 1.17, z, .33 * size, 2.31 * size, .31 * size, angle, .09);
    for (let bough = 0; bough < 4; bough++) {
      const branch = angle + bough * 1.92;
      const dx = Math.cos(branch);
      const dz = Math.sin(branch);
      decoration('root', wood, x + dx * size * .43, .22 * size, z + dz * size * .43,
        .16 * size, 1.05 * size, .17 * size, -branch, 1.24);
      decoration('bark', wood, x + dx * size * .50, (2.0 - bough * .06) * size, z + dz * size * .50,
        .12 * size, 1.61 * size, .12 * size, -branch, -.55 - bough * .10);
    }
    for (let crown = 0; crown < 6; crown++) {
      const angleAt = angle + crown * 2.22;
      const offset = crown === 5 ? .10 : .75 + .13 * Math.sin(angleAt);
      const width = crown === 5 ? 1.04 : 1.04 + .21 * Math.cos(angleAt);
      decoration('canopy', colors[crown % colors.length], x + Math.cos(angleAt) * size * offset, size * (2.35 + crown * .14),
        z + Math.sin(angleAt) * size * offset, size * width, size * (.61 + .1 * (crown % 3)), size * (width * .84), angleAt);
    }
    if (i % 4 === 0) decoration('facet', '#a2a89a', x + size * .63, .26, z, size * .57, .46, size * .67, angle);
    obstacles.push({ x, z, radius: .35 * size, height: 3.6 * size });
  }
  const streamside = seededRandom(5376);
  for (let index = 0; index < 48; index++) {
    const z = -21.3 + streamside() * 47;
    const x = (z > 8 ? 16.6 + (z - 8) * .17 : 16.7 + Math.sin(z * .25) * 1.08) +
      (index % 2 ? -1 : 1) * (2.55 + streamside() * .86);
    if (limits.some(point => Math.hypot(point.x - x, point.z - z) < 1.5) ||
        (Math.abs(z - 10.5) < 3.1 && Math.abs(x - 16.8) < 4.2)) continue;
    const height = .40 + streamside() * .47;
    decoration('grass', '#729678', x, .015, z, .37, height, .37, streamside() * TAU);
    if (index % 3 === 0) decoration('round', '#efc293', x, height * .78, z - .10, .089, .19, .087);
  }
  plantSunstepBorders(decoration, (x, z) => !nearGenerator(x, z) && !nearExpedition(x, z) &&
    !rebirthCave.occupies(x, z, .52) && !blacksmith.occupies(x, z, .65) && !research.occupies(x, z, .65) && sunstepCreekDistance(x, z) > 2.9 &&
    !limits.some(point => Math.hypot(x - point.x, z - point.z) < 1.18), seededRandom(404712));
  const grassPaint = new Map();
  const transform = new THREE.Object3D();
  for (const { shape, color, pieces } of decorations.values()) {
    if (shape === 'grass' && !grassPaint.has(color)) {
      const material = paint(color).clone();
      material.side = THREE.DoubleSide;
      grassPaint.set(color, material);
    }
    const materialKind = { canopy: 'leaves', bark: 'bark', root: 'bark', facet: 'stone' }[shape];
    const material = shape === 'grass' ? grassPaint.get(color) :
      materialKind ? meadowMaterial(materialKind, color) : paint(color);
    const plant = new THREE.InstancedMesh(meadowGeometries[shape] || geometries[shape], material, pieces.length);
    plant.receiveShadow = true;
    plant.castShadow = shape === 'facet' || shape === 'canopy' || shape === 'bark';
    pieces.forEach(({ x, y, z, sx, sy, sz, yaw, tilt }, i) => {
      transform.position.set(x, y, z);
      transform.scale.set(sx, sy, sz);
      transform.rotation.set(0, yaw, tilt, 'YXZ');
      transform.updateMatrix();
      plant.setMatrixAt(i, transform.matrix);
    });
    world.add(plant);
  }

  const horizon = sculptSunstepHorizon(world, kit, batchPlantedMeshes);
  function updateScenery(time, graphics, position, progress) {
    creek.update(time, graphics);
    portalLight.opacity = graphics.reducedMotion ? .26 : .26 + Math.sin(time * 1.65) * .048;
    horizon.visible = !position || Math.max(Math.abs(position.x), Math.abs(position.z)) < 60;
    overworld.updateScenery(time, graphics, position);
    realms.updateScenery(time, graphics, position, progress);
    blacksmith.updateScenery(time, graphics, position);
    research.update(time, graphics, position);
  }

  return { interactables, obstacles, nodeViews, rebirthCave, fieldViews, sky, terrainHeight, updateScenery, markers };
}
