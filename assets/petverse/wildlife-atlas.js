import { BESTIARY_HABITATS, BESTIARY_PROFILES, PET_RARITIES } from './bestiary.js?v=20261124-1';

const freezeRecords = records => Object.freeze(records.map(Object.freeze));
const habitats = new Map(BESTIARY_HABITATS.map(habitat => [habitat.id, habitat]));
const silhouettes = freezeRecords([
  ...BESTIARY_PROFILES,
  { shape: 'ridge-pika', label: 'Pika', combatRole: 'scout' },
  { shape: 'fern-glider', label: 'Glider', combatRole: 'balanced' }
]);

const fieldNotes = {
  hare: 'It listens with one ear raised before bounding across open ground.',
  fox: 'Its long brush makes a counterweight for sharp turns.',
  owl: 'Short, rounded wings let it steer quietly between branches.',
  axolotl: 'Its fringed gills turn in the current as it searches with its forepaws.',
  turtle: 'Its low, wide shell steadies it on broken stone.',
  otter: 'It carries smooth pebbles against its chest.',
  crab: 'It tests an unfamiliar crystal with one claw before settling into its work.',
  yak: 'Wide hooves help it cross soft soil without slipping.',
  stoat: 'It leaves a winding trail when darting between stones.',
  moth: 'The spots on its wings flash when it turns toward the light.',
  salamander: 'It explores low cracks where taller companions cannot reach.',
  armadillo: 'The overlapping bands on its back flex as it curls.',
  dragon: 'Its broad feet grip the ground while it lowers its horns to strike.',
  manta: 'Long wing strokes carry it past obstacles in a smooth glide.',
  seahorse: 'It curls its tail tightly when it pauses.',
  gecko: 'Its padded toes spread wide against smooth rock.',
  magpie: 'It collects fragments whose polish catches the light.',
  lynx: 'Its ear tufts twitch just before it pounces.',
  ibex: 'Split hooves help it balance on narrow ridges.',
  beetle: 'Its wing case splits neatly down the center when it lifts off.',
  octopus: 'It reaches with several arms while the others steady it.',
  hummingbird: 'It keeps its head still while its wings pull it sideways.',
  porcupine: 'Its quills flatten as it runs and rise when it stops.',
  'ridge-pika': 'It stashes dry leaves between ledges and chirps when it finds a good perch.',
  'fern-glider': 'A soft membrane stretches between its paws as it sails over small gaps.'
};

