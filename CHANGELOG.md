## v2.12: PEAK revives and PEAK loot
- Fewer false bans (`src/ban.js`). Ambient signals (automation flag, headless browser, DevTools open, a privacy extension wrapping Math.random/Date.now, a paused page) were enough together (4+4) to ban a device by themselves. They are now capped at 5 in total (BAN_AT is 8), so they can never ban alone. Real evidence (ScoutShield tamper hits, decoy-global traps, anything weighing 8 or more) still counts in full and can combine with ambient hints. The first time the score reaches the limit is now a warning (kept for 7 days, `WARN_FIRST`); the second bans. Direct `trigger()` calls for confirmed tampering still ban immediately. Settings are at the top of the scoring section in `ban.js` (`AMBIENT_CAP`, `WARN_FIRST`, `STRIKE_DAYS`).
- Carry a knocked-out teammate (PEAK): press E next to them (when there is no item to pick up) to put them over your shoulder, E again to put them down. Their death timer is paused while carried; you move slower and tire faster (it counts as 30 kg), and you can still use a healing item on them. You let go automatically if you get hurt badly, they get up, or either of you leaves. A heartbeat plays while you are knocked out (faster when time is short).
- Friends panel rebuilt. It was squashed because the game's global button/input styles (full width, big padding, uppercase, decorative layer) leaked into it, so names were crushed and buttons stretched. It now resets those, uses the same cream card as the menus, and shows avatar initials, a code card with Copy, status dots, long names that truncate, and it fits phone widths. Toast buttons fixed the same way.
- Cleaner in-game UI: knocked-out screen shows just a title, one instruction line and three pills (damage over the bar, time left, Space to change view); the helper prompt and the status strip use the game's font and the same dark/cream look.
- Knocked out works like PEAK. In multiplayer, damage past the bar (0 health) passes you out: you drop what is in your hands (the backpack stays on), you cannot move or use items, and a 60 s death timer runs. There is no free revive any more: a teammate has to USE A HEALING ITEM on you (Bandages +30, First Aid Kit, Cure-All, Scout Effigy...). Healing items are used on a knocked-out teammate automatically when you stand within about 4.5 m of them, even at full health.
- The damage that put you over the bar counts. Fall 30 health past zero and one Bandage (+30) is not enough, you need more healing. Getting hit again while out cold makes it worse.
- New knocked-out screen like PEAK: "spectating: YOURSELF" (Space cycles teammates), a purple death-timer bar, and "give up [E]": hold E (or Enter) for 3 s to give up. If nobody is left standing the team is wiped, as before. Timer expiry shows "Ran out of time".
- Suitcases now roll from PEAK's luggage tables (weights from peak.wiki.gg): basic = Regular Luggage (1 item, 1 in 3 chance of a 2nd, never the same twice, table depends on biome: Shore, Tropics, Roots, Alpine, Mesa, Caldera/Kiln, Gloom/Citadel), rare = Explorer's Luggage (exactly 2 items), ancient = Ancient Luggage. Solo runs drop the same co-op-only items PEAK removes from solo (Ritual Dagger, Cursed Skull, Scout Effigy, Bugle of Friendship, Fanny Pack, Blowgun).
- 38 new items from PEAK: Sports Drink, Trail Mix, Energy Drink, Granola Bar, Antidote, Fortified Milk, Airline Food, Big Lollipop, Scout Cookies, Heat Pack, Sunscreen, Candlestick, Portable Stove, Parasol, Balloon, Balloon Bunch, Glider, Jetpack, Rocketpack, Scout Cannon, Chain Launcher, Rope Cannon, Anti-Rope Spool, Anti-Rope Cannon, Anti-Zooka, Fanny Pack, Checkpoint Flag, Pirate's Compass, Dynamite, Blowgun, Book of Bones, Bugle of Friendship, Cursed Skull, Faerie Lantern, Pandora's Lunchbox, Ritual Dagger, Scout Effigy, Scoutmaster's Bugle. Their effects are this game's version of the PEAK item (see src/peak.js).
- Renamed to PEAK's names: Bandage -> Bandages, Medkit -> First Aid Kit (now fully heals), Rope -> Rope Spool, Rescue claw -> Rescue Claw, Signal flare -> Flare, Golden elixir -> Cure-All. Item numbers are unchanged, new items are appended.
- Rope Cannon and Anti-Rope items leave a climbable rope (rungs never rip out, and they do not use up your 8 piton slots).
- Smelling salts no longer revive for free (they are not in any loot table any more).
- Smoother reviving: the teammate you start treating is locked in for the whole animation ("Treating Sam..."). If they get up, die or move out of reach first, it cancels and you keep the item, instead of the item landing on you. If you are hurt yourself and looking away from a downed teammate, a healing item is used on you. A heal equal to the overflow now gets them up (at 12 health).
- The downed player confirms the result back to the helper ("Sam is back on their feet!" or "still needs N more healing"), and gets 2.5 s of grace after being revived so what hurt them cannot knock them straight out again.
- Helpers see a prompt near a knocked-out teammate: how long they have left and what to do (which item, which slot, "dig it out of your backpack", or "get closer").
- A small status strip on the left shows active effects with their timers (Fortified Milk shield, Energy Drink, Big Lollipop, balloons, jetpack, skeleton, faerie glow, drowsy, checkpoint set).
- Ropes from the Rope Cannon and Anti-Rope items are drawn as a rope between rungs. Balloons no longer peel you off a wall you are hanging on, jetpack and rocketpack let go of the wall first, and the Fanny Pack only needs one free slot.

