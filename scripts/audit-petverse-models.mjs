import { writeFile } from 'node:fs/promises';
import { performance } from 'node:perf_hooks';
import { parseArgs } from 'node:util';
import * as THREE from '../assets/petverse/vendor/three/three.module.min.js';
import { PETS, VARIANTS } from '../assets/petverse/model.js';
import { animateCompanion, createModelKit, createPet, petScale } from '../assets/petverse/models.js';

const { values: args } = parseArgs({ options: { json: { type: 'string' } } });
const poses = [
  ['idle', {}],
  ['move', { activity: .85 }],
  ['strike', { working: true, strikeAge: .17, strikeDistance: 2 }],
  ['reducedMotion', { working: true, strikeAge: .17, reducedMotion: true }]
];
const budget = { drawCalls: 120, triangles: 30_000 };
const bounds = new THREE.Box3();
const meshBounds = new THREE.Box3();
const extent = new THREE.Vector3();
const finite = values => values.every(Number.isFinite);
const round = number => Number(number.toFixed(3));

function inspectGeometry(geometry) {
  const positions = geometry?.getAttribute('position');
  const offsets = geometry?.getIndex();
  if (!positions || positions.itemSize !== 3 || positions.count < 3) throw new Error('Missing vertex positions');
  const vertexCount = offsets?.count ?? positions.count;
  if (vertexCount % 3) throw new Error('Incomplete triangle');
  for (const [name, attribute] of Object.entries(geometry.attributes)) {
    if (attribute.count !== positions.count || !finite(attribute.array)) throw new Error(`Invalid ${name} data`);
  }
  if (offsets && !offsets.array.every(offset => Number.isInteger(offset) && offset >= 0 && offset < positions.count)) {
    throw new Error('Triangle index outside the vertex buffer');
  }
  for (const group of geometry.groups) {
    if (group.start < 0 || group.count < 0 || group.start + group.count > vertexCount ||
        group.start % 3 || group.count % 3) throw new Error('Invalid draw group');
  }
  geometry.computeBoundingBox();
  if (!finite([...geometry.boundingBox.min, ...geometry.boundingBox.max])) throw new Error('Non-finite geometry bounds');
  return vertexCount;
}

function inspectMaterial(material, textures) {
  for (const [name, texture] of Object.entries(material)) {
    if (!texture?.isTexture) continue;
    const images = Array.isArray(texture.image) ? texture.image : [texture.image];
    if (!images.length || images.some(image => !(image?.width > 0 && image?.height > 0) ||
        image.data != null && image.data.length < image.width * image.height)) {
      throw new Error(`Missing or incomplete ${name} image`);
    }
    textures.add(texture);
  }
}

function displayedVertices(geometry, group, vertexCount) {
  const first = Math.max(geometry.drawRange.start, group?.start ?? 0);
  const last = Math.min(geometry.drawRange.start + geometry.drawRange.count,
    group ? group.start + group.count : vertexCount, vertexCount);
  return Math.max(0, last - first);
}

function inspectPose(pet, cache) {
  const placements = new Map();
  const materials = new Set();
  const textures = new Set();
  let drawCalls = 0;
  let triangles = 0;
  pet.updateMatrixWorld(true);
  bounds.makeEmpty();
  pet.traverse(node => {
    if (!finite(node.matrixWorld.elements)) throw new Error(`Non-finite animated transform on ${node.name || node.type}`);
    if (!node.isMesh) return;
    const { geometry, material } = node;
    if (!cache.has(geometry)) cache.set(geometry, inspectGeometry(geometry));
    if (!(Array.isArray(material) ? material.length : material?.isMaterial)) throw new Error('Missing material');
    if (node.isInstancedMesh && (!Number.isInteger(node.count) || node.count < 0 || node.count > node.instanceMatrix.count ||
        !finite(node.instanceMatrix.array))) throw new Error('Invalid mesh instance data');
  });
  pet.traverseVisible(node => {
    placements.set(node.id, node.matrixWorld.elements.map(round).join(','));
    if (!node.isMesh) return;
    const { geometry, material } = node;
    const instances = node.isInstancedMesh ? node.count : 1;
    if (!instances) return;
    const vertexCount = cache.get(geometry);
    const groups = Array.isArray(material) ? geometry.groups : [null];
    for (const group of groups) {
      const active = group ? material[group.materialIndex] : material;
      if (!active?.isMaterial) throw new Error('Missing material on draw group');
      if (!active.visible) continue;
      if (!materials.has(active)) inspectMaterial(active, textures);
      materials.add(active);
      const vertices = displayedVertices(geometry, group, vertexCount);
      if (vertices % 3) throw new Error('Draw range cuts off a triangle');
      if (!vertices) continue;
      triangles += vertices / 3 * instances;
      drawCalls++;
    }
    const hasOwnBounds = node.isInstancedMesh || node.isSkinnedMesh;
    if (hasOwnBounds) node.computeBoundingBox();
    bounds.union(meshBounds.copy(hasOwnBounds ? node.boundingBox : geometry.boundingBox).applyMatrix4(node.matrixWorld));
  });
  if (!drawCalls || !triangles || bounds.isEmpty()) throw new Error('Model has no drawable geometry');
  bounds.getSize(extent);
  const unscaledExtents = extent.toArray().map((value, axis) => value / pet.scale.getComponent(axis));
  if (!finite(unscaledExtents) || unscaledExtents.some(value => value <= .12 || value > 12)) {
    throw new Error(`Dimensions outside inspection scale limits: ${unscaledExtents.map(round).join(', ')}`);
  }
  return { placements, drawCalls, triangles, dimensions: extent.toArray().map(round),
    materials: materials.size, textures: textures.size };
}

