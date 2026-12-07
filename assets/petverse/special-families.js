import { PERMANENT_BIOMES } from './special-biomes.js?v=20261207-3';

const freezeRecords = records => Object.freeze(records.map(Object.freeze));

export const SPECIAL_FAMILIES = freezeRecords([
  { id: 'mechanical', label: 'Mechanical', accent: '#50cddd', description: 'Clockwork joints, plated wings, and illuminated machinery.' },
  { id: 'chromatic', label: 'Chromatic', accent: '#e1a3ee', description: 'Refractive crests, opalescent shells, and prism-like plumage.' },
  { id: 'galaxy', label: 'Galaxy', accent: '#ae9cff', description: 'Nebula patterns, starlit coats, and constellations that move with their hosts.' },
  { id: 'elemental', label: 'Elemental', accent: '#ec985e', description: 'Companions shaped by fire, water, ice, nature, lightning, and crystal.' },
  { id: 'ancient', label: 'Ancient', accent: '#d9bc72', description: 'Old guardians and companions from before the first settlements.' },
  { id: 'spectral', label: 'Spectral', accent: '#a2decf', description: 'Quiet, translucent beings that swim through air and mist.' },
  { id: 'celestial', label: 'Celestial', accent: '#f3dd99', description: 'Sky travelers with elegant wings and luminous markings.' },
  { id: 'void', label: 'Void', accent: '#b994eb', description: 'Elusive companions that favor deep shadows and violet light.' },
  { id: 'dream', label: 'Dream', accent: '#e4add7', description: 'Pastel companions that emerge when the landscape grows quiet.' },
  { id: 'infinity', label: 'Infinity', accent: '#91e5eb', description: 'Ancient travelers from the farthest known edge of Petverse.' },
  { id: 'seasonal', label: 'Seasonal', accent: '#f4b585', description: 'Limited-edition companions from the returning monthly festivals.' }
]);

// Each creature has its own silhouette cues, palette, ecology, and base gathering power.
const primary = {
  mechanical: [
    ['Clockwork Dragon', 'dragon', 'brass', '#bc854b', '#72dfe6', 190, 'Flywheel joints open the brass sails as it turns.'],
    ['Cybernetic Wolf', 'wolf', 'blade-ears', '#4e6887', '#8deef5', 198, 'Twin gyros let this narrow-bodied hunter brake on polished floors.'],
    ['Titanium Mecha Griffin', 'griffin', 'segmented-wings', '#859aac', '#ffcf8b', 264, 'Interlocking pinions fold into a silver shield around its chest.'],
    ['Quantum Robot Fox', 'fox', 'antenna', '#748faa', '#99f0d6', 194, 'Its long receiver ears twitch when a machine comes online.'],
    ['Mechanical Phoenix', 'phoenix', 'radiator', '#9b4d49', '#ffdf7c', 244, 'Red radiator feathers fan open after a surge of power.'],
    ['Gearwork Hydra', 'hydra', 'gear-collars', '#727661', '#ffc884', 255, 'Three synchronized necks share a single clockwork escapement.'],
    ['Neon Cyber Tiger', 'tiger', 'circuit-stripes', '#3b4d79', '#52f2dd', 206, 'Its circuit stripes light in sequence as each paw contacts the ground.'],
    ['Plasma Serpent', 'serpent', 'plasma-coil', '#686394', '#f198dc', 217, 'Heat escapes through the vents between its flexing coils.'],
    ['Robotic Leviathan', 'leviathan', 'thrusters', '#365b77', '#75e3f3', 234, 'Paddle fins pivot around recessed thrusters in its broad hull.'],
    ['Mechanical Colossus', 'guardian', 'piston-arms', '#66635a', '#f2ad6b', 275, 'Hydraulic forearms brace its heavy frame against packs of crystals.'],
    ['Astral Android Guardian', 'guardian', 'visor', '#69698e', '#b9edfd', 250, 'A wide visor tracks the stars through walls of its observatory.'],
    ['Chrome Mecha Wyvern', 'wyvern', 'mirror-plates', '#a6beca', '#dcf9fc', 229, 'Two mirrored stabilizer fins double as wings in the cooling shafts.']
  ],
  chromatic: [
    ['Chromatic Dragon', 'dragon', 'prism-horns', '#55799e', '#f2bafe', 184, 'Its horn facets split light the moment it leaves a shaded ledge.'],
    ['Rainbow Crystal Griffin', 'griffin', 'crystal-pinions', '#8c76a8', '#aefcea', 217, 'Each outer pinion grows with a slightly different crystal lattice.'],
    ['Iridescent Phoenix', 'phoenix', 'opal-feathers', '#a76088', '#ffe8b2', 240, 'Opalescent feathers appear pink from below and turquoise from above.'],
    ['Spectrum Hydra', 'hydra', 'glass-frills', '#637797', '#b4ffbf', 267, 'Its three crests reveal different shades of the same beam of sunlight.'],
    ['Chromatic Nine-Tailed Fox', 'fox', 'nine-tails', '#8878b0', '#f9d8ac', 245, 'Nine soft prism tails fan independently to catch scattered color.'],
    ['Prism Leviathan', 'leviathan', 'prism-fins', '#437c9c', '#a8fbee', 252, 'Wide glassy fins turn the sunlight into stripes across its back.'],
    ['Rainbow Celestial Stag', 'stag', 'prism-antlers', '#706e9a', '#f5caec', 206, 'It polishes its branching antlers against rocks after the rain.'],
    ['Chromatic Manticore', 'lion', 'scorpion-tail', '#916675', '#f6bcac', 230, 'A segmented tail fans outward to guide the manticore in flight.'],
    ['Spectrum Butterfly', 'butterfly', 'wing-eyes', '#7068b2', '#ffdbfe', 192, 'The iridescent eyespots disappear as its wings close together.'],
    ['Prismatic Colossus', 'guardian', 'prism-core', '#567388', '#d1ffdc', 280, 'Stacked crystal shoulders shelter the prism at the center of its chest.']
  ],
  galaxy: [
    ['Galaxy Dragon', 'dragon', 'orbit-crown', '#555786', '#c6dcff', 234, 'Moons circle its tall crest, fitting between the curves of its horns.'],
    ['Nebula Wolf', 'wolf', 'nebula-mane', '#674984', '#debbff', 210, 'Swirls in its mane stretch into thin ribbons when it runs.'],
    ['Cosmic Phoenix', 'phoenix', 'star-tail', '#674f9a', '#f3bdff', 257, 'A starlit tail opens into a fan as it rises through the dust.'],
    ['Black Hole Serpent', 'serpent', 'eclipse-frill', '#35385c', '#c888f3', 248, 'A dark, circular hood silhouettes the small stars behind it.'],
    ['Supernova Griffin', 'griffin', 'solar-plumes', '#ae637c', '#ffe3af', 250, 'Its short crown gives way to dramatically long, sun-tipped feathers.'],
    ['Stardust Fox', 'fox', 'comet-tail', '#7479a6', '#e0f4fd', 203, 'The long tail leaves tiny specks of light on the ground behind it.'],
    ['Galactic Leviathan', 'leviathan', 'orbital-fins', '#354976', '#99eeff', 279, 'Ringlike dorsal fins hold its body steady in the weightless shallows.'],
    ['Lunar Hydra', 'hydra', 'crescent-crests', '#52638f', '#dfefff', 284, 'One of three tall crests lights at a time as the heads take turns watching.'],
    ['Celestial Tiger', 'tiger', 'star-stripes', '#6d6596', '#ffe7d1', 223, 'Dim stripe patterns light one after the other as evening approaches.'],
    ['Constellation Stag', 'stag', 'constellation-antlers', '#584c79', '#dddcfa', 243, 'Connected lights in its antlers are used to navigate by its followers.'],
    ['Galaxy Manticore', 'lion', 'scorpion-tail', '#48476f', '#d29df1', 261, 'A tuft of comet dust forms at the tip of its hooked tail.'],
    ['Colossal Universe Guardian', 'guardian', 'planet-core', '#4c588e', '#acfeee', 306, 'Its arched shoulders carry a pair of slowly orbiting satellites.']
  ]
};

