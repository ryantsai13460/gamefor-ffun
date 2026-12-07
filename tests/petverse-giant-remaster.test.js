import assert from 'node:assert/strict';
import test from 'node:test';
import { Box3, Vector3 } from '../assets/petverse/vendor/three/three.module.min.js';
import { GIANT_PETS } from '../assets/petverse/giant-pets.js';
import { PETS } from '../assets/petverse/model.js';
import { animateCompanion, createModelKit, createPet, disposeModelInstances, petScale } from '../assets/petverse/models.js';

const anatomicalParts = {
  'skybridge-bront': ['Fern antler leaflet', 'Branching fern antler'],
  'cairnback-warden': ['Stone claw tip', 'Ankle'],
  'deepbell-narwhal': ['Fluke leading ridge', 'Tail hinge'],
  'parkspoke-beetle': ['Inset wing cover seam', 'Hinged wing cover'],
  'glacier-parasol': ['Frosted mantle rib', 'Mantle rib origin'],
  'horizon-kite': ['Overlapping primary vane', 'Kite folding wing tip']
};

test('each Aetherwatch Giant gains anatomy attached to the part that moves it', () => {
  const kit = createModelKit();
  try {
    for (const species of GIANT_PETS) {
      const pet = createPet(species, 'giant', kit);
      try {
        const [detailName, jointName] = anatomicalParts[species.id];
        const detail = pet.getObjectByName(detailName);
        assert.ok(detail?.isMesh && detail.geometry.index.count > 0, species.name);
        assert.equal(detail.parent.name, jointName, species.name);
        animateCompanion(pet, 1.7, { activity: .85, working: true, strikeAge: .12 });
        const dimensions = new Box3().setFromObject(pet).getSize(new Vector3());
        assert.ok(dimensions.toArray().every(size => Number.isFinite(size) && size > 2), species.name);
        assert.ok(Math.abs(pet.scale.y - petScale('giant')) < .001, species.name);
      } finally {
        disposeModelInstances(pet);
      }
    }
  } finally {
    kit.dispose();
  }
});

test('Giant starter quadrupeds have articulated wider paws without changing standard paws', () => {
  const kit = createModelKit();
  const starters = ['twigpup', 'mosswhisker', 'sundrop'];
  try {
    for (const id of starters) {
      const species = PETS.find(pet => pet.id === id);
      const normal = createPet(species, 'normal', kit);
      const giant = createPet(species, 'shiny-giant', kit);
      try {
        assert.equal(normal.getObjectByName('Giant paw heel pad'), undefined);
        const paws = giant.userData.featuredRig.joints;
        assert.equal(paws.length, 4);
        for (const { foot, shin } of paws) {
          assert.equal(foot.parent, shin);
          assert.ok(foot.getObjectByName('Giant paw heel pad'));
          assert.equal(foot.children.filter(detail => detail.name === 'Giant paw toe pad').length, 3);
        }
        const standardHeight = new Box3().setFromObject(normal).getSize(new Vector3()).y;
        const giantHeight = new Box3().setFromObject(giant).getSize(new Vector3()).y;
        assert.ok(giantHeight / standardHeight >= 3 && giantHeight / standardHeight <= 5, id);
      } finally {
        disposeModelInstances(normal);
        disposeModelInstances(giant);
      }
    }
  } finally {
    kit.dispose();
  }
});