## v2.11: Random mishaps only on No Mercy
- Crumbling holds ("The rock is crumbling!"), slips ("Slipped!", "Ice! Your hands slip!"), gusts that tear a hand off or rip you off the wall, and falling rockfall now only happen on the hardest difficulty, No Mercy. On Day Hike, Expedition and Storm Season the rock holds, your grip only fails when you run out of stamina, and gusts, rain and ice still drain stamina but never throw you off. In multiplayer everyone uses the host's difficulty.

## v2.10: Whatever It Takes (new game mode)
- New mode: race your friends to the summit and shove them down the hill to get ahead. Pick it under Play > Expedition, or as the host in the lobby (Mode: Whatever It Takes).
- Everyone starts together: once every player has loaded the mountain, the host starts a 3-2-1 and everybody is held at the start until GO. A live standings bar shows the clock and how high everyone is.
- Shove (default X, rebindable under Team & social; a Shove button on touch): hits the nearest rival within about 3 m in front of you, knocks them off their holds and sends them tumbling (costs 12 stamina, 1.4 s cooldown). Players who have already reached the summit are safe. The victim's game checks that the shover is really next to them and ignores spam.
- First to the summit fire wins. Everyone else can keep going for 2nd, 3rd and so on: 60 s after the first finish (or as soon as everyone is up) the race ends and a results card shows finish times, unfinished players ranked by height, your shoves landed and your total race wins. Then light the summit fire to race the next mountain.
- No knock-outs in this mode: at 0 health you wipe out and respawn at your last camp. Loot sharing, giving items (Y) and falling damage work as in normal play.
- Whatever It Takes keeps its own best times. It works solo as a plain race against the clock.

## v2.9: Shared loot, foraging, and where players look
- Other players' heads now follow where they look (up and down), so you can see what a teammate is looking at, not just which way their body faces.
- Loot is shared in multiplayer. The host decides what a suitcase holds and who reached an item first, so everyone sees the same cases open with the same contents in the same places, an item picked up is gone for everybody (no more two players taking the same one), and dropped items appear for the whole team. Someone who joins late is brought up to date.
- Mushrooms are out of the suitcase loot pool. Mushrooms, new Apples and new Coconuts are scattered at random around each mountain instead (about 10 mushrooms, 8 apples and 6 coconuts: coconuts low down, apples low to mid, mushrooms mid to high). One more grows back every 2 to 4 minutes while fewer than 16 are left. The host picks the seed, so everyone sees the same food. The starter luggage at the landing zone still has its mushroom.
- Apple: +16 hunger, +10 stamina. Coconut: +14 hunger, +22 stamina.

## v2.8: Fall damage
- Fall damage is about 17% higher (4.9 hp per m/s over the 12 m/s limit, was 4.2). Safe landing speed is unchanged.
- Fall damage is now consistent: one fall is charged once, for its hardest impact. Landing and then tumbling or bouncing no longer stacks several hits (only a harder follow-up impact adds the difference), and ragdoll landings on slopes use the same downward speed as a standing landing instead of hurting less.

## v2.7: Local profiles and optimization
- Local profiles: a Profile button on the home menu opens a Profiles page. Create up to 8 profiles on one device; each keeps its own look, settings, progress, best times, journal and stats. Play, rename, delete, export a profile to a .json file, or import one. Your existing save became profile 1. The anti-cheat record and leaderboard device id are shared by all profiles on purpose.
- Faster: grass no longer casts shadows (thousands of blades dropped from the shadow pass); culling is skipped while the camera is still and otherwise re-run only when it moved; the meadow is placed with a much cheaper surface search, so mountains load faster.
- Auto performance now also scales render resolution (down to 60%) after view distance, and updates shadows every 2nd frame while under ~52 fps. All of it is given back when the frame rate recovers.

