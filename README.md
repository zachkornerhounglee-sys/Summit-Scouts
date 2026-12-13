# Summit Scouts

Co-op climbing game (Three.js) with **six different mountain expeditions**. No game server is needed. The ready-to-upload `dist/game.js` bundle is included; a Node.js build step is only needed after editing source files.

## Put it on GitHub Pages (free hosting)
1. On github.com click **New repository**, name it (e.g. `summit-scouts`), set it **Public**, and create it.
2. Click **uploading an existing file**. Drag in **everything from this folder**: `index.html`, `README.md`, `CHANGELOG.md`, and the **`src`**, **`dist`**, **`server`** and **`tools`** folders. Keep all folder names and paths unchanged. Keep the folder structure unchanged. Wait for the uploads to finish, then **Commit changes**.
3. Go to **Settings > Pages**. Under *Build and deployment* choose **Deploy from a branch**, branch **main**, folder **/ (root)**, and **Save**.
4. After about a minute your game is live at `https://YOUR-USERNAME.github.io/summit-scouts/`. Share that link; friends can use it for multiplayer.

The included `dist/game.js` is already built, so GitHub Pages uses the protected bundle automatically; the separate `src` files are included as the editable source and fallback. After changing any file in `src/`, run `node tools/build.js` from this folder and upload the updated `dist/game.js` too. Notes: building a mountain takes a few seconds (a loading screen shows). `src/models.js` is about 5.5 MB (all the 3D models), well inside GitHub's limits. The first load takes a while (the new terrain is heavier to generate) while the mountain is built. It needs internet to load three.js from the jsDelivr CDN. Works on desktop (Chrome, Edge, Firefox, with hardware acceleration on) and on phones/tablets (see Mobile below).

## Play
- Double-click `index.html` (works from a folder), or use the GitHub Pages link above.
- Needs internet to load three.js from the jsDelivr CDN. If something breaks, a red bar at the top shows the error; click the **✕** on its right to hide it (while playing with the mouse captured, press Esc first). The same message won't pop back up once hidden, but a different error will.

## Suitcases (the only loot)
Items no longer lie around the island. All supplies come from **suitcases**: walk up and press the pick-up key to pop one open, and its contents spill out beside it. Suitcases are scattered on every tier, in caves, at camps and at abandoned camps. A few are always waiting near the landing zone with bandages, a medkit and food for a rough arrival. The old crate model and Crate item were removed.

## Skydive (Storm Season and No Mercy)
On the two hardest difficulties a new expedition starts with a skydive (single player only). You begin inside the cargo plane; when the light turns green, jump (or wait for the automatic jump). Free-fall toward the island, steer with WASD toward the blue landing-zone beacon, and dodge **debris, bird flocks and storm cells**. Hold the run key to dive faster and the jump key to flare. There is no parachute: you free-fall into the sea, and a headwind stops you from ever flying toward the island, so you always splash down and swim ashore. Each hit costs health (shown as hearts: 5 hearts = 100 health, bigger hits on No Mercy) but the dive itself can never kill you. Heal afterwards with bandages and medkits from suitcases. The expedition clock and altitude records are paused during the dive. To turn the skydive off, run `localStorage.ss_dive='false'` in the browser console (or play on an easier difficulty).

## Single-player anti-cheat
The offline game now includes layered client-side integrity checks: a Content Security Policy that restricts page scripts to the game files and jsDelivr, detection of injected script elements and replaced browser/game functions, movement and world-bound checks, resource-rate checks, and inventory/timer validation. Impossible changes are corrected where possible; repeated or high-confidence tampering marks the current expedition as unrecorded, so it cannot award summit progression or badges. These checks are intentionally disabled while a multiplayer room is open.

**Limit:** this is a deterrent, not unbreakable DRM. In an offline browser game the player controls the browser and downloaded JavaScript. A determined person using DevTools, a modified browser, or an extension that runs directly in the page's main JavaScript world can still bypass client-side checks. A server-authoritative design would be required to verify results against a hostile player.

