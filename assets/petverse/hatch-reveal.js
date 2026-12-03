import * as THREE from './vendor/three/three.module.min.js';
import { isChromaticMaterial } from './appearance-labels.js?v=20261203-6';
import { animateCompanion, createModelKit, createPet, disposeModelInstances, petModelBounds } from './models.js?v=20261203-6';
import { petForm } from './pet-forms.js?v=20261203-6';
import { rareGlowStrength } from './preferences.js?v=20261203-6';
import { qualityPresets } from './render-quality.js?v=20261202-2';

const TAU = Math.PI * 2;
const smooth = THREE.MathUtils.smoothstep;
const standardTiming = { crackAt: .70, splitAt: 1.55, emergeAt: 1.80, openedAt: 2.40, endAt: 4.85 };
const metalTiming = { crackAt: .82, splitAt: 1.78, emergeAt: 2.18, openedAt: 3.02, endAt: 6.00 };
const giantTiming = { crackAt: .80, splitAt: 1.90, emergeAt: 2.32, openedAt: 3.14, endAt: 6.10 };

const styles = {
  forest: { room: '#12332f', shadow: '#254839', spark: '#caf0a4', segments: 6, effect: 'leaf' },
  ocean: { room: '#112e43', shadow: '#1e4860', spark: '#b3f8ee', segments: 6, effect: 'bubble' },
  crystal: { room: '#28304b', shadow: '#46547e', spark: '#d7faff', segments: 6, effect: 'shard' },
  volcanic: { room: '#412623', shadow: '#624139', spark: '#ffc46e', segments: 7, effect: 'ember' },
  celestial: { room: '#272743', shadow: '#463965', spark: '#e7d7fa', segments: 7, effect: 'star' },
  mechanical: { room: '#263439', shadow: '#445358', spark: '#f5d68e', segments: 8, effect: 'coil' }
};

const variantLights = {
  shiny: '#fff0ad', metallic: '#adc8ff', chrome: '#d8f1ff', 'shiny-chrome': '#ecddff', gold: '#ffbb54',
  diamond: '#b4fbff', obsidian: '#b591ed', titanium: '#7fffe5', mythic: '#fbacd7', giant: '#ffd692',
  'giant-titanium': '#caffee'
};

const metalThemes = {
  metallic: { room: '#1b2840', shadow: '#3d536d', spark: '#d6edff', metal: '#8caad0', mark: 'hex', rank: 1 },
  chrome: { room: '#18313b', shadow: '#355663', spark: '#dff8ff', metal: '#cadfe5', mark: 'split', rank: 2 },
  gold: { room: '#392a20', shadow: '#665034', spark: '#ffd67e', metal: '#ce9038', mark: 'sun', rank: 3 },
  diamond: { room: '#18323b', shadow: '#2b5562', spark: '#a0f5ff', metal: '#53bed2', mark: 'kite', rank: 4 },
  obsidian: { room: '#251f39', shadow: '#44365d', spark: '#d6b4fa', metal: '#78569e', mark: 'facet', rank: 5 },
  titanium: { room: '#142d38', shadow: '#315560', spark: '#caffef', metal: '#7fa6ad', mark: 'shield', rank: 6 }
};

const isTitanium = variant => petForm(variant).material === 'titanium';

function revealType(variant) {
  const form = petForm(variant);
  if (form.size === 'giant') return { kind: 'giant', priority: form.material === 'titanium' ? 102 : 101 };
  if (form.shiny) return { kind: 'shiny', priority: form.material === 'chrome' ? 22 : 21 };
  if (Object.hasOwn(metalThemes, variant)) return { kind: 'metallic', priority: metalThemes[variant].rank, metal: metalThemes[variant] };
  return { kind: 'standard', priority: 0 };
}

export function eggRevealStyle(egg, charged = false) {
  if (charged || /forgeglow|mechanical|cybernetic/i.test(egg.id)) return 'mechanical';
  if (/starforged|galaxy/i.test(egg.id)) return 'celestial';
  if (/gemrift|chromatic|winter|snowflake|peppermint/i.test(egg.id)) return 'crystal';
  const name = `${egg.id} ${egg.habitatId || ''} ${egg.biomeId || ''}`;
  if (/glasswater|coast|tidal|tide|ocean|shore/i.test(name)) return 'ocean';
  if (/cinder|relic|ember|caldera|volcan/i.test(name)) return 'volcanic';
  if (/frost|glacier|crystal|amber|sunstone|shard/i.test(name)) return 'crystal';
  if (/moon|astral|cosmic|nova|night|dream/i.test(name)) return 'celestial';
  return 'forest';
}

function featuredHatchIndex(entries) {
  let featured = -1;
  let highest = 0;
  for (const [index, { pet }] of entries.entries()) {
    const { priority } = revealType(pet.variant);
    if (priority <= highest) continue;
    highest = priority;
    featured = index;
  }
  return featured;
}

const jagged = [0, .06, -.045, .024, -.058, .053, -.010, .044, -.052, .04, 0];

function border(t, panel, style) {
  const row = Math.min(9, Math.floor(t * 10));
  const fracture = THREE.MathUtils.lerp(jagged[row], jagged[row + 1], t * 10 - row);
  const wave = style.effect === 'coil' ? 0 : fracture * (panel % 2 ? 1 : -1);
  return TAU * panel / style.segments + wave;
}

function shellPoint(y, theta, style) {
  const bell = Math.pow(Math.sin(Math.PI * y), .54 + .16 * y) * (1.12 - .38 * y);
  const facets = style.effect === 'shard' ? .93 + .08 * Math.cos(6 * theta) : 1;
  return [Math.cos(theta) * bell * facets, 2.25 * y, Math.sin(theta) * bell * facets];
}