## v2.6: Cartoon scout look
- Scouts now match the cartoon reference: cream eyes with big dark pupils, highlights and lashes, round dark-framed glasses, a small pout, blush in a darker shade of the skin colour, and a dark ink outline around the head.
- New default look: teal skin, khaki shirt, no hair, and a woven straw hat with a dark band (the Wide brim hat was redesigned). Existing saves are switched to this look once; change anything in Customise > Look.
- New Look options: Pout face and a Glasses picker (None / Round glasses). Random look uses them too.

## v2.5: Better hands
- First-person hands are now chunky cartoon mittens (round palm, four fat fingers, stubby thumb) instead of boxy gloves.
- Fixed both hands being left hands: the right hand is now a mirror image, thumb on the other side.
- Fixed the fingers never curling when gripping (the hand model did not match what the grip animation expected).

## v2.4: Host starts for everyone
- When the host starts the run, every connected guest now starts automatically: guests in the plane lobby get the door-jump cinematic, guests anywhere else in the menus are taken straight into the climb. No more clicking Play or walking to the door. Guests already in a run still follow the host to the new mountain.

## v2.3: Meadow grass and quality of life
- Grass is now a continuous meadow: tufts are scattered at random positions on the real ground (no more fixed lattice spots or stacked shrubs), narrower and much denser, with two clump shapes mixed.
- Fixed black rectangles on the High graphics preset (4x MSAA on the HDR target removed; High now uses FXAA plus its 2x pixel ratio).
- New Settings > Access > Comfort options: auto performance (trims view distance if FPS drops, restores it when smooth), summit % / nearest camp / best height strip, run timer, invert mouse Y, grass density (applies from the next mountain), close-tab confirmation mid-run, and a reset button for display and comfort settings that keeps progress and key bindings.

## v2.2: Items with unique abilities
The nine stat-refill items from v2.1 are replaced by ten items that each do something different:
- Chalk bag (2 dips): for 75 s your hands never slip (wet rock, ice) and forearms tire ~45% slower.
- Whistle (reusable): scares all animals within 75 m away (rams included) and drops a ping for your team; teammates within 80 m also have their animals scared.
- Signal flare (2): a red beacon visible from far away for 75 s, plus a long-lasting ping, for everyone in the room.
- Fire starter: lights a real campfire in front of you for 4 minutes. It warms, cooks, shows for your whole team, and counts as a respawn point (up to 4 at a time).
- Crampons: for 2.5 minutes icy rock grips as if you held an ice axe.
- Spring boots: for 90 s you jump far higher (11 vs 7.8) at half the stamina cost.
- Parachute: arms for 2.5 minutes; if you fall fast it opens by itself and floats you down at a safe speed (single use).
- Dowsing rod: for 90 s every unopened suitcase glows through fog from up to 420 m, and it tells you how many are near and how rare.
- Smelling salts: instantly revives a knocked-out teammate within 12 m (no 2.5 s hold, and from further away).
- Lucky charm: the next suitcase you open drops one extra item.
Active effects show in a small line at the top of the screen. Common cases still give 1 item (30% chance of 2); the new items are spread across the common, rare and ancient loot tables.

