const choices = entries => Object.freeze(entries.map(([id, label, color]) => Object.freeze({ id, label, color })));

export const wardrobeChoices = Object.freeze({
  skin: choices([
    ['porcelain', 'Porcelain', '#f0c5ad'], ['peach', 'Peach', '#dfac8e'], ['sand', 'Warm sand', '#cd9876'],
    ['amber', 'Amber', '#b67951'], ['bronze', 'Bronze', '#985d45'], ['umber', 'Umber', '#754936'],
    ['espresso', 'Espresso', '#59382f'], ['moss', 'Forest green', '#8bb582'],
    ['moon', 'Moon lavender', '#b59ed1'], ['tide', 'Tide blue', '#82b0c7']
  ]),
  hair: choices([
    ['swept', 'Swept waves'], ['crop', 'Short crop'], ['curls', 'Coiled curls'], ['bob', 'Chin-length bob'],
    ['braids', 'Twin braids'], ['bun', 'High bun'], ['shaved', 'Shaved']
  ]),
  hairColor: choices([
    ['ink', 'Soft black', '#302832'], ['chestnut', 'Chestnut', '#4e3437'], ['copper', 'Copper', '#963e30'],
    ['honey', 'Honey blond', '#c99351'], ['silver', 'Silver', '#ced8e5'], ['plum', 'Plum', '#664270'],
    ['teal', 'Deep teal', '#2d6764'], ['rose', 'Rose', '#aa596e']
  ]),
  face: choices([['smile', 'Easy smile'], ['grin', 'Bright grin'], ['calm', 'Calm'], ['curious', 'Curious']]),
  eyes: choices([
    ['teal', 'Teal', '#33727b'], ['brown', 'Brown', '#926340'], ['green', 'Moss green', '#54774a'],
    ['blue', 'Slate blue', '#536ca1'], ['gold', 'Amber', '#ad7541'], ['violet', 'Violet', '#875886']
  ]),
  top: choices([
    ['jacket', 'Trail jacket'], ['lab', 'Research coat'], ['vest', 'Utility vest'], ['parka', 'Winter parka'],
    ['tech', 'Flight suit'], ['celestial', 'Star mantle'], ['tee', 'T-shirt'], ['hoodie', 'Hoodie']
  ]),
  trousers: choices([['trail', 'Trail trousers'], ['cargo', 'Cargo trousers'], ['denim', 'Denim'], ['thermal', 'Thermal leggings']]),
  shoes: choices([['boots', 'Hiking boots'], ['sneakers', 'Sneakers'], ['snow', 'Snow boots']]),
  accessory: choices([
    ['trail-kit', 'Trail pack and goggles'], ['glasses', 'Round glasses'], ['helmet', 'Mining helmet'],
    ['satchel', 'Field satchel'], ['scarf', 'Long scarf'], ['visor', 'Flight visor'], ['star', 'Star clasp'],
    ['beanie', 'Knitted cap'], ['scanner', 'Crystal scanner'], ['none', 'None']
  ]),
  primary: choices([
    ['fern', 'Fern', '#407777'], ['cream', 'Cream', '#e1d6bd'], ['mustard', 'Ochre', '#bd783b'],
    ['pine', 'Pine', '#456847'], ['ice', 'Glacier blue', '#7098ad'], ['indigo', 'Indigo', '#3f4d86'],
    ['plum', 'Plum', '#71507b'], ['brick', 'Brick red', '#a95556'], ['sky', 'Sky blue', '#4c779d'],
    ['ink', 'Graphite', '#394154'], ['lavender', 'Lavender', '#9c8ab7'], ['mint', 'Mint', '#76a38e'],
    ['cobalt', 'Cobalt', '#435f9a'], ['umber', 'Umber', '#6c524b']
  ]),
  secondary: choices([
    ['copper', 'Copper', '#b9674d'], ['teal', 'Teal', '#548880'], ['charcoal', 'Charcoal', '#303948'],
    ['gold', 'Gold', '#d0a56a'], ['snow', 'Snow', '#ccdce6'], ['mint', 'Mint', '#8bd5c5'],
    ['lilac', 'Lilac', '#c1a4d5'], ['rose', 'Rose', '#d29a9a'], ['navy', 'Navy', '#4b627f'],
    ['orchid', 'Orchid', '#925f91'], ['garnet', 'Garnet', '#994649'], ['sand', 'Sand', '#bba877']
  ])
});

const fields = Object.keys(wardrobeChoices);
const variants = Object.fromEntries(fields.map(field => [field, new Set(wardrobeChoices[field].map(choice => choice.id))]));

function outfit(id, label, description, values, achievement) {
  const look = Object.freeze(Object.fromEntries(fields.map((field, index) => [field, values[index]])));
  return Object.freeze({ id, label, description, look, achievement });
}