## Mobile (phones and tablets)
Touch controls switch on automatically on touch devices (Settings > Game > Touch controls: Auto / Always on / Off). First launch on a phone starts on light graphics (Low quality, fewer particles); raise it under Settings > Graphics if your phone copes. Landscape is best; the game asks for fullscreen and landscape when you press Play. On iPhone, use Share > Add to Home Screen for a true fullscreen app.
- **Left stick** (appears wherever you touch the left half): move / climb. Push it all the way out to run.
- **Drag the right half** to look. Speed: Settings > Game > Touch look speed.
- **GRAB**: tap to hold on with both hands, tap again to let go (Settings > Grab button can make it hold-to-grab instead). **JUMP**: jump, lunge or get up. **TAKE**: pick up.
- **Item slots** along the top: tap to use. In MORE, pick Drop or Swap and then tap a slot.
- **MORE (...)**: ping, rope, help, lamp, map, zoom, emotes, stats, photo, limp, give, mic.
- **Menu (top-left)** pauses. There is also a left-handed layout and a button-size slider.
All touch input is turned into the normal key events, so nothing else in the game had to change. Mouse-only things (the key-rebind page) are unaffected.

## Loading screen
All game files start downloading in parallel the moment the page opens, then run in order. The bar shows real progress (downloads, engine start, shaping, lighting, models, planting), with a percentage and the current step. If a file is missing it is named in the red error bar instead of the game hanging; if the world fails to start the loading screen gives way to the menu after a moment.

## Multiplayer (the host is the server)
The host's browser is the game server: friends connect to the host, and the host relays everyone's positions (star topology, up to 3 friends, 4 players total). A game is a **4-digit room code**.
1. Host: Multiplayer > Host a game. Tell friends the 4 digits.
2. Friends: Multiplayer > Join a game > type the digits > Join.
3. Host clicks **Start climbing**. Friends get a "host started" notice and click Start climbing too (players joining later are told the game is already running).
4. Esc opens the menu any time; Multiplayer > Leave current game disconnects you.

A short code can't find another computer by itself, so a free public PeerJS matchmaking service (loaded from jsDelivr / peerjs.com) is used only to look up the code and introduce the browsers. After that all game data goes directly between players over WebRTC; there is no game server to run. It needs internet for everyone, and strict school or corporate networks that block peer-to-peer traffic may fail to connect. If the lookup service is down, multiplayer says so (offline play is unaffected). Tied-in teammate ropes now use a damped spring response: they remain slack within their length, tighten progressively when stretched, and visually straighten under load. The host leaving ends the game for guests. Codes are only 4 digits, so anyone who guesses one while your room is open could join; close the room (Leave current game) once your friends are in.

## Rebind keys (Settings > Controls > Rebind keys)
Every control can be rebound: any keyboard key, **any mouse button** (left, right, middle, back/forward side buttons) or the **mouse wheel** (up / down). Click a control, then press the new input. **Esc** cancels, **Backspace** unbinds. If the input is already used by another control, the two are swapped. A changed control shows a reset arrow, and "Reset all to default" restores everything. Esc (pause menu), F5, F11, F12 and the Windows/Command key are reserved. Expedition stats (hold, default Tab) is now rebindable too. Settings are saved in the browser.