// Each line names five particular animals. Slots determine rarity, while each cohort
// permutes the anatomy order so the same animal never gets the same rank by convention.
const cohorts = [
  {
    id: 'dawnbell', name: 'Dawnbell', habitat: 'sunstep', level: 1, cost: 26, power: 6, growth: 3,
    palette: ['#8c9c62', '#d39761', '#a27b91'], accents: ['#f7db88', '#e7efab', '#ffb98f'],
    mark: 'petal', shell: 'A buttery shell with bell flowers on its rim.',
    names: [
      'Dawn Chime|Milkweed|Buttercup Thread|Apricot Bell|Pollen Path',
      'Clover Lilt|Amber Robin|Sparrow Whistle|Honey Button|Morning Cricket',
      'Cup Blossom|Sunspun|Golden Cricket|Rose Skippet|Apple Note',
      'Bluebird Bell|Hayfield Pearl|Pipflower|Sunrise Tiller|Lemon Rattle',
      'Fiddle Fern|Harvest Choir|Gilded Finial|Aurora Bells|First Morning'
    ]
  },
  {
    id: 'railberry', name: 'Railberry', habitat: 'sunstep', level: 2, cost: 42, power: 10, growth: 4,
    palette: ['#a36772', '#7d8e65', '#c58965'], accents: ['#efc3b6', '#d9eba5', '#ffd4a5'],
    mark: 'weave', shell: 'Berry-colored seams wind around this shell like an old fence.',
    names: [
      'Bramble Stitch|Raspberry Switch|Fenceleaf|Plum Shingle|Berry Chip',
      'Rind Twine|Orchard Ladder|Holly Grate|Mulberry Latch|Cane Knot',
      'Cranberry Loop|Briar Flute|Rosehip Brace|Bark Button|Plum Trellis',
      'Ribbon Thorn|Blackberry Reed|Frosted Briar|Gooseberry Shade|Thorn Garland',
      'Scarlet Hedge|Bramble Tapestry|Copper Vintner|Garnet Orchard|Ruby Wicker'
    ]
  },
  {
    id: 'sunchaff', name: 'Sunchaff', habitat: 'sunstep', level: 3, cost: 68, power: 16, growth: 5,
    palette: ['#a88c4e', '#b46d58', '#8b7c64'], accents: ['#fae690', '#ffe6b7', '#f2ac72'],
    mark: 'plume', shell: 'Warm gold and farmhouse red run in feathered lines along the shell.',
    names: [
      'Wheat Top|Cornsilk Wig|Gleaming Straw|Soft Oat|Golden Rye',
      'Cricket Mote|Birdseed|Marigold Wisp|Spindle Grass|Barn Ember',
      'Hearth Straw|Bronze Swale|Autumn Kernel|Long Stalk|Husk Lantern',
      'Ginger Sheaf|Copper Oat|Millet Cup|Thistle Kite|Sungrain Lace',
      'Maize Crown|Strawwind|Silken Chaff|Midday Sheaf|The Last Harvest'
    ]
  },
  {
    id: 'farcloud', name: 'Farcloud', habitat: 'sunstep', level: 4, cost: 96, power: 22, growth: 5,
    palette: ['#7f9eae', '#9a879c', '#7a9d93'], accents: ['#d9f3f4', '#f4dfec', '#c8efd7'],
    mark: 'comet', shell: 'Pale blue arcs circle the shell like clouds seen from the hill.',
    names: [
      'Cloud Tuft|Rain Pocket|Heather Hush|Fog Whistle|Sky Puddle',
      'Thimble Rain|Air Knot|Silvery Haze|Breeze Stack|Slate Drift',
      'Cirrus Fold|Moonlit Chalk|Cumulus Pip|Overhead Lace|Dewpoint',
      'Cloudlane|Rain Show|Sun Shower|Glint Haze|Cloud Cap',
      'Zephyr Plume|Nimbus Loft|Horizon Blue|Skybound Thread|Above the Clouds'
    ]
  },
  {
    id: 'meshfern', name: 'Meshfern', habitat: 'fernwild', level: 2, cost: 53, power: 14, growth: 4,
    palette: ['#5d8c5d', '#879659', '#926953'], accents: ['#c7ed9f', '#ffd793', '#addb9c'],
    mark: 'weave', shell: 'Fern veins form a fine mesh across the matte green shell.',
    names: [
      'Frond Lace|Bracken Button|Maidenhair|Broadleaf Spool|Vine Reel',
      'Sporespindle|Branch Pocket|Creek Fern|Leaf Loop|Splitroot',
      'Lattice Spore|Nettlethread|Ribbon Stalk|Grove Basket|Moss Stitch',
      'Selvedge Vine|Tangleweft|Pine Mesh|Undergrowth Loom|Frond Fletch',
      'Vine Brocade|Canopy Bobbin|Autumn Weave|Verdant Loom|The Green Canopy'
    ]
  },
  {
    id: 'lichenlight', name: 'Lichenlight', habitat: 'fernwild', level: 4, cost: 96, power: 23, growth: 6,
    palette: ['#56836e', '#a7a36e', '#5a7567'], accents: ['#d5edb7', '#f8d69b', '#b4ebbf'],
    mark: 'pearl', shell: 'Little round patches glow where lichen clings to the cover.',
    names: [
      'Shelf Spot|Chartreuse Pebble|Moss Pearl|Crust Patch|Candle Fleck',
      'Pale Speck|Treelight|Cup Lantern|Twig Wick|Greenmatch',
      'Barrel Lichen|Warm Spore|Lichen Flake|Underbark|Glow Shelf',
      'Lamplit Moss|Grove Pearl|Pale Bead|Needle Glow|Amber Spot',
      'Jade Nightlight|Lichen Beacon|Thicket Cresset|Bark Luminaire|The Living Lantern'
    ]
  },
  {
    id: 'amberbark', name: 'Amberbark', habitat: 'fernwild', level: 6, cost: 162, power: 37, growth: 7,
    palette: ['#9b744f', '#754f49', '#8d8661'], accents: ['#ffcb85', '#ffe0ae', '#dac998'],
    mark: 'mosaic', shell: 'Amber plates glint through a rind of weathered bark.',
    names: [
      'Sap Thumb|Ash Bark|Pine Glue|Maple Drip|Russet Flake',
      'Amber Midge|Gum Drop|Redwood Knot|Old Larch|Birch Sliver',
      'Sticky Wisp|Maple Scute|Woodchip Band|Sap Balcony|Resin Stripe',
      'Copper Branch|Pine Resin|Clove Burl|Woodland Seal|Sienna Bough',
      'Golden Cambium|Amber Shingle|Bronze Burls|Sunlocked Resin|Heart of the Grove'
    ]
  },
  {
    id: 'embermoss', name: 'Embermoss', habitat: 'emberdeep', level: 3, cost: 103, power: 27, growth: 6,
    palette: ['#957257', '#885c51', '#656953'], accents: ['#ffb080', '#ffe1a2', '#f2a099'],
    mark: 'petal', shell: 'Rust-red moss grows in rounded petals along the shell.',
    names: [
      'Torch Moss|Ash Cushion|Soot Pompom|Rust Carpet|Coal Velvet',
      'Cave Cotton|Warm Fern|Ochre Bud|Red Puff|Ember Tuft',
      'Velvet Cinder|Felt Pocket|Lava Blossom|Smoke Mat|Everburn Bloom',
      'Brazier Plush|Deep Pillow|Cave Poppy|Cozy Pyre|Furnace Velvet',
      'Cinder Tapestry|Heart Moss|Ember Aloft|Red Fern Royal|The Banked Hearth'
    ]
  },
  {
    id: 'echochalk', name: 'Echochalk', habitat: 'emberdeep', level: 5, cost: 177, power: 45, growth: 7,
    palette: ['#817c87', '#925973', '#687a72'], accents: ['#e5d7f3', '#ffd0b1', '#f1ead5'],
    mark: 'rune', shell: 'Small chalk lines look like footsteps left on the edge of a cavern.',
    names: [
      'Cave Tally|Chalk Step|Hollow Drop|Pencil Flint|Faded Scratch',
      'Slate Bar|Dusted Pebble|Echo Pip|White Notch|Scuff Line',
      'Inkless Mark|Tunnel Riddle|Muffled Tick|Pale Wall|Echo Tap',
      'Cavern Chord|Chalk Rune|Refrain|Hushed Call|Ivory Echo',
      'Quiet Stair|Silver Inscription|Deep Resonance|Tracing Stone|The Second Voice'
    ]
  },
  {
    id: 'deepcopper', name: 'Deepcopper', habitat: 'emberdeep', level: 8, cost: 276, power: 71, growth: 9,
    palette: ['#87634c', '#935750', '#4f8180'], accents: ['#fbbd88', '#f3d18b', '#97f4d2'],
    mark: 'mosaic', shell: 'Blue-green seams break up copper-colored tiles under the crust.',
    names: [
      'Patina Dot|Hammer Chip|Greened Rim|Ore Nibble|Copper Nail',
      'Blue Penny|Furnace Plate|Wire Turn|Oxide Curl|Burnished Hinge',
      'Brazed Sheet|Copper Stave|Casteye|Mine Button|Forge Staple',
      'Riveted Flake|Mallet Shine|Deep Alloy|Bronze Coil|Mint Shard',
      'Gleaming Solder|Veined Coffer|Metalwork Crest|Copper Constellation|The Copper Bell'
    ]
  },
  {
    id: 'sandbar', name: 'Sandbar', habitat: 'glasswater', level: 3, cost: 118, power: 26, growth: 5,
    palette: ['#bb915e', '#5b9c9f', '#a98276'], accents: ['#ffe5ae', '#b8f5ec', '#ffc5a2'],
    mark: 'ripple', shell: 'Wave lines wrap the middle and disappear into a sand-colored base.',
    names: [
      'Sand Ripple|Drift Snail|Dune Dot|Straw Shell|Shore Pip',
      'Damp Footprint|Pebble Wash|Water Hush|Tide Bend|Shell Sand',
      'Sand Stripe|Blue Ripple|Surf Ladder|Wharf Fleck|Bar Crest',
      'Golden Flats|Shallow Surge|Briny Drift|Reefbar|Wave Land',
      'Ebb Cadence|Curving Shore|Sunwashed Sandbar|Glass Horizon|The Bare Strand'
    ]
  },
  {
    id: 'seafoam', name: 'Seafoam', habitat: 'glasswater', level: 4, cost: 162, power: 35, growth: 6,
    palette: ['#60aba8', '#6f98aa', '#819e81'], accents: ['#defce7', '#bae7ea', '#ffe6b7'],
    mark: 'pearl', shell: 'A crest of white bubbles sits on the blue-green shell.',
    names: [
      'Foam Finger|Bubbly Inlet|Milk Wave|Spray Dot|Puddle Lace',
      'Green Wake|Lather Line|Sea Froth|Ocean Whisk|Little Breaker',
      'Fleck Spray|Whipped Tide|Salt Lace|Floating Fringe|Shore Ruffle',
      'Icing Surf|Sea Scrim|Foam Braids|Jade Splatter|Floating Lace',
      'Surf Crown|Ocean Pearl|Whitehorse Tide|Glassy Foam|The Breaking Wave'
    ]
  },
  {
    id: 'reefglass', name: 'Reefglass', habitat: 'glasswater', level: 6, cost: 237, power: 52, growth: 7,
    palette: ['#5d95a3', '#ad767f', '#5c9383'], accents: ['#a8ebf8', '#ffc7af', '#c9f2d8'],
    mark: 'mosaic', shell: 'Sea-colored panes meet at thin coral seams.',
    names: [
      'Reef Chip|Coral Pane|Bluestone Beach|Sea Glint|Green Coral',
      'Tumbled Sliver|Lagoon Tile|Water Jewel|Mottled Fan|Rose Coral',
      'Salt Prism|Coral Stair|Whelk Shard|Cutglass Pool|Fish Scale',
      'Rainbow Reef|Aqua Tracery|Molten Coral|Glass Fan|Living Mosaic',
      'Reef Window|Opal Anemone|Banded Glass|Window Underwater|The Coral Chapel'
    ]
  },
  {
    id: 'mooncove', name: 'Mooncove', habitat: 'glasswater', level: 8, cost: 323, power: 72, growth: 9,
    palette: ['#64739e', '#527586', '#8b759e'], accents: ['#d5d9ff', '#e5b8fa', '#b9f3ef'],
    mark: 'comet', shell: 'A silver crescent cuts across the midnight-blue shell.',
    names: [
      'Cove Lantern|Last Dusk|Moonlit Step|Silver Brine|Harbor Shade',
      'Crescent Drift|Dusk Paddle|Moon Stripe|Inlet Whistle|Starlit Sand',
      'Blue Moonbeam|Night Plume|Silvershell Pool|Shimmered Bank|Ebb Moon',
      'Mare Tide|Crescent Path|Cove Astral|Night Fauna|Moonstone Shoal',
      'Harbor Eclipse|Silver Sealight|Cove Orbit|Moonwake Crown|The Hidden Cove'
    ]
  },
  {
    id: 'powdertrack', name: 'Powdertrack', habitat: 'frostpine', level: 5, cost: 225, power: 55, growth: 7,
    palette: ['#819fb5', '#8697ae', '#9395aa'], accents: ['#e1f7fb', '#cbedf4', '#eee0f7'],
    mark: 'plume', shell: 'Boot-shaped marks follow one another through a dusting of white.',
    names: [
      'Powder Step|White Track|Snow Print|Soft Flurry|Button Trail',
      'Frosted Heel|Snowshoe Lark|Cold Toes|Pale Footpath|Icetread',
      'Wind Swept|Footprint Hollow|Drift Path|Packed Powder|Trail Plume',
      'Catstep Frost|Feather Tracks|Glaze Trail|Windprint|Cliff Flurry',
      'Alpine Track|Silver Snowshoe|Mountain Stamp|Whitefoot Chime|The Endless Trail'
    ]
  },
  {
    id: 'snowveil', name: 'Snowveil', habitat: 'frostpine', level: 7, cost: 314, power: 79, growth: 9,
    palette: ['#7686ad', '#9b8daa', '#6c9ba7'], accents: ['#e8e4ff', '#cdeef9', '#f1e6ed'],
    mark: 'weave', shell: 'A soft frost pattern looks like a veil draped over the shell.',
    names: [
      'Veil Thread|Snow Silhouette|Silent Lace|Ice Muffle|Winter Tulle',
      'Sheer Flurry|Rimeveil|Cold Flounce|Frosted Hem|Shiver Roll',
      'Tundra Gauze|Iced Silk|Moon Tulle|Frost Braid|Snow Curtain',
      'Frozen Damask|Sheer Aurora|Lavender Rime|Winter Stitch|Ice Lace',
      'Boreal Drape|Frostwork Loom|Sunless Chiffon|Weft of Rime|The Unbroken Veil'
    ]
  },
  {
    id: 'bluepine', name: 'Bluepine', habitat: 'frostpine', level: 9, cost: 424, power: 108, growth: 10,
    palette: ['#497985', '#677b94', '#7f959b'], accents: ['#c9ead9', '#e0eff6', '#d0ccf4'],
    mark: 'petal', shell: 'Blue needles form stars around the top of the shell.',
    names: [
      'Pine Needle|Juniper Chip|Frozen Twig|Blue Bough|Rime Cone',
      'Hemlock Flake|Spruce Stripe|Mountain Needle|Ice Sprig|Conecap',
      'Needle Drift|Silver Pinetop|Larch Fringe|Pine Ruffle|Cedar Freeze',
      'Ice Spruce|Frost Branch|Glazed Fir|Northern Frond|Hemlock Crown',
      'Frigid Treeline|Bluepine Shroud|Boreal Branch|Crowned Fir|The Midnight Pine'
    ]
  },
  {
    id: 'ironfern', name: 'Ironfern', habitat: 'cinderbloom', level: 7, cost: 386, power: 99, growth: 10,
    palette: ['#854f50', '#697275', '#8b7052'], accents: ['#ffc58e', '#e9c3a3', '#f3cdb6'],
    mark: 'rune', shell: 'An iron fern left its shape on the shell as it cooled.',
    names: [
      'Iron Frond|Petrified Leaf|Rusted Stalk|Fossil Curve|Coal Plant',
      'Ferric Stem|Scorched Leaf|Fernid|Iron Leaflet|Burnt Thicket',
      'Ore Frond|Pressed Bracken|Cinder Herb|Cured Root|Fossil Petal',
      'Heat Frond|Ash Fossil|Sinter Fern|Bright Hematite|Orefold',
      'Molten Herbarium|Iron Garden|Chrome Frond|Magma Fernprint|The Sleeping Fern'
    ]
  },
  {
    id: 'pyroclast', name: 'Pyroclast', habitat: 'cinderbloom', level: 9, cost: 523, power: 132, growth: 12,
    palette: ['#a25a46', '#854e56', '#85634e'], accents: ['#ffb76e', '#ff9d80', '#ffde99'],
    mark: 'plume', shell: 'Oblong cinders point outward from dark volcanic glass.',
    names: [
      'Hot Shard|Loose Lapillus|Cinder Bomb|Welded Ash|Broken Glass',
      'Basalt Rocket|Cooled Droplet|Fire Grain|Soot Cloud|Magma Nugget',
      'Volcanic Whistle|Lava Pebble|Fallout Stone|Ejected Bead|Rock Spray',
      'Fountaining Cinder|Baked Brick|Falling Pumice|Hot Rockfall|Pyre Cloud',
      'Red Obsidian|Klinker Crown|Firefall|Venting Mountain|The Volcanic Plume'
    ]
  },
  {
    id: 'forgenight', name: 'Forgenight', habitat: 'cinderbloom', level: 11, cost: 684, power: 163, growth: 14,
    palette: ['#675476', '#884c65', '#605f88'], accents: ['#ead2ff', '#ffac8e', '#ffd88f'],
    mark: 'comet', shell: 'Midnight-purple glass holds flecks of ember and violet.',
    names: [
      'Dusk Hammer|Midnight Ash|Violet Spark|Night Ember|Smolder Moon',
      'Sable Anvil|Forge Glimmer|Iris Flame|Copper Dusk|Cooled Twilight',
      'Twilight Bellows|Moonlit Crucible|Dusk Alloys|Nightfire Chisel|Black Sky Tin',
      'Meteor Hammer|Starlit Furnace|Sapphire Bellows|Dark Brass|Moonsteel',
      'Nightforge Crest|Comet Furnace|Ashen Galaxy|Violet Starstone|The Midnight Anvil'
    ]
  }
];

