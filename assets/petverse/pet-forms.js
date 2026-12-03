// Variant IDs in saves and room messages identify a form with independent traits.
// Gathering keeps its gentler curve because it also pays out on meadow pickups.
// The metallic families, including hybrids, occupy exactly 1,000 of 2,000,000,000 ticks.
export const VARIANTS = Object.freeze([
  ['normal', 'Normal', 1_873_999_000, 1, 1, '#c5d4cb'],
  ['chrome', 'Chrome', 220, 2.05, 8, '#aee5ec', 'chrome'],
  ['shiny-chrome', 'Shiny Chrome', 25, 2.2, 10, '#f0e4ff', 'chrome', true],
  ['giant-titanium', 'Giant Titanium', 10, 4.2, 80, '#e0b9f1', 'titanium', false, 'giant'],
  ['giant', 'Giant', 970_000, 3.85, 60, '#f2bc88', 'natural', false, 'giant'],
  ['shiny-giant', 'Shiny Giant', 30_000, 3.95, 65, '#fff197', 'natural', true, 'giant'],
  ['shiny', 'Shiny', 124_000_000, 1.4, 2, '#fff197', 'natural', true],
  ['metallic', 'Metallic', 480, 1.7, 4, '#a8b8ca', 'metallic'],
  ['gold', 'Gold', 120, 2, 12, '#ffca59', 'gold'],
  ['diamond', 'Diamond', 65, 2.35, 18, '#81edee', 'diamond'],
  ['obsidian', 'Obsidian', 45, 2.7, 25, '#886cb2', 'obsidian'],
  ['titanium', 'Titanium', 35, 3, 40, '#a6bbc9', 'titanium'],
  ['mythic', 'Mythic', 1_000_000, 3.5, 50, '#f390dc', 'mythic']
].map(([id, name, weight, multiplier, damageMultiplier, color, material = 'natural', shiny = false, size = 'standard']) =>
  Object.freeze({ id, name, weight, multiplier, damageMultiplier, color, material, shiny, size })));

const byId = new Map(VARIANTS.map(form => [form.id, form]));

export const petForm = id => byId.get(id) || VARIANTS[0];
