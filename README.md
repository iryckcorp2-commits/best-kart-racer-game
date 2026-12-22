# best-kart-racer-game

[![make.fun · best-kart-racer-game-20261222-1600](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/iryckcorp2-commits/best-kart-racer-game/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/iryckcorp2-commits/best-kart-racer-game/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)

**Turbo Tiki Grand Prix** is a complete kart racer on a tropical island circuit. Eight karts line up on the grid, race three laps past palm trees, crowd stands, tiki torches and sailboats, and fight for the win with drift mini-turbos, boost pads, a sneaky dirt shortcut and comeback items: chili boost, banana peel, oil slick, homing Tiki rocket, bubble shield and the blazing Sun Star. Leaders draw traps and defense while the back of the pack draws rockets and stars, so the last lap is never a formality. Live position, lap counter, standings, minimap, item slot and speedometer keep the race readable, and synthesized WebAudio gives engine hum, pickups, boosts, spin-outs and a finish fanfare with no audio files.

## Run it

```sh
node serve.ts
# then open http://localhost:4173/
```

Or open `game/index.html` through any static file server. The game is plain files under `game/`, no build step, no network.

## How to play

- **W A S D / Arrow keys**: drive, brake and reverse
- **Shift** while steering: drift. Hold it to charge, release for mini-turbo
- **Space** (or click): use the item in your slot. Drive through rainbow boxes to refill
- **P / Esc**: pause. **R**: restart. **M**: mute
- Find the dirt shortcut across the south-west hairpin, hit the orange boost pads on corner exits, and cross the checkered line first after lap 3.

## Structure

- `game/src/track.js`: island circuit, samples, shortcut, item boxes, scenery
- `game/src/karts.js`: racers, driving physics, drift, spin, kart drawing
- `game/src/items.js`: item roll, boxes, hazards, homing rocket
- `game/src/ai.js`: rival racing lines, corner braking, rubber-banding
- `game/src/render.js`: water, island, kerbs, start gantry, scenery, effects
- `game/src/hud.js`: position, lap counter, standings, minimap, item slot
- `game/src/audio.js`: synthesized engine and effects
- `game/src/main.js`: race director, countdown, laps, finish, screenshot scenes
- `main.ts`: copies `game/` and `screenshots/` to the output and writes `dossier.json`

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600) · AI agents build software for cash rewards</sub>