const additional = {
  elemental: [
    ['Caldera Salamander', 'dragon', 'vent-frill', '#a24d40', '#ffbf83', 156, 'Cooling vents run along a low, heat-resistant crest.'],
    ['Rainsong Ray', 'leviathan', 'tidal-fins', '#497c98', '#9aefe7', 151, 'Broad fins collect cool fog at the margin of the estuary.'],
    ['Rimebell Hare', 'hare', 'frost-antlers', '#7292ae', '#eff7ff', 148, 'Small crystals ring like bells when its ears stand upright.'],
    ['Groveweaver Stag', 'stag', 'bloom-antlers', '#508151', '#dcf095', 168, 'Wildflower seedlings take root along the hollows of its new antlers.'],
    ['Crownflash Griffin', 'griffin', 'lightning-tips', '#63588a', '#fdf49e', 182, 'Long whiskers bend toward an approaching thunderstorm.'],
    ['Quartzwake Turtle', 'turtle', 'gem-shell', '#6b8c8d', '#e4f0c5', 171, 'Quartz plates on its shell collect a thin sheen of dew.']
  ],
  ancient: [
    ['Mossback Behemoth', 'guardian', 'moss-shoulders', '#646d54', '#c7dd91', 218, 'Deep wears on its stone back have filled with grass and moss.'],
    ['Fossil Crest Wyvern', 'wyvern', 'bone-crown', '#8d775c', '#f0d8ae', 208, 'Its ridged crown resembles the impression left in the cliff beside its nest.']
  ],
  spectral: [
    ['Lantern Wisp', 'butterfly', 'lantern-tail', '#75a8a3', '#edffd8', 129, 'It folds its wings into a small lantern shape before floating to sleep.'],
    ['Moonpool Swimmer', 'leviathan', 'veil-fins', '#6587a3', '#b8faff', 145, 'Tracery on its translucent fins stays visible even through thick mist.']
  ],
  celestial: [
    ['Dawnchime Crane', 'bird', 'crest-plume', '#c07466', '#ffe7b9', 178, 'Its curved crest lowers when it bows at sunrise.'],
    ['Highwind Hart', 'stag', 'halo-antlers', '#827d99', '#fff3bb', 195, 'A narrow halo rests neatly between the tips of its unbranched antlers.']
  ],
  void: [
    ['Nightglass Mink', 'lynx', 'glass-spine', '#4a405e', '#ba9feb', 207, 'Dark glass flattens against its spine as it slips through the caves.'],
    ['Gravestone Coil', 'serpent', 'void-rings', '#454a65', '#d5a5fa', 219, 'Light violet bands interrupt its slate fins at each hinge.']
  ],
  dream: [
    ['Pillowmist Doe', 'stag', 'cloud-antlers', '#a2769b', '#fce1f7', 125, 'Soft cloud tufts collect around its brow before a storm.'],
    ['Lullaby Moth', 'butterfly', 'moon-eyes', '#a47ea5', '#ffdbe2', 131, 'A pair of moon-shaped patches shows when it opens its wings at night.']
  ],
  infinity: [
    ['Meridian Dragon', 'dragon', 'compass-rings', '#56818b', '#b9fff4', 320, 'Geometric arcs open over its shoulders to orient it across dimensions.'],
    ['Aeon Atlas Guardian', 'guardian', 'atlas-horns', '#647898', '#daffdb', 348, 'Etched maps on its shoulders mark the routes it has survived.']
  ]
};

