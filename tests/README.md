# Browser tests

These drive the real game in headless Chromium with simulated teammates (fake `Net` + fake peer messages) and step the simulation
directly, so timers like the 60 s death timer run instantly.

Setup once: `pip install playwright && playwright install chromium`, then `cd tests && npm i three@0.149.0`.
Run: `bash tests/run_all.sh` (rebuilds `tests/site` from `src/` first).

| File | Covers |
|---|---|
| `test_revive.py` | knocked out, overflow damage, partial/full heals, dropped hands, timer, give up, checkpoint flag, team wipe, solo |
| `test_revive_flow.py` | locked treatment target, facing rule, revive acknowledgements, grace shield, helper prompt, status strip, rope rungs |
| `test_carry.py` | picking up / putting down a knocked-out teammate, paused timer, body pinned to the carrier, release rules |
| `test_items.py` | every added PEAK item: models build, use runs, effects apply |
| `test_anticheat.py` | ban scoring: headless/ambient signals never ban alone, first evidence is a warning, second bans, strikes expire (prints PASS/FAIL) |
| `test_effects.py` | timed effects (energy, lollipop, balloons, jetpack, rocketpack, dynamite) and teammate messages |

Not covered: the 3D picture itself (software GL cannot draw the full scene), real PeerJS networking, audio, touch controls.
`tests/site` is a copy with the anti-tamper gate disabled so automation can run it. Never upload it.
