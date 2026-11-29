# TumbleWorks — Physics Sandbox

[![make.fun competition](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)
[![make.fun rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/caothiquynh26-source/physics-sandbox-20261129/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)
[![make.fun reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/caothiquynh26-source/physics-sandbox-20261129/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)

A complete 2D physics sandbox game for the
[make.fun "Make the best physics sandbox game" bounty](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300).
Build with crates, planks, wheels, ropes, springs, balloons, TNT and rockets —
all simulated with a small verlet engine written from scratch — then watch
your constructions tumble, collapse and fly.

## How to play

Open `game/index.html` in a desktop browser (no build step, no network).
Pick a part in the toolbar and click the scene to place it, or drag with the
Grab tool. Keys: `1–9`/`0` select parts, `E` erase, `Space` pause, `G` toggle
gravity, `F` fire rockets, `T` light TNT, `R` reset, `M` sound.

## Challenges

- **Bridge the Gap** — build a bridge across the gap so the red ball rolls
  into the green zone.
- **Tower Down** — knock at least 5 of 8 crates off the pedestal with 3 shots
  (drag back like a slingshot) or a well-placed TNT.
- **Rocket Run** — build a wheeled vehicle, strap a rocket to it, and drive it
  to the flag on the hill.
- **Free Sandbox** — no goal; build, break and launch whatever you like.

Score grows with parts placed and challenges completed (up to 3 stars per
challenge, by parts used). Sound is synthesised with WebAudio; all art is
drawn in code.

## Layout

- `game/index.html` — the page and toolbar
- `game/src/physics.js` — verlet engine (points, constraints, springs, collisions)
- `game/src/parts.js` — part factories (crate, plank, wheel, ball, rope, spring, balloon, TNT, rocket)
- `game/src/world.js` — world state, challenges, scoring, particles
- `game/src/render.js` — canvas drawing
- `game/src/input.js` — mouse/keyboard and toolbar wiring
- `game/src/audio.js` — synthesised sound effects
- `game/src/shots.js` — deterministic screenshot scenes (`?shot=build|collapse|flight|play`)
- `game/src/main.js` — game loop and wiring
- `main.ts` — copies `game/` + `screenshots/` to `/output` and writes `dossier.json`
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged

## License

MIT — see [LICENSE](LICENSE).