const rarityWeights = [2850, 2150, 1660, 1240, 910, 590, 340, 150, 80, 30];
const raritySizes = [5, 4, 4, 3, 2, 2, 2, 1, 1, 1];
const slots = PET_RARITIES.flatMap((rarity, rank) => Array.from({ length: raritySizes[rank] }, (_, index) => ({
  rarity: rarity.id, rank,
  weight: Math.floor(rarityWeights[rank] / raritySizes[rank]) + Number(index < rarityWeights[rank] % raritySizes[rank])
})));
const steps = [7, 11, 13, 17, 19, 23];
const patterns = ['stripe', 'spot', 'wave', 'band', 'speckle'];
const crests = ['leaf', 'fin', 'tuft', 'horn', 'gem'];

function blend(color, highlight, ratio) {
  const base = Number.parseInt(color.slice(1), 16);
  const lift = Number.parseInt(highlight.slice(1), 16);
  const channels = [16, 8, 0].map(shift => {
    const channel = base >> shift & 255;
    const target = lift >> shift & 255;
    return Math.round(channel * (1 - ratio) + target * ratio).toString(16).padStart(2, '0');
  });
  return '#' + channels.join('');
}

const collections = cohorts.map((cohort, order) => {
  const habitat = habitats.get(cohort.habitat);
  const eggId = 'atlas-' + cohort.id + '-egg';
  const location = { habitatId: habitat.id, generation: habitat.generation,
    ...(habitat.biomeId ? { biomeId: habitat.biomeId } : {}) };
  const names = cohort.names.flatMap(line => line.split('|'));
  const pets = freezeRecords(slots.map(({ rarity, rank }, index) => {
    const stride = steps[order % steps.length];
    const profile = silhouettes[(index * stride + order * 9) % silhouettes.length];
    const accent = cohort.accents[(index * 2 + rank + order) % cohort.accents.length];
    const color = blend(cohort.palette[(index + rank) % cohort.palette.length], accent, .06 + (index % 5) * .047);
    const scout = profile.combatRole === 'scout';
    const striker = profile.combatRole === 'striker';
    return {
      id: 'atlas-' + cohort.id + '-' + profile.shape,
      name: names[index] + ' ' + profile.label,
      description: fieldNotes[profile.shape],
      ...location,
      eggId, rarity, color, accent, power: cohort.power + rank * cohort.growth + Math.floor(index / 5),
      shape: profile.shape, combatRole: profile.combatRole,
      attackRate: (scout ? 1.20 : striker ? .91 : 1.08) + ((index + order) % 5) * .026,
      movementSpeed: (scout ? 7.1 : striker ? 5.8 : 6.4) + ((order * 2 + index) % 4) * .18,
      bestiary: true, wildlifeAtlas: true,
      appearance: Object.freeze({
        pattern: patterns[(index + rank + order * 2) % patterns.length],
        crest: crests[(index + order + rank * 2) % crests.length],
        mark: cohort.mark
      })
    };
  }));
  return { pets, egg: {
    id: eggId, name: cohort.name + ' Egg', description: cohort.shell, ...location,
    cost: cohort.cost, level: cohort.level, color: cohort.palette[0], bestiary: true, wildlifeAtlas: true,
    pool: freezeRecords(pets.map((pet, index) => ({ speciesId: pet.id, weight: slots[index].weight })))
  } };
});

export const ATLAS_PETS = Object.freeze(collections.flatMap(collection => collection.pets));
export const ATLAS_EGGS = freezeRecords(collections.map(collection => collection.egg));