export const starterOutfits = Object.freeze([
  outfit('adventurer', 'Wayfinder', 'Trail jacket, copper gear and a bedroll pack.',
    ['sand', 'swept', 'chestnut', 'smile', 'teal', 'jacket', 'trail', 'boots', 'trail-kit', 'fern', 'copper']),
  outfit('researcher', 'Crystal Researcher', 'Long lab coat with a handheld crystal scanner.',
    ['umber', 'curls', 'ink', 'curious', 'brown', 'lab', 'thermal', 'sneakers', 'scanner', 'cream', 'teal']),
  outfit('miner', 'Lantern Miner', 'Ochre utility vest and helmet with a warm headlamp.',
    ['amber', 'crop', 'copper', 'grin', 'green', 'vest', 'cargo', 'boots', 'helmet', 'mustard', 'charcoal']),
  outfit('forest', 'Fern Scout', 'Leaf-green trail layers and a cross-body field satchel.',
    ['bronze', 'braids', 'chestnut', 'calm', 'gold', 'jacket', 'cargo', 'boots', 'satchel', 'pine', 'gold']),
  outfit('arctic', 'Glacier Guide', 'Padded parka, knitted cap and thick snow boots.',
    ['porcelain', 'bob', 'honey', 'grin', 'blue', 'parka', 'thermal', 'snow', 'beanie', 'ice', 'snow']),
  outfit('future', 'Aether Pilot', 'Indigo flight panels, mint piping and a wraparound visor.',
    ['tide', 'shaved', 'teal', 'curious', 'gold', 'tech', 'thermal', 'sneakers', 'visor', 'indigo', 'mint']),
  outfit('celestial', 'Celestial Traveler', 'Draped star mantle and a polished celestial clasp.',
    ['moon', 'bun', 'silver', 'calm', 'violet', 'celestial', 'trail', 'boots', 'star', 'plum', 'lilac']),
  outfit('sunset', 'Sunset Hoodie', 'Brick-red hoodie, loose denim and white sneakers.',
    ['espresso', 'curls', 'ink', 'smile', 'brown', 'hoodie', 'denim', 'sneakers', 'none', 'brick', 'snow']),
  outfit('bayside', 'Bayside Casual', 'A sky-blue tee with round glasses and easy sneakers.',
    ['peach', 'bob', 'copper', 'smile', 'blue', 'tee', 'denim', 'sneakers', 'glasses', 'sky', 'navy']),
  outfit('night', 'Night Walk', 'Graphite hoodie, cuffed denim and a lilac scarf.',
    ['umber', 'swept', 'plum', 'calm', 'violet', 'hoodie', 'denim', 'sneakers', 'scarf', 'ink', 'lilac']),
  outfit('violet', 'Lavender Layers', 'Lavender streetwear with rose accents and a soft cap.',
    ['peach', 'braids', 'rose', 'curious', 'brown', 'hoodie', 'denim', 'sneakers', 'beanie', 'lavender', 'rose']),
  outfit('grove', 'Grove Weekend', 'A mint T-shirt with sandy trim and trail shoes.',
    ['moss', 'crop', 'chestnut', 'grin', 'gold', 'tee', 'trail', 'sneakers', 'none', 'mint', 'sand'])
]);

export const achievementOutfits = Object.freeze([
  outfit('survey-captain', 'Survey Captain', 'Cobalt survey jacket and a gold-trimmed field satchel.',
    ['sand', 'braids', 'ink', 'smile', 'gold', 'jacket', 'cargo', 'boots', 'satchel', 'cobalt', 'gold'],
    { label: 'Survey 4 landmarks', earned: progress => (progress?.surveyed?.length ?? 0) >= 4 }),
  outfit('keeper', 'Field Keeper', 'A cream-and-rose star mantle for a growing collection.',
    ['bronze', 'bun', 'copper', 'grin', 'green', 'celestial', 'trail', 'sneakers', 'star', 'cream', 'rose'],
    { label: 'Discover 25 pet species', earned: progress => (progress?.discovered?.length ?? 0) >= 25 }),
  outfit('scholar', 'Resonance Scholar', 'A lavender lab coat with a matching scanner.',
    ['porcelain', 'crop', 'silver', 'curious', 'violet', 'lab', 'thermal', 'sneakers', 'scanner', 'lavender', 'orchid'],
    { label: 'Claim the Metals of the Meadow research quest',
      earned: progress => progress?.researchHub?.quests?.['metal-samples']?.claimed === true }),
  outfit('deep-miner', 'Deep Crystal Miner', 'Umber workwear with a garnet lamp and heavy boots.',
    ['espresso', 'shaved', 'ink', 'calm', 'blue', 'vest', 'cargo', 'snow', 'helmet', 'umber', 'garnet'],
    { label: 'Break 10 Giant Crystals', earned: progress => (progress?.stats?.giantCrystalsBroken ?? 0) >= 10 })
]);

export const defaultAppearance = Object.freeze({ ...starterOutfits[0].look, complete: false });

export function restoreAppearance(value) {
  return {
    ...Object.fromEntries(fields.map(field => [field, variants[field].has(value?.[field]) ? value[field] : defaultAppearance[field]])),
    complete: value?.complete === true
  };
}

export function outfitFor(appearance, outfits = starterOutfits) {
  return outfits.find(outfit => fields.every(field => appearance[field] === outfit.look[field]));
}

export function randomAppearance(appearance, random = Math.random) {
  const choices = starterOutfits.filter(outfit => fields.some(field => outfit.look[field] !== appearance?.[field]));
  const outfit = choices[Math.floor(random() * choices.length)] ?? choices[0] ?? starterOutfits[0];
  return { ...outfit.look, complete: appearance?.complete === true };
}