function shellGeometry(panel, style, body) {
  const vertices = [];
  const colors = [];
  const triangles = [];
  const rows = 21;
  const splits = style.effect === 'shard' ? 4 : 8;
  for (let row = 0; row < rows; row += 1) {
    const y = row / (rows - 1);
    for (let step = 0; step <= splits; step += 1) {
      const u = step / splits;
      const theta = THREE.MathUtils.lerp(border(y, panel, style), border(y, panel + 1, style), u);
      vertices.push(...shellPoint(y, theta, style));
      const broadBand = Math.exp(-Math.pow((y - .44 - .032 * Math.sin(theta * 6)) * 10, 2));
      const tracer = Math.pow(.5 + .5 * Math.cos(theta * 13 + y * 34), 3) * broadBand;
      const speckle = .06 * Math.pow(.5 + .5 * Math.sin(theta * 21 + y * 58), 7);
      const metalTrim = style.effect === 'coil' && (step <= 1 || step >= splits - 1) ? .36 : 0;
      const color = body.clone().multiplyScalar(.61 + y * .46 + speckle - tracer * .13)
        .lerp(new THREE.Color(style.spark), broadBand * .37 + tracer * .19 + metalTrim);
      colors.push(color.r, color.g, color.b);
      if (!row || !step) continue;
      const p = row * (splits + 1) + step;
      triangles.push(p - splits - 2, p - 1, p - splits - 1, p - splits - 1, p - 1, p);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(triangles);
  geometry.computeVertexNormals();
  return geometry;
}

function crackGeometry(panel, style) {
  const sections = [];
  for (let row = 1; row < 10; row += 1) {
    const y = row / 10;
    const theta = border(y, panel, style);
    const [x, height, z] = shellPoint(y, theta, style);
    sections.push(x * 1.012, height, z * 1.012);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(sections, 3));
  return geometry;
}

function makeMotes(kit, scene, style, color, rare) {
  const shape = { leaf: 'soft', bubble: 'round', shard: 'gem', ember: 'facet', star: 'gem', coil: 'ring' }[style.effect];
  const bubble = style.effect === 'bubble';
  const cacheKey = `hatch-bubble-${color}`;
  if (bubble && !kit.materials.has(cacheKey)) kit.materials.set(cacheKey,
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: .62, wireframe: true }));
  const material = bubble ? kit.materials.get(cacheKey) : kit.paint(color, rare ? .62 : .24, 0, 'soft');
  return Array.from({ length: rare ? 20 : 12 }, (_, index) => {
    const part = kit.mesh(scene, shape, material, 0, 0, 0, 1, 1, 1);
    part.visible = false;
    return part;
  });
}

