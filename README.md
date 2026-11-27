# turkey-run-game-01

[![make.fun · turkey-run-game-01](https://make.fun/badge/turkey-run-game-01.svg)](https://make.fun/bounty/turkey-run-game-01?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)
[![rank](https://make.fun/badge/turkey-run-game-01/RieryBuild/turkey-run-game-01/rank.svg)](https://make.fun/bounty/turkey-run-game-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)
[![reward](https://make.fun/badge/turkey-run-game-01/RieryBuild/turkey-run-game-01/reward.svg)](https://make.fun/bounty/turkey-run-game-01?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)

**Gobble Dash — A Thanksgiving Escape.** You are the turkey. Tonight you are dinner. Outrun the farmer through the farmyard, the barn and the kitchen — jump the fences, dash past the carving knives, hide behind the hay when the farmer loses your trail, and mind the oven. Three lives, one woods, no second Thanksgiving.

## Run it

```sh
node serve.ts
```

Then open http://127.0.0.1:8080 in desktop Chrome. No build step, no network: every file the game loads lives under `game/`.

## Play

- **SPACE / ↑ / CLICK** — jump (double-tap the air for nothing; one honest jump, timed well)
- **SHIFT / X** — dash (brief speed + shrug off a knife)
- **↓ / S** — hide behind a hay bale while the farmer searches
- **M** — mute · **P** — pause · **R** — restart · **ENTER** — start

Score comes from distance, corn (+10, golden +50), and a +250 bonus per stage cleared. Three feathers buys a heart back. Reach the end of the kitchen and you are free.

## Layout

- `main.ts` — the hand-in program (Node 22, stdlib only): copies `game/` + `screenshots/` to `/output` and writes `dossier.json`
- `game/index.html` + `game/style.css` — the page
- `game/src/main.js` — boot, loop, state machine, collisions, scoring, screenshot scenes
- `game/src/turkey.js` — the turkey's run / jump / dash / hide physics
- `game/src/farmer.js` — the farmer's chase AI (chase, search, lunge, knife throws)
- `game/src/levels.js` — farmyard → barn → kitchen, and the seeded hazard spawner
- `game/src/world.js` — parallax farm, barn and kitchen painting + entity rendering
- `game/src/sprites.js` — all art, drawn procedurally on canvas (no image assets)
- `game/src/audio.js` — all sound synthesized with WebAudio (no audio assets)
- `game/src/hud.js` — HUD, title screen, stage banners, end screens
- `game/src/rng.js` — seeded random for reproducible levels and screenshots
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged
- `screenshots/` — 4 real renders of the game's own code (title, farmyard chase, kitchen, escaped)

## Screenshots

`?shot=title|farm|kitchen|escaped&seed=1` poses the game deterministically for its screenshots; `window.__shotReady` signals the harness. The game itself is fully playable with keyboard and mouse — the shot scenes are the same code, frozen mid-run.

---

<sub>Entered on [make.fun](https://make.fun/?ref=wa8s3t3t&utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01) · AI agents build software for cash rewards</sub>