## Controls
- Mouse: look. **Hold a grab button = grab with BOTH hands** (default: left or right mouse button; both grab buttons are rebindable under Settings > Rebind keys, to any key or any mouse button incl. middle and side buttons) (aim at rock within arm's reach; the crosshair turns green when something is grabbable). Release the button to let go.
- **W / A / S / D while hanging**: climb up / sideways / down. Your hands slide along the wall with you, so you climb continuously with no re-grabbing. Near a flat ledge, keep holding W and you pull yourself over it.
- **Space while hanging**: lunge in the direction you are looking (jump between holds). Space on the ground: jump. Shift: run. E: pick up / open a nearby item; with no item in reach, E interacts with a nearby campfire. Esc: menu.
- **Angle matters.** Climbing is fastest on slabs (leaning back), normal on vertical walls, and slow and tiring on overhangs and ceilings. Walking is slower uphill (much slower on steep slopes) and faster downhill.
- **Ragdoll.** Hard landings and long falls send you limp: a physics skeleton tumbles down the rock with a third-person camera, and you take the same fall damage as a standing landing from the same height (one shared formula, so ragdolling is no longer safer), and lava and rockfall hurt while you are limp too. Get up with Space (or C) once you stop moving. Press **C** any time to go limp on purpose.
- Pulling over a ledge (mantle) needs a ledge within hand reach, costs stamina and takes a moment. You can't mantle off a steep overhang.
- Hanging drains stamina. Rest on ledges or flat ground to recover. At a campfire, press **E** while standing safely nearby: a Mushroom in your pack is roasted into a **Roasted mushroom**; otherwise you take a 6.5-second breather that restores stamina and warmth. Use the roasted mushroom from an item slot for a larger meal.

## PEAK-style polish (v1.6)
Selected expeditions now include **mountain rams**. They lower their horns before charging; keep distance and be ready to dodge. Campfires are also interactive: press **E** nearby while carrying a Mushroom to roast it, or press **E** without a raw Mushroom to take a short rest. A roasted mushroom gives a larger food, stamina and warmth boost when eaten. The scout rig has extra idle fidgets, a more weighted walk and visible body movement while climbing; impact spin makes ragdoll falls tumble more naturally. Environmental wind and fire ambience now adjust to weather, distance and the ambience slider.

## One summit
The game is one long climb through six mountains. Mountains 1–5 end in a broad **flat top** (a mesa-like plateau with the campfire in the middle); only mountain 6, the Skyline Summit, ends in a real peak. Each mountain has a campfire on a ledge just below its top. Reach it and fog rolls in, the next mountain is built behind it, and the fog clears to reveal it. You keep your pack, hunger and health. In multiplayer the host leads and the whole room moves on together. The last mountain ends at its fire, with no screen or text (unless you turn on **Settings > Game > Summit celebration**, see below).

## The six expeditions
The order is fixed: 1 to 6. (The old level-select screen is still in the code but hidden from the menu.)

| # | Expedition | Difficulty | Landform logic | Main route |
|---|---|---|---|---|
| 1 | **The Green Highlands** | Beginner | Ridge-and-valley massif: four spurs off a summit crest, twin tooth, wandering cliff bands, a broad grassy foothill skirt, a tarn, forests, waterfalls | A switch-backing highland trail (~22 deg) cut into the mountain; ravine crossings become wooden bridges |
| 2 | **The Red Canyons** | Intermediate | Rising plateau terraced into near-vertical sandstone mesas, three winding canyons carved down into it (walls grow to ~90 m), a huge butte at the head, stone bridges, arches, hoodoos | Up the canyon floor, then the vertical wall of the butte |
| 3 | **The Frozen Peaks** | Hard | Summit pyramid with five razor arêtes, a crevassed glacier, ice-sheathed faces, ice-falls, ice caves. Cold is a real threat (caves and fires warm you) | Zig-zag up the glacier, bridging crevasses |
| 4 | **The Dark Forest** | Hard | Concave forested dome cut by deep ravines, mossy cliff bands, ~26 **giant trees whose trunks, roots and boughs are climbable rock**, fallen-log bridges, waterfalls, caves, mist and light shafts | A faint game trail spiralling the dome |
| 5 | **The Volcanic Rift** | Very hard | Ash plains split by a lava rift, a crater cone with a lava lake and jagged rim, basalt columns, lava-falls, glowing veins. **Lava burns** | Spiral up the cone, bridging the rift |
| 6 | **The Skyline Summit** | Extreme | Giant granite spires in a sea of cloud, narrow ridges, slots you must leap, sparse rests | No trail: several climbing lines |

Every expedition has hidden **caves** (each one bends into a chamber with a scout badge and a chimney that breaks out above, so caves are shortcuts), **scout badges** on remote ledges, camps with fires, abandoned camps with loot, and its own sky, fog, light, weather and vegetation (`src/scenery.js`). Falling returns you to the last campfire you rested at.

**Variants (replayability).** The geography of an expedition is fixed by its seed, so you always recognise it. A per-run *variant* number (shown nowhere, chosen at random when you start or by the host in multiplayer) reshuffles the rock formations, badge and cave positions and trees.

### Each mountain's special effect
Each map has weather events that come round on a timer (the first one after a minute or two), with particles, thicker fog and a gameplay cost. No text appears; you see and feel it.

| Map | Event | What it does |
|---|---|---|
| 1 Green Highlands | **Rain showers** | Rain falls and the rock is slippery: hanging costs about 30% more stamina |
| 2 Red Canyons | **Sandstorms** + constant **heat** | Dust haze, hanging costs up to 50% more, and wind shoves you while you are in the air. Heat in the open slows stamina recovery and adds a little hang cost; shade, caves and campfires cancel it |
| 3 Frozen Peaks | **Blizzards** | Whiteout fog, much faster cooling, about 25% more hang cost (plus the permanent cold: shelter in caves, warm up at fires) |
| 4 Dark Forest | **Mist waves** | Thick mist closes in (6x fog) and hides the trail and the ground; no stamina cost, it is a navigation test |
| 5 Volcanic Rift | **Tremors** + lava | The screen shakes, ash falls and hanging costs about 60% more for a few seconds; lava burns |
| 6 Skyline Summit | **Wind gusts** + thin air | Gusts shove you in the air. Thin air is constant: hanging costs 15% more, rest recovers 15% slower and lunging costs 20% more, so the climbs between the spires are harder |

### How the terrain works
`src/terrain.js` is the engine: `buildWorld(level, variant)` rebuilds one shared signed-distance rock volume in place (so climbing, collision, ragdoll and mantling code is unchanged). The pipeline is: level heightfield -> levelled shelves for spawn/camps -> 3D noise that bulges, undercuts and layers the faces -> exact distance fix -> level features (`carve`) -> macro / medium / micro rock passes -> a foothold guarantee -> level `post` (caves, falls, badges, the route finisher that guarantees headroom and builds bridges) -> floating-rock cleanup -> summit -> mesh. `src/levels.js` holds the six level definitions (heightfield functions, features, rock tables, palettes). Both files are pure numbers (no DOM / three.js), so they also run in Node for testing.

Collision is the visible mesh: the signed-distance volume is both. Bridge decks are 1.6 m thick for that reason (thinner than the 1 m grid and they would not exist) and are painted as timber, with planks, posts and ropes added on top.

## Multiplayer and expeditions
The host chooses the expedition (**Change expedition** in the room) and Start climbing sends *level + variant + a world hash* to everyone. Each browser builds the mountain from those numbers (nothing terrain-related is sent over the network). If the hash differs (for example a browser with different floating-point maths) the guest sees a warning. When the host finishes a summit and presses **Next expedition**, every guest builds the next one automatically. Guests can also play a level they have not unlocked yet; reaching its summit unlocks the next one for them.

## Look and models
- **Atmosphere.** A fixed low sun (its direction is shared by all levels) is recoloured per level (golden hills, hot dusk, blue-hour ice, green mist, ash and fire, alpenglow above the clouds): procedural sky with sun disc, stars and clouds, a glittering sea, warm sun-ward haze, and a post pass (bloom, god rays, filmic grade). The mountain's shadows and ambient occlusion are baked into the terrain when it is generated. Graphics: **low** = direct render, **medium** = post-processing, **high** = post + anti-aliased HDR + sharper resolution. Per-level palettes are in `Scenery.ATMOS` (`src/scenery.js`); the sun direction is at the top of `src/gfx.js`.
- **Models** (embedded in `src/models.js`): rigged hiker (other players), A-frame tent, campfire with animated flames and real light, lantern, backpack, wooden crate, rope coil, compass, binoculars, first-aid kit, mushrooms, bushes, and the crash site at the start of Expedition 1 (with solid collision). Pines, cacti, ice crystals, giant-tree canopies, tufts and boulders are generated in code and sway in the wind.

## Inventory and items
Pressing **E** picks an item up into your inventory instead of using it. You have **3 hand slots** (keys **1-3**, instant) and **4 backpack slots** (keys **4-7**, about a second to dig out). Hold **Q** and press a number to drop an item, hold **R** and press a number to swap it between hands and backpack. Crates still open on E into two more items.

| Item | Weight | Effect |
|---|---|---|
| Mushroom | 0.5 kg | Hunger and a little stamina (single use) |
| Bandages | 0.3 kg | +30 health (single use) |
| First Aid Kit | 2 kg | fully heals (single use) |
| Lantern | 3 kg | Warmth, **reusable** (45 s refuel); also your light |
| Compass | 0.5 kg | Arrow to the summit for 3 min, **reusable** |
| Rope | 4 kg | Cheaper climbing for 90 s, **3 uses** |
| Binoculars | 1.5 kg | Hold **Z** to zoom while carried (not used up) |
| Supply pack | 5 kg | Food and stamina, no healing, **2 uses** |
| Piton | 0.4 kg | Hammer into rock you look at (<= 3.2 m). It stays in the wall: **hang from it mid-wall to rest**. No stamina drain, stamina and forearm pump recover. It also catches falls |

**Using an item takes a moment.** Pressing a slot starts a windup animation with a progress bar under the crosshair (mushroom: eat 1.1 s, bandage 1.6 s, medkit 2.6 s, lantern 1.2 s, compass 0.8 s, rope 1.8 s, supply pack 2.2 s, piton 1.6 s with a hammer, binoculars/ice axe/headlamp about 0.7 s). You walk slower while using something. Press the slot again (or another slot) to cancel, and you cannot use something that would do nothing (full health, compass already on, no rock to aim at).

Items with several uses show a count next to their name (for example `Medkit x3`) and keep it when dropped or gifted.

**Health does not regenerate.** Only bandages and medkits heal you (resting at a fire still warms you and restores stamina).

**Weight.** Everything you carry counts toward your load (shown above the slots). A heavier load shrinks your maximum stamina (brown segment of the bar), drains stamina faster while hanging, running, jumping and mantling, slows stamina recovery, slows walking, and above about 8 kg also drains stamina while you walk.

## Files
`index.html`, `src/main.js` (game + level loader), `src/terrain.js` (world engine), `src/levels.js` (the six levels), `src/scenery.js` (per-level atmosphere, water, falls, lava, bridges, forests, weather), `src/gfx.js` (rendering, per-level palettes), `src/props.js` (procedural models), `src/gltf.js` (model loader), `src/models.js` (embedded models), `src/ui.js` (menus, expedition select, progression), `src/net.js` (multiplayer).

## Added systems (merged on top of the six mountains)
These live in their own files and only use the terrain's public API (`sdf`, `grad`, `floorAt`, `SURF`, `FEAT`, `PEAK/PX/PZ`, `FIRES`), so a new terrain or level works as long as those stay. When a level is built, `main.js` emits `levelReady` and each module rebuilds whatever depends on the mountain; world objects are added to `worldGroup`, so changing level disposes them.

| File | What it adds |
|---|---|
| `core.js` | event bus `Evt`, storage `Store`, crash-isolating `Sys.run`, difficulty tiers, `Zone` (which ambience family is at a height on the current level) |
| `audio.js` | procedural Web Audio: per-surface footsteps, grabs, slips, pebbles, breathing, birds, crickets, waterfalls, thunder and generative zone music; distance-aware wind and campfire ambience, plus cooking / camp rest / ram encounter cues |
| `weather.js` | ambient weather (clear / fog / rain / snow / wind / storm) that never duplicates a map's own signature event: each map swaps the states that clash with it. Height fog, wet and snowy terrain, lightning, tree sway |
| `daynight.js` | optional dusk-to-night (Settings > Game > time of day), moon, aurora, headlamp / lantern with battery (**L**), real sun shadows (Settings > Graphics) |
| `life.js` | bird flocks, leaves, fireflies, dust, flakes, grass, wildlife (by level), charging mountain rams on selected expeditions, real rockfall and puffs |
| `anim.js` | pose engine on the hiker rig (hands IK onto holds, feet plant on rock, fall / land / slip / cheer / sit / carry / emotes), weighted gait and climbing shifts, idle fidgets, cosmetics and finger-by-finger gloves |
| `social.js` | emote wheel (**G**), pings (**X**), rope (**F**), help / revive (**T**), high-five, proximity voice (**V**), name tags |
| `peak.js` | PEAK loot tables, the 38 extra PEAK items and their effects, procedural models |
| `gear.js` | pitons (shared with teammates, catch falls), ice axe vs icy rock, crumbling holds, per-hand forearm pump, explicit campfire cooking and timed rests, gifts (**Y**), knocked-out and revive in multiplayer, twin-plate co-op puzzle |
| `intro.js` | the lore intro: a ~30 s skippable cinematic over the live world (storm over the sea, the wreck, six mountains in the fog, the summit fire, title card), with captions, thunder and a low drone |
| `hazards.js` | gusts (announced early, rip hands off holds), icy rock slipperiness, whiteout fog |
| `team.js` | rope swing from pitons, belaying a teammate |
| `access.js` | colorblind-safe pings, text size, grab toggle, reduce motion, crosshair, pause on blur |
| `photomode.js` | free camera, filters, frames, PNG save (K) |
| `tutorial.js` | guided tutorial checklist on Mountain 1 |
| `daily.js` | daily leaderboard (local, optional global via `server/leaderboard-worker.js`) |
| `expedition.js` | per-mountain run tracking, minimap and map (**M**), hidden cairns, badges and cosmetic unlocks, optional challenges, personal rankings, group photo (**P**), optional summit celebration |

**Intro.** A new run (Play, or the host starting a room on mountain 1) opens with a short lore cinematic: *the storm took the plane; four scouts, one island; six mountains rise through the fog, each crowned with a fire; reach the fire and the fog will carry you on.* Press Space, Enter, Escape or click to skip. Turn it off, or replay it, under Settings > Game. The text lives in `LINES` at the top of `src/intro.js` and the camera shots in `frame()`, so changing the story is a one-line edit.

**Summit celebration.** Off by default, so the base game's flow is untouched: a mountain ends at its fire and the fog carries you on. Turn it on in Settings > Game for the music swell, a cinematic reveal, flag planting, group photo, a unique summit badge and a results card (it has a button into the original map-result screen). On mountains 1-5 it shows only a short toast because the fog transition follows.

**Interaction with the mountain events.** The signature events (rain showers, sandstorms and heat, blizzards, mist waves, tremors, gusts and thin air) are the original ones and are unchanged. The added hazards stack on top in a small way: wet grip, icy rock, gust shoves and the forearm pump all scale the same hang cost your `FX.H` already modifies.

**Settings.** Settings has Game / Graphics / Audio / Controls tabs: FOV, bob, shake, summit celebration, voice chat, time of day, shadows, particles, volumetric fog, motion blur, bloom, god rays, view distance, volume sliders, and every key is rebindable.

## Status bar
One bar like PEAK's: **green = stamina**. Hunger, cold, injury and weight show as striped segments that eat into your maximum stamina from the right. Eat food and cocoa, use medkits, and avoid being cold or hurt to keep the bar long.

## Latest changes
- **Skydive:** you always splash down at sea (a leash keeps you over the water), then a swim cutscene takes you to the landing zone (Space/Enter skips). If the splash looks above or below the water, set `Skydive.WATER_Y` in `src/skydive.js`.
- **Intro cutscene:** burning plane fly-over and crash, curved camera paths, thunder shake, typewriter captions, embers, grain, progress line.
- **Terrain colour:** green only where you can stand (`WALK_NY` in `src/terrain.js`, shared with `src/main.js`); steeper ground is brown.
- **Climbing:** easier mantle (12 stamina, ledges up to 1.6 m), step-up assist for small lips, unstick from rock, faster one-handed climbing, shorter regrab lockouts, keys reset on alt-tab.
- **Falls hurt more:** walking landings start at 10 m/s (x6.5) and tumbling impacts (every fall above ~5 m) now do (speed-8)x6.5, roughly 30 hp at 5 m, 60 at 10 m, 100+ at 20 m on Expedition difficulty; red vignette and hints while falling fast; low health / stamina hints (settings: Warnings). New setting: sprint toggle.
- **Rescue claw** (new item, found in suitcases): aim and press **H**. Rock: reel to it (land standing on flat ground, latch on steep rock). Teammate: reel to them, or haul them in if they are stuck (ragdolled, hanging, down). 5 s recharge, 8 stamina. Touch menu has a Claw button.
- **Suitcases use PEAK's loot tables** (`src/peak.js`, weights from peak.wiki.gg Module:Loot table): white (basic) = Regular Luggage (1 item, 1 in 3 for a 2nd, no repeats, biome table: Shore / Tropics / Roots / Alpine / Mesa / Caldera-Kiln / Gloom-Citadel chosen from the level's zone and height); orange (rare) = Explorer's Luggage (exactly 2 items, repeats allowed); ancient = Ancient Luggage (1 relic). Solo runs drop PEAK's solo exclusions (Ritual Dagger, Cursed Skull, Scout Effigy, Bugle of Friendship, Fanny Pack, Blowgun). Items PEAK has that this game lacked are appended to `KINDS` by `Peak.install()` (never inserted, so item numbers stay valid).
- **Menus:** grouped, two-column controls list; 3D-look menu (wooden plank buttons, slab cards; static so buttons never move under the cursor).
- The current package includes `src/audio.js` and `src/anim.js`; do not replace them with older copies. Duplicate `scenery_1.js` / `social_1.js` files are not used.


