# Petverse Online world remaster

Petverse still runs inside Gamefor Ffun and shares the same adventure saves with its standalone player. New players can choose an outfit and change their appearance later from **More → Wardrobe**. Existing players can open the same wardrobe without starting over.

## Where to go

| Feature | Entry point | What carries forward |
| --- | --- | --- |
| Luminous Grove and Cloudstep Village | **Map**, then select the destination | Old destinations, discovered species and quest progress |
| Metallic finishes | **More → Metallic Index**. Open a recipe to see the source region, then visit the physical Forge in Chrome Kingdom to apply it. | Existing hatch forms, active pets and species discoveries |
| Giant Crystal Mine | **More → Giant Crystal Mine**. Travel there and approach the controls. Level 12 and two rebirths unlock extraction. | Existing Giants and paid upgrades |
| Appearance | **More → Wardrobe** | Adventure data and other save slots. Appearance is a browser preference shared by local adventures. |

All 23 listed destinations are open for travel. Hatching, farming, surveys, quests, and forging each retain their own progression requirements. Luminous Grove houses Capmoss Hare and Evening Lanternfly. Cloudstep Village houses Chimeswift and Cloudring Griffin. The rest of the old concept destinations were removed from the playable list.

The Metallic Index has 100 finishes spanning Chrome, Gold, Diamond, Obsidian, Titanium, Elemental, Celestial, Cosmic, Divine, and Eternal. Recipes use region-specific materials, Gold, and Crystals. The journal remembers previous species and finish discoveries even after applying a different finish. Each pet wears one active finish. A pet keeps its size, equipment, and identity through a transformation. Chromatic stays a separate hatch form. Existing Metallic hatch odds are available under **Shiny Upgrade Shop**.

The Giant Crystal Mine has six deposits and four pieces of upgradeable equipment. Deposits show the damage from actual strikes and change as they lose health. Each completed extraction advances saved strikes and fragments. After collecting 150 fragments, 1,500,000 Gold, and 2,600 Crystals, players can awaken an eligible Giant at the controls. Each new Giant discovery requires a Titanium discovery of the same species. Aetherwatch has an ordinary companion egg for collecting its six species before working toward the Giant nursery. Existing Giants remain in their owners’ saves.

Starter crystal health increased by 50%. Larger and advanced deposits gained higher health and adjusted rewards. The first three classic meadow eggs retain their prices. Eggs that open from level five generally cost more, while the Caldera Relic Egg retains its price. The expedition Atlas shows local base health and the new Forge lists actual costs, balances, discovery requirements, and deposit odds.

## Source layout

- `brand/`, `index.html`, `opening-cinematic.js`, and `../catalog.js` integrate the original paw mark and in-game artwork.
- `biomes.js`, `dimension-atlas.js`, `special-biomes.js`, and the world scene files define playable destinations, landmarks, station positions, routes, and palettes.
- `metallic-forge.js`, `metallic-roster.js`, `metallic-forge-ui.js`, and the creature renderers implement the recipes, profile appearances, rewards, and 3D previews.
- `giant-mining.js`, `farming.js`, `mine-art.js`, and the server synchronize extraction, the active tool attachments, fragment claims, and economy changes.
- `wardrobe.js`, `wardrobe-data.js`, `explorer-wardrobe.js`, `preferences.js`, and `world.js` provide 12 starter outfits, four earned outfits, live preview, and saved appearance.

## Verification

The 323 unit tests, 23 private-server tests, and 24 gateway tests passed. Chromium exercised all 23 arrivals, new and returning wardrobe flows on desktop and phones, a paid Forge transformation followed by reload, and a real mine extraction followed by an equipment purchase and fragment awakening. A separate smoke check loaded the game and Atlas from the GitHub Pages project path without missing Petverse assets. The 100 finishes and the new region creatures were rendered in WebGL for visual review.

## Deployment and remaining scope

GitHub Pages serves the solo game after the branch is merged and Pages deploys. Deploy the matching `petverse-server` build for the same Forge and Mine actions in private rooms. Keep the existing SQLite data volume during deployment.

Individual anatomy work focused on selected Giants and the new habitats’ pets. The wider catalog gains the new finishes through shared rendering and keeps its existing creature rigs. The remaining 68 concept areas are still unbuilt. Partially damaged mine deposits are session state, and earned discoveries, equipment, milestones, and fragments persist. Wardrobe choices are stored locally in the browser.