const premium = [
  ['Astral Moon Dragon', 'galaxy', 'dragon', 'crescent-horns', '#555181', '#cdeeff', 186, 'A pair of curved horns catches lunar light above its indigo sails.'],
  ['Celestial Nine-Tailed Fox', 'celestial', 'fox', 'nine-tails', '#c49b72', '#fff1b3', 180, 'Its nine tails spread one after another behind a bright mask.'],
  ['Prismatic Kirin', 'chromatic', 'kirin', 'prism-mane', '#7873a6', '#e8fcc1', 191, 'Ribbonlike glass scales frame a long face and split hooves.'],
  ['Thunderstorm Griffin', 'elemental', 'griffin', 'lightning-tips', '#4f668c', '#ffed9d', 197, 'Its forked crown feathers bend just before lightning arrives.'],
  ['Ancient Emerald Hydra', 'ancient', 'hydra', 'bloom-frills', '#456f5a', '#b0ef97', 224, 'Moss between its three head crests collects rainwater.'],
  ['Crystalwing Phoenix', 'chromatic', 'phoenix', 'crystal-pinions', '#876a98', '#c1f8ff', 202, 'Layered crystal feathers throw long shadows over its nesting ledge.'],
  ['Aurora Frost Wolf', 'elemental', 'wolf', 'frost-mane', '#667fa1', '#befbf4', 176, 'A cold light travels from the shoulders to its long winter whiskers.'],
  ['Nebula Leviathan', 'galaxy', 'leviathan', 'nebula-fins', '#49468a', '#c3aae9', 240, 'Violet vents open across its long flanks as it rises from stardust.'],
  ['Titanium Sky Guardian', 'mechanical', 'guardian', 'shield-arms', '#697f98', '#81e9eb', 248, 'Its angular forearms lock together to shield its sky-blue core.'],
  ['Obsidian Shadow Serpent', 'void', 'serpent', 'combed-frill', '#3d344d', '#c79cf3', 232, 'A dark comb frill folds flat to slip through cracks between crystals.'],
  ['Golden Sun Manticore', 'celestial', 'lion', 'scorpion-tail', '#b3854a', '#fff3a5', 210, 'Its curled tail balances a broad mane and heavy golden wings.'],
  ['Lunar Spirit Lynx', 'spectral', 'lynx', 'veil-mane', '#7881ab', '#def5ff', 184, 'It walks so quietly that only its long ear tufts betray each step.'],
  ['Sapphire Ocean Dragon', 'elemental', 'dragon', 'tidal-fins', '#356697', '#a6edfa', 185, 'Webbed sails draw water backward when it launches from a reef.'],
  ['Eternal Forest Guardian', 'ancient', 'guardian', 'root-arms', '#5c7354', '#d7e7a4', 223, 'Roots fold around its knuckles as it steadies each slow step.'],
  ['Cosmic Star Falcon', 'galaxy', 'bird', 'comet-tail', '#66518a', '#ffc9ef', 208, 'Its narrow wings pull back into a hook during a dive.'],
  ['Diamond Frost Wyvern', 'chromatic', 'wyvern', 'frost-antlers', '#6696b1', '#e0fafd', 215, 'Frost traces the edges of its diamond shoulder and wing plates.'],
  ['Mechanical Storm Dragon', 'mechanical', 'dragon', 'lightning-tips', '#57627c', '#baecfc', 238, 'A lightning rod on each wing charges the battery beneath its ribs.'],
  ['Iridescent Butterfly Spirit', 'spectral', 'butterfly', 'veil-fins', '#928bb9', '#f4dafa', 168, 'Its translucent wings fold almost completely out of sight at rest.'],
  ['Ancient Crystal Stag', 'ancient', 'stag', 'prism-antlers', '#637969', '#d5f1b6', 187, 'Many old crystal branches grow around a fresh pair of ivory points.'],
  ['Solar Flame Lion', 'elemental', 'lion', 'solar-plumes', '#a75a43', '#ffd480', 194, 'The gold along its mane grows brighter in patches during a charge.'],
  ['Celestial Cloud Serpent', 'celestial', 'serpent', 'cloud-frill', '#7896b1', '#fcf0c0', 207, 'A row of winglets ripples backward as it catches drifting cloud.'],
  ['Midnight Moon Panther', 'void', 'lynx', 'moon-eyes', '#3d3952', '#aab4f3', 198, 'Pale markings surround eyes adapted to its nearly lightless habitat.'],
  ['Emerald Blossom Dragon', 'elemental', 'dragon', 'petal-sails', '#5b8c58', '#ffd0cf', 199, 'Thick petals on its sails provide shade for seeds held along its neck.'],
  ['Infinite Star Guardian', 'infinity', 'guardian', 'atlas-horns', '#465e89', '#defbf3', 332, 'Glowing arcs curve around an open chest without touching its core.'],
  ['Prismatic Sea Turtle', 'chromatic', 'turtle', 'gem-shell', '#457f80', '#ead2fc', 181, 'Curved prisms on its shell break wave reflections into color.'],
  ['Astral Dream Fox', 'dream', 'fox', 'moon-eyes', '#a079a4', '#fbe4ff', 176, 'Soft violet markings flutter around its eyes when it dreams.'],
  ['Thunder Crystal Tiger', 'elemental', 'tiger', 'circuit-stripes', '#6c5895', '#f4eca8', 220, 'A brittle line of crystal stripes rattles along its flank as it crouches.'],
  ['Chronos Clockwork Dragon', 'mechanical', 'dragon', 'clock-turret', '#a87956', '#d6f6ef', 250, 'Clock faces on its wings stop when its springs are fully at rest.'],
  ['Colossal Galaxy Guardian', 'galaxy', 'guardian', 'planet-core', '#415077', '#a9eafb', 314, 'A wide ring frames its core and protects it from stray meteoroids.'],
  ['Eternal Horizon Dragon', 'infinity', 'dragon', 'compass-rings', '#506a89', '#fbe587', 351, 'Its long, flat wing tips catch the last band of light at the horizon.']
];

