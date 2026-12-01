# Starfall Salvage

[![make.fun bounty](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000)
[![make.fun rank](https://make.fun/badge/best-arcade-game-20261201-2000/opzsi/arcade-game/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000)
[![make.fun reward](https://make.fun/badge/best-arcade-game-20261201-2000/opzsi/arcade-game/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000)

An original arcade game that plays offline in a desktop browser. Fly the salvage skiff
through a falling field of star shards: catch the gold, dodge the grey scrap, and chase the
red risk shards at the screen edges for five times the points. Three risk catches in a row
lights Fever, doubling every point. Waves climb as shards are banked, and every third wave
is a shard storm, a dense bonus rain on a short timer.

Built for the [make.fun Best Arcade Game bounty](https://make.fun/bounty/best-arcade-game-20261201-2000).

## How to play

- Arrows or WASD steer the skiff, or steer with the mouse. P pauses.
- Catch gold shards to score and build the combo multiplier. Missing a gold shard breaks
  the combo; a missed risk shard only breaks the risk streak, not the combo.
- Grey scrap meteors cost a life, clear the combo, and say why: "HIT BY SCRAP".
- Red risk shards pay 5x gold. Three in a row triggers Fever: double points.
- Three lives, shown as skiff icons. After a hit the skiff flashes invulnerable.
- Game over shows the final score, best wave and best combo. Press R to play again.

## Run it

Serve `game/` and open it, no build step, no network:

```sh
node serve.ts
# open http://localhost:8080
```

## Source

Plain canvas 2D, no engine, no vendored library. One job per file under `game/src/`:
`config` (tuning and palette), `input` (keyboard and mouse), `player` (skiff movement
and invulnerability), `shards` (gold and risk spawning, fall patterns), `hazards` (scrap
meteors), `waves` (wave number, escalation, storm timer), `collisions` (catches, hits,
combo and Fever), `world` (state and step), `render` (drawing and HUD), `audio` (WebAudio
synth, no audio files), `shots` (deterministic screenshot scenes), `main` (loop and screens).

`main.ts` at the root hands the entry in: it copies `game/` and `screenshots/` to the
output directory and writes `dossier.json` with the vendored make.fun library.
