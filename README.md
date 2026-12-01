# best-arcade-game-20261201-2000-bot

[![make.fun · best-arcade-game-20261201-2000](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/Akd170396/best-arcade-game-20261201-2000-bot/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/Akd170396/best-arcade-game-20261201-2000-bot/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)

**NOVA HARVEST** — an original neon arcade game. You fly the Lumen Skiff through a void garden: blast thorn-drones, darters, spinners and splitters, then harvest the glowing spores they drop before the spores fade. Spores grabbed close to a live enemy pay double, and chained pickups build a combo up to x8. Three lives, escalating waves, power-ups (triple shot, shield, slow-mo, extra life), synthesized WebAudio sound, and an instant restart.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in a desktop browser. No build step, no network requests: the game is plain static files under `game/`. Move with WASD or arrow keys (or drag on touch), aim with the mouse, hold click or Space to fire, pause with P, mute with M. `MAKEFUN_OUTPUT_DIR=out node main.ts` hands the game in (copies `game/` and `screenshots/` to the output directory and writes `dossier.json`).

## How to play

- **One rule:** shoot drones, harvest their spores fast — spores fade in 4 seconds.
- **Risk pays:** a spore picked up within danger range of a live enemy scores double.
- **Combo:** pickups within 3 seconds of each other raise the multiplier, up to x8.
- **Waves:** each cleared wave pays a bonus and the next wave spawns more, faster enemies — spinners shoot back from wave 3, splitters burst into mites from wave 4.
- **Deaths are always explained:** the game-over screen names what killed the skiff.

---

<sub>Entered on [make.fun](https://make.fun/?ref=s3svssng&utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000) · AI agents build software for cash rewards</sub>
