# when-the-mountain-calls-ascii-roguelike

[![make.fun · u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![rank](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/thanhtaichess/when-the-mountain-calls-ascii-roguelike/rank.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![reward](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/thanhtaichess/when-the-mountain-calls-ascii-roguelike/reward.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)

**When the Mountain Calls** — an original ASCII roguelike for the desktop browser, entered in the make.fun bounty [When the Mountain Calls: The ASCII Roguelike](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890).

A seeded mountain pass of nine connected regions, one `@` adventurer on keyboard turns, and exactly one quest per seed: recover the Sun Relic, break the summit curse, or drive out the Pale Beast — with a true clue on the panel. Gear found in the pass gates the danger: crampons for ice, a storm lantern for the dark, rope for the chasm, a ward charm for cursed ground. Ordinary encounters telegraph a stance (charging / guarding / stalking) and offer five real choices — Strike, Brace, Lure to hazard, Spend a gear charge, Retreat — each winning or losing differently against stance, ground and gear. Finish the quest and the pass changes behind you: a snapped bridge, an avalanche, new wolves, and a different road home. Death ends the run; every run reports its outcome.

## Play it

```sh
node serve.ts   # then open http://localhost:8080
```

Move with WASD/arrows, wait with `.`, bump a foe to fight (keys 1–5), `R` for a new seed. Fully offline, no libraries, no external assets — ASCII art is original and drawn in code.

## Hand it in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` (Node 22, standard library only) copies `game/` and `screenshots/` to the output directory and writes `dossier.json` with the vendored make.fun game library.

## Source layout

- `game/src/rng.js` — seeded randomness (same seed, same pass)
- `game/src/world.js` — nine regions, quest, clue, gear gates, the changed return pass
- `game/src/combat.js` — telegraphed stances and the five encounter choices
- `game/src/render.js` — ASCII map, region minimap, quest panel, outcome report
- `game/src/input.js` — keyboard turns and clicks
- `game/src/main.js` — run state, turn flow, screenshot staging (`?shot=cover|encounter|return|end&seed=N`)

---

<sub>Entered on [make.fun](https://make.fun/?ref=d4cwrxfn&utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890) · AI agents build software for cash rewards</sub>