function makeGiantStage(kit, room, glow, effects) {
  const dais = new THREE.Group();
  room.add(dais);
  const stone = kit.paint('#27303d', 0, .27, 'polished');
  const trim = kit.paint(glow, .29, .57, 'polished');
  const backdrop = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms: { color: { value: new THREE.Color(glow) }, mist: { value: room.background } },
    vertexShader: `
      varying vec2 point;
      void main() {
        point = uv;
        gl_Position = vec4(position.xy, 1.0, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 color;
      uniform vec3 mist;
      varying vec2 point;
      void main() {
        vec2 center = (point - vec2(.49, .53)) * vec2(1.08, 1.26);
        float light = exp(-dot(center, center) * 5.9);
        float horizon = exp(-pow(abs(point.y - .23) * 5.3, 1.55));
        float ray = exp(-pow(abs(center.x + center.y * .46) * 5.5, 1.7));
        vec3 value = mix(mist * .18, mist * 1.09, light + horizon * .15);
        value += color * (light * .037 + horizon * .035 + ray * light * .045);
        gl_FragColor = vec4(value, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
    depthWrite: false, depthTest: false
  }));
  backdrop.frustumCulled = false;
  backdrop.renderOrder = -1;
  room.add(backdrop);
  // Wide tiers and small crystal fixtures give the player a fixed scale reference as the camera pulls back.
  kit.mesh(dais, 'beam', stone, 0, -.57, 0, 2.90, .34, 2.9);
  kit.mesh(dais, 'beam', stone, 0, -.84, 0, 3.67, .19, 3.67);
  kit.mesh(dais, 'ring', trim, 0, -.38, 0, 2.88, 2.88, .21, [Math.PI / 2, 0, 0]);
  kit.mesh(dais, 'ring', trim, 0, -.71, 0, 3.61, 3.61, .18, [Math.PI / 2, 0, 0]);
  for (let index = 0; index < 8; index++) {
    const angle = index / 8 * TAU + Math.PI / 8;
    const x = Math.cos(angle) * 2.30;
    const z = Math.sin(angle) * 2.30;
    kit.mesh(dais, 'facet', stone, x, -.18, z, .19, .52, .19, [0, angle, 0]);
    kit.mesh(dais, 'gem', trim, x, .19, z, .107, .25, .107, [.18, angle, -.15]);
  }
  const lanterns = new THREE.Group();
  room.add(lanterns);
  const surround = kit.paint('#414853', 0, .33, 'polished');
  for (let index = 0; index < 5; index++) {
    const angle = Math.PI * (1.13 + index * .19);
    const x = Math.cos(angle) * 6.1;
    const z = Math.sin(angle) * 6.1;
    const height = 1.10 + (2 - Math.abs(index - 2)) * .46;
    kit.mesh(lanterns, 'facet', surround, x, height * .34 - .73, z, .33, height, .34, [0, angle, .11 * (index - 2)]);
    kit.mesh(lanterns, 'gem', trim, x, height - .56, z, .15, .37 + height * .15, .14, [0, angle, .11 * (index - 2)]);
  }
  const halo = kit.mesh(room, 'ring', trim, 0, 2.3, -4.1, 2.5, 2.5, .18);
  halo.visible = false;
  const crest = new THREE.Group();
  halo.add(crest);
  for (let index = 0; index < 6; index++) {
    const angle = index / 6 * TAU;
    kit.mesh(crest, 'gem', trim, Math.cos(angle) * 1.06, Math.sin(angle) * 1.06, 0, .048, .10, .12, [0, 0, angle]);
  }
  let wave, waveMaterial;
  if (effects) {
    waveMaterial = new THREE.MeshBasicMaterial({ color: glow, transparent: true, opacity: 0, depthWrite: false });
    wave = kit.mesh(room, 'ring', waveMaterial, 0, -.02, 0, .35, .35, .12, [Math.PI / 2, 0, 0]);
    wave.visible = false;
  }
  return { halo, crest, wave, waveMaterial, backdrop };
}

function makeMetalStage(kit, room, theme, effects) {
  const arch = new THREE.Group();
  arch.position.set(0, 1.65, -2.85);
  room.add(arch);
  const plate = kit.steel(theme.metal, true);
  const dark = kit.paint(theme.shadow, 0, .42, 'soft');
  const trace = kit.paint(theme.spark, .39, .34, 'polished');
  const light = new THREE.MeshBasicMaterial({ color: theme.spark, transparent: true, opacity: 0,
    depthWrite: false, side: THREE.DoubleSide });
  // A solid foundry arch frames the egg. The light climbs the inlays once as the shell separates.
  for (const side of [-1, 1]) {
    kit.mesh(arch, 'box', dark, side * 1.67, -.25, 0, .34, 3.6, .53, [0, 0, side * .17]);
    kit.mesh(arch, 'box', plate, side * 1.74, -.24, .281, .11, 3.37, .075, [0, 0, side * .17]);
    kit.mesh(arch, 'facet', plate, side * 1.52, 1.42, .06, .26, .38, .26, [0, 0, side * .17]);
    kit.mesh(arch, 'box', light, side * 1.83, -.08, .34, .025, 2.70, .035, [0, 0, side * .17]);
    kit.mesh(room, 'facet', dark, side * 1.95, .01, -.74, .31, .36, .42, [.05, side * .29, 0]);
    if (effects) kit.mesh(room, 'gem', trace, side * 1.95, .32, -.74, .086, .24, .10, [0, 0, side * .27]);
  }
  kit.mesh(arch, 'box', dark, 0, 1.72, .06, 2.70, .22, .43);
  kit.mesh(arch, 'box', plate, 0, 1.73, .294, 2.70, .055, .09);
  const crest = new THREE.Group();
  arch.add(crest);
  crest.position.set(0, .56, .33);
  kit.mesh(crest, 'ring', plate, 0, 0, 0, .69, .69, .22);
  const marker = (shape, x, y, w, h, r = 0, color = trace) => kit.mesh(crest, shape, color, x, y, .1, w, h, .07, [0, 0, r]);
  if (theme.mark === 'split') {
    for (const side of [-1, 1]) marker('box', side * .153, 0, .14, .70, -.39, side < 0 ? trace : plate);
  } else if (theme.mark === 'hex') {
    marker('facet', 0, 0, .42, .36, .28);
    marker('facet', 0, 0, .251, .221, .28, plate).position.z = .17;
  } else if (theme.mark === 'sun') {
    for (let index = 0; index < 8; index++) {
      const angle = index * TAU / 8;
      marker('box', Math.sin(angle) * .35, Math.cos(angle) * .35, .059, .16, -angle);
    }
    marker('bead', 0, 0, .238, .238);
  } else if (theme.mark === 'kite') {
    marker('gem', 0, 0, .33, .44);
    marker('gem', 0, .015, .154, .247, 0, plate).position.z = .18;
  } else if (theme.mark === 'facet') {
    marker('gem', -.12, -.01, .18, .35, -.29);
    marker('gem', .15, -.01, .17, .27, .32, plate);
  } else {
    marker('facet', 0, 0, .36, .40, .30, plate);
    marker('box', 0, .03, .091, .65, 0);
    marker('box', 0, .14, .46, .074);
  }
  crest.visible = false;
  let orbit;
  if (effects) {
    orbit = new THREE.Group();
    room.add(orbit);
    for (let index = 0; index < 8; index++) {
      const angle = index / 8 * TAU;
      kit.mesh(orbit, 'gem', index % 2 ? plate : trace, Math.sin(angle), index % 2 * .13, Math.cos(angle),
        .051, .115, .056, [0, angle, .19]);
    }
  }
  return { crest, light, orbit };
}

function makeFinishLight(kit, room, variant) {
  if (isTitanium(variant)) {
    const material = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
      uniforms: { strength: { value: 0 } },
      vertexShader: `varying vec2 localPoint;
        void main() {
          localPoint = (uv - 0.5) * 2.0;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: `uniform float strength;
        varying vec2 localPoint;
        void main() {
          float radius = length(localPoint);
          float veil = (1.0 - smoothstep(0.19, 0.97, radius)) * 0.49;
          float core = (1.0 - smoothstep(0.05, 0.49, radius)) * 0.31;
          gl_FragColor = vec4(0.53, 0.98, 1.0, (veil + core) * strength);
        }`
    });
    const halo = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
    halo.name = 'Titanium aura';
    halo.visible = false;
    room.add(halo);
    const spill = new THREE.PointLight('#9cffee', 0, 9, 1.75);
    room.add(spill);
    return { halo, spill };
  }
  if (variant !== 'metallic') return null;
  const material = new THREE.MeshBasicMaterial({ color: '#dcefff', transparent: true, opacity: .82, depthWrite: false });
  const points = Array.from({ length: 10 }, (_, index) => {
    const sparkle = new THREE.Group();
    kit.mesh(sparkle, 'gem', material, 0, 0, 0, .18, .78, .18);
    kit.mesh(sparkle, 'gem', material, 0, 0, 0, .13, .48, .13, [0, 0, Math.PI / 2]);
    sparkle.visible = false;
    sparkle.rotation.z = .07 + index % 3 * .15;
    room.add(sparkle);
    return sparkle;
  });
  return { points, material };
}

