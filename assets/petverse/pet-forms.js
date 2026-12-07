// Variant IDs in saves and room messages identify a form with independent traits.
// Five standard metallic forms share exactly one in 2,000,000 base rolls.
// The larger integer denominator retains exact tier ratios with earned luck ranks.
export const HATCH_TICKETS = 2_000_000_000_000;
export const FORM_SCHEMA = 1;
export const METALLIC_HATCH_TIERS = Object.freeze({ chrome: 70, gold: 20, diamond: 7, obsidian: 2.5, titanium: .5 });
const metallicTickets = HATCH_TICKETS / 2_000_000;
const chromaticTickets = HATCH_TICKETS / 50_000_000;
const shinyTickets = 124_000_000_000;
const mythicTickets = 1_000_000_000;
const metallicWeight = id => METALLIC_HATCH_TIERS[id] * metallicTickets / 100;
const normalWeight = HATCH_TICKETS - shinyTickets - mythicTickets - metallicTickets - chromaticTickets;
export const VARIANTS = Object.freeze([
  ['normal', 'Normal', normalWeight, 1, 1, '#c5d4cb'],
  ['chrome', 'Chrome', metallicWeight('chrome'), 2.05, 8, '#aee5ec', 'chrome'],
  ['shiny-chrome', 'Shiny Chrome', 0, 2.2, 10, '#f0e4ff', 'chrome', true],
  ['giant-titanium', 'Giant Titanium', 0, 4.2, 80, '#b7d9f8', 'titanium', false, 'giant'],
  ['giant', 'Giant', 0, 3.85, 60, '#f2bc88', 'natural', false, 'giant'],
  ['shiny-giant', 'Shiny Giant', 0, 3.95, 65, '#fff197', 'natural', true, 'giant'],
  ['shiny', 'Shiny', shinyTickets, 1.4, 2, '#fff197', 'natural', true],
  ['metallic', 'Metallic', 0, 1.7, 4, '#a8b8ca', 'metallic'],
  ['gold', 'Gold', metallicWeight('gold'), 2, 12, '#ffca59', 'gold'],
  ['diamond', 'Diamond', metallicWeight('diamond'), 2.35, 18, '#81edee', 'diamond'],
  ['obsidian', 'Obsidian', metallicWeight('obsidian'), 2.7, 25, '#886cb2', 'obsidian'],
  ['titanium', 'Titanium', metallicWeight('titanium'), 3, 40, '#b7d9f8', 'titanium'],
  ['mythic', 'Mythic', mythicTickets, 3.5, 50, '#f390dc', 'mythic'],
  ['chromatic', 'Chromatic', chromaticTickets, 3, 40, '#c4b4f8', 'chromatic'],
  ['giant-chromatic', 'Giant Chromatic', 0, 4.2, 80, '#e0b9f1', 'chromatic', false, 'giant']
].map(([id, name, weight, multiplier, damageMultiplier, color, material = 'natural', shiny = false, size = 'standard']) =>
  Object.freeze({ id, name, weight, multiplier, damageMultiplier, color, material, shiny, size })));

const byId = new Map(VARIANTS.map(form => [form.id, form]));
const legacyForms = new Map([['titanium', 'chromatic'], ['giant-titanium', 'giant-chromatic']]);

export const petForm = id => byId.get(id) || VARIANTS[0];
export const migratePetForm = id => legacyForms.get(id) || id;
