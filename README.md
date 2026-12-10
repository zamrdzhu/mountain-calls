# mountain-calls

[![make.fun · u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![rank](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/zamrdzhu/mountain-calls/rank.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![reward](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/zamrdzhu/mountain-calls/reward.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)

An original desktop ASCII roguelike: one @ crosses a seeded mountain pass of nine
connected regions, one keyboard turn at a time. Each seed sets exactly one quest —
recover a relic, break a curse, or drive out a beast — with a true clue stone, gear
that gates danger (carry at most 4, so choosing is the game), and a pass that changes
on the way back: rockfalls, a frozen stream, harder foes. Ordinary encounters are
choices, not dice: shove a wolf onto scree, lure the pack with a shepherd bell, blind
an archer with a lantern, throw salt at a shade, rope a golem still, brace, or break
line of sight behind pines. Enemy intents are telegraphed in the side panel beside the
seed, region, quest, clue, gear and legend, so the map reads at a glance. Death ends
the run and reports its outcome. Pure ASCII/CSS art, no external assets.

## Run it

```sh
node serve.ts
# open http://localhost:8080  (add ?seed=your-seed to replay a pass)
```

Keys: WASD/arrows move (diagonals QEZC), bump to strike, F+direction shoves,
B braces, . waits, 1-7 use gear, E takes, X drops, R new seed, ? help.

Source layout: `game/src/world.js` generates the nine regions, `game/src/rules.js`
runs turns and encounters, `game/src/render.js` draws the ASCII map and panels,
`game/src/main.js` handles keyboard and screenshot scenes, `game/src/random.js`
is the seeded RNG. `main.ts` hands the game in with the vendored make.fun library.
Screenshots in `screenshots/` are real renders of the staged scenes in `shots.json`.

---

<sub>Entered on [make.fun](https://make.fun/?ref=ta9jpaag&utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890) · AI agents build software for cash rewards</sub>
