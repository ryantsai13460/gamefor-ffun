# Petverse Online creature and explorer update

Open **Pets → Inventory** or **Pets → Collection** and choose **Inspect** on an owned or discovered companion. Rotate the live model by dragging or with the arrow keys. Use the zoom buttons or wheel, or choose Front, Side, or Rear. The studio plays the same rigs that appear in the world, and shows the selected form’s actual damage, attack rate, speed, reach, rarity, and generation. The studio’s strike mode previews the motion without spending Gold or changing the save.

This release replaces the geometry and movement of Embercoil, Vermilion Plume, Aurora Skein, Spindrift Fox, Daybreak, and Forgeheart. The updated forms have individually colored Shiny materials and authored surface relief. The Titanium Forgeheart has cool metal plating and an articulated crystal tool. The new Basalt Hydra has three skinned necks and separately timed jaws. Daystar Phoenix has layered feathers, bendable wings, and a sweeping tail.

Both new species come from the **Caldera Relic Egg**. Reach Level 7 and Generation 3, then hatch at the Cinderbloom station with 1,750 earned Gold. The species draw is 65% Daystar Phoenix and 35% Basalt Hydra, with the usual independent form roll. The original Caldera Egg pool and the Cinderbloom expedition collection goals carry forward.

The explorer now wears a modeled jacket, backpack, boots, and facial details. The jointed walk and sprint use the player’s travel speed. Jump and landing have distinct poses, and the explorer’s hands follow the moving generator crank. **Settings → Graphics → Compact Giant and Titanium pets** reduces displayed size on the current device while keeping the same damage, collision spacing, and farming positions.

## Save management

Open **Settings → Save Management** to create or switch between up to five solo adventures. Each slot saves its own tutorial progress and can export a JSON copy. The first slot automatically carries forward an existing solo save. Private-room profiles continue to save on the Petverse server.

Choose **Restart Entire Adventure** in a slot’s card to erase its gameplay progress and start that slot again. The confirmation offers **Export Save** for a JSON backup and requires the exact word `RESTART`. The restarted slot opens the Wayline cinematic and then the Sunstep Research Lab. After you choose a companion, Guided Mode begins at the first step. A refresh during setup resumes the current step. Other slots and device settings carry forward.

Use **Restart Tutorial Only** to return to the first Guided Mode step with your progress intact. **Reset Settings Only** restores settings defaults. **Delete save** removes the slot itself.

Choose **Watch opening** on the welcome screen or under **Settings → General** to see the old Wayline, its crystal fracture, and Professor Pebble in Sunstep. You can skip the opening or step through it manually. Reduced motion starts with still camera views, and the original music is opt-in.

## Model verification

Run `node scripts/audit-petverse-models.mjs` for the complete catalog sweep. Add `--json /tmp/petverse-model-audit.json` to save each result. The audit checks 522 species across nine forms, including geometry, materials, texture data, scale, and four animated poses. Browser screenshots and gameplay tests cover the authored redesigns, inspection on desktop and mobile, movement, and crystal combat. Whole-game performance varies with device and graphics settings.

Deploy the matching Petverse server before using the new egg in private rooms. The rest of the catalog continues to use its existing models. Enterable buildings, further dimensions, and broader control customization are future milestones.
