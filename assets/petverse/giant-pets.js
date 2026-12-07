const outpostId = 'aetherwatch-outpost';
const eggId = 'giant-resonance-egg';

export const GIANT_PETS = Object.freeze([
  { id: 'skybridge-bront', name: 'Skybridge Bront', rarity: 'legendary', power: 239, shape: 'deer', color: '#397a65', accent: '#cce7a8',
    combatRole: 'striker', attackRate: .88, movementSpeed: 6.4, attackRange: 2.0,
    description: 'A fern-antlered traveler with a long reach and a heavy, deliberate stomp.' },
  { id: 'cairnback-warden', name: 'Cairnback Warden', rarity: 'legendary', power: 262, shape: 'turtle', color: '#79645a', accent: '#f9c274',
    combatRole: 'striker', attackRate: .79, movementSpeed: 6.0, attackRange: 1.95,
    description: 'Its amber shell is a living cairn, raised on broad paws that anchor each strike.' },
  { id: 'deepbell-narwhal', name: 'Deepbell Narwhal', rarity: 'mythic', power: 252, shape: 'leviathan', color: '#437d9a', accent: '#b6eee7',
    combatRole: 'balanced', attackRate: 1.00, movementSpeed: 7.5, attackRange: 2.7,
    description: 'A floating narwhal with a spiral tusk and a trail of luminous tide bells.' },
  { id: 'parkspoke-beetle', name: 'Brass Spoke Beetle', rarity: 'mythic', power: 247, shape: 'beetle', color: '#a0613f', accent: '#ffc458',
    combatRole: 'balanced', attackRate: 1.20, movementSpeed: 6.9, attackRange: 2.15,
    description: 'A six-legged glasshouse beetle with an exposed flywheel that spins below its wing covers.' },
  { id: 'glacier-parasol', name: 'Glacier Parasol', rarity: 'exalted', power: 272, shape: 'axolotl', color: '#5d85b4', accent: '#d9f6ff',
    combatRole: 'balanced', attackRate: 1.10, movementSpeed: 7.1, attackRange: 2.85,
    description: 'A drifting ice bell with six lantern tendrils that curl when it strikes.' },
  { id: 'horizon-kite', name: 'Horizon Kite', rarity: 'celestial', power: 291, shape: 'manta', color: '#54478f', accent: '#ffbb86',
    combatRole: 'scout', attackRate: 1.19, movementSpeed: 8.55, attackRange: 2.75,
    description: 'A fork-tailed sky ray with folding wing tips and a swift diving strike.' }
].map(species => Object.freeze({ ...species, generation: 3, biomeId: outpostId, eggId,
  preferredVariant: 'giant', giantExclusive: true })));

const hatchWeights = [2700, 2350, 1900, 1500, 1050, 500];
export const GIANT_EGGS = Object.freeze([Object.freeze({
  id: eggId, name: 'Giant Resonance Egg', biomeId: outpostId, generation: 3, level: 10,
  cost: 9800, color: '#84c5ca', special: true, giantExclusive: true, preferredVariant: 'giant',
  description: 'Hatched at Aetherwatch Outpost. Every shell contains one of six Giant species.',
  pool: Object.freeze(GIANT_PETS.map((species, index) => Object.freeze({ speciesId: species.id, weight: hatchWeights[index] })))
})]);

const crystalSpeciesTotal = hatchWeights.reduce((total, weight) => total + weight, 0);

export function pickGiantCrystalSpecies(roll) {
  if (!Number.isFinite(roll) || roll < 0 || roll >= 1) return null;
  let target = roll * crystalSpeciesTotal;
  for (const { speciesId, weight } of GIANT_EGGS[0].pool) {
    if (target < weight) return speciesId;
    target -= weight;
  }
  return GIANT_PETS.at(-1).id;
}
