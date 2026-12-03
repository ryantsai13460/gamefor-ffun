const catalog = [
  ['mechanicalDamage', 'Mechanical', 'Drive train', 'damage', .12, 'Mechanical pet damage'],
  ['mechanicalTempo', 'Mechanical', 'Servo timing', 'rate', .09, 'Mechanical attack frequency'],
  ['mechanicalTravel', 'Mechanical', 'Adaptive joints', 'speed', .08, 'Mechanical travel speed'],
  ['mechanicalGeneration', 'Mechanical', 'Flywheel coupling', 'generator', .08, 'Generator energy production'],
  ['chromaticDamage', 'Chromatic', 'Refraction', 'damage', .11, 'Chromatic pet damage'],
  ['chromaticCrystalLuck', 'Chromatic', 'Prism field survey', 'crystals', .008, 'Exotic respawn chance in Chromatic Paradise'],
  ['chromaticCollection', 'Chromatic', 'Spectrum index', 'collection', 5, 'Points per discovered Chromatic species'],
  ['galaxyDamage', 'Galaxy', 'Stellar charge', 'damage', .12, 'Galaxy pet damage'],
  ['galaxyTempo', 'Galaxy', 'Orbital rhythm', 'rate', .09, 'Galaxy attack frequency'],
  ['galaxyCollection', 'Galaxy', 'Star charts', 'collection', 5, 'Points per discovered Galaxy species'],
  ['elementalTravel', 'Elemental', 'Elemental flow', 'speed', .10, 'Elemental travel speed'],
  ['elementalDamage', 'Elemental', 'Resonant strikes', 'damage', .11, 'Elemental pet damage'],
  ['ancientDamage', 'Ancient', 'Fossil resonance', 'damage', .11, 'Ancient pet damage'],
  ['spectralTravel', 'Spectral', 'Phase drift', 'speed', .10, 'Spectral travel speed'],
  ['celestialTempo', 'Celestial', 'Celestial alignment', 'rate', .09, 'Celestial attack frequency'],
  ['voidDamage', 'Void', 'Void resonance', 'damage', .11, 'Void pet damage'],
  ['dreamTravel', 'Dream', 'Dream paths', 'speed', .10, 'Dream travel speed'],
  ['infinityTempo', 'Infinity', 'Infinity cadence', 'rate', .09, 'Infinity attack frequency'],
  ['giantStability', 'Giant', 'Titan footing', 'speed', .07, 'Giant travel speed'],
  ['giantTempo', 'Giant', 'Titan rhythm', 'rate', .07, 'Giant attack frequency'],
  ['seasonalInsight', 'Seasonal', 'Festival study', 'season-odds', .15, 'Draw weight for non-Normal festival forms'],
  ['seasonalCollection', 'Seasonal', 'Festival archives', 'collection', 5, 'Points per discovered seasonal species']
];

export function researchBonus(upgrade, rank) {
  const value = upgrade.amount * rank;
  if (upgrade.effect === 'collection') return '+' + value + ' points';
  if (upgrade.effect === 'crystals') return '+' + Number((value * 100).toFixed(2)) + ' percentage points';
  return '+' + Math.round(value * 100) + '%';
}

export const FAMILY_RESEARCH = Object.freeze(catalog.map(([id, group, title, effect, amount, label]) => {
  const family = group.toLowerCase();
  const upgrade = { id, name: group + ' research · ' + title, family, group, effect, amount, label,
    currency: 'crystals', costs: Object.freeze([6, 15, 31]), level: family === 'seasonal' ? 2 : 6,
    discoveries: family === 'giant' || family === 'seasonal' ? 1 : 3 };
  return Object.freeze({ ...upgrade, description: label + ' increases by ' + researchBonus(upgrade, 1) + ' per rank.' });
}));

const combatByFamily = new Map();
for (const item of FAMILY_RESEARCH) {
  if (!['damage', 'rate', 'speed'].includes(item.effect)) continue;
  const entries = combatByFamily.get(item.family) || [];
  entries.push(item);
  combatByFamily.set(item.family, entries);
}

export function combatResearch(upgrades, family, isGiant) {
  const bonus = { damage: 1, rate: 1, speed: 1 };
  for (const group of isGiant ? [family, 'giant'] : [family]) {
    for (const item of combatByFamily.get(group) || []) {
      bonus[item.effect] += item.amount * (upgrades[item.id] || 0);
    }
  }
  return bonus;
}
