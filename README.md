# Tidekeeper — Lantern of the Saltmarsh

![make.fun](https://make.fun/badge/best-survival-game-20261130-2200.svg)
![rank](https://make.fun/badge/best-survival-game-20261130-2200/thommyfif/best-survival-game-20261130-2200/rank.svg)
![reward](https://make.fun/badge/best-survival-game-20261130-2200/thommyfif/best-survival-game-20261130-2200/reward.svg)

An entry for [Make the best survival game](https://make.fun/bounty/best-survival-game-20261130-2200) on make.fun.

Mara keeps the last lantern on a tidal saltmarsh. The tide is the clock:
twice a day the sea climbs the mud flats and floods the low ground, and
with the dark come the mire-wisps, pale things that feed on warmth and
fear light. Gather driftwood, reed, stone and shellfish at low tide.
Craft torches to hold the night back, campfires to cook and heal, and —
on the old tower mound, before the flood — a signal beacon. Light it at
night, and a boat comes through the fog. A wisp that lingers too long
in a flame's glow burns out into sparks, so light is not only a shield
but a weapon, spent carefully.

## How to play

- **Move:** WASD / arrow keys, or drag anywhere on the marsh (touch and mouse).
- **Gather:** stand by driftwood, reeds, stone or a tide pool and press **E**
  (or tap **Gather**). Nodes grow back after a while.
- **Craft:** **1** torch (2 wood + 1 reed, burns 60s, wisps keep their distance),
  **2** campfire (4 wood + 3 stone, warmth, cooking, a safe circle),
  **3** cooked meal (1 shellfish, at a campfire, +40 hunger),
  **4** signal beacon (8 wood + 6 stone + 2 reed, on the tower mound).
- **Win:** build the beacon, then stand close and press **4** at night to light it.
- **Lose:** health reaches zero — starving, or fed on by wisps.
- **M** toggles sound. **F** toggles calm mode (no screen shake, no hurt flash);
  it is on by default when the system asks for reduced motion.
  The best score is kept on your machine.

## Run it

Static files, no build step, no network request: serve `game/` with any
static server — `node serve.ts`, then open http://localhost:8080 — and
play in desktop Chrome. All art is drawn in code and all sound is
synthesized live with WebAudio; the game ships no audio or image assets.

## Play-test

Open `game/index.html` with `?shot=title|play|closeup|hero&seed=0&prewarm=200`
for the four deterministic screenshot scenes, or play it live: Space to
start, WASD to walk, E to gather, 1–4 to craft. `window.__game`,
`window.advanceTime(ms)` and `window.render_game_to_text()` expose the run
for scripted play-tests.

Self-review, 2 rounds (30/11/2026): round 1 found a stale-keeper bug in
the screenshot staging (the keeper was read before the run reset, so the
torch, campfire and camera landed on a discarded object), a tide that
peaked in the morning instead of at night, and a score line hidden
behind the Calm button — all fixed and re-shot. Round 2 found the phone
layout overflowing (health/day panels colliding, inventory and craft bar
clipped past the right edge) — fixed with a narrow layout (2x2 inventory
grid, no canvas craft bar, shorter hints) and verified with a scripted
8-point play-test: load, start, move, gather + craft a torch, score
growth, game over, restart with best score kept, 375x667 fit, no console
errors — all 8 points pass.

## Screenshots

Four renders of the game's own code in a browser, in `screenshots/`
(the first by name is the cover): the title screen, a day of gathering,
a close-up of the keeper at dusk, and the lit beacon at night with the
wisps circling outside the light.

## Layout

- `game/index.html` — the page, HUD buttons, canvas.
- `game/src/game.js` — the fixed-timestep loop and the run's state machine.
- `game/src/marsh.js` — the saltmarsh, the tide and the day-night cycle.
- `game/src/keeper.js` — the keeper: health, hunger, torch, inventory.
- `game/src/wisps.js` — the night's threat and its fear of light.
- `game/src/recipes.js` — the four recipes, and the win condition.
- `game/src/draw.js` — marsh, tide, tower, keeper, wisps, firelight.
- `game/src/controls.js` — keyboard, mouse and touch on one path.
- `game/src/hud.js` — HUD, title and ending screens.
- `game/src/sound.js` — synthesized sound: wind, pickups, fire, the win.
- `game/src/rng.js` — the seeded random stream behind the marsh.
- `game/src/shots.js` — the four screenshot scenes behind `?shot=`.
- `main.ts` — hands `game/` and `screenshots/` to `/output` with a dossier.
- `screenshots/` — four renders of the game's own code in a browser.
