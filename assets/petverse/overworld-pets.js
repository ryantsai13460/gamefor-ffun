const clutches = [
  {
    habitat: {
      id: 'blossom-gardens', label: 'Blossom Gardens', level: 2, rebirths: 0,
      description: 'Terraced orchards, beehives, and meandering paths beneath flowering branches.'
    },
    egg: {
      id: 'blossom-canopy-egg', name: 'Blossom Canopy Egg', cost: 48, color: '#e884a3',
      description: 'A pink shell with patterns from the old garden espalier.'
    },
    species: [
      { id: 'pocket-pollen', name: 'Pocket Pollen', shape: 'blossom-bee', rarity: 'common', weight: 4200, power: 13,
        color: '#cb8132', accent: '#ffd88a', combatRole: 'scout', attackRate: 1.2, movementSpeed: 7.1,
        description: 'A woolly orchard bee with two pairs of glassy wings and pollen on its ankles.' },
      { id: 'rosebutton', name: 'Rosebutton', shape: 'rose-hedgehog', rarity: 'uncommon', weight: 2900, power: 18,
        color: '#a9556b', accent: '#ffc4be', combatRole: 'striker', attackRate: 1.06, movementSpeed: 6.1,
        description: 'A bristly garden keeper with rose-shaped quills and a dusty pink nose.' },
      { id: 'bellbud', name: 'Bellbud', shape: 'bell-fawn', rarity: 'rare', weight: 1770, power: 25,
        color: '#be8063', accent: '#f6c68d', combatRole: 'balanced', attackRate: 1.12, movementSpeed: 7.2,
        description: 'This fawn carries little flower bells that sway when it hops.' },
      { id: 'iriswing', name: 'Iriswing', shape: 'iris-moth', rarity: 'legendary', weight: 965, power: 33,
        color: '#705997', accent: '#c5a8f9', combatRole: 'scout', attackRate: 1.37, movementSpeed: 7.7,
        description: 'A violet moth whose wings open like the striped petals of an iris.' },
      { id: 'heartbloom', name: 'Heartbloom', shape: 'petal-drake', rarity: 'mythic', weight: 165, power: 46,
        color: '#8d425e', accent: '#f598b1', combatRole: 'striker', attackRate: 1.15, movementSpeed: 7,
        description: 'A drake with a collar of overlapping petals and a tail tipped with new leaves.' }
    ]
  },
  {
    habitat: {
      id: 'emerald-jungle', label: 'Emerald Jungle', level: 3, rebirths: 0,
      description: 'High roots, woven bridges, and layers of shade beneath the thick canopy.'
    },
    egg: {
      id: 'emerald-canopy-egg', name: 'Emerald Canopy Egg', cost: 96, color: '#55bb8b',
      description: 'A cool, glossy shell that feels like the underside of a rain-wet leaf.'
    },
    species: [
      { id: 'rufflecap', name: 'Rufflecap', shape: 'canopy-treefrog', rarity: 'common', weight: 4100, power: 23,
        color: '#56a262', accent: '#f4c979', combatRole: 'scout', attackRate: 1.22, movementSpeed: 7,
        description: 'Broad toes let this speckled frog land on bark as easily as stone.' },
      { id: 'orchidsnap', name: 'Orchidsnap', shape: 'orchid-mantis', rarity: 'uncommon', weight: 2860, power: 29,
        color: '#c883a1', accent: '#ffe0b2', combatRole: 'balanced', attackRate: 1.26, movementSpeed: 7.1,
        description: 'An orchid mantis with folded pink forearms and bright leaf-shaped fins.' },
      { id: 'sumivine', name: 'Sumivine', shape: 'vine-tapir', rarity: 'rare', weight: 1810, power: 37,
        color: '#527c71', accent: '#d3df9c', combatRole: 'striker', attackRate: 1.02, movementSpeed: 6.4,
        description: 'The pale band on its back is almost hidden beneath fresh leaves.' },
      { id: 'canopy-chime', name: 'Canopy Chime', shape: 'canopy-toucan', rarity: 'legendary', weight: 1040, power: 47,
        color: '#385c73', accent: '#fbb44d', combatRole: 'scout', attackRate: 1.3, movementSpeed: 8,
        description: 'A little fruit bird identifiable by its tangerine bill and blue flight feathers.' },
      { id: 'jadecoil', name: 'Jadecoil', shape: 'jade-serpent', rarity: 'mythic', weight: 190, power: 63,
        color: '#328477', accent: '#c7e075', combatRole: 'striker', attackRate: 1.14, movementSpeed: 7.3,
        description: 'This crested canopy serpent keeps a few jungle leaves wrapped in its tail.' }
    ]
  },
  {
    habitat: {
      id: 'amber-desert', label: 'Amber Desert', level: 4, rebirths: 0,
      description: 'Amber mesas, warm sandstone, and a shaded oasis among the dunes.'
    },
    egg: {
      id: 'amber-sunstone-egg', name: 'Amber Sunstone Egg', cost: 160, color: '#eeab65',
      description: 'An amber shell with a dark seam like a fossil caught in sandstone.'
    },
    species: [
      { id: 'copper-softpaw', name: 'Copper Softpaw', shape: 'sand-cat', rarity: 'common', weight: 4040, power: 34,
        color: '#b37954', accent: '#edd2a1', combatRole: 'scout', attackRate: 1.29, movementSpeed: 7.7,
        description: 'A low-slung sand cat with broad padded feet and charcoal ear markings.' },
      { id: 'silt-skitter', name: 'Silt Skitter', shape: 'dune-skink', rarity: 'uncommon', weight: 2840, power: 41,
        color: '#a97441', accent: '#eab66c', combatRole: 'balanced', attackRate: 1.23, movementSpeed: 7.5,
        description: 'Its skimming gait leaves scarcely a trace in the dunes.' },
      { id: 'sunshield', name: 'Sunshield', shape: 'sun-scarab', rarity: 'rare', weight: 1840, power: 51,
        color: '#775233', accent: '#f3c265', combatRole: 'striker', attackRate: 1.02, movementSpeed: 6.4,
        description: 'A sculpted shell covers six small legs and two bright copper feelers.' },
      { id: 'saffron-tail', name: 'Saffron Tail', shape: 'wind-gazelle', rarity: 'legendary', weight: 1070, power: 63,
        color: '#bf8155', accent: '#f9e2a4', combatRole: 'scout', attackRate: 1.18, movementSpeed: 8.3,
        description: 'A swift dune gazelle with long swept horns and a cream chest.' },
      { id: 'vermilion-plume', name: 'Vermilion Plume', shape: 'mesa-griffin', rarity: 'mythic', weight: 210, power: 82,
        color: '#a34c4e', accent: '#f7ba72', combatRole: 'striker', attackRate: 1.13, movementSpeed: 7.8,
        description: 'A large-winged desert griffin with spice-colored feathers on its brows and wings.' }
    ]
  },
  {
    habitat: {
      id: 'frostveil-mountains', label: 'Frostveil Mountains', level: 5, rebirths: 1,
      description: 'A snowy ridge overlooks blue ice, frost-covered pines, and old stone shelters.'
    },
    egg: {
      id: 'frostveil-aurora-egg', name: 'Frostveil Aurora Egg', cost: 260, color: '#9bdbea',
      description: 'A shell with an icy blue surface and glints of violet under its cloudy edge.'
    },
    species: [
      { id: 'rimepocket', name: 'Rimepocket', shape: 'snow-marmot', rarity: 'common', weight: 3980, power: 63,
        color: '#7485a2', accent: '#dce7ed', combatRole: 'balanced', attackRate: 1.09, movementSpeed: 6.6,
        description: 'A stocky marmot with fluffy shoulders and mitten-like front paws.' },
      { id: 'silver-tack', name: 'Silver Tack', shape: 'ice-tern', rarity: 'uncommon', weight: 2820, power: 72,
        color: '#689bb1', accent: '#d6f7fb', combatRole: 'scout', attackRate: 1.32, movementSpeed: 8.4,
        description: 'Its forked tail opens like shears during a turn above the ice.' },
      { id: 'moraine-mane', name: 'Moraine Mane', shape: 'glacier-muskox', rarity: 'rare', weight: 1870, power: 84,
        color: '#576477', accent: '#a9d9dc', combatRole: 'striker', attackRate: 1.01, movementSpeed: 6.2,
        description: 'A heavy coat and low sweeping horns protect it from the ridge winds.' },
      { id: 'ridge-chisel', name: 'Ridge Chisel', shape: 'avalanche-ram', rarity: 'legendary', weight: 1100, power: 101,
        color: '#7782a2', accent: '#d5e4ff', combatRole: 'striker', attackRate: 1.12, movementSpeed: 7,
        description: 'It steps between narrow rocks with sure hooves and a pair of heavy spiral horns.' },
      { id: 'aurora-skein', name: 'Aurora Skein', shape: 'rime-wyrm', rarity: 'mythic', weight: 230, power: 131,
        color: '#646db8', accent: '#b4f8ed', combatRole: 'balanced', attackRate: 1.29, movementSpeed: 8,
        description: 'An airy frost wyrm whose crest follows its body like a ribbon in the wind.' }
    ]
  }
];

export const OVERWORLD_HABITATS = Object.freeze(clutches.map(({ habitat }) => Object.freeze({
  ...habitat, biomeId: habitat.id, generation: habitat.rebirths + 1
})));

export const OVERWORLD_PETS = Object.freeze(clutches.flatMap(({ habitat, egg, species }, index) =>
  species.map(({ weight, ...pet }) => Object.freeze({
    ...pet, biomeId: habitat.id, habitatId: habitat.id, eggId: egg.id, generation: OVERWORLD_HABITATS[index].generation
  }))
));

export const OVERWORLD_EGGS = Object.freeze(clutches.map(({ egg, species }, index) => {
  const { id, level, generation } = OVERWORLD_HABITATS[index];
  return Object.freeze({
    ...egg, biomeId: id, habitatId: id, level, generation,
    pool: Object.freeze(species.map(({ id: speciesId, weight }) => Object.freeze({ speciesId, weight })))
  });
}));