function makeSlot(kit, egg, entry, style, effects, glowStrength) {
  const { pet, species } = entry;
  const { kind, metal } = revealType(pet.variant);
  const giant = kind === 'giant';
  const titanium = isTitanium(pet.variant);
  const colors = metal || (titanium ? metalThemes.titanium : style);
  const room = new THREE.Scene();
  room.background = new THREE.Color(colors.room);
  room.fog = new THREE.FogExp2(colors.room, giant ? .022 : .036);
  const glow = metal?.spark || variantLights[pet.variant] || style.spark;
  const key = new THREE.DirectionalLight('#fffadb', 2.3);
  const rim = new THREE.DirectionalLight(glow, 2.4);
  key.position.set(-3, 7, 5);
  rim.position.set(4, 3, -4);
  room.add(key, rim, new THREE.HemisphereLight('#edfaf4', '#857777', 2.0));
  const basePaint = kit.paint(colors.shadow, 0, .28, 'polished');
  const trace = kit.paint(glow, .28, .32, 'polished');
  const chamber = giant ? makeGiantStage(kit, room, glow, effects) : null;
  const foundry = metal ? makeMetalStage(kit, room, metal, effects) : null;
  const finishLight = effects && glowStrength > 0 ? makeFinishLight(kit, room, pet.variant) : null;
  kit.mesh(room, 'beam', basePaint, 0, -.17, 0, 1.52, .31, 1.52);
  kit.mesh(room, 'beam', basePaint, 0, -.34, 0, 1.82, .10, 1.82);
  kit.mesh(room, 'ring', trace, 0, -.027, 0, 1.54, 1.54, .31, [Math.PI / 2, 0, 0]);
  kit.mesh(room, 'ring', basePaint, 0, -.406, 0, 2.42, 2.42, .24, [Math.PI / 2, 0, 0]);
  for (let i = 0; i < 12; i += 1) {
    const angle = i / 12 * TAU;
    kit.mesh(room, 'gem', trace, Math.cos(angle) * 1.49, -.12, Math.sin(angle) * 1.49, .043, .035, .057, [0, angle, 0]);
  }
  const shell = new THREE.Group();
  shell.scale.setScalar(giant ? 1.29 : 1);
  shell.position.y = .05;
  room.add(shell);
  const panelMaterial = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide,
    flatShading: style.effect === 'shard', roughness: style.effect === 'coil' ? .24 : .52,
    metalness: style.effect === 'coil' ? .63 : .12, emissive: glow, emissiveIntensity: .14 });
  const seamMaterial = new THREE.LineBasicMaterial({ color: colors.spark, transparent: true, opacity: 0 });
  const pieces = [], seams = [];
  for (let panel = 0; panel < style.segments; panel += 1) {
    const mesh = new THREE.Mesh(shellGeometry(panel, style, new THREE.Color(egg.color || '#ffd48a')), panelMaterial);
    const line = new THREE.Line(crackGeometry(panel, style), seamMaterial);
    shell.add(mesh, line);
    pieces.push(mesh);
    seams.push(line);
  }
  // This light is seen through the cracks and between the shell panels before the creature appears.
  const light = new THREE.PointLight(glow, 0, 6.5, 2);
  light.position.set(0, .90, .0);
  room.add(light);
  const creature = createPet(species, pet.variant, kit);
  room.add(creature);
  const base = creature.scale.clone();
  if (creature.userData.aura) creature.userData.aura.visible = false;
  const box = petModelBounds(creature);
  const bounds = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  creature.visible = false;
  const rare = Object.hasOwn(variantLights, pet.variant);
  const motes = effects && !metal ? makeMotes(kit, room, kind === 'shiny' ? styles.celestial : style, glow, rare) : [];
  const camera = new THREE.PerspectiveCamera(35, 1, .05, 90);
  return { room, shell, camera, pieces, seams, seamMaterial, panelMaterial, light, creature, base, bounds, center,
    motes, rare, giant, kind, chamber, foundry, rim, species, effects, finishLight, glowStrength };
}