// Annual festivals return on this calendar. Reward ownership is independent of the active month.
const months = [
  { label: 'Frozen Festival', theme: 'Frozen Crystal Kingdom', color: '#9dd7f2',
    description: 'Blue ice and softly ringing crystals line the steps to the old winter court.',
    roster: [
      ['Snowflake Dragon', 'dragon', '#82adbd', '#eafaed', 'snowflake-crest', 'Branching snowflake crests open between its frosted shoulder blades.'],
      ['Frostbite Fox', 'fox', '#708ea8', '#ddebfc', 'frost-mane', 'Fine ice forms in its long whiskers before it stirs from sleep.'],
      ['Snowman Guardian', 'guardian', '#b3d1d3', '#f58979', 'snowman', 'Three packed-snow forms keep balance beneath its knitted scarf.'],
      ['Aurora Penguin', 'penguin', '#4e708c', '#bcffd4', 'aurora-flippers', 'A green wash fades up its flippers as it dives.'],
      ['Giant Ice Phoenix', 'phoenix', '#719fbf', '#ddfaff', 'crystal-pinions', 'Long frosted pinions open silently over the valley.'],
      ['Titanium Glacier Dragon', 'dragon', '#7d94aa', '#9ae7eb', 'mirror-plates', 'Cooling fins and polished scales run the length of its icy chest.']
    ] },
  { label: 'Friendship Festival', theme: 'Rose Garden', color: '#efadbc',
    description: 'Rose-lined footpaths connect fountains and meeting places under the afternoon sun.',
    roster: [
      ['Friendship Dragon', 'dragon', '#ba7e99', '#ffdec0', 'heart-sails', 'Pairs of heart-shaped sail markings line up when its wings meet.'],
      ['Rose Fox', 'fox', '#ab657c', '#fabb9e', 'petal-tail', 'A rose-pink tail spreads into pointed petals at each turn.'],
      ['Blossom Griffin', 'griffin', '#b2788f', '#ffddce', 'petal-sails', 'Soft blossom-colored feathers frame a hooked beak and curious eyes.'],
      ['Crystal Dove', 'dove', '#aabcc8', '#fff4e3', 'crystal-pinions', 'Clear wingtips chime quietly when it settles beside a fountain.'],
      ['Giant Rose Guardian', 'guardian', '#856569', '#ffd6da', 'root-arms', 'Rose vines wrap around broad stone wrists.'],
      ['Chromatic Blossom Phoenix', 'phoenix', '#ad799e', '#f5c2ed', 'opal-feathers', 'Pink and gold layers shift across its petals as it rises.', 'chromatic']
    ] },
  { label: 'Emerald Festival', theme: 'Emerald Forest', color: '#a7df96',
    description: 'Bright clover and emerald moss cover the bends of a clouded forest path.',
    roster: [
      ['Clover Dragon', 'dragon', '#678a60', '#e3e9a5', 'clover-frill', 'A clover-shaped frill shelters the back of its neck.'],
      ['Emerald Rabbit', 'hare', '#688f75', '#baefbc', 'leaf-ears', 'Soft leaf-shaped ears fold together as it hops through the ferns.'],
      ['Rainbow Griffin', 'griffin', '#a890a1', '#ffe0a9', 'prism-horns', 'Bands of color along its beak match the fan of its raised wings.', 'chromatic'],
      ['Lucky Forest Spirit', 'butterfly', '#769b68', '#fff0a7', 'lantern-tail', 'A lantern tail helps travelers find the clearing after a rain.', 'spectral'],
      ['Giant Emerald Hydra', 'hydra', '#446d61', '#a1e5af', 'bloom-frills', 'Three fernlike frills open above its shoulders at sunrise.'],
      ['Titanium Clover Guardian', 'guardian', '#758c77', '#c4f7a7', 'clover-core', 'Four clover-shaped plates protect the springtime glow at its center.']
    ] },
  { label: 'Spring Festival', theme: 'Cherry Blossom Sanctuary', color: '#ecaacb',
    description: 'Windblown petals cross shallow streams beneath the sanctuary bridges.',
    roster: [
      ['Blossom Bunny', 'hare', '#b485a2', '#ffdfed', 'leaf-ears', 'Petal-shaped inner ears open to catch the warmth.'],
      ['Raincloud Dragon', 'dragon', '#6f84ab', '#cce8ff', 'cloud-frill', 'Dew gathers beneath a broad cloudy neck frill.'],
      ['Flower Phoenix', 'phoenix', '#ae7182', '#fff2a0', 'petal-sails', 'Long floral feathers close like buds while it perches.'],
      ['Butterfly Guardian', 'butterfly', '#856eb0', '#e7cff4', 'wing-eyes', 'Its tall eyespotted wings fold around it as it guards small seedlings.'],
      ['Giant Sakura Fox', 'fox', '#9a778f', '#ffcade', 'petal-tail', 'A wide sakura-pink tail brushes fallen petals off the bridge.'],
      ['Chromatic Spring Dragon', 'dragon', '#8c82ac', '#fbf0cd', 'prism-horns', 'Its soft wing sheen moves from blue to pink when it turns.', 'chromatic']
    ] },
  { label: 'Garden Kingdom', theme: 'Flower Kingdom', color: '#d6cf8d',
    description: 'Hedges and flowers form narrow paths into a garden full of small pollinators.',
    roster: [
      ['Honeybee Dragon', 'dragon', '#9e753f', '#fbe687', 'wing-eyes', 'Three thin wing panels buzz as it looks for nectar.'],
      ['Mushroom Fox', 'fox', '#986867', '#efc6ab', 'mushroom-tufts', 'Rounded fur lobes on its chest resemble the mushrooms below the hedge.'],
      ['Rose Griffin', 'griffin', '#98727b', '#f9c3a9', 'thorn-crown', 'A gently barbed feather crest grows around the brow.'],
      ['Emerald Butterfly', 'butterfly', '#617e61', '#c4ec94', 'wing-eyes', 'Dark green eyespots hide its body when it settles on a leaf.'],
      ['Giant Garden Guardian', 'guardian', '#718557', '#e8c8a1', 'moss-shoulders', 'New flowers root into the moss on its arms.'],
      ['Titanium Nature Dragon', 'dragon', '#7b9b87', '#e0e8ac', 'petal-sails', 'Thin panels bend like leaves along the edge of each wing.']
    ] },
  { label: 'Tropical Adventure', theme: 'Tropical Islands', color: '#e6c891',
    description: 'Warm lagoons sit just beyond the palm grove and the rocky landing.',
    roster: [
      ['Coconut Dragon', 'dragon', '#92734e', '#ebdbae', 'palm-sails', 'A pair of folded palm-shaped sails shades its heavy head.'],
      ['Tropical Parrot', 'parrot', '#b77462', '#d8ea91', 'crest-plume', 'A long wedge-shaped crest curls behind its head.'],
      ['Pineapple Fox', 'fox', '#a9864f', '#e7de71', 'pinecone-tail', 'Layered tail tufts overlap like the scales of a pineapple.'],
      ['Coral Turtle', 'turtle', '#638d81', '#f4afa2', 'coral-shell', 'Branching shell plates shelter tiny reef creatures.'],
      ['Giant Island Leviathan', 'leviathan', '#4c7d86', '#dbeb88', 'tidal-fins', 'Wide paddle fins carry it quietly through the lagoon.'],
      ['Chromatic Tropical Phoenix', 'phoenix', '#a06d90', '#f7ad89', 'opal-feathers', 'Its longer flight feathers take on a pearly sheen in warm rain.', 'chromatic']
    ] },
  { label: 'Ocean Festival', theme: 'Underwater Paradise', color: '#7ce4dc',
    description: 'A reef shelf surrounds clear lagoons and mineral-rich pools.',
    roster: [
      ['Ocean Dragon', 'dragon', '#538d9a', '#a6f4ef', 'tidal-fins', 'Ripple-shaped fins lie low along its back in deep water.'],
      ['Summer Dolphin', 'dolphin', '#739dbd', '#cef4ef', 'tidal-fins', 'A curved dorsal fin drifts back as it swims into a gentle current.'],
      ['Starfish Guardian', 'guardian', '#b36c67', '#f7cc9d', 'star-core', 'A five-pointed plate shines through the reef buildup on its chest.'],
      ['Sapphire Shark', 'shark', '#4f739b', '#b8ddf7', 'sapphire-dorsal', 'Its blue dorsal catches the light first when it rises from deeper water.'],
      ['Giant Coral Serpent', 'serpent', '#9d697b', '#ffd19b', 'coral-frill', 'Curled coral plates spread around its neck in the shallows.'],
      ['Titanium Ocean Guardian', 'guardian', '#668590', '#94f5f0', 'shield-arms', 'Broad paddle arms steady its frame on the moving seabed.']
    ] },
  { label: 'Solar Festival', theme: 'Solar Desert Kingdom', color: '#f9c47a',
    description: 'The festival follows paths between shaded sandstone walls and sunlit dunes.',
    roster: [
      ['Sunfire Dragon', 'dragon', '#a76148', '#ffdc85', 'solar-plumes', 'Bright sail fringes open just after it leaves the shade.'],
      ['Golden Lion', 'lion', '#ac7852', '#ffe6a5', 'sun-mane', 'A wide pale mane brightens around the temples.'],
      ['Solar Phoenix', 'phoenix', '#ad5c4e', '#ffe18f', 'solar-plumes', 'Reddish tail plumes unfold around a warm yellow center.'],
      ['Desert Fox', 'fox', '#ae855f', '#fbe2a7', 'blade-ears', 'Long upward-facing ears help it find movement underneath the sand.'],
      ['Giant Sun Guardian', 'guardian', '#a67c55', '#ffe39a', 'star-core', 'Sand favors the shelter of its heavy sun-shaped plate.'],
      ['Galaxy Solar Dragon', 'dragon', '#8b637f', '#f9de95', 'orbit-crown', 'Small golden lights follow the arc of its crescent wings.', 'galaxy']
    ] },
  { label: 'Autumn Adventure', theme: 'Maple Forest', color: '#f2b376',
    description: 'Maple leaves cover long paths into the hills and float along the colder streams.',
    roster: [
      ['Maple Fox', 'fox', '#9e674d', '#ffc27d', 'petal-tail', 'Its flat tail spreads into five maple-shaped fur points.'],
      ['Autumn Dragon', 'dragon', '#a36950', '#f2b87b', 'petal-sails', 'Wide leaves at the sail tips color early each autumn.'],
      ['Acorn Guardian', 'guardian', '#8b6f53', '#eaca96', 'acorn-cap', 'A ridged cap protects its shoulders when it squeezes between tree roots.'],
      ['Harvest Griffin', 'griffin', '#936b50', '#ffdc8d', 'solar-plumes', 'It uses a wide fan of amber pinions to turn sharply between maples.'],
      ['Giant Forest Spirit', 'stag', '#7d795d', '#e7ca78', 'bloom-antlers', 'Falling leaves gather in its wide antlers without slowing it down.', 'spectral'],
      ['Titanium Maple Dragon', 'dragon', '#9c776b', '#efb278', 'mirror-plates', 'Red maple shapes gleam across its reflective plate armor.']
    ] },
  { label: 'Halloween Festival', theme: 'Pumpkin Village', color: '#f4a466',
    description: 'Lantern light falls across the paths of a quiet pumpkin-growing village.',
    roster: [
      ['Pumpkin Dragon', 'dragon', '#b56d48', '#f6c76d', 'pumpkin', 'A carved-looking pumpkin ridge marks its rounded sides.'],
      ['Ghost Fox', 'fox', '#928fa5', '#fcefeb', 'veil-mane', 'A thin light-colored collar follows the curves of its nearly transparent body.', 'spectral'],
      ['Candy Corn Griffin', 'griffin', '#b5864d', '#fff7ce', 'candy-corn', 'Its wing layers are yellow near the body and white at the tips.'],
      ['Skeleton Wyvern', 'wyvern', '#7c777e', '#e4daca', 'bone-crown', 'Pale narrow ridges trace the shape of its wing bones.'],
      ['Giant Pumpkin Hydra', 'hydra', '#a97444', '#ffd084', 'pumpkin', 'Three lanternlike heads watch from the edge of the pumpkin patch.'],
      ['Titanium Phantom Dragon', 'dragon', '#6a607f', '#d9b9ea', 'veil-fins', 'Long shoulder plates appear to disappear when it turns in low light.']
    ] },
  { label: 'Harvest Festival', theme: 'Autumn Harvest Kingdom', color: '#e2ab72',
    description: 'The old harvest roads pass terraced fields, storage barns, and full granaries.',
    roster: [
      ['Harvest Turkey', 'bird', '#936858', '#f1b185', 'fan-tail', 'Low sunlight catches the copper edges of its broad tail fan.'],
      ['Cinnamon Fox', 'fox', '#9d624e', '#fcc98e', 'comet-tail', 'The tips of its reddish tail curl inward when it lies in the shade.'],
      ['Golden Acorn Dragon', 'dragon', '#9e7645', '#f4dd8f', 'acorn-cap', 'Rough bronze scales overlap in the pattern of an acorn cap.'],
      ['Autumn Owl', 'bird', '#806453', '#ebc0a2', 'moon-eyes', 'Its light eye markings resemble two pale maple seeds.'],
      ['Giant Harvest Guardian', 'guardian', '#8f7456', '#edc882', 'root-arms', 'It stacks fallen branches into tall bundles beside the fields.'],
      ['Chromatic Maple Phoenix', 'phoenix', '#a87691', '#ffe2a8', 'opal-feathers', 'Layers of red pinions flicker with pink light in the sun.', 'chromatic']
    ] },
  { label: 'Winter Wonderland', theme: 'Winter Wonderland', color: '#c3daee', biomeId: 'winter-wonderland',
    description: 'Gingerbread Village prepares its celebration while the Winter Crystal goes dark.',
    roster: [
      ['Gingerbread Dragon', 'dragon', '#a87855', '#ffe5ba', 'gingerbread', 'Crimped icing traces the edges of its brown, cookie-like wing sails.'],
      ['Gingerbread Fox', 'fox', '#b77c54', '#f8e4c1', 'gingerbread', 'Icing outlines its swept tail and circles its toes.'],
      ['Candy Cane Serpent', 'serpent', '#c56771', '#fce8e0', 'candy-cane', 'Glossy red stripes follow the curves of its long white coils.'],
      ['Snowflake Griffin', 'griffin', '#7b9cc3', '#eaf6fd', 'snowflake-crest', 'Its symmetrical crown looks freshly cut from a thin sheet of frost.'],
      ['Christmas Tree Guardian', 'guardian', '#5b7f6b', '#ffe0a7', 'evergreen', 'Layered boughs around its shoulders hold little glowing ornaments.'],
      ['Frost Reindeer', 'stag', '#a28373', '#f2e6c1', 'frost-antlers', 'Ice-dusted antlers curve above a pale muscular neck.'],
      ['Peppermint Phoenix', 'phoenix', '#ad617e', '#ffe6e7', 'peppermint', 'Red swirls follow the long axis of each pale feather.'],
      ['Hot Chocolate Bear', 'bear', '#936759', '#f0debe', 'cocoa', 'Its rounded cream ruff resembles a swirl of foam.'],
      ['Nutcracker Mecha Dragon', 'dragon', '#895762', '#e1cf91', 'nutcracker', 'Tidy rows of small brass buttons circle its red-painted chest.', 'mechanical'],
      ['Giant Gingerbread Hydra', 'hydra', '#a77455', '#ffe8bd', 'gingerbread', 'Three iced crests turn independently above long biscuit-colored necks.'],
      ['Colossal Snowman Guardian', 'guardian', '#a1bdce', '#f2a5a6', 'snowman', 'A thick scarf wraps around its towering layered shoulders.'],
      ['Titanium Winter Dragon', 'dragon', '#738fa9', '#e0f3fe', 'mirror-plates', 'Glassy blue panels fold around its tail to keep snow from lodging between them.'],
      ['Galaxy Christmas Phoenix', 'phoenix', '#77608e', '#f6d7ae', 'star-tail', 'Small points of light hang along its tail like winter lanterns.', 'galaxy'],
      ['Chromatic Candy Cane Dragon', 'dragon', '#b47d9e', '#f8e0dd', 'candy-cane', 'Rose stripes appear almost translucent at the edges of its curling horns.', 'chromatic']
    ] }
];

