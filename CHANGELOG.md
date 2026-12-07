## v1.7.5: Stronger helping hand
- Giving a teammate a hand is now a real boost. It refills 30 to 65 stamina depending on how spent they are (was a flat 18): the emptier they are, the more it gives.
- The helped player's grip drain drops to 20% for 12 s (was 50% for 5 s) and they are steadied for that time: gusts can't rip them off the wall, icy and wet rock barely slips them, and they can regrab straight away.
- To stop two friends passing free stamina back and forth, a second hand within 10 s of the last is only a small top-up. Giving a hand costs 6 stamina and has a short cooldown.

## v1.7.4: Multiplayer spin fix
- Fixed other players spinning around rapidly in multiplayer: facing angles are now wrapped and smoothed the short way round, so turning across the +/-180 degree seam, getting up from a ragdoll, or joining a game after the host has turned a lot no longer makes a teammate whirl.
- Fixed ragdolled teammates looking like they spin: a downed scout now lies in the direction the body is actually lying (smoothed) instead of following the player's free mouse-look, and turns more gently.

## v1.7.3: Swim fix
- Swim cutscene no longer goes through the ground: a route is planned from the splash point to the landing zone that stays in water or over ground, the camera follows the seabed and shore height, and where the landing ledge is a cliff the camera glides up and over it instead of through it.

## v1.7.1: Walkable lobby
- Walkable lobby: click the plane to capture the mouse, then WASD / Shift to walk the cabin. Everyone sees everyone else walk, with their facing and emotes. 1-5 emote, R ready (guests), Esc for the menu.
- The jump door is now the run menu: walk to it and press E (or click it). The host gets a Run settings panel (expedition, classic/daily, difficulty, challenges, weekly) and a Jump button.
- The host controls the difficulty and daily/classic mode for the whole room: it is sent with the start message, guests cannot change it while in a room, and their own saved setting returns when they leave.

## v1.7: Team moments, hazards and access
- Rope swing (B): clip a swing line to a piton above you (within 18 m), pump with W/A/S/D, Jump to let go with your speed, or grab rock to catch yourself. Teammates see your line. Each swing wears the piton.
- Belay (hold N): while you belay a nearby teammate their falls are damped into a soft catch; it costs you stamina. You need solid ground or a piton to belay.
- Weather hazards: gusts are announced about 1.5 s early and can rip a hand (or you) off the wall unless you brace (hold back) or clip to a piton; icy rock is slipperier in snow and cold; whiteouts close the fog in during blizzards. Turn off under Settings > Access.
- Daily leaderboard: daily summits are saved to a local board and can be sent to a global board (see server/leaderboard-worker.js). Open it from the Daily expedition card.
- Tutorial climb: a guided checklist on Mountain 1 (grab, climb, lunge, pitons, swing, rope, ping, emotes). Auto-starts on a first offline run; replay from Settings > Access.
- Photo mode (K): free camera anywhere, 8 filters, 5 frames, FOV zoom, hide HUD, saves a PNG.
- New Settings > Access tab: colorblind-safe pings (shapes + Okabe-Ito colours), text size, tap-to-hold grab, reduce motion, crosshair size and contrast, health/stamina numbers, pause on focus loss.
- Pitons were already shared anchor points for the whole team; swing and belay build on them.

## Fix: Settings > Controls overlapping
- The touch-controls overlay and the Settings > Controls panel both used the id `tc`, so the overlay's `position:fixed;inset:0` rule yanked the Controls panel out of the card and over the heading. The overlay is now `#touchroot`.

## Suitcase skins by rarity
- Basic: woven canvas with stitched leather trim, leather straps and travel stickers (cream and grey variants).
- Rare: glossy orange hard-shell with ribbing, gold frame, star badge, lock plate and rear wheels, red velvet lining.
- Ancient: cracked mossy stone with glowing cyan runes (emissive map), stone feet and lid crystals.
- Skins are painted procedurally on canvas once per rarity and cached, so there are no new asset files.

## Rebind keys menu
- New Settings > Controls > Rebind keys page: rebind every action to any key, any mouse button (left, right, middle, side) or the mouse wheel, with swap-on-conflict, unbind, per-row and global reset.
- Mouse wheel is now a bindable input (WheelUp / WheelDown).
- Expedition stats (was hard-coded Tab), lobby door interaction and the touch Stats button now follow the bindings.

## Fix: downed players sunk into the floor + faster loading
- Teammates now see a downed/ragdolled player lying ON the ground. The network position is the head, so the model pivot used to land ~1.4 m below the floor (head minus eye height); it is now lifted onto the surface using a throttled floor probe. The knocked-out ragdoll physics themselves are unchanged.
- Getting up/reviving can no longer spawn you inside rock if the pelvis was buried.
- Loading: world generation is ~15-40% faster (cached polyline lengths + bounding-box pruning in `poly`; every level's generated terrain is bit-identical, verified by checksum).
- Loading: 3D model parsing and texture decoding now start before the terrain build so the browser decodes images on other threads in parallel instead of afterwards.
- Loading: the page now preloads three.js and `dist/game.js` straight from the HTML head instead of waiting for boot.js to discover them.
- Team HUD only touches the DOM when its text changes.
- Removed the "Rebind keys" button and its Controls page; default key bindings are unchanged.

## v1.6: Mountain life and camp cooking
- Campfires now have a direct interaction: press **E** nearby with a Mushroom in your pack to roast it, or rest beside the fire to recover stamina and warmth.
- Roasted mushrooms have a dedicated eating animation and restore more hunger, stamina and warmth than a raw mushroom.
- Mountain rams have been added to selected expeditions. They warn before charging and can knock a scout into a ragdoll, so give them space.
- Scout animation polish adds small idle fidgets, a weighted gait and clearer body weight shifts while climbing. Rag-dolls now receive angular momentum on impact for more natural tumbling.
- Ambient wind and fire audio respond to weather, distance and the ambience volume setting. New cues cover cooking, resting and ram encounters.

## v1.5: Rope physics
- Teammate ropes now tighten progressively under load instead of snapping into a sudden pull.
- The rope line has smoother 3D sag and straightens as it catches a fall.
- Tether tension is damped and capped for more controlled co-op climbing.


Newest first. The same entries appear in the game under **Update log** (main menu); edit `UPDATE_LOG` in `src/ui.js` to keep them in sync.

## v1.4: Pitons
- Pitons are now handholds: hammer one into rock, look at it and press grab to hang on it.
- Hanging on a piton costs no stamina and recovers about 16 per second, and loose or slippery rock can't shake you off.
- Pitons still catch falls (3 catches each).

## v1.3: Rescue claw
- The rescue claw now has 3 uses; the last launch uses it up. Messages show how many are left.
- Fixed the claw showing as black blocks: the cord is now a visible tan rope and the head is no longer metallic.
- Shiny metal gear (piton, ice axe, claw item) no longer renders near-black.

## v1.2: Custom scouts
- New scout look based on the orange bean character: hair bun, cream shirt, sash, shorts, white socks and boots.
- Customise > Scout > Look: skin, hair, shirt, shorts, socks and boots colours; hair style, sash, sleeves, legs and face options; Random and Reset buttons.
- Your look is shared with teammates, the lobby and the summit photo.
- New saves start without a hat.

## v1.1: Skydive
- No more parachute: you free-fall all the way into the sea.
- A headwind wall stops you flying toward the island, so you always splash down and swim ashore.

