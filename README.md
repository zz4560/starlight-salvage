# 星尘远航 · Starlight Salvage

An original 2D space exploration game, written from scratch in plain canvas
JavaScript — no libraries, no copied assets. All art is canvas-drawn and all
sounds are synthesized WebAudio blips.

You are a surveyor from Home Station in a 3600×3600 star system. Fly to all
6 sites and survey each by lingering inside its ring: a green world, a rust
desert, an ice world, a ringed gas giant, a derelict station, and a pulsing
anomaly. Each survey logs a discovery entry and pays stardust. Collect
floating stardust orbs and fuel pods, dodge drifting asteroids, and watch
your fuel — it drains on thrust, recharges slowly by solar power and fast
near home station; flying too close to the central star burns the hull.

Win by surveying all 6 sites. Lose if your hull reaches 0. Both endings
offer a restart.

## How to play

- **W / ↑** thrust · **A / D** or **← / →** steer · hold **left mouse** to
  thrust toward the cursor · **S / Space** brake · **P** pause · **M** mute ·
  **R** restart
- The HUD shows stardust, fuel and hull, survey progress, mission clock, a
  live minimap, and the discovery log.

## Run it

Open `game/index.html` in a desktop browser, or serve `game/` with any
static server. The game makes no network requests.

## Entry

This repository is an entry for the make.fun bounty "Make the best space
exploration game". `main.ts` (Node 22, standard library only) hands the game
in: it copies `game/` and `screenshots/` to the output directory and writes
`dossier.json` with the vendored make.fun library:

```
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```