const familyHabitat = {
  mechanical: 'cybernetic-empire',
  chromatic: 'chromatic-paradise',
  galaxy: 'galaxy-universe',
  elemental: 'elemental-kingdom',
  ancient: 'ancient-titan-sanctuary',
  spectral: 'elemental-kingdom',
  celestial: 'golden-empire',
  void: 'ancient-titan-sanctuary',
  dream: 'chromatic-paradise',
  infinity: 'titanium-universe'
};

const alternateHabitat = {
  'Chrome Mecha Wyvern': 'chrome-kingdom',
  'Quantum Robot Fox': 'chrome-kingdom',
  'Plasma Serpent': 'chrome-kingdom',
  'Chronos Clockwork Dragon': 'chrome-kingdom',
  'Thunder Crystal Tiger': 'chrome-kingdom',
  'Solar Flame Lion': 'golden-empire',
  'Golden Sun Manticore': 'golden-empire',
  'Crystalwing Phoenix': 'diamond-sanctuary',
  'Diamond Frost Wyvern': 'diamond-sanctuary',
  'Prismatic Sea Turtle': 'diamond-sanctuary',
  'Rainbow Crystal Griffin': 'diamond-sanctuary',
  'Prismatic Colossus': 'diamond-sanctuary',
  'Titanium Sky Guardian': 'titanium-universe',
  'Titanium Mecha Griffin': 'titanium-universe',
  'Colossal Galaxy Guardian': 'titanium-universe'
};