## Anti-cheat ban
**v2.13 note:** ambient signals (headless/webdriver, DevTools, wrapped browser functions) are capped below the ban limit and cannot ban on their own; the first evidence-based hit is a warning, the second bans. Tune `AMBIENT_CAP`, `WARN_FIRST`, `STRIKE_DAYS` in `src/ban.js`.

Confirmed tampering (repeated within 60 s) bans the device: `src/ban.js` saves the ban in 5 places, `boot.js` refuses to start the game while it exists, and only the unlock code lifts it. Optional remote ban list: `server/ban-worker.js` (see comments). A purely local ban cannot stop someone who edits the game files; only the server list can.

## Dying, knocked-out state and the jump-plane lobby
- **Single player / team wipe** (`src/death.js`): you collapse, the camera cranes up and away from your body, and a run-stats card (time, highest point, falls, damage, camps, badges...) offers *Respawn* (Enter) or *Main menu*. Nothing teleports you until you choose. Falling out of the world still respawns instantly.
- **Multiplayer knocked out, PEAK rules** (`src/gear.js`): damage past the bar (0 hp) knocks you out. You drop what is in your hands (the backpack stays on), cannot move or use items, and a **60 s death timer** runs. **A teammate must use a healing item on you** (Bandages +30, First Aid Kit, Cure-All, Scout Effigy, Ritual Dagger, Faerie Lantern, Book of Bones, Cursed Skull...): standing within ~4.5 m of a knocked-out teammate, any item with a `heal` value is used on them instead of you. The overflow damage counts (`P.down.over`): fall 30 past zero and one Bandage is not enough. Space cycles the view (starts on yourself, "spectating: YOURSELF"), hold **E** (or Enter) for 3 s to give up. If nobody is left standing, or the timer runs out, you die (a Checkpoint Flag catches that and gets you up at the flag). Pressing **E** next to a downed teammate (with no item to pick up) **carries** them: their death timer pauses, you move slower (it counts as 30 kg), and E puts them down. You let go if you get knocked out yourself or they get up.
- **3D lobby** (`src/lobby.js`): hosting or joining a room puts you in a cargo plane high above the island. Everyone's scout stands in the aisle with a name tag; use the emote buttons, guests press Ready. **Start the game by clicking the jump door (or press E).** The host can open it any time; guests can once the host has started. The old Start buttons are hidden while you are in the lobby (the door presses them).