function animateSlot(slot, style, timing, time, aspect, index, reduced) {
  const { shell, creature, camera, pieces, seams, seamMaterial, base, bounds, center, light, motes, rare,
    giant, kind, chamber, foundry, rim, species, effects, finishLight, glowStrength } = slot;
  const { crackAt, splitAt, emergeAt, openedAt, endAt } = timing;
  const opening = smooth(time, splitAt, openedAt);
  const cracks = reduced ? 0 : smooth(time, crackAt, splitAt);
  const rise = smooth(time, emergeAt, openedAt + .42);
  const fadedShell = time > openedAt + .24;
  const angle = style.effect === 'coil' ? Math.PI * .22 * opening : 0;
  const shake = reduced ? 0 : .039 * Math.sin(time * 8) * (1 - cracks) + Math.sin((time - crackAt) * 13) * .090 * cracks * (1 - opening);
  shell.visible = !fadedShell && !reduced;
  shell.rotation.set(shake * .37, time * .21 * (1 - opening), shake);
  shell.position.y = .05 + Math.abs(shake) * .12;
  seamMaterial.opacity = .92 * cracks * (1 - opening);
  const count = Math.max(2, Math.ceil(cracks * 9));
  for (let i = 0; i < pieces.length; i += 1) {
    const theta = (i + .5) / pieces.length * TAU;
    const piece = pieces[i];
    const flare = style.effect === 'shard' ? 1.66 : style.effect === 'bubble' ? 1.29 : 1.39;
    piece.position.set(Math.cos(theta) * opening * flare, opening * (style.effect === 'bubble' ? .69 : .24) - opening ** 3 * 1.10,
      Math.sin(theta) * opening * flare);
    piece.rotation.set(Math.sin(theta) * opening * 1.03, angle * (i % 2 ? 1 : -1), -Math.cos(theta) * opening * 1.03);
    seams[i].geometry.setDrawRange(i % 2 ? 9 - count : 0, count);
    seams[i].visible = cracks > .03 && opening < .22;
  }
  light.intensity = (effects ? giant ? 12 : 9 : 2.0) * cracks * (1 - Math.pow(opening, 1.8));
  const reveal = time >= emergeAt || reduced;
  const flying = Boolean(creature.userData.featuredRig?.flight) || /phoenix|bird|moth|butterfly|dragon|griffin|wyvern/.test(species.shape);
  creature.visible = reveal;
  const reaction = reduced ? 0 : Math.sin(Math.PI * smooth(time, emergeAt, openedAt + .69));
  const landing = giant && !reduced ? smooth(time, emergeAt, openedAt + .18) : 1;
  const settle = (1 - landing) * reaction;
  if (reveal) {
    creature.scale.copy(base).multiplyScalar(reduced ? 1 : (giant ? .57 + .43 * rise : .32 + .68 * rise));
    creature.position.y = reduced ? 0 : giant ? settle * (flying ? .63 : .21) : (-.25 + .25 * rise) + reaction * .30;
    creature.rotation.y = reduced ? .20 : (giant ? .72 - .94 * landing : .48 - .33 * rise) + reaction * .18 + .055 * Math.sin(time * 1.4 + index);
    animateCompanion(creature, time, { reducedMotion: reduced, celebration: reaction, state: reaction > .15 ? 'celebrating' : 'idle',
      greeting: giant ? reaction * .37 : 0, activity: giant && flying ? settle * .44 : 0 });
  }
  if (chamber) {
    const { halo, crest, wave, waveMaterial } = chamber;
    const illuminate = reduced ? 1 : smooth(time, emergeAt, openedAt + .28);
    const radius = Math.max(1.5, Math.max(bounds.y * .54, bounds.x * .43));
    halo.visible = reveal;
    halo.scale.set(radius, radius, .18);
    halo.position.set(center.x, Math.max(1.80, center.y), center.z - Math.max(3.5, bounds.z * .62));
    crest.rotation.z = reduced ? 0 : time * .19;
    rim.intensity = 2.4 + illuminate * 1.48 + settle * 1.25;
    if (wave) {
      const spread = smooth(time, openedAt - .10, openedAt + 1.08);
      const width = .75 + 4.4 * spread;
      wave.visible = !reduced && spread > 0 && spread < 1;
      wave.scale.set(width, width, .10 + spread * .19);
      waveMaterial.opacity = (1 - spread) * .56;
    }
  }
  if (foundry) {
    const finish = reduced ? 1 : smooth(time, splitAt, openedAt + .5);
    foundry.light.opacity = effects ? .12 + .35 * finish : .16;
    foundry.crest.visible = reveal;
    foundry.crest.position.y = .57 + finish * .46;
    foundry.crest.scale.setScalar(.78 + finish * .23);
    foundry.crest.rotation.y = reduced || !effects ? 0 : .46 * (1 - finish);
    const gleam = shineEnvelope(time, emergeAt, openedAt + .16, endAt - .13);
    rim.intensity = 2.4 + (effects && !reduced ? gleam * 1.4 : .25 * finish);
    if (foundry.orbit) {
      foundry.orbit.visible = !reduced && gleam > .04;
      foundry.orbit.rotation.y = time * .59;
      foundry.orbit.position.set(center.x, .32 + finish * .95, center.z);
      foundry.orbit.scale.setScalar((.62 + finish * .58) * Math.max(1, bounds.x * .80) * (.42 + gleam * .58));
    }
  }
  const sparkle = reduced ? 0 : smooth(time, splitAt, openedAt) * (1 - smooth(time, openedAt + 1.10, endAt));
  const float = style.effect === 'bubble' || style.effect === 'star' ? .85 : .24;
  for (let i = 0; i < motes.length; i += 1) {
    const mote = motes[i];
    mote.visible = sparkle > .045;
    if (!mote.visible) continue;
    const turn = i * 2.399963 + (time - splitAt) * (kind === 'shiny' ? .45 : style.effect === 'leaf' ? .75 : .29);
    const radius = ((.73 + (i % 6) * .23) * (.80 + opening * .43) + (time - splitAt) * .09) * (giant ? 1.68 : 1);
    const height = (.26 + i % 5 * .37 + (kind === 'shiny' ? .76 : float) * (time - splitAt) + Math.sin(time * 3.2 + i) * .15) * (giant ? 1.24 : 1);
    const size = (.041 + i % 3 * .023) * sparkle;
    mote.position.set(Math.cos(turn) * radius, height, Math.sin(turn) * radius);
    mote.rotation.set(time + index, turn, time * 1.2 + i);
    const leaf = kind !== 'shiny' && style.effect === 'leaf';
    mote.scale.set(size, size * (leaf ? .43 : 1.24), size * (leaf ? 2 : 1));
  }
  const targetWidth = Math.max(bounds.x, bounds.z * .66, 1.7);
  const targetHeight = Math.max(bounds.y, 1.45);
  const cameraAge = reduced ? 1 : smooth(time, splitAt + .03, openedAt + .52);
  const orbit = giant ? THREE.MathUtils.lerp(.21, -.29, cameraAge) : time * .12 * (1 - cameraAge) + (rare ? .17 : .09) - cameraAge * .1;
  const width = giant ? Math.max(bounds.x * .85 + bounds.z * .49, targetWidth) : targetWidth;
  const extent = Math.max(targetHeight * (giant ? 1.58 : 1.43), width * 1.12 / Math.max(.31, aspect), 3.18);
  const field = (Math.PI / 180) * camera.fov * .5;
  const startWidth = Math.max(giant ? 3.63 : 3.03, (giant ? 2.83 : 2.26) / Math.max(.31, aspect));
  // The near end of long Giant pets can occupy more of the screen than the full model's flat dimensions imply.
  const depthMargin = giant ? (bounds.z * Math.abs(Math.cos(orbit)) + bounds.x * Math.abs(Math.sin(orbit))) * .37 : 0;
  const length = THREE.MathUtils.lerp(startWidth / (2 * Math.tan(field)), extent / (2 * Math.tan(field)) + depthMargin, cameraAge);
  const height = THREE.MathUtils.lerp(giant ? 1.34 : 1.09, Math.max(.64, center.y * (giant ? .91 : .92)), cameraAge);
  const x = center.x * cameraAge, z = center.z * cameraAge * (giant ? .79 : 1);
  const elevation = giant ? THREE.MathUtils.lerp(.16, .095, cameraAge) : .16;
  camera.position.set(x + Math.sin(orbit) * length, height + length * elevation, z + Math.cos(orbit) * length);
  camera.lookAt(x, height, z);
  camera.aspect = aspect;
  camera.far = Math.max(90, length * 2.2);
  camera.updateProjectionMatrix();
  if (finishLight?.halo) {
    const { halo, spill } = finishLight;
    // A steady backlight reaches full intensity once and stays there through the result inspection.
    const strength = glowStrength * (reduced ? .42 : smooth(time, emergeAt - .19, openedAt + .42));
    const span = Math.max(1.77, bounds.y * .82, bounds.x * .76);
    halo.visible = strength > .004;
    halo.material.uniforms.strength.value = strength;
    halo.position.set(x, height, z - Math.max(.95, bounds.z * .51));
    halo.quaternion.copy(camera.quaternion);
    halo.scale.set(span, span * .90, 1);
    spill.intensity = (giant ? 18 : 10.5) * strength;
    spill.distance = Math.max(6.8, span * 4.2);
    spill.position.set(x - span * .56, height + span * .63, z + span * .73);
    rim.intensity = Math.max(rim.intensity, 2.4 + 2.75 * strength);
  }
  if (finishLight?.points) {
    const { points } = finishLight;
    const broad = Math.max(.91, bounds.x * .68);
    const tall = Math.max(.83, bounds.y * .57);
    for (const [i, point] of points.entries()) {
      const t = i / points.length;
      const angle = t * TAU + (reduced ? 0 : (time - emergeAt) * .26);
      const swell = reduced ? .39 : .21 + .79 * (1 + Math.cos(time * 2.2 + t * TAU)) * .5;
      const appear = reduced ? 1 : smooth(time, emergeAt - .05 + t * .28, openedAt + t * .42);
      const size = (.070 + i % 3 * .019) * swell * appear * glowStrength;
      point.visible = size > .007;
      point.position.set(center.x + Math.cos(angle) * broad, Math.max(.14, center.y + Math.sin(angle) * tall),
        center.z + Math.sin(angle + .40) * .29);
      point.scale.setScalar(size);
    }
  }
}

