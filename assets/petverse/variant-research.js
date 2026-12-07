import { petForm } from './pet-forms.js?v=20261207-1';

export const METAL_TRAITS = Object.freeze([
  { id: 'metallic', name: 'Metallic', trait: 'Extended reach', effect: 'reach', base: .18, perRank: .08 },
  { id: 'chrome', name: 'Chrome', trait: 'Quick Reflexes', effect: 'rate', base: .08, perRank: .04 },
  { id: 'gold', name: 'Gold', trait: 'Gold Vein', effect: 'gold', base: .12, perRank: .06 },
  { id: 'diamond', name: 'Diamond', trait: 'Pressure Point', effect: 'crystalForce', base: .14, perRank: .06 },
  { id: 'obsidian', name: 'Obsidian', trait: 'Fracture', effect: 'fractureForce', base: .20, perRank: .08 },
  { id: 'titanium', name: 'Titanium', trait: 'Alloybreaker', effect: 'alloyForce', base: .22, perRank: .10 }
].map(Object.freeze));

const traitByMaterial = new Map(METAL_TRAITS.map(trait => [trait.id, trait]));
const traitRank = id => id + 'Attunement';

export const VARIANT_RESEARCH = Object.freeze([
  ...METAL_TRAITS.map(({ id, name, trait }, index) => ({
    id: traitRank(id), name: `${name} attunement`, group: 'Metallic', research: 'material', material: id,
    level: 3 + index, rebirths: Math.floor(index / 2), costs: [6, 14, 30].map(cost => cost + index * 3),
    discoveries: 1, currency: 'crystals',
    description: `${id === 'titanium' ? 'Titanium and Chromatic' : name} companions get a stronger ${trait} effect.`
  })),
  { id: 'giantResonance', name: 'Giant resonance', group: 'Giant', research: 'giant-resonance', level: 6, rebirths: 1,
    costs: [16, 36, 65], discoveries: 1, currency: 'crystals', description: 'Increase damage from a Giant companion’s fourth landed crystal attack.' }
].map(item => Object.freeze({ ...item, costs: Object.freeze(item.costs) })));

export function discoveryIndex(progress, speciesById) {
  const materials = new Map(METAL_TRAITS.map(trait => [trait.id, new Set()]));
  const giants = new Set();
  const exclusive = new Set();
  const chromatics = new Set();
  for (const key of progress.variantDiscoveries || []) {
    const [speciesId, variant] = key.split(':');
    const species = speciesById.get(speciesId);
    if (!species) continue;
    const form = petForm(variant);
    materials.get(form.material)?.add(speciesId);
    if (form.material === 'chromatic') chromatics.add(speciesId);
    if (form.size === 'giant') {
      giants.add(speciesId);
      if (species.giantExclusive) exclusive.add(speciesId);
    }
  }
  return { materials, giants, exclusive, chromatics, materialTiers: [...materials.values()].filter(entries => entries.size).length };
}

export function variantResearchLock(progress, upgrade, speciesById) {
  if (upgrade.research !== 'material' && upgrade.research !== 'giant-resonance') return '';
  const index = discoveryIndex(progress, speciesById);
  if (upgrade.research === 'giant-resonance') return index.giants.size ? '' : 'Discover a Giant companion first.';
  if (upgrade.material === 'titanium') {
    return index.chromatics.size || index.materials.get('titanium').size ? '' : 'Discover a Titanium or Chromatic companion first.';
  }
  return index.materials.get(upgrade.material).size ? '' : `Discover a ${traitByMaterial.get(upgrade.material).name} companion first.`;
}

export function metalTrait(form, upgrades = {}) {
  const trait = traitByMaterial.get(form.material === 'chromatic' ? 'titanium' : form.material);
  if (!trait) return null;
  return { ...trait, bonus: trait.base + (upgrades[traitRank(trait.id)] || 0) * trait.perRank };
}

export function giantPulse(form, upgrades = {}) {
  return form.size === 'giant' ? .36 + (upgrades.giantResonance || 0) * .14 : 0;
}

export function traitDescription(trait, bonus = trait.bonus ?? trait.base) {
  const amount = '+' + Math.round(bonus * 100) + '%';
  switch (trait.effect) {
    case 'reach': return `+${Number(bonus.toFixed(2))} m crystal attack reach`;
    case 'rate': return `${amount} attack rate`;
    case 'gold': return `${amount} Gold when this pet contributes the most damage for its owner and the owner earns the break`;
    case 'crystalForce': return `${amount} damage to Giant, Colossal or special crystal formations`;
    case 'fractureForce': return `${amount} damage on formations already at 40% health or less`;
    case 'alloyForce': return `${amount} damage on Chrome, Titanium and mechanical formations`;
    default: return '';
  }
}

export function variantResearchPreview(upgrade, rank) {
  if (upgrade.research === 'giant-resonance') return `+${Math.round((.36 + rank * .14) * 100)}% damage on every fourth landed crystal hit`;
  const trait = traitByMaterial.get(upgrade.material);
  return traitDescription(trait, trait.base + rank * trait.perRank);
}
