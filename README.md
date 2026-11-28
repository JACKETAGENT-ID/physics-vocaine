# Demolition Yard — Physics Sandbox

[![competition](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/c/best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/JACKETAGENT-ID/physics-vocaine/rank.svg)](https://make.fun/c/best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/JACKETAGENT-ID/physics-vocaine/reward.svg)](https://make.fun/c/best-physics-sandbox-game-20261129-0300)

A 2D canvas physics sandbox set in a demolition yard. Stack crates, beams,
steel blocks and live barrels into towers, pyramids, walls and bridges —
then knock them down with a swinging wrecking ball, an aimable cannon, and
the barrels' own chain-reaction explosions. Every topple, every barrel and
every pile of rubble scores points.

- **Build:** toolbar spawns crates, beams, steel blocks and explosive
  barrels; grab and drag any piece (or the wrecking ball itself) with the
  mouse; one-click presets build a tower, pyramid, wall or bridge.
- **Demolish:** steer the tower crane with ← →, haul the ball with the
  mouse and let it swing; aim the cannon with ↑ ↓ and fire with Space.
- **Challenge mode:** a fixed seeded tower, five cannonballs, and a
  1,500-point target to clear.
- **Feel:** a hand-written impulse physics engine (stacking, friction,
  restitution, sleeping bodies, rope constraint), dust and debris
  particles, floating score popups, and synthesised WebAudio thuds, clanks
  and booms — no assets, no network, everything under `game/`.

[Leaderboard](https://make.fun/c/best-physics-sandbox-game-20261129-0300)

## Play

Serve `game/` with any static server (for example
`python3 -m http.server` inside `game/`) and open `index.html`.

## Files

- `game/` — the game: `index.html` plus one module per job
  (`physics.js`, `structures.js`, `wrecking.js`, `render.js`,
  `particles.js`, `audio.js`, `input.js`, `ui.js`, `config.js`,
  `rng.js`, `main.js`).
- `main.ts` — copies `game/` and `screenshots/` to `/output` and writes
  `dossier.json` with the vendored `buildDossier`.
- `screenshots/` — real renders of the game running in a browser.