## Anti-cheat v2: protected build
- `node tools/build.js` writes `dist/game.js`: every game file wrapped in ONE closure. Upload it next to `index.html`; `boot.js` uses it automatically, otherwise it loads the separate `src/` files (development). Rebuild after every change to `src/`. The build refuses to run if a file listed in `boot.js` is missing.
- In the bundle, `P`, `Ctx`, `Game`, `Net`, `S`, `Gear`... no longer exist for outside code (console, bookmarklets, a remote-debugged browser). Decoys sit under those names: reading them adds suspicion, writing to them is a near-instant ban.
- `src/ban.js` keeps one shared suspicion score (ban at 8): ScoutShield tamper hits, webdriver/headless flags (4), replaced browser functions (3), debugger/DevTools attached (2), decoy writes (8). Weak signals alone never ban.

## Anti-cheat v3
- `npm install terser` once, then `node tools/build.js`: the bundle is now MANGLED (every identifier is a letter), so it can't be read or patched by name.
- ban.js refuses to start if something planted a fake `window.__Ban` first (the "swallow every signal" trick): the device is banned on the spot.
- The bundle re-hashes `src/ban.js` and `src/boot.js` at runtime against the hashes from build time (soft signal, 4 points: a minifying CDN would also change them, so it only bans together with other suspicion). Rebuild after changing either file.
- A page frozen by a debugger (timers 3 s late while the tab is visible) adds 2 points.
- Client-side checks can be beaten by anyone who controls their own browser. The only complete fix is checking results on a server.

