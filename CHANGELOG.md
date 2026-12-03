# Update log

Newest first. The same entries appear in the game under **Update log** (main menu); edit `UPDATE_LOG` in `src/ui.js` to keep them in sync.

## v2.0: Feel and co-op
- Jumping feels better: a jump pressed just before you land still happens, and letting go of jump early gives a short hop (hold for a full jump).
- Co-op: a Phoenix ember or Stormward mantle used within 12 m also helps nearby teammates (+20 health and regeneration, or 20 s of storm shelter), and they see who helped.

## v1.9: Quality of life
- Rescue claw crosshair: a gold ring means a target is in range and the claw is ready; red means it is recharging or you are too tired.
- The usage bar blinks red when an item is on its last use.

## v1.8: Ban screen
- The ban screen is now enforced: the game loop stops for good once a ban exists (restoring requestAnimationFrame or re-adding the canvas no longer revives it), the overlay is restored instantly if it is deleted, hidden, restyled or covered, and any canvas is removed again.

## v1.7: Anti-cheat
- Anti-cheat hardened: saved progress is now signed (hand-editing localStorage resets progress and counts as a tamper signal), and Prog and the event bus are frozen so their functions cannot be swapped.
- The single-player monitor can no longer be switched off by redefining Net.open, and it now also checks sustained speed, a sped-up game clock and hovering in mid-air.
- Legendary item effects are derived from private timers, so nothing can grant them from the console.

## v1.6: Legendary items
- Fixed the black rectangles when firing the rescue claw: the rope and claw head now use unlit materials with safety checks, and the claw's icon no longer depends on a font glyph that many devices lack.
- New LEGENDARY suitcases (purple and gold, tall golden beam). Rarely, ancient suitcases hold a legendary item too.
- Five legendary items with unique abilities: Cloud striders (5 leaps), Eagle cloak (3 x 30 s glide, no fall damage), Frozen hourglass (3 x 25 s: stamina, hunger and warmth stop draining), Stormward mantle (3 x 45 s: no gusts, slipping or cold) and Phoenix ember (2 x 20 s: +40 health, full warmth, fast regeneration).
- Every limited-use item now shows a bar above it in its slot, one segment per use. Legendary slots glow gold. Active legendary effects show a timer at the top of the screen.

## v1.5: Key rebinding
- Rebinding is more reliable: arming a control no longer redraws the list (no scroll jump), and keyboard and mouse input is captured before the game or browser can react to it.
- Left, middle and right mouse buttons can be bound on any empty part of the page; Esc cancels; right-click menu and side-button navigation are blocked while binding.
- The Controls page can no longer pass mouse clicks to the game.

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