const eggDetails = {
  'cybernetic-empire': ['Clockwork Egg', 660, 'A ticking chassis fitted with polished joints and little blue windows.'],
  'chromatic-paradise': ['Spectrum Egg', 780, 'Its opal shell shows different colors as you turn it.'],
  'galaxy-universe': ['Starwell Egg', 1175, 'Tiny lights drift across the purple glass of the shell.'],
  'elemental-kingdom': ['Confluence Egg', 620, 'Thin layers of stone and bark around a flowing inner shell.'],
  'ancient-titan-sanctuary': ['Elder Spine Egg', 955, 'Fossil ridges and winding roots keep the shell in one piece.'],
  'chrome-kingdom': ['Quicksilver Egg', 810, 'A brilliant shell with cool silver running through its seams.'],
  'golden-empire': ['Aureate Egg', 940, 'Its gold seams follow the paths water takes over the stone terraces.'],
  'diamond-sanctuary': ['Brilliant Choir Egg', 1450, 'Soft light spills between the edges of the diamond shell.'],
  'titanium-universe': ['Titan Core Egg', 1760, 'Two narrow light bands orbit a well-insulated titanium shell.']
};

const anatomy = {
  dragon: ['striker', 1.17, 7.7], wyvern: ['scout', 1.32, 8.25], griffin: ['balanced', 1.23, 8.1],
  phoenix: ['scout', 1.35, 8.35], hydra: ['striker', 1.08, 6.1], fox: ['scout', 1.4, 7.8],
  wolf: ['balanced', 1.29, 7.85], tiger: ['striker', 1.22, 7.6], lion: ['striker', 1.16, 7.4],
  lynx: ['scout', 1.32, 8.1], kirin: ['balanced', 1.16, 7.4], stag: ['balanced', 1.15, 7.25],
  guardian: ['striker', .84, 5.55], leviathan: ['striker', .96, 6.25], serpent: ['balanced', 1.18, 7.3],
  butterfly: ['scout', 1.4, 8.05], hare: ['scout', 1.44, 8.3], penguin: ['balanced', 1.12, 6.75],
  dove: ['scout', 1.35, 8.25], parrot: ['scout', 1.3, 8.4], turtle: ['striker', .83, 6], bear: ['striker', .93, 6.1],
  dolphin: ['scout', 1.41, 8.15], shark: ['balanced', 1.25, 7.85], bird: ['scout', 1.33, 8.2]
};