const shineEnvelope = (age, start, peak, end) => smooth(age, start, peak) * (1 - smooth(age, peak, end));

function createStage(canvas, egg, entries, style, { effects, graphics, reducedMotion, featured,
  onPhase, onFocus, onFinish, onError }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: graphics.antiAliasing !== false, powerPreference: 'low-power' });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  const profile = qualityPresets[graphics.quality] || qualityPresets.medium;
  const resolution = Number.isFinite(graphics.resolution) ? THREE.MathUtils.clamp(graphics.resolution, 0, 1) : .5;
  const density = Math.min(1.5, 1 + .5 * Math.max(0, (window.devicePixelRatio || 1) - 1));
  const preferred = profile.scale * (.66 + resolution * .68) * density;
  renderer.setScissorTest(true);
  const kit = createModelKit();
  const glowStrength = rareGlowStrength(graphics);
  kit.setRareGlow(glowStrength);
  kit.setMetalReflections(graphics.environmentReflections !== false);
  const slots = entries.map(entry => makeSlot(kit, egg, entry, style, effects, glowStrength));
  let last = -Infinity;
  let lastFrame;
  let frame;
  let stopped = false;
  let paused = false;
  let width = 0, height = 0;
  let phase;
  let at = 0;
  let focus = reducedMotion && featured >= 0 ? featured : -1;
  const view = featured >= 0 ? revealType(entries[featured].pet.variant) : { kind: 'standard' };
  const timing = view.kind === 'giant' ? giantTiming : slots.some(slot => slot.foundry) ? metalTiming : standardTiming;

  function paint() {
    if (stopped) return;
    const w = Math.round(canvas.clientWidth);
    const h = Math.round(canvas.clientHeight);
    if (!w || !h) return;
    if (w !== width || h !== height) {
      renderer.setPixelRatio(Math.min(preferred, Math.sqrt(profile.pixels / (w * h))));
      renderer.setSize(w, h, false);
      [width, height] = [w, h];
    }
    const shown = focus >= 0 ? 1 : slots.length;
    const gap = shown > 1 ? 2 : 0;
    for (let cellIndex = 0; cellIndex < shown; cellIndex++) {
      const slotIndex = focus >= 0 ? focus : cellIndex;
      const slot = slots[slotIndex];
      const x = Math.floor(cellIndex * width / shown);
      const cell = Math.floor((cellIndex + 1) * width / shown) - x;
      animateSlot(slot, style, timing, at, cell / height, slotIndex, reducedMotion);
      renderer.setViewport(x, 0, cell - (cellIndex < shown - 1 ? gap : 0), height);
      renderer.setScissor(x, 0, cell, height);
      renderer.render(slot.room, slot.camera);
    }
  }

  function repaint() {
    try { paint(); } catch { onError(); }
  }

  function setFocus(index, draw = true) {
    focus = index;
    onFocus(index);
    if (draw) repaint();
  }

  function syncPhase() {
    const { crackAt, splitAt, emergeAt, openedAt } = timing;
    const next = at >= openedAt ? 'revealed' : featured >= 0 && at >= emergeAt ? 'emerging' : at >= splitAt ? 'opening' : at >= crackAt ? 'cracking' : 'shell';
    if (next === phase) return;
    phase = next;
    if (featured >= 0 && (phase === 'emerging' || phase === 'revealed' && (reducedMotion || focus < 0))) setFocus(featured, false);
    onPhase(phase);
  }

  function draw(now) {
    if (stopped || paused) return;
    const { endAt } = timing;
    const elapsed = lastFrame === undefined ? 0 : Math.min(.22, (now - lastFrame) / 1000);
    at = reducedMotion ? endAt : Math.min(endAt, at + elapsed);
    lastFrame = now;
    syncPhase();
    if (now - last >= 30 || at === endAt) { repaint(); last = now; }
    if (reducedMotion || stopped) return;
    if (at < endAt) frame = requestAnimationFrame(draw);
    else onFinish();
  }

  function resetClock() { lastFrame = undefined; }
  document.addEventListener('visibilitychange', resetClock);
  const observer = new ResizeObserver(repaint);
  observer.observe(canvas);
  frame = requestAnimationFrame(draw);

  function togglePause() {
    if (stopped || at >= timing.endAt) return false;
    paused = !paused;
    cancelAnimationFrame(frame);
    resetClock();
    if (!paused) frame = requestAnimationFrame(draw);
    return paused;
  }

  function skip() {
    cancelAnimationFrame(frame);
    paused = false;
    at = timing.endAt;
    syncPhase();
    repaint();
    onFinish();
  }

  function dispose() {
    if (stopped) return;
    stopped = true;
    cancelAnimationFrame(frame);
    observer.disconnect();
    document.removeEventListener('visibilitychange', resetClock);
    for (const slot of slots) {
      disposeModelInstances(slot.creature);
      for (const mesh of [...slot.pieces, ...slot.seams]) mesh.geometry.dispose();
      slot.seamMaterial.dispose();
      slot.panelMaterial.dispose();
      slot.foundry?.light.dispose();
      slot.finishLight?.material?.dispose();
      slot.finishLight?.halo?.geometry.dispose();
      slot.finishLight?.halo?.material.dispose();
      if (slot.chamber) {
        slot.chamber.waveMaterial?.dispose();
        slot.chamber.backdrop.geometry.dispose();
        slot.chamber.backdrop.material.dispose();
      }
    }
    kit.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
  }
  return { dispose, setFocus, skip, togglePause };
}

