// Variant IDs in saves and room messages identify a form with independent traits.
// Gathering keeps its gentler curve because it also pays out on meadow pickups.
export const VARIANTS = Object.freeze([
  ['normal', 'Normal', 9146, 1, 1, '#c5d4cb'],
  ['chrome', 'Chrome', 24, 2.05, 8, '#aee5ec', 'chrome'],
  ['shiny-chrome', 'Shiny Chrome', 4, 2.2, 10, '#f0e4ff', 'chrome', true],
  ['giant-titanium', 'Giant Titanium', 1, 4.2, 80, '#e0b9f1', 'titanium', false, 'giant'],
  ['giant', 'Giant', 5, 3.85, 60, '#f2bc88', 'natural', false, 'giant'],
  ['shiny', 'Shiny', 620, 1.4, 2, '#fff197', 'natural', true],
  ['metallic', 'Metallic', 100, 1.7, 4, '#a8b8ca', 'metallic'],
  ['gold', 'Gold', 45, 2, 12, '#ffca59', 'gold'],
  ['diamond', 'Diamond', 25, 2.35, 18, '#81edee', 'diamond'],
  ['obsidian', 'Obsidian', 15, 2.7, 25, '#886cb2', 'obsidian'],
  ['titanium', 'Titanium', 10, 3, 40, '#a6bbc9', 'titanium'],
  ['mythic', 'Mythic', 5, 3.5, 50, '#f390dc', 'mythic']
].map(([id, name, weight, multiplier, damageMultiplier, color, material = 'natural', shiny = false, size = 'standard']) =>
  Object.freeze({ id, name, weight, multiplier, damageMultiplier, color, material, shiny, size })));

const byId = new Map(VARIANTS.map(form => [form.id, form]));

export const petForm = id => byId.get(id) || VARIANTS[0];
