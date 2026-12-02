# Petverse Online 10.0 · The Fractured Wayline

This Petverse milestone rebuilds Sunstep’s presentation and adds the first story arc to the existing Overworld. All 520 species, regional collections, player saves, and private-room profiles carry forward.

## Start exploring

Play Petverse inside Gamefor Ffun. A new profile can choose **Guided Mode** or **Free Exploration**. The guide moves on when you use the controls or perform the objective. **Skip step** moves past an individual lesson. **Settings → Guide** lets you change modes, restart the guide, and toggle waypoints.

| Action | Control |
| --- | --- |
| Walk | WASD, arrow keys, or the touch movement pad |
| Sprint | Hold R while moving. The key is configurable. |
| Jump | Space or the touch Jump button |
| Orbit and zoom | Drag on the scene and use the mouse wheel |
| Toggle Shift Lock | Left Shift or Shift Lock. Escape releases the cursor. |
| Talk or crank | E near a character or the crank. Tap **Talk** when a character is nearby. |
| Use the nearby object | F or the Interact button |
| Quests | J or Journal → Quests |
| Dimension Atlas | M or Atlas |

## The Fractured Wayline

Professor Pebble is just off the starting path. Approach him and press **E** to talk. The conversation can be read at your own pace. **Skip dialogue** goes straight to any available quests.

Accept **A Signal Under Sunstep**, hatch a companion, let the team break two crystals, and collect 18 Gold. Open **Quests** to claim the reward and follow the route to Mira, the Petal Observatory, the Crank Workshop, and the Rebirth Cave. Captain Fern and Luna offer optional farming and collection quests. There are nine quests in this milestone.

The journal shows the current objectives and rewards. Track a quest to put its next objective on the game HUD. The journal recognizes milestones you earned before accepting a quest. Each quest pays once per save. A matching private server checks NPC proximity, quest eligibility, and rewards for each player.

## Graphics and crystal farming

Sunstep’s grass, trails, foliage, rock, and buildings use authored textures. Its stream has animated foam and reflections, and layered ridges frame the meadow. The Three.js renderer uses adjustable resolution, filtering, shadows, and anti-aliasing. **High** and **Ultra** add optional ambient occlusion and reflections. With **Bloom** enabled, marked highlights on rare crystals, portals, and pet details glow.

Twigpup, Brambleflare, Flintowl, and Embercoil have remodeled anatomy, articulated motion, and distinct animations on actual crystal hits. The inventory renders portraits from the same models used in the world. Existing Giant and Titanium forms keep their scale.

Crystal hits show the real damage and remaining health. Gold from a break forms minted stacks that arc toward the player when drawn in by the magnet. The Gold-per-second readout uses confirmed mining rewards over the recent 20-second window. An assigned crew can keep mining while you travel or operate the crank.

## Verification

The 135 game and arcade unit tests, 16 Petverse server tests, and 24 gateway tests passed. In Chromium, a fresh explorer walked to Pebble, selected a dialogue branch, paid for a hatch, mined two crystals, collected Gold, and claimed the quest once. Reloading restored the choice and completed quest. The guide responded to movement, sprint, jump, mouse orbit, and native Pointer Lock. A separate touch test opened dialogue at 320 pixels while Gather remained available.

Browser pixel tests confirmed selective bloom and contact shadows. The embedded meadow rendered before, during, and after a native fullscreen resize. The extracted preview opened the quest journal at 320 pixels and kept the original IDs, wallet, and hatch from a 9.0 save.

## Rollout and next chapters

Solo play runs in the embedded static game. Use the matching Petverse server for the story commands in private rooms. [Private server setup](../petverse-server/README.md)

The later dimensions, Mechanical and Astral story chapters, Chrome and Colossal variants, and the path toward 1,000 species are future milestones.