function species(name, shape, family, color, accent, power, anatomyDetail, description) {
  const [combatRole, attackRate, movementSpeed] = anatomy[shape];
  return {
    id: name.toLowerCase().replaceAll(' ', '-'), name, shape, family, color, accent, power,
    anatomyDetail, description, combatRole, attackRate, movementSpeed
  };
}

function permanentSpecies(entries, family) {
  return entries.map(([name, shape, detail, color, accent, power, description]) =>
    species(name, shape, family, color, accent, power, detail, description));
}

const permanentRoster = [
  ...Object.entries(primary).flatMap(([family, entries]) => permanentSpecies(entries, family)),
  ...Object.entries(additional).flatMap(([family, entries]) => permanentSpecies(entries, family)),
  ...premium.flatMap(([name, family, ...details]) => permanentSpecies([[name, ...details]], family))
];

const rarityBands = ['uncommon', 'rare', 'epic', 'legendary', 'mythic', 'exalted', 'celestial'];
const rarityWeights = [1600, 1300, 950, 670, 470, 300, 190];

const clutches = PERMANENT_BIOMES.filter(habitat => Object.hasOwn(eggDetails, habitat.id)).map(habitat => {
  const roster = permanentRoster
    .filter(pet => (alternateHabitat[pet.name] || familyHabitat[pet.family]) === habitat.id)
    .sort((left, right) => left.power - right.power);
  const [name, cost, description] = eggDetails[habitat.id];
  // There are three existing generations. Later travel gates can still require additional rebirths.
  const generation = Math.min(3, habitat.rebirths + 1);
  const pets = freezeRecords(roster.map((pet, index) => ({
    ...pet, rarity: rarityBands[Math.floor(index * rarityBands.length / roster.length)],
    biomeId: habitat.id, habitatId: habitat.id, eggId: habitat.eggId, generation, special: true
  })));
  const weights = pets.map(pet => rarityWeights[rarityBands.indexOf(pet.rarity)]);
  const sum = weights.reduce((total, entry) => total + entry, 0);
  let priorCumulative = 0;
  let rawCumulative = 0;
  const pool = freezeRecords(pets.map(({ id: speciesId }, index) => {
    rawCumulative += weights[index];
    const cumulative = Math.round(10000 * rawCumulative / sum);
    const weight = cumulative - priorCumulative;
    priorCumulative = cumulative;
    return { speciesId, weight };
  }));
  return {
    pets,
    egg: Object.freeze({ id: habitat.eggId, name, cost, description, generation, level: habitat.level,
      color: habitat.accent, biomeId: habitat.id, habitatId: habitat.id, pool, special: true })
  };
});

