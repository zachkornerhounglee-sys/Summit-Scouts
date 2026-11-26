# Summit Scouts

Co-op climbing game (Three.js). No build step and no server needed.

## Put it on GitHub Pages (free hosting)
1. On github.com click **New repository**, name it (e.g. `summit-scouts`), set it **Public**, and create it.
2. Click **uploading an existing file**. Drag in **everything from this folder**: `index.html`, `README.md` and the whole **`src`** folder (7 files; keep them inside `src`). Wait for the uploads to finish, then **Commit changes**.
3. Go to **Settings > Pages**. Under *Build and deployment* choose **Deploy from a branch**, branch **main**, folder **/ (root)**, and **Save**.
4. After about a minute your game is live at `https://YOUR-USERNAME.github.io/summit-scouts/`. Share that link; friends can use it for multiplayer.

Notes: `src/models.js` is about 5.5 MB (all the 3D models), well inside GitHub's limits. The first load takes several seconds while the mountain is generated. It needs internet to load three.js from the jsDelivr CDN. Use a desktop browser (Chrome, Edge or Firefox) with hardware acceleration on.

## Play
- Double-click `index.html` (works from a folder), or use the GitHub Pages link above.
- Needs internet to load three.js from the jsDelivr CDN. If something breaks, a red bar at the top shows the error.

## Multiplayer (host acts as the server)
One player hosts; up to 3 friends join over WebRTC. No separate server.
1. Host: Multiplayer > Host a game > Create invite code, send it to a friend (chat/message).
2. Friend: Multiplayer > Join a game > paste the code > Create reply code, send it back.
3. Host: paste the reply > Connect friend. Repeat for each friend (a new invite per friend).
4. Everyone clicks Start climbing. Press Esc to open the menu (e.g. to invite more people).
Best on the same Wi-Fi/LAN. Over the internet it uses Google's public STUN server; strict school or
corporate networks that block peer-to-peer UDP may fail to connect. If the host leaves, the game ends for guests.

## Controls
- Mouse: look. **Hold either mouse button = grab with BOTH hands** (aim at rock within arm's reach; the crosshair turns green when something is grabbable). Release the button to let go.
- **W / A / S / D while hanging**: climb up / sideways / down. Your hands slide along the wall with you, so you climb continuously with no re-grabbing. Near a flat ledge, keep holding W and you pull yourself over it.
- **Space while hanging**: lunge in the direction you are looking (jump between holds). Space on the ground: jump. Shift: run. E: use nearby item. Esc: menu.
- **Angle matters.** Climbing is fastest on slabs (leaning back), normal on vertical walls, and slow and tiring on overhangs and ceilings. Walking is slower uphill (much slower on steep slopes) and faster downhill.
- Pulling over a ledge (mantle) needs a ledge within hand reach, costs stamina and takes a moment. You can't mantle off a steep overhang.
- Hanging drains stamina. Rest on ledges, the beach and the trail to recover.

## The map
- You start on a wide sandy **beach** with old stone ruins. Walk across it to the foot of the mountain.
- The mountain is **~217 m tall** (about twice the old one) and is a real 3D rock mass: a chunky pile of boulders, cliff bands, huge shelves, overhangs, long outcrops, arches with windows, caverns, tunnels, chimneys and cracks. Every surface is grabbable, ceilings included.
- **There is no trail.** Every metre is a climb. Plan a route from rest ledge to rest ledge: reading the rock is the game.
- Six biomes by altitude, shown by name on the altitude readout: Shore, Tropics, Mesa, Alpine (cold, snowy teal rock), Caldera (dark ash rock) and Peak (snow). It gets colder as you climb.
- Food and camps sit on flat shelves at six height tiers.
- First load takes several seconds while the mountain is generated.

## Look and models
- **Sunset.** A fixed low sun lights the island: procedural sky with sun disc, stars and clouds, a glittering sea, warm sun-ward haze, and a post pass (bloom, god rays, filmic grade). The mountain's shadows and ambient occlusion are baked into the terrain when it is generated. Graphics: **low** = direct render, **medium** = post-processing, **high** = post + anti-aliased HDR + sharper resolution. Change the sun direction or colours at the top of `src/gfx.js`.
- **Models** (embedded in `src/models.js`): rigged hiker (teammates, survivors), A-frame tent, campfire with animated flames and real light, lantern, backpack, wooden crate, rope coil, compass, binoculars, first-aid kit, mushrooms, bushes, and the beach crash site (with solid collision). Palms, pines and boulders are generated in code and sway in the wind.
- **Survivors** wave when you get close. The crash site and every camp have one. Teammates raise their arms when climbing.

## Items (press E)
Mushroom (food), Medkit (health), Lantern (warmth), Compass (shows the way and distance to the summit for 3 min), Rope (cheaper climbing for 90 s), Binoculars (hold **Z** to zoom), Supply pack (a bit of everything), Crate (opens into two more items). Rest by a campfire to warm up, heal and recover stamina faster.

## Files
`index.html`, `src/main.js` (game), `src/gfx.js` (sunset rendering), `src/props.js` (procedural models), `src/gltf.js` (model loader), `src/models.js` (embedded models), `src/ui.js`, `src/net.js`.

## Status bar
One bar like PEAK's: **green = stamina**. Hunger, cold, injury and weight show as striped segments that eat into your maximum stamina from the right. Eat food and cocoa, use medkits, and avoid being cold or hurt to keep the bar long.