## v2.1: More items, common case change
- Common (white) suitcases now give exactly 1 item, with a 30% chance of a 2nd (was 1-2 at 45%).
- Nine new items, found in suitcases:
  Common cases: Energy bar (hunger + stamina), Water flask (2 sips of stamina), Hand warmer (+38 warmth), Canned beans (filling meal).
  Rare cases: Thermos (2 cups, big warmth), Space blanket (+70 warmth), Adrenaline shot (full stamina + a little health), Honey jar (hunger, stamina and health).
  Ancient cases: Eagle feather (no fall damage for 3 minutes + full stamina).
  They won't be used when they'd do nothing (for example a hand warmer when you're already warm), so they aren't wasted. Existing items and item numbers are unchanged.

## v2.0: Terrain, camps, damage and the arrival bug
- Fixed: after lighting the summit fire a player could "spawn very high" and die. The old summit is hundreds of metres up, and while the next mountain was being built they were still at that height in empty air, so they fell to their deaths before being moved to the new spawn. The player is now moved to the new spawn first, held still while the level builds, spawns on the real measured ground, and has 10 s of fall protection on arrival.
- Fixed: the mist rolling in a second time. A repeated "go" from the host for the map you're already on no longer triggers another swap.
- Terrain: big blocks and flat walls reworked. Large rock stamps (buttes, buttresses, boulders, trunks, spires) now have rounder corners and a rough, bulging surface instead of flat box faces. Sheer cliffs get large grooves and bulges plus rock layers that step in and out, so a wall is a stack of ledges and rough rock instead of one flat plane with a few nubs. Small climbing holds and planks are unchanged. Maps still build identically on every machine.
- Camps: levels no longer have mid-climb camps (lit camps and abandoned camp rings are gone). Only the start camp and the summit fire remain. Supply cases are still scattered around. Dying now returns you to the start of the level.
- Damage nerf: falls hurt about a third less and you can land 2 m/s harder before taking any; rockfall, ram, lava and starvation / freezing damage are all reduced.

## v1.9: Friends and faster loading
- Friend system (no server needed): every player has a permanent friend code (shown in Multiplayer > Friends, or /friend code). Add friends by code, or with one click from the "In this room" list (teammates' codes are exchanged automatically while you play). Friends see each other as offline / online / climbing / hosting room XXXX, with Join and Invite buttons. Requests must be accepted; "Appear offline" hides you. Chat commands: /friends, /friend add <name|code>, /friend accept <name>, /friend remove <name>, /friend code. Invites and requests pop up as a notification.
- Much faster world generation: the noise used to carve every mountain was rewritten to share work between neighbouring samples. Maps are bit-for-bit identical to before (same shape, same room hash, so old and new versions still match), but levels build roughly 2-3x faster, which shortens loading and the pause when you light the summit fire.
- Standing still no longer floods the network: unchanged player state is sent twice a second instead of 15 times a second.
- Players far away animate at a lower rate (same motion, less CPU), and the teammate markers no longer allocate every frame.

## v1.8: Multiplayer quality of life
- Text chat: press Enter to talk to the team (works in the lobby too), Enter to send, Esc to cancel. Commands: /me action, /invite (copies a join link), /help. Phones get a chat button. Messages fade out after a few seconds and are rate-limited.
- Notices in the feed when a teammate joins, leaves, loses connection, or goes down (with the revive key).
- Hold Tab for the player list: room code, everyone's altitude, health, DOWN status and ping.
- Teammates you can't see get an edge-of-screen marker with their name and distance (red with a warning sign when they're down).
- Invite links: open the game with ?room=1234 and it fills in and joins that room. /invite copies one for your room.
- Network sends no longer throw if a connection closes mid-send (one player dropping can't interrupt the others).

## v1.7.9: Light the summit fire
- No more automatic teleport at the top. When you reach the summit of expeditions 1-5 you stay on the plateau next to an unlit summit fire.
- The fire can only be lit when the whole team is standing at the top (single player: just you). Standing at the fire shows how many of the team are up (for example 2/3); a knocked-out teammate does not hold the team up. In multiplayer any player at the fire can light it (press the pick-up / interact key), and everyone sees it blaze.
- Lighting it rolls the mist in around the summit, the next mountain is built behind it, and you arrive facing the new summit as the mist clears. Your pack and most of your health carry over, as before.
- The last expedition has no next map, so its summit fire is simply lit.
- An unlit fire gives no warmth, no light and no crackle.

## v1.7.8: Hip spin fix
- Fixed players spinning/twisting rapidly while moving in multiplayer. The hips (and spine, chest, head, neck) get small procedural offsets on top of the animation clip; for bones the clip doesn't key, those offsets were added again every frame and piled up into a runaway rotation (worst while walking, when the hip-sway gait layer is active). These bones are now reset to rest before each animation update.

## v1.7.7: No more walking path
- The walking trails are gone. It's a climbing game, so there is no longer a carved, gravel-painted, bridged path up the mountain. In level 1 you used to be able to simply walk to the summit; now you stall in the foothills (about 95 m of 174) and the rest is climbed.
- Levels 3, 4 and 5 lose their carved trail ramps, gravel/trodden paint, cleared headroom and trail bridges too. Level 2 keeps its canyons (they are the level's geography) but loses the cleared path through them.
- Camps and the spawn stay where they were, now levelled into the natural slope instead of sitting on a trail. Giant trees in level 4 are kept clear of them. Level 5 keeps one bridge over the lava rift, since the rift splits the whole map.
- Every summit and camp was re-checked as reachable by climbing, and flipping TRAILS back to true in levels.js restores the original trails exactly.

## v1.7.6: Ledges and grass
- Pulling up onto ledges is much more reliable, especially grassy ones. Any standable top now counts (the old rule needed it flatter than about 32 degrees, so green slopes almost never worked). Flatness is measured from four probes instead of one noisy reading, the game also looks in the direction you are facing and slightly to either side, and ledges a little above eye level work too.
- New grass: tufts are now clumps of curved, tapered blades that run from dark roots to bright tips, with varied height, lean and shade, instead of crossed cards. Wildflower tufts get small flower heads. Ground tufts on gentle slopes are denser and use the same blades.
- Grassy ground now has lush and sun-dried patches, clumps and fine blade streaks up close, fading with distance.
- Smoother edges on the Medium graphics preset: a cheap FXAA pass now runs wherever MSAA isn't (High already had MSAA), which calms thin grass blades and distant ridgelines.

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

