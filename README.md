# Aurora Hammer — 10 Ends, 160 Stones, 6 Rinks, 4 Shot Calls

[![make.fun · best-curling-game-20261228-2125](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/hanifestore/aurora-hammer-curling/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/hanifestore/aurora-hammer-curling/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)

A complete curling game in plain static files: read the wear zones, call one
of four priced shots (draw, guard, takeout, freeze — each with a make
percentage, a risk and a brush cost), set line, weight and curl, throw, then
spend your sweep crew's stamina to bend the stone home. Ten ends against a
named Kestrel skip, hammer passing to whoever did not score, up a ladder of
six northern rinks. Sheet from above with the house, both teams' stones,
brush trails, and end, hammer and score always on screen.

## Play

```sh
node serve.ts   # then open the local address it prints
```

Keyboard and mouse: 1-4 pick the call, mouse aims, ENTER throws, hold SPACE
to sweep, H help, M sound, R new match. No network requests; every file the
game loads lives under `game/`.

## Entry

`main.ts` (Node 22) copies `game/` and `screenshots/` to the output directory
and writes `dossier.json` with the vendored make.fun library in
`vendor/makefun-game.ts`, copied from the kit unchanged.

---

<sub>Entered on make.fun for the "Make the best curling game" bounty ($100, 50 places).</sub>