function changedPlacements(previous, next) {
  let changed = 0;
  for (const [id, matrix] of next) if (previous.get(id) !== matrix) changed++;
  for (const id of previous.keys()) if (!next.has(id)) changed++;
  return changed;
}

function inspectVariant(pet, variant, baseScale, cache) {
  if (pet.scale.toArray().some((value, axis) => Math.abs(value - baseScale[axis] * petScale(variant)) > 1e-6)) {
    throw new Error('Model scale does not match the variant');
  }
  let idle;
  const results = {};
  for (const [pose, options] of poses) {
    animateCompanion(pet, 2.17, options);
    const { placements, ...render } = inspectPose(pet, cache);
    idle ??= placements;
    results[pose] = { ...render, changedNodes: changedPlacements(idle, placements),
      aboveBudget: render.drawCalls > budget.drawCalls || render.triangles > budget.triangles };
  }
  if (!results.strike.changedNodes) throw new Error('Strike preview has no visible effect');
  return { eyeGroups: pet.userData.eyes?.length ?? 0, attackStyle: pet.userData.attackProfile?.kind, poses: results };
}

const start = performance.now();
const kit = createModelKit();
const cache = new Map();
const errors = [];
const models = [];
let drawCallsPeak = { value: 0 };
let trianglePeak = { value: 0 };
let validatedForms = 0;
let aboveBudget = 0;
try {
  for (const species of PETS) {
    const forms = {};
    models.push({ id: species.id, name: species.name, shape: species.shape, rarity: species.rarity, forms });
    let normal;
    let baseScale;
    try {
      normal = createPet(species, 'normal', kit);
      baseScale = normal.scale.toArray();
      if (!finite(baseScale) || baseScale.some(value => value < .5 || value > 2)) throw new Error('Base model scale outside limits');
    } catch (error) {
      errors.push({ species: species.id, variant: 'normal', error: error.message });
      continue;
    }
    for (const { id: variant } of VARIANTS) {
      try {
        const pet = variant === 'normal' ? normal : createPet(species, variant, kit);
        const form = inspectVariant(pet, variant, baseScale, cache);
        forms[variant] = form;
        validatedForms++;
        if (Object.values(form.poses).some(pose => pose.aboveBudget)) aboveBudget++;
        for (const [pose, { drawCalls, triangles }] of Object.entries(form.poses)) {
          const model = { species: species.id, variant, pose };
          if (drawCalls > drawCallsPeak.value) drawCallsPeak = { ...model, value: drawCalls };
          if (triangles > trianglePeak.value) trianglePeak = { ...model, value: triangles };
        }
      } catch (error) {
        errors.push({ species: species.id, variant, error: error.message });
      }
    }
  }
} finally {
  kit.dispose();
}

const summary = { species: PETS.length, variants: VARIANTS.length, validatedForms, errors: errors.length, uniqueGeometries: cache.size,
  posesPerForm: poses.length, drawCallsPeak, trianglePeak, budget, aboveBudget, elapsedMs: Math.round(performance.now() - start) };
if (args.json) await writeFile(args.json, JSON.stringify({ summary, errors, models }, null, 2) + '\n');
console.log(JSON.stringify(summary, null, 2));
for (const { species, variant, error } of errors) console.error(`${species}/${variant}: ${error}`);
console.log('Structural checks cover meshes, visible materials and texture data, scale, and finite transforms in four poses.');
console.log('Draw calls and triangles are per model. Silhouettes, frame times, and animation quality still require browser review.');
if (errors.length) process.exitCode = 1;