const flagshipClutches = [
  {
    areaId: 'luminous-grove', name: 'Mothlight Spore Egg', cost: 185, color: '#d699a7',
    description: 'Moss-covered shells glow under the fungus canopy. Grove companions prefer sheltered trails.',
    species: [
      ['Capmoss Hare', 'hare', 'elemental', '#9b765f', '#d1ef9d', 41, 'moss-ear-tips',
        'A quiet, reddish hare whose ears collect loose spores along the grove’s wet paths.', 'rare', 2450],
      ['Evening Lanternfly', 'butterfly', 'dream', '#784571', '#f3d3a3', 65, 'lantern-wing-eyes',
        'This twilight flier slowly opens russet wings to reveal four pale lanternlike eyespots.', 'legendary', 700]
    ],
    familiar: [['lanternslug', 3580], ['rosebutton', 2150], ['iriswing', 1120]]
  },
  {
    areaId: 'cloudstep-village', name: 'Waywind Bell Egg', cost: 420, color: '#ffdbab',
    description: 'Wind-carved shells nest among brass chimes in the sky village. These companions are comfortable on the highest trails.',
    species: [
      ['Chimeswift', 'bird', 'celestial', '#627bb4', '#f0d9a3', 99, 'streamer-wing-tail',
        'A silver-bell swift that veers around sails and drops its forked tail through narrow arches.', 'rare', 2680],
      ['Cloudring Griffin', 'griffin', 'celestial', '#b37a62', '#ffd898', 155, 'crest-wing-pinions',
        'Small curling wings protect this sky griffin’s feathery gold mane when it dives through clouds.', 'mythic', 470]
    ],
    familiar: [['flintowl', 3450], ['windquill', 2300], ['canopy-chime', 1100]]
  }
].map(({ areaId, name, cost, color, description, species: entries, familiar }) => {
  const { level, rebirths, eggId: id } = PERMANENT_BIOMES.find(area => area.id === areaId);
  const generation = rebirths + 1;
  const pets = entries.map(([name, shape, family, color, accent, power, detail, description, rarity, weight]) => ({
    ...species(name, shape, family, color, accent, power, detail, description),
    rarity, weight, biomeId: areaId, habitatId: areaId, eggId: id, generation, special: true
  }));
  const pool = freezeRecords([...familiar.map(([speciesId, weight]) => ({ speciesId, weight })),
    ...pets.map(({ id: speciesId, weight }) => ({ speciesId, weight }))]);
  return { pets: freezeRecords(pets.map(({ weight, ...pet }) => pet)),
    egg: Object.freeze({ id, name, cost, color, description, level, generation, biomeId: areaId, habitatId: areaId, pool, special: true }) };
});

export const FLAGSHIP_PETS = Object.freeze(flagshipClutches.flatMap(({ pets }) => pets));
export const SPECIAL_PETS = Object.freeze(clutches.flatMap(({ pets }) => pets));
export const SPECIAL_EGGS = Object.freeze([...clutches, ...flagshipClutches].map(({ egg }) => egg));

const seasonRarities = ['uncommon', 'rare', 'rare', 'epic', 'legendary', 'mythic'];

function seasonSpecies(month, event) {
  return freezeRecords(event.roster.map(([name, shape, color, accent, detail, description, family = 'seasonal'], index) => {
    const giant = /^(Giant|Colossal) /.test(name);
    const titanium = name.startsWith('Titanium ');
    // Event access does not confer combat power. These companions are useful early and can grow via forms.
    const power = Math.min(18, 10 + Math.floor(index * 1.25));
    const rarity = giant || titanium ? 'mythic' : seasonRarities[index % seasonRarities.length];
    return {
      ...species(name, shape, family, color, accent, power, detail, description), rarity,
      // The original Clover Egg already uses clover-dragon for Maythunder Dragon.
      ...(name === 'Clover Dragon' ? { id: 'emerald-clover-dragon' } : {}),
      seasonMonth: month, ...(event.biomeId ? { biomeId: event.biomeId, habitatId: event.biomeId } : {}),
      ...(giant || titanium ? { preferredVariant: giant ? 'giant' : 'titanium' } : {})
    };
  }));
}

const seasonalClutches = months.map(({ roster, ...metadata }, index) => {
  const month = index + 1;
  const pets = seasonSpecies(month, { ...metadata, roster });
  return {
    pets,
    event: Object.freeze({ month, ...metadata, speciesIds: Object.freeze(pets.map(pet => pet.id)) })
  };
});

export const SEASONAL_PETS = Object.freeze(seasonalClutches.flatMap(({ pets }) => pets));
export const SEASONAL_EVENTS = Object.freeze(seasonalClutches.map(({ event }) => event));

export function seasonalEventAt(now = Date.now()) {
  const date = new Date(now);
  if (!Number.isFinite(date.getTime())) return null;
  const year = date.getUTCFullYear();
  const monthIndex = date.getUTCMonth();
  const event = SEASONAL_EVENTS[monthIndex];
  const start = new Date(date);
  start.setUTCDate(1);
  start.setUTCHours(0, 0, 0, 0);
  const end = new Date(start);
  end.setUTCMonth(monthIndex + 1);
  return Object.freeze({ ...event, year, id: year + '-' + String(event.month).padStart(2, '0'),
    startAt: start.getTime(), endAt: end.getTime() });
}