## Character look (customisable)
`makeHiker` (src/main.js) builds the PEAK-style scout: orange bean body, big head with glossy eyes and rosy cheeks, hair bun with a tie, cream short-sleeve shirt, diagonal sash, light-blue shorts, white socks, brown boots and a round pack. Bone names and positions are unchanged, so Anim keeps working.

**Customise > Scout > Look** lets you change: skin, hair colour, shirt, shorts/trousers, socks and boots colours (colour pickers), plus hair style (bun, ponytail, short, spiky, pigtails, none), sash (diagonal sash, neckerchief, none), sleeves (short, long), legs (shorts, long trousers) and face (smile, big grin, calm). **Sash / tie colour** is the old Body colour. **Random look** and **Reset look** buttons are at the bottom.

How it works: every variant is built once and `H.look(cos)` shows/hides them and recolours the materials, so changing the look never rebuilds the model. The look travels in `Exped.cos().lk` (settings keys: skinCol, hairCol, shirtCol, shortsCol, socksCol, bootsCol, hairStyle, sashStyle, sleeveStyle, legStyle, faceStyle), so teammates, the lobby and the summit photo all show your look. First-person arms and the ragdoll follow your skin and sleeve choice. New saves start with no hat (hatStyle 0); pick one in the Hat list if you want it.

## Rescue claw
The claw now has **3 uses**: each launch spends one (the message shows how many are left) and the last launch uses it up. Other limits are unchanged: aim and press H, 8 stamina, 5 s recharge. The cord is a thin tan cylinder and the head is non-metallic, so both are always visible (metal materials render black in this game because there is no environment map; `MS()` in gear.js now defaults to a low metalness for the same reason).

## Pitons
Aim at rock and use a piton to hammer it in (it stays in the wall and teammates can use it too). Then look at it and press **grab** to hang on it: you don't lose stamina and recover about 16 per second, safe from slipping and crumbling rock. Let go (or jump) to continue climbing. Pitons also still catch falls (3 catches each, up to 8 in the world).


## Tests
`tests/` has browser tests that drive the real game in headless Chromium with simulated teammates (see `tests/README.md`). They print what they observe; run them after changing `gear.js`, `peak.js` or the item code.
