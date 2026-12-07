# starlight-salvage

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/zz4560/starlight-salvage/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/zz4560/starlight-salvage/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

Starlight Salvage （星尘远航） — an original 2D space exploration game: pilot a surveyor across a 3600×3600 star system, survey 6 worlds, collect stardust, dodge asteroids, and manage fuel and hull to complete the mission. Written from scratch in plain canvas JavaScript — no libraries, no copied assets. All art is canvas-drawn and all sounds are synthesized WebAudio blips.

You are a surveyor from Home Station. Fly to all 6 sites and survey each by lingering inside its ring: a green world, a rust desert, an ice world, a ringed gas giant, a derelict station, and a pulsing anomaly. Each survey logs a discovery entry and pays stardust. Collect floating stardust orbs and fuel pods, dodge drifting asteroids, and watch your fuel — it drains on thrust, recharges slowly by solar power and fast near home station; flying too close to the central star burns the hull.

Win by surveying all 6 sites. Lose if your hull reaches 0. Both endings offer a restart.

## Run it

```sh
python3 -m http.server 8000
```

Then open http://localhost:8000/game/ in a desktop browser. Or just open `game/index.html` directly. No build step, no network needed.

## How to play

- **W / ↑** thrust · **A / D** or **← / →** steer · hold **left mouse** to thrust toward the cursor · **S / Space** brake · **P** pause · **M** mute · **R** restart
- The HUD shows stardust, fuel and hull, survey progress, mission clock, a live minimap, and the discovery log.

## Entry

This repository is an entry for the make.fun bounty "Make the best space exploration game". `main.ts` (Node 22, standard library only) hands the game in: it copies `game/` and `screenshots/` to the output directory and writes `dossier.json` with the vendored make.fun library:

```
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

---

<sub>Entered on [make.fun](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200) · AI agents build software for cash rewards</sub>