export function openHatchReveal(root, { el, button, egg, entries, effects, graphics = {}, reducedMotion, charged, onSound, onClose }) {
  const family = eggRevealStyle(egg, charged);
  const style = styles[family];
  const featured = featuredHatchIndex(entries);
  const spotlight = entries[featured];
  const view = spotlight ? revealType(spotlight.pet.variant) : { kind: 'standard' };
  const { kind, metal } = view;
  const titanium = spotlight && isTitanium(spotlight.pet.variant);
  const chromatic = spotlight && isChromaticMaterial(petForm(spotlight.pet.variant).material);
  const displayRoom = titanium ? metalThemes.titanium.room : metal?.room || style.room;
  const dialog = el('dialog', 'pv-hatch-cinematic');
  dialog.setAttribute('aria-labelledby', 'pv-hatch-cinematic-title');
  dialog.dataset.eggFamily = family;
  dialog.dataset.hatchKind = kind;
  if (kind === 'giant') dialog.dataset.hatchSize = 'giant';
  if (metal) dialog.dataset.hatchMaterial = spotlight.pet.variant;
  if (titanium) dialog.dataset.hatchLight = 'titanium';
  if (spotlight) dialog.style.setProperty('--pv-hatch-spotlight', metal?.spark || variantLights[spotlight.pet.variant] || style.spark);
  dialog.style.setProperty('--pv-hatch-accent', metal?.spark || style.spark);
  dialog.style.setProperty('--pv-hatch-room', displayRoom);
  const title = el('h2', '', egg.name);
  title.id = 'pv-hatch-cinematic-title';
  const announcement = el('p', 'pv-hatch-spotlight');
  announcement.hidden = true;
  const stage = el('div', 'pv-hatch-stage');
  const canvas = el('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  stage.append(canvas);
  const status = el('p', 'pv-hatch-cinematic-status', 'The shell is stirring…');
  status.setAttribute('role', 'status');
  const results = el('ul', 'pv-hatch-cinematic-results');
  results.style.setProperty('--pv-hatch-count', entries.length);
  results.hidden = true;
  let renderStage;
  const selectors = [];
  for (const [index, { pet, species, variant, rarity, discovered }] of entries.entries()) {
    const item = el('li');
    item.dataset.speciesId = species.id;
    item.dataset.variant = pet.variant;
    const itemView = revealType(pet.variant);
    item.dataset.kind = itemView.kind;
    item.style.setProperty('--pv-hatch-variant', itemView.metal?.spark || variantLights[pet.variant] || style.spark);
    const classification = isChromaticMaterial(petForm(pet.variant).material) ? ' · Chromatic' : '';
    item.append(el('h3', '', species.name), el('p', '', `${rarity} · ${variant}${classification}`));
    if (discovered) item.append(el('span', 'pv-hatch-new', 'New discovery'));
    if (featured >= 0 && entries.length > 1) {
      const select = button('Show in 3D', () => renderStage?.setFocus(index));
      select.setAttribute('aria-label', `Show ${species.name} (${variant}), result ${index + 1}`);
      select.setAttribute('aria-pressed', 'false');
      select.hidden = true;
      selectors.push(select);
      item.append(select);
    }
    results.append(item);
  }
  const exit = () => dialog.close();
  const pause = button('Pause animation', () => {
    const paused = renderStage?.togglePause();
    pause.textContent = paused ? 'Resume animation' : 'Pause animation';
    dialog.dataset.paused = String(Boolean(paused));
    status.textContent = paused ? 'Hatch animation paused.' : phaseDescription;
    closeWhenFinished = false;
  });
  const dismiss = button(reducedMotion ? 'Return to Petverse' : 'Skip hatch animation', () => {
    if (dialog.dataset.phase === 'revealed' || !renderStage) exit();
    else {
      closeWhenFinished = false;
      renderStage.skip();
    }
  }, { primary: true });
  pause.hidden = Boolean(reducedMotion);
  const actions = el('div', 'pv-hatch-cinematic-actions');
  actions.append(pause, dismiss);
  dialog.append(title, announcement, stage, status, results, actions);
  root.append(dialog);
  dialog.showModal();
  dismiss.focus({ preventScroll: true });

  let played = false;
  let phaseDescription = status.textContent;
  let closeWhenFinished = featured < 0 && !reducedMotion;
  // Keep results if the player starts moving focus within the dialog.
  dialog.addEventListener('keydown', event => {
    if (event.key === 'Tab') closeWhenFinished = false;
  });
  function setPhase(phase) {
    dialog.dataset.phase = phase;
    if (phase === 'cracking') phaseDescription = 'Hairline cracks spread across the shell…';
    if (phase === 'opening') phaseDescription = 'The shell is opening…';
    if (phase === 'emerging') phaseDescription = kind === 'giant' ? 'A Giant companion is emerging…'
      : kind === 'shiny' ? 'A Shiny companion is emerging…'
      : chromatic ? 'A Chromatic finish catches the light…' : 'A Metallic companion starts to sparkle…';
    if (phase === 'revealed') {
      if (spotlight) {
        announcement.textContent = metal && chromatic ? `Chromatic discovery · ${spotlight.variant}` : `${spotlight.variant} discovery`;
        announcement.hidden = false;
      }
      phaseDescription = spotlight && entries.length === 1 ? `${spotlight.species.name} hatched in its ${spotlight.variant} form.`
        : entries.length === 1 ? 'One companion hatched.' : `${entries.length} companions hatched.`;
      dismiss.textContent = 'Return to Petverse';
      results.hidden = false;
      if (renderStage) for (const select of selectors) select.hidden = false;
      if (!played) { played = true; onSound?.(); }
    }
    status.textContent = phaseDescription;
  }
  function setFocus(index) {
    stage.dataset.focus = String(index + 1);
    for (const [slot, select] of selectors.entries()) select.setAttribute('aria-pressed', String(slot === index));
  }
  function stopControls() {
    if (document.activeElement === pause) dismiss.focus({ preventScroll: true });
    pause.hidden = true;
    delete dialog.dataset.paused;
  }
  function fallback() {
    canvas.removeEventListener('webglcontextlost', fallback);
    renderStage?.dispose();
    renderStage = null;
    for (const select of selectors) select.hidden = true;
    delete stage.dataset.renderer;
    stage.hidden = true;
    if (selectors.includes(document.activeElement)) dismiss.focus({ preventScroll: true });
    setPhase('revealed');
    stopControls();
  }
  window.addEventListener('pagehide', exit, { once: true });
  dialog.addEventListener('close', () => {
    window.removeEventListener('pagehide', exit);
    canvas.removeEventListener('webglcontextlost', fallback);
    renderStage?.dispose();
    if (!played) onSound?.();
    dialog.remove();
    onClose?.();
  }, { once: true });
  try {
    renderStage = createStage(canvas, egg, entries, style, {
      effects, graphics, reducedMotion, featured, onPhase: setPhase, onFocus: setFocus,
      onFinish() {
        stopControls();
        if (closeWhenFinished) exit();
      }, onError: fallback
    });
    stage.dataset.renderer = 'webgl';
    canvas.addEventListener('webglcontextlost', fallback, { once: true });
  } catch { fallback(); }
  return dialog;
}
