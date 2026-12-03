import assert from 'node:assert/strict';
import test from 'node:test';
import { ATLAS_PETS } from '../assets/petverse/wildlife-atlas.js';
import { Vector3 } from '../assets/petverse/vendor/three/three.module.min.js';
import { animateCompanion, createModelKit, createPet, disposeModelInstances, petModelBounds, petScale } from '../assets/petverse/models.js';

test('all 500 Wildlife Atlas pets use their own coat and keep their ornament in Titanium', () => {
  const kit = createModelKit();
  const coats = new Set();
  try {
    for (const spec of ATLAS_PETS) {
      for (const variant of ['normal', 'titanium']) {
        const pet = createPet(spec, variant, kit);
        assert.deepEqual(pet.scale.toArray(), Array(3).fill(petScale(variant)), spec.id);
        const rig = pet.userData.featuredRig;
        assert.ok(rig?.body.isGroup && rig.handlesRootMotion, spec.id);
        assert.ok(pet.userData.eyes.length >= 2, spec.id);
        const size = petModelBounds(pet).getSize(new Vector3()).toArray();
        assert.ok(size.every(axis => Number.isFinite(axis) && axis > 0), spec.id);
        const marks = [];
        let coat;
        pet.traverse(node => {
          if (node.name === 'Wildlife Atlas ' + spec.appearance.mark) marks.push(node);
          if (node.material?.name.startsWith('Petverse ' + spec.id + ' ')) coat = node.material;
        });
        assert.equal(marks.length, 3, spec.id);
        assert.ok(marks.every(mark => mark.parent === rig.body), spec.id);
        assert.ok(coat?.map.isDataTexture, spec.id);
        if (variant === 'normal') coats.add(coat.map);
        else assert.ok(coat.envMap && coat.metalness > .7 && coat.emissiveIntensity > .2, spec.id);
        disposeModelInstances(pet);
      }
    }
    assert.equal(coats.size, 500);
  } finally {
    kit.dispose();
  }
});

test('the new Pika and Glider rigs move their own limbs and support Giant Titanium', () => {
  const kit = createModelKit();
  try {
    for (const shape of ['ridge-pika', 'fern-glider']) {
      const species = ATLAS_PETS.find(spec => spec.shape === shape);
      const pet = createPet(species, 'giant-titanium', kit);
      const rig = pet.userData.featuredRig;
      assert.equal(pet.scale.x, petScale('giant-titanium'));
      assert.equal(rig.paws.length, 4);
      assert.equal(rig.kind, shape === 'ridge-pika' ? 'hop' : 'glide');
      const movingParts = shape === 'ridge-pika' ? rig.paws.map(paw => paw.hip) : rig.wings.map(wing => wing.base);
      const pose = () => movingParts.map(part => part.rotation.toArray());
      animateCompanion(pet, 0, { reducedMotion: true });
      const idle = pose();
      animateCompanion(pet, 1.67, { activity: .87, pace: 4.1, travel: 2.6 });
      assert.notDeepEqual(pose(), idle);
      animateCompanion(pet, 3, { reducedMotion: true });
      assert.deepEqual(pose(), idle);
      disposeModelInstances(pet);
    }
  } finally {
    kit.dispose();
  }
});
